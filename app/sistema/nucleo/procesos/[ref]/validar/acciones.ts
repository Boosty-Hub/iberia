'use server'

import { revalidatePath } from 'next/cache'
import { requerirPermiso } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { REGLAS_COMUNES, limpiarDato, pedirJson } from '@/lib/ia/modelo'
import { RESERVA_USD, liberarReserva, registrarLlamada, reservarLlamada } from '@/lib/ia/registro'
import { leerLoQueEsta, leerPreguntas, renglonesSeccion, type Pregunta } from '@/lib/validacion/datos'

/**
 * Las preguntas de la validación grabada. La base es una por sección (la misma para todos los procesos); la
 * específica la propone la IA (NUC-PRO-IA-04) leyendo lo vigente del proceso, o la escribe una persona.
 * Las grabaciones NO pasan por aquí: van directo del navegador a Storage (lib/validacion/grabador.ts).
 */

const CAPACIDAD = 'NUC-PRO-IA-04'

const SISTEMA = `${REGLAS_COMUNES}
Tu tarea: preparar la sesión presencial en la que el validador revisa con el dueño de un proceso cómo DEBE funcionar ese proceso de ahora en adelante (el to-be). En la sesión se lee lo que hoy está escrito, sección por sección, y se conversa si queda así o cambia.
Para cada sección que recibas, escribe UNA pregunta que el validador le hará al dueño en voz alta:
- Concreta para este proceso: menciona lo que dice la sección (un paso, una entrada, un indicador, un cargo) para que el dueño confirme o corrija algo preciso.
- Si la sección está vacía o dice poco, pregunta qué debería decir, con el ejemplo más útil para este proceso.
- Si ves una contradicción o un hueco entre secciones (una salida que nadie recibe, un indicador sin fuente, un paso sin responsable), pregúntalo.
- Máximo 35 palabras, en segunda persona (tú), sin tecnicismos de ISO y sin repetir la pregunta base.
- No juzgues el trabajo de nadie ni des por hecho que algo cambiará.`

type Resultado = { error?: string; ok?: string; preguntas?: Pregunta[] }

