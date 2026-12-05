import { mismoSecreto, secretoAsistente } from '@/lib/asistente/motor/servicio'
import { lanzarProcesamiento } from '@/lib/validacion/lanzar'
import { pendientes } from '@/lib/validacion/proceso/ejecutor'

/**
 * El reloj de la validación grabada procesada: retoma las sesiones con trabajo pendiente y sin nadie encima (una
 * invocación que murió, un relanzamiento que no llegó). Lo llama pg_cron cada pocos minutos con el secreto del
 * asistente en `x-asistente-secreto`; sin él responde 401 y no dice nada más. Pública en `lib/supabase/sesion.ts`.
 */
export async function POST(req: Request) {
  let secreto: string
  try { secreto = secretoAsistente() } catch { return new Response(null, { status: 503 }) }
  if (!mismoSecreto(req.headers.get('x-asistente-secreto'), secreto)) return new Response(null, { status: 401 })
  const ids = await pendientes()
  const origen = new URL(req.url).origin
  const lanzadas: string[] = []
  for (const id of ids) {
    try { await lanzarProcesamiento(id, origen); lanzadas.push(id) } catch { /* el próximo tic lo intenta */ }
  }
  return Response.json({ pendientes: ids.length, lanzadas: lanzadas.length })
}
