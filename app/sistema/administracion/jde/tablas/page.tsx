import type { Metadata } from 'next'
import Link from 'next/link'
import { Insignia } from '@/components/ui'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { EnlaceTabla, InsigniaClase, Procedencia, RUTA_JDE, SinMapa } from '@/components/sistema/jde/piezas'
import { requerirPermiso } from '@/lib/auth'
import { CLASES, filas, leerMapa, tamano, type ClaseTabla, type TablaJde } from '@/lib/jde-mapa'
import { plano } from '@/lib/plataforma/formato'

export const metadata: Metadata = { title: 'Tablas · Mapa de JD Edwards' }

const POR_PAGINA = 100
const ORDENES = { filas: 'Más filas', nombre: 'Nombre', relaciones: 'Más dependencias', cambio: 'Cambio más reciente' } as const

/** Todas las tablas de la base, con filtros por texto, módulo, clase y si tienen datos. Todo por URL (se comparte). */
export default async function TablasJdePage({ searchParams }: PageProps<'/sistema/administracion/jde/tablas'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:jde-mapa'), searchParams])
  const v = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const q = v('q').trim()
  const sistema = v('sistema')
  const clase = v('clase') as ClaseTabla | ''
  const datos = v('datos') || 'con'
  const orden = (v('orden') || 'filas') as keyof typeof ORDENES
  const pagina = Math.max(1, Number(v('p')) || 1)
  const cargado = leerMapa()
  const cabecera = <CabeceraModulo sesion={sesion} codigo="ADM-JDE" migas={[{ etiqueta: 'Tablas' }]} />
  if (!cargado)
    return (
      <>
        {cabecera}
        <SinMapa />
      </>
    )
  const { mapa } = cargado

  const buscado = plano(q)
  const lista = mapa.tablas
    .filter((t) => (datos === 'con' ? (t.filas ?? 0) > 0 || t.tipo === 'V' : datos === 'sin' ? !(t.filas ?? 0) && t.tipo !== 'V' : true))
    .filter((t) => !sistema || (t.sistema ?? 'otros') === sistema)
    .filter((t) => !clase || t.clase === clase)
    .filter((t) => !buscado || plano(`${t.nombre} ${t.descripcion ?? ''} ${(t.pista ?? []).join(' ')} ${t.xsale ?? ''}`).includes(buscado))
    .sort(ordenar(orden))
  const total = lista.length
  const pag = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const paginas = Math.ceil(total / POR_PAGINA)
  const href = (cambios: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(sistema && { sistema }), ...(clase && { clase }), datos, orden, ...cambios })
    if (p.get('datos') === 'con') p.delete('datos')
    if (p.get('orden') === 'filas') p.delete('orden')
    if (p.get('p') === '1') p.delete('p')
    return `${RUTA_JDE}/tablas?${p}`
  }
  const nombreModulo = new Map(mapa.modulos.map((m) => [m.codigo, m.nombre]))

  return (
    <>
      {cabecera}
      <form method="get" className="tarjeta mb-4 flex flex-wrap items-end gap-3 p-4" role="search">
        <label className="flex min-w-0 flex-[3] basis-56 flex-col gap-1 text-xs text-marca-600">
          Buscar
          <input name="q" defaultValue={q} className="campo h-9" placeholder="F4211, pedido, factura, cliente…" />
        </label>
        <label className="flex min-w-0 flex-[2] basis-44 flex-col gap-1 text-xs text-marca-600">
          Módulo
          <select name="sistema" defaultValue={sistema} className="campo h-9">
            <option value="">Todos</option>
            {[...mapa.modulos]
              .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }))
              .map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {m.codigo === 'otros' ? '—' : m.codigo} · {m.nombre} ({m.con_datos}/{m.tablas})
                </option>
              ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 basis-36 flex-col gap-1 text-xs text-marca-600">
          Clase
          <select name="clase" defaultValue={clase} className="campo h-9">
            <option value="">Todas</option>
            {Object.entries(CLASES).map(([k, c]) => (
              <option key={k} value={k}>
                {c.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 basis-32 flex-col gap-1 text-xs text-marca-600">
          Datos
          <select name="datos" defaultValue={datos} className="campo h-9">
            <option value="con">Con datos</option>
            <option value="sin">Vacías</option>
            <option value="todas">Todas</option>
          </select>
        </label>
        <label className="flex min-w-0 flex-1 basis-36 flex-col gap-1 text-xs text-marca-600">
          Orden
          <select name="orden" defaultValue={orden} className="campo h-9">
            {Object.entries(ORDENES).map(([k, e]) => (
              <option key={k} value={k}>
                {e}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primario h-9">Filtrar</button>
        {(q || sistema || clase || datos !== 'con') && (
          <Link href={`${RUTA_JDE}/tablas`} className="btn-neutro h-9">
            Limpiar
          </Link>
        )}
      </form>

      {sistema && mapa.modulos.find((m) => m.codigo === sistema)?.para && (
        <p className="mb-3 max-w-3xl text-sm text-marca-600">
          <strong>{nombreModulo.get(sistema)}:</strong> {mapa.modulos.find((m) => m.codigo === sistema)!.para}
        </p>
      )}

      <p className="mb-2 text-xs text-marca-500" aria-live="polite">
        {filas(total)} {total === 1 ? 'tabla' : 'tablas'}
        {paginas > 1 && ` · página ${pagina} de ${paginas}`}
      </p>

      <div className="tarjeta overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-[var(--borde)] text-left text-xs text-marca-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">Tabla</th>
              <th className="px-3 py-2.5 font-medium">Módulo</th>
              <th className="px-3 py-2.5 font-medium">Clase</th>
              <th className="px-3 py-2.5 text-right font-medium">Filas</th>
              <th className="px-3 py-2.5 text-right font-medium">Tamaño</th>
              <th className="px-3 py-2.5 font-medium">Último cambio</th>
              <th className="px-3 py-2.5 text-right font-medium" title="Dependencias: de cuántas tablas depende · cuántas dependen de ella">
                Depende · le dependen
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--borde)]">
            {pag.map((t) => (
              <tr key={t.id} className="align-top hover:bg-marca-50/40">
                <td className="max-w-[380px] px-4 py-2.5">
                  <EnlaceTabla t={t} conDescripcion />
                  <span className="mt-1 flex flex-wrap gap-1">
                    {t.clave && <Insignia tono="acento">Central</Insignia>}
                    {t.xsale && <Insignia tono="verde">XSALE · {t.xsale}</Insignia>}
                    {t.disparadores.length > 0 && <Insignia tono="ambar">Disparador</Insignia>}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-xs text-marca-600">
                  <code className="text-marca-400">{t.sistema ?? '—'}</code> {nombreModulo.get(t.sistema ?? 'otros')}
                </td>
                <td className="px-3 py-2.5">
                  <InsigniaClase clase={t.clase} />
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{t.tipo === 'V' ? 'vista' : filas(t.filas)}</td>
                <td className="px-3 py-2.5 text-right text-xs tabular-nums text-marca-600">{tamano(t.bytes)}</td>
                <td className="px-3 py-2.5 text-xs text-marca-600">{t.cambio?.slice(0, 10) ?? '—'}</td>
                <td className="px-3 py-2.5 text-right text-xs tabular-nums text-marca-600">
                  {t.salen} · {t.entran}
                </td>
              </tr>
            ))}
            {!pag.length && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-marca-500">
                  Ninguna tabla con esos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {paginas > 1 && (
        <nav className="mt-4 flex items-center justify-between gap-2 text-sm" aria-label="Páginas">
          {pagina > 1 ? (
            <Link className="btn-neutro" href={href({ p: String(pagina - 1) })}>
              ← Anterior
            </Link>
          ) : (
            <span />
          )}
          {pagina < paginas && (
            <Link className="btn-neutro" href={href({ p: String(pagina + 1) })}>
              Siguiente →
            </Link>
          )}
        </nav>
      )}

      <Procedencia mapa={mapa} />
    </>
  )
}

function ordenar(orden: keyof typeof ORDENES) {
  return (a: TablaJde, b: TablaJde) => {
    if (orden === 'nombre') return a.nombre.localeCompare(b.nombre, 'es', { numeric: true })
    if (orden === 'relaciones') return b.salen + b.entran - (a.salen + a.entran)
    if (orden === 'cambio') return (b.cambio ?? '').localeCompare(a.cambio ?? '')
    return (b.filas ?? -1) - (a.filas ?? -1) || a.nombre.localeCompare(b.nombre)
  }
}
