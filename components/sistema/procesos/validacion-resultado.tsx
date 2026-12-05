'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState, useTransition } from 'react'
import { maquetar, nombreCarril, type ContenidoFlujo } from '@/lib/plataforma/flujos'
import { CAMPOS_PROPUESTA, aplicarCambios, msDeMinuto, textoBloque, type CambioDocumento, type CambioFlujo, type Minuta, type Propuesta } from '@/lib/validacion/proceso/propuesta'
import type { Aplicada } from '@/lib/validacion/proceso/aplicada'
import type { Contenido } from '@/lib/plataforma/procesos-vivos'
import { reloj } from '@/lib/validacion/secciones'
import { aplicarPropuesta, enviarLoAplicado, pedirProcesamiento } from '@/app/sistema/nucleo/procesos/[ref]/validar/procesar'
import { svgDiagrama } from './flujo-svg'
import { ReproductorValidacion, type MarcaGrabada, type TramoGrabado } from './validaciones-cliente'

/**
 * Lo que salió de una sesión de validación grabada: el estado del procesamiento, la minuta, la transcripción (con salto
 * al audio) y la propuesta de la IA en la vista «Hoy | To-be» por recorrido y por campo de la caracterización. Quien
 * valida marca lo que acepta (puede retocar el texto de un campo) y crea las versiones nuevas en borrador; después las
 * envía a la ruta de un solo paso («Aprobar cambios»). La IA propone; las personas deciden.
 */

export type ResultadoVista = {
  estado: string
  paso: string | null
  error: string | null
  minuta: Minuta | null
  propuesta: Propuesta | null
  transcripcion: { t_ms: number; hablante: string; texto: string }[] | null
  costo_usd: number
  aplicada_en: string | null
  /** Solo lo que sigue vivo: si todo lo que se pasó a borradores se descartó, llega null (y aplicada_en también). */
  aplicada: Aplicada | null
}
export type BaseFlujoVista = { clave: string; nombre: string; numero: number; estado: string; contenido: ContenidoFlujo }

const BOTON = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--borde)] bg-white px-2.5 text-[12.5px] font-medium text-marca-800 hover:bg-marca-50 disabled:opacity-50'
const BOTON_PRINCIPAL = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-acento-500 px-3 text-[13px] font-semibold text-white hover:bg-acento-600 disabled:opacity-50'
const PENDIENTE = new Set(['en_cola', 'transcribiendo', 'analizando'])
const ESTADO: Record<string, string> = {
  en_cola: 'En cola',
  transcribiendo: 'Transcribiendo',
  analizando: 'La IA está armando la propuesta',
  listo: 'Propuesta lista',
  sin_ia: 'Transcrita · sin propuesta de la IA',
  fallido: 'No se pudo procesar',
}
const TIPO: Record<CambioFlujo['tipo'], string> = {
  editar_texto: 'Cambia el texto',
  cambiar_ejecutor: 'Cambia quién lo hace',
  agregar_despues: 'Paso nuevo',
  quitar: 'Se quita',
  agregar_documento: 'Documento nuevo en el paso',
  quitar_documento: 'Se quita un documento del paso',
  editar_salidas: 'Cambian las salidas de la decisión',
  agregar_decision: 'Decisión nueva',
}
const TIPO_DOC: Record<CambioDocumento['tipo'], string> = { editar_bloque: 'Cambia', agregar_bloque: 'Se agrega', quitar_bloque: 'Se quita' }
const ROL_DOC: Record<string, string> = { usa: 'lo usa', genera: 'lo genera', consulta: 'lo consulta' }
const TITULO_CAMPO = new Map<string, string>(CAMPOS_PROPUESTA.map((c) => [c.clave, c.titulo]))

function Minuto({ t, saltar }: { t: string | number | null | undefined; saltar: (ms: number) => void }) {
  const ms = typeof t === 'number' ? t : msDeMinuto(t)
  if (ms == null) return null
  return <button type="button" className="font-mono text-[12px] text-acento-700 underline" onClick={() => saltar(ms)} data-saltar={ms}>{reloj(ms)}</button>
}

