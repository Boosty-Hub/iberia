import type { Metadata } from 'next'
import { Insignia } from '@/components/ui'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { EnlaceTabla, Procedencia, SinMapa } from '@/components/sistema/jde/piezas'
import { requerirPermiso } from '@/lib/auth'
import { filas, leerMapa, tamano, type MapaJde, type TablaJde } from '@/lib/jde-mapa'

export const metadata: Metadata = { title: 'Para el espejo · Mapa de JD Edwards' }

type Estrategia = 'diario' | 'incremental' | 'completa'

const ESTRATEGIAS: Record<Estrategia, { etiqueta: string; explica: string; tono: 'verde' | 'marca' | 'ambar' }> = {
  diario: {
    etiqueta: 'Por diario',
    explica: 'El AS400 registra cada cambio de la tabla en su diario: el conector lee solo lo nuevo (inserciones, cambios y borrados), sin tocar la tabla.',
    tono: 'verde',
  },
  incremental: {
    etiqueta: 'Por fecha de cambio',
    explica: 'Sin diario, pero con la fecha y hora de actualización de JD (UPMJ/UPMT): el conector pide lo cambiado desde la última vuelta. No ve los borrados.',
    tono: 'marca',
  },
  completa: {
    etiqueta: 'Recarga completa',
    explica: 'Ni diario ni fecha de cambio: se relee entera. Solo sirve para tablas chicas; si es grande, hay que pedir el diario.',
    tono: 'ambar',
  },
}

/**
 * Lo que el mapa dice para diseñar el espejo: cómo leer cada tabla sin cargar a JD, qué hay que convertir y qué
 * permisos faltan. Es la propuesta técnica; la decisión de qué entra al espejo es de cada módulo de la Fase 2.
 */
