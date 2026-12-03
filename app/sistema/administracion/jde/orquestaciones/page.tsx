import type { Metadata } from 'next'
import Link from 'next/link'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { GrafoJde, LeyendaGrafo, type AristaGrafo, type NodoGrafo } from '@/components/sistema/jde/grafo'
import { RUTA_JDE, SinMapa } from '@/components/sistema/jde/piezas'
import { EnlaceColumna, InsigniaDireccion, InsigniaUso, ProcedenciaOrq, SinOrquestaciones, hrefOrq } from '@/components/sistema/jde/orquestaciones'
import { requerirPermiso } from '@/lib/auth'
import { DIRECCIONES, leerMapa, nombreOrq, type DireccionOrq, type OrquestacionJde, type TablaJde } from '@/lib/jde-mapa'

export const metadata: Metadata = {
  title: 'Orquestaciones · Mapa de JD Edwards',
}

/**
 * Las orquestaciones del Orchestrator de JD: la puerta por la que la app de ventas (XSALE) baja sus listas y sube
 * pedidos, cobranzas y devoluciones. Para cada una: qué recibe, en qué tablas y columnas de JD lee o escribe y qué
 * devuelve. Es la base para rediseñar esa conexión en el front de vendedores.
 */
export default async function OrquestacionesJdePage() {
  const sesion = await requerirPermiso('sistema:jde-mapa')
  const cargado = leerMapa()
  const cabecera = (
    <CabeceraModulo
      sesion={sesion}
      codigo="ADM-JDE"
      migas={[{ etiqueta: 'Orquestaciones' }]}
      descripcion="Cómo entra y sale cada dato entre la app de ventas y JD: qué orquestación lo mueve, en qué tablas y con qué columnas."
    />
  )
  if (!cargado)
    return (
      <>
        {cabecera}
        <SinMapa />
      </>
    )
  const { mapa, porId } = cargado
  const lista = mapa.orquestaciones?.lista ?? []
  if (!lista.length)
    return (
      <>
        {cabecera}
        <SinOrquestaciones />
      </>
    )

  const de = (d: DireccionOrq) => lista.filter((o) => o.direccion === d)
  const entran = de('entra')
  const salen = de('sale')
  const consultas = de('consulta')
  const escritas = [...new Set(lista.flatMap((o) => o.toca.filter((t) => t.uso === 'escribe').map((t) => t.tabla)))]
  const leidas = [...new Set(lista.flatMap((o) => o.toca.filter((t) => t.uso === 'lee').map((t) => t.tabla)))]

  // El dibujo: lo que graba y consulta (lo que baja como lista va en la tabla de abajo, son 1 a 1)
  const { nodos, aristas } = grafoGeneral([...entran, ...consultas], porId)

  return (
    <>
      {cabecera}

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-como">
        <h2 id="t-como" className="text-base font-semibold text-marca-900">
          Cómo habla la app de ventas con JD
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-marca-700">
          La app de ventas no entra a la base de JD: llama por HTTP al <strong>Orchestrator</strong> (el servidor AIS de JD) y cada llamada es una{' '}
          <strong>orquestación</strong>, una receta de pasos armada en el Orchestrator Studio. Recibe un JSON, lo pasa por sus pasos (leer una tabla, llenar una
          pantalla de JD, aplicar una regla, correr un script) y devuelve otro JSON. Hay {lista.length} orquestaciones:
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(['entra', 'sale', 'consulta'] as DireccionOrq[]).map((d) => (
            <a key={d} href={`#t-${d}`} className="rounded-xl border border-[var(--borde)] p-3 hover:bg-marca-50/50">
              <p className="flex items-center justify-between gap-2">
                <InsigniaDireccion d={d} />
                <strong className="text-lg text-marca-900">{de(d).length}</strong>
              </p>
              <p className="mt-1.5 text-xs text-marca-600">{DIRECCIONES[d].explica}</p>
            </a>
          ))}
        </div>
        <p className="mt-3 text-xs text-marca-500">
          En total leen {leidas.length} tablas y vistas y escriben en {escritas.length}:{' '}
          {escritas.map((id, i) => (
            <span key={id}>
              {i > 0 && ', '}
              <EnlaceColumna porId={porId} tabla={id} />
            </span>
          ))}
          .
        </p>
      </section>

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-dibujo">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="t-dibujo" className="text-base font-semibold text-marca-900">
              Lo que graba y lo que consulta
            </h2>
            <p className="mt-0.5 text-xs text-marca-500">Un clic en una orquestación abre su recorrido; en una tabla, su ficha.</p>
          </div>
          <LeyendaGrafo
            tipos={[
              { tipo: 'llama', etiqueta: 'La app la llama' },
              { tipo: 'lee', etiqueta: 'Lee de la tabla' },
              { tipo: 'escribe', etiqueta: 'Escribe en la tabla' },
            ]}
          />
        </div>
        <GrafoJde nodos={nodos} aristas={aristas} rutaFicha={`${RUTA_JDE}/tablas`} alto={460} etiqueta="Orquestaciones que graban y consultan" />
      </section>

      <section className="mb-4" aria-labelledby="t-entra">
        <h2 id="t-entra" className="mb-2 flex items-center gap-2 text-base font-semibold text-marca-900">
          <InsigniaDireccion d="entra" /> Lo que la app de ventas graba en JD
        </h2>
        <div className="grid gap-3 lg:grid-cols-3">
          {entran.map((o) => (
            <TarjetaEntra key={o.nombre} o={o} porId={porId} />
          ))}
        </div>
      </section>

      <section className="tarjeta mb-4 overflow-hidden" aria-labelledby="t-sale">
        <div className="p-5 pb-3">
          <h2 id="t-sale" className="flex items-center gap-2 text-base font-semibold text-marca-900">
            <InsigniaDireccion d="sale" /> Las listas que baja la app de ventas
          </h2>
          <p className="mt-1 text-xs text-marca-500">
            Cada una lee una tabla propia de Iberia preparada para la app (F59…) y devuelve sus filas con estos nombres. A la izquierda, cómo la llama la app; a
            la derecha, de qué columna sale cada dato.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-y border-[var(--borde)] bg-marca-50/50 text-left text-xs text-marca-500">
              <tr>
                <th className="px-4 py-2 font-medium">Orquestación</th>
                <th className="px-3 py-2 font-medium">Lee de</th>
                <th className="px-3 py-2 font-medium">Devuelve (dato ← columna)</th>
                <th className="px-3 py-2 font-medium">Filtro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--borde)]">
              {salen.map((o) => {
                const lecturas = o.pasos.filter((p) => p.tipo === 'lectura')
                return (
                  <tr key={o.nombre} className="align-top">
                    <td className="px-4 py-2">
                      <Link href={hrefOrq(o)} className="font-semibold text-marca-900 underline-offset-2 hover:underline">
                        {nombreOrq(o.nombre)}
                      </Link>
                      <span className="block font-mono text-[11px] text-marca-400">{o.nombre}</span>
                    </td>
                    <td className="px-3 py-2">
                      {o.toca.map((u) => (
                        <span key={u.tabla} className="block">
                          <EnlaceColumna porId={porId} tabla={u.tabla} />
                          {porId.get(u.tabla)?.xsale && <span className="ml-1 text-[11px] text-marca-500">{porId.get(u.tabla)!.xsale}</span>}
                        </span>
                      ))}
                    </td>
                    <td className="px-3 py-2 text-xs text-marca-700">
                      {lecturas.flatMap((p) =>
                        p.columnas.map((c, i) => (
                          <span key={`${p.nombre}${i}`} className="mr-2 inline-block whitespace-nowrap" title={c.nombre ?? undefined}>
                            <strong className="font-medium">{c.variable ?? c.item}</strong> <span className="text-marca-400">←</span>{' '}
                            <code>{c.col ?? c.item}</code>
                          </span>
                        )),
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-marca-600">
                      {lecturas.flatMap((p) => p.filtros.map((f, i) => <Filtro key={`${p.nombre}${i}`} f={f} />))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta mb-4 overflow-hidden" aria-labelledby="t-consulta">
        <div className="p-5 pb-3">
          <h2 id="t-consulta" className="flex items-center gap-2 text-base font-semibold text-marca-900">
            <InsigniaDireccion d="consulta" /> Consultas e informes
          </h2>
        </div>
        <ul className="divide-y divide-[var(--borde)] border-t border-[var(--borde)]">
          {consultas.map((o) => (
            <li key={o.nombre} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-2.5 text-sm">
              <span>
                <Link href={hrefOrq(o)} className="font-semibold text-marca-900 underline-offset-2 hover:underline">
                  {nombreOrq(o.nombre)}
                </Link>
                <span className="ml-2 text-xs text-marca-500">{o.pasos.length} pasos</span>
              </span>
              <span className="flex flex-wrap gap-x-3 text-xs">
                {o.toca.map((u) => (
                  <span key={u.tabla + u.uso}>
                    <EnlaceColumna porId={porId} tabla={u.tabla} />
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <ProcedenciaOrq mapa={mapa} />
    </>
  )
}

function Filtro({ f }: { f: { col: string | null; item: string; operador: string; valor: string } }) {
  const op: Record<string, string> = {
    STR_NOT_BLANK: 'no vacío',
    EQUAL: '=',
    GREATER: '>',
    LESS: '<',
    BETWEEN: 'entre',
    NOT_EQUAL: '≠',
  }
  return (
    <span className="block whitespace-nowrap">
      <code>{f.col ?? f.item}</code> {op[f.operador] ?? f.operador} {f.valor && <span className="text-marca-800">{f.valor}</span>}
    </span>
  )
}

/** Una orquestación que graba: qué manda la app y en qué columnas de JD termina. */
function TarjetaEntra({ o, porId }: { o: OrquestacionJde; porId: Map<string, TablaJde> }) {
  const campos = o.pasos.flatMap((p) => (p.tipo === 'pantalla' ? p.formularios.flatMap((f) => f.campos.filter((c) => !c.filtro)) : []))
  const cruzados = campos.filter((c) => c.columna).length
  return (
    <article className="tarjeta flex flex-col p-4">
      <h3 className="text-sm font-semibold text-marca-900">
        <Link href={hrefOrq(o)} className="underline-offset-2 hover:underline">
          {nombreOrq(o.nombre)}
        </Link>
      </h3>
      <p className="font-mono text-[11px] text-marca-400">{o.nombre}</p>
      <dl className="mt-3 space-y-2 text-xs">
        <div>
          <dt className="text-marca-500">La app manda</dt>
          <dd className="text-marca-800">
            {o.entradas.map((e) => (e.campos ? `${e.nombre} [${e.campos.map((c) => c.nombre).join(', ')}]` : e.nombre)).join(' · ') || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-marca-500">Toca en JD</dt>
          <dd className="mt-0.5 space-y-1">
            {o.toca.map((u) => (
              <span key={u.tabla + u.uso} className="flex items-center gap-2">
                <InsigniaUso u={u} />
                <EnlaceColumna porId={porId} tabla={u.tabla} />
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-marca-500">Campos</dt>
          <dd className="text-marca-800">
            {campos.length} que llena en pantallas de JD; {cruzados} ya cruzados con su columna.
            {o.sqlDirecto && <span className="mt-1 block text-acento-800">Además actualiza una tabla con SQL directo, por fuera de las reglas de JD.</span>}
          </dd>
        </div>
      </dl>
      <Link href={hrefOrq(o)} className="mt-auto pt-3 text-xs font-medium text-acento-700 underline-offset-2 hover:underline">
        Ver el recorrido campo por campo →
      </Link>
    </article>
  )
}

/** App de ventas → orquestación → tablas, para las que graban y consultan. */
function grafoGeneral(lista: OrquestacionJde[], porId: Map<string, TablaJde>): { nodos: NodoGrafo[]; aristas: AristaGrafo[] } {
  const nodos: NodoGrafo[] = [
    {
      id: 'app',
      nombre: 'App de ventas',
      detalle: 'XSALE: los vendedores',
      filas: '',
      tono: 'app',
      href: null,
    },
  ]
  const aristas: AristaGrafo[] = []
  for (const o of lista) {
    const id = `o:${o.nombre}`
    nodos.push({
      id,
      nombre: nombreOrq(o.nombre),
      detalle: DIRECCIONES[o.direccion].etiqueta,
      filas: `${o.pasos.length} pasos`,
      tono: 'paso',
      centro: o.direccion === 'entra',
      href: hrefOrq(o),
    })
    aristas.push({
      id: `a${id}`,
      de: 'app',
      a: id,
      tipo: 'llama',
      titulo: 'La app la llama',
    })
    for (const u of o.toca) {
      const t = porId.get(u.tabla)
      if (!nodos.some((n) => n.id === u.tabla))
        nodos.push({
          id: u.tabla,
          nombre: t?.nombre ?? u.tabla,
          detalle: t?.descripcion ?? '',
          filas: '',
          tono: t?.clase === 'propia' ? 'propia' : 'marca',
        })
      aristas.push(
        u.uso === 'lee'
          ? {
              id: `l${id}${u.tabla}`,
              de: u.tabla,
              a: id,
              tipo: 'lee',
              titulo: 'Lee',
            }
          : {
              id: `e${id}${u.tabla}`,
              de: id,
              a: u.tabla,
              tipo: 'escribe',
              titulo: 'Escribe',
            },
      )
    }
  }
  return { nodos, aristas }
}
