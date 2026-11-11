import type { Metadata } from 'next'
import Link from 'next/link'
import { Aviso, EncabezadoPagina, EstadoVacio, Insignia, Metrica } from '@/components/ui'
import { requerirPermiso } from '@/lib/auth'
import { etiqueta, MODULOS_JDE, plano } from '@/lib/jde'
import { carpetaDatos, esPruebas, extraccion, resumen } from '@/lib/jde-datos'

export const metadata: Metadata = { title: 'Datos de JD Edwards' }

const numero = (n: number) => n.toLocaleString('es-VE')

/**
 * La portada de los datos que XSALE trae de JD Edwards: los siete módulos, cada
 * uno con sus tablas, y cuántos registros vinieron. Se filtra por texto —nombre
 * de la tabla, tabla de JD, orquestación o campo—, por módulo y por las tablas
 * que traen referencias a registros que no vinieron.
 */
export default async function PaginaJde({ searchParams }: PageProps<'/dashboard/jde'>) {
  const [, p] = await Promise.all([requerirPermiso('modulo:jde'), searchParams])
  const uno = (k: string) => {
    const v = p[k]
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? ''
  }
  const q = uno('q')
  const modulo = uno('modulo')
  const soloRotas = uno('rotas') === '1'

  if (!carpetaDatos()) {
    return (
      <>
        <Encabezado />
        <EstadoVacio
          titulo="No hay una extracción de JD Edwards en este servidor"
          descripcion="Los datos se leen de la carpeta que indica JDE_DATOS_DIR en .env.local, fuera del repositorio. Corre el ejecutable de XSALE y apunta la variable a su carpeta."
        />
      </>
    )
  }

  const [tablas, ext] = await Promise.all([resumen(), extraccion()])
  const totalRegistros = tablas.reduce((s, t) => s + (t.registros ?? 0), 0)
  const totalRotas = tablas.reduce((s, t) => s + t.rotas, 0)
  const faltan = tablas.filter((t) => t.registros === null).length

  const buscada = plano(q)
  const visibles = tablas.filter(({ tabla, rotas }) => {
    if (modulo && tabla.modulo !== modulo) return false
    if (soloRotas && rotas === 0) return false
    if (!buscada) return true
    const pajar = [tabla.nombre, tabla.descripcion, tabla.tablaJde, tabla.orquestacion, tabla.slug, ...tabla.clave.map(etiqueta), ...(tabla.relaciones ?? []).map((r) => r.tabla)]
    return pajar.some((s) => plano(s).includes(buscada))
  })
  const filtrando = Boolean(q || modulo || soloRotas)

  return (
    <>
      <Encabezado />

      {esPruebas(ext.ambiente) && (
        <Aviso tono="ambar">
          <strong>Datos del ambiente de pruebas.</strong> La extracción dice: «{ext.ambiente}». No son los
          de producción: sirven para ver la forma de los datos, no para decidir con ellos.
        </Aviso>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica valor={MODULOS_JDE.length} etiqueta="Módulos" />
        <Metrica valor={tablas.length - faltan} etiqueta="Tablas" sufijo={faltan ? `de ${tablas.length}` : undefined} />
        <Metrica valor={numero(totalRegistros)} etiqueta="Registros" />
        <Metrica
          valor={numero(totalRotas)}
          etiqueta="Con referencias rotas"
          href={totalRotas ? '/dashboard/jde?rotas=1' : undefined}
        />
      </div>

      {ext.fecha && (
        <p className="mb-4 text-xs text-marca-500">
          Extracción del{' '}
          {ext.fecha.toLocaleString('es-VE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Caracas' })}
          {ext.archivo && <> · {ext.archivo}</>}
        </p>
      )}

      <form method="get" className="tarjeta mb-6 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-48 flex-1">
          <label htmlFor="q" className="rotulo">
            Buscar
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            className="campo w-full"
            placeholder="Tabla, F59…, orquestación o campo"
          />
        </div>
        <div>
          <label htmlFor="modulo" className="rotulo">
            Módulo
          </label>
          <select id="modulo" name="modulo" defaultValue={modulo} className="campo">
            <option value="">Todos</option>
            {MODULOS_JDE.map((m) => (
              <option key={m.clave} value={m.clave}>
                {m.nombre}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-10 items-center gap-2 text-sm text-marca-700">
          <input type="checkbox" name="rotas" value="1" defaultChecked={soloRotas} className="h-4 w-4" />
          Solo con referencias rotas
        </label>
        <button type="submit" className="btn-neutro">
          Filtrar
        </button>
        {filtrando && (
          <Link href="/dashboard/jde" className="text-sm text-marca-500 underline">
            Quitar filtros
          </Link>
        )}
      </form>

      {visibles.length === 0 ? (
        <EstadoVacio titulo="Ninguna tabla coincide" descripcion="Prueba con otro texto o quita los filtros." />
      ) : (
        <div className="space-y-6">
          {MODULOS_JDE.map((m) => {
            const suyas = visibles.filter((t) => t.tabla.modulo === m.clave)
            if (suyas.length === 0) return null
            const registros = suyas.reduce((s, t) => s + (t.registros ?? 0), 0)
            return (
              <section key={m.clave} className="tarjeta overflow-hidden" data-modulo-jde={m.clave}>
                <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--borde)] px-5 py-4">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-marca-900">{m.nombre}</h2>
                    <p className="mt-0.5 text-sm text-marca-500">{m.descripcion}</p>
                  </div>
                  <p className="text-xs text-marca-500">
                    {suyas.length} {suyas.length === 1 ? 'tabla' : 'tablas'} · {numero(registros)} registros
                  </p>
                </header>
                <ul className="divide-y divide-marca-100">
                  {suyas.map(({ tabla, registros: n, rotas }) => (
                    <li key={tabla.slug}>
                      <Link
                        href={`/dashboard/jde/${tabla.slug}`}
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 transition-colors hover:bg-marca-50/60"
                      >
                        <div className="min-w-0 flex-1 basis-64">
                          <p className="text-sm font-medium text-marca-900">{tabla.nombre}</p>
                          <p className="text-xs text-marca-500">{tabla.descripcion}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-marca-500">
                          <code className="rounded bg-marca-50 px-1.5 py-0.5 text-marca-700">{tabla.tablaJde}</code>
                          <span className="hidden md:inline">{tabla.orquestacion}</span>
                          <span>Clave: {tabla.clave.map(etiqueta).join(' + ')}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {rotas > 0 && <Insignia tono="ambar">{numero(rotas)} con referencias rotas</Insignia>}
                          <span className="w-20 text-right text-sm font-semibold text-marca-800 tabular-nums">
                            {n === null ? '—' : numero(n)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}

function Encabezado() {
  return (
    <EncabezadoPagina
      rotulo="JD Edwards · XSALE"
      titulo="Datos de JD Edwards"
      descripcion={
        <>
          Lo que la integración de XSALE trae de JD Edwards, ordenado por módulo. Cada tabla se abre con
          sus registros, se filtra y muestra con qué se relaciona. Es solo lectura: nada de aquí escribe
          en JD.
        </>
      }
    />
  )
}