export default async function EspejoJdePage() {
  const sesion = await requerirPermiso('sistema:jde-mapa')
  const cargado = await leerMapa()
  const cabecera = (
    <CabeceraModulo
      sesion={sesion}
      codigo="ADM-JDE"
      migas={[{ etiqueta: 'Para el espejo' }]}
      descripcion="Cómo leer cada tabla sin cargar a JD, qué hay que convertir y qué permisos faltan. Propuesta técnica a partir del mapa."
    />
  )
  if (!cargado)
    return (
      <>
        {cabecera}
        <SinMapa />
      </>
    )
  const { mapa } = cargado
  const candidatas = mapa.tablas
    .filter((t) => (t.filas ?? 0) > 0 && (t.clase === 'estandar' || t.clase === 'propia') && !t.sensible)
    .map((t) => ({ t, ...analizar(mapa, t) }))
    .sort((a, b) => Number(b.t.clave) - Number(a.t.clave) || (b.t.filas ?? 0) - (a.t.filas ?? 0))
  const centrales = candidatas.filter((c) => c.t.clave)
  const cuenta = (e: Estrategia, l = centrales) => l.filter((c) => c.estrategia === e).length
  const diarios = [...new Set(mapa.tablas.filter((t) => t.diario?.activo && t.diario.nombre).map((t) => t.diario!.nombre!))]
  const grandesSinDiario = candidatas.filter((c) => c.estrategia === 'completa' && (c.t.filas ?? 0) > 100_000)

  return (
    <>
      {cabecera}

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-como">
        <h2 id="t-como" className="text-base font-semibold text-marca-900">
          Cómo se conecta
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-marca-700">
          <li>
            <strong>Un conector dentro de la red de Iberia</strong> lee Db2 por JDBC con un usuario de <strong>solo consulta</strong> y{' '}
            <strong>solo abre conexiones hacia afuera</strong>: empuja lo leído al espejo (Supabase, esquema <code>jde</code>). JD no se entera más que de unas
            consultas.
          </li>
          <li>
            <strong>Primera carga</strong> de cada tabla en horario de poca actividad, por tramos de su clave primaria (nunca un <code>SELECT *</code> de una tabla de
            millones de filas de una vez).
          </li>
          <li>
            <strong>Después, solo lo que cambia</strong>, según la tabla: por su diario, por su fecha de cambio o, si es chica, releyéndola. Abajo va la
            estrategia de cada una.
          </li>
          <li>
            <strong>Al llegar se traduce</strong>: fechas julianas a fecha, montos con sus decimales implícitos, códigos UDC con su descripción y espacios
            sobrantes fuera. La pantalla de cada tabla trae su propuesta de esquema en Postgres.
          </li>
          <li>
            <strong>Lo que tiene consecuencia contable vuelve a JD por el Orchestrator</strong>, nunca escribiendo en Db2.
          </li>
        </ol>
      </section>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {(Object.keys(ESTRATEGIAS) as Estrategia[]).map((e) => (
          <div key={e} className="tarjeta p-4">
            <p className="flex items-center justify-between gap-2">
              <Insignia tono={ESTRATEGIAS[e].tono}>{ESTRATEGIAS[e].etiqueta}</Insignia>
              <span className="text-xs text-marca-500">
                <strong className="text-lg text-marca-900">{cuenta(e)}</strong> centrales · {cuenta(e, candidatas)} en total
              </span>
            </p>
            <p className="mt-2 text-xs text-marca-600">{ESTRATEGIAS[e].explica}</p>
          </div>
        ))}
      </div>

      <section className="tarjeta mb-4 p-5" aria-labelledby="t-permisos">
        <h2 id="t-permisos" className="text-base font-semibold text-marca-900">
          Lo que hay que pedir a Tecnología
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-marca-700">
          <li>
            {mapa.seguridad?.escribe ? '🔴 ' : ''}
            <strong>Un usuario de solo consulta de verdad.</strong>{' '}
            {mapa.seguridad?.escribe
              ? `Hoy ${mapa.seguridad.quien_escribe.join(' y ')} tiene permiso de escribir sobre tablas de JD, así que el usuario de lectura podría modificar datos con otra herramienta. `
              : ''}
            Lo correcto: un perfil propio del conector con <code>*USE</code> sobre las bibliotecas de datos ({mapa.extraccion.esquemas.join(', ')}) y nada más.
          </li>
          <li>
            <strong>Leer el diario</strong>
            {diarios.length ? (
              <>
                {' '}
                ({diarios.map((d) => <code key={d}>{d} </code>)})
              </>
            ) : null}
            : permiso <code>*USE</code> sobre el diario y sus receptores para leerlo con <code>QSYS2.DISPLAY_JOURNAL</code>, y confirmar cuántos días de
            receptores se guardan.
          </li>
          {mapa.seguridad?.catalogo_objetos === 'sin_acceso' && (
            <li>
              <strong>Lectura del catálogo de objetos de JD</strong> (<code>OL920.F9860</code>): da la descripción oficial de cada tabla; hoy este usuario no la
              alcanza.
            </li>
          )}
          {grandesSinDiario.length > 0 && (
            <li>
              <strong>Diario para {grandesSinDiario.length} tablas grandes que hoy no lo tienen</strong> ({grandesSinDiario.slice(0, 8).map((c) => c.t.nombre).join(', ')}
              {grandesSinDiario.length > 8 ? '…' : ''}): sin él, habría que releerlas.
            </li>
          )}
          {mapa.tablas.some((t) => t.disparadores.length) && (
            <li>
              <strong>Qué hacen los disparadores</strong> de {mapa.tablas.filter((t) => t.disparadores.length).map((t) => t.nombre).join(', ')}: alguien ya reacciona a
              cada cambio de esas tablas.
            </li>
          )}
        </ul>
      </section>

      <section className="tarjeta overflow-hidden" aria-labelledby="t-tablas">
        <div className="p-5 pb-3">
          <h2 id="t-tablas" className="text-base font-semibold text-marca-900">
            Estrategia por tabla
          </h2>
          <p className="mt-1 text-xs text-marca-500">
            Las {filas(candidatas.length)} tablas estándar y propias con datos, las centrales primero. Fuera quedan las copias, respaldos, técnicas y el perímetro de
            personas 🔒 (nómina), que no entra al espejo sin su propia decisión.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-y border-[var(--borde)] bg-marca-50/50 text-left text-xs text-marca-500">
              <tr>
                <th className="px-4 py-2 font-medium">Tabla</th>
                <th className="px-3 py-2 text-right font-medium">Filas</th>
                <th className="px-3 py-2 text-right font-medium">Tamaño</th>
                <th className="px-3 py-2 font-medium">Estrategia</th>
                <th className="px-3 py-2 text-right font-medium" title="Columnas con fecha juliana">
                  Fechas
                </th>
                <th className="px-3 py-2 text-right font-medium" title="Columnas con decimales implícitos">
                  Montos
                </th>
                <th className="px-3 py-2 text-right font-medium" title="Columnas que son códigos UDC">
                  Códigos UDC
                </th>
                <th className="px-3 py-2 text-right font-medium">Depende de</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--borde)]">
              {candidatas.slice(0, 250).map(({ t, estrategia, fechas, montos, codigos }) => (
                <tr key={t.id} className="align-top">
                  <td className="max-w-[340px] px-4 py-2">
                    <EnlaceTabla t={t} conDescripcion />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{filas(t.filas)}</td>
                  <td className="px-3 py-2 text-right text-xs tabular-nums text-marca-600">{tamano(t.bytes)}</td>
                  <td className="px-3 py-2">
                    <span title={ESTRATEGIAS[estrategia].explica}>
                      <Insignia tono={ESTRATEGIAS[estrategia].tono}>{ESTRATEGIAS[estrategia].etiqueta}</Insignia>
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-marca-600">{fechas || '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-marca-600">{montos || '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-marca-600">{codigos || '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-marca-600">{t.salen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {candidatas.length > 250 && <p className="px-5 py-3 text-xs text-marca-500">Se muestran 250 de {filas(candidatas.length)}; el resto está en Tablas.</p>}
      </section>

      <Procedencia mapa={mapa} />
    </>
  )
}

function analizar(mapa: MapaJde, t: TablaJde): { estrategia: Estrategia; fechas: number; montos: number; codigos: number } {
  const cols = mapa.detalle[t.id]?.columnas ?? []
  const items = new Set(cols.map((c) => c[1]))
  const estrategia: Estrategia = t.diario?.activo ? 'diario' : items.has('UPMJ') ? 'incremental' : 'completa'
  return {
    estrategia,
    fechas: cols.filter((c) => c[4] === 'fecha').length,
    montos: cols.filter((c) => c[4].startsWith('dec')).length,
    codigos: cols.filter((c) => c[5].startsWith('udc:')).length,
  }
}
