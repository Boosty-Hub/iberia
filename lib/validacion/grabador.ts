import type { createClient } from '@/lib/supabase/client'


/**
 * Grabación de la validación del to-be (solo en el navegador). Pensada para 3 horas o más sin perder nada:
 *
 *   · MediaRecorder corta el audio en partes de 15 s. Cada parte se guarda PRIMERO en el equipo (IndexedDB) y
 *     después se sube directo a Storage (bucket `validaciones`) y se anota con `sgc.registrar_parte`. Solo cuando
 *     el servidor la confirma se borra del equipo. Sin red, las partes esperan y se suben al volver.
 *   · Ni la grabación ni la subida pasan por el servidor de la aplicación: un despliegue a mitad de sesión no la
 *     interrumpe. La sesión de Supabase se renueva sola durante horas.
 *   · Un tramo es una grabación continua. Pausar, retomar o perder el micrófono cierra el tramo y abre otro;
 *     `inicio_ms` dice dónde cae cada tramo en la línea de tiempo de la sesión.
 *   · El estado del tramo abierto vive también en localStorage: si la pestaña se cae, al volver se cierra con
 *     lo que de verdad se alcanzó a guardar y se suben las partes pendientes.
 */

type Db = ReturnType<typeof createClient>

export type ParteLocal = { clave: string; sesion: string; tramo: number; indice: number; mime: string; blob: Blob; creada: number }

const NOMBRE_DB = 'validaciones-grabadas'
const ALMACEN = 'partes'
export const CORTE_MS = 15_000
export const BITS_POR_SEGUNDO = 64_000

// ── IndexedDB ───────────────────────────────────────────────────────────────

let dbPromesa: Promise<IDBDatabase> | null = null
function abrirDb(): Promise<IDBDatabase> {
  dbPromesa ??= new Promise((resolver, rechazar) => {
    const r = indexedDB.open(NOMBRE_DB, 1)
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore(ALMACEN, { keyPath: 'clave' })
      s.createIndex('sesion', 'sesion')
    }
    r.onsuccess = () => resolver(r.result)
    r.onerror = () => { dbPromesa = null; rechazar(r.error) }
  })
  return dbPromesa
}

function enTransaccion<T>(modo: IDBTransactionMode, hacer: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return abrirDb().then((db) => new Promise((resolver, rechazar) => {
    const tx = db.transaction(ALMACEN, modo)
    const req = hacer(tx.objectStore(ALMACEN))
    tx.oncomplete = () => resolver(req ? req.result : undefined)
    tx.onerror = () => rechazar(tx.error)
    tx.onabort = () => rechazar(tx.error ?? new Error('Transacción abortada'))
  }))
}

export const claveParte = (sesion: string, tramo: number, indice: number) => `${sesion}/${tramo}-${indice}`
export const guardarParte = (p: ParteLocal) => enTransaccion('readwrite', (s) => { s.put(p) })
export const borrarParte = (clave: string) => enTransaccion('readwrite', (s) => { s.delete(clave) })
export async function partesPendientes(sesion?: string): Promise<ParteLocal[]> {
  const xs = (await enTransaccion<ParteLocal[]>('readonly', (s) => (sesion ? s.index('sesion').getAll(sesion) : s.getAll()))) ?? []
  return xs.sort((a, b) => a.tramo - b.tramo || a.indice - b.indice)
}

// ── Estado del tramo abierto (localStorage) ─────────────────────────────────

export type TramoAbierto = { sesion: string; tramo: number; partes: number; inicio: number; ultima: number }
const CLAVE_LS = (sesion: string) => `validacion:tramo:${sesion}`
export function leerTramoAbierto(sesion: string): TramoAbierto | null {
  try { return JSON.parse(localStorage.getItem(CLAVE_LS(sesion)) ?? 'null') } catch { return null }
}
function escribirTramoAbierto(t: TramoAbierto | null, sesion: string) {
  try { if (t) localStorage.setItem(CLAVE_LS(sesion), JSON.stringify(t)); else localStorage.removeItem(CLAVE_LS(sesion)) } catch { /* sin localStorage: queda el cierre del servidor */ }
}

// ── Formato ─────────────────────────────────────────────────────────────────

export function elegirMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus']) {
    if (MediaRecorder.isTypeSupported(m)) return m
  }
  return null
}
const mimeBase = (m: string) => m.split(';')[0].trim()
export const extension = (m: string) => (m.startsWith('audio/mp4') ? 'm4a' : m.startsWith('audio/ogg') ? 'ogg' : 'webm')
export const rutaParte = (sesion: string, tramo: number, indice: number, mime: string) => `${sesion}/${tramo}-${indice}.${extension(mime)}`

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))
const mensaje = (e: unknown) => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e))

