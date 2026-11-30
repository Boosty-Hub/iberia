'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { confirmarCarriles, confirmarVinculos, descartarCarriles, descartarVinculos, type ResultadoBandeja } from '@/app/sistema/nucleo/organizacion/cargos/por-confirmar/acciones'
import { avisarPropuesto } from '@/components/sistema/shell/mis-cambios'
import { cn } from '@/lib/utils'

export type ItemPorConfirmar = {
  /** Vínculo: su id. Carril: «versión|clave». */
  id: string
  rol: string
  quien: string
  /** Lo que dice el original (el texto del carril) o la cita del documento. */
  cita: string | null
  documento: { codigo: string; href: string } | null
  confianza: string | null
  detalle: string | null
  /** Se puede confirmar desde aquí (un carril sin cargo, no: se elige el cargo en el flujo). */
  confirmable: boolean
  href: string | null
}
export type GrupoPorConfirmar = { ref: string; codigo: string; nombre: string; href: string; items: ItemPorConfirmar[] }

const TONO_ROL: Record<string, string> = {
  dueno: 'bg-[#e7f5ee] text-[#1f6f4b]',
  aprueba: 'bg-[#f1edfa] text-[#5a3f9e]',
  revisa: 'bg-[#eaf2fb] text-[#2f5f9a]',
  ejecuta: 'bg-[#fdf4e3] text-[#8a5a12]',
  apoya: 'bg-[#eef0f3] text-marca-700',
  informado: 'bg-[#eef0f3] text-marca-600',
  sugerido: 'bg-[#fdf4e3] text-[#8a5a12]',
  sin_cargo: 'bg-[#fbeceb] text-[#a3241f]',
}

/**
 * La bandeja «Por confirmar» en el navegador: marcar vínculos (o carriles) uno a uno o por proceso y decidir en lote.
 * Confirmar y descartar **proponen** (ver `acciones.ts`): la barra lo dice y, al terminar, el contador «Mis cambios» sube.
 */
