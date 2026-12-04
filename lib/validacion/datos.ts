import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { aContenido, type ContenidoFlujo } from '@/lib/plataforma/flujos'
import { CAMPOS_CARACTERIZACION } from '@/lib/plataforma/procesos-vivos'

type Cliente = Awaited<ReturnType<typeof createClient>>

export type Pregunta = { seccion: string; titulo: string; base: string; ayuda: string | null; especifica: string | null; origen: 'ia' | 'manual' | null; orden: number }

/**
 * Lo que se lee en la sesión: la misma caracterización que muestra la página del proceso (la propuesta en curso si
 * la hay; si no, la vigente; si no, la última) y el flujo principal vigente (o su última versión no descartada).
 * Con la sesión de quien mira.
 */
export async function leerLoQueEsta(supabase: Cliente, ref: string): Promise<{ versionId: string | null; version: number | null; estado: string | null; ficha: Record<string, unknown>; flujo: ContenidoFlujo | null; flujoNumero: number | null }> {
  const sgc = supabase.schema('sgc')
  const [{ data: versiones }, { data: flujos }] = await Promise.all([
    sgc.from('proceso').select('id, version, estado, ficha').eq('ref', ref).is('escenario_id', null).order('version', { ascending: false }),
    sgc.from('flujo').select('id, clave, orden').eq('proceso_ref', ref).eq('activo', true).order('orden'),
  ])
  const v = versiones?.find((x) => x.estado === 'borrador' || x.estado === 'en_revision') ?? versiones?.find((x) => x.estado === 'vigente') ?? versiones?.[0] ?? null
  const principal = flujos?.find((f) => f.clave === 'principal') ?? flujos?.[0] ?? null
  let flujo: ContenidoFlujo | null = null, flujoNumero: number | null = null
  if (principal) {
    const { data: fv } = await sgc.from('flujo_version').select('numero, estado, contenido').eq('flujo_id', principal.id).neq('estado', 'descartada').order('numero', { ascending: false })
    const elegida = fv?.find((x) => x.estado === 'vigente') ?? fv?.[0] ?? null
    if (elegida) { flujo = aContenido(elegida.contenido); flujoNumero = elegida.numero }
  }
  return { versionId: v?.id ?? null, version: v?.version ?? null, estado: v?.estado ?? null, ficha: (v?.ficha ?? {}) as Record<string, unknown>, flujo, flujoNumero }
}

/** Las preguntas de las 16 secciones: la base y, si la hay, la específica del proceso. */
export async function leerPreguntas(supabase: Cliente, ref: string): Promise<Pregunta[]> {
  const sgc = supabase.schema('sgc')
  const [{ data: base }, { data: propias }] = await Promise.all([
    sgc.from('pregunta_base').select('seccion, titulo, pregunta, ayuda, orden').order('orden'),
    sgc.from('pregunta_proceso').select('seccion, pregunta, origen').eq('proceso_ref', ref),
  ])
  const porSeccion = new Map((propias ?? []).map((p) => [p.seccion, p]))
  return (base ?? []).map((b) => ({
    seccion: b.seccion, titulo: b.titulo, base: b.pregunta, ayuda: b.ayuda, orden: b.orden,
    especifica: porSeccion.get(b.seccion)?.pregunta ?? null,
    origen: (porSeccion.get(b.seccion)?.origen as 'ia' | 'manual' | undefined) ?? null,
  }))
}

/**
 * Las secciones que se recorren en la validación grabada del to-be: las 15 de la caracterización (ISO 9001, 4.4.1)
 * y el flujo. Lo que se lee en voz alta sale de la versión vigente (o de la propuesta, si la hay).
 */
export const SECCIONES_VALIDACION = [...CAMPOS_CARACTERIZACION.map((c) => ({ clave: c.clave as string, titulo: c.titulo as string })), { clave: 'flujo', titulo: 'Flujo' }]

type Indicador = { nombre?: string; formula?: string | null; meta?: string | null; frecuencia?: string | null }

/** El contenido de una sección como renglones para leer en la sesión (vacío si no hay nada escrito). */
export function renglonesSeccion(ficha: Record<string, unknown>, clave: string, flujo?: ContenidoFlujo | null): string[] {
  if (clave === 'flujo') {
    if (!flujo?.nodos.length) return []
    const carril = new Map(flujo.carriles.map((c) => [c.clave, c.nombre ?? c.escrito ?? c.rol_generico ?? c.externo ?? null]))
    return flujo.nodos
      .filter((n) => n.tipo !== 'inicio' && n.tipo !== 'fin')
      .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
      .map((n) => `${n.tipo === 'decision' ? '¿' + n.texto.replace(/^¿|\?$/g, '') + '?' : n.texto}${n.carril && carril.get(n.carril) ? ` — ${carril.get(n.carril)}` : ''}`)
  }
  const v = ficha[clave]
  if (v == null || v === '') return []
  if (typeof v === 'string') return v.split('\n').map((x) => x.trim()).filter(Boolean)
  if (Array.isArray(v)) {
    return v.map((x) => {
      if (typeof x === 'string') return x
      const i = x as Indicador & { texto?: string }
      if (clave === 'indicadores') return [i.nombre, i.formula && `fórmula: ${i.formula}`, i.meta && `meta: ${i.meta}`, i.frecuencia && `frecuencia: ${i.frecuencia}`].filter(Boolean).join(' · ')
      return i.nombre ?? i.texto ?? JSON.stringify(x)
    })
  }
  if (typeof v === 'object') {
    // Actividades por fase PHVA.
    return Object.entries(v as Record<string, unknown>).flatMap(([fase, xs]) =>
      Array.isArray(xs) && xs.length ? [`${fase[0].toUpperCase()}${fase.slice(1)}:`, ...xs.map((x) => `  ${String(x)}`)] : [],
    )
  }
  return [String(v)]
}
