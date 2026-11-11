import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { IconoAtras } from '@/components/iconos'
import { Aviso, EncabezadoPagina, EstadoVacio, Insignia, Metrica } from '@/components/ui'
import { requerirPermiso } from '@/lib/auth'
import {
  aParametros,
  BANDERAS,
  etiqueta,
  filtrar,
  hayFiltros,
  leerConsulta,
  moduloDe,
  POR_PAGINA,
  tablaPorSlug,
  TABLAS_JDE,
  urlCon,
  type Consulta,
  type Fila,
  type TablaJde,
} from '@/lib/jde'
import { carpetaDatos, esPruebas, extraccion, leerTabla, referenciasDe, relacionesRotas, type Referencias } from '@/lib/jde-datos'
import { cn } from '@/lib/utils'

/** Hasta cuántos valores distintos un filtro sale como lista; con más, se escribe el código. */
const MAX_OPCIONES = 300

export async function generateMetadata({ params }: PageProps<'/dashboard/jde/[tabla]'>): Promise<Metadata> {
  const { tabla } = await params
  return { title: `${tablaPorSlug(tabla)?.nombre ?? 'Tabla'} · JD Edwards` }
}

const numero = (n: number, decimales = 2) => n.toLocaleString('es-VE', { maximumFractionDigits: decimales })
const fecha = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso)
const siNo = (v: string) => (v === '1' ? 'Sí' : v === '0' ? 'No' : v)

/**
 * Una tabla de JD Edwards con sus registros. Todo filtro vive en la URL —se puede
 * compartir y sobrevive a la paginación—:
 *
 * - `q`: busca en todas las columnas, sin importar tildes.
 * - `f_<campo>`: valor exacto. Los campos de `filtros` salen como lista con
 *   cuántos registros tiene cada valor; cualquier otro campo se filtra igual
 *   por la URL, y así llegan los enlaces de una relación.
 * - `<campo>_desde` / `_hasta` en las fechas y `_min` / `_max` en los montos.
 * - `rotas=1`: solo los registros que apuntan a algo que no vino en la extracción.
 * - `orden`, `dir` y `pagina`.
 */
