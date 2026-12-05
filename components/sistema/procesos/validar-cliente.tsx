'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CONSENTIMIENTO, ESTADO_MARCA, reloj, type EstadoMarca } from '@/lib/validacion/secciones'
import { Grabador, Subidor, cerrarTramoHuerfano, elegirMime, type EstadoSubida } from '@/lib/validacion/grabador'
import type { Pregunta } from '@/lib/validacion/datos'
import { guardarPregunta, proponerPreguntas } from '@/app/sistema/nucleo/procesos/[ref]/validar/acciones'
import { pedirProcesamiento } from '@/app/sistema/nucleo/procesos/[ref]/validar/procesar'

/**
 * La validación del to-be con el dueño, dentro de la pestaña Flujo (rediseño del 4-dic-2026): se muestra el flujo, el
 * dueño lo comenta paso a paso y, si hace falta, se edita ahí mismo. «● Validar» pide los participantes y su
 * consentimiento (ENT-005) y prende la grabación (lib/validacion/grabador.ts); el flujo sigue a la vista debajo de la
 * barra. Las marcas («se confirma», «cambia»…) van sobre el paso que esté tocado en el diagrama y guardan el minuto.
 *
 * Este componente envuelve al bloque del flujo y no se desmonta al cambiar de recorrido, de versión o al editar (en el
 * App Router los parámetros de búsqueda no reinician el estado). Mientras haya una sesión abierta no deja salir del
 * flujo por un enlace; si aun así se desmonta (botón «atrás»), cierra el tramo y la sesión queda para «Retomar».
 */

export type SesionAbierta = { id: string; iniciada_en: string; iniciada_texto: string; estado: string; participantes: Participante[]; partes: number }
type Participante = { nombre: string; cargo: string; rol: 'dueno' | 'validador' | 'otro'; consiente: boolean }
type Fase = 'inactiva' | 'preparar' | 'grabando' | 'pausada' | 'terminando' | 'terminada'
type MarcaLocal = { clave: string; seccion: string; flujo?: string | null; paso: string | null; t_ms: number; estado: EstadoMarca; nota: string; guardada: boolean }
type Faltante = { tramo: number; cerrado: boolean; esperadas: number | null; registradas: number; faltan: number[] }
export type PasoElegido = { id: string; texto: string; quien: string | null; flujo: string | null }

const SILENCIO_RMS = 0.004
const SILENCIO_MS = 90_000
/** La hora actual, para los manejadores de eventos (no se usa al pintar). */
const marcaDeTiempo = () => Date.now()
const LS_MARCAS = (s: string) => `validacion:marcas:${s}`
/** La pregunta de cada paso mientras se recorre el flujo. */
const PREGUNTA_PASO = '¿Así se hace este paso? ¿Quién lo hace, con qué documento o sistema, y qué debería cambiar?'

const BOTON = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--borde)] bg-white px-3 text-[13px] font-medium text-marca-800 hover:bg-marca-50 disabled:opacity-50'
const BOTON_PRINCIPAL = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2b2a28] px-4 text-[13px] font-semibold text-white hover:bg-marca-700 disabled:opacity-50'
const BOTON_ROJO = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-acento-600 px-4 text-[13px] font-semibold text-white hover:bg-acento-700 disabled:opacity-50'

// ── Lo que el flujo le cuenta a la validación: qué paso está tocado ─────────
type Contexto = {
  activa: boolean
  elegirPaso: (p: PasoElegido | null) => void
  /** Marca el paso tocado (desde el detalle del paso: en el teléfono la hoja del detalle tapa la barra). */
  marcar: (estado: EstadoMarca, nota: string) => void
  /** La última marca de cada paso en esta sesión. */
  marcasPorPaso: Record<string, EstadoMarca>
}
const ContextoValidacion = createContext<Contexto | null>(null)
/** Para el bloque del flujo: avisa qué paso está tocado (las marcas van sobre ese paso). Fuera de la validación, null. */
export function useValidacionFlujo() { return useContext(ContextoValidacion) }

