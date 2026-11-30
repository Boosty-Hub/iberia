import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { aContenido, cifras, ESTADO_VERSION, ORIGEN_VERSION, type ContenidoFlujo, type EstadoVersion } from '@/lib/plataforma/flujos'
import type { DocEnlazado, Mapa } from '@/lib/plataforma/procesos-vivos'
import { Chip } from './vivos'
import { FlujoProceso, type DatosFlujo } from './flujo-cliente'

/**
 * El bloque «Flujo del proceso» (pestaña Flujo de la página del proceso). Lee con la sesión de quien mira: los flujos
 * del proceso, sus versiones (un borrador ajeno no llega: la RLS) y, de la versión que se muestra, los documentos que
 * cita (uno que no se puede ver sale «restringido»: código sí, título no) y el original de donde salió.
 */

type Fila = { id: string; flujo_id: string; numero: number; estado: EstadoVersion; origen: string; nota: string | null; motivo: string | null; creado_por: string | null; creado_en: string; vigente_desde: string | null; reemplazada_en: string | null }
type Fuente = { tipo?: string; documento_id?: string | null; codigo?: string | null; titulo?: string | null; archivo_id?: string | null; ruta?: string | null; ia?: boolean; que?: string | null }

/** Qué versión se muestra: la pedida; si no, el borrador propio, la vigente, la que está en revisión o la propuesta. */
function elegir(vs: Fila[], pedida: string | undefined, yo: string): Fila | null {
  return vs.find((v) => v.id === pedida)
    ?? vs.find((v) => v.estado === 'borrador' && v.creado_por === yo)
    ?? vs.find((v) => v.estado === 'vigente')
    ?? vs.find((v) => v.estado === 'en_revision')
    ?? vs.find((v) => v.estado === 'propuesta')
    ?? null
}

export async function BloqueFlujo({ refProceso, mapa, editar, yo, recorrido, version, docsProceso, editando }: {
  refProceso: string
  editando?: boolean
  mapa: Mapa
  editar: boolean
  yo: string
  recorrido?: string
  version?: string
  docsProceso: DocEnlazado[]
}) {
  const supabase = await createClient()
  const sgc = supabase.schema('sgc')
  const { data: flujos } = await sgc.from('flujo').select('id, clave, nombre, orden').eq('proceso_ref', refProceso).eq('activo', true).order('orden').order('clave')
  const ids = (flujos ?? []).map((f) => f.id)
  const { data: filas } = ids.length
    ? await sgc.from('flujo_version').select('id, flujo_id, numero, estado, origen, nota, motivo, creado_por, creado_en, vigente_desde, reemplazada_en').in('flujo_id', ids).order('numero', { ascending: false })
    : { data: [] as Fila[] }
  const versiones = (filas ?? []) as Fila[]
  const flujo = (flujos ?? []).find((f) => f.clave === recorrido || f.id === recorrido) ?? (flujos ?? [])[0] ?? null
  const propias = flujo ? versiones.filter((v) => v.flujo_id === flujo.id && v.estado !== 'descartada') : []
  const mostrada = elegir(propias, version, yo)
  const { data: completa } = mostrada
    ? await sgc.from('flujo_version').select('contenido, fuentes').eq('id', mostrada.id).single()
    : { data: null }
  const contenido: ContenidoFlujo = aContenido(completa?.contenido)
  const fuentes = (Array.isArray(completa?.fuentes) ? completa.fuentes : []) as Fuente[]

  // Documentos citados: se leen con la RLS de quien mira.
  const docIds = [...new Set(contenido.nodos.flatMap((n) => (n.documentos ?? []).map((d) => d.documento_id)).concat(fuentes.map((f) => f.documento_id)).filter((x): x is string => !!x))]
  const { data: docs } = docIds.length ? await sgc.from('documento').select('id, codigo, titulo, estado').in('id', docIds) : { data: [] }
  const vistos = new Map((docs ?? []).map((d) => [d.id, d]))
  const documentos: DatosFlujo['documentos'] = Object.fromEntries(docIds.map((id) => [id, vistos.get(id) ? { codigo: vistos.get(id)!.codigo, titulo: vistos.get(id)!.titulo, estado: vistos.get(id)!.estado } : null]))

  // El original: el archivo (Visio en PDF) o el documento del que salió.
  const archivoIds = fuentes.map((f) => f.archivo_id).filter((x): x is string => !!x)
  const { data: archivos } = archivoIds.length ? await sgc.from('documento_archivo').select('id, documento_id, nombre, estado').in('id', archivoIds) : { data: [] }
  const originales: DatosFlujo['originales'] = []
  for (const f of fuentes) {
    const a = (archivos ?? []).find((x) => x.id === f.archivo_id)
    if (a && a.estado === 'disponible') originales.push({ etiqueta: a.nombre, href: `/sistema/nucleo/documentos/${a.documento_id}?p=origen&archivo=${a.id}` })
    else if (f.documento_id && vistos.get(f.documento_id)) originales.push({ etiqueta: `${vistos.get(f.documento_id)!.codigo} ${vistos.get(f.documento_id)!.titulo}`, href: `/sistema/nucleo/documentos/${f.documento_id}?p=origen` })
  }

  // Los procesos a los que salta.
  const procesos: DatosFlujo['procesos'] = {}
  for (const n of contenido.nodos) {
    const r = n.otro_proceso?.proceso_ref
    const p = r ? mapa.porRef.get(r) : null
    if (r && p) procesos[r] = { codigo: p.codigo, nombre: p.nombre }
  }

  const { data: cargos } = editar ? await sgc.rpc('cargos_para_flujo') : { data: null }
  const otroBorrador = flujo ? versiones.find((v) => v.flujo_id === flujo.id && v.estado === 'borrador' && v.creado_por !== yo) : null

  const datos: DatosFlujo = {
    proceso: refProceso,
    recorridos: (flujos ?? []).map((f) => {
      const vs = versiones.filter((v) => v.flujo_id === f.id && v.estado !== 'descartada')
      const v = elegir(vs, undefined, yo)
      return { id: f.id, clave: f.clave, nombre: f.nombre, estado: v?.estado ?? null }
    }),
    flujo: flujo ? { id: flujo.id, clave: flujo.clave, nombre: flujo.nombre } : null,
    version: mostrada ? {
      id: mostrada.id, numero: mostrada.numero, estado: mostrada.estado, origen: mostrada.origen, nota: mostrada.nota, motivo: mostrada.motivo,
      mia: mostrada.creado_por === yo, ia: mostrada.creado_por === null,
    } : null,
    versiones: propias.map((v) => ({ id: v.id, numero: v.numero, estado: v.estado })),
    contenido,
    documentos,
    originales,
    procesos,
    fuente: fuentes[0] ? {
      codigo: fuentes[0].codigo ?? null, titulo: fuentes[0].titulo ?? null, tipo: ORIGEN_VERSION[mostrada?.origen ?? ''] ?? null,
      // Armado por IA combinando fuentes: se dice de cuáles y qué se tomó de cada una (sobrevive a las ediciones: viaja en `fuentes`).
      ia: fuentes.some((f) => f.ia) ? fuentes.filter((f) => f.ia).map((f) => `${f.codigo ?? 'la caracterización'}${f.que ? ` (${f.que})` : ''}`).join('; ') : null,
    } : null,
    editar: editar && !otroBorrador && !propias.some((v) => v.estado === 'en_revision'),
    bloqueo: otroBorrador ? 'Otra persona tiene un borrador abierto de este flujo.' : propias.some((v) => v.estado === 'en_revision') ? 'Hay una versión en revisión: se decide en la Bandeja de quien aprueba.' : null,
    cargos: (cargos ?? []).map((c) => ({ id: c.id, nombre: c.nombre, familia: c.familia, sinonimos: c.sinonimos ?? [] })),
    docsProceso: docsProceso.map((d) => ({ id: d.id, codigo: d.codigo, titulo: d.titulo })),
    editando,
  }
  return <FlujoProceso key={mostrada?.id ?? flujo?.id ?? 'sin-flujo'} datos={datos} />
}