export function BandejaPorConfirmar({ tipo, grupos, puedeActuar, etiquetasRol }: { tipo: 'vinculos' | 'carriles'; grupos: GrupoPorConfirmar[]; puedeActuar: boolean; etiquetasRol: Record<string, string> }) {
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set())
  const [motivo, setMotivo] = useState('')
  const [descartando, setDescartando] = useState(false)
  const [r, setR] = useState<ResultadoBandeja | null>(null)
  const [pendiente, iniciar] = useTransition()
  const router = useRouter()
  const todos = grupos.flatMap((g) => g.items.filter((i) => i.confirmable || tipo === 'vinculos').map((i) => i.id))
  const alternar = (ids: string[], si: boolean) =>
    setMarcados((s) => {
      const t = new Set(s)
      for (const id of ids) {
        if (si) t.add(id)
        else t.delete(id)
      }
      return t
    })
  const lista = [...marcados]
  const correr = (accion: 'confirmar' | 'descartar') =>
    iniciar(async () => {
      const carriles = lista.map((x) => ({ version: x.split('|')[0], clave: x.split('|')[1] }))
      const res =
        tipo === 'vinculos'
          ? accion === 'confirmar'
            ? await confirmarVinculos(lista)
            : await descartarVinculos(lista, motivo)
          : accion === 'confirmar'
            ? await confirmarCarriles(carriles)
            : await descartarCarriles(carriles, motivo)
      setR(res)
      if (!res.error) {
        if (res.ok?.startsWith('Quedó en tus cambios por aprobar')) avisarPropuesto(res.ok)
        setMarcados(new Set())
        setDescartando(false)
        setMotivo('')
        router.refresh()
      }
    })

  return (
    <div className="grid gap-3" data-bandeja-por-confirmar={tipo}>
      {puedeActuar && grupos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <label className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[var(--borde)] bg-white px-2.5">
            <input type="checkbox" className="h-4 w-4 accent-[#2b2a28]" checked={todos.length > 0 && todos.every((id) => marcados.has(id))} onChange={(e) => alternar(todos, e.target.checked)} />
            Marcar todo lo de esta página ({todos.length})
          </label>
        </div>
      )}
      {grupos.map((g) => {
        const ids = g.items.filter((i) => i.confirmable || tipo === 'vinculos').map((i) => i.id)
        const todosG = ids.length > 0 && ids.every((id) => marcados.has(id))
        return (
          <section key={g.ref} className="overflow-hidden rounded-2xl border border-[var(--borde)] bg-white shadow-[var(--sombra-tarjeta)]" data-grupo-proceso={g.codigo}>
            <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--borde)] bg-marca-50 px-3 py-2">
              {puedeActuar && ids.length > 0 && (
                <input type="checkbox" aria-label={`Marcar todo lo de ${g.codigo} ${g.nombre}`} className="h-4 w-4 accent-[#2b2a28]" checked={todosG} onChange={(e) => alternar(ids, e.target.checked)} />
              )}
              <Link href={g.href} className="min-w-0 flex-1 text-[13.5px] font-semibold text-marca-900 hover:text-acento-700">
                <span className="mr-2 font-mono text-[12px] font-normal text-marca-500">{g.codigo}</span>
                {g.nombre}
              </Link>
              <span className="text-[11.5px] text-marca-500">{g.items.length} por confirmar</span>
            </header>
            <ul className="divide-y divide-[var(--borde)]">
              {g.items.map((i) => (
                <li key={i.id} className={cn('grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-3 py-2', marcados.has(i.id) && 'bg-[#fffaf0]')}>
                  {puedeActuar && (i.confirmable || tipo === 'vinculos') ? (
                    <input type="checkbox" aria-label={`Marcar: ${i.quien} · ${etiquetasRol[i.rol] ?? i.rol}`} className="mt-1 h-4 w-4 accent-[#2b2a28]" checked={marcados.has(i.id)} onChange={(e) => alternar([i.id], e.target.checked)} />
                  ) : (
                    <span className="w-4" aria-hidden />
                  )}
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-[13px]">
                      <span className={cn('rounded-md px-1.5 py-px text-[10.5px] font-semibold', TONO_ROL[i.rol] ?? 'bg-[#eef0f3] text-marca-600')}>{etiquetasRol[i.rol] ?? i.rol}</span>
                      {i.href ? (
                        <Link href={i.href} className="font-medium text-marca-900 hover:text-acento-700 hover:underline">
                          {i.quien}
                        </Link>
                      ) : (
                        <span className="font-medium text-marca-900">{i.quien}</span>
                      )}
                      {i.confianza && <span className="text-[11px] text-marca-500">confianza {i.confianza}</span>}
                    </p>
                    {(i.cita || i.documento) && (
                      <p className="mt-0.5 text-[12px] text-marca-600">
                        {i.documento && (
                          <Link href={i.documento.href} className="mr-1 font-mono text-[11px] text-acento-700 hover:underline">
                            {i.documento.codigo}
                          </Link>
                        )}
                        {i.cita && <span>«{i.cita}»</span>}
                      </p>
                    )}
                    {i.detalle && <p className="text-[11.5px] text-marca-500">{i.detalle}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      {puedeActuar && (lista.length > 0 || r) && (
        <div role="region" aria-label="Decidir lo marcado" className="sticky bottom-2 z-20 grid gap-2 rounded-2xl border border-[var(--borde)] bg-white p-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
          {lista.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-marca-900">
                {lista.length} marcado{lista.length === 1 ? '' : 's'}
              </span>
              <span className="min-w-0 flex-1 text-[11.5px] text-marca-500">
                {tipo === 'vinculos'
                  ? 'Va a tu borrador «Mis cambios»: entra a la realidad cuando otra persona con «Aprobar cambios» lo apruebe.'
                  : 'Cada flujo estrena una versión que se envía a revisión: la aprueba otra persona con «Aprobar cambios».'}
              </span>
              <button type="button" disabled={pendiente} onClick={() => correr('confirmar')} className="inline-flex h-9 items-center rounded-lg bg-[#2b2a28] px-3 text-[12.5px] font-semibold text-white hover:bg-marca-700 disabled:opacity-60">
                {pendiente && !descartando ? 'Proponiendo…' : `Confirmar (${lista.length})`}
              </button>
              <button type="button" disabled={pendiente} onClick={() => setDescartando((x) => !x)} className="inline-flex h-9 items-center rounded-lg border border-acento-300 bg-white px-3 text-[12.5px] font-semibold text-acento-700 hover:bg-acento-50 disabled:opacity-60">
                Descartar…
              </button>
            </div>
          )}
          {descartando && lista.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid min-w-[220px] flex-1 gap-0.5 text-[12px] text-marca-600">
                Por qué no van (opcional)
                <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} className="h-9 rounded-md border border-[var(--borde)] px-2 text-[13px] text-marca-900" placeholder="Ej.: ese cargo no interviene; es otra área" />
              </label>
              <button type="button" disabled={pendiente} onClick={() => correr('descartar')} className="inline-flex h-9 items-center rounded-lg border border-acento-300 bg-white px-3 text-[12.5px] font-semibold text-acento-700 hover:bg-acento-50 disabled:opacity-60">
                {pendiente ? 'Proponiendo…' : `Descartar ${lista.length}`}
              </button>
            </div>
          )}
          {r?.error && (
            <p role="alert" className="rounded-md bg-[#fbeceb] px-2 py-1 text-[12px] text-[#a3241f]">
              {r.error}
            </p>
          )}
          {r?.ok && (
            <p role="status" className="rounded-md bg-[#e7f5ee] px-2 py-1 text-[12px] text-[#1f6f4b]">
              ✓ {r.ok}
              {r.aviso && <span className="mt-0.5 block text-[#8a5a12]">⚠ {r.aviso}</span>}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
