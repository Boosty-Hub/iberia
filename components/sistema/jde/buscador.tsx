'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

/** Sin importar `piezas.tsx`: ese módulo trae el mapa, que es solo del servidor. */
const RUTA = '/sistema/administracion/jde'

type Sugerencia = {
  id: string
  nombre: string
  descripcion: string | null
  clase: string
  sistema: string | null
  filas: string
  xsale: string | null
  donde: string | null
}

/**
 * Buscador de tablas con sugerencias mientras se escribe: por nombre (F4211), por la etiqueta de XSALE (ListProduct,
 * «list producto»), por descripción o por un campo (SDAN8). Un clic, o Enter, abre la ficha de la tabla.
 */
export function BuscadorTablas({ placeholder = 'Buscar una tabla: F4211, ListProduct, precio producto, SDAN8…' }: { placeholder?: string }) {
  const router = useRouter()
  const id = useId()
  const [q, setQ] = useState('')
  const [res, setRes] = useState<{ total: number; tablas: Sugerencia[] } | null>(null)
  const [cargando, setCargando] = useState(false)
  const [activa, setActiva] = useState(0)
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const texto = q.trim()
    if (!texto) return
    const control = new AbortController()
    const espera = setTimeout(async () => {
      setCargando(true)
      try {
        const r = await fetch(`${RUTA}/buscar?q=${encodeURIComponent(texto)}`, { signal: control.signal })
        if (r.ok) {
          setRes(await r.json())
          setActiva(0)
        }
      } catch {
        /* cancelada al seguir escribiendo */
      } finally {
        if (!control.signal.aborted) setCargando(false)
      }
    }, 150)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [q])

  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [])

  const tablas = res?.tablas ?? []
  const ir = (t: Sugerencia) => router.push(`${RUTA}/tablas/${encodeURIComponent(t.id)}`)
  const verTodas = `${RUTA}/tablas?q=${encodeURIComponent(q.trim())}`

  const teclas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAbierto(true)
      setActiva((a) => Math.min(a + 1, tablas.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiva((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (tablas[activa]) ir(tablas[activa])
      else if (q.trim()) router.push(verTodas)
    } else if (e.key === 'Escape') {
      setAbierto(false)
    }
  }

  const visible = abierto && q.trim().length > 0

  return (
    <div ref={caja} className="relative w-full">
      <input
        type="search"
        role="combobox"
        aria-expanded={visible}
        aria-controls={`${id}-lista`}
        aria-activedescendant={visible && tablas[activa] ? `${id}-${activa}` : undefined}
        aria-autocomplete="list"
        aria-label="Buscar una tabla"
        className="campo h-10 w-full"
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          if (!e.target.value.trim()) setRes(null)
          setAbierto(true)
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclas}
        autoComplete="off"
        spellCheck={false}
      />
      {visible && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-[var(--borde)] bg-white shadow-lg">
          <ul id={`${id}-lista`} role="listbox" aria-label="Tablas" className="max-h-[420px] overflow-y-auto">
            {tablas.map((t, i) => (
              <li key={t.id} id={`${id}-${i}`} role="option" aria-selected={i === activa}>
                <Link
                  href={`${RUTA}/tablas/${encodeURIComponent(t.id)}`}
                  onMouseEnter={() => setActiva(i)}
                  className={`flex items-start gap-3 px-3 py-2 text-sm ${i === activa ? 'bg-marca-50' : ''}`}
                >
                  <code className="w-24 shrink-0 font-semibold text-marca-900">{t.nombre}</code>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-marca-700">{t.descripcion ?? <em className="text-marca-400">sin descripción</em>}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-marca-500">
                      {t.xsale && <span className="font-medium text-emerald-700">XSALE · {t.xsale}</span>}
                      <span>{t.clase}</span>
                      {t.sistema && <span>Sistema {t.sistema}</span>}
                      <span>{t.filas === 'vista' ? 'vista' : `${t.filas} filas`}</span>
                      {t.donde?.startsWith('campo') && <span>· coincide en el {t.donde}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-[var(--borde)] px-3 py-2 text-xs text-marca-500" aria-live="polite">
            <span>
              {cargando && !res
                ? 'Buscando…'
                : res && res.total === 0
                  ? `Ninguna tabla coincide con «${q.trim()}».`
                  : res
                    ? `${res.total.toLocaleString('es-VE')} ${res.total === 1 ? 'tabla' : 'tablas'}${res.total > tablas.length ? ` · las ${tablas.length} más parecidas` : ''}`
                    : ''}
            </span>
            {res && res.total > 0 && (
              <Link href={verTodas} className="font-medium text-marca-700 hover:underline">
                Ver todas en Tablas →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
