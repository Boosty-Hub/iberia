import Link from 'next/link'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { reloj } from '@/lib/validacion/secciones'
import { SECCIONES_VALIDACION } from '@/lib/validacion/datos'
import { Chip } from './vivos'
import { aContenido } from '@/lib/plataforma/flujos'
import { textoDeCampo, type Propuesta } from '@/lib/validacion/proceso/propuesta'
import { vigenteDeAplicada, type Aplicada } from '@/lib/validacion/proceso/aplicada'
import type { Contenido } from '@/lib/plataforma/procesos-vivos'
import type { MarcaGrabada, TramoGrabado } from './validaciones-cliente'
import { SesionValidacion, type BaseFlujoVista, type ResultadoVista } from './validacion-resultado'

/**
 * Pestaña «Validaciones» del proceso: las sesiones grabadas con el dueño, con su audio y sus marcas (por paso del flujo
 * desde el 4-dic-2026; las primeras, por sección de la caracterización).
 * Las ve quien puede editar procesos (la RLS de sgc.validacion_* lo exige).
 */

const ESTADO: Record<string, { texto: string; tono: string }> = {
  grabando: { texto: 'Grabando o sin terminar', tono: 'sugerido' },
  guardando: { texto: 'Guardando', tono: 'sugerido' },
  completa: { texto: 'Completa', tono: 'ok' },
  incompleta: { texto: 'Incompleta', tono: 'sin' },
  descartada: { texto: 'Descartada', tono: 'gris' },
}
const TITULO = new Map(SECCIONES_VALIDACION.map((s) => [s.clave, s.titulo]))

type Participante = { nombre: string; cargo?: string; rol?: string }

