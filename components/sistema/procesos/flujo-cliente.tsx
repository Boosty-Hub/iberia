'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from 'react'
import { descartarBorradorFlujo, enviarFlujo, guardarFlujo } from '@/app/sistema/nucleo/procesos/acciones-flujo'
import {
  agregarDespues, cambiarEjecutor, cifras, COLORES_CARRIL, editarNodo, ENLACE_CARRIL, ENLACE_DOC, enlazarCarril, esPaso, ESTADO_VERSION,
  flujoVacio, maquetar, moverNodo, nombreCarril, porConfirmar, quitarNodo, SIMBOLOS,
  type Carril, type ContenidoFlujo, type DocNodo, type EstadoVersion, type Maqueta, type Nodo, type RolDocumento,
} from '@/lib/plataforma/flujos'
import { svgDiagrama } from './flujo-svg'
import { MarcarPaso, useValidacionFlujo } from './validar-cliente'

/**
 * El bloque «Flujo del proceso» en el navegador: diagrama de carriles (computadora) o lista vertical (teléfono y botón
 * «Lista»), el detalle al tocar una actividad y la edición. Cada edición se guarda al borrador de quien edita (una
 * versión nueva; la vigente no se toca) y se envía a revisión: la aprueba otra persona.
 */

export type DatosFlujo = {
  proceso: string
  recorridos: { id: string; clave: string; nombre: string; estado: EstadoVersion | null }[]
  flujo: { id: string; clave: string; nombre: string } | null
  version: { id: string; numero: number; estado: EstadoVersion; origen: string; nota: string | null; motivo: string | null; mia: boolean; ia: boolean } | null
  versiones: { id: string; numero: number; estado: EstadoVersion }[]
  contenido: ContenidoFlujo
  documentos: Record<string, { codigo: string; titulo: string; estado: string } | null>
  originales: { etiqueta: string; href: string }[]
  procesos: Record<string, { codigo: string; nombre: string }>
  fuente: { codigo: string | null; titulo: string | null; tipo: string | null; ia?: string | null } | null
  editar: boolean
  bloqueo: string | null
  cargos: { id: string; nombre: string; familia: string | null; sinonimos: string[] }[]
  docsProceso: { id: string; codigo: string; titulo: string }[]
  editando?: boolean
}

