import type { Metadata } from 'next'
import Link from 'next/link'
import { Insignia } from '@/components/ui'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { EnlaceTabla, InsigniaClase, Procedencia, RUTA_JDE, SinMapa } from '@/components/sistema/jde/piezas'
import { GrafoJde, LeyendaGrafo, type AristaGrafo, type NodoGrafo } from '@/components/sistema/jde/grafo'
import { InsigniaDireccion, InsigniaUso, hrefOrq } from '@/components/sistema/jde/orquestaciones'
import { requerirPermiso } from '@/lib/auth'
import { CLASES, TIPOS_RELACION, filas, leerMapa, nombreOrq, resolverTabla, tamano, tipoEspejo, type RelacionJde, type TablaJde } from '@/lib/jde-mapa'

export async function generateMetadata({ params }: PageProps<'/sistema/administracion/jde/tablas/[tabla]'>): Promise<Metadata> {
  const { tabla } = await params
  return { title: `${decodeURIComponent(tabla).split('.').pop()} · Mapa de JD Edwards` }
}

/** Cuántas tablas vecinas entran al dibujo, por lado: con más, se lee como una mancha. */
const VECINOS = 18

/** La ficha de una tabla de JD: qué guarda, su esquema campo por campo, sus índices y de qué depende. */
export default async function TablaJdePage({ params }: PageProps<'/sistema/administracion/jde/tablas/[tabla]'>) {
  const [sesion, { tabla }] = await Promise.all([requerirPermiso('sistema:jde-mapa'), params])
  const cargado = leerMapa()
  if (!cargado)
    return (
      <>
        <CabeceraModulo sesion={sesion} codigo="ADM-JDE" migas={[{ etiqueta: 'Tablas', href: `${RUTA_JDE}/tablas` }]} />
        <SinMapa />
      </>
    )
  const { mapa, porId } = cargado
  const t = resolverTabla(porId, tabla)
  if (!t)
    return (
      <>
        <CabeceraModulo sesion={sesion} codigo="ADM-JDE" migas={[{ etiqueta: 'Tablas', href: `${RUTA_JDE}/tablas` }]} />
        <div className="tarjeta p-6 text-sm text-marca-600">
          No hay ninguna tabla «{decodeURIComponent(tabla)}» en el mapa. <Link href={`${RUTA_JDE}/tablas`}>Volver a la lista</Link>.
        </div>
      </>
    )

  const detalle = mapa.detalle[t.id]
  const modulo = mapa.modulos.find((m) => m.codigo === (t.sistema ?? 'otros'))
  const salen = mapa.relaciones.filter((r) => r.de === t.id)
  const entran = mapa.relaciones.filter((r) => r.a === t.id)
  const pk = new Set(t.pk.map((p) => p.c))
  const nombreCol = new Map((detalle?.columnas ?? []).map((c) => [c[0], c[2]]))
  const base = t.base ? resolverTabla(porId, `${t.esquema}.${t.base}`) : null
  const orquestaciones = (mapa.orquestaciones?.lista ?? []).flatMap((o) => o.toca.filter((u) => u.tabla === t.id).map((u) => ({ o, u })))

  // El dibujo: la tabla al centro, lo que usa a la derecha y lo que la usa a la izquierda (las más seguras primero)
  const orden = (r: RelacionJde) => TIPOS_RELACION[r.tipo].orden + (r.confianza === 'alta' ? 0 : 10)
  const destinos = agrupar(salen, 'a').sort((a, b) => orden(a[1][0]) - orden(b[1][0])).slice(0, VECINOS)
  const origenes = agrupar(entran, 'de').sort((a, b) => orden(a[1][0]) - orden(b[1][0]) || (porId.get(b[0])?.filas ?? 0) - (porId.get(a[0])?.filas ?? 0)).slice(0, VECINOS)
  const nodos: NodoGrafo[] = [t, ...destinos.map(([id]) => porId.get(id)!), ...origenes.map(([id]) => porId.get(id)!)]
    .filter((x, i, l) => x && l.findIndex((y) => y.id === x.id) === i)
    .map((x) => nodoDe(x, x.id === t.id))
  const aristas: AristaGrafo[] = [
    ...destinos.map(([id, rs]) => ({ id: `s-${id}`, de: t.id, a: id, tipo: rs[0].tipo, titulo: titulo(rs) })),
    ...origenes.map(([id, rs]) => ({ id: `e-${id}`, de: id, a: t.id, tipo: rs[0].tipo, titulo: titulo(rs) })),
  ]
  const tiposVistos = [...new Set(aristas.map((a) => a.tipo))].map((k) => ({ tipo: k, etiqueta: TIPOS_RELACION[k as keyof typeof TIPOS_RELACION].etiqueta }))

  return (
    <>
      <CabeceraModulo sesion={sesion} codigo="ADM-JDE" titulo={`${t.nombre}`} migas={[{ etiqueta: 'Tablas', href: `${RUTA_JDE}/tablas` }, { etiqueta: t.nombre }]} />

      <div className="tarjeta mb-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-mono text-xl font-bold text-marca-900">{t.nombre}</h1>
          <span className="text-xs text-marca-400">{t.esquema}</span>
          <InsigniaClase clase={t.clase} />
          {t.clave && <Insignia tono="acento">Central para el espejo</Insignia>}
          {t.sensible && <Insignia tono="ambar">Perímetro sensible 🔒</Insignia>}
          {t.xsale && <Insignia tono="verde">XSALE · {t.xsale}</Insignia>}
        </div>
        <p className="mt-2 max-w-3xl text-base text-marca-800">
          {t.descripcion ?? (
            <>
              Sin descripción en JD.
              {t.pista?.length ? <> Sus campos principales: {t.pista.join(' · ')}.</> : null}
            </>
          )}
          {t.origen === 'inferida' && <span className="ml-1 text-xs text-marca-400">(deducida del nombre)</span>}
          {t.origen === 'jd' && <span className="ml-1 text-xs text-marca-400">(nombre que le dieron en JD)</span>}
          {t.origen === 'uso' && <span className="ml-1 text-xs text-marca-400">(armada con su nombre en JD y sus campos)</span>}
        </p>
        {t.oficial && t.origen !== 'jd' && t.origen !== 'uso' && t.oficial !== t.descripcion && (
          <p className="mt-0.5 text-xs text-marca-500">
            En JD se llama «{t.oficial}».
          </p>
        )}
        {orquestaciones.length > 0 && (
          <p className="mt-2 max-w-3xl text-sm text-marca-700">
            <strong>La usa la app de ventas:</strong>{' '}
            {orquestaciones.map(({ o, u }, i) => (
              <span key={o.nombre + u.uso}>
                {i > 0 && '; '}
                {u.uso === 'escribe' ? 'la graba' : 'la lee'}{' '}
                <Link href={hrefOrq(o)} className="font-medium text-marca-900 underline-offset-2 hover:underline">
                  {nombreOrq(o.nombre)}
                </Link>
              </span>
            ))}
            {t.xsale && t.origen !== 'uso' ? <> (en la app es la lista «{t.xsale}»)</> : null}.
          </p>
        )}
        {t.descripcion && t.origen !== 'uso' && t.pista?.length ? <p className="mt-1 text-xs text-marca-500">Sus campos principales: {t.pista.join(' · ')}.</p> : null}
        {base && (
          <p className="mt-1 text-sm text-marca-600">
            Es {CLASES[t.clase].etiqueta.toLowerCase()} de <EnlaceTabla t={base} />.
          </p>
        )}
        {modulo && (
          <p className="mt-2 text-xs text-marca-500">
            Módulo{' '}
            <Link href={`${RUTA_JDE}/tablas?sistema=${encodeURIComponent(modulo.codigo)}`} className="font-medium text-marca-700 hover:underline">
              {modulo.codigo === 'otros' ? '' : `${modulo.codigo} · `}
              {modulo.nombre}
            </Link>
            {modulo.para ? ` — ${modulo.para}` : ''}
          </p>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <Dato t="Filas" v={t.tipo === 'V' ? 'Vista' : filas(t.filas)} />
          <Dato t="Tamaño" v={tamano(t.bytes)} />
          <Dato t="Columnas" v={String(t.columnas)} />
          <Dato t="Último cambio" v={t.cambio?.slice(0, 16).replace('T', ' ') ?? '—'} />
          <Dato
            t="Diario (registro de cambios)"
            v={t.diario ? (t.diario.activo ? `Sí · ${t.diario.nombre ?? ''}` : 'No') : '—'}
            nota={t.diario?.activo ? 'El espejo puede leer solo lo que cambia.' : 'El espejo tendría que comparar por fecha o releer.'}
          />
          <Dato t="Disparadores" v={t.disparadores.length ? t.disparadores.map((d) => `${d.nombre} (${d.momento})`).join(', ') : 'Ninguno'} />
        </dl>
        <div className="mt-4 text-sm">
          <span className="text-xs text-marca-500">Clave primaria: </span>
          {t.pk.length ? (
            t.pk.map((p, i) => (
              <span key={p.c}>
                {i > 0 && ' + '}
                <code className="text-marca-900">{p.c}</code> <span className="text-xs text-marca-500">({nombreCol.get(p.c) ?? p.i})</span>
              </span>
            ))
          ) : (
            <span className="text-marca-500">no tiene</span>
          )}
        </div>
      </div>

      {orquestaciones.length > 0 && (
        <section className="tarjeta mb-4 p-5" aria-labelledby="t-orq">
          <h2 id="t-orq" className="text-base font-semibold text-marca-900">
            Orquestaciones que la usan
          </h2>
          <p className="mt-0.5 text-xs text-marca-500">Por aquí entra o sale de JD hacia la app de ventas.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {orquestaciones.map(({ o, u }) => (
              <li key={o.nombre + u.uso} className="flex flex-wrap items-center gap-2">
                <InsigniaUso u={u} />
                <Link href={hrefOrq(o)} className="font-medium text-marca-900 underline-offset-2 hover:underline">
                  {nombreOrq(o.nombre)}
                </Link>
                <InsigniaDireccion d={o.direccion} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-dep">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="t-dep" className="text-base font-semibold text-marca-900">
            Dependencias
          </h2>
          <span className="text-xs text-marca-500">
            Depende de {agrupar(salen, 'a').length} tablas · {agrupar(entran, 'de').length} dependen de ella
            {(agrupar(salen, 'a').length > VECINOS || agrupar(entran, 'de').length > VECINOS) && ` · el dibujo muestra hasta ${VECINOS} por lado`}
          </span>
        </div>
        <p className="mb-3 text-xs text-marca-500">A la derecha, lo que esta tabla usa; a la izquierda, lo que la usa a ella. Un clic en una caja abre su ficha.</p>
        <GrafoJde nodos={nodos} aristas={aristas} rutaFicha={`${RUTA_JDE}/tablas`} alto={Math.min(720, Math.max(360, Math.max(destinos.length, origenes.length) * 72))} />
        <div className="mt-3">
          <LeyendaGrafo tipos={tiposVistos} />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <ListaRelaciones titulo="De qué depende" grupos={agrupar(salen, 'a')} porId={porId} nombreCol={nombreCol} lado="a" />
          <ListaRelaciones titulo="Quién depende de ella" grupos={agrupar(entran, 'de')} porId={porId} nombreCol={nombreCol} lado="de" />
        </div>
      </section>

      {detalle && (
        <section className="tarjeta mb-4 overflow-hidden" aria-labelledby="t-esq">
          <div className="p-5 pb-3">
            <h2 id="t-esq" className="text-base font-semibold text-marca-900">
              Esquema
            </h2>
            <p className="mt-1 text-xs text-marca-500">
              Cada columna con su campo del diccionario de JD (el nombre sin el prefijo de la tabla), su nombre en español y cómo se valida. 🔑 = parte de la
              clave primaria.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-y border-[var(--borde)] bg-marca-50/50 text-left text-xs text-marca-500">
                <tr>
                  <th className="px-4 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Columna</th>
                  <th className="px-3 py-2 font-medium">Qué es</th>
                  <th className="px-3 py-2 font-medium">Tipo</th>
                  <th className="px-3 py-2 font-medium">Formato</th>
                  <th className="px-3 py-2 font-medium">Se valida contra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--borde)]">
                {detalle.columnas.map((c, i) => {
                  const destino = c[5].startsWith('tabla:') ? resolverTabla(porId, c[5].slice(6).replace(/[A-Z]+$/, '')) ?? resolverTabla(porId, c[5].slice(6)) : null
                  return (
                    <tr key={c[0]} className={pk.has(c[0]) ? 'bg-acento-50/40' : undefined}>
                      <td className="px-4 py-1.5 text-xs tabular-nums text-marca-400">{i + 1}</td>
                      <td className="px-3 py-1.5 font-mono text-[12.5px] text-marca-900">
                        {pk.has(c[0]) && <span title="Clave primaria">🔑 </span>}
                        {c[0]}
                        {c[1] !== c[0] && <span className="ml-1 text-[11px] text-marca-400">{c[1]}</span>}
                      </td>
                      <td className="px-3 py-1.5 text-marca-700">{c[2]}</td>
                      <td className="px-3 py-1.5 font-mono text-xs text-marca-600">{c[3]}</td>
                      <td className="px-3 py-1.5 text-xs text-marca-600">
                        {c[4] === 'fecha' ? 'Fecha juliana (CYYDDD)' : c[4].startsWith('dec') ? `${c[4].slice(3)} decimales implícitos` : ''}
                      </td>
                      <td className="px-3 py-1.5 text-xs text-marca-600">
                        {c[5].startsWith('udc:') ? (
                          <span title="Código definido por el usuario (F0005)">
                            UDC <code>{c[5].slice(4)}</code> {mapa.udc[c[5].slice(4)] ? `· ${mapa.udc[c[5].slice(4)]}` : ''}
                          </span>
                        ) : destino ? (
                          <EnlaceTabla t={destino} />
                        ) : c[5].startsWith('tabla:') ? (
                          <code>{c[5].slice(6)}</code>
                        ) : (
                          ''
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {detalle && detalle.indices.length > 0 && (
        <section className="tarjeta mb-4 p-5" aria-labelledby="t-ind">
          <h2 id="t-ind" className="text-base font-semibold text-marca-900">
            Índices ({detalle.indices.length})
          </h2>
          <p className="mt-1 text-xs text-marca-500">Los caminos por los que JD busca rápido: el espejo debería filtrar por estas columnas para no recorrer la tabla.</p>
          <ul className="mt-3 grid gap-2 text-sm md:grid-cols-2">
            {detalle.indices.map((x) => (
              <li key={x.n} className="rounded-lg border border-[var(--borde)] px-3 py-2">
                <code className="text-xs font-semibold text-marca-900">{x.n}</code> {x.u && <Insignia tono="marca">Único</Insignia>}
                <p className="mt-0.5 text-xs text-marca-600">{x.c.map((c) => `${c}${nombreCol.get(c) ? ` (${nombreCol.get(c)})` : ''}`).join(' · ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detalle?.vista && (
        <section className="tarjeta mb-4 p-5" aria-labelledby="t-vista">
          <h2 id="t-vista" className="text-base font-semibold text-marca-900">
            Definición de la vista
          </h2>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-marca-50 p-3 text-xs text-marca-800">{detalle.vista}</pre>
        </section>
      )}

      {detalle && t.tipo !== 'V' && (
        <section className="tarjeta mb-4 p-5" aria-labelledby="t-ddl">
          <h2 id="t-ddl" className="text-base font-semibold text-marca-900">
            Cómo quedaría en el espejo (Postgres)
          </h2>
          <p className="mt-1 text-xs text-marca-500">
            Propuesta, no definitiva: nombres de JD en minúsculas, fechas julianas convertidas a fecha y montos con sus decimales. Se ajusta al diseñar el espejo.
          </p>
          <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-marca-50 p-3 text-xs text-marca-800">{ddl(t, detalle.columnas)}</pre>
        </section>
      )}

      <Procedencia mapa={mapa} />
    </>
  )
}

function Dato({ t, v, nota }: { t: string; v: string; nota?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-marca-500">{t}</dt>
      <dd className="truncate font-medium text-marca-900" title={nota ? `${v} — ${nota}` : v}>
        {v}
      </dd>
    </div>
  )
}

function agrupar(rels: RelacionJde[], lado: 'a' | 'de'): [string, RelacionJde[]][] {
  const m = new Map<string, RelacionJde[]>()
  for (const r of rels) m.set(r[lado], [...(m.get(r[lado]) ?? []), r])
  for (const l of m.values()) l.sort((x, y) => TIPOS_RELACION[x.tipo].orden - TIPOS_RELACION[y.tipo].orden)
  return [...m.entries()]
}

function titulo(rs: RelacionJde[]): string {
  return rs.map((r) => (r.cols.length ? r.cols.map(([x, y]) => `${x} → ${y}`).join(', ') : TIPOS_RELACION[r.tipo].etiqueta)).join(' · ')
}

function nodoDe(x: TablaJde, centro: boolean): NodoGrafo {
  const tono: NodoGrafo['tono'] =
    x.clase === 'vista' ? 'vista' : x.clase === 'propia' ? 'propia' : x.clase === 'tecnica' ? 'tecnica' : ['estandar'].includes(x.clase) ? 'marca' : 'variante'
  return { id: x.id, nombre: x.nombre, detalle: x.descripcion ?? x.pista?.join(' · ') ?? CLASES[x.clase].etiqueta, filas: x.tipo === 'V' ? 'vista' : filas(x.filas), centro, tono }
}

function ListaRelaciones({
  titulo,
  grupos,
  porId,
  nombreCol,
  lado,
}: {
  titulo: string
  grupos: [string, RelacionJde[]][]
  porId: Map<string, TablaJde>
  nombreCol: Map<string, string>
  lado: 'a' | 'de'
}) {
  const ordenados = [...grupos].sort((a, b) => TIPOS_RELACION[a[1][0].tipo].orden - TIPOS_RELACION[b[1][0].tipo].orden || (porId.get(b[0])?.filas ?? 0) - (porId.get(a[0])?.filas ?? 0))
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-marca-800">
        {titulo} <span className="font-normal text-marca-400">({grupos.length})</span>
      </h3>
      {!grupos.length && <p className="text-xs text-marca-500">Ninguna.</p>}
      <ul className="max-h-[520px] divide-y divide-[var(--borde)] overflow-y-auto rounded-xl border border-[var(--borde)]">
        {ordenados.map(([id, rs]) => {
          const otra = porId.get(id)
          if (!otra) return null
          return (
            <li key={id} className="px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <EnlaceTabla t={otra} />
                <span className="truncate text-xs text-marca-500">{otra.descripcion ?? otra.pista?.slice(0, 3).join(' · ')}</span>
              </div>
              <ul className="mt-1 space-y-0.5">
                {rs.map((r, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-1.5 text-xs text-marca-600">
                    <span title={TIPOS_RELACION[r.tipo].explica}>
                      <Insignia tono={r.tipo === 'clave' ? 'neutro' : r.tipo === 'copia' ? 'ambar' : r.tipo === 'vista' ? 'verde' : 'marca'}>
                        {TIPOS_RELACION[r.tipo].etiqueta}
                        {r.confianza !== 'alta' && ' · por confirmar'}
                      </Insignia>
                    </span>
                    {r.cols.length > 0 && (
                      <span className="font-mono text-[11.5px]">
                        {r.cols.map(([x, y]) => (lado === 'a' ? `${x}${nombreCol.get(x) ? ` (${nombreCol.get(x)})` : ''} → ${y}` : `${x} → ${y}`)).join(' + ')}
                      </span>
                    )}
                    {r.d && r.tipo !== 'diccionario' && <span className="text-marca-500">— {r.d}</span>}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** El CREATE TABLE de la propuesta para el espejo. */
function ddl(t: TablaJde, columnas: NonNullable<ReturnType<typeof leerMapa>>['mapa']['detalle'][string]['columnas']): string {
  const pk = t.pk.length ? `  primary key (${t.pk.map((p) => p.c.toLowerCase()).join(', ')})` : ''
  const lineas = columnas.map((c, i) => {
    const { tipo, nota } = tipoEspejo(c)
    const coma = i < columnas.length - 1 || pk ? ',' : ''
    const comentario = nota ? ` -- ${c[2]}: ${nota}` : c[2] ? ` -- ${c[2]}` : ''
    return `  ${c[0].toLowerCase().padEnd(12)} ${(tipo + coma).padEnd(18)}${comentario}`
  })
  return `-- ${t.nombre}: ${t.descripcion ?? 'sin descripción de JD'}\ncreate table jde.${t.nombre.toLowerCase()} (\n${lineas.join('\n')}${pk ? `\n${pk}` : ''}\n);`
}
