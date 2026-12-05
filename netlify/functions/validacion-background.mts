/**
 * La función de fondo de la validación grabada procesada: transcribe (Azure por lotes) y arma la propuesta de la IA
 * (NUC-PRO-IA-05) de una sesión, hasta ~13 min por invocación. Mientras Azure sigue transcribiendo, se relanza sola.
 * Solo la llaman `lanzarProcesamiento()` y la ruta del reloj, con el secreto compartido del asistente; recibe solo el
 * id de la sesión.
 *
 * Importa con rutas relativas y nada de Next ni de `server-only`: no corre dentro del servidor de Next.
 */
import { procesarValidacion } from '../../lib/validacion/proceso/ejecutor'
import { mismoSecreto, secretoAsistente, urlBase } from '../../lib/asistente/motor/servicio'

const ejecutar = async (req: Request) => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 })
  if (!mismoSecreto(req.headers.get('x-asistente-secreto'), secretoAsistente())) return new Response('No autorizado', { status: 401 })
  const { sesion, vuelta } = (await req.json().catch(() => ({}))) as { sesion?: string; vuelta?: number }
  if (!sesion || !/^[0-9a-f-]{36}$/.test(sesion)) return new Response('Falta la sesión', { status: 400 })
  const r = await procesarValidacion(sesion, Date.now() + 13 * 60_000)
  const n = Number(vuelta ?? 0) + 1
  if (r === 'sigue' && n < 30) {
    // Azure sigue: otra invocación retoma (cada una espera hasta ~13 min). Si no llega, el reloj de pg_cron la recoge.
    await fetch(`${(process.env.URL || urlBase()).replace(/\/$/, '')}/.netlify/functions/validacion-background`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-asistente-secreto': secretoAsistente() },
      redirect: 'manual',
      body: JSON.stringify({ sesion, vuelta: n }),
    }).catch(() => {})
  }
  return new Response(null, { status: 202 })
}

export default ejecutar