function Diagrama({ contenido, resaltar, titulo }: { contenido: ContenidoFlujo; resaltar: string[]; titulo: string }) {
  const caja = useRef<HTMLDivElement>(null)
  const [ancho, setAncho] = useState(520)
  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(() => setAncho(Math.max(320, el.clientWidth)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const m = useMemo(() => maquetar(contenido), [contenido])
  const { svg } = useMemo(() => svgDiagrama(contenido, m, ancho, null, (d) => d.codigo ?? d.titulo ?? d.citado ?? 'documento', titulo), [contenido, m, ancho, titulo])
  const id = `tb${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const css = resaltar.map((r) => `#${id} [data-id="${r.replace(/"/g, '')}"] .fl-forma{stroke:#1f7a4d;stroke-width:2.5;fill:#e6f4ec}`).join('')
  return (
    <div id={id} ref={caja} className="flujo-lienzo overflow-x-auto rounded-lg border border-[var(--borde)] bg-white" aria-label={titulo}>
      {css && <style>{css}</style>}
      <div dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  )
}

export function SesionValidacion({ sesion, refProceso, tramos, marcas, terminada, resultado, bases, docs, fichaActual }: {
  sesion: string
  refProceso: string
  tramos: TramoGrabado[]
  marcas: MarcaGrabada[]
  terminada: boolean
  resultado: ResultadoVista | null
  bases: Record<string, BaseFlujoVista>
  /** El contenido de la versión base de cada documento (por documento_id), si quien mira lo puede leer. */
  docs: Record<string, Contenido>
  fichaActual: Record<string, string>
}) {
  const router = useRouter()
  const saltarRef = useRef<((ms: number) => void) | null>(null)
  const saltar = (ms: number) => saltarRef.current?.(ms)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [pendiente, empezar] = useTransition()

  // Mientras se procesa, la tarjeta se refresca sola.
  const enCurso = !!resultado && PENDIENTE.has(resultado.estado)
  useEffect(() => {
    if (!enCurso) return
    const t = setInterval(() => router.refresh(), 8000)
    return () => clearInterval(t)
  }, [enCurso, router])

  const pedir = (rehacer: boolean) => empezar(async () => {
    const r = await pedirProcesamiento(sesion, rehacer)
    setMsg(r.error ? { tipo: 'error', texto: r.error } : { tipo: 'ok', texto: r.ok ?? '' })
    router.refresh()
  })

  return (
    <div className="grid gap-3" data-sesion-procesada={resultado?.estado ?? 'sin'}>
      <ReproductorValidacion tramos={tramos} marcas={marcas} saltoRef={saltarRef} />
      {terminada && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-marca-50 px-3 py-2 text-[12.5px]" data-estado-proceso>
          <b className="text-marca-800">{resultado ? ESTADO[resultado.estado] ?? resultado.estado : 'Sin procesar'}</b>
          {resultado?.paso && <span className="text-marca-600">· {resultado.paso}</span>}
          {enCurso && <span className="h-3 w-3 animate-spin rounded-full border-2 border-marca-300 border-t-acento-500" aria-hidden />}
          {resultado?.error && <span className="w-full text-acento-700" role="alert">{resultado.error}</span>}
          <span className="flex-1" />
          {!resultado && <button type="button" className={BOTON} disabled={pendiente} onClick={() => pedir(false)} data-procesar>Transcribir y proponer</button>}
          {resultado?.estado === 'fallido' && <button type="button" className={BOTON} disabled={pendiente} onClick={() => pedir(false)} data-reintentar>Reintentar</button>}
          {(resultado?.estado === 'sin_ia' || resultado?.estado === 'listo') && !resultado.aplicada_en && (
            <button type="button" className={BOTON} disabled={pendiente} onClick={() => pedir(true)} data-reanalizar>{resultado.estado === 'sin_ia' ? 'Armar la propuesta' : 'Volver a analizar'}</button>
          )}
          {resultado && resultado.costo_usd > 0 && <span className="text-[11.5px] text-marca-500">IA: US$ {Number(resultado.costo_usd).toFixed(2).replace('.', ',')}</span>}
        </div>
      )}
      {msg && <p className={`rounded-lg px-3 py-2 text-[12.5px] ${msg.tipo === 'error' ? 'bg-acento-50 text-acento-700' : 'bg-[#e6f4ec] text-[#1f5a3a]'}`} role="status">{msg.texto}</p>}
      {resultado?.minuta && <MinutaVista minuta={resultado.minuta} saltar={saltar} />}
      {resultado?.estado === 'listo' && resultado.propuesta && (
        <PropuestaVista sesion={sesion} refProceso={refProceso} propuesta={resultado.propuesta} bases={bases} docs={docs} fichaActual={fichaActual} aplicada={resultado.aplicada_en ? resultado.aplicada : null} saltar={saltar} />
      )}
      {!!resultado?.transcripcion?.length && <Transcripcion frases={resultado.transcripcion} hablantes={resultado.minuta?.hablantes ?? []} saltar={saltar} />}
    </div>
  )
}

function MinutaVista({ minuta, saltar }: { minuta: Minuta; saltar: (ms: number) => void }) {
  return (
    <section className="grid gap-2 rounded-lg border border-[var(--borde)] p-3" data-minuta>
      <h4 className="text-[13.5px] font-semibold">Minuta</h4>
      <p className="max-w-[90ch] text-[13px] text-marca-700">{minuta.resumen}</p>
      {!!minuta.hablantes?.length && <p className="text-[12px] text-marca-500">Voces: {minuta.hablantes.map((h) => `${h.voz} = ${h.quien}`).join(' · ')}</p>}
      {!!minuta.acuerdos?.length && (
        <div>
          <b className="text-[12.5px]">Acuerdos</b>
          <ul className="grid gap-1 text-[12.5px]">{minuta.acuerdos.map((a, i) => <li key={i} className="flex gap-2"><Minuto t={a.minuto} saltar={saltar} /><span>{a.texto}</span></li>)}</ul>
        </div>
      )}
      {!!minuta.pendientes?.length && (
        <div>
          <b className="text-[12.5px]">Queda pendiente</b>
          <ul className="grid gap-1 text-[12.5px]">{minuta.pendientes.map((a, i) => <li key={i} className="flex gap-2"><Minuto t={a.minuto} saltar={saltar} /><span>{a.texto}{a.quien ? ` (${a.quien})` : ''}</span></li>)}</ul>
        </div>
      )}
    </section>
  )
}

function Transcripcion({ frases, hablantes, saltar }: { frases: { t_ms: number; hablante: string; texto: string }[]; hablantes: { voz: string; quien: string }[]; saltar: (ms: number) => void }) {
  const nombre = new Map(hablantes.map((h) => [h.voz, h.quien]))
  return (
    <details className="rounded-lg border border-[var(--borde)] p-3" data-transcripcion>
      <summary className="cursor-pointer text-[13px] font-semibold">Transcripción ({frases.length} frases)</summary>
      <ol className="mt-2 grid max-h-[28rem] gap-1 overflow-y-auto text-[12.5px]">
        {frases.map((f, i) => (
          <li key={i} className="flex gap-2"><Minuto t={f.t_ms} saltar={saltar} /><span><b className="text-marca-700">{nombre.get(f.hablante) ?? f.hablante}:</b> {f.texto}</span></li>
        ))}
      </ol>
    </details>
  )
}

function PropuestaVista({ sesion, refProceso, propuesta, bases, docs, fichaActual, aplicada, saltar }: {
  sesion: string
  refProceso: string
  propuesta: Propuesta
  bases: Record<string, BaseFlujoVista>
  docs: Record<string, Contenido>
  fichaActual: Record<string, string>
  aplicada: ResultadoVista['aplicada']
  saltar: (ms: number) => void
}) {
  const router = useRouter()
  const documentos = propuesta.documentos ?? []
  const todos = useMemo(() => new Set([...propuesta.flujos.flatMap((f) => f.cambios.map((c) => c.id)), ...propuesta.caracterizacion.map((c) => c.id), ...(propuesta.documentos ?? []).flatMap((d) => d.cambios.map((c) => c.id))]), [propuesta])
  const [marcados, setMarcados] = useState<Set<string>>(todos)
  const [textos, setTextos] = useState<Record<string, string>>(() => Object.fromEntries(propuesta.caracterizacion.map((c) => [c.id, c.propuesto])))
  const [motivo, setMotivo] = useState('')
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [pendiente, empezar] = useTransition()
  const bloqueada = !!aplicada
  const cambiar = (id: string) => setMarcados((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x })
  const total = marcados.size

  const crear = () => empezar(async () => {
    const r = await aplicarPropuesta(sesion, {
      flujos: Object.fromEntries(propuesta.flujos.map((f) => [f.clave, f.cambios.filter((c) => marcados.has(c.id)).map((c) => c.id)])),
      campos: propuesta.caracterizacion.filter((c) => marcados.has(c.id)).map((c) => ({ id: c.id, texto: textos[c.id] ?? c.propuesto })),
      documentos: documentos.flatMap((d) => d.cambios.filter((c) => marcados.has(c.id)).map((c) => c.id)),
      motivo,
    })
    setMsg(r.error ? { tipo: 'error', texto: r.error } : { tipo: 'ok', texto: r.ok ?? '' })
    router.refresh()
  })
  const enviar = () => empezar(async () => {
    const r = await enviarLoAplicado(sesion)
    setMsg(r.error ? { tipo: 'error', texto: r.error } : { tipo: 'ok', texto: r.ok ?? '' })
    router.refresh()
  })

  if (!propuesta.flujos.length && !propuesta.caracterizacion.length && !documentos.length) {
    return <p className="rounded-lg bg-marca-50 px-3 py-2 text-[12.5px] text-marca-600" data-propuesta-vacia>La IA no encontró cambios acordados en la sesión: lo que se habló se confirmó tal cual o quedó pendiente (ver la minuta).</p>
  }

  return (
    <section className="grid gap-3" data-propuesta>
      <h4 className="text-[13.5px] font-semibold">Propuesta de la IA · Hoy | To-be <span className="font-normal text-marca-500">(marca lo que aceptas; nada entra sin pasar por aprobación)</span></h4>
      {propuesta.flujos.map((f) => {
        const base = bases[f.clave]
        const elegidos = f.cambios.filter((c) => marcados.has(c.id))
        const tobe = base ? aplicarCambios(base.contenido, elegidos) : null
        const resaltar = tobe ? [...elegidos.filter((c) => c.tipo !== 'quitar' && c.tipo !== 'agregar_despues').map((c) => c.paso_id), ...Object.values(tobe.nuevos)] : []
        const quitados = elegidos.filter((c) => c.tipo === 'quitar').map((c) => c.paso_id)
        const textoPaso = (id: string) => base?.contenido.nodos.find((n) => n.id === id)?.texto ?? id
        const etiquetaHoy = (de: string, a: string) => base?.contenido.aristas.find((x) => x.de === de && x.a === a)?.etiqueta
        const carrilPaso = (id: string) => nombreCarril(base?.contenido.carriles.find((k) => k.clave === base?.contenido.nodos.find((n) => n.id === id)?.carril))
        return (
          <article key={f.clave} className="grid gap-2 rounded-lg border border-[var(--borde)] p-3" data-propuesta-flujo={f.clave}>
            <header className="flex flex-wrap items-baseline justify-between gap-2">
              <b className="text-[13px]">Recorrido {f.clave} · {f.nombre}</b>
              {base && <span className="text-[11.5px] text-marca-500">Sobre la versión {base.numero} ({base.estado})</span>}
            </header>
            {base && tobe ? (
              <div className="grid gap-2 lg:grid-cols-2">
                <div className="grid content-start gap-1"><span className="font-mono text-[10.5px] uppercase tracking-wider text-marca-500">Hoy</span><Diagrama contenido={base.contenido} resaltar={quitados} titulo={`${f.nombre} · hoy`} /></div>
                <div className="grid content-start gap-1" data-tobe><span className="font-mono text-[10.5px] uppercase tracking-wider text-[#1f5a3a]">To-be (con lo marcado)</span><Diagrama contenido={tobe.contenido} resaltar={resaltar} titulo={`${f.nombre} · to-be`} /></div>
              </div>
            ) : <p className="text-[12px] text-acento-700">No se pudo leer la versión base de este recorrido.</p>}
            <ol className="grid gap-2">
              {f.cambios.map((c) => (
                <li key={c.id} className="grid gap-1 rounded-lg bg-marca-50/60 p-2 text-[12.5px]" data-cambio={c.id}>
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5" checked={marcados.has(c.id)} disabled={bloqueada} onChange={() => cambiar(c.id)} />
                    <span className="grid gap-0.5">
                      <span><b>{TIPO[c.tipo] ?? c.tipo}</b> · {c.tipo === 'agregar_despues' || c.tipo === 'agregar_decision' ? <>después de «{textoPaso(c.paso_id)}»</> : <>«{textoPaso(c.paso_id)}» ({carrilPaso(c.paso_id)})</>}</span>
                      {c.texto && <span className="text-[#1f5a3a]">→ {c.tipo === 'agregar_decision' ? '¿' : ''}{c.texto.replace(/^¿/, '')}</span>}
                      {c.documento && (
                        <span className="text-[#1f5a3a]" data-cambio-documento>
                          → {c.documento_resuelto ? <>{c.documento_resuelto.codigo} · {c.documento_resuelto.titulo}</> : <>«{c.documento}» (no está en el SGC: queda por nombre)</>}{c.tipo === 'agregar_documento' && c.rol ? ` · ${ROL_DOC[c.rol] ?? c.rol}` : ''}
                        </span>
                      )}
                      {!!c.salidas?.length && (
                        <span className="grid text-[#1f5a3a]" data-cambio-salidas>
                          {c.salidas.map((x) => <span key={x.a}>→ «{x.etiqueta}» hacia «{textoPaso(x.a)}»{c.tipo === 'editar_salidas' && etiquetaHoy(c.paso_id, x.a) ? <span className="text-marca-500"> (hoy: «{etiquetaHoy(c.paso_id, x.a)}»)</span> : null}</span>)}
                        </span>
                      )}
                      {c.ejecutor && <span className="text-[#1f5a3a]">→ lo hace: {c.ejecutor}{c.ejecutor_resuelto === null ? ' (no está en el catálogo: queda por confirmar)' : ''}</span>}
                      <span className="text-marca-600">{c.motivo}</span>
                    </span>
                  </label>
                  <span className="flex gap-2 pl-6 text-[12px] text-marca-500"><Minuto t={c.minuto} saltar={saltar} /><q>{c.cita}</q></span>
                </li>
              ))}
            </ol>
          </article>
        )
      })}
      {!!propuesta.caracterizacion.length && (
        <article className="grid gap-2 rounded-lg border border-[var(--borde)] p-3" data-propuesta-caracterizacion>
          <b className="text-[13px]">Caracterización</b>
          {propuesta.caracterizacion.map((c) => (
            <div key={c.id} className="grid gap-1 rounded-lg bg-marca-50/60 p-2 text-[12.5px]" data-cambio={c.id}>
              <label className="flex items-center gap-2"><input type="checkbox" checked={marcados.has(c.id)} disabled={bloqueada} onChange={() => cambiar(c.id)} /><b>{TITULO_CAMPO.get(c.campo) ?? c.campo}</b><span className="text-marca-600">· {c.motivo}</span></label>
              <div className="grid gap-2 pl-6 lg:grid-cols-2">
                <div className="grid gap-0.5"><span className="font-mono text-[10.5px] uppercase tracking-wider text-marca-500">Hoy</span><pre className="whitespace-pre-wrap rounded border border-[var(--borde)] bg-white p-2 font-sans text-[12.5px] text-marca-600">{fichaActual[c.campo] || '(vacío)'}</pre></div>
                <div className="grid gap-0.5"><span className="font-mono text-[10.5px] uppercase tracking-wider text-[#1f5a3a]">To-be</span>
                  <textarea className="min-h-24 rounded border border-[var(--borde)] bg-white p-2 text-[12.5px]" value={textos[c.id] ?? ''} disabled={bloqueada} onChange={(e) => setTextos({ ...textos, [c.id]: e.target.value })} aria-label={`To-be de ${TITULO_CAMPO.get(c.campo) ?? c.campo}`} />
                </div>
              </div>
              <span className="flex gap-2 pl-6 text-[12px] text-marca-500"><Minuto t={c.minuto} saltar={saltar} /><q>{c.cita}</q></span>
            </div>
          ))}
        </article>
      )}
      {!!documentos.length && (
        <article className="grid gap-2 rounded-lg border border-[var(--borde)] p-3" data-propuesta-documentos>
          <b className="text-[13px]">Documentos del SGC</b>
          {documentos.map((d) => {
            const base = docs[d.documento_id]
            return (
              <div key={d.documento_id} className="grid gap-2" data-propuesta-documento={d.codigo}>
                <header className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link className="text-[12.5px] font-semibold underline" href={`/sistema/nucleo/documentos/${d.documento_id}`}>{d.codigo} · {d.titulo}</Link>
                  <span className="text-[11.5px] text-marca-500">Sobre la versión {d.numero} ({d.estado === 'transcripcion' ? 'transcripción' : d.estado})</span>
                </header>
                {d.cambios.map((c) => {
                  const sec = base?.secciones[c.seccion]
                  const hoy = c.tipo === 'agregar_bloque' ? (c.bloque >= 0 ? sec?.bloques[c.bloque] : null) : sec?.bloques[c.bloque]
                  return (
                    <div key={c.id} className="grid gap-1 rounded-lg bg-marca-50/60 p-2 text-[12.5px]" data-cambio={c.id}>
                      <label className="flex items-start gap-2">
                        <input type="checkbox" className="mt-0.5" checked={marcados.has(c.id)} disabled={bloqueada} onChange={() => cambiar(c.id)} />
                        <span><b>{TIPO_DOC[c.tipo]}</b> · {sec ? `«${sec.titulo}»` : `sección ${c.seccion + 1}`}{c.tipo === 'agregar_bloque' ? (c.bloque < 0 ? ', al comienzo' : ', después del bloque de abajo') : ''} <span className="text-marca-600">· {c.motivo}</span></span>
                      </label>
                      <div className="grid gap-2 pl-6 lg:grid-cols-2">
                        <div className="grid content-start gap-0.5"><span className="font-mono text-[10.5px] uppercase tracking-wider text-marca-500">Hoy</span><pre className={`whitespace-pre-wrap rounded border border-[var(--borde)] bg-white p-2 font-sans text-[12.5px] text-marca-600 ${c.tipo === 'quitar_bloque' ? 'line-through' : ''}`}>{base ? (hoy ? textoBloque(hoy) : c.tipo === 'agregar_bloque' ? '(comienzo de la sección)' : '(no se encontró)') : '(no tienes acceso a este documento)'}</pre></div>
                        <div className="grid content-start gap-0.5"><span className="font-mono text-[10.5px] uppercase tracking-wider text-[#1f5a3a]">To-be</span><pre className="whitespace-pre-wrap rounded border border-[var(--borde)] bg-white p-2 font-sans text-[12.5px]">{c.tipo === 'quitar_bloque' ? '(se quita)' : textoBloque(c.nuevo)}</pre></div>
                      </div>
                      <span className="flex gap-2 pl-6 text-[12px] text-marca-500"><Minuto t={c.minuto} saltar={saltar} /><q>{c.cita}</q></span>
                    </div>
                  )
                })}
              </div>
            )
          })}
        </article>
      )}
      {bloqueada ? (
        <div className="grid gap-2 rounded-lg bg-[#e6f4ec] p-3 text-[12.5px] text-[#1f5a3a]" data-aplicada>
          <span><b>Ya se pasó a borradores.</b> {[
            ...(aplicada?.flujos ?? []).map((f) => <Link key={f.version} className="underline" href={`/sistema/nucleo/procesos/${refProceso}?p=flujo&r=${f.clave}&fv=${f.version}`}>recorrido {f.clave}</Link>),
            ...(aplicada?.campos?.length ? [<Link key="ficha" className="underline" href={`/sistema/nucleo/procesos/${refProceso}?p=caracterizacion`}>{aplicada.campos.length} campo(s) de la caracterización</Link>] : []),
            ...(aplicada?.documentos ?? []).map((d) => <Link key={d.version} className="underline" href={`/sistema/nucleo/documentos/${d.documento_id}`}>{d.codigo}</Link>),
          ].reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ' · ', x] : [x]), [])}</span>
          {!!aplicada?.avisos?.length && <span className="text-acento-700">{aplicada.avisos.join(' ')}</span>}
          <button type="button" className={`${BOTON_PRINCIPAL} justify-self-start`} disabled={pendiente} onClick={enviar} data-enviar-aplicado>Enviar a revisión</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <input className="h-9 min-w-[16rem] flex-1 rounded-lg border border-[var(--borde)] px-2.5 text-[13px]" placeholder="Motivo para quien aprueba (opcional)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <button type="button" className={BOTON_PRINCIPAL} disabled={pendiente || !total} onClick={crear} data-crear-versiones>Crear las versiones nuevas con lo marcado ({total})</button>
        </div>
      )}
      {msg && <p className={`rounded-lg px-3 py-2 text-[12.5px] ${msg.tipo === 'error' ? 'bg-acento-50 text-acento-700' : 'bg-[#e6f4ec] text-[#1f5a3a]'}`} role="status">{msg.texto}</p>}
    </section>
  )
}
