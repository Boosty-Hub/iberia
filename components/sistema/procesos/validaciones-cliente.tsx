'use client'

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ESTADO_MARCA, reloj, type EstadoMarca } from '@/lib/validacion/secciones'

/**
 * Reproduce una sesión grabada: baja las partes de cada tramo (URLs firmadas, con la sesión de quien escucha),
 * las une en el navegador y salta al minuto de cada marca. El original no se toca.
 */

export type TramoGrabado = { numero: number; inicio_ms: number; mime: string; duracion_ms: number | null; rutas: string[] }
export type MarcaGrabada = { id: string; seccion: string; titulo: string; t_ms: number; estado: string; nota: string | null; flujo_clave?: string | null; paso_id?: string | null }

const BOTON = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[var(--borde)] bg-white px-2.5 text-[12.5px] font-medium text-marca-800 hover:bg-marca-50 disabled:opacity-50'

export function ReproductorValidacion({ tramos, marcas, saltoRef }: { tramos: TramoGrabado[]; marcas: MarcaGrabada[]; saltoRef?: MutableRefObject<((t_ms: number) => void) | null> }) {
  const db = useMemo(() => createClient(), [])
  const [urls, setUrls] = useState<Record<number, string>>({})
  const [progreso, setProgreso] = useState<{ hechas: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const audios = useRef<Record<number, HTMLAudioElement | null>>({})
  const saltoPendiente = useRef<{ tramo: number; s: number } | null>(null)

  useEffect(() => () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)), [urls])

  async function cargar() {
    setError(null)
    const total = tramos.reduce((n, t) => n + t.rutas.length, 0)
    setProgreso({ hechas: 0, total })
    let hechas = 0
    const nuevas: Record<number, string> = {}
    try {
      for (const t of tramos) {
        const blobs: Blob[] = new Array(t.rutas.length)
        for (let i = 0; i < t.rutas.length; i += 100) {
          const lote = t.rutas.slice(i, i + 100)
          const { data, error: e } = await db.storage.from('validaciones').createSignedUrls(lote, 3600)
          if (e || !data) throw new Error(e?.message ?? 'No se pudieron firmar las partes')
          // Seis a la vez: rápido sin ahogar la red.
          for (let j = 0; j < data.length; j += 6) {
            await Promise.all(data.slice(j, j + 6).map(async (d, k) => {
              if (!d.signedUrl) throw new Error(`Falta la parte ${lote[j + k]}`)
              const r = await fetch(d.signedUrl)
              if (!r.ok) throw new Error(`No se pudo bajar ${lote[j + k]} (${r.status})`)
              blobs[i + j + k] = await r.blob()
              hechas++
              setProgreso({ hechas, total })
            }))
          }
        }
        nuevas[t.numero] = URL.createObjectURL(new Blob(blobs, { type: t.mime.split(';')[0] }))
      }
      setUrls(nuevas)
    } catch (x) { setError((x as Error).message) } finally { setProgreso(null) }
  }

  // Los webm de MediaRecorder no traen duración: se fuerza a calcularla una vez.
  function alCargar(a: HTMLAudioElement, numero: number) {
    if (a.duration === Infinity || Number.isNaN(a.duration)) {
      const volver = () => { a.removeEventListener('timeupdate', volver); a.currentTime = 0; aplicarSalto(numero) }
      a.addEventListener('timeupdate', volver)
      a.currentTime = 1e101
    } else aplicarSalto(numero)
  }
  function aplicarSalto(numero: number) {
    const p = saltoPendiente.current
    if (p && p.tramo === numero && audios.current[numero]) { audios.current[numero]!.currentTime = p.s; void audios.current[numero]!.play(); saltoPendiente.current = null }
  }

  function saltar(t_ms: number) {
    const t = [...tramos].reverse().find((x) => x.inicio_ms <= t_ms) ?? tramos[0]
    if (!t) return
    const s = Math.max(0, (t_ms - t.inicio_ms) / 1000 - 3)
    Object.values(audios.current).forEach((a) => a?.pause())
    const a = audios.current[t.numero]
    if (a && a.readyState >= 1 && a.duration !== Infinity) { a.currentTime = s; void a.play(); a.scrollIntoView({ block: 'nearest' }) }
    else if (!Object.keys(urls).length) { saltoPendiente.current = { tramo: t.numero, s }; if (!progreso) void cargar() }
    else saltoPendiente.current = { tramo: t.numero, s }
  }

  // Desde la minuta, la transcripción o un cambio propuesto (validacion-resultado.tsx): baja el audio si hace falta y salta.
  useEffect(() => { if (saltoRef) saltoRef.current = saltar })

  const cargado = Object.keys(urls).length > 0
  return (
    <div className="grid gap-2" data-reproductor>
      {!cargado && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={BOTON} disabled={!!progreso || !tramos.some((t) => t.rutas.length)} onClick={cargar} data-escuchar>
            {progreso ? `Bajando ${progreso.hechas} de ${progreso.total} partes…` : 'Escuchar la grabación'}
          </button>
          {error && <span className="text-[12.5px] text-acento-700" role="alert">{error}</span>}
        </div>
      )}
      {cargado && tramos.map((t) => (
        <div key={t.numero} className="grid gap-1">
          {tramos.length > 1 && <span className="text-[11.5px] text-marca-500">Tramo {t.numero} · desde {reloj(t.inicio_ms)}</span>}
          <audio ref={(a) => { audios.current[t.numero] = a }} src={urls[t.numero]} controls preload="metadata" className="w-full" onLoadedMetadata={(e) => alCargar(e.currentTarget, t.numero)} />
          <a className="justify-self-start text-[11.5px] text-marca-500 underline" href={urls[t.numero]} download={`validacion-tramo-${t.numero}.${t.mime.startsWith('audio/mp4') ? 'm4a' : 'webm'}`}>Descargar el audio de este tramo</a>
        </div>
      ))}
      {marcas.length > 0 && (
        <ol className="grid gap-1 text-[12.5px]">
          {marcas.map((m) => (
            <li key={m.id} className="flex flex-wrap items-baseline gap-2">
              <button type="button" className="font-mono text-[12px] text-acento-700 underline disabled:no-underline disabled:opacity-60" disabled={!cargado} onClick={() => saltar(m.t_ms)}>{reloj(m.t_ms)}</button>
              <b>{m.titulo}</b>
              <span className="text-marca-600">{ESTADO_MARCA[m.estado as EstadoMarca] ?? m.estado}{m.nota ? ` · ${m.nota}` : ''}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
