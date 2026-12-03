import Link from 'next/link'
import { Insignia, type Tono } from '@/components/ui'
import { DIRECCIONES, nombreOrq, type DireccionOrq, type MapaJde, type OrquestacionJde, type PasoOrq, type TablaJde, type UsoTabla } from '@/lib/jde-mapa'
import type { AristaGrafo, NodoGrafo } from './grafo'
import { RUTA_JDE, hrefTabla } from './piezas'

/** Piezas de Administración › Mapa de JD Edwards › Orquestaciones. Sin estado: sirven en el servidor. */

export const RUTA_ORQ = `${RUTA_JDE}/orquestaciones`
export const hrefOrq = (o: Pick<OrquestacionJde, 'nombre'> | string) => `${RUTA_ORQ}/${encodeURIComponent(typeof o === 'string' ? o : o.nombre)}`

const TONO_DIRECCION: Record<DireccionOrq, Tono> = {
  entra: 'acento',
  sale: 'verde',
  consulta: 'marca',
}

export function InsigniaDireccion({ d }: { d: DireccionOrq }) {
  return (
    <span title={DIRECCIONES[d].explica}>
      <Insignia tono={TONO_DIRECCION[d]}>
        {d === 'entra' ? '→ ' : d === 'sale' ? '← ' : ''}
        {DIRECCIONES[d].etiqueta}
      </Insignia>
    </span>
  )
}

export function InsigniaUso({ u }: { u: Pick<UsoTabla, 'uso' | 'seguro'> }) {
  return (
    <span title={u.seguro ? undefined : 'Deducido por el número de la pantalla: confirmarlo en el Orchestrator Studio.'}>
      <Insignia tono={u.uso === 'escribe' ? 'acento' : 'verde'}>
        {u.uso === 'escribe' ? 'Escribe' : 'Lee'}
        {u.seguro ? '' : ' (probable)'}
      </Insignia>
    </span>
  )
}

/** Una tabla de JD con su enlace a la ficha, y la columna si la hay (`F4211 · SDLITM`). */
export function EnlaceColumna({
  porId,
  tabla,
  nombreTabla,
  col,
  nombre,
}: {
  porId: Map<string, TablaJde>
  tabla: string | null
  nombreTabla?: string
  col?: string | null
  nombre?: string | null
}) {
  const t = tabla ? porId.get(tabla) : null
  return (
    <span className="whitespace-nowrap">
      {t ? (
        <Link href={hrefTabla(t)} className="font-mono text-[12.5px] font-semibold text-marca-900 underline-offset-2 hover:underline">
          {t.nombre}
        </Link>
      ) : (
        <span className="font-mono text-[12.5px] text-marca-500">{nombreTabla ?? '—'}</span>
      )}
      {col && (
        <>
          <span className="text-marca-400"> · </span>
          <code className="text-[12.5px]" title={nombre ?? undefined}>
            {col}
          </code>
        </>
      )}
    </span>
  )
}

export const TIPO_PASO: Record<PasoOrq['tipo'], { etiqueta: string; explica: string }> = {
  lectura: {
    etiqueta: 'Lee una tabla',
    explica: 'Data request: consulta una tabla o vista de negocio de JD y devuelve sus filas.',
  },
  pantalla: {
    etiqueta: 'Usa una pantalla de JD',
    explica: 'Form request: llena una pantalla de JD como lo haría una persona; JD aplica sus reglas y graba en sus tablas.',
  },
  conector: {
    etiqueta: 'Conector',
    explica: 'Conector: llama a otro sistema o, si es de base de datos, ejecuta SQL directo.',
  },
  script: {
    etiqueta: 'Script',
    explica: 'Script propio (Groovy): transforma datos dentro de la orquestación, sin tocar tablas.',
  },
  regla: {
    etiqueta: 'Regla',
    explica: 'Regla: evalúa una condición y decide qué rama sigue.',
  },
}

