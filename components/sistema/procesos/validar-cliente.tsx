'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CONSENTIMIENTO, ESTADO_MARCA, reloj, type EstadoMarca } from '@/lib/validacion/secciones'
import { Grabador, Subidor, cerrarTramoHuerfano, elegirMime, type EstadoSubida } from '@/lib/validacion/grabador'
import type { Pregunta } from '@/lib/validacion/datos'
import { guardarPregunta, proponerPreguntas } from '@/app/sistema/nucleo/procesos/[ref]/validar/acciones'

/**
 * La sesión presencial de validación del to-be: participantes y consentimiento, recorrido guiado por las 16
 * secciones con su pregunta, y la grabación (lib/validacion/grabador.ts). Las marcas por sección («se confirma»,
 * «cambia»…) quedan con su minuto para saltar al audio después.
 */

export type Seccion = { clave: string; titulo: string; renglones: string[] }
export type SesionAbierta = { id: string; iniciada_en: string; iniciada_texto: string; estado: string; participantes: Participante[]; partes: number; marcas: { seccion: string; estado: string }[] }
type Participante = { nombre: string; cargo: string; rol: 'dueno' | 'validador' | 'otro'; consiente: boolean }
type Fase = 'preparar' | 'grabando' | 'pausada' | 'terminando' | 'terminada'
type MarcaLocal = { clave: string; seccion: string; t_ms: number; estado: EstadoMarca; nota: string; guardada: boolean }
type Faltante = { tramo: number; cerrado: boolean; esperadas: number | null; registradas: number; faltan: number[] }

const SILENCIO_RMS = 0.004
const SILENCIO_MS = 90_000
/** La hora actual, para los manejadores de eventos (no se usa al pintar). */
const marcaDeTiempo = () => Date.now()
const LS_MARCAS = (s: string) => `validacion:marcas:${s}`

const BOTON = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--borde)] bg-white px-3 text-[13px] font-medium text-marca-800 hover:bg-marca-50 disabled:opacity-50'
const BOTON_PRINCIPAL = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2b2a28] px-4 text-[13px] font-semibold text-white hover:bg-marca-700 disabled:opacity-50'
const BOTON_ROJO = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-acento-600 px-4 text-[13px] font-semibold text-white hover:bg-acento-700 disabled:opacity-50'

