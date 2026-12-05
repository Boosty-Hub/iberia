import 'server-only'
import { after } from 'next/server'
import { enOtraInvocacion, secretoAsistente, urlBase } from '@/lib/asistente/motor/servicio'

/**
 * Lanza el procesamiento de una sesión de validación grabada (`lib/validacion/proceso/ejecutor.ts`). En Netlify va a
 * la función de fondo `validacion-background` (15 min por invocación; se relanza sola mientras Azure transcribe); en
 * local, dentro de `after()`, sin límite. Usa el mismo secreto compartido del asistente (`ASISTENTE_SECRETO`).
 */
export async function lanzarProcesamiento(sesion: string, origen?: string): Promise<void> {
  if (enOtraInvocacion()) {
    const base = (process.env.URL || process.env.NEXT_PUBLIC_SITE_URL || origen || urlBase()).replace(/\/$/, '')
    const r = await fetch(`${base}/.netlify/functions/validacion-background`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-asistente-secreto': secretoAsistente() },
      redirect: 'manual',
      body: JSON.stringify({ sesion }),
    })
    if (r.status !== 202) throw new Error(`No se pudo lanzar el procesamiento (${r.status}).`)
    return
  }
  after(async () => {
    const { procesarValidacion } = await import('@/lib/validacion/proceso/ejecutor')
    for (let i = 0; i < 200; i++) {
      const r = await procesarValidacion(sesion, Date.now() + 10 * 60_000)
      if (r !== 'sigue') break
    }
  })
}
