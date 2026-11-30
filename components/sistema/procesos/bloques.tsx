import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Bloque } from '@/lib/plataforma/procesos-vivos'

/**
 * El texto de un documento vivo, bloque por bloque, y su pastilla. Sin nada de servidor: lo usan las páginas de
 * Procesos y, en el navegador, la descripción del cargo dentro de su ficha (30-nov-2026). `vivos.tsx` lo reexporta.
 */

const TONO: Record<string, string> = {
  ok: 'bg-[#e6f4ec] text-[#1f7a4d]',
  sugerido: 'bg-oro-100 text-oro-800',
  borrador: 'bg-oro-100 text-oro-800',
  formatos: 'bg-[#e8f0fa] text-[#2c5d9c]',
  sin: 'bg-acento-50 text-acento-700',
}

export function Chip({ tono = 'gris', children }: { tono?: string; children: ReactNode }) {
  const c = TONO[tono] ?? 'bg-marca-100 text-marca-700'
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium ${c}`}>{children}</span>
}

/** El texto de un documento: cada bloque como se lee, con las referencias como enlaces. */
export function Bloques({ bloques, enlaceDe }: { bloques: Bloque[]; enlaceDe: (codigo: string) => string | null }) {
  const conReferencias = (t: string) => {
    const partes = t.split(/(II-\d{2}-\d{2}-\d{3})/g)
    return partes.map((x, i) => {
      if (i % 2 === 0) return x
      const h = enlaceDe(x)
      return h
        ? <Link key={i} href={h} className="mx-0.5 inline-flex items-baseline rounded border border-[var(--borde)] bg-white px-1.5 font-mono text-[11.5px] text-acento-700 hover:border-acento-200">{x} ↗</Link>
        : <span key={i} className="font-mono text-[12px]">{x}</span>
    })
  }
  let n = 0
  return (
    <div className="grid gap-2.5 text-[14px] leading-relaxed">
      {bloques.map((b, i) => {
        switch (b.tipo) {
          case 'parrafo':
            return <p key={i} className="max-w-[72ch]">{conReferencias(b.texto)}</p>
          case 'lista':
            return <ul key={i} className="grid max-w-[72ch] list-disc gap-1 pl-5">{b.items.map((x, j) => <li key={j}>{conReferencias(x)}</li>)}</ul>
          case 'tabla':
            return (
              <div key={i} className="overflow-x-auto rounded-lg border border-[var(--borde)]">
                <table className="w-full text-[13px]"><tbody>
                  {b.filas.map((f, j) => (
                    <tr key={j} className={j === 0 ? 'bg-marca-50 font-medium' : ''}>{f.map((c, k) => <td key={k} className="border-t border-[var(--borde)] px-3 py-1.5 align-top first:border-t-0">{conReferencias(c)}</td>)}</tr>
                  ))}
                </tbody></table>
              </div>
            )
          case 'paso':
            n++
            return (
              <div key={i} className="grid grid-cols-1 gap-1 border-t border-dashed border-[var(--borde)] pt-2 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-3">
                <span className="flex items-start gap-2 text-[12.5px] font-semibold"><i aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-sm bg-[#2c5d9c]" />{b.responsable ?? ''}</span>
                <p className="max-w-[72ch]"><span className="mr-1 font-mono text-[12px] text-marca-500">{n}.</span>{conReferencias(b.actividad)}</p>
              </div>
            )
          case 'decision':
            return (
              <div key={i} className="grid gap-2 rounded-lg border border-[var(--borde)] p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <p className="text-[13px] font-semibold sm:col-span-2"><Chip tono="formatos">Decisión</Chip> {b.pregunta}</p>
                {b.si && <p className="text-[13px]"><b className="text-[11.5px]">Sí → </b>{conReferencias(b.si)}</p>}
                {b.no && <p className="text-[13px]"><b className="text-[11.5px]">No → </b>{conReferencias(b.no)}</p>}
              </div>
            )
          case 'imagen':
            return (
              <figure key={i} className="grid max-w-[860px] gap-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/sistema/nucleo/documentos/imagen/${b.huella}`} alt={b.pie ?? 'Imagen del documento'} loading="lazy" decoding="async"
                  width={b.ancho} height={b.alto} className="h-auto max-w-full rounded-lg border border-[var(--borde)] bg-white" />
                {b.pie && <figcaption className="text-[12px] text-marca-500">{b.pie}</figcaption>}
              </figure>
            )
          case 'referencia': {
            const h = enlaceDe(b.codigo)
            const cuerpo = <><span className="font-mono text-[11.5px] text-acento-700">{b.codigo}</span><span>{b.titulo ?? ''}</span></>
            return h
              ? <Link key={i} href={h} className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 rounded-lg border border-[var(--borde)] px-3 py-1.5 text-[13px] hover:bg-marca-50">{cuerpo}</Link>
              : <div key={i} className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 rounded-lg border border-[var(--borde)] px-3 py-1.5 text-[13px]">{cuerpo}</div>
          }
        }
      })}
    </div>
  )
}