export function ValidacionEnFlujo({ refProceso, dueno, preguntasIniciales, abiertas, iaDisponible, iaMotivo, children }: {
  refProceso: string
  dueno: string | null
  preguntasIniciales: Pregunta[]
  abiertas: SesionAbierta[]
  iaDisponible: boolean
  iaMotivo: string | null
  children: ReactNode
}) {
  const db = useMemo(() => createClient(), [])
  const router = useRouter()
  const [fase, setFase] = useState<Fase>('inactiva')
  const [preguntas, setPreguntas] = useState(preguntasIniciales)
  const [participantes, setParticipantes] = useState<Participante[]>([
    { nombre: '', cargo: '', rol: 'dueno', consiente: false },
    { nombre: '', cargo: '', rol: 'validador', consiente: false },
  ])
  const [sesion, setSesion] = useState<{ id: string; inicio: number } | null>(null)
  const [subida, setSubida] = useState<EstadoSubida>({ pendientes: 0, subidas: 0, bytes: 0, error: null })
  const [nivel, setNivel] = useState(0)
  const [silencioDesde, setSilencioDesde] = useState<number | null>(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const [aviso, setAviso] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paso, setPaso] = useState<PasoElegido | null>(null)
  const [marcas, setMarcas] = useState<MarcaLocal[]>([])
  const [nota, setNota] = useState('')
  const [faltantes, setFaltantes] = useState<Faltante[] | null>(null)
  const [resultado, setResultado] = useState<{ estado: string; partes: number; bytes: number; duracion_ms: number } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [procesando, setProcesando] = useState<{ ok?: boolean; error?: string } | null>(null)

  const subidor = useRef<Subidor | null>(null)
  const grabador = useRef<Grabador | null>(null)
  const mime = useRef<string | null>(null)
  const grabandoRef = useRef(false)
  const recuperadas = useRef(new Set<string>())

  // El subidor vive mientras esté abierta la pestaña Flujo: se crea una sola vez.
  useEffect(() => {
    subidor.current = new Subidor(db, setSubida)
    mime.current = elegirMime()
    void navigator.storage?.persist?.().catch(() => {})
  }, [db])
  // Lo que quedó en el equipo de una sesión sin terminar se sube solo (una vez por sesión).
  useEffect(() => {
    for (const a of abiertas) {
      if (recuperadas.current.has(a.id)) continue
      recuperadas.current.add(a.id)
      void subidor.current?.recuperar(a.id).catch(() => {})
    }
  }, [abiertas])

  // Si el bloque se desmonta grabando (botón «atrás»), se cierra el tramo: la sesión queda para «Retomar».
  useEffect(() => () => { if (grabador.current?.grabando) void grabador.current.detener('detenida') }, [])

  // Reloj de pantalla.
  useEffect(() => {
    if (fase !== 'grabando' && fase !== 'pausada') return
    const t = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [fase])

  // No cerrar la pestaña con algo por guardar.
  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => {
      if (grabandoRef.current || (subidor.current?.estado.pendientes ?? 0) > 0) { e.preventDefault(); e.returnValue = '' }
    }
    const alVolver = () => { if (document.visibilityState === 'visible') void grabador.current?.mantenerDespierto() }
    window.addEventListener('beforeunload', alSalir)
    document.addEventListener('visibilitychange', alVolver)
    return () => { window.removeEventListener('beforeunload', alSalir); document.removeEventListener('visibilitychange', alVolver) }
  }, [])

  // Con la sesión abierta no se sale del flujo por un enlace (sí se puede abrir otra pestaña con Ctrl + clic).
  const sesionAbierta = !!sesion && (fase === 'grabando' || fase === 'pausada' || fase === 'terminando')
  useEffect(() => {
    if (!sesionAbierta) return
    const alClic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return
      const u = new URL(a.href, location.href)
      if (u.origin === location.origin && u.pathname === location.pathname && u.searchParams.get('p') === 'flujo') return
      e.preventDefault()
      e.stopPropagation()
      setAviso('Mientras la sesión esté abierta no se sale del flujo: termínala con «Terminar y guardar». Para ver otra cosa, ábrela en otra pestaña (Ctrl + clic).')
    }
    window.addEventListener('click', alClic, true)
    return () => window.removeEventListener('click', alClic, true)
  }, [sesionAbierta])

  // Marcas: se guardan en el equipo y se reintentan hasta que el servidor las tenga.
  const guardarMarcasLocal = useCallback((s: string, xs: MarcaLocal[]) => { try { localStorage.setItem(LS_MARCAS(s), JSON.stringify(xs)) } catch { /* */ } }, [])
  const enviandoMarcas = useRef(false)
  const enviarMarcas = useCallback(async (s: string, xs: MarcaLocal[]) => {
    if (enviandoMarcas.current) return
    enviandoMarcas.current = true
    try {
      for (const m of xs.filter((x) => !x.guardada)) {
        const { error } = await db.schema('sgc').rpc('marcar_seccion', { p_sesion: s, p_seccion: m.seccion, p_t_ms: m.t_ms, p_estado: m.estado, p_nota: m.nota || undefined, p_flujo: m.flujo ?? undefined, p_paso: m.paso ?? undefined })
        if (error) break
        m.guardada = true
      }
      const copia = [...xs]
      setMarcas(copia)
      guardarMarcasLocal(s, copia)
    } finally { enviandoMarcas.current = false }
  }, [db, guardarMarcasLocal])
  useEffect(() => {
    if (!sesion) return
    const t = setInterval(() => { if (marcas.some((m) => !m.guardada)) void enviarMarcas(sesion.id, marcas) }, 15_000)
    return () => clearInterval(t)
  }, [sesion, marcas, enviarMarcas])

  const alEvento = useCallback((e: Parameters<ConstructorParameters<typeof Grabador>[5]>[0]) => {
    if (e.tipo === 'nivel') {
      setNivel(e.rms)
      setSilencioDesde((d) => (e.rms < SILENCIO_RMS ? d ?? Date.now() : null))
    } else if (e.tipo === 'error') setAviso(e.mensaje)
    else if (e.tipo === 'microfono') {
      setAviso('Se perdió el micrófono. Cerramos este tramo y volvemos a grabar con el que esté disponible…')
      void (async () => {
        const g = grabador.current
        if (!g) return
        await g.detener('microfono')
        try { await g.empezar(); setAviso('Grabando de nuevo (tramo nuevo).') } catch (x) { setFase('pausada'); grabandoRef.current = false; setAviso(`No se pudo volver a grabar: ${(x as Error).message}. Revisa el micrófono y toca «Seguir grabando».`) }
      })()
    }
  }, [])

  const crearGrabador = (id: string, inicio: number) => {
    grabador.current = new Grabador(db, id, inicio, mime.current!, subidor.current!, alEvento)
  }

  async function empezar() {
    setError(null)
    if (!mime.current) return setError('Este navegador no puede grabar audio. Usa Chrome, Edge o Safari actualizados.')
    const ps = participantes.filter((p) => p.nombre.trim())
    if (!ps.length) return setError('Anota al menos un participante.')
    if (ps.some((p) => !p.consiente)) return setError('Cada participante tiene que dar su consentimiento antes de grabar.')
    setOcupado(true)
    try {
      // Pedimos el micrófono antes de crear la sesión, para no dejar sesiones vacías si lo niegan.
      const prueba = await navigator.mediaDevices.getUserMedia({ audio: true })
      prueba.getTracks().forEach((t) => t.stop())
      const { data: id, error: e } = await db.schema('sgc').rpc('iniciar_validacion', {
        p_ref: refProceso, p_participantes: ps.map((p) => ({ ...p, nombre: p.nombre.trim(), cargo: p.cargo.trim() })), p_consentimiento: CONSENTIMIENTO, p_mime: mime.current, p_dispositivo: navigator.userAgent,
      })
      if (e || !id) throw new Error(e?.message ?? 'No se pudo crear la sesión')
      const { data: s } = await db.schema('sgc').from('validacion_sesion').select('iniciada_en').eq('id', id).single()
      const inicio = s ? Date.parse(s.iniciada_en) : marcaDeTiempo()
      recuperadas.current.add(id)
      setSesion({ id, inicio })
      crearGrabador(id, inicio)
      await grabador.current!.empezar()
      grabandoRef.current = true
      setFase('grabando')
      setMarcas([])
    } catch (x) {
      setError((x as Error).name === 'NotAllowedError' ? 'El navegador no dio permiso para usar el micrófono.' : (x as Error).message)
    } finally { setOcupado(false) }
  }

  async function retomar(a: SesionAbierta) {
    setError(null)
    if (!mime.current) return setError('Este navegador no puede grabar audio.')
    setOcupado(true)
    try {
      const inicio = Date.parse(a.iniciada_en)
      await cerrarTramoHuerfano(db, a.id)
      setSesion({ id: a.id, inicio })
      setParticipantes(a.participantes)
      crearGrabador(a.id, inicio)
      try { setMarcas(JSON.parse(localStorage.getItem(LS_MARCAS(a.id)) ?? '[]')) } catch { setMarcas([]) }
      setFase('pausada')
    } catch (x) { setError((x as Error).message) } finally { setOcupado(false) }
  }

  async function pausar() {
    setOcupado(true)
    try { await grabador.current?.detener('detenida'); grabandoRef.current = false; setFase('pausada') } finally { setOcupado(false) }
  }

  async function seguir() {
    setOcupado(true)
    setAviso(null)
    try { await grabador.current!.empezar(); grabandoRef.current = true; setFase('grabando') } catch (x) { setError((x as Error).message) } finally { setOcupado(false) }
  }

  async function terminar(forzar = false) {
    if (!sesion) return
    setOcupado(true)
    setFase('terminando')
    try {
      if (grabador.current?.grabando) await grabador.current.detener('detenida')
      grabandoRef.current = false
      // Lo que quede en el equipo tiene que llegar antes de cerrar.
      if (!forzar) await subidor.current?.vacia()
      await enviarMarcas(sesion.id, marcas)
      const { data, error: e } = await db.schema('sgc').rpc('terminar_validacion', { p_sesion: sesion.id, p_forzar: forzar })
      if (e) throw new Error(e.message)
      const r = data as { estado: string; faltan: Faltante[]; partes: number; bytes: number; duracion_ms: number }
      if (r.estado === 'guardando') { setFaltantes(r.faltan); return }
      setFaltantes(null)
      setResultado(r)
      setFase('terminada')
      // La transcripción y la propuesta de la IA se piden al terminar (corren en segundo plano).
      void pedirProcesamiento(sesion.id).then((p) => setProcesando(p.error ? { error: p.error } : { ok: true })).catch(() => {})
      router.refresh()
    } catch (x) { setError((x as Error).message) } finally { setOcupado(false) }
  }

  function marcar(estado: EstadoMarca, notaDada?: string) {
    if (!sesion) return
    const texto = [paso ? `Paso «${paso.texto}»${paso.quien ? ` (${paso.quien})` : ''}` : 'El flujo en general', (notaDada ?? nota).trim()].filter(Boolean).join(': ')
    const m: MarcaLocal = { clave: crypto.randomUUID(), seccion: 'flujo', flujo: paso?.flujo ?? null, paso: paso?.id ?? null, t_ms: marcaDeTiempo() - sesion.inicio, estado, nota: texto, guardada: false }
    const xs = [...marcas, m]
    setMarcas(xs)
    guardarMarcasLocal(sesion.id, xs)
    void enviarMarcas(sesion.id, xs)
    if (notaDada === undefined) setNota('')
  }
  // El contexto llama siempre a la versión más reciente de marcar sin cambiar en cada segundo del reloj.
  const marcarRef = useRef<(e: EstadoMarca, n?: string) => void>(() => {})
  useEffect(() => { marcarRef.current = marcar })
  const marcarDesdeFlujo = useCallback((e: EstadoMarca, n: string) => marcarRef.current(e, n), [])

  function cerrar() {
    setFase('inactiva'); setSesion(null); setResultado(null); setProcesando(null); setMarcas([]); setPaso(null); setError(null); setAviso(null)
    setParticipantes([{ nombre: '', cargo: '', rol: 'dueno', consiente: false }, { nombre: '', cargo: '', rol: 'validador', consiente: false }])
  }

  const activa = fase === 'grabando' || fase === 'pausada' || fase === 'terminando'
  const elegirPaso = useCallback((p: PasoElegido | null) => setPaso(p), [])
  const marcasPorPaso = useMemo(() => Object.fromEntries(marcas.filter((m) => m.paso).map((m) => [m.paso!, m.estado])), [marcas])
  const ctx = useMemo<Contexto>(() => ({ activa: activa && fase !== 'terminando', elegirPaso, marcar: marcarDesdeFlujo, marcasPorPaso }), [activa, fase, elegirPaso, marcarDesdeFlujo, marcasPorPaso])
  const transcurrido = sesion ? ahora - sesion.inicio : 0
  const silencio = fase === 'grabando' && silencioDesde && ahora - silencioDesde > SILENCIO_MS
  const delPaso = paso ? marcas.filter((m) => m.paso === paso.id) : []
  const pqFlujo = preguntas.find((p) => p.seccion === 'flujo')

  let barra: ReactNode = null
  if (fase === 'inactiva') {
    barra = (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[var(--borde)] bg-white px-4 py-2.5" data-validar-inactiva>
        <span className="min-w-0 flex-1 text-[13px] text-marca-600"><b className="text-marca-800">Validar con el dueño.</b> Se graba la sesión mientras recorren el flujo: el dueño comenta cada paso y lo que cambie se edita aquí mismo.</span>
        {abiertas.map((a) => (
          <span key={a.id} className="flex flex-wrap items-center gap-2 text-[12.5px] text-oro-900">
            Sesión sin terminar del {a.iniciada_texto}
            <button type="button" className={BOTON} disabled={ocupado} onClick={() => retomar(a)}>Retomar</button>
          </span>
        ))}
        <button type="button" className={BOTON_ROJO} onClick={() => { setError(null); setFase('preparar') }} data-validar>● Validar</button>
        {subida.pendientes > 0 && <span className="w-full text-[12px] text-oro-800">Subiendo {subida.pendientes} parte(s) de una sesión anterior que quedaron en este equipo…</span>}
        {error && <p className="w-full rounded-lg bg-acento-50 px-2 py-1 text-[12.5px] text-acento-700" role="alert">{error}</p>}
      </div>
    )
  } else if (fase === 'preparar') {
    barra = (
      <div className="grid gap-3 rounded-xl border border-[var(--borde)] bg-white p-4" data-validar-preparar>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Antes de grabar: quiénes están y su consentimiento</h2>
          <button type="button" className="text-[12.5px] text-marca-500 underline" onClick={() => setFase('inactiva')}>Cancelar</button>
        </div>
        {participantes.map((p, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1.2fr_1fr_auto_auto_auto] sm:items-center" data-participante>
            <input className="h-9 rounded-lg border border-[var(--borde)] px-2.5 text-[13.5px]" placeholder={p.rol === 'dueno' && dueno ? `Nombre (dueño: ${dueno})` : 'Nombre'} value={p.nombre} onChange={(e) => setParticipantes(participantes.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))} />
            <input className="h-9 rounded-lg border border-[var(--borde)] px-2.5 text-[13.5px]" placeholder="Cargo" value={p.cargo} onChange={(e) => setParticipantes(participantes.map((x, j) => (j === i ? { ...x, cargo: e.target.value } : x)))} />
            <select className="h-9 rounded-lg border border-[var(--borde)] px-2 text-[13px]" value={p.rol} onChange={(e) => setParticipantes(participantes.map((x, j) => (j === i ? { ...x, rol: e.target.value as Participante['rol'] } : x)))}>
              <option value="dueno">Dueño del proceso</option><option value="validador">Validador</option><option value="otro">Otro</option>
            </select>
            <label className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={p.consiente} onChange={(e) => setParticipantes(participantes.map((x, j) => (j === i ? { ...x, consiente: e.target.checked } : x)))} /> Da su consentimiento</label>
            {participantes.length > 1 ? <button type="button" className="text-[12px] text-marca-500 underline" onClick={() => setParticipantes(participantes.filter((_, j) => j !== i))}>Quitar</button> : <span />}
          </div>
        ))}
        <button type="button" className={`${BOTON} justify-self-start`} onClick={() => setParticipantes([...participantes, { nombre: '', cargo: '', rol: 'otro', consiente: false }])}>+ Participante</button>
        <div className="rounded-lg bg-marca-50 p-3 text-[13px]">
          <b className="block font-mono text-[10.5px] uppercase tracking-wider text-marca-500">Léelo en voz alta antes de grabar</b>
          {CONSENTIMIENTO}
        </div>
        <PreparaPreguntas refProceso={refProceso} preguntas={preguntas} setPreguntas={setPreguntas} iaDisponible={iaDisponible} iaMotivo={iaMotivo} />
        <p className="text-[12.5px] text-marca-600">La grabación aguanta horas: el audio se guarda en este equipo cada 15 segundos y se sube solo; si se cae la red, sigue grabando y sube al volver. Deja el equipo conectado a la corriente y esta pestaña abierta.</p>
        {error && <p className="rounded-lg bg-acento-50 px-3 py-2 text-[13px] text-acento-700" role="alert">{error}</p>}
        <button type="button" className={`${BOTON_ROJO} justify-self-start`} disabled={ocupado} onClick={empezar} data-empezar-grabacion>● Empezar a grabar</button>
      </div>
    )
  } else if (fase === 'terminada' && resultado) {
    barra = (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--borde)] bg-[#e6f4ec] px-4 py-3 text-[13px] text-[#1f5a3a]" data-validacion-terminada={resultado.estado}>
        <span className="min-w-0 flex-1"><b>{resultado.estado === 'completa' ? 'Sesión guardada completa.' : 'Sesión guardada incompleta.'}</b> {reloj(resultado.duracion_ms)} de audio en {resultado.partes} partes ({(resultado.bytes / 1_048_576).toFixed(1)} MB), con {marcas.length} marca(s). El audio original queda guardado y no se modifica.{' '}{procesando?.error ? <span className="text-acento-700">No se pudo pedir la transcripción: {procesando.error}</span> : 'Ahora se transcribe y la IA arma la minuta y la propuesta de cambios: la verás en Validaciones en unos minutos.'}</span>
        <Link className={BOTON_PRINCIPAL} href={`/sistema/nucleo/procesos/${refProceso}?p=validaciones`}>Ver la sesión</Link>
        <button type="button" className={BOTON} onClick={cerrar}>Cerrar</button>
      </div>
    )
  } else {
    barra = (
      <div className="sticky top-2 z-20 grid gap-2 rounded-xl border border-[var(--borde)] bg-white/95 px-4 py-2.5 shadow-sm backdrop-blur" data-validar-sesion={sesion?.id} data-barra-grabacion data-fase={fase}>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`inline-flex items-center gap-2 text-[13px] font-semibold ${fase === 'grabando' ? 'text-acento-700' : 'text-marca-600'}`}>
            <span className={`h-2.5 w-2.5 rounded-full ${fase === 'grabando' ? 'animate-pulse bg-acento-600' : 'bg-marca-300'}`} />
            {fase === 'grabando' ? 'Grabando' : fase === 'pausada' ? 'En pausa' : 'Guardando'}
          </span>
          <span className="font-mono text-[15px] tabular-nums" data-reloj>{reloj(transcurrido)}</span>
          <span className="h-2 w-24 overflow-hidden rounded-full bg-marca-100" title="Nivel del micrófono"><span className="block h-full bg-[#1f7a4d] transition-[width]" style={{ width: `${Math.min(100, Math.round(nivel * 400))}%` }} /></span>
          <span className="text-[12px] text-marca-600" data-subida={subida.pendientes}>
            {subida.subidas} parte(s) subida(s){subida.pendientes ? ` · ${subida.pendientes} por subir` : ' · todo arriba'} · {marcas.length} marca(s)
          </span>
          <span className="ml-auto flex gap-2">
            {fase === 'grabando' && <button type="button" className={BOTON} disabled={ocupado} onClick={pausar}>Pausar</button>}
            {fase === 'pausada' && <button type="button" className={BOTON_ROJO} disabled={ocupado} onClick={seguir} data-seguir>● Seguir grabando</button>}
            {fase !== 'terminando' && <button type="button" className={BOTON_PRINCIPAL} disabled={ocupado} onClick={() => terminar(false)} data-terminar>Terminar y guardar</button>}
          </span>
        </div>

        {fase !== 'terminando' && (
          <div className="grid gap-2 border-t border-[var(--borde)] pt-2" data-marcar-paso={paso?.id ?? ''}>
            <p className="text-[13px]">
              {paso ? <><b>Paso: {paso.texto}</b>{paso.quien ? <span className="text-marca-500"> · {paso.quien}</span> : null}{delPaso.length ? <span className="text-marca-500"> · ya marcado: {ESTADO_MARCA[delPaso[delPaso.length - 1].estado]}</span> : null}</> : <span className="text-marca-500">Toca un paso del flujo para marcarlo; sin paso tocado, la marca va al flujo en general.</span>}
            </p>
            <p className="text-[12.5px] text-marca-600">{PREGUNTA_PASO}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input className="h-9 min-w-[14rem] flex-1 rounded-lg border border-[var(--borde)] px-2.5 text-[13px]" placeholder="Nota rápida (opcional): qué cambia, quién, cuándo. La grabación guarda el resto." value={nota} onChange={(e) => setNota(e.target.value)} />
              {(['confirma', 'cambia', 'no_aplica', 'pendiente'] as const).map((e) => (
                <button key={e} type="button" className={e === 'cambia' ? BOTON_ROJO : e === 'confirma' ? BOTON_PRINCIPAL : BOTON} onClick={() => marcar(e)} disabled={!sesion} data-marcar={e}>
                  {ESTADO_MARCA[e]}
                </button>
              ))}
            </div>
            {(pqFlujo?.especifica || marcas.length > 0) && (
              <details className="text-[12.5px] text-marca-600">
                <summary className="cursor-pointer">Pregunta guía y marcas de la sesión</summary>
                {pqFlujo && <p className="mt-1">{pqFlujo.base}{pqFlujo.especifica ? <> <b className="text-marca-800">{pqFlujo.especifica}</b></> : null}</p>}
                <ul className="mt-1 grid gap-0.5">
                  {marcas.map((m) => <li key={m.clave}>{reloj(m.t_ms)} · {ESTADO_MARCA[m.estado]} · {m.nota}{m.guardada ? '' : ' · por guardar'}</li>)}
                </ul>
              </details>
            )}
          </div>
        )}

        {fase === 'terminando' && (
          <div className="grid gap-2 rounded-lg bg-[#e8f0fa] p-3 text-[13px] text-[#2c5d9c]" data-terminando>
            {faltantes ? (
              <>
                <b>Todavía faltan partes por llegar al servidor.</b>
                <ul className="list-disc pl-5">{faltantes.map((f) => <li key={f.tramo}>Tramo {f.tramo}: {f.cerrado ? `${f.registradas} de ${f.esperadas} partes${f.faltan.length ? ` (faltan ${f.faltan.slice(0, 10).join(', ')}${f.faltan.length > 10 ? '…' : ''})` : ''}` : 'sin cerrar'}</li>)}</ul>
                <span>Si este equipo tiene las partes, se suben solas: espera y vuelve a intentar. Si se perdieron (se borró el navegador, otro equipo), puedes cerrar la sesión como incompleta; lo que sí llegó queda guardado.</span>
                <span className="flex flex-wrap gap-2">
                  <button type="button" className={BOTON_PRINCIPAL} disabled={ocupado} onClick={() => terminar(false)}>Volver a intentar</button>
                  <button type="button" className={BOTON} disabled={ocupado} onClick={() => terminar(true)}>Cerrar como incompleta</button>
                  <button type="button" className={BOTON} disabled={ocupado} onClick={() => { setFaltantes(null); setFase('pausada') }}>Volver a la sesión</button>
                </span>
              </>
            ) : (
              <span>Guardando: {subida.pendientes ? `faltan ${subida.pendientes} parte(s) por subir…` : 'verificando que esté todo…'} No cierres esta pestaña.</span>
            )}
          </div>
        )}

        {subida.error && <p className="text-[12px] text-oro-800">{subida.error}</p>}
        {silencio && <p className="rounded-lg bg-acento-50 px-2 py-1 text-[12.5px] text-acento-700" role="alert">No se oye nada desde hace más de un minuto. Revisa que el micrófono esté encendido y cerca.</p>}
        {aviso && <p className="text-[12.5px] text-oro-800">{aviso}</p>}
        {error && <p className="rounded-lg bg-acento-50 px-2 py-1 text-[12.5px] text-acento-700" role="alert">{error}</p>}
      </div>
    )
  }

  return (
    <ContextoValidacion.Provider value={ctx}>
      {barra}
      {children}
    </ContextoValidacion.Provider>
  )
}

