/**
 * La transcripción por lotes de Azure Speech (v3.2), en es-VE y separando quién habla.
 *
 * El endpoint rápido devuelve 429 en el recurso de Iberia (ver «La conversación con Ajito»); el de lotes sí funciona
 * (probado el 4-dic-2026 con un webm de MediaRecorder). Azure baja cada bloque por una URL firmada del bucket de
 * trabajo y responde cuando termina: el ejecutor pregunta cada tanto.
 * Sin Next y con rutas relativas: lo carga la función de fondo de Netlify.
 */
import type { Bloque } from './audio'

export type Frase = { t_ms: number; hasta_ms: number; hablante: string; texto: string; tramo: number }

function credenciales() {
  const clave = process.env.AZURE_SPEECH_KEY?.trim()
  const region = process.env.AZURE_SPEECH_REGION?.trim()
  if (!clave || !region) throw new Error('Faltan AZURE_SPEECH_KEY o AZURE_SPEECH_REGION.')
  return { clave, base: `https://${region}.api.cognitive.microsoft.com/speechtotext/v3.2/transcriptions` }
}

async function pedir(url: string, init: RequestInit = {}) {
  const { clave } = credenciales()
  const r = await fetch(url, { ...init, headers: { 'Ocp-Apim-Subscription-Key': clave, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
  const texto = await r.text()
  let j: Record<string, unknown> = {}
  try { j = texto ? JSON.parse(texto) : {} } catch { /* */ }
  if (!r.ok) throw new Error(`Azure respondió ${r.status}: ${String((j.message as string) ?? texto).slice(0, 300)}`)
  return j
}

/** Crea el trabajo con las URLs firmadas de los bloques (en el orden de `bloques`). Devuelve su URL. */
export async function crearTrabajo(urls: string[], nombre: string): Promise<string> {
  const { base } = credenciales()
  const j = await pedir(base, {
    method: 'POST',
    body: JSON.stringify({
      contentUrls: urls,
      locale: 'es-VE',
      displayName: nombre.slice(0, 200),
      properties: {
        diarizationEnabled: true,
        diarization: { speakers: { minCount: 1, maxCount: 6 } },
        punctuationMode: 'DictatedAndAutomatic',
        profanityFilterMode: 'None',
        timeToLiveHours: 48,
      },
    }),
  })
  const self = j.self as string | undefined
  if (!self) throw new Error('Azure no devolvió la dirección del trabajo.')
  return self
}

export type EstadoTrabajo = { estado: 'NotStarted' | 'Running' | 'Succeeded' | 'Failed'; error?: string }

export async function estadoTrabajo(url: string): Promise<EstadoTrabajo> {
  const j = await pedir(url)
  const estado = j.status as EstadoTrabajo['estado']
  const error = (j.properties as { error?: { message?: string } } | undefined)?.error?.message
  return { estado, error }
}

type ResultadoAzure = {
  source: string
  durationMilliseconds?: number
  recognizedPhrases: { offsetMilliseconds?: number; offsetInTicks?: number; durationMilliseconds?: number; durationInTicks?: number; speaker?: number; recognitionStatus?: string; nBest?: { display?: string; confidence?: number }[] }[]
}

/**
 * Las frases del trabajo terminado, en la línea de tiempo de la SESIÓN: el `inicio_ms` del tramo más, si el bloque es
 * un pedazo de un tramo largo, su desfase. Los hablantes se nombran por tramo («Voz 1»…): Azure no los reconoce entre
 * archivos, así que la IA los ubica por lo que dicen.
 */
export async function frasesDelTrabajo(url: string, bloques: Bloque[]): Promise<Frase[]> {
  const j = await pedir(`${url}/files?sasValidityInSeconds=3600`)
  const archivos = ((j.values as { kind: string; links: { contentUrl: string } }[]) ?? []).filter((f) => f.kind === 'Transcription')
  const salida: Frase[] = []
  for (const f of archivos) {
    const r = await fetch(f.links.contentUrl)
    if (!r.ok) throw new Error(`No se pudo leer un resultado de Azure (${r.status}).`)
    const res = (await r.json()) as ResultadoAzure
    // El resultado dice de qué URL salió: se empata con el bloque por su ruta.
    const fuente = decodeURIComponent(res.source ?? '')
    const b = bloques.find((x) => fuente.includes(`/validaciones-trabajo/${x.ruta}`)) ?? bloques.find((x) => fuente.includes(x.ruta))
    if (!b) continue
    const fr = (res.recognizedPhrases ?? []).filter((p) => p.recognitionStatus === 'Success' && p.nBest?.[0]?.display)
    const ms = (p: (typeof fr)[number]) => p.offsetMilliseconds ?? Math.round((p.offsetInTicks ?? 0) / 10_000)
    const dur = (p: (typeof fr)[number]) => p.durationMilliseconds ?? Math.round((p.durationInTicks ?? 0) / 10_000)
    // Un pedazo de webm conserva los tiempos del tramo: si las frases ya arrancan cerca del desfase, no se suma dos veces.
    const yaAbsoluto = b.desfase_ms > 0 && fr.length > 0 && ms(fr[0]) >= b.desfase_ms - 5_000
    const suma = b.inicio_ms + (yaAbsoluto ? 0 : b.desfase_ms)
    for (const p of fr) {
      salida.push({ t_ms: suma + ms(p), hasta_ms: suma + ms(p) + dur(p), hablante: `T${b.tramo}·Voz ${p.speaker ?? 1}`, texto: p.nBest![0].display!.trim(), tramo: b.tramo })
    }
  }
  salida.sort((a, b) => a.t_ms - b.t_ms)
  return salida
}

/** Borra el trabajo en Azure (los resultados viven 48 h igual; esto lo hace en el acto). */
export async function borrarTrabajo(url: string): Promise<void> {
  try { await pedir(url, { method: 'DELETE' }) } catch { /* se vence solo */ }
}