/** Reintenta hasta que funcione (con espera creciente, hasta 30 s). Para lo que no se puede perder. */
async function insistir<T>(hacer: () => Promise<T>, alFallar?: (e: string) => void): Promise<T> {
  let espera = 1000
  for (;;) {
    try { return await hacer() } catch (e) {
      alFallar?.(mensaje(e))
      await Promise.race([dormir(espera), new Promise((r) => window.addEventListener('online', r, { once: true }))])
      espera = Math.min(espera * 2, 30_000)
    }
  }
}

// ── Subidor: la cola de partes hacia Storage ────────────────────────────────

export type EstadoSubida = { pendientes: number; subidas: number; bytes: number; error: string | null }

export class Subidor {
  private cola: ParteLocal[] = []
  private enCurso = false
  private esperando: (() => void)[] = []
  estado: EstadoSubida = { pendientes: 0, subidas: 0, bytes: 0, error: null }

  constructor(private db: Db, private alCambiar: (e: EstadoSubida) => void) {}

  private avisar(cambio: Partial<EstadoSubida>) {
    this.estado = { ...this.estado, ...cambio, pendientes: this.cola.length }
    this.alCambiar(this.estado)
  }

  encolar(p: ParteLocal) {
    if (!this.cola.some((x) => x.clave === p.clave)) this.cola.push(p)
    this.avisar({})
    void this.bucle()
  }

  /** Lo que quedó en el equipo de una sesión anterior (pestaña cerrada, red caída). */
  async recuperar(sesion: string): Promise<number> {
    const xs = await partesPendientes(sesion)
    for (const p of xs) if (!this.cola.some((x) => x.clave === p.clave)) this.cola.push(p)
    this.cola.sort((a, b) => a.tramo - b.tramo || a.indice - b.indice)
    this.avisar({})
    void this.bucle()
    return xs.length
  }

  vacia(): Promise<void> {
    if (!this.cola.length && !this.enCurso) return Promise.resolve()
    return new Promise((r) => this.esperando.push(r))
  }

  private async subir(p: ParteLocal) {
    const ruta = rutaParte(p.sesion, p.tramo, p.indice, p.mime)
    const { error } = await this.db.storage.from('validaciones').upload(ruta, p.blob, { contentType: mimeBase(p.mime), upsert: false })
    // Si ya estaba (se subió y se cortó antes de anotarla), vale: el crudo no se sobrescribe.
    if (error && !/exists|duplicate|409/i.test(`${error.message} ${(error as { statusCode?: string }).statusCode ?? ''}`)) throw error
    const { error: e2 } = await this.db.schema('sgc').rpc('registrar_parte', { p_sesion: p.sesion, p_tramo: p.tramo, p_indice: p.indice })
    if (e2) throw e2
    await borrarParte(p.clave)
  }

  private async bucle() {
    if (this.enCurso) return
    this.enCurso = true
    try {
      while (this.cola.length) {
        const p = this.cola[0]
        await insistir(() => this.subir(p), (e) => this.avisar({ error: navigator.onLine ? e : 'Sin conexión: las partes esperan guardadas en este equipo.' }))
        this.cola.shift()
        this.avisar({ subidas: this.estado.subidas + 1, bytes: this.estado.bytes + p.blob.size, error: null })
      }
    } finally {
      this.enCurso = false
      if (!this.cola.length) { const xs = this.esperando; this.esperando = []; xs.forEach((r) => r()) }
      else void this.bucle()
    }
  }
}

// ── Grabador: un MediaRecorder por tramo ────────────────────────────────────

export type EventoGrabador = { tipo: 'nivel'; rms: number } | { tipo: 'microfono' } | { tipo: 'error'; mensaje: string } | { tipo: 'parte'; tramo: number; indice: number }

export class Grabador {
  private rec: MediaRecorder | null = null
  private stream: MediaStream | null = null
  private audio: AudioContext | null = null
  private medidor: ReturnType<typeof setInterval> | null = null
  private guardando: Promise<unknown> = Promise.resolve()
  private bloqueo: WakeLockSentinel | null = null
  tramo = 0
  partes = 0
  inicioTramo = 0

  constructor(
    private db: Db,
    private sesion: string,
    /** Inicio de la sesión (ms epoch): la base de la línea de tiempo. */
    private inicioSesion: number,
    private mime: string,
    private subidor: Subidor,
    private alEvento: (e: EventoGrabador) => void,
  ) {}

  get grabando() { return this.rec?.state === 'recording' }

