import type { Metadata } from 'next'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { EnlaceTabla, Procedencia, RUTA_JDE, SinMapa } from '@/components/sistema/jde/piezas'
import { BuscadorTablas } from '@/components/sistema/jde/buscador'
import { GrafoJde, LeyendaGrafo, type AristaGrafo, type NodoGrafo } from '@/components/sistema/jde/grafo'
import { requerirPermiso } from '@/lib/auth'
import { CLASES, TIPOS_RELACION, filas, leerMapa, type TablaJde, type TipoRelacion } from '@/lib/jde-mapa'

export const metadata: Metadata = { title: 'Dependencias · Mapa de JD Edwards' }

/** Maestros que casi todo usa (compañía, moneda, condiciones de pago, unidad de negocio, direcciones…). Ocultos por defecto: tapan el dibujo. */
const COMUNES = new Set(['F0010', 'F0013', 'F0014', 'F0006', 'F0101', 'F00021', 'F1201', 'F0901', 'F0005', 'F40039', 'F0150', 'F01136', 'F03012'])
const SEGURAS: TipoRelacion[] = ['vista', 'diccionario', 'conocida', 'detalle']
const MAX_NODOS = 70

/** Cómo se conectan las tablas de un módulo entre sí y con el resto, y cuáles son las tablas de las que más se depende. */
export default async function DependenciasJdePage({ searchParams }: PageProps<'/sistema/administracion/jde/dependencias'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:jde-mapa'), searchParams])
  const cargado = await leerMapa()
  const cabecera = (
    <CabeceraModulo
      sesion={sesion}
      codigo="ADM-JDE"
      migas={[{ etiqueta: 'Dependencias' }]}
      descripcion="JD Edwards no declara llaves foráneas: cada dependencia dice de dónde salió y con qué confianza."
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
  const v = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const sistema = v('sistema') || '42'
  // Las casillas del formulario llegan como t=…&t=…; los enlaces usan «tipos» separado por comas.
  const marcadas = Array.isArray(sp.t) ? sp.t : typeof sp.t === 'string' ? [sp.t] : null
  const pedidas = marcadas ?? (v('tipos') ? v('tipos').split(',') : SEGURAS)
  const tipos = pedidas.filter((x): x is TipoRelacion => x in TIPOS_RELACION)
  const comunes = v('comunes') === '1'

  // Las tablas del módulo con datos que no son copias ni respaldos, las de más filas primero
  const propias = mapa.tablas
    .filter((t) => (t.sistema ?? 'otros') === sistema && ((t.filas ?? 0) > 0 || t.tipo === 'V') && ['estandar', 'propia', 'vista', 'interfaz', 'extension'].includes(t.clase))
    .sort((a, b) => (b.filas ?? 0) - (a.filas ?? 0))
    .slice(0, MAX_NODOS)
  const ids = new Set(propias.map((t) => t.id))
  const rels = mapa.relaciones.filter((r) => ids.has(r.de) && tipos.includes(r.tipo) && (comunes || !COMUNES.has(porId.get(r.a)?.nombre ?? '')))
  const afuera = [...new Set(rels.map((r) => r.a).filter((a) => !ids.has(a)))]
    .map((a) => porId.get(a)!)
    .filter(Boolean)
    .sort((a, b) => (b.entran ?? 0) - (a.entran ?? 0))
    .slice(0, Math.max(0, MAX_NODOS + 20 - propias.length))
  const enDibujo = new Set([...ids, ...afuera.map((t) => t.id)])
  const unicas = new Map<string, AristaGrafo>()
  for (const r of rels) {
    if (!enDibujo.has(r.a)) continue
    const k = `${r.de}>${r.a}`
    const previa = unicas.get(k)
    if (!previa || TIPOS_RELACION[r.tipo].orden < TIPOS_RELACION[previa.tipo as TipoRelacion].orden)
      unicas.set(k, { id: k, de: r.de, a: r.a, tipo: r.tipo, titulo: r.cols.map(([x, y]) => `${x} → ${y}`).join(', ') || TIPOS_RELACION[r.tipo].etiqueta })
  }
  // Solo se dibujan las tablas del módulo que tienen alguna flecha (las sueltas van en la lista de abajo)
  const conFlecha = new Set([...unicas.values()].flatMap((a) => [a.de, a.a]))
  const nodos: NodoGrafo[] = [...propias, ...afuera].filter((t) => conFlecha.has(t.id)).map((t) => nodo(t, !ids.has(t.id)))
  const sueltas = propias.filter((t) => !conFlecha.has(t.id))
  const modulo = mapa.modulos.find((m) => m.codigo === sistema)

  const hubs = [...mapa.tablas].filter((t) => t.clase === 'estandar' || t.clase === 'propia').sort((a, b) => b.entran - a.entran).slice(0, 20)
  const porTipo = Object.entries(TIPOS_RELACION)
    .sort((a, b) => a[1].orden - b[1].orden)
    .map(([k, x]) => ({ k: k as TipoRelacion, ...x, n: mapa.relaciones.filter((r) => r.tipo === k).length }))
  const href = (c: Record<string, string>) => {
    const p = new URLSearchParams({ sistema, tipos: tipos.join(','), ...(comunes && { comunes: '1' }), ...c })
    if (p.get('comunes') === '0') p.delete('comunes')
    return `${RUTA_JDE}/dependencias?${p}`
  }

  return (
    <>
      {cabecera}
      <section className="tarjeta relative z-20 mb-4 p-4" aria-labelledby="t-buscar">
        <h2 id="t-buscar" className="mb-2 text-sm font-semibold text-marca-900">
          Ir a una tabla
        </h2>
        <BuscadorTablas />
        <p className="mt-2 text-xs text-marca-500">
          Por nombre (F4211), por la etiqueta de XSALE (ListProduct, «list producto»), por lo que guarda (precio, cliente) o por un campo
          (SDAN8). Al elegirla se abre su ficha con sus dependencias.
        </p>
      </section>
      <form method="get" className="tarjeta mb-4 flex flex-wrap items-end gap-4 p-4">
        <label className="flex min-w-0 flex-[2] basis-56 flex-col gap-1 text-xs text-marca-600">
          Módulo
          <select name="sistema" defaultValue={sistema} className="campo h-9">
            {[...mapa.modulos]
              .filter((m) => m.con_datos > 0)
              .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }))
              .map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {m.codigo === 'otros' ? '—' : m.codigo} · {m.nombre} ({m.con_datos} con datos)
                </option>
              ))}
          </select>
        </label>
        <fieldset className="flex flex-[3] basis-72 flex-wrap gap-x-4 gap-y-1 text-xs text-marca-700">
          <legend className="mb-1 text-marca-600">Qué dependencias</legend>
          {porTipo.map((x) => (
            <label key={x.k} className="flex items-center gap-1.5" title={x.explica}>
              <input type="checkbox" name="t" value={x.k} defaultChecked={tipos.includes(x.k)} />
              {x.etiqueta}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-1.5 text-xs text-marca-700" title={[...COMUNES].join(', ')}>
          <input type="checkbox" name="comunes" value="1" defaultChecked={comunes} />
          Incluir los maestros comunes
        </label>
        <button className="btn-primario h-9">Ver</button>
      </form>

      {modulo && (
        <p className="mb-3 max-w-3xl text-sm text-marca-600">
          <strong>{modulo.nombre}.</strong> {modulo.para}{' '}
          {!comunes && <span className="text-marca-500">Sin los maestros que usa casi todo (compañía, moneda, direcciones…): se activan arriba.</span>}
        </p>
      )}
      <GrafoJde nodos={nodos} aristas={[...unicas.values()]} rutaFicha={`${RUTA_JDE}/tablas`} alto={Math.min(900, Math.max(420, nodos.length * 22))} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <LeyendaGrafo tipos={tipos.map((k) => ({ tipo: k, etiqueta: TIPOS_RELACION[k].etiqueta }))} />
        <span className="text-xs text-marca-500">
          Cajas blancas: estándar de JD · rosadas: propias de Iberia · verdes: vistas · ámbar: variantes. Las de otros módulos se ven igual; su módulo está en la
          ficha.
        </span>
      </div>
      {sueltas.length > 0 && (
        <p className="mt-3 text-xs text-marca-500">
          Sin dependencias con estos filtros: {sueltas.slice(0, 30).map((t) => t.nombre).join(', ')}
          {sueltas.length > 30 ? '…' : ''}.
        </p>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="tarjeta p-5" aria-labelledby="t-hubs">
          <h2 id="t-hubs" className="text-base font-semibold text-marca-900">
            De qué tablas depende más la base
          </h2>
          <p className="mt-1 text-xs text-marca-500">Los maestros: si el espejo no los tiene, nada de lo demás se puede leer completo.</p>
          <ol className="mt-3 divide-y divide-[var(--borde)]">
            {hubs.map((t, i) => (
              <li key={t.id} className="flex items-center gap-3 py-2">
                <span className="w-5 text-right text-xs tabular-nums text-marca-400">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <EnlaceTabla t={t} conDescripcion />
                </div>
                <span className="shrink-0 text-xs tabular-nums text-marca-600">{filas(t.entran)} dependen</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="tarjeta p-5" aria-labelledby="t-fuentes">
          <h2 id="t-fuentes" className="text-base font-semibold text-marca-900">
            De dónde sale cada dependencia
          </h2>
          <table className="mt-3 w-full text-sm">
            <tbody className="divide-y divide-[var(--borde)]">
              {porTipo.map((x) => (
                <tr key={x.k}>
                  <td className="py-2 pr-3 align-top font-medium text-marca-800">{x.etiqueta}</td>
                  <td className="py-2 pr-3 align-top text-xs text-marca-600">{x.explica}</td>
                  <td className="py-2 text-right align-top tabular-nums text-marca-700">
                    <a className="hover:underline" href={href({ tipos: x.k })}>
                      {filas(x.n)}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-marca-500">
            «Por clave» es la única que se infiere sin que JD lo diga: dos tablas comparten los campos de una clave. Las que tienen varios candidatos salen «por
            confirmar». {CLASES.respaldo.explica}
          </p>
        </section>
      </div>

      <Procedencia mapa={mapa} />
    </>
  )
}

function nodo(t: TablaJde, deOtro: boolean): NodoGrafo {
  const tono: NodoGrafo['tono'] = t.clase === 'vista' ? 'vista' : t.clase === 'propia' ? 'propia' : t.clase === 'estandar' ? 'marca' : t.clase === 'tecnica' ? 'tecnica' : 'variante'
  return {
    id: t.id,
    nombre: t.nombre,
    detalle: `${deOtro ? `[${t.sistema ?? '—'}] ` : ''}${t.descripcion ?? t.pista?.slice(0, 3).join(' · ') ?? CLASES[t.clase].etiqueta}`,
    filas: t.tipo === 'V' ? 'vista' : filas(t.filas),
    tono,
  }
}