/** Los botones de marca dentro del detalle de un paso (flujo-cliente.tsx), mientras la sesión está abierta. */
export function MarcarPaso({ pasoId }: { pasoId: string }) {
  const v = useValidacionFlujo()
  const [nota, setNota] = useState('')
  if (!v?.activa) return null
  const ultima = v.marcasPorPaso[pasoId]
  return (
    <div className="mb-3 grid gap-2 rounded-xl border border-acento-200 bg-acento-50/50 p-3" data-marcar-en-detalle>
      <p className="text-[12.5px] text-marca-700"><b>Validación grabada:</b> {PREGUNTA_PASO}{ultima ? <span className="text-marca-500"> · ya marcado: {ESTADO_MARCA[ultima]}</span> : null}</p>
      <input className="h-9 rounded-lg border border-[var(--borde)] bg-white px-2.5 text-[13px]" placeholder="Nota rápida (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} />
      <div className="flex flex-wrap gap-1.5">
        {(['confirma', 'cambia', 'no_aplica', 'pendiente'] as const).map((e) => (
          <button key={e} type="button" className={e === 'cambia' ? BOTON_ROJO : e === 'confirma' ? BOTON_PRINCIPAL : BOTON} onClick={() => { v.marcar(e, nota); setNota('') }} data-marcar-detalle={e}>
            {ESTADO_MARCA[e]}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Las preguntas guía (base y específica por sección). La base se puede afinar; la específica la propone la IA o se escribe. */
function PreparaPreguntas({ refProceso, preguntas, setPreguntas, iaDisponible, iaMotivo }: { refProceso: string; preguntas: Pregunta[]; setPreguntas: (p: Pregunta[]) => void; iaDisponible: boolean; iaMotivo: string | null }) {
  const [pendiente, empezar] = useTransition()
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [editando, setEditando] = useState<{ seccion: string; alcance: 'proceso' | 'base'; texto: string } | null>(null)
  const especificas = preguntas.filter((p) => p.especifica).length

  return (
    <details className="rounded-lg border border-[var(--borde)] p-3" data-preparar-preguntas>
      <summary className="cursor-pointer text-[13px] text-marca-700">Preguntas guía por sección (opcional) <span className="text-marca-500">· {especificas} de {preguntas.length} con pregunta específica</span></summary>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12.5px] text-marca-500">Sirven si en la sesión también se habla de la caracterización (alcance, entradas, riesgos…).</span>
        <button type="button" className={BOTON} disabled={!iaDisponible || pendiente} title={iaMotivo ?? undefined}
          onClick={() => empezar(async () => { setMensaje(null); const r = await proponerPreguntas(refProceso); if (r.preguntas) setPreguntas(r.preguntas); setMensaje(r.error ?? r.ok ?? null) })}>
          {pendiente ? 'Preparando…' : especificas ? 'Volver a proponer con IA' : 'Proponer preguntas con IA'}
        </button>
      </div>
      {!iaDisponible && iaMotivo && <p className="mt-1 text-[12.5px] text-marca-500">{iaMotivo}</p>}
      {mensaje && <p className="mt-1 text-[12.5px] text-marca-700">{mensaje}</p>}
      <ol className="mt-2 grid gap-2">
        {preguntas.map((p) => (
          <li key={p.seccion} className="grid gap-1 rounded-lg border border-[var(--borde)] p-3 text-[13px]">
            <b>{p.orden}. {p.titulo}</b>
            {editando?.seccion === p.seccion ? (
              <div className="grid gap-1.5">
                <textarea className="min-h-16 rounded-lg border border-[var(--borde)] p-2 text-[13px]" value={editando.texto} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} />
                <span className="text-[11.5px] text-marca-500">{editando.alcance === 'base' ? 'Cambia la pregunta base para TODOS los procesos.' : 'Solo para este proceso. Vacía = se quita.'}</span>
                <span className="flex gap-2">
                  <button type="button" className={BOTON_PRINCIPAL} disabled={pendiente} onClick={() => empezar(async () => { const r = await guardarPregunta(refProceso, p.seccion, editando.texto, editando.alcance); if (r.preguntas) setPreguntas(r.preguntas); setMensaje(r.error ?? null); if (!r.error) setEditando(null) })}>Guardar</button>
                  <button type="button" className={BOTON} onClick={() => setEditando(null)}>Cancelar</button>
                </span>
              </div>
            ) : (
              <>
                <span>{p.base} <button type="button" className="text-[11.5px] text-marca-500 underline" onClick={() => setEditando({ seccion: p.seccion, alcance: 'base', texto: p.base })}>ajustar base</button></span>
                <span className={p.especifica ? 'text-marca-800' : 'text-marca-400'}>
                  {p.especifica ? <>↳ {p.especifica} <span className="text-[11px] text-marca-500">({p.origen === 'ia' ? 'propuesta por la IA' : 'escrita a mano'})</span></> : '↳ Sin pregunta específica'}{' '}
                  <button type="button" className="text-[11.5px] text-marca-500 underline" onClick={() => setEditando({ seccion: p.seccion, alcance: 'proceso', texto: p.especifica ?? '' })}>{p.especifica ? 'editar' : 'escribir'}</button>
                </span>
              </>
            )}
          </li>
        ))}
      </ol>
    </details>
  )
}