export async function proponerPreguntas(ref: string): Promise<Resultado> {
  const sesion = await requerirPermiso('sistema:procesos', 'editar')
  const supabase = await createClient()
  const [{ data: proc }, loQueEsta, preguntas] = await Promise.all([
    supabase.schema('sgc').from('proceso').select('nombre, codigo_sgc, clave').eq('ref', ref).is('escenario_id', null).order('version', { ascending: false }).limit(1).maybeSingle(),
    leerLoQueEsta(supabase, ref),
    leerPreguntas(supabase, ref),
  ])
  if (!proc) return { error: 'El proceso no existe.' }

  const reserva = await reservarLlamada(sesion.userId, CAPACIDAD, { reservaUsd: RESERVA_USD.lote })
  if ('error' in reserva) return { error: `La IA no puede proponer las preguntas: ${reserva.error}` }

  const bloques = preguntas.map((p) => {
    const r = renglonesSeccion(loQueEsta.ficha, p.seccion, loQueEsta.flujo)
    return `<registro seccion="${p.seccion}" titulo="${limpiarDato(p.titulo, 80)}">\nPregunta base: ${limpiarDato(p.base, 300)}\nLo que dice hoy: ${r.length ? limpiarDato(r.join(' | '), 2500) : '(vacío)'}\n</registro>`
  })
  if (!bloques.length) { await liberarReserva(sesion.userId, reserva.reserva); return { error: 'No hay preguntas base.' } }
  const r = await pedirJson<{ preguntas: { seccion: string; pregunta: string }[] }>({
    sistema: SISTEMA,
    contenido: `<registro tipo="proceso">${limpiarDato(proc.nombre, 200)}${proc.codigo_sgc ? ` (código SGC ${limpiarDato(proc.codigo_sgc, 40)})` : ''}</registro>\n${bloques.join('\n')}`,
    esfuerzo: 'low',
    maxTokens: 6000,
    esquema: {
      type: 'object',
      properties: {
        preguntas: { type: 'array', items: { type: 'object', properties: { seccion: { type: 'string' }, pregunta: { type: 'string' } }, required: ['seccion', 'pregunta'], additionalProperties: false } },
      },
      required: ['preguntas'],
      additionalProperties: false,
    },
  })
  const medida = { tokensEntrada: r.tokensEntrada, tokensSalida: r.tokensSalida, costoUsd: r.costoUsd, latenciaMs: r.latenciaMs, modelo: r.modelo }
  await registrarLlamada(sesion.userId, reserva.reserva, {
    capacidad: CAPACIDAD,
    accion: r.ok ? 'respondio' : 'error',
    resumen: r.ok ? `Propuso ${r.datos.preguntas.length} pregunta(s) de validación para «${proc.nombre}»` : `No pudo proponer las preguntas: ${r.detalle}`,
    evidencia: [{ tipo: 'proceso', id: ref, campo: 'caracterizacion', version: loQueEsta.version, flujo: loQueEsta.flujoNumero }],
    medida,
    objetoTipo: 'proceso',
    objetoId: ref,
  })
  if (!r.ok) return { error: `La IA no respondió bien: ${r.detalle}` }

  // Solo secciones conocidas; las que alguien escribió a mano no se pisan.
  const conocidas = new Set(preguntas.map((p) => p.seccion))
  const manuales = new Set(preguntas.filter((p) => p.origen === 'manual').map((p) => p.seccion))
  const filas = r.datos.preguntas
    .filter((p) => conocidas.has(p.seccion) && !manuales.has(p.seccion) && p.pregunta.trim())
    .map((p) => ({ proceso_ref: ref, seccion: p.seccion, pregunta: limpiarDato(p.pregunta, 400), origen: 'ia', basada_en: loQueEsta.versionId, creado_por: sesion.userId }))
  if (filas.length) {
    const { error } = await supabase.schema('sgc').from('pregunta_proceso').upsert(filas, { onConflict: 'proceso_ref,seccion' })
    if (error) return { error: error.message }
  }
  revalidatePath(`/sistema/nucleo/procesos/${ref}/validar`)
  return { ok: `La IA propuso ${filas.length} pregunta(s). Revísalas antes de la sesión.`, preguntas: await leerPreguntas(supabase, ref) }
}

/** Escribe a mano la pregunta específica de una sección (vacía = se quita) o cambia la pregunta base. */
export async function guardarPregunta(ref: string, seccion: string, texto: string, alcance: 'proceso' | 'base'): Promise<Resultado> {
  const sesion = await requerirPermiso('sistema:procesos', 'editar')
  const supabase = await createClient()
  const sgc = supabase.schema('sgc')
  const t = texto.trim().slice(0, 400)
  if (alcance === 'base') {
    if (!t) return { error: 'La pregunta base no puede quedar vacía.' }
    const { error } = await sgc.from('pregunta_base').update({ pregunta: t, editada_por: sesion.userId, editada_en: new Date().toISOString() }).eq('seccion', seccion)
    if (error) return { error: error.message }
  } else if (!t) {
    const { error } = await sgc.from('pregunta_proceso').delete().eq('proceso_ref', ref).eq('seccion', seccion)
    if (error) return { error: error.message }
  } else {
    const { error } = await sgc.from('pregunta_proceso').upsert({ proceso_ref: ref, seccion, pregunta: t, origen: 'manual', creado_por: sesion.userId }, { onConflict: 'proceso_ref,seccion' })
    if (error) return { error: error.message }
  }
  revalidatePath(`/sistema/nucleo/procesos/${ref}/validar`)
  return { ok: 'Guardada.', preguntas: await leerPreguntas(supabase, ref) }
}
