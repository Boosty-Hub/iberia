'use server'

import { revalidatePath } from 'next/cache'
import { puede, requerirPermiso } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Json } from '@/lib/database.types'
import type { ContenidoFlujo } from '@/lib/plataforma/flujos'

/**
 * Acciones del flujo del proceso. La única puerta de escritura son las funciones `sgc.*` (guardar al borrador propio,
 * enviar a la ruta de aprobación, descartar el borrador); aquí se vuelve a pedir el permiso. Solo funciones async.
 */

export type ResultadoFlujo = { error?: string; ok?: string; version?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIPOS = new Set(['inicio', 'fin', 'actividad', 'decision', 'subproceso', 'espera'])

function mensaje(e: { message?: string } | null): string {
  const m = e?.message ?? 'No se pudo.'
  return m.replace(/^.*?:\s*(?=[A-ZÁÉÍÓÚ«¿])/, '')
}

function bienFormado(c: ContenidoFlujo): boolean {
  return !!c && Array.isArray(c.carriles) && Array.isArray(c.nodos) && Array.isArray(c.aristas)
    && c.nodos.every((n) => n && typeof n.id === 'string' && TIPOS.has(n.tipo) && typeof n.texto === 'string' && n.texto.length <= 2000)
    && c.aristas.every((a) => a && typeof a.de === 'string' && typeof a.a === 'string')
}

/** Guarda el flujo en el borrador propio (lo abre como versión nueva si no hay). Sin `flujo`, crea el flujo del proceso. */
export async function guardarFlujo(args: { flujo: string | null; proceso: string; contenido: ContenidoFlujo; base?: string | null; motivo?: string; nombre?: string }): Promise<ResultadoFlujo> {
  const sesion = await requerirPermiso('sistema:procesos')
  if (!puede(sesion, 'sistema:procesos', 'editar')) return { error: 'No tienes permiso para editar procesos.' }
  if ((args.flujo && !UUID.test(args.flujo)) || !UUID.test(args.proceso) || (args.base && !UUID.test(args.base))) return { error: 'Flujo no válido.' }
  if (!bienFormado(args.contenido)) return { error: 'El flujo viene mal formado.' }
  if (JSON.stringify(args.contenido).length > 600_000) return { error: 'El flujo es demasiado grande: pártelo en recorridos.' }
  const supabase = await createClient()
  const { data, error } = await supabase.schema('sgc').rpc('guardar_flujo', {
    p_flujo: (args.flujo ?? null) as unknown as string, p_contenido: args.contenido as unknown as Json, p_motivo: args.motivo?.trim() || undefined,
    p_base: args.base ?? undefined, p_proceso: args.proceso, p_nombre: args.nombre?.trim() || undefined,
  })
  if (error) return { error: mensaje(error) }
  revalidatePath(`/sistema/nucleo/procesos/${args.proceso}`)
  return { ok: 'Guardado en tu borrador. La versión vigente no cambia hasta que se apruebe.', version: data as string }
}

export async function enviarFlujo(version: string, proceso: string, motivo?: string): Promise<ResultadoFlujo> {
  const sesion = await requerirPermiso('sistema:procesos')
  if (!puede(sesion, 'sistema:procesos', 'editar')) return { error: 'No tienes permiso para editar procesos.' }
  if (!UUID.test(version) || !UUID.test(proceso)) return { error: 'Versión no válida.' }
  const supabase = await createClient()
  const { error } = await supabase.schema('sgc').rpc('enviar_flujo', { p_version: version, p_motivo: motivo?.trim() || undefined })
  if (error) return { error: mensaje(error) }
  revalidatePath(`/sistema/nucleo/procesos/${proceso}`)
  revalidatePath('/sistema/bandeja')
  return { ok: 'Enviado a revisión. Lo aprueba otra persona con «Aprobar cambios».' }
}

export async function descartarBorradorFlujo(version: string, proceso: string): Promise<ResultadoFlujo> {
  const sesion = await requerirPermiso('sistema:procesos')
  if (!puede(sesion, 'sistema:procesos', 'editar')) return { error: 'No tienes permiso para editar procesos.' }
  if (!UUID.test(version) || !UUID.test(proceso)) return { error: 'Versión no válida.' }
  const supabase = await createClient()
  const { error } = await supabase.schema('sgc').rpc('descartar_borrador_flujo', { p_version: version })
  if (error) return { error: mensaje(error) }
  revalidatePath(`/sistema/nucleo/procesos/${proceso}`)
  return { ok: 'Borrador descartado.' }
}
