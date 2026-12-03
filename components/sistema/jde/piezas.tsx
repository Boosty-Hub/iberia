import Link from 'next/link'
import { Insignia, type Tono } from '@/components/ui'
import { CLASES, type ClaseTabla, type MapaJde, type TablaJde } from '@/lib/jde-mapa'

/** Piezas comunes de Administración › Mapa de JD Edwards. Sin estado: sirven en el servidor. */

export const RUTA_JDE = '/sistema/administracion/jde'
export const hrefTabla = (t: Pick<TablaJde, 'id'> | string) => `${RUTA_JDE}/tablas/${encodeURIComponent(typeof t === 'string' ? t : t.id)}`

const TONO_CLASE: Record<ClaseTabla, Tono> = {
  estandar: 'marca',
  propia: 'acento',
  interfaz: 'ambar',
  extension: 'neutro',
  copia: 'ambar',
  respaldo: 'neutro',
  trabajo: 'neutro',
  tecnica: 'neutro',
  vista: 'verde',
}

export function InsigniaClase({ clase }: { clase: ClaseTabla }) {
  return (
    <span title={CLASES[clase].explica}>
      <Insignia tono={TONO_CLASE[clase]}>{CLASES[clase].etiqueta}</Insignia>
    </span>
  )
}

export function EnlaceTabla({ t, conDescripcion = false }: { t: TablaJde; conDescripcion?: boolean }) {
  return (
    <span className="min-w-0">
      <Link href={hrefTabla(t)} className="font-mono text-[13px] font-semibold text-marca-900 underline-offset-2 hover:underline">
        {t.nombre}
      </Link>
      {t.esquema !== 'PRODDTA' && <span className="ml-1 text-[11px] text-marca-400">{t.esquema}</span>}
      {t.sensible && <span title="Perímetro sensible (personas y nómina)"> 🔒</span>}
      {conDescripcion && (
        <span className="block truncate text-xs text-marca-500" title={t.descripcion ?? undefined}>
          {t.descripcion ?? (t.pista?.length ? `Campos: ${t.pista.join(' · ')}` : 'Sin descripción de JD')}
        </span>
      )}
    </span>
  )
}

/** Lo que se ve si el mapa no está cargado en esta máquina (o en el servidor). */
export function SinMapa() {
  return (
    <div className="tarjeta p-6">
      <h2 className="text-base font-semibold text-marca-900">El mapa no está cargado aquí</h2>
      <p className="mt-1.5 max-w-2xl text-sm text-marca-600">
        El mapa describe la base de Iberia, así que no viaja en el repositorio: se arma desde un equipo de la red de Iberia que
        alcance el AS400 (en solo lectura) y se sube al bucket privado <code>jde-mapa</code>, de donde lo lee el portal:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-marca-50 p-3 text-xs text-marca-800">
        {`node --env-file=.env.local scripts/jde/extraer-catalogo.mjs   # lee el catálogo del AS400 (solo SELECT)
node --env-file=.env.local scripts/jde/armar-mapa.mjs          # arma mapa.json con módulos, esquemas y dependencias
node --env-file=.env.local scripts/jde/subir-mapa.mjs --destino produccion --confirmo   # lo sube al portal`}
      </pre>
    </div>
  )
}

/** La nota de cómo se obtuvo, al pie de cada pantalla del mapa. */
export function Procedencia({ mapa }: { mapa: MapaJde }) {
  const fecha = mapa.extraccion.fin ? new Date(mapa.extraccion.fin) : null
  return (
    <p className="mt-8 text-xs text-marca-500">
      Leído del catálogo del AS400 ({mapa.extraccion.esquemas.join(', ')} y el diccionario {mapa.extraccion.diccionario}) en <strong>solo lectura</strong>
      {fecha && !Number.isNaN(fecha.getTime()) ? `, el ${fecha.toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}. Las filas
      son las estadísticas del sistema (no se recorrió ninguna tabla). Ningún dato de negocio sale de JD en este mapa: solo nombres, tipos y cuentas.
    </p>
  )
}
