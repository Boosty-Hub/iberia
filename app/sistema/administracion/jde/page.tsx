import type { Metadata } from 'next'
import Link from 'next/link'
import { Aviso, Insignia, Metrica } from '@/components/ui'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { EnlaceTabla, Procedencia, RUTA_JDE, SinMapa } from '@/components/sistema/jde/piezas'
import { requerirPermiso } from '@/lib/auth'
import { filas, leerMapa, tamano } from '@/lib/jde-mapa'

export const metadata: Metadata = { title: 'Mapa de JD Edwards' }

/** El orden de las áreas en la portada: primero lo que el espejo va a leer, al final lo técnico. */
const AREAS = ['Comercial', 'Comercial y abastecimiento', 'Abastecimiento', 'Planta', 'Logística', 'Finanzas', 'Maestros', 'Base del sistema', 'Propio de Iberia', 'Localizaciones', 'Integración', 'Personas 🔒', 'Otros', 'Técnico de JD']

export default async function MapaJdePage() {
  const sesion = await requerirPermiso('sistema:jde-mapa')
  const cargado = await leerMapa()
  const cabecera = (
    <CabeceraModulo
      sesion={sesion}
      codigo="ADM-JDE"
      migas={[{ etiqueta: 'Resumen' }]}
      descripcion="Qué tablas tiene JD Edwards en el AS400, qué guarda cada una, su esquema y de qué depende. Se leyó en solo lectura: nada de aquí escribe en JD."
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
  const conDatos = mapa.tablas.filter((t) => (t.filas ?? 0) > 0)
  const totalFilas = conDatos.reduce((s, t) => s + (t.filas ?? 0), 0)
  const totalBytes = conDatos.reduce((s, t) => s + (t.bytes ?? 0), 0)
  const claves = mapa.tablas.filter((t) => t.clave && (t.filas ?? 0) > 0).sort((a, b) => (b.filas ?? 0) - (a.filas ?? 0))
  const conDisparador = mapa.tablas.filter((t) => t.disparadores.length)
  const vistasXsale = mapa.tablas.filter((t) => t.tipo === 'V' && t.xsale)
  const sinDiario = claves.filter((t) => t.diario && !t.diario.activo)
  const sinDescripcion = conDatos.filter((t) => !t.descripcion).length
  const respaldo = conDatos.filter((t) => t.clase === 'respaldo' || t.clase === 'copia')
  const areas = AREAS.map((a) => ({ area: a, modulos: mapa.modulos.filter((m) => m.area === a && m.con_datos > 0) })).filter((a) => a.modulos.length)
  const otras = mapa.modulos.filter((m) => m.con_datos > 0 && !AREAS.includes(m.area))
  if (otras.length) areas.push({ area: 'Otros sistemas', modulos: otras })

  return (
    <>
      {cabecera}
      <Aviso>
        <strong>Solo lectura.</strong> El mapa sale del catálogo de Db2 (tablas, columnas, claves, índices, vistas) y del diccionario de datos de JD, con una conexión que el
        controlador abre en modo lectura. No se leyó ningún dato de negocio.
        {mapa.seguridad?.escribe && (
          <>
            {' '}
            ⚠️ <strong>El servidor no impide escribir</strong>: {mapa.seguridad.quien_escribe.join(' y ')} tiene permiso de modificar tablas de JD (
            {mapa.seguridad.tablas_que_escribe.slice(0, 3).join(', ')}…). Hoy lo que garantiza la lectura es la conexión; antes del espejo hay que pedir a
            Tecnología un usuario de solo consulta.
          </>
        )}
      </Aviso>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Metrica valor={filas(mapa.tablas.length)} etiqueta="Tablas en la base" />
        <Metrica valor={filas(conDatos.length)} etiqueta="Con datos" href={`${RUTA_JDE}/tablas`} />
        <Metrica valor={filas(totalFilas)} etiqueta="Filas en total" />
        <Metrica valor={tamano(totalBytes)} etiqueta="Tamaño de los datos" />
        <Metrica valor={filas(mapa.relaciones.length)} etiqueta="Dependencias" href={`${RUTA_JDE}/dependencias`} />
      </div>

      <section className="mt-8" aria-labelledby="t-modulos">
        <h2 id="t-modulos" className="mb-1 text-base font-semibold text-marca-900">
          Los módulos de JD, por área
        </h2>
        <p className="mb-4 max-w-3xl text-sm text-marca-600">
          Cada tabla de JD lleva en el nombre su sistema: F<strong>42</strong>11 es de Ventas, F<strong>09</strong>11 de Contabilidad. Solo se cuentan los
          módulos con alguna tabla con datos; las {filas(mapa.tablas.length - conDatos.length)} tablas vacías siguen en la lista de Tablas.
        </p>
        <div className="space-y-6">
          {areas.map(({ area, modulos }) => (
            <div key={area}>
              <p className="rotulo mb-2">{area}</p>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {modulos.map((m) => (
                  <Link key={m.codigo} href={`${RUTA_JDE}/tablas?sistema=${encodeURIComponent(m.codigo)}`} className="tarjeta block p-4 transition-colors hover:bg-marca-50/40">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-marca-900">
                        {m.nombre}
                        {m.sensible && ' 🔒'}
                      </p>
                      <code className="text-xs text-marca-400">{m.codigo === 'otros' ? '—' : `F${m.codigo}…`}</code>
                    </div>
                    {m.para && <p className="mt-1 line-clamp-3 text-xs text-marca-600">{m.para}</p>}
                    <p className="mt-2 text-xs text-marca-500">
                      <strong className="text-marca-800">{m.con_datos}</strong> de {m.tablas} tablas con datos · {filas(m.filas)} filas · {tamano(m.bytes)}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-2">
        <div className="tarjeta p-5">
          <h2 className="text-base font-semibold text-marca-900">Las tablas centrales</h2>
          <p className="mt-1 text-xs text-marca-500">
            Maestros y movimientos que el espejo casi seguro va a leer. «Diario» = el AS400 registra cada cambio, así que el espejo puede leer solo lo que cambió.
          </p>
          <ul className="mt-3 divide-y divide-[var(--borde)]">
            {claves.slice(0, 30).map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <EnlaceTabla t={t} conDescripcion />
                </div>
                <span className="shrink-0 text-right text-xs tabular-nums text-marca-600">{filas(t.filas)}</span>
                {t.diario?.activo ? <Insignia tono="verde">Diario</Insignia> : <Insignia tono="ambar">Sin diario</Insignia>}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4">
          <div className="tarjeta p-5">
            <h2 className="text-base font-semibold text-marca-900">Lo que hay que saber antes del espejo</h2>
            <ul className="mt-3 space-y-3 text-sm text-marca-700">
              <li>
                <strong>JD no declara llaves foráneas.</strong> La base no tiene ninguna; las dependencias salen del diccionario de JD, de las vistas, de las
                relaciones conocidas del producto y de comparar claves. Cada una dice de dónde salió y con qué confianza.
              </li>
              <li>
                <strong>Fechas y montos vienen codificados.</strong> Las fechas son julianas (CYYDDD: 126337 = 3 de diciembre de 2026) y muchos montos
                llevan los decimales implícitos (un 1050 con 2 decimales es 10,50). La pestaña «Para el espejo» lo dice campo por campo.
              </li>
              {sinDiario.length > 0 && (
                <li>
                  <strong>{sinDiario.length} tablas centrales no tienen diario</strong> ({sinDiario.slice(0, 6).map((t) => t.nombre).join(', ')}
                  {sinDiario.length > 6 ? '…' : ''}): para esas, el espejo tiene que comparar por fecha de actualización o releer.
                </li>
              )}
              {conDisparador.length > 0 && (
                <li>
                  <strong>Hay disparadores en {conDisparador.map((t) => t.nombre).join(', ')}</strong>: algo reacciona cada vez que cambian (probablemente
                  una integración existente). Hay que saber qué hacen antes de sumar otra lectura.
                </li>
              )}
              {vistasXsale.length > 0 && (
                <li>
                  <strong>XSALE lee {vistasXsale.length} vistas propias</strong> (sistema 59) armadas sobre tablas de JD: en «Dependencias» se ve de cuáles.
                </li>
              )}
              <li>
                <strong>{sinDescripcion} tablas con datos no tienen descripción</strong>: la oficial vive en el catálogo de objetos de JD (OL920.F9860)
                {mapa.seguridad?.catalogo_objetos === 'sin_acceso' ? ', y el usuario de lectura no tiene permiso sobre él' : ''}. Mientras tanto se muestran sus
                campos principales.
              </li>
              {respaldo.length > 0 && (
                <li>
                  <strong>{respaldo.length} tablas con datos parecen copias o respaldos</strong> ({filas(respaldo.reduce((s, t) => s + (t.filas ?? 0), 0))} filas): el
                  espejo no las lee, y valdría la pena preguntar si alguien las usa.
                </li>
              )}
            </ul>
          </div>
        </div>
      </section>

      <Procedencia mapa={mapa} />
    </>
  )
}