  /** Abre un tramo nuevo y empieza a grabar. */
  async empezar(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
    const inicio = Date.now()
    const { data, error } = await this.db.schema('sgc').rpc('abrir_tramo', { p_sesion: this.sesion, p_inicio_ms: inicio - this.inicioSesion, p_mime: this.mime })
    if (error || data == null) { this.soltar(); throw new Error(error?.message ?? 'No se pudo abrir el tramo') }
    this.tramo = data
    this.partes = 0
    this.inicioTramo = inicio
    escribirTramoAbierto({ sesion: this.sesion, tramo: this.tramo, partes: 0, inicio, ultima: inicio }, this.sesion)

    const rec = new MediaRecorder(this.stream, { mimeType: this.mime, audioBitsPerSecond: BITS_POR_SEGUNDO })
    const tramo = this.tramo
    rec.ondataavailable = (e) => {
      if (!e.data.size) return
      const indice = this.partes++
      const p: ParteLocal = { clave: claveParte(this.sesion, tramo, indice), sesion: this.sesion, tramo, indice, mime: this.mime, blob: e.data, creada: Date.now() }
      // En orden y antes de nada: al equipo. Después a la cola de subida.
      this.guardando = this.guardando
        .then(() => insistir(() => guardarParte(p), (m) => this.alEvento({ tipo: 'error', mensaje: `No se pudo guardar en el equipo: ${m}` })))
        .then(() => {
          escribirTramoAbierto({ sesion: this.sesion, tramo, partes: indice + 1, inicio: this.inicioTramo, ultima: Date.now() }, this.sesion)
          this.subidor.encolar(p)
          this.alEvento({ tipo: 'parte', tramo, indice })
        })
    }
    rec.onerror = (e) => this.alEvento({ tipo: 'error', mensaje: `El grabador falló: ${mensaje((e as unknown as { error?: unknown }).error ?? e)}` })
    this.stream.getAudioTracks().forEach((t) => (t.onended = () => this.alEvento({ tipo: 'microfono' })))
    rec.start(CORTE_MS)
    this.rec = rec
    this.medir()
    void this.mantenerDespierto()
  }

  /** Detiene el tramo: espera la última parte, la guarda y cierra el tramo en el servidor con su número de partes. */
  async detener(motivo: 'detenida' | 'microfono' = 'detenida'): Promise<void> {
    const rec = this.rec
    if (rec && rec.state !== 'inactive') {
      await new Promise<void>((r) => { rec.addEventListener('stop', () => r(), { once: true }); rec.stop() })
    }
    this.rec = null
    await this.guardando
    this.soltar()
    if (!this.tramo) return
    const tramo = this.tramo, partes = this.partes, duracion = Date.now() - this.inicioTramo
    await insistir(async () => {
      const { error } = await this.db.schema('sgc').rpc('cerrar_tramo', { p_sesion: this.sesion, p_tramo: tramo, p_partes_total: partes, p_duracion_ms: duracion, p_motivo: motivo })
      if (error) throw error
    }, (m) => this.alEvento({ tipo: 'error', mensaje: `Cerrando el tramo: ${m}` }))
    escribirTramoAbierto(null, this.sesion)
    this.tramo = 0
  }

  private soltar() {
    if (this.medidor) clearInterval(this.medidor)
    this.medidor = null
    void this.audio?.close().catch(() => {})
    this.audio = null
    this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop() })
    this.stream = null
    void this.bloqueo?.release().catch(() => {})
    this.bloqueo = null
  }

  private medir() {
    if (!this.stream) return
    try {
      this.audio = new AudioContext()
      const fuente = this.audio.createMediaStreamSource(this.stream)
      const an = this.audio.createAnalyser()
      an.fftSize = 2048
      fuente.connect(an)
      const buf = new Float32Array(an.fftSize)
      this.medidor = setInterval(() => {
        an.getFloatTimeDomainData(buf)
        let s = 0
        for (const x of buf) s += x * x
        this.alEvento({ tipo: 'nivel', rms: Math.sqrt(s / buf.length) })
      }, 250)
    } catch { /* sin medidor no se deja de grabar */ }
  }

  /** Que la pantalla no se apague a mitad de la sesión (si el navegador lo permite). */
  async mantenerDespierto() {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible' && this.grabando && !this.bloqueo) {
        this.bloqueo = await navigator.wakeLock.request('screen')
        this.bloqueo.addEventListener('release', () => { this.bloqueo = null })
      }
    } catch { /* no es grave */ }
  }
}

/**
 * Si la pestaña se cayó con un tramo abierto, lo cierra con lo que se alcanzó a guardar en el equipo (antes de
 * abrir otro). Devuelve true si cerró alguno.
 */
export async function cerrarTramoHuerfano(db: Db, sesion: string): Promise<boolean> {
  const t = leerTramoAbierto(sesion)
  if (!t) return false
  const { error } = await db.schema('sgc').rpc('cerrar_tramo', { p_sesion: sesion, p_tramo: t.tramo, p_partes_total: t.partes, p_duracion_ms: Math.max(0, t.ultima - t.inicio), p_motivo: 'retomada' })
  if (!error) escribirTramoAbierto(null, sesion)
  return !error
}