/** Las versiones del flujo, para la pestaña Versiones: ninguna se borra. */
export async function VersionesFlujo({ refProceso }: { refProceso: string }) {
  const supabase = await createClient()
  const sgc = supabase.schema('sgc')
  const { data: flujos } = await sgc.from('flujo').select('id, clave, nombre').eq('proceso_ref', refProceso).eq('activo', true).order('orden')
  if (!flujos?.length) return null
  const { data: vs } = await sgc.from('flujo_version').select('id, flujo_id, numero, estado, origen, motivo, nota, creado_en, vigente_desde, reemplazada_en, contenido').in('flujo_id', flujos.map((f) => f.id)).order('numero', { ascending: false })
  const tono = (e: string) => (e === 'vigente' ? 'ok' : e === 'propuesta' || e === 'borrador' || e === 'en_revision' ? 'sugerido' : 'gris')
  return (
    <section className="grid gap-2" data-versiones-flujo>
      <h3 className="mt-2 font-mono text-[11px] uppercase tracking-wider text-marca-500">Flujo del proceso</h3>
      {flujos.map((f) => (
        <div key={f.id} className="grid gap-1.5">
          {flujos.length > 1 && <b className="text-[13px]">{f.nombre}</b>}
          {(vs ?? []).filter((v) => v.flujo_id === f.id).map((v) => {
            const c = cifras(aContenido(v.contenido))
            return (
              <div key={v.id} data-version-flujo={v.estado} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--borde)] px-4 py-2.5 text-[13px]">
                <span className="min-w-0">
                  <b>v{v.numero}</b> · {v.motivo ?? ORIGEN_VERSION[v.origen] ?? v.origen}
                  <span className="block text-[11.5px] text-marca-500">
                    {c.actividades} actividades · {c.decisiones} decisiones · {c.carriles} carriles
                    {v.vigente_desde ? ` · vigente desde ${v.vigente_desde.split('-').reverse().join('/')}` : ''}
                    {v.reemplazada_en ? ` · reemplazada el ${v.reemplazada_en.split('-').reverse().join('/')}` : ''}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Chip tono={tono(v.estado)}>{ESTADO_VERSION[v.estado as EstadoVersion] ?? v.estado}</Chip>
                  <Link className="text-[12.5px] underline" href={`/sistema/nucleo/procesos/${refProceso}?p=flujo&r=${f.clave}&fv=${v.id}`}>Ver</Link>
                </span>
              </div>
            )
          })}
        </div>
      ))}
    </section>
  )
}