export async function ValidacionesProceso({ refProceso, editar }: { refProceso: string; editar: boolean }) {
  if (!editar) return <p className="p-5 text-sm text-marca-500">Las sesiones grabadas las consulta quien puede editar procesos.</p>
  const supabase = await createClient()
  const { data: sesiones, error } = await supabase.schema('sgc').from('validacion_sesion')
    .select('id, estado, iniciada_en, terminada_en, duracion_ms, partes, bytes, participantes, faltantes, validacion_tramo!validacion_tramo_sesion_id_fkey(numero, inicio_ms, mime, duracion_ms), validacion_parte!validacion_parte_sesion_id_fkey(tramo, indice, ruta), validacion_marca(id, seccion, t_ms, estado, nota, flujo_clave, paso_id)')
    .eq('proceso_ref', refProceso).order('iniciada_en', { ascending: false })
  if (error) return <p className="p-5 text-sm text-acento-700">No se pudieron leer las sesiones: {error.message}</p>
  // Lo procesado (fases 2 y 3): el resultado de cada sesión, las versiones base de los recorridos que propone cambiar
  // y la caracterización de hoy (la propuesta en curso o la vigente), para la vista «Hoy | To-be».
  const ids = (sesiones ?? []).map((x) => x.id)
  const sgc = supabase.schema('sgc')
  const [{ data: resultados }, { data: versiones }] = await Promise.all([
    ids.length ? sgc.from('validacion_resultado').select('sesion_id, estado, paso, error, minuta, propuesta, transcripcion, costo_usd, aplicada_en, aplicada').in('sesion_id', ids) : Promise.resolve({ data: [] }),
    sgc.from('proceso').select('version, estado, ficha').eq('ref', refProceso).is('escenario_id', null).order('version', { ascending: false }),
  ])
  const porSesion = new Map((resultados ?? []).map((r) => [r.sesion_id, r]))
  const baseIds = [...new Set((resultados ?? []).flatMap((r) => ((r.propuesta as Propuesta | null)?.flujos ?? []).map((f) => f.base_id)))]
  const { data: fvs } = baseIds.length ? await sgc.from('flujo_version').select('id, numero, estado, contenido, flujo:flujo_id(clave, nombre)').in('id', baseIds) : { data: [] }
  const porVersion = new Map((fvs ?? []).map((v) => [v.id, v]))
  // La versión base de cada documento que la propuesta cambia (con la sesión de quien mira: si no ve el documento, solo el to-be).
  const docIds = [...new Set((resultados ?? []).flatMap((r) => ((r.propuesta as Propuesta | null)?.documentos ?? []).map((d) => d.base_id)))]
  const { data: dvs } = docIds.length ? await sgc.from('documento_version').select('id, contenido').in('id', docIds) : { data: [] }
  const docBase = new Map((dvs ?? []).map((v) => [v.id, (v.contenido ?? { secciones: [] }) as unknown as Contenido]))
  // Lo que se pasó a borradores y sigue vivo (un borrador descartado ya no cuenta). Con la clave de servicio, porque un
  // borrador ajeno no se ve con la sesión; solo se pregunta si existe.
  const admin = createAdminClient()
  const vivas = new Map(await Promise.all((resultados ?? []).filter((r) => r.aplicada_en).map(async (r) => [r.sesion_id, await vigenteDeAplicada(admin, r.aplicada as Aplicada | null)] as const)))
  const vf = versiones?.find((x) => x.estado === 'borrador' || x.estado === 'en_revision') ?? versiones?.find((x) => x.estado === 'vigente') ?? versiones?.[0]
  const ficha = (vf?.ficha ?? {}) as Record<string, unknown>

  return (
    <div className="grid gap-3 p-5" data-pestana-validaciones>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-[80ch] text-[13px] text-marca-600">Cada sesión es una validación del to-be con el dueño, grabada con su consentimiento. El audio original se conserva sin cambios para volver a oírlo o reprocesarlo.</p>
        <Link href={`/sistema/nucleo/procesos/${refProceso}?p=flujo`} className="inline-flex h-8 items-center rounded-lg bg-[#2b2a28] px-3 text-xs font-semibold text-white hover:bg-marca-700">● Validar en el flujo</Link>
      </div>
      {!sesiones?.length && <p className="text-sm text-marca-500">Todavía no hay sesiones grabadas de este proceso.</p>}
      {(sesiones ?? []).map((s) => {
        const e = ESTADO[s.estado] ?? { texto: s.estado, tono: 'gris' }
        const partes = (s.validacion_parte ?? []) as { tramo: number; indice: number; ruta: string }[]
        const tramos: TramoGrabado[] = ((s.validacion_tramo ?? []) as { numero: number; inicio_ms: number; mime: string; duracion_ms: number | null }[])
          .sort((a, b) => a.numero - b.numero)
          .map((t) => ({ ...t, rutas: partes.filter((p) => p.tramo === t.numero).sort((a, b) => a.indice - b.indice).map((p) => p.ruta) }))
        const marcas: MarcaGrabada[] = ((s.validacion_marca ?? []) as Omit<MarcaGrabada, 'titulo'>[])
          .sort((a, b) => a.t_ms - b.t_ms)
          .map((m) => ({ ...m, titulo: m.seccion === 'flujo' && m.flujo_clave ? `Flujo · recorrido ${m.flujo_clave}` : TITULO.get(m.seccion) ?? m.seccion }))
        const gente = (s.participantes as Participante[]).map((p) => `${p.nombre}${p.cargo ? ` (${p.cargo})` : ''}`).join(', ')
        const duracion = s.duracion_ms ?? tramos.reduce((n, t) => n + (t.duracion_ms ?? 0), 0)
        const r = porSesion.get(s.id)
        const propuesta = (r?.propuesta ?? null) as Propuesta | null
        const viva = vivas.get(s.id) ?? null
        const vista: ResultadoVista | null = r ? { ...r, minuta: r.minuta as ResultadoVista['minuta'], propuesta, transcripcion: r.transcripcion as ResultadoVista['transcripcion'], aplicada: viva, aplicada_en: viva ? r.aplicada_en : null, costo_usd: Number(r.costo_usd ?? 0) } : null
        const docs: Record<string, Contenido> = {}
        for (const d of propuesta?.documentos ?? []) { const c = docBase.get(d.base_id); if (c) docs[d.documento_id] = c }
        const bases: Record<string, BaseFlujoVista> = {}
        for (const f of propuesta?.flujos ?? []) {
          const v = porVersion.get(f.base_id)
          if (v) bases[f.clave] = { clave: f.clave, nombre: f.nombre, numero: v.numero, estado: v.estado, contenido: aContenido(v.contenido) }
        }
        const fichaActual = Object.fromEntries((propuesta?.caracterizacion ?? []).map((c) => [c.campo, textoDeCampo(ficha, c.campo)]))
        return (
          <article key={s.id} className="grid gap-2 rounded-xl border border-[var(--borde)] p-4 text-[13px]" data-validacion={s.id}>
            <header className="flex flex-wrap items-center justify-between gap-2">
              <b>{new Date(s.iniciada_en).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Caracas' })} · {reloj(duracion)}</b>
              <Chip tono={e.tono}>{e.texto}</Chip>
            </header>
            <span className="text-marca-600">{gente}</span>
            <span className="text-[12px] text-marca-500">{partes.length} parte(s){s.bytes ? ` · ${(Number(s.bytes) / 1_048_576).toFixed(1)} MB` : ''} · {tramos.length} tramo(s) · {marcas.length} marca(s)</span>
            {s.estado === 'incompleta' && <span className="text-[12px] text-acento-700">Se cerró con partes faltantes; lo que llegó está completo y en orden.</span>}
            {(s.estado === 'grabando' || s.estado === 'guardando') && <span className="text-[12px] text-oro-800">Quien la grabó puede retomarla o terminarla desde la pestaña Flujo («Retomar»).</span>}
            <SesionValidacion sesion={s.id} refProceso={refProceso} tramos={tramos} marcas={marcas} terminada={s.estado === 'completa' || s.estado === 'incompleta'} resultado={vista} bases={bases} docs={docs} fichaActual={fichaActual} />
          </article>
        )
      })}
    </div>
  )
}
