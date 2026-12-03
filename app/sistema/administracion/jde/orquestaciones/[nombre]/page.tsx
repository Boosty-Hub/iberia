import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Insignia } from '@/components/ui'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { GrafoJde, LeyendaGrafo } from '@/components/sistema/jde/grafo'
import { RUTA_JDE, SinMapa } from '@/components/sistema/jde/piezas'
import { EnlaceColumna, InsigniaDireccion, InsigniaUso, ProcedenciaOrq, RUTA_ORQ, TIPO_PASO, grafoOrquestacion, queEs } from '@/components/sistema/jde/orquestaciones'
import { requerirPermiso } from '@/lib/auth'
import { leerMapa, nombreOrq, type MapaJde, type OrquestacionJde, type PasoOrq, type TablaJde } from '@/lib/jde-mapa'

type Props = PageProps<'/sistema/administracion/jde/orquestaciones/[nombre]'>

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { nombre } = await params
  return {
    title: `${nombreOrq(decodeURIComponent(nombre))} · Orquestaciones de JD`,
  }
}

/** Una orquestación por dentro: qué recibe, por qué pasos va, en qué columnas de JD termina cada dato y qué devuelve. */
export default async function OrquestacionJdePage({ params }: Props) {
  const [sesion, { nombre }] = await Promise.all([requerirPermiso('sistema:jde-mapa'), params])
  const migas = [{ etiqueta: 'Orquestaciones', href: RUTA_ORQ }]
  const cargado = await leerMapa()
  if (!cargado)
    return (
      <>
        <CabeceraModulo sesion={sesion} codigo="ADM-JDE" migas={migas} />
        <SinMapa />
      </>
    )
  const { mapa, porId } = cargado
  const o = mapa.orquestaciones?.lista.find((x) => x.nombre === decodeURIComponent(nombre))
  if (!o)
    return (
      <>
        <CabeceraModulo sesion={sesion} codigo="ADM-JDE" migas={migas} />
        <div className="tarjeta p-6 text-sm text-marca-600">
          No hay ninguna orquestación «{decodeURIComponent(nombre)}» en el mapa. <Link href={RUTA_ORQ}>Volver a la lista</Link>.
        </div>
      </>
    )

  const { nodos, aristas } = grafoOrquestacion(o, porId)
  const recorrido = recorrer(o, mapa)
  const devuelve = o.pasos.flatMap((p) => (p.tipo === 'pantalla' ? p.formularios.flatMap((f) => f.devuelve.filter((d) => d.columna)) : []))
  const columnasLeidas = o.pasos.flatMap((p) => (p.tipo === 'lectura' ? p.columnas : []))

  return (
    <>
      <CabeceraModulo sesion={sesion} codigo="ADM-JDE" migas={[...migas, { etiqueta: nombreOrq(o.nombre) }]} />

      <header className="tarjeta mb-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold text-marca-900">{nombreOrq(o.nombre)}</h1>
          <InsigniaDireccion d={o.direccion} />
          {o.categoria && <Insignia>{o.categoria}</Insignia>}
          {o.sqlDirecto && (
            <span title="Uno de sus pasos ejecuta SQL directo sobre la base: JD no aplica sus reglas ni deja rastro de esa actualización en sus pantallas.">
              <Insignia tono="ambar">SQL directo</Insignia>
            </span>
          )}
        </div>
        <p className="mt-1 font-mono text-xs text-marca-500">
          {o.nombre} · {o.omw}
          {o.actualizada ? ` · cambiada el ${o.actualizada}` : ''}
        </p>
        {o.descripcion && <p className="mt-2 text-sm text-marca-700">{o.descripcion}</p>}
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {o.toca.map((u) => (
            <span key={u.tabla + u.uso} className="flex items-center gap-2">
              <InsigniaUso u={u} />
              <EnlaceColumna porId={porId} tabla={u.tabla} />
              <span className="text-xs text-marca-500">{queEs(porId.get(u.tabla))}</span>
            </span>
          ))}
        </div>
      </header>

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-dibujo">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 id="t-dibujo" className="text-base font-semibold text-marca-900">
            El recorrido
          </h2>
          <LeyendaGrafo
            tipos={[
              { tipo: 'sigue', etiqueta: 'Paso siguiente' },
              { tipo: 'lee', etiqueta: 'Lee de la tabla' },
              { tipo: 'escribe', etiqueta: 'Escribe en la tabla' },
            ]}
          />
        </div>
        <GrafoJde
          nodos={nodos}
          aristas={aristas}
          rutaFicha={`${RUTA_JDE}/tablas`}
          alto={Math.min(520, 160 + o.pasos.length * 60)}
          etiqueta={`Recorrido de ${o.nombre}`}
        />
      </section>

      {o.entradas.length > 0 && (
        <section className="tarjeta mb-4 overflow-hidden" aria-labelledby="t-entra">
          <div className="p-5 pb-3">
            <h2 id="t-entra" className="text-base font-semibold text-marca-900">
              Qué manda la app y dónde termina cada dato
            </h2>
            <p className="mt-1 text-xs text-marca-500">
              El JSON que recibe la orquestación, campo por campo, siguiendo cada dato por los pasos hasta la columna de JD. «Probable»: cruzado por el nombre,
              falta confirmarlo en el Studio.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-y border-[var(--borde)] bg-marca-50/50 text-left text-xs text-marca-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Campo que manda la app</th>
                  <th className="px-3 py-2 font-medium">Tipo</th>
                  <th className="px-3 py-2 font-medium">Paso</th>
                  <th className="px-3 py-2 font-medium">Termina en</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--borde)]">
                {recorrido.map((r, i) => (
                  <tr key={i} className="align-top">
                    <td className="px-4 py-2">
                      {r.grupo && <span className="text-xs text-marca-400">{r.grupo} › </span>}
                      <code className="text-[12.5px] font-semibold text-marca-900">{r.campo}</code>
                    </td>
                    <td className="px-3 py-2 text-xs text-marca-600">{r.tipo}</td>
                    <td className="px-3 py-2 text-xs">
                      {r.destinos.length ? (
                        r.destinos.map((d, j) => (
                          <a key={j} href={`#paso-${d.paso + 1}`} className="block text-marca-700 underline-offset-2 hover:underline">
                            {d.pasoNombre}
                          </a>
                        ))
                      ) : (
                        <span className="text-marca-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {r.destinos.length ? (
                        r.destinos.map((d, j) => (
                          <span key={j} className="block">
                            {d.donde}
                          </span>
                        ))
                      ) : (
                        <span className="text-marca-500">Ningún paso lo usa por su nombre.</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-sale">
        <h2 id="t-sale" className="text-base font-semibold text-marca-900">
          Qué devuelve
        </h2>
        {columnasLeidas.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="border-b border-[var(--borde)] text-left text-xs text-marca-500">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Dato que recibe la app</th>
                  <th className="py-1.5 pr-3 font-medium">Sale de</th>
                  <th className="py-1.5 font-medium">Qué es en JD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--borde)]">
                {columnasLeidas.map((c, i) => (
                  <tr key={i}>
                    <td className="py-1.5 pr-3">
                      <code className="font-semibold text-marca-900">{c.variable ?? c.item}</code>
                    </td>
                    <td className="py-1.5 pr-3">
                      <EnlaceColumna porId={porId} tabla={c.tabla} nombreTabla={c.tablaNombre} col={c.col ?? c.item} nombre={c.nombre} />
                    </td>
                    <td className="py-1.5 text-xs text-marca-600">{c.nombre ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {devuelve.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {devuelve.map((d) => {
              const [tn, item] = d.columna!.split('.')
              const tid = [...porId.values()].find((t) => t.nombre === tn && t.esquema === 'PRODDTA')?.id ?? null
              const col = tid ? mapa.detalle[tid]?.columnas.find((c) => c[1] === item) : null
              return (
                <li key={d.variable}>
                  <code className="font-semibold text-marca-900">{d.variable}</code> <span className="text-marca-400">←</span>{' '}
                  <EnlaceColumna porId={porId} tabla={tid} nombreTabla={tn} col={col?.[0] ?? item} nombre={col?.[2]} />
                  <span className="ml-2 text-xs text-marca-500">{col?.[2] ?? d.titulo}: lo que JD le asignó al grabar</span>
                </li>
              )
            })}
          </ul>
        )}
        {o.salidaScript && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-marca-700">La respuesta pasa por un script antes de volver a la app</summary>
            <pre className="mt-2 max-h-80 overflow-auto rounded-xl bg-marca-50 p-3 text-xs text-marca-800">{o.salidaScript}</pre>
          </details>
        )}
        {!columnasLeidas.length && !devuelve.length && !o.salidaScript && (
          <p className="mt-2 text-sm text-marca-500">Devuelve las salidas de sus pasos tal cual: {o.pasos.flatMap((p) => p.salidas).join(', ') || '—'}.</p>
        )}
      </section>

      <section aria-labelledby="t-pasos">
        <h2 id="t-pasos" className="mb-2 text-base font-semibold text-marca-900">
          Paso a paso
        </h2>
        <ol className="space-y-3">
          {o.pasos.map((p, i) => (
            <li key={i} id={`paso-${i + 1}`} style={{ marginLeft: p.nivel * 28 }} className="scroll-mt-20">
              <Paso p={p} n={i + 1} porId={porId} />
            </li>
          ))}
        </ol>
      </section>

      <ProcedenciaOrq mapa={mapa} />
    </>
  )
}

function Paso({ p, n, porId }: { p: PasoOrq; n: number; porId: Map<string, TablaJde> }) {
  return (
    <article className="tarjeta p-4">
      <header className="flex flex-wrap items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-full bg-marca-100 text-xs font-semibold text-marca-700">{n}</span>
        {p.rama && <Insignia tono={p.rama === 'si' ? 'verde' : 'ambar'}>{p.rama === 'si' ? 'Si se cumple' : 'Si no se cumple'}</Insignia>}
        <h3 className="font-mono text-sm font-semibold text-marca-900">{p.nombre}</h3>
        <span title={TIPO_PASO[p.tipo].explica}>
          <Insignia>{TIPO_PASO[p.tipo].etiqueta}</Insignia>
        </span>
        {!p.leido && <Insignia tono="ambar">Sin leer</Insignia>}
      </header>

      {p.entradas.length > 0 && (
        <p className="mt-2 text-xs text-marca-600">
          <span className="text-marca-500">Recibe: </span>
          {p.entradas.map((e, i) => (
            <span key={i} className="mr-2 inline-block whitespace-nowrap">
              <code>{e.a}</code> ← {e.de ? <code>{e.de}</code> : <span>fijo «{e.defecto}»</span>}
            </span>
          ))}
        </p>
      )}

      {p.tipo === 'lectura' && (
        <div className="mt-3 text-sm">
          <p className="text-marca-700">
            Lee la {p.objetivoTipo} <code className="font-semibold">{p.objetivo}</code>
            {p.objetivoNombre ? ` («${p.objetivoNombre}»)` : ''}
            {p.agregado ? ' (agregando: sumas o cuentas)' : ''}.
          </p>
          <Tabla
            cabeza={['Columna de JD', 'Qué es', 'Sale como']}
            filas={p.columnas.map((c) => [
              <EnlaceColumna key="c" porId={porId} tabla={c.tabla} nombreTabla={c.tablaNombre} col={c.col ?? c.item} nombre={c.nombre} />,
              c.nombre ?? '—',
              <code key="v">{c.variable ?? '—'}</code>,
            ])}
          />
          {p.filtros.length > 0 && (
            <p className="mt-2 text-xs text-marca-600">
              <span className="text-marca-500">Filtra: </span>
              {p.filtros.map((f, i) => (
                <span key={i} className="mr-3 inline-block">
                  <code>{f.col ?? f.item}</code> {f.operador.toLowerCase().replace(/_/g, ' ')} {f.valor && <code>{f.valor}</code>}
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      {p.tipo === 'pantalla' && (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-marca-700">
            Usa la aplicación <code className="font-semibold">{p.app}</code>
            {p.appNombre ? ` (${p.appNombre})` : ''}
            {p.graba ? ', llena sus campos y graba' : ', busca y devuelve lo que muestra'}.
          </p>
          {p.formularios.map((f, i) => (
            <div key={i} className="rounded-xl border border-[var(--borde)] p-3">
              <p className="text-xs text-marca-500">
                Pantalla <code>{f.formulario}</code>
                {f.version ? (
                  <>
                    {' '}
                    · versión <code>{f.version}</code>
                  </>
                ) : null}{' '}
                · {f.titulo}
                {f.acciones.length ? ` · botones: ${f.acciones.join(' → ')}` : ''}
              </p>
              {f.campos.length > 0 && (
                <Tabla
                  cabeza={['Dato', 'Control', 'Dónde', 'Columna de JD']}
                  filas={f.campos.map((c) => [
                    <code key="v" className="font-semibold">
                      {c.variable}
                    </code>,
                    `${c.control}${c.titulo ? ` · ${c.titulo}` : ''}`,
                    c.filtro ? 'Filtro de búsqueda' : c.grilla ? 'Cada línea' : 'Cabecera',
                    c.columna ? (
                      <span key="c">
                        <EnlaceColumna porId={porId} tabla={c.columna.tabla} col={c.columna.col} nombre={c.columna.nombre} />
                        <span className="ml-1 text-marca-500">{c.columna.nombre}</span>
                        {!c.columna.seguro && (
                          <Insignia className="ml-1" tono="ambar">
                            probable
                          </Insignia>
                        )}
                      </span>
                    ) : (
                      <span key="c" className="text-marca-400">
                        Por confirmar
                      </span>
                    ),
                  ])}
                />
              )}
              {f.devuelve.length > 0 && (
                <p className="mt-2 text-xs text-marca-600">
                  <span className="text-marca-500">Devuelve: </span>
                  {f.devuelve.map((d) => `${d.variable}${d.columna ? ` (${d.columna})` : ''}`).join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {p.tipo === 'conector' && (
        <div className="mt-3 space-y-2 text-sm">
          <p className="text-marca-700">
            Conector <code>{p.conexion}</code>
            {p.sql.length ? ': ' : '.'}
            {p.sql.map((s, i) => (
              <span key={i} className="mr-2">
                <Insignia tono={s.operacion === 'SELECT' ? 'verde' : 'acento'}>{s.operacion}</Insignia>{' '}
                <EnlaceColumna porId={porId} tabla={s.tabla} nombreTabla={s.tablaNombre} />
              </span>
            ))}
          </p>
          {p.columnasQueCambia.length > 0 && (
            <p className="text-xs text-marca-600">
              Cambia las columnas{' '}
              {p.columnasQueCambia.map((c) => (
                <code key={c} className="mr-1">
                  {c}
                </code>
              ))}
              {p.sqlDirecto && '— directo en la base, sin pasar por las reglas de JD.'}
            </p>
          )}
          <Codigo titulo="Ver el script del conector" texto={p.script} />
        </div>
      )}

      {p.tipo === 'regla' && (
        <p className="mt-3 text-sm text-marca-700">
          Evalúa <code className="font-semibold">{p.condicion || '—'}</code>: los pasos de abajo con «Si se cumple» o «Si no se cumple» dependen de esto.
        </p>
      )}

      {p.tipo === 'script' && <Codigo titulo="Ver el script" texto={p.script} />}

      {p.salidas.length > 0 && (
        <p className="mt-2 text-xs text-marca-500">
          Deja para los pasos siguientes:{' '}
          {p.salidas.map((s) => (
            <code key={s} className="mr-1">
              {s}
            </code>
          ))}
        </p>
      )}
    </article>
  )
}

function Tabla({ cabeza, filas }: { cabeza: string[]; filas: ReactNode[][] }) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[560px] text-xs">
        <thead className="border-b border-[var(--borde)] text-left text-marca-500">
          <tr>
            {cabeza.map((c) => (
              <th key={c} className="py-1.5 pr-3 font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--borde)] text-marca-700">
          {filas.map((f, i) => (
            <tr key={i}>
              {f.map((c, j) => (
                <td key={j} className="py-1.5 pr-3 align-top">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Codigo({ titulo, texto }: { titulo: string; texto: string | null }) {
  if (!texto) return null
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs text-marca-600">{titulo}</summary>
      <pre className="mt-2 max-h-80 overflow-auto rounded-xl bg-marca-50 p-3 text-[11px] text-marca-800">{texto}</pre>
    </details>
  )
}

// ── El recorrido de cada dato ─────────────────────────────────────────────────────────────────────────────────

type Destino = { paso: number; pasoNombre: string; donde: ReactNode }
const igual = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.replace(/\W/g, '').toLowerCase() === b.replace(/\W/g, '').toLowerCase()

/**
 * Sigue cada campo que manda la app: en qué paso entra (por las transformaciones de la orquestación, o por nombre si
 * es una columna de grilla) y dónde termina (columna de una pantalla, filtro de una lectura o columna de un SQL).
 */
function recorrer(
  o: OrquestacionJde,
  mapa: MapaJde,
): {
  campo: string
  grupo: string | null
  tipo: string
  destinos: Destino[]
}[] {
  const planos = o.entradas.flatMap((e): { campo: string; grupo: string | null; tipo: string }[] =>
    e.campos
      ? e.campos.map((c) => ({
          campo: c.nombre,
          grupo: e.nombre,
          tipo: c.tipo,
        }))
      : [{ campo: e.nombre, grupo: null, tipo: e.tipo }],
  )
  const nombreCol = (tabla: string | null, col: string) => (tabla ? mapa.detalle[tabla]?.columnas.find((c) => c[0] === col)?.[2] : null)
  return planos.map((c) => {
    const destinos: Destino[] = []
    o.pasos.forEach((p, i) => {
      const vars = p.entradas.filter((e) => igual(e.de, c.campo)).map((e) => e.a)
      const base = { paso: i, pasoNombre: p.nombre }
      if (p.tipo === 'pantalla') {
        const campos = p.formularios.flatMap((f) => f.campos)
        const usados = campos.filter((x) => vars.some((v) => igual(x.variable, v)) || (!vars.length && igual(x.variable, c.campo)))
        for (const x of usados)
          destinos.push({
            ...base,
            donde: x.columna ? (
              <span>
                <code className="font-semibold">{x.columna.col}</code> de {x.columna.tabla.split('.').pop()} · {x.columna.nombre}
                {!x.columna.seguro && (
                  <Insignia className="ml-1" tono="ambar">
                    probable
                  </Insignia>
                )}
              </span>
            ) : (
              <span className="text-marca-500">
                Control {x.control} de la pantalla {p.app} ({x.variable}) · columna por confirmar
              </span>
            ),
          })
      } else if (p.tipo === 'lectura') {
        for (const v of vars)
          for (const f of p.filtros.filter((f) => f.valor === v || f.valor.includes(v)))
            destinos.push({
              ...base,
              donde: (
                <span>
                  Busca por <code>{f.col ?? f.item}</code> ({f.nombre ?? f.item})
                </span>
              ),
            })
      } else if (p.tipo === 'conector') {
        const upd = p.sql.find((s) => s.operacion !== 'SELECT')
        for (const v of vars) {
          const col = p.columnasQueCambia.find((x) => x.endsWith(v))
          destinos.push({
            ...base,
            donde: col ? (
              <span>
                Lo escribe con SQL en <code className="font-semibold">{col}</code> de {upd?.tablaNombre} · {nombreCol(upd?.tabla ?? null, col) ?? ''}
              </span>
            ) : (
              <span>
                Lo usa el SQL como <code>{v}</code>
              </span>
            ),
          })
        }
      } else if (vars.length)
        destinos.push({
          ...base,
          donde: (
            <span className="text-marca-600">
              Entra a {p.tipo === 'regla' ? 'la regla' : 'el script'} como <code>{vars.join(', ')}</code>
            </span>
          ),
        })
    })
    return { ...c, destinos }
  })
}