/** El recorrido de una orquestación para el dibujo: la app de ventas → cada paso en orden → las tablas que toca. */
export function grafoOrquestacion(o: OrquestacionJde, porId: Map<string, TablaJde>): { nodos: NodoGrafo[]; aristas: AristaGrafo[] } {
  const nodos: NodoGrafo[] = [
    {
      id: 'app',
      nombre: 'App de ventas',
      detalle: o.direccion === 'entra' ? 'Manda los datos' : 'Pide y recibe',
      filas: '',
      tono: 'app',
      href: null,
    },
  ]
  const aristas: AristaGrafo[] = []
  const ids = o.pasos.map((p, i) => `p${i}`)
  o.pasos.forEach((p, i) => {
    nodos.push({
      id: ids[i],
      nombre: p.nombre.replace(/^(DR|SR|FUN|RUL|CN_DB|CN)_/, ''),
      detalle: TIPO_PASO[p.tipo].etiqueta,
      filas: '',
      tono: 'paso',
      href: `#paso-${i + 1}`,
    })
    // De qué paso viene: el anterior del mismo nivel, o la regla de la que cuelga la rama
    let previo: number | null = null
    for (let j = i - 1; j >= 0; j--)
      if (o.pasos[j].nivel <= p.nivel) {
        previo = j
        break
      }
    aristas.push({
      id: `s${i}`,
      de: previo == null ? 'app' : ids[previo],
      a: ids[i],
      tipo: previo == null ? 'llama' : 'sigue',
      titulo: 'Sigue',
      etiqueta: p.rama && (previo == null || o.pasos[previo].nivel < p.nivel) ? (p.rama === 'si' ? 'sí' : 'no') : undefined,
    })
    for (const u of p.toca ?? []) {
      const t = porId.get(u.tabla)
      if (!nodos.some((n) => n.id === u.tabla))
        nodos.push({
          id: u.tabla,
          nombre: t?.nombre ?? u.tabla,
          detalle: queEs(t),
          filas: '',
          tono: t?.clase === 'propia' ? 'propia' : 'marca',
          centro: u.uso === 'escribe',
        })
      aristas.push(
        u.uso === 'lee'
          ? {
              id: `l${i}${u.tabla}`,
              de: u.tabla,
              a: ids[i],
              tipo: 'lee',
              titulo: 'Lee',
            }
          : {
              id: `e${i}${u.tabla}`,
              de: ids[i],
              a: u.tabla,
              tipo: 'escribe',
              titulo: 'Escribe',
            },
      )
    }
  })
  return { nodos, aristas }
}

/** Qué es una tabla, en una línea: su descripción (o su nombre en JD) y la lista de la app de ventas si es una. */
export function queEs(t: TablaJde | null | undefined): string {
  if (!t) return ''
  const d = t.descripcion ?? t.oficial ?? (t.pista?.length ? `Campos: ${t.pista.slice(0, 3).join(', ')}` : '')
  return t.xsale && !d.includes(t.xsale) ? `${d} · lista ${t.xsale}` : d
}

/** Lo que se ve si el mapa no trae las orquestaciones. */
export function SinOrquestaciones() {
  return (
    <div className="tarjeta p-6">
      <h2 className="text-base font-semibold text-marca-900">Las orquestaciones no están leídas</h2>
      <p className="mt-1.5 max-w-2xl text-sm text-marca-600">
        Se leen del Orchestrator Studio de JD, en solo lectura (solo las definiciones; ninguna orquestación se ejecuta), desde un equipo de la red de Iberia.
        Pide las variables <code>JDE_AIS_URL</code>, <code>JDE_AIS_USUARIO</code> y <code>JDE_AIS_CLAVE</code> en <code>.env.local</code> y corre:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-marca-50 p-3 text-xs text-marca-800">
        {`node --env-file=.env.local scripts/jde/extraer-orquestaciones.mjs   # lee las definiciones (solo lectura)
node --env-file=.env.local scripts/jde/armar-mapa.mjs                # las cruza con las tablas y columnas`}
      </pre>
    </div>
  )
}

export function ProcedenciaOrq({ mapa }: { mapa: MapaJde }) {
  const e = mapa.orquestaciones?.extraccion
  const fecha = e?.inicio ? new Date(e.inicio) : null
  return (
    <p className="mt-8 text-xs text-marca-500">
      Leído del Orchestrator Studio de JD (entorno {e?.entorno ?? '—'}) en <strong>solo lectura</strong>
      {fecha && !Number.isNaN(fecha.getTime()) ? `, el ${fecha.toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}: solo las
      definiciones, ninguna orquestación se ejecutó. Las columnas de las lecturas son exactas (JD las nombra); las de las pantallas son exactas en las estándar
      que conocemos y <em>probables</em> en las propias, hasta confirmarlas en el Studio.
    </p>
  )
}

export { nombreOrq }
