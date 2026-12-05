'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { puede, requerirPermiso } from '@/lib/auth'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { aContenido } from '@/lib/plataforma/flujos'
import { lanzarProcesamiento } from '@/lib/validacion/lanzar'
import { vigenteDeAplicada, type Aplicada } from '@/lib/validacion/proceso/aplicada'
import { aplicarCambios, aplicarCambiosDocumento, type Propuesta } from '@/lib/validacion/proceso/propuesta'
import type { Contenido } from '@/lib/plataforma/procesos-vivos'
import { enviarFlujo, guardarFlujo } from '@/app/sistema/nucleo/procesos/acciones-flujo'
import { enviarCaracterizacion, enviarDocumento, guardarCampoProceso, guardarSeccion } from '@/app/sistema/nucleo/procesos/acciones-vivos'

/**
 * La validación grabada, procesada (fases 2 y 3): pedir la transcripción y la propuesta de la IA, y pasar lo que se
 * acepta a borradores. Lo que se crea corre con la sesión de quien acepta, por las funciones de siempre
 * (`guardar_flujo`, el borrador de la caracterización), y entra a la ruta de un solo paso («Aprobar cambios»).
 */

type Resultado = { error?: string; ok?: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const mensaje = (e: { message?: string } | null | undefined) => (e?.message ?? 'No se pudo.').replace(/^.*?ERROR:\s*/, '')

async function origen() {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  return host ? `${h.get('x-forwarded-proto') ?? 'https'}://${host}` : undefined
}

/** Al terminar la sesión (o para reintentar): deja el pedido en cola y lanza el procesamiento. */
export async function pedirProcesamiento(sesion: string, rehacer = false): Promise<Resultado> {
  const s = await requerirPermiso('sistema:procesos')
  if (!puede(s, 'sistema:procesos', 'editar')) return { error: 'No tienes permiso para validar procesos.' }
  if (!UUID.test(sesion)) return { error: 'Sesión no válida.' }
  const supabase = await createClient()
  const { data, error } = await supabase.schema('sgc').rpc('pedir_resultado_validacion', { p_sesion: sesion, p_rehacer: rehacer })
  if (error) return { error: mensaje(error) }
  if (data === 'en_cola' || data === 'reintento' || data === 'transcribiendo' || data === 'analizando') {
    try { await lanzarProcesamiento(sesion, await origen()) } catch (e) { return { error: `Quedó en cola, pero no se pudo arrancar ya: ${(e as Error).message} El reloj lo retoma.` } }
  }
  const { data: v } = await supabase.schema('sgc').from('validacion_sesion').select('proceso_ref').eq('id', sesion).maybeSingle()
  if (v) revalidatePath(`/sistema/nucleo/procesos/${v.proceso_ref}`)
  return { ok: data === 'listo' ? 'La propuesta ya estaba lista.' : 'Se está transcribiendo; la IA arma la propuesta al terminar.' }
}

export type Seleccion = {
  /** Por recorrido, los ids de los cambios aceptados. */
  flujos: Record<string, string[]>
  /** Los ids de los cambios de la caracterización aceptados, con el texto final (quien valida lo puede retocar). */
  campos: { id: string; texto: string }[]
  /** Los ids de los cambios aceptados en los documentos del SGC. */
  documentos?: string[]
  motivo?: string
}

/**
 * Crea las versiones nuevas con lo aceptado: una versión en borrador por recorrido (sobre la misma base que vio la IA),
 * el borrador de la caracterización con los campos aceptados y el borrador de cada documento del SGC con sus bloques
 * cambiados. No envía nada: eso se hace en la pestaña de cada uno («Enviar a revisión»), o con `enviarLoAplicado`.
 * Si lo que se pasó antes se descartó entero, se puede volver a pasar.
 */
export async function aplicarPropuesta(sesion: string, sel: Seleccion): Promise<Resultado & { creados?: Aplicada }> {
  const s = await requerirPermiso('sistema:procesos')
  if (!puede(s, 'sistema:procesos', 'editar')) return { error: 'No tienes permiso para editar procesos.' }
  if (!UUID.test(sesion)) return { error: 'Sesión no válida.' }
  const supabase = await createClient()
  const sgc = supabase.schema('sgc')
  const [{ data: r }, { data: v }] = await Promise.all([
    sgc.from('validacion_resultado').select('estado, propuesta, aplicada_en, aplicada').eq('sesion_id', sesion).maybeSingle(),
    sgc.from('validacion_sesion').select('proceso_ref').eq('id', sesion).maybeSingle(),
  ])
  if (!r || !v) return { error: 'No se encontró la propuesta.' }
  if (r.estado !== 'listo') return { error: 'La propuesta todavía no está lista.' }
  if (r.aplicada_en && (await vigenteDeAplicada(createAdminClient(), r.aplicada as Aplicada | null))) return { error: 'Esta propuesta ya se pasó a borradores.' }
  const ref = v.proceso_ref
  const propuesta = r.propuesta as unknown as Propuesta
  const docsElegidos = new Set(sel.documentos ?? [])
  const total = Object.values(sel.flujos).reduce((n, xs) => n + xs.length, 0) + sel.campos.length + docsElegidos.size
  if (!total) return { error: 'Marca al menos un cambio.' }
  const motivo = (sel.motivo?.trim() || 'Validación grabada con el dueño del proceso').slice(0, 500)

  const creados: Required<Pick<Aplicada, 'flujos' | 'campos' | 'documentos'>> & Pick<Aplicada, 'caracterizacion'> = { flujos: [], campos: [], documentos: [], caracterizacion: null }
  const avisos: string[] = []
  for (const f of propuesta.flujos) {
    const ids = new Set(sel.flujos[f.clave] ?? [])
    const elegidos = f.cambios.filter((c) => ids.has(c.id))
    if (!elegidos.length) continue
    const { data: base } = await sgc.from('flujo_version').select('id, flujo_id, contenido').eq('id', f.base_id).maybeSingle()
    if (!base) { avisos.push(`El recorrido «${f.nombre}»: su versión base ya no se puede leer.`); continue }
    const { contenido, fallidos } = aplicarCambios(aContenido(base.contenido), elegidos)
    if (fallidos.length) avisos.push(`El recorrido «${f.nombre}»: ${fallidos.length} cambio(s) no se pudieron aplicar.`)
    const g = await guardarFlujo({ flujo: base.flujo_id, proceso: ref, contenido, base: base.id, motivo })
    if (g.error || !g.version) { avisos.push(`El recorrido «${f.nombre}»: ${g.error ?? 'no se guardó'}`); continue }
    creados.flujos.push({ clave: f.clave, version: g.version })
  }
  const porId = new Map(propuesta.caracterizacion.map((c) => [c.id, c]))
  for (const x of sel.campos) {
    const c = porId.get(x.id)
    if (!c) continue
    const g = await guardarCampoProceso(ref, c.campo, x.texto ?? c.propuesto)
    if (g.error) { avisos.push(`${c.campo}: ${g.error}`); continue }
    creados.campos.push(c.campo)
  }
  if (creados.campos.length) {
    const { data: b } = await sgc.from('proceso').select('id, version').eq('ref', ref).is('escenario_id', null).eq('estado', 'borrador').maybeSingle()
    creados.caracterizacion = b ? { id: b.id, version: b.version } : null
  }
  // Los documentos del SGC: sobre la misma versión que leyó la IA, sección por sección, al borrador de quien acepta.
  for (const d of propuesta.documentos ?? []) {
    const elegidos = d.cambios.filter((c) => docsElegidos.has(c.id))
    if (!elegidos.length) continue
    const [{ data: base }, { data: abiertas }, { data: vigente }] = await Promise.all([
      sgc.from('documento_version').select('id, contenido').eq('id', d.base_id).maybeSingle(),
      sgc.from('documento_version').select('id, estado').eq('documento_id', d.documento_id).in('estado', ['borrador', 'en_revision']),
      sgc.from('documento_version').select('id').eq('documento_id', d.documento_id).eq('estado', 'vigente').maybeSingle(),
    ])
    if (!base) { avisos.push(`${d.codigo}: su versión base ya no se puede leer.`); continue }
    if (abiertas?.length) { avisos.push(`${d.codigo}: ya tiene una versión ${abiertas[0].estado === 'en_revision' ? 'en revisión' : 'en borrador'}; pásale los cambios a mano.`); continue }
    if (vigente && vigente.id !== d.base_id) { avisos.push(`${d.codigo}: cambió desde la sesión (hay otra versión vigente); vuelve a analizar.`); continue }
    const contenido = (base.contenido ?? { secciones: [] }) as unknown as Contenido
    const tobe = aplicarCambiosDocumento({ secciones: contenido.secciones ?? [] }, elegidos)
    if (tobe.fallidos.length) avisos.push(`${d.codigo}: ${tobe.fallidos.length} cambio(s) no se pudieron aplicar.`)
    let version: string | null = null
    for (const i of tobe.secciones) {
      const sec = tobe.contenido.secciones[i]
      const g = await guardarSeccion(d.documento_id, i, sec.titulo, sec.bloques, motivo)
      if (g.error) { avisos.push(`${d.codigo}: ${g.error}`); break }
      version = (g as { version?: string }).version ?? version
    }
    if (version) creados.documentos.push({ documento_id: d.documento_id, codigo: d.codigo, version })
  }
  if (!creados.flujos.length && !creados.campos.length && !creados.documentos.length) return { error: avisos.join(' ') || 'No se creó nada.' }
  const { error } = await sgc.rpc('anotar_propuesta_aplicada', { p_sesion: sesion, p_aplicada: { ...creados, seleccion: sel, avisos } as never })
  if (error) avisos.push(`No se anotó en la sesión: ${mensaje(error)}`)
  revalidatePath(`/sistema/nucleo/procesos/${ref}`)
  const partes = [
    creados.flujos.length ? `${creados.flujos.length} recorrido(s) con versión nueva en borrador` : '',
    creados.campos.length ? `${creados.campos.length} campo(s) de la caracterización en el borrador` : '',
    creados.documentos.length ? `${creados.documentos.length} documento(s) del SGC con versión nueva en borrador` : '',
  ].filter(Boolean)
  return { ok: `Listo: ${partes.join(' y ')}. Revísalos y envíalos a revisión; los aprueba otra persona con «Aprobar cambios».${avisos.length ? ` Ojo: ${avisos.join(' ')}` : ''}`, creados }
}

/** Envía a revisión lo que se creó con la propuesta (cada recorrido y la caracterización), con el motivo de la sesión. */
export async function enviarLoAplicado(sesion: string): Promise<Resultado> {
  const s = await requerirPermiso('sistema:procesos')
  if (!puede(s, 'sistema:procesos', 'editar')) return { error: 'No tienes permiso para editar procesos.' }
  if (!UUID.test(sesion)) return { error: 'Sesión no válida.' }
  const supabase = await createClient()
  const sgc = supabase.schema('sgc')
  const [{ data: r }, { data: v }] = await Promise.all([
    sgc.from('validacion_resultado').select('aplicada').eq('sesion_id', sesion).maybeSingle(),
    sgc.from('validacion_sesion').select('proceso_ref').eq('id', sesion).maybeSingle(),
  ])
  const a = r?.aplicada as (Aplicada & { seleccion?: Seleccion }) | null
  if (!a || !v) return { error: 'Todavía no se ha pasado nada a borradores.' }
  const motivo = a.seleccion?.motivo?.trim() || 'Validación grabada con el dueño del proceso'
  const hechos: string[] = [], avisos: string[] = []
  for (const f of a.flujos ?? []) {
    const { data: fv } = await sgc.from('flujo_version').select('estado').eq('id', f.version).maybeSingle()
    if (fv?.estado !== 'borrador') continue
    const e = await enviarFlujo(f.version, v.proceso_ref, motivo)
    if (e.error) avisos.push(`Recorrido ${f.clave}: ${e.error}`)
    else hechos.push(`recorrido ${f.clave}`)
  }
  if (a.campos?.length) {
    const { data: b } = await sgc.from('proceso').select('id').eq('ref', v.proceso_ref).is('escenario_id', null).eq('estado', 'borrador').maybeSingle()
    if (b) {
      const e = await enviarCaracterizacion(v.proceso_ref, motivo)
      if (e.error) avisos.push(`Caracterización: ${e.error}`)
      else hechos.push('la caracterización')
    }
  }
  for (const d of a.documentos ?? []) {
    const { data: dv } = await sgc.from('documento_version').select('estado').eq('id', d.version).maybeSingle()
    if (dv?.estado !== 'borrador') continue
    const e = await enviarDocumento(d.documento_id, d.version, motivo)
    if (e.error) avisos.push(`${d.codigo}: ${e.error}`)
    else hechos.push(d.codigo)
  }
  if (!hechos.length) return { error: avisos.join(' ') || 'No queda nada en borrador por enviar.' }
  return { ok: `Enviado a revisión: ${hechos.join(', ')}. Lo aprueba otra persona con «Aprobar cambios».${avisos.length ? ` Ojo: ${avisos.join(' ')}` : ''}` }
}