const TONO_CHIP: Record<string, string> = {
  ok: 'bg-[#e6f4ec] text-[#1f7a4d]',
  sug: 'bg-oro-100 text-oro-800',
  az: 'bg-[#e8f0fa] text-[#2c5d9c]',
  sin: 'bg-acento-50 text-acento-700',
  gris: 'bg-marca-100 text-marca-700',
}
function Pastilla({ tono = 'gris', children, titulo }: { tono?: string; children: React.ReactNode; titulo?: string }) {
  return <span title={titulo} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${TONO_CHIP[tono] ?? TONO_CHIP.gris}`}>{children}</span>
}
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const BOTON = 'inline-flex min-h-9 items-center rounded-lg border border-[var(--borde)] bg-white px-3 text-[12.5px] hover:bg-marca-50 disabled:cursor-not-allowed disabled:opacity-55'
const BOTON_PRIM = 'inline-flex min-h-9 items-center rounded-lg border border-marca-900 bg-marca-900 px-3 text-[12.5px] font-medium text-white hover:bg-marca-800 disabled:cursor-not-allowed disabled:opacity-55'

export function FlujoProceso({ datos }: { datos: DatosFlujo }) {
  const router = useRouter()
  const [contenido, setContenido] = useState<ContenidoFlujo>(datos.contenido)
  const [vista, setVista] = useState<'diagrama' | 'lista'>('diagrama')
  const [sel, setSel] = useState<string | null>(null)
  const [editando, setEditando] = useState(!!datos.editando && datos.editar)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [pendiente, empezar] = useTransition()
  const m = useMemo(() => maquetar(contenido), [contenido])
  const base = `/sistema/nucleo/procesos/${datos.proceso}?p=flujo`
  const v = datos.version
  const c = cifras(contenido)

  // Con la validación grabada abierta, el paso tocado es sobre el que van las marcas (validar-cliente.tsx).
  const validacion = useValidacionFlujo()
  const elegirPaso = validacion?.elegirPaso
  const pasoTocado = sel ? contenido.nodos.find((n) => n.id === sel) ?? null : null
  const textoPaso = pasoTocado ? pasoTocado.texto : null
  const claveFlujo = datos.flujo?.clave ?? null
  const quienPaso = pasoTocado ? nombreCarril(contenido.carriles.find((k) => k.clave === pasoTocado.carril)) || null : null
  useEffect(() => {
    elegirPaso?.(sel && textoPaso != null ? { id: sel, texto: textoPaso, quien: quienPaso, flujo: claveFlujo } : null)
  }, [elegirPaso, sel, textoPaso, quienPaso, claveFlujo])

  const etiquetaDoc = useCallback((d: DocNodo) => {
    if (d.documento_id) {
      const x = datos.documentos[d.documento_id]
      return x ? `${x.codigo} · ${x.titulo}` : `${d.codigo ?? ''} · documento restringido`
    }
    return [d.codigo, d.titulo ?? d.citado].filter(Boolean).join(' · ')
  }, [datos.documentos])

  function guardar(nuevo: ContenidoFlujo, ok?: string, seleccionar?: string | null) {
    const antes = contenido
    setContenido(nuevo)
    setMsg(null)
    if (seleccionar !== undefined) setSel(seleccionar)
    empezar(async () => {
      const r = await guardarFlujo({ flujo: datos.flujo?.id ?? null, proceso: datos.proceso, contenido: nuevo, base: v?.id ?? null })
      if (r.error) { setContenido(antes); setMsg({ tipo: 'error', texto: r.error }); return }
      setMsg({ tipo: 'ok', texto: ok ?? r.ok ?? 'Guardado.' })
      if (!(v?.estado === 'borrador' && v.mia)) router.replace(`${base}&r=${datos.flujo?.clave ?? ''}&ed=1`, { scroll: false })
      router.refresh()
    })
  }

  if (!datos.flujo) {
    return (
      <section className="grid justify-items-center gap-3 rounded-2xl border border-dashed border-[var(--borde)] p-8 text-center text-sm text-marca-500" data-flujo-vacio>
        <b className="text-marca-800">Este proceso todavía no tiene su flujo.</b>
        <span className="max-w-[60ch]">Se arma desde sus documentos (Visio de carriles, pasos transcritos o tabla de desarrollo) o se dibuja aquí con el dueño del proceso. Todo entra como propuesta y lo aprueba otra persona.</span>
        {datos.editar && (
          <button type="button" className={BOTON_PRIM} disabled={pendiente} onClick={() => guardar(flujoVacio(), 'Flujo creado en tu borrador.')}>Dibujar el flujo</button>
        )}
        {msg && <p role="status" className={msg.tipo === 'error' ? 'text-acento-700' : 'text-[#1f7a4d]'}>{msg.texto}</p>}
      </section>
    )
  }

  const puedeEnviar = datos.editar && v && ((v.estado === 'borrador' && v.mia) || v.estado === 'propuesta')
  const nodoSel = sel ? contenido.nodos.find((n) => n.id === sel) ?? null : null

  return (
    <section className="overflow-clip rounded-2xl border border-[var(--borde)] bg-white" aria-labelledby="h-flujo" data-flujo={datos.flujo.clave}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5 border-b border-[var(--borde)] px-4 py-3.5">
        <div className="min-w-0">
          <h2 id="h-flujo" className="flex items-center gap-2 text-[15.5px] font-bold"><i aria-hidden className="inline-block h-2 w-2 rounded-[2px] bg-acento-500" />Flujo del proceso</h2>
          <p className="mt-1 max-w-[80ch] text-[12.5px] text-marca-500">
            {datos.fuente?.ia ? <span data-armado-ia><b className="font-semibold text-marca-700">Armado por IA</b> a partir de {datos.fuente.ia}. </span>
              : datos.fuente?.tipo ? <>Armado desde {datos.fuente.codigo && <code className="font-mono text-[11.5px] text-acento-700">{datos.fuente.codigo}</code>} {datos.fuente.titulo} · {datos.fuente.tipo}. </> : null}
            La IA propone; el dueño del proceso lo valida y entra con la ruta de aprobación de siempre.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden overflow-hidden rounded-lg border border-[var(--borde)] md:inline-flex" role="group" aria-label="Vista">
            {(['diagrama', 'lista'] as const).map((x) => (
              <button key={x} type="button" aria-pressed={vista === x} onClick={() => setVista(x)} className={`min-h-9 px-3 text-[12.5px] ${vista === x ? 'bg-marca-100 font-semibold' : 'bg-white'}`}>{x === 'diagrama' ? 'Diagrama' : 'Lista'}</button>
            ))}
          </div>
          {datos.originales[0] ? (
            <Link className={BOTON} href={datos.originales[0].href} title={datos.originales[0].etiqueta} data-ver-original>Ver el original</Link>
          ) : <button type="button" className={BOTON} disabled title="Este flujo no tiene un original enlazado">Ver el original</button>}
          {datos.editar && (
            <button type="button" className={BOTON} aria-pressed={editando} onClick={() => setEditando((e) => !e)} data-editar-flujo>{editando ? 'Terminar de editar' : 'Editar'}</button>
          )}
          {puedeEnviar && !enviando && <button type="button" className={BOTON_PRIM} onClick={() => setEnviando(true)} data-enviar-flujo>Enviar a revisión</button>}
        </div>
      </header>

      {enviando && v && (
        <EnviarFlujo
          version={v}
          proceso={datos.proceso}
          alCerrar={() => setEnviando(false)}
          alTerminar={(r) => { setEnviando(false); setMsg(r.error ? { tipo: 'error', texto: r.error } : { tipo: 'ok', texto: r.ok ?? 'Enviado.' }); if (!r.error) { setEditando(false); router.replace(`${base}&r=${datos.flujo!.clave}`, { scroll: false }); router.refresh() } }}
        />
      )}
      {msg && <p role="status" className={`border-b border-[var(--borde)] px-4 py-2 text-[12.5px] ${msg.tipo === 'error' ? 'bg-acento-50 text-acento-700' : 'bg-[#e6f4ec] text-[#1f7a4d]'}`}>{msg.texto}</p>}
      {datos.bloqueo && <p className="border-b border-[var(--borde)] bg-[#e8f0fa] px-4 py-2 text-[12.5px] text-[#2c5d9c]">{datos.bloqueo}</p>}
      {v?.nota && <p className="border-b border-[var(--borde)] bg-[#e8f0fa] px-4 py-2.5 text-[12.5px] text-[#2c5d9c]" data-nota-version>{v.nota}</p>}

      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-[var(--borde)] bg-marca-50 px-4 py-2.5 text-[12.5px]">
        {datos.recorridos.length > 1 ? (
          <nav className="flex flex-wrap gap-1.5" aria-label="Recorridos">
            {datos.recorridos.map((r) => (
              <Link key={r.id} href={`${base}&r=${r.clave}`} scroll={false} aria-current={r.id === datos.flujo!.id ? 'true' : undefined}
                className={`rounded-full border px-2.5 py-1 ${r.id === datos.flujo!.id ? 'border-acento-500 bg-acento-50 font-semibold text-acento-700' : 'border-[var(--borde)] bg-white'}`}>{r.nombre}</Link>
            ))}
          </nav>
        ) : <b>{datos.flujo.nombre}</b>}
        <span className="text-marca-500 md:ml-auto" data-cifras-flujo>{c.actividades} actividades · {c.conDocumento} con documento · {c.carriles} carriles ({c.porConfirmar} por confirmar)</span>
      </div>

      {v && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--borde)] px-4 py-2 text-[12px]">
          <span className="text-marca-500">Versión:</span>
          {datos.versiones.map((x) => (
            <Link key={x.id} href={`${base}&r=${datos.flujo!.clave}&fv=${x.id}`} scroll={false} aria-current={x.id === v.id ? 'true' : undefined}
              className={`rounded-full px-2 py-0.5 ${x.id === v.id ? 'bg-marca-900 text-white' : 'bg-marca-100 text-marca-700 hover:bg-marca-200'}`}>
              v{x.numero} · {ESTADO_VERSION[x.estado]}{x.id === v.id && v.mia && x.estado === 'borrador' ? ' (tuyo)' : ''}
            </Link>
          ))}
          {v.estado === 'borrador' && v.mia && datos.editar && (
            <button type="button" className="ml-auto text-[12px] text-acento-700 underline" disabled={pendiente}
              onClick={() => empezar(async () => { const r = await descartarBorradorFlujo(v.id, datos.proceso); setMsg(r.error ? { tipo: 'error', texto: r.error } : { tipo: 'ok', texto: r.ok! }); if (!r.error) { router.replace(`${base}&r=${datos.flujo!.clave}`, { scroll: false }); router.refresh() } })}>
              Descartar mi borrador
            </button>
          )}
        </div>
      )}
      {editando && <p className="border-b border-[var(--borde)] bg-oro-50 px-4 py-2 text-[12.5px] text-oro-900" data-modo-edicion>Modo edición: toca una actividad para cambiar su texto, quién la ejecuta o sus documentos, moverla, agregar otra o quitarla. Cada cambio va a tu borrador; la versión vigente no cambia hasta que otra persona lo apruebe.</p>}

      <div className="relative grid grid-cols-[minmax(0,1fr)]">
        <div className={vista === 'diagrama' ? 'hidden md:block' : 'hidden'}>
          <Diagrama contenido={contenido} m={m} sel={sel} alElegir={setSel} etiquetaDoc={etiquetaDoc} nombre={datos.flujo.nombre} />
        </div>
        <div className={vista === 'lista' ? 'block' : 'md:hidden'}>
          <Lista contenido={contenido} m={m} sel={sel} alElegir={setSel} etiquetaDoc={etiquetaDoc} datos={datos} />
        </div>
        {nodoSel && (
          <Detalle
            key={nodoSel.id}
            nodo={nodoSel}
            contenido={contenido}
            m={m}
            datos={datos}
            editando={editando && datos.editar}
            pendiente={pendiente}
            etiquetaDoc={etiquetaDoc}
            alCerrar={() => setSel(null)}
            alEditar={() => setEditando(true)}
            alGuardar={guardar}
          />
        )}
      </div>
      <Leyenda />
    </section>
  )
}

function Diagrama({ contenido, m, sel, alElegir, etiquetaDoc, nombre }: { contenido: ContenidoFlujo; m: Maqueta; sel: string | null; alElegir: (id: string | null) => void; etiquetaDoc: (d: DocNodo) => string; nombre: string }) {
  const caja = useRef<HTMLDivElement>(null)
  const [ancho, setAncho] = useState(1100)
  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(() => setAncho(el.clientWidth || 1100))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { svg } = useMemo(() => svgDiagrama(contenido, m, ancho, sel, etiquetaDoc, nombre), [contenido, m, ancho, sel, etiquetaDoc, nombre])
  const elegir = (t: EventTarget | null) => {
    const g = (t as Element | null)?.closest?.('[data-id]') as HTMLElement | null
    if (g?.dataset.id) alElegir(g.dataset.id)
  }
  return (
    <div
      ref={caja}
      className="flujo-lienzo overflow-x-auto bg-white"
      data-diagrama-flujo
      onClick={(e) => elegir(e.target)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(e.target) } }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

function Lista({ contenido, m, sel, alElegir, etiquetaDoc, datos }: { contenido: ContenidoFlujo; m: Maqueta; sel: string | null; alElegir: (id: string) => void; etiquetaDoc: (d: DocNodo) => string; datos: DatosFlujo }) {
  const color = (k?: string | null) => COLORES_CARRIL[Math.max(0, contenido.carriles.findIndex((x) => x.clave === k)) % COLORES_CARRIL.length]
  const carril = (k?: string | null) => contenido.carriles.find((x) => x.clave === k)
  const ref = (id: string) => { const n = m.porId[id]; return !n ? '' : n.tipo === 'fin' ? 'Fin' : n.tipo === 'decision' ? 'la decisión' : m.numero[id] ? `paso ${m.numero[id]}` : n.texto }
  return (
    <ol className="mx-auto grid max-w-[760px] gap-1.5 p-3" data-lista-flujo aria-label="Pasos del flujo">
      {m.orden.map((n, i) => {
        const k = carril(n.carril)
        const siguiente = m.orden[i + 1]
        const salidas = contenido.aristas.filter((a) => a.de === n.id)
        return (
          <li key={n.id} className="grid gap-1.5">
            {n.tipo === 'inicio' || n.tipo === 'fin' ? (
              <div className="rounded-xl border border-[var(--borde)] bg-marca-50 px-3 py-2 text-[12.5px]">
                <span className="font-mono text-[11px] text-marca-500">{n.tipo === 'inicio' ? 'Inicio' : 'Fin'}</span>
                {n.texto && n.texto !== 'Inicio' && n.texto !== 'Fin' && <p className="m-0 text-[13.5px]">{n.texto}</p>}
              </div>
            ) : (
              <button type="button" data-id={n.id} data-tipo={n.tipo} onClick={() => alElegir(n.id)} aria-expanded={sel === n.id}
                className={`grid w-full min-w-0 gap-1.5 rounded-xl border px-3 py-2.5 text-left [overflow-wrap:anywhere] ${n.tipo === 'decision' ? 'border-oro-100 bg-oro-50' : 'bg-white'} ${sel === n.id ? 'border-acento-500 ring-1 ring-acento-200' : 'border-[var(--borde)]'}`}>
                <span className="flex items-center justify-between gap-2">
                  {n.tipo === 'decision' ? <Pastilla tono="sug">Decisión</Pastilla> : <span className="font-mono text-[11px] text-marca-500">{n.paralelo ? 'En paralelo' : `Paso ${m.numero[n.id] ?? ''}`}{n.simbolo ? ` · ${SIMBOLOS[n.simbolo]}` : ''}</span>}
                  {n.por_confirmar && <Pastilla tono="sug">Por confirmar</Pastilla>}
                </span>
                {k && (
                  <span className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-marca-700">
                    <i aria-hidden className="inline-block h-2 w-2 flex-none rounded-[2px]" style={{ background: color(n.carril) }} />
                    {nombreCarril(k)}
                    {porConfirmar(k) && <Pastilla tono={ENLACE_CARRIL[k.enlace].tono}>{ENLACE_CARRIL[k.enlace].texto}</Pastilla>}
                  </span>
                )}
                <p className="m-0 text-[13.5px]">{n.tipo === 'decision' ? <b>{n.texto}</b> : n.texto}</p>
                {n.tipo === 'decision' && (
                  <span className="grid gap-0.5 text-[12.5px]">{salidas.map((a, j) => <span key={j}><b className="text-[11.5px]">{a.etiqueta ?? '→'}</b> → {ref(a.a)}</span>)}</span>
                )}
                {(n.documentos ?? []).length > 0 && (
                  <span className="flex flex-wrap gap-1">
                    {n.documentos!.map((d, j) => <Pastilla key={j} tono={d.documento_id ? 'ok' : ENLACE_DOC[d.enlace ?? '']?.tono ?? 'gris'}>{d.rol === 'genera' ? '↳ ' : ''}{d.documento_id ? (datos.documentos[d.documento_id]?.codigo ?? d.codigo ?? 'restringido') : (d.codigo ?? d.titulo ?? d.citado)}</Pastilla>)}
                  </span>
                )}
                {n.otro_proceso && <Pastilla tono="az">↗ {(n.otro_proceso.proceso_ref && datos.procesos[n.otro_proceso.proceso_ref]?.codigo) || n.otro_proceso.codigo || ''} {(n.otro_proceso.proceso_ref && datos.procesos[n.otro_proceso.proceso_ref]?.nombre) || n.otro_proceso.nombre || n.otro_proceso.citado}</Pastilla>}
                {n.tipo !== 'decision' && salidas.length === 1 && siguiente && salidas[0].a !== siguiente.id && <span className="font-mono text-[11px] text-marca-500">sigue en {ref(salidas[0].a)}</span>}
              </button>
            )}
            {i < m.orden.length - 1 && <span aria-hidden className="text-center text-[12px] leading-none text-marca-300">↓</span>}
          </li>
        )
      })}
    </ol>
  )
}

function Detalle({ nodo, contenido, m, datos, editando, pendiente, etiquetaDoc, alCerrar, alEditar, alGuardar }: {
  nodo: Nodo; contenido: ContenidoFlujo; m: Maqueta; datos: DatosFlujo; editando: boolean; pendiente: boolean
  etiquetaDoc: (d: DocNodo) => string; alCerrar: () => void; alEditar: () => void
  alGuardar: (c: ContenidoFlujo, ok?: string, sel?: string | null) => void
}) {
  const cerrar = useRef<HTMLButtonElement>(null)
  const alCerrarRef = useRef(alCerrar)
  useEffect(() => { alCerrarRef.current = alCerrar })
  useEffect(() => {
    cerrar.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') alCerrarRef.current() }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])
  const car = contenido.carriles.find((k) => k.clave === nodo.carril)
  const salen = contenido.aristas.filter((a) => a.de === nodo.id)
  const textoDe = (id: string) => contenido.nodos.find((x) => x.id === id)?.texto ?? ''
  const titulo = nodo.tipo === 'decision' ? 'Decisión' : nodo.tipo === 'subproceso' ? 'Otro proceso' : nodo.tipo === 'inicio' ? 'Inicio' : nodo.tipo === 'fin' ? 'Fin' : nodo.paralelo ? 'Actividad en paralelo' : `Actividad ${m.numero[nodo.id] ?? ''}`
  const otro = nodo.otro_proceso
  const otroP = otro?.proceso_ref ? datos.procesos[otro.proceso_ref] : null
  return (
    <aside
      aria-label={`Detalle: ${nodo.texto}`}
      data-detalle-flujo
      className="fixed inset-x-0 bottom-0 z-[60] max-h-[82vh] overflow-auto rounded-t-2xl border-t border-[var(--borde)] bg-white shadow-[0_-10px_30px_rgba(30,28,27,.18)] md:absolute md:z-20 md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[min(400px,100%)] md:overflow-visible md:rounded-none md:border-l md:border-t-0 md:shadow-[-8px_0_24px_rgba(30,28,27,.08)]"
    >
      {/* En la computadora el panel cubre el alto del diagrama y su contenido acompaña el desplazamiento. */}
      <div className="relative p-4 md:sticky md:top-[calc(var(--alto-barra)+0.5rem)] md:max-h-[calc(100vh-var(--alto-barra)-1rem)] md:overflow-auto">
      <button ref={cerrar} type="button" onClick={alCerrar} aria-label="Cerrar detalle" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg border border-[var(--borde)] bg-white">✕</button>
      <Pastilla tono={nodo.tipo === 'decision' ? 'sug' : nodo.tipo === 'subproceso' ? 'az' : 'gris'}>{titulo}{nodo.simbolo ? ` · ${SIMBOLOS[nodo.simbolo]}` : ''}</Pastilla>
      <h3 className="mb-1.5 mt-1 pr-10 text-[15px] font-semibold leading-snug">{nodo.texto}</h3>
      <MarcarPaso pasoId={nodo.id} />
      {nodo.por_confirmar && <p className="rounded-lg border border-oro-100 bg-oro-50 px-2.5 py-2 text-[12.5px] text-oro-800">{nodo.por_confirmar}</p>}
      {editando ? (
        <Editor key={JSON.stringify(nodo)} nodo={nodo} contenido={contenido} datos={datos} pendiente={pendiente} alGuardar={alGuardar} />
      ) : (
        <dl className="mt-3 grid gap-3 text-[13px]">
          {car && (
            <div>
              <dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Quién la ejecuta</dt>
              <dd className="m-0"><b>{nombreCarril(car)}</b> <Pastilla tono={ENLACE_CARRIL[car.enlace]?.tono}>{ENLACE_CARRIL[car.enlace]?.texto ?? car.enlace}</Pastilla>
                {car.escrito && car.escrito.toLowerCase() !== nombreCarril(car).toLowerCase() && <small className="block text-marca-500">En el original: «{car.escrito}»</small>}
                {car.nota && <small className="block text-marca-500">{car.nota}</small>}
              </dd>
            </div>
          )}
          {(nodo.apoyan ?? []).length > 0 && <div><dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Con apoyo de</dt><dd className="m-0">{nodo.apoyan!.join(', ')}</dd></div>}
          {esPaso(nodo) && (
            <div>
              <dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Documentos y formatos</dt>
              <dd className="m-0 grid gap-1.5">
                {(nodo.documentos ?? []).length ? nodo.documentos!.map((d, j) => {
                  const e = d.documento_id ? (datos.documentos[d.documento_id] ? ENLACE_DOC.exacto : { tono: 'gris' as const, texto: 'Documento restringido' }) : ENLACE_DOC[d.enlace ?? 'solo_nombre'] ?? ENLACE_DOC.solo_nombre
                  return (
                    <div key={j} className="grid gap-0.5 rounded-lg border border-[var(--borde)] px-2.5 py-1.5">
                      {d.documento_id && datos.documentos[d.documento_id] ? <Link className="underline-offset-2 hover:underline" href={`/sistema/nucleo/documentos/${d.documento_id}`}>{etiquetaDoc(d)}</Link> : <span>{etiquetaDoc(d)}</span>}
                      <small className="text-[11.5px] text-marca-500">{d.rol === 'genera' ? 'Lo genera esta actividad' : d.rol === 'consulta' ? 'Se consulta' : 'Se usa en esta actividad'} · <Pastilla tono={e.tono}>{e.texto}</Pastilla>{d.citado && d.citado !== d.codigo && d.citado !== d.titulo ? ` · citado como ${d.citado}` : ''}</small>
                    </div>
                  )
                }) : <span className="text-marca-500">El original no nombra ninguno en esta actividad.</span>}
              </dd>
            </div>
          )}
          {otro && (
            <div>
              <dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Salta a otro proceso</dt>
              <dd className="m-0">{otroP ? <Link className="underline" href={`/sistema/nucleo/procesos/${otro.proceso_ref}`}>↗ {otroP.codigo} {otroP.nombre}</Link> : <span>↗ {otro.codigo ?? ''} {otro.nombre ?? otro.citado} <Pastilla tono="sug">por enlazar</Pastilla></span>}</dd>
            </div>
          )}
          {salen.length > 0 && (
            <div>
              <dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Qué sigue</dt>
              <dd className="m-0"><ul className="m-0 grid gap-0.5 pl-4">{salen.map((a, j) => <li key={j}>{a.etiqueta ? <b>{a.etiqueta} → </b> : null}{textoDe(a.a)}{a.conector ? <> <Pastilla>conector {a.conector}</Pastilla></> : null}</li>)}</ul></dd>
            </div>
          )}
          {nodo.nota && <div><dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Nota del original</dt><dd className="m-0">{nodo.nota}</dd></div>}
          {nodo.fuente && (
            <div>
              <dt className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">De dónde sale</dt>
              <dd className="m-0"><code className="font-mono text-[11.5px]">{nodo.fuente.codigo ?? ''}</code>{nodo.fuente.donde ? ` · ${nodo.fuente.donde}` : ''}{nodo.confianza && <small className="block text-marca-500">Confianza de la lectura: {nodo.confianza}</small>}</dd>
            </div>
          )}
          {datos.editar && nodo.tipo !== 'fin' && <div><button type="button" className={BOTON} onClick={alEditar}>Editar esta actividad</button></div>}
        </dl>
      )}
      </div>
    </aside>
  )
}

/** La edición de un nodo: texto, quién la ejecuta, documentos, salidas de la decisión, mover, agregar y quitar. */
function Editor({ nodo, contenido, datos, pendiente, alGuardar }: { nodo: Nodo; contenido: ContenidoFlujo; datos: DatosFlujo; pendiente: boolean; alGuardar: (c: ContenidoFlujo, ok?: string, sel?: string | null) => void }) {
  const id = useId()
  const [texto, setTexto] = useState(nodo.texto)
  const salidas = contenido.aristas.filter((a) => a.de === nodo.id)
  const [etiquetas, setEtiquetas] = useState<string[]>(salidas.map((a) => a.etiqueta ?? ''))
  const [docNuevo, setDocNuevo] = useState('')
  const [rolNuevo, setRolNuevo] = useState<RolDocumento>('usa')
  const car = contenido.carriles.find((k) => k.clave === nodo.carril)
  const textoDe = (x: string) => contenido.nodos.find((n) => n.id === x)?.texto ?? ''
  const paso = esPaso(nodo)
  const cambiado = texto.trim() !== nodo.texto || etiquetas.some((e, i) => e !== (salidas[i]?.etiqueta ?? ''))
  return (
    <div className="mt-3 grid gap-3.5 text-[13px]" data-editor-flujo>
      {nodo.tipo !== 'inicio' && (
        <label className="grid gap-1" htmlFor={`${id}-t`}>
          <span className="text-[11px] uppercase tracking-wider text-marca-500">{nodo.tipo === 'decision' ? 'Pregunta' : 'Qué se hace'}</span>
          <textarea id={`${id}-t`} value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} className="campo w-full" />
        </label>
      )}
      {nodo.tipo === 'decision' && salidas.length > 0 && (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1 text-[11px] uppercase tracking-wider text-marca-500">Salidas</legend>
          {salidas.map((a, i) => (
            <label key={i} className="grid grid-cols-[90px_minmax(0,1fr)] items-center gap-2">
              <input value={etiquetas[i]} onChange={(e) => setEtiquetas((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))} className="campo" placeholder="Sí / No" aria-label={`Etiqueta de la salida hacia «${textoDe(a.a)}»`} />
              <span className="truncate text-marca-500">→ {textoDe(a.a)}</span>
            </label>
          ))}
        </fieldset>
      )}
      {nodo.tipo !== 'inicio' && (
        <div>
          <button type="button" className={BOTON_PRIM} disabled={pendiente || !cambiado || !texto.trim()}
            onClick={() => alGuardar(editarNodo(contenido, nodo.id, { texto: texto.trim() }, nodo.tipo === 'decision' ? Object.fromEntries(etiquetas.map((e, i) => [i, e])) : undefined), 'Cambio guardado en tu borrador.')}>
            Guardar
          </button>
        </div>
      )}

      {paso && (
        <section className="grid gap-1.5" aria-labelledby={`${id}-ej`}>
          <h4 id={`${id}-ej`} className="text-[11px] uppercase tracking-wider text-marca-500">Quién la ejecuta</h4>
          {car && <p className="m-0"><b>{nombreCarril(car)}</b> <Pastilla tono={ENLACE_CARRIL[car.enlace]?.tono}>{ENLACE_CARRIL[car.enlace]?.texto}</Pastilla>{car.escrito && car.escrito.toLowerCase() !== nombreCarril(car).toLowerCase() && <small className="block text-marca-500">En el original: «{car.escrito}»</small>}</p>}
          {contenido.carriles.length > 1 && (
            <label className="grid gap-1">
              <span className="text-[12px] text-marca-500">Moverla a otro carril de este flujo</span>
              <select className="campo" value={nodo.carril ?? ''} disabled={pendiente} onChange={(e) => alGuardar(cambiarEjecutor(contenido, nodo.id, { carril: e.target.value }), 'Ejecutor cambiado en tu borrador.')}>
                {contenido.carriles.map((k) => <option key={k.clave} value={k.clave}>{nombreCarril(k)}</option>)}
              </select>
            </label>
          )}
          <SelectorCargo etiqueta="O un cargo del catálogo" cargos={datos.cargos} disabled={pendiente} alElegir={(cg) => alGuardar(cambiarEjecutor(contenido, nodo.id, cg), `Ahora la ejecuta ${cg.nombre}.`)} />
          {car && porConfirmar(car) && (
            <SelectorCargo etiqueta={`Enlazar todo el carril «${car.escrito ?? nombreCarril(car)}» a un cargo`} cargos={datos.cargos} disabled={pendiente} sugerido={car.cargo_id ?? undefined}
              alElegir={(cg) => alGuardar(enlazarCarril(contenido, car.clave, cg), `Carril enlazado a ${cg.nombre}.`)} />
          )}
        </section>
      )}

      {paso && (
        <section className="grid gap-1.5" aria-labelledby={`${id}-doc`}>
          <h4 id={`${id}-doc`} className="text-[11px] uppercase tracking-wider text-marca-500">Documentos y formatos</h4>
          {(nodo.documentos ?? []).map((d, j) => (
            <div key={j} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--borde)] px-2.5 py-1.5">
              <span className="min-w-0 [overflow-wrap:anywhere]">{d.rol === 'genera' ? '↳ ' : '▤ '}{d.documento_id ? (datos.documentos[d.documento_id] ? `${datos.documentos[d.documento_id]!.codigo} · ${datos.documentos[d.documento_id]!.titulo}` : 'Documento restringido') : [d.codigo, d.titulo ?? d.citado].filter(Boolean).join(' · ')}</span>
              <button type="button" className="h-9 flex-none rounded-lg border border-acento-200 px-2 text-[12px] text-acento-700" disabled={pendiente} aria-label="Quitar este documento"
                onClick={() => alGuardar(editarNodo(contenido, nodo.id, { documentos: (nodo.documentos ?? []).filter((_, k) => k !== j) }), 'Documento quitado.')}>Quitar</button>
            </div>
          ))}
          {datos.docsProceso.length > 0 && (
            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-1.5">
              <label className="grid gap-1"><span className="text-[12px] text-marca-500">Agregar un documento del proceso</span>
                <select className="campo" value={docNuevo} onChange={(e) => setDocNuevo(e.target.value)}>
                  <option value="">Elige…</option>
                  {datos.docsProceso.map((d) => <option key={d.id} value={d.id}>{d.codigo} · {d.titulo}</option>)}
                </select>
              </label>
              <label className="grid gap-1"><span className="sr-only">Cómo se usa</span>
                <select className="campo" value={rolNuevo} onChange={(e) => setRolNuevo(e.target.value as RolDocumento)}>
                  <option value="usa">Se usa</option><option value="genera">Lo genera</option><option value="consulta">Se consulta</option>
                </select>
              </label>
              <button type="button" className={BOTON} disabled={pendiente || !docNuevo}
                onClick={() => { const d = datos.docsProceso.find((x) => x.id === docNuevo)!; alGuardar(editarNodo(contenido, nodo.id, { documentos: [...(nodo.documentos ?? []), { documento_id: d.id, codigo: d.codigo, rol: rolNuevo, enlace: 'manual' }] }), 'Documento agregado.') }}>Agregar</button>
            </div>
          )}
        </section>
      )}

      {nodo.por_confirmar && (
        <button type="button" className={BOTON} disabled={pendiente} onClick={() => alGuardar(editarNodo(contenido, nodo.id, { por_confirmar: null }), 'Marcada como confirmada.')}>Ya está confirmada</button>
      )}

      <section className="grid gap-1.5" aria-label="Mover, agregar o quitar">
        <h4 className="text-[11px] uppercase tracking-wider text-marca-500">Orden</h4>
        <div className="flex flex-wrap gap-1.5">
          {paso && <button type="button" className={BOTON} disabled={pendiente} onClick={() => alGuardar(moverNodo(contenido, nodo.id, -1), 'Movida hacia arriba.')}>↑ Subir</button>}
          {paso && <button type="button" className={BOTON} disabled={pendiente} onClick={() => alGuardar(moverNodo(contenido, nodo.id, 1), 'Movida hacia abajo.')}>↓ Bajar</button>}
          {nodo.tipo !== 'fin' && nodo.tipo !== 'decision' && (
            <button type="button" className={BOTON} disabled={pendiente} onClick={() => { const r = agregarDespues(contenido, nodo.id); if (r.id) alGuardar(r.contenido, 'Actividad agregada: escribe qué se hace y quién la ejecuta.', r.id) }}>+ Agregar actividad después</button>
          )}
          {paso && (
            <button type="button" className="btn-peligro inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-[12.5px]" disabled={pendiente}
              onClick={() => { if (window.confirm('¿Quitar esta actividad del flujo? Lo que llegaba a ella pasa a lo que seguía.')) alGuardar(quitarNodo(contenido, nodo.id), 'Actividad quitada.', null) }}>
              <span aria-hidden>✕</span> Quitar
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

/** Buscador del catálogo de cargos (nombre y sinónimos, sin tildes). */
function SelectorCargo({ etiqueta, cargos, alElegir, disabled, sugerido }: { etiqueta: string; cargos: DatosFlujo['cargos']; alElegir: (c: { id: string; nombre: string }) => void; disabled?: boolean; sugerido?: string }) {
  const id = useId()
  const [q, setQ] = useState('')
  const res = useMemo(() => {
    const t = sinTildes(q.trim())
    const sug = sugerido ? cargos.filter((c) => c.id === sugerido) : []
    if (t.length < 2) return sug
    return cargos.filter((c) => sinTildes([c.nombre, ...c.sinonimos].join(' ')).includes(t)).slice(0, 8)
  }, [q, cargos, sugerido])
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-[12px] text-marca-500">{etiqueta}</label>
      <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} disabled={disabled} placeholder="Busca por nombre (ej. analista de caja)" className="campo" autoComplete="off" />
      {res.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0" aria-label="Cargos encontrados">
          {res.map((c) => (
            <li key={c.id}><button type="button" disabled={disabled} onClick={() => { setQ(''); alElegir({ id: c.id, nombre: c.nombre }) }} className="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-[var(--borde)] px-2.5 py-1.5 text-left hover:bg-marca-50">
              <span>{c.nombre}{c.id === sugerido ? ' (sugerido)' : ''}</span>{c.familia && <small className="text-marca-500">{c.familia}</small>}
            </button></li>
          ))}
        </ul>
      )}
    </div>
  )
}

function EnviarFlujo({ version, proceso, alCerrar, alTerminar }: { version: NonNullable<DatosFlujo['version']>; proceso: string; alCerrar: () => void; alTerminar: (r: { error?: string; ok?: string }) => void }) {
  const [motivo, setMotivo] = useState('')
  const [pendiente, empezar] = useTransition()
  return (
    <form className="grid gap-2 border-b border-[var(--borde)] bg-marca-50 px-4 py-3 text-[13px]" onSubmit={(e) => { e.preventDefault(); empezar(async () => alTerminar(await enviarFlujo(version.id, proceso, motivo))) }} data-form-enviar-flujo>
      <p className="m-0">{version.estado === 'propuesta' ? 'Vas a enviar la propuesta armada desde el original como versión tuya: la aprueba otra persona con «Aprobar cambios», y tú no puedes aprobarla.' : 'Tu borrador va a revisión: lo aprueba otra persona con «Aprobar cambios». La versión vigente sigue hasta entonces.'}</p>
      <label className="grid gap-1"><span className="text-[12px] text-marca-500">Qué cambia y por qué (opcional)</span><textarea className="campo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
      <div className="flex flex-wrap gap-1.5">
        <button type="submit" className={BOTON_PRIM} disabled={pendiente}>{pendiente ? 'Enviando…' : 'Enviar a revisión'}</button>
        <button type="button" className={BOTON} onClick={alCerrar} disabled={pendiente}>Cancelar</button>
      </div>
    </form>
  )
}

function Leyenda() {
  const xs: [React.ReactNode, string][] = [
    [<svg key="a" width="26" height="14" aria-hidden><rect x="1" y="1" width="24" height="12" rx="4" fill="#fff" stroke="#b8b3b1" /></svg>, 'Actividad'],
    [<svg key="b" width="26" height="16" aria-hidden><polygon points="13,1 25,8 13,15 1,8" fill="#fffbeb" stroke="#d99a00" /></svg>, 'Decisión'],
    [<svg key="c" width="26" height="14" aria-hidden><rect x="1" y="1" width="24" height="12" rx="3" fill="#e8f0fa" stroke="#2c5d9c" /></svg>, 'Otro proceso'],
    [<svg key="d" width="26" height="14" aria-hidden><rect x="1" y="1" width="24" height="12" rx="4" fill="#fff" stroke="#d99a00" strokeDasharray="4 3" /></svg>, 'Por confirmar'],
    [<svg key="e" width="26" height="14" aria-hidden><rect x="1" y="1" width="24" height="12" rx="4" fill="#f8f7f7" stroke="#b8b3b1" strokeDasharray="5 4" /></svg>, 'En paralelo'],
    [<span key="f" aria-hidden className="font-mono text-[#2c5d9c]">▤</span>, 'Documento que se usa'],
    [<span key="g" aria-hidden className="font-mono text-[#2c5d9c]">↳</span>, 'Documento que se genera'],
    [<svg key="h" width="26" height="10" aria-hidden><path d="M1,5 H25" stroke="#706a67" strokeDasharray="4 3" /></svg>, 'Vuelta atrás'],
  ]
  return (
    <div className="hidden flex-wrap gap-x-4 gap-y-1.5 border-t border-[var(--borde)] px-4 py-2.5 text-[11.5px] text-marca-500 md:flex">
      {xs.map(([i, t]) => <span key={t} className="inline-flex items-center gap-1.5">{i}{t}</span>)}
    </div>
  )
}

export type { Carril }
