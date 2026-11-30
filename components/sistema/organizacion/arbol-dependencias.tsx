'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { useContextoUrl } from '@/components/sistema/shell/contexto-url'
import { numero } from '@/lib/plataforma/formato'
import { cn } from '@/lib/utils'

export type NodoDependencia = {
  ref: string
  padre: string | null
  cargo: string
  unidad: string
  dotacion: number
  ocupadas: number
  vacantes: number
  exceso: number
  inferida: boolean
  personas: string[]
}

/**
 * Plazas y dotación › Árbol de dependencias (30-nov-2026, fase 4): cada plaza cuelga de la que dice «reporta a» (no de su
 * unidad: eso es el organigrama). Despliega con un toque, abre la ficha de la plaza en el panel sin ir al servidor y
 * cabe en 390 px (la sangría es corta y las cifras bajan de línea).
 */
export function ArbolDependencias({ nodos }: { nodos: NodoDependencia[] }) {
  const { fijar } = useContextoUrl()
  const { hijos, raices, total } = useMemo(() => {
    const porRef = new Map(nodos.map((n) => [n.ref, n]))
    const hijos = new Map<string, NodoDependencia[]>()
    const raices: NodoDependencia[] = []
    for (const n of nodos) {
      if (n.padre && porRef.has(n.padre) && n.padre !== n.ref) hijos.set(n.padre, [...(hijos.get(n.padre) ?? []), n])
      else raices.push(n)
    }
    const orden = (a: NodoDependencia, b: NodoDependencia) => a.unidad.localeCompare(b.unidad, 'es') || a.cargo.localeCompare(b.cargo, 'es')
    for (const l of hijos.values()) l.sort(orden)
    raices.sort((a, b) => (hijos.get(b.ref)?.length ?? 0) - (hijos.get(a.ref)?.length ?? 0) || orden(a, b))
    // Debajo de cada una, cuánta gente y cuánta dotación (para leer el tramo de cada jefe).
    const total = new Map<string, { dot: number; ocu: number; plazas: number }>()
    const sumar = (n: NodoDependencia, vistos: Set<string>): { dot: number; ocu: number; plazas: number } => {
      if (total.has(n.ref)) return total.get(n.ref)!
      const t = { dot: n.dotacion, ocu: n.ocupadas, plazas: 1 }
      vistos.add(n.ref)
      for (const h of hijos.get(n.ref) ?? []) {
        if (vistos.has(h.ref)) continue
        const x = sumar(h, vistos)
        t.dot += x.dot
        t.ocu += x.ocu
        t.plazas += x.plazas
      }
      total.set(n.ref, t)
      return t
    }
    for (const r of raices) sumar(r, new Set())
    return { hijos, raices, total }
  }, [nodos])
  // Arranca con dos niveles abiertos (la cabeza y quienes le reportan directo): así se ve la gerencia de un vistazo.
  const [abiertos, setAbiertos] = useState<Set<string>>(() => {
    const s = new Set<string>()
    for (const r of raices.slice(0, 3)) {
      if (!(hijos.get(r.ref)?.length ?? 0)) continue
      s.add(r.ref)
      for (const h of hijos.get(r.ref) ?? []) if (hijos.get(h.ref)?.length) s.add(h.ref)
    }
    return s
  })
  const alternar = (ref: string) =>
    setAbiertos((s) => {
      const t = new Set(s)
      if (t.has(ref)) t.delete(ref)
      else t.add(ref)
      return t
    })

  const fila = (n: NodoDependencia, nivel: number, vistos: Set<string>): ReactNode => {
    const hs = (hijos.get(n.ref) ?? []).filter((h) => !vistos.has(h.ref))
    const ab = abiertos.has(n.ref)
    const t = total.get(n.ref)
    const tono = n.exceso > 0 ? 'bg-[#fbeceb] text-[#a3241f]' : n.vacantes > 0 ? 'bg-[#fdf4e3] text-[#8a5a12]' : n.dotacion ? 'bg-[#e7f5ee] text-[#1f6f4b]' : 'bg-[#eef0f3] text-marca-600'
    const chip = n.exceso > 0 ? `▲ +${n.exceso}` : n.vacantes > 0 ? `○ ${n.vacantes} vac.` : n.dotacion ? '✓ completa' : '— sin dotación'
    const siguientes = new Set(vistos).add(n.ref)
    return (
      <li key={n.ref} className="min-w-0">
        <div className="flex min-h-11 items-start gap-1.5 rounded-lg px-1 py-1.5 hover:bg-marca-50">
          {hs.length ? (
            <button type="button" onClick={() => alternar(n.ref)} aria-expanded={ab} aria-label={`${ab ? 'Plegar' : 'Desplegar'} lo que reporta a ${n.cargo}`} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-marca-500 hover:bg-marca-100">
              <span aria-hidden className={cn('transition-transform', ab && 'rotate-90')}>›</span>
            </button>
          ) : (
            <span className="w-7 shrink-0" aria-hidden />
          )}
          <button type="button" onClick={() => fijar({ ficha: `plaza:${n.ref}` })} className="min-w-0 flex-1 text-left" data-plaza-arbol={n.ref}>
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[13.5px] font-semibold text-marca-900 hover:text-acento-700">{n.cargo}</span>
              <span className="text-[12px] text-marca-500">{n.unidad}</span>
              {n.inferida && <span className="rounded-md bg-[#fdf4e3] px-1.5 text-[10.5px] font-semibold text-[#8a5a12]">inferencia</span>}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-marca-600">
              <b className="tabular-nums">
                {numero(n.ocupadas)}/{numero(n.dotacion)}
              </b>
              <span className={cn('rounded-full px-1.5 py-px text-[10.5px] font-semibold', tono)}>{chip}</span>
              {n.personas.length > 0 && <span className="min-w-0 truncate text-marca-500">{n.personas.slice(0, 2).join(', ')}{n.personas.length > 2 ? ` y ${n.personas.length - 2} más` : ''}</span>}
              {hs.length > 0 && t && (
                <span className="text-marca-400">
                  · le reportan {numero(hs.length)} · debajo {numero(t.ocu - n.ocupadas)}/{numero(t.dot - n.dotacion)}
                </span>
              )}
            </span>
          </button>
        </div>
        {ab && hs.length > 0 && <ul className={cn('ml-3 border-l border-marca-200 pl-1.5 sm:ml-4 sm:pl-2', nivel > 6 && 'ml-1.5 sm:ml-2')}>{hs.map((h) => fila(h, nivel + 1, siguientes))}</ul>}
      </li>
    )
  }

  const todosConHijos = nodos.filter((n) => (hijos.get(n.ref)?.length ?? 0) > 0).map((n) => n.ref)
  return (
    <section className="rounded-2xl border border-[var(--borde)] bg-white p-3 shadow-[var(--sombra-tarjeta)] sm:p-4" data-arbol-dependencias>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-[12px] text-marca-500">
          Cada plaza cuelga de la que dice «reporta a». Toca una plaza para abrir su ficha (ocupantes, procesos, dependencias). {numero(raices.length)} plaza{raices.length === 1 ? '' : 's'} no reporta{raices.length === 1 ? '' : 'n'} a otra.
        </p>
        <button type="button" onClick={() => setAbiertos(new Set(todosConHijos))} className="h-8 rounded-lg border border-[var(--borde)] bg-white px-2.5 text-xs font-medium hover:bg-marca-50">
          Desplegar todo
        </button>
        <button type="button" onClick={() => setAbiertos(new Set())} className="h-8 rounded-lg border border-[var(--borde)] bg-white px-2.5 text-xs font-medium hover:bg-marca-50">
          Plegar
        </button>
      </div>
      <ul className="grid gap-0.5">{raices.map((r) => fila(r, 0, new Set()))}</ul>
    </section>
  )
}