export default async function PaginaTablaJde({ params, searchParams }: PageProps<'/dashboard/jde/[tabla]'>) {
  const [, { tabla: slug }, p] = await Promise.all([requerirPermiso('modulo:jde'), params, searchParams])
  const tabla = tablaPorSlug(slug)
  if (!tabla) notFound()

  const base = `/dashboard/jde/${tabla.slug}`
  const modulo = moduloDe(tabla)
  const datos = carpetaDatos() ? await leerTabla(tabla) : null

  if (!datos) {
    return (
      <>
        <Volver />
        <EncabezadoPagina rotulo={modulo.nombre} titulo={tabla.nombre} descripcion={tabla.descripcion} />
        <EstadoVacio
          titulo="Esta tabla no está en la extracción"
          descripcion="Revisa que JDE_DATOS_DIR apunte a la carpeta del ejecutable de XSALE y que tenga su JSON en json/."
        />
      </>
    )
  }

  const [refs, ext] = await Promise.all([referenciasDe(tabla), extraccion()])
  const rotas = relacionesRotas(tabla, refs)
  const consulta = leerConsulta(tabla, p)
  const filtradas = filtrar(datos.filas, consulta, rotas)
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const pagina = Math.min(consulta.pagina, paginas)
  const visibles = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)
  const conRotas = datos.filas.filter((f) => rotas(f).length > 0).length

  // Quién apunta a esta tabla: para navegar al revés, de la ruta a sus clientes.
  const laUsan = TABLAS_JDE.filter((t) => t.relaciones?.some((r) => r.tabla === tabla.slug))

  return (
    <>
      <Volver />
      <EncabezadoPagina
        rotulo={`${modulo.nombre} · ${tabla.tablaJde}`}
        titulo={tabla.nombre}
        descripcion={
          <>
            {tabla.descripcion} Orquestación <code>{tabla.orquestacion}</code>. Clave:{' '}
            <strong>{tabla.clave.map(etiqueta).join(' + ')}</strong>.
          </>
        }
      />

      {esPruebas(ext.ambiente) && (
        <Aviso tono="ambar">
          <strong>Datos del ambiente de pruebas</strong> (DV920 / TESTDTA), no de producción.
        </Aviso>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica
          valor={numero(filtradas.length, 0)}
          etiqueta={hayFiltros(consulta) ? 'Con estos filtros' : 'Registros'}
          sufijo={hayFiltros(consulta) ? `de ${numero(datos.filas.length, 0)}` : undefined}
        />
        {(tabla.montos ?? []).slice(0, 3).map((campo) => (
          <Metrica
            key={campo}
            valor={numero(filtradas.reduce((s, f) => s + (typeof f[campo] === 'number' ? (f[campo] as number) : 0), 0))}
            etiqueta={`Suma de ${etiqueta(campo).toLowerCase()}`}
          />
        ))}
        {conRotas > 0 && (
          <Metrica
            valor={numero(conRotas, 0)}
            etiqueta="Con referencias rotas"
            href={urlCon(base, { ...aParametros({ ...consulta, pagina: 1 }), rotas: '1' })}
          />
        )}
      </div>

      <Filtros tabla={tabla} datos={datos.filas} refs={refs} consulta={consulta} base={base} conRotas={conRotas} />
      <Chips tabla={tabla} consulta={consulta} refs={refs} base={base} />

      {filtradas.length === 0 ? (
        <EstadoVacio titulo="Ningún registro coincide" descripcion="Prueba a quitar algún filtro." />
      ) : (
        <div className="tarjeta overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" data-tabla-jde={tabla.slug}>
              <thead className="border-b border-[var(--borde)] bg-marca-50/60">
                <tr>
                  {datos.columnas.map((campo) => (
                    <Encabezado key={campo} campo={campo} tabla={tabla} consulta={consulta} base={base} />
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-marca-100">
                {visibles.map((f, i) => (
                  <FilaJde key={i} fila={f} columnas={datos.columnas} tabla={tabla} refs={refs} rotas={rotas(f)} />
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion pagina={pagina} paginas={paginas} total={filtradas.length} consulta={consulta} base={base} />
        </div>
      )}

      {Boolean(tabla.relaciones?.length || laUsan.length) && (
        <section className="tarjeta mt-6 grid gap-4 p-5 text-sm sm:grid-cols-2">
          {tabla.relaciones?.length ? (
            <div>
              <h2 className="rotulo mb-2">Apunta a</h2>
              <ul className="space-y-1">
                {tabla.relaciones.map((r) => (
                  <li key={r.campo}>
                    {etiqueta(r.campo)} →{' '}
                    <Link href={`/dashboard/jde/${r.tabla}`} className="text-acento-700 underline">
                      {tablaPorSlug(r.tabla)?.nombre}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {laUsan.length > 0 && (
            <div>
              <h2 className="rotulo mb-2">La usan</h2>
              <ul className="space-y-1">
                {laUsan.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/dashboard/jde/${t.slug}`} className="text-acento-700 underline">
                      {t.nombre}
                    </Link>{' '}
                    <span className="text-marca-400">({moduloDe(t).nombre})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </>
  )
}

function Volver() {
  return (
    <Link href="/dashboard/jde" className="mb-4 inline-flex items-center gap-1.5 text-sm text-marca-500 hover:text-marca-800">
      <IconoAtras className="h-4 w-4" />
      Todos los módulos
    </Link>
  )
}

/** Cómo se lee un valor en una lista de filtro: el nombre si es una relación, sí o no si es bandera. */
function rotuloValor(tabla: TablaJde, campo: string, v: string, refs: Referencias): string {
  if (v === '') return '(vacío)'
  if (BANDERAS.has(campo)) return siNo(v)
  const r = tabla.relaciones?.find((x) => x.campo === campo)
  const nombre = r ? refs.get(`${r.tabla}:${r.destino ?? r.campo}`)?.get(v) : undefined
  return nombre ? `${v} · ${nombre}` : v
}

function Filtros({
  tabla,
  datos,
  refs,
  consulta,
  base,
  conRotas,
}: {
  tabla: TablaJde
  datos: Fila[]
  refs: Referencias
  consulta: Consulta
  base: string
  conRotas: number
}) {
  const campos = tabla.filtros ?? []
  return (
    <form method="get" action={base} className="tarjeta mb-4 flex flex-wrap items-end gap-3 p-4" data-filtros-jde>
      <div className="min-w-48 flex-1">
        <label htmlFor="q" className="rotulo">
          Buscar
        </label>
        <input id="q" name="q" defaultValue={consulta.q} className="campo w-full" placeholder="En cualquier columna" />
      </div>

      {campos.map((campo) => {
        const cuenta = new Map<string, number>()
        for (const f of datos) {
          const v = String(f[campo] ?? '')
          cuenta.set(v, (cuenta.get(v) ?? 0) + 1)
        }
        const id = `f_${campo}`
        if (cuenta.size > MAX_OPCIONES) {
          return (
            <div key={campo} className="w-36">
              <label htmlFor={id} className="rotulo">
                {etiqueta(campo)}
              </label>
              <input id={id} name={id} defaultValue={consulta.valores[campo] ?? ''} className="campo w-full" placeholder="Código" />
            </div>
          )
        }
        const opciones = [...cuenta.entries()].sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
        return (
          <div key={campo} className="max-w-64 min-w-32">
            <label htmlFor={id} className="rotulo">
              {etiqueta(campo)}
            </label>
            <select id={id} name={id} defaultValue={consulta.valores[campo] ?? ''} className="campo w-full">
              <option value="">Todos</option>
              {opciones.map(([v, n]) => (
                <option key={v} value={v}>
                  {rotuloValor(tabla, campo, v, refs)} ({n})
                </option>
              ))}
            </select>
          </div>
        )
      })}

      {(tabla.fechas ?? []).map((campo) => (
        <fieldset key={campo} className="flex items-end gap-1.5">
          <div>
            <label htmlFor={`${campo}_desde`} className="rotulo">
              {etiqueta(campo)} desde
            </label>
            <input
              id={`${campo}_desde`}
              name={`${campo}_desde`}
              type="date"
              defaultValue={consulta.desde[campo] ?? ''}
              className="campo"
            />
          </div>
          <div>
            <label htmlFor={`${campo}_hasta`} className="rotulo">
              hasta
            </label>
            <input
              id={`${campo}_hasta`}
              name={`${campo}_hasta`}
              type="date"
              defaultValue={consulta.hasta[campo] ?? ''}
              className="campo"
            />
          </div>
        </fieldset>
      ))}

      {(tabla.montos ?? []).map((campo) => (
        <fieldset key={campo} className="flex items-end gap-1.5">
          <div className="w-28">
            <label htmlFor={`${campo}_min`} className="rotulo">
              {etiqueta(campo)} mín.
            </label>
            <input
              id={`${campo}_min`}
              name={`${campo}_min`}
              type="number"
              step="any"
              defaultValue={consulta.min[campo] ?? ''}
              className="campo w-full"
            />
          </div>
          <div className="w-28">
            <label htmlFor={`${campo}_max`} className="rotulo">
              máx.
            </label>
            <input
              id={`${campo}_max`}
              name={`${campo}_max`}
              type="number"
              step="any"
              defaultValue={consulta.max[campo] ?? ''}
              className="campo w-full"
            />
          </div>
        </fieldset>
      ))}

      {/* Lo que llegó por un enlace y no tiene control en el formulario se conserva. */}
      {Object.entries(consulta.valores)
        .filter(([campo]) => !campos.includes(campo))
        .map(([campo, v]) => (
          <input key={campo} type="hidden" name={`f_${campo}`} value={v} />
        ))}
      {consulta.orden && (
        <>
          <input type="hidden" name="orden" value={consulta.orden} />
          <input type="hidden" name="dir" value={consulta.dir} />
        </>
      )}

      {conRotas > 0 && (
        <label className="flex min-h-10 items-center gap-2 text-sm text-marca-700">
          <input type="checkbox" name="rotas" value="1" defaultChecked={consulta.rotas} className="h-4 w-4" />
          Solo con referencias rotas
        </label>
      )}

      <button type="submit" className="btn-neutro">
        Filtrar
      </button>
      {hayFiltros(consulta) && (
        <Link href={base} className="text-sm text-marca-500 underline">
          Quitar filtros
        </Link>
      )}
    </form>
  )
}

/** Los filtros puestos, cada uno con su ✕ para quitarlo solo a él. */
function Chips({ tabla, consulta, refs, base }: { tabla: TablaJde; consulta: Consulta; refs: Referencias; base: string }) {
  const sin = (cambio: Partial<Consulta>) => urlCon(base, aParametros({ ...consulta, ...cambio, pagina: 1 }))
  const quitar = <T extends Record<string, unknown>>(o: T, k: string) => {
    const copia = { ...o }
    delete copia[k]
    return copia
  }
  const chips: { texto: string; href: string }[] = []
  if (consulta.q) chips.push({ texto: `«${consulta.q}»`, href: sin({ q: '' }) })
  for (const [campo, v] of Object.entries(consulta.valores))
    chips.push({ texto: `${etiqueta(campo)}: ${rotuloValor(tabla, campo, v, refs)}`, href: sin({ valores: quitar(consulta.valores, campo) }) })
  for (const [campo, v] of Object.entries(consulta.desde))
    chips.push({ texto: `${etiqueta(campo)} desde ${fecha(v)}`, href: sin({ desde: quitar(consulta.desde, campo) }) })
  for (const [campo, v] of Object.entries(consulta.hasta))
    chips.push({ texto: `${etiqueta(campo)} hasta ${fecha(v)}`, href: sin({ hasta: quitar(consulta.hasta, campo) }) })
  for (const [campo, v] of Object.entries(consulta.min))
    chips.push({ texto: `${etiqueta(campo)} ≥ ${numero(v)}`, href: sin({ min: quitar(consulta.min, campo) }) })
  for (const [campo, v] of Object.entries(consulta.max))
    chips.push({ texto: `${etiqueta(campo)} ≤ ${numero(v)}`, href: sin({ max: quitar(consulta.max, campo) }) })
  if (consulta.rotas) chips.push({ texto: 'Con referencias rotas', href: sin({ rotas: false }) })
  if (chips.length === 0) return null

  return (
    <div className="mb-4 flex flex-wrap gap-2" data-chips-jde>
      {chips.map((c) => (
        <Link
          key={c.texto}
          href={c.href}
          className="insignia min-h-8 bg-marca-100 text-marca-700 hover:bg-marca-200"
          title="Quitar este filtro"
        >
          {c.texto} <span aria-hidden="true">✕</span>
        </Link>
      ))}
    </div>
  )
}

function Encabezado({ campo, tabla, consulta, base }: { campo: string; tabla: TablaJde; consulta: Consulta; base: string }) {
  const activo = consulta.orden === campo
  const dir = activo && consulta.dir === 'asc' ? 'desc' : 'asc'
  const href = urlCon(base, aParametros({ ...consulta, orden: campo, dir, pagina: 1 }))
  const esMonto = tabla.montos?.includes(campo)
  return (
    <th scope="col" className={cn('px-3 py-2.5 align-bottom whitespace-nowrap', esMonto && 'text-right')}>
      <Link href={href} className="group inline-flex flex-col hover:text-acento-700" title={`Ordenar por ${etiqueta(campo)}`}>
        <span className="text-xs font-semibold text-marca-800 group-hover:text-acento-700">
          {etiqueta(campo)}
          {activo && <span aria-hidden="true">{consulta.dir === 'asc' ? ' ↑' : ' ↓'}</span>}
          {tabla.clave.includes(campo) && <span className="ml-1 text-[10px] font-normal text-acento-600">clave</span>}
        </span>
        <span className="font-mono text-[10px] font-normal text-marca-400">{campo}</span>
      </Link>
    </th>
  )
}

function FilaJde({
  fila,
  columnas,
  tabla,
  refs,
  rotas,
}: {
  fila: Fila
  columnas: string[]
  tabla: TablaJde
  refs: Referencias
  rotas: string[]
}) {
  return (
    <tr className={cn('hover:bg-marca-50/40', rotas.length > 0 && 'bg-amber-50/40')}>
      {columnas.map((campo) => {
        const v = fila[campo]
        const texto = String(v ?? '')
        if (typeof v === 'number') {
          return (
            <td key={campo} className="px-3 py-2 text-right whitespace-nowrap tabular-nums text-marca-800">
              {numero(v, 4)}
            </td>
          )
        }
        if (texto === '') {
          return (
            <td key={campo} className="px-3 py-2 text-marca-300">
              —
            </td>
          )
        }
        const r = tabla.relaciones?.find((x) => x.campo === campo)
        if (r) {
          const destino = r.destino ?? r.campo
          const nombre = refs.get(`${r.tabla}:${destino}`)?.get(texto)
          const rota = rotas.includes(campo)
          return (
            <td key={campo} className="px-3 py-2 whitespace-nowrap">
              {rota ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-marca-800">{texto}</span>
                  <Insignia tono="ambar">No está en {tablaPorSlug(r.tabla)?.nombre}</Insignia>
                </span>
              ) : (
                <Link
                  href={urlCon(`/dashboard/jde/${r.tabla}`, { [`f_${destino}`]: texto })}
                  className="text-acento-700 hover:underline"
                >
                  {texto}
                  {nombre && <span className="text-marca-500"> · {nombre}</span>}
                </Link>
              )}
            </td>
          )
        }
        return (
          <td
            key={campo}
            className={cn(
              'px-3 py-2 text-marca-800',
              texto.length > 40 ? 'min-w-64' : 'whitespace-nowrap',
              tabla.clave.includes(campo) && 'font-medium'
            )}
          >
            {BANDERAS.has(campo) ? siNo(texto) : fecha(texto)}
          </td>
        )
      })}
    </tr>
  )
}

function Paginacion({
  pagina,
  paginas,
  total,
  consulta,
  base,
}: {
  pagina: number
  paginas: number
  total: number
  consulta: Consulta
  base: string
}) {
  const a = (n: number) => urlCon(base, aParametros({ ...consulta, pagina: n }))
  const desde = (pagina - 1) * POR_PAGINA + 1
  const hasta = Math.min(pagina * POR_PAGINA, total)
  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--borde)] px-4 py-3 text-sm" aria-label="Páginas">
      <p className="text-marca-500">
        {numero(desde, 0)}–{numero(hasta, 0)} de {numero(total, 0)}
      </p>
      {paginas > 1 && (
        <div className="flex items-center gap-2">
          {pagina > 1 ? (
            <Link href={a(pagina - 1)} className="btn-neutro h-10 px-3">
              Anterior
            </Link>
          ) : (
            <span className="btn-neutro h-10 cursor-default px-3 opacity-40">Anterior</span>
          )}
          <span className="text-marca-600">
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas ? (
            <Link href={a(pagina + 1)} className="btn-neutro h-10 px-3">
              Siguiente
            </Link>
          ) : (
            <span className="btn-neutro h-10 cursor-default px-3 opacity-40">Siguiente</span>
          )}
        </div>
      )}
    </nav>
  )
}