export function ValidacionGuiada({ refProceso, titulo, dueno, secciones, preguntasIniciales, abiertas, iaDisponible, iaMotivo }: {
  refProceso: string
  titulo: string
  dueno: string | null
  secciones: Seccion[]
  preguntasIniciales: Pregunta[]
  abiertas: SesionAbierta[]
  iaDisponible: boolean
  iaMotivo: string | null
}) {
  const db = useMemo(() => createClient(), [])
  const [fase, setFase] = useState<Fase>('preparar')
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
  const [actual, setActual] = useState(0)
  const [marcas, setMarcas] = useState<MarcaLocal[]>([])
  const [nota, setNota] = useState('')
  const [faltantes, setFaltantes] = useState<Faltante[] | null>(null)
  const [resultado, setResultado] = useState<{ estado: string; partes: number; bytes: number; duracion_ms: number } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const subidor = useRef<Subidor | null>(null)
  const grabador = useRef<Grabador | null>(null)
  const mime = useRef<string | null>(null)
  const grabandoRef = useRef(false)

  // El subidor vive toda la página: también sube lo que quedó de una sesión anterior.
  useEffect(() => {
    subidor.current = new Subidor(db, setSubida)
    mime.current = elegirMime()
    void navigator.storage?.persist?.().catch(() => {})
    for (const a of abiertas) void subidor.current.recuperar(a.id).catch(() => {})
  }, [db, abiertas])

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

  // Marcas: se guardan en el equipo y se reintentan hasta que el servidor las tenga.
  const guardarMarcasLocal = useCallback((s: string, xs: MarcaLocal[]) => { try { localStorage.setItem(LS_MARCAS(s), JSON.stringify(xs)) } catch { /* */ } }, [])
  const enviandoMarcas = useRef(false)
  const enviarMarcas = useCallback(async (s: string, xs: MarcaLocal[]) => {
    if (enviandoMarcas.current) return
    enviandoMarcas.current = true
    try {
      for (const m of xs.filter((x) => !x.guardada)) {
        const { error } = await db.schema('sgc').rpc('marcar_seccion', { p_sesion: s, p_seccion: m.seccion, p_t_ms: m.t_ms, p_estado: m.estado, p_nota: m.nota || undefined })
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
      const vistas = new Set(a.marcas.map((m) => m.seccion))
      const sig = secciones.findIndex((s) => !vistas.has(s.clave))
      setActual(sig < 0 ? 0 : sig)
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
    } catch (x) { setError((x as Error).message) } finally { setOcupado(false) }
  }

  function marcar(estado: EstadoMarca) {
    if (!sesion) return
    const s = secciones[actual]
    const m: MarcaLocal = { clave: crypto.randomUUID(), seccion: s.clave, t_ms: marcaDeTiempo() - sesion.inicio, estado, nota: nota.trim(), guardada: false }
    const xs = [...marcas, m]
    setMarcas(xs)
    guardarMarcasLocal(sesion.id, xs)
    void enviarMarcas(sesion.id, xs)
    setNota('')
    if (actual < secciones.length - 1) setActual(actual + 1)
  }

  const transcurrido = sesion ? ahora - sesion.inicio : 0
  const silencio = fase === 'grabando' && silencioDesde && ahora - silencioDesde > SILENCIO_MS
  const ultimaDe = (clave: string) => [...marcas].reverse().find((m) => m.seccion === clave)
  const pregunta = (clave: string) => preguntas.find((p) => p.seccion === clave)

  // ── Preparar ──────────────────────────────────────────────────────────────
  if (fase === 'preparar') {
    return (
      <div className="grid gap-4" data-validar-preparar>
        {abiertas.length > 0 && (
          <div className="grid gap-2 rounded-xl bg-oro-50 p-4 text-[13px] text-oro-900">
            <b>Tienes {abiertas.length === 1 ? 'una sesión sin terminar' : `${abiertas.length} sesiones sin terminar`} de este proceso.</b>
            {abiertas.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>Empezó el {a.iniciada_texto} · {a.partes} parte(s) guardada(s) · {a.participantes.map((p) => p.nombre).join(', ')}</span>
                <button type="button" className={BOTON} disabled={ocupado} onClick={() => retomar(a)}>Retomar</button>
              </div>
            ))}
            {subida.pendientes > 0 && <span>Subiendo {subida.pendientes} parte(s) que quedaron en este equipo…</span>}
          </div>
        )}

        <section className="grid gap-3 rounded-xl border border-[var(--borde)] p-4">
          <h2 className="text-[15px] font-semibold">1 · Quiénes están en la sesión</h2>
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
        </section>

        <PreparaPreguntas refProceso={refProceso} preguntas={preguntas} setPreguntas={setPreguntas} iaDisponible={iaDisponible} iaMotivo={iaMotivo} />

        <section className="grid gap-2 rounded-xl border border-[var(--borde)] p-4">
          <h2 className="text-[15px] font-semibold">3 · Grabar</h2>
          <p className="text-[13px] text-marca-600">
            La grabación aguanta horas: el audio se guarda en este equipo cada 15 segundos y se sube solo. Si se cae la red, sigue grabando y sube al volver. Deja el equipo conectado a la corriente y esta pestaña abierta.
          </p>
          {error && <p className="rounded-lg bg-acento-50 px-3 py-2 text-[13px] text-acento-700" role="alert">{error}</p>}
          <button type="button" className={`${BOTON_ROJO} justify-self-start`} disabled={ocupado} onClick={empezar} data-empezar-grabacion>● Empezar a grabar</button>
        </section>
      </div>
    )
  }

  // ── Terminada ─────────────────────────────────────────────────────────────
  if (fase === 'terminada' && resultado) {
    return (
      <div className="grid justify-items-start gap-3 rounded-xl border border-[var(--borde)] p-6" data-validacion-terminada={resultado.estado}>
        <h2 className="text-lg font-semibold">{resultado.estado === 'completa' ? 'Sesión guardada completa' : 'Sesión guardada incompleta'}</h2>
        <p className="text-[13.5px]">{reloj(resultado.duracion_ms)} de audio en {resultado.partes} partes ({(resultado.bytes / 1_048_576).toFixed(1)} MB), con {marcas.length} marca(s) por sección. El audio original queda guardado y no se modifica.</p>
        <Link className={BOTON_PRINCIPAL} href={`/sistema/nucleo/procesos/${refProceso}?p=validaciones`}>Ver la sesión en el proceso</Link>
      </div>
    )
  }

  // ── Grabando / pausada / terminando ───────────────────────────────────────
  const s = secciones[actual]
  const pq = pregunta(s.clave)
  return (
    <div className="grid gap-3" data-validar-sesion={sesion?.id}>
      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--borde)] bg-white/95 px-4 py-2.5 shadow-sm backdrop-blur" data-barra-grabacion data-fase={fase}>
        <span className={`inline-flex items-center gap-2 text-[13px] font-semibold ${fase === 'grabando' ? 'text-acento-700' : 'text-marca-600'}`}>
          <span className={`h-2.5 w-2.5 rounded-full ${fase === 'grabando' ? 'animate-pulse bg-acento-600' : 'bg-marca-300'}`} />
          {fase === 'grabando' ? 'Grabando' : fase === 'pausada' ? 'En pausa' : 'Guardando'}
        </span>
        <span className="font-mono text-[15px] tabular-nums" data-reloj>{reloj(transcurrido)}</span>
        <span className="h-2 w-24 overflow-hidden rounded-full bg-marca-100" title="Nivel del micrófono"><span className="block h-full bg-[#1f7a4d] transition-[width]" style={{ width: `${Math.min(100, Math.round(nivel * 400))}%` }} /></span>
        <span className="text-[12px] text-marca-600" data-subida={subida.pendientes}>
          {subida.subidas} parte(s) subida(s){subida.pendientes ? ` · ${subida.pendientes} por subir` : ' · todo arriba'}
        </span>
        <span className="ml-auto flex gap-2">
          {fase === 'grabando' && <button type="button" className={BOTON} disabled={ocupado} onClick={pausar}>Pausar</button>}
          {fase === 'pausada' && <button type="button" className={BOTON_ROJO} disabled={ocupado} onClick={seguir} data-seguir>● Seguir grabando</button>}
          {fase !== 'terminando' && <button type="button" className={BOTON_PRINCIPAL} disabled={ocupado} onClick={() => terminar(false)} data-terminar>Terminar y guardar</button>}
        </span>
        {subida.error && <p className="w-full text-[12px] text-oro-800">{subida.error}</p>}
        {silencio && <p className="w-full rounded-lg bg-acento-50 px-2 py-1 text-[12.5px] text-acento-700" role="alert">No se oye nada desde hace más de un minuto. Revisa que el micrófono esté encendido y cerca.</p>}
        {aviso && <p className="w-full text-[12.5px] text-oro-800">{aviso}</p>}
        {error && <p className="w-full rounded-lg bg-acento-50 px-2 py-1 text-[12.5px] text-acento-700" role="alert">{error}</p>}
      </div>

      {fase === 'terminando' && (
        <div className="grid gap-2 rounded-xl bg-[#e8f0fa] p-4 text-[13px] text-[#2c5d9c]" data-terminando>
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

      <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="flex gap-1 overflow-x-auto lg:grid lg:content-start" aria-label="Secciones">
          {secciones.map((x, i) => {
            const m = ultimaDe(x.clave)
            const tono = m?.estado === 'confirma' ? 'bg-[#e6f4ec] text-[#1f7a4d]' : m?.estado === 'cambia' ? 'bg-acento-50 text-acento-700' : m ? 'bg-marca-100 text-marca-600' : ''
            return (
              <button key={x.clave} type="button" onClick={() => setActual(i)} className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-[12.5px] ${i === actual ? 'ring-2 ring-acento-500' : ''} ${tono || 'hover:bg-marca-50'}`} data-seccion-nav={x.clave}>
                {i + 1}. {x.titulo}{m ? ` · ${ESTADO_MARCA[m.estado]}` : ''}
              </button>
            )
          })}
        </nav>

        <article className="grid content-start gap-4 rounded-xl border border-[var(--borde)] p-5" data-seccion-actual={s.clave}>
          <header className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">{actual + 1}. {s.titulo}</h2>
            <span className="text-[12px] text-marca-500">{titulo}</span>
          </header>
          <div className="rounded-xl bg-marca-50 p-4">
            <b className="mb-1 block font-mono text-[10.5px] uppercase tracking-wider text-marca-500">Lo que dice hoy</b>
            {s.renglones.length ? (
              <div className="grid gap-1 text-[16px] leading-relaxed">{s.renglones.map((r, i) => <p key={i} className="whitespace-pre-wrap">{r}</p>)}</div>
            ) : <p className="text-[15px] text-marca-500">Está vacío: hay que definirlo en la sesión.</p>}
            {s.clave === 'flujo' && <Link className="mt-2 inline-block text-[12.5px] underline" href={`/sistema/nucleo/procesos/${refProceso}?p=flujo`} target="_blank">Ver el diagrama en otra pestaña</Link>}
          </div>
          <div className="grid gap-2">
            <p className="text-[17px] font-semibold leading-snug" data-pregunta-base>{pq?.base}</p>
            {pq?.especifica && <p className="rounded-lg border-l-4 border-acento-500 bg-white px-3 py-2 text-[16px] leading-snug" data-pregunta-especifica>{pq.especifica}</p>}
            {pq?.ayuda && <p className="text-[12.5px] text-marca-500">{pq.ayuda}</p>}
          </div>
          <textarea className="min-h-20 rounded-lg border border-[var(--borde)] p-2.5 text-[14px]" placeholder="Nota rápida (opcional): qué cambia, quién, cuándo. La grabación guarda el resto." value={nota} onChange={(e) => setNota(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {(['confirma', 'cambia', 'no_aplica', 'pendiente'] as const).map((e) => (
              <button key={e} type="button" className={e === 'cambia' ? BOTON_ROJO : e === 'confirma' ? BOTON_PRINCIPAL : BOTON} onClick={() => marcar(e)} disabled={!sesion || fase === 'terminando'} data-marcar={e}>
                {ESTADO_MARCA[e]}
              </button>
            ))}
            <span className="ml-auto flex gap-2">
              <button type="button" className={BOTON} disabled={actual === 0} onClick={() => setActual(actual - 1)}>← Anterior</button>
              <button type="button" className={BOTON} disabled={actual === secciones.length - 1} onClick={() => setActual(actual + 1)}>Siguiente →</button>
            </span>
          </div>
          {marcas.filter((m) => m.seccion === s.clave).length > 0 && (
            <ul className="grid gap-1 text-[12.5px] text-marca-600">
              {marcas.filter((m) => m.seccion === s.clave).map((m) => <li key={m.clave}>{reloj(m.t_ms)} · {ESTADO_MARCA[m.estado]}{m.nota ? ` · ${m.nota}` : ''}{m.guardada ? '' : ' · por guardar'}</li>)}
            </ul>
          )}
        </article>
      </div>
    </div>
  )

}

/** Paso 2: las preguntas por sección. La base se puede afinar; la específica la propone la IA o se escribe. */
function PreparaPreguntas({ refProceso, preguntas, setPreguntas, iaDisponible, iaMotivo }: { refProceso: string; preguntas: Pregunta[]; setPreguntas: (p: Pregunta[]) => void; iaDisponible: boolean; iaMotivo: string | null }) {
  const [pendiente, empezar] = useTransition()
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [editando, setEditando] = useState<{ seccion: string; alcance: 'proceso' | 'base'; texto: string } | null>(null)
  const especificas = preguntas.filter((p) => p.especifica).length

  return (
    <section className="grid gap-3 rounded-xl border border-[var(--borde)] p-4" data-preparar-preguntas>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">2 · Las preguntas por sección <span className="font-normal text-marca-500">({especificas} de {preguntas.length} con pregunta específica)</span></h2>
        <button type="button" className={BOTON} disabled={!iaDisponible || pendiente} title={iaMotivo ?? undefined}
          onClick={() => empezar(async () => { setMensaje(null); const r = await proponerPreguntas(refProceso); if (r.preguntas) setPreguntas(r.preguntas); setMensaje(r.error ?? r.ok ?? null) })}>
          {pendiente ? 'Preparando…' : especificas ? 'Volver a proponer con IA' : 'Proponer preguntas con IA'}
        </button>
      </div>
      {!iaDisponible && iaMotivo && <p className="text-[12.5px] text-marca-500">{iaMotivo}</p>}
      {mensaje && <p className="text-[12.5px] text-marca-700">{mensaje}</p>}
      <details>
        <summary className="cursor-pointer text-[13px] text-marca-600">Ver y ajustar las {preguntas.length} preguntas</summary>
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
    </section>
  )
}
