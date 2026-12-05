import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../database.types'

/**
 * Lo que una propuesta de la validación grabada dejó en borradores (`sgc.validacion_resultado.aplicada`) y cuánto de eso
 * sigue vivo. Un borrador que alguien descartó después ya no cuenta: si no queda nada, la sesión no dice «Ya se pasó a
 * borradores» y la propuesta se puede volver a pasar (pedido de Gabriel, 4-dic-2026: «si descarta, que no diga nada»).
 */
export type Aplicada = {
  flujos?: { clave: string; version: string }[]
  campos?: string[]
  /** La versión de la caracterización donde quedaron los campos (desde el 4-dic-2026). */
  caracterizacion?: { id: string; version: number } | null
  documentos?: { documento_id: string; codigo: string; version: string }[]
  avisos?: string[]
  seleccion?: unknown
}

export async function vigenteDeAplicada(supabase: SupabaseClient<Database>, a: Aplicada | null | undefined): Promise<Aplicada | null> {
  if (!a) return null
  const sgc = supabase.schema('sgc')
  const fvIds = (a.flujos ?? []).map((f) => f.version)
  const dvIds = (a.documentos ?? []).map((d) => d.version)
  const [{ data: fvs }, { data: dvs }, { data: pv }] = await Promise.all([
    fvIds.length ? sgc.from('flujo_version').select('id, estado').in('id', fvIds) : Promise.resolve({ data: [] as { id: string; estado: string }[] }),
    dvIds.length ? sgc.from('documento_version').select('id').in('id', dvIds) : Promise.resolve({ data: [] as { id: string }[] }),
    a.caracterizacion?.id ? sgc.from('proceso').select('id').eq('id', a.caracterizacion.id).maybeSingle() : Promise.resolve({ data: null }),
  ])
  const flujosVivos = new Set((fvs ?? []).filter((v) => v.estado !== 'descartada').map((v) => v.id))
  const docsVivos = new Set((dvs ?? []).map((v) => v.id))
  // Las propuestas pasadas antes del 4-dic-2026 no guardaron la versión de la caracterización: se dan por vivas.
  const campos = a.caracterizacion ? (pv ? a.campos ?? [] : []) : a.campos ?? []
  const vivo: Aplicada = {
    ...a,
    flujos: (a.flujos ?? []).filter((f) => flujosVivos.has(f.version)),
    campos,
    caracterizacion: campos.length ? a.caracterizacion ?? null : null,
    documentos: (a.documentos ?? []).filter((d) => docsVivos.has(d.version)),
  }
  return vivo.flujos!.length || vivo.campos!.length || vivo.documentos!.length ? vivo : null
}
