import 'server-only'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/**
 * El mapa de la base de JD Edwards (Administración › Mapa de JD Edwards).
 *
 * Sale de leer el CATÁLOGO del AS400 en solo lectura (`scripts/jde/extraer-catalogo.mjs`) y armarlo
 * (`scripts/jde/armar-mapa.mjs`). Vive en `JDE_MAPA_DIR/mapa.json`, **fuera del repositorio**, porque el
 * repositorio es público y el mapa describe la base de Iberia. Sin esa variable (en Netlify, por ahora), la pantalla
 * dice cómo cargarlo. Ningún camino de aquí se conecta al AS400: la página solo lee el archivo.
 */

export type ClaseTabla = 'estandar' | 'propia' | 'interfaz' | 'extension' | 'copia' | 'respaldo' | 'trabajo' | 'tecnica' | 'vista'
export type TipoRelacion = 'vista' | 'diccionario' | 'conocida' | 'detalle' | 'clave' | 'copia'

export type TablaJde = {
  id: string
  nombre: string
  esquema: string
  /** T tabla, V vista, P archivo físico sin SQL. */
  tipo: string
  sistema: string | null
  clase: ClaseTabla
  base: string | null
  descripcion: string | null
  origen: 'conocida' | 'inferida' | null
  /** Maestro o movimiento central que el espejo casi seguro necesita. */
  clave: boolean
  sensible: boolean
  filas: number | null
  bytes: number | null
  cambio: string | null
  columnas: number
  prefijo: string
  pk: { c: string; i: string }[]
  diario: { activo: boolean; nombre: string | null; uso: string | null } | null
  disparadores: { nombre: string; evento: string; momento: string }[]
  xsale: string | null
  salen: number
  entran: number
  pista?: string[]
}

/** [columna, ítem del diccionario, nombre, tipo Db2, nota (fecha | decN), validación (udc:SY/RT | tabla:Fxxxx)] */
export type ColumnaJde = [string, string, string, string, string, string]

export type RelacionJde = {
  de: string
  a: string
  cols: [string, string][]
  tipo: TipoRelacion
  confianza: 'alta' | 'media' | 'baja'
  d?: string
}

export type ModuloJde = {
  codigo: string
  nombre: string
  nombre_jd: string | null
  area: string
  para: string | null
  sensible: boolean
  tablas: number
  con_datos: number
  filas: number
  bytes: number
}

export type MapaJde = {
  version: number
  /** Con qué permisos se leyó: si el servidor deja escribir a la sesión (o a PUBLIC), el «solo lectura» lo pone solo la conexión. */
  seguridad?: { usuario: string | null; escribe: boolean; quien_escribe: string[]; tablas_que_escribe: string[]; catalogo_objetos: 'sin_acceso' | 'con_acceso' }
  armado: string
  extraccion: { carpeta: string; inicio: string; fin: string; esquemas: string[]; diccionario: string; consultas: Record<string, { filas?: number; error?: string }> }
  modulos: ModuloJde[]
  tablas: TablaJde[]
  detalle: Record<string, { columnas: ColumnaJde[]; indices: { n: string; u: boolean; c: string[] }[]; vista: string | null }>
  relaciones: RelacionJde[]
  udc: Record<string, string | null>
}

let cache: { ruta: string; mtime: number; mapa: MapaJde; porId: Map<string, TablaJde> } | null = null

/** El mapa, o `null` si no está cargado en esta máquina. Se relee solo si el archivo cambió. */
export function leerMapa(): { mapa: MapaJde; porId: Map<string, TablaJde> } | null {
  const dir = process.env.JDE_MAPA_DIR
  if (!dir) return null
  const ruta = path.join(dir, 'mapa.json')
  if (!existsSync(ruta)) return null
  const mtime = statSync(ruta).mtimeMs
  if (cache?.ruta === ruta && cache.mtime === mtime) return cache
  const mapa = JSON.parse(readFileSync(ruta, 'utf8')) as MapaJde
  cache = { ruta, mtime, mapa, porId: new Map(mapa.tablas.map((t) => [t.id, t])) }
  return cache
}

export const CLASES: Record<ClaseTabla, { etiqueta: string; explica: string }> = {
  estandar: { etiqueta: 'Estándar de JD', explica: 'Tabla del producto JD Edwards.' },
  propia: { etiqueta: 'Propia de Iberia', explica: 'Desarrollo a la medida (sistemas 55–59) o tabla fuera de la nomenclatura de JD.' },
  interfaz: { etiqueta: 'Interfaz (Z)', explica: 'Tabla de interoperabilidad: lo que entra o sale de JD por integración.' },
  extension: { etiqueta: 'Extensión (tag)', explica: 'Campos adicionales de otra tabla, con su misma clave.' },
  copia: { etiqueta: 'Copia o variante', explica: 'Copia de otra tabla con un sufijo (A, B, M…). Revisar si alguien la usa.' },
  respaldo: { etiqueta: 'Respaldo', explica: 'Respaldo, temporal o copia antigua (BK, TMP, O…, fechas en el nombre). El espejo no la lee.' },
  trabajo: { etiqueta: 'De trabajo', explica: 'Tabla de trabajo de un programa: datos de paso.' },
  tecnica: { etiqueta: 'Técnica de JD', explica: 'Configuración del propio JD Edwards (menús, tareas, objetos). No es dato del negocio.' },
  vista: { etiqueta: 'Vista', explica: 'Consulta guardada sobre otras tablas; no guarda datos propios.' },
}

export const TIPOS_RELACION: Record<TipoRelacion, { etiqueta: string; explica: string; orden: number }> = {
  vista: { etiqueta: 'Vista', explica: 'La vista lee de la tabla: lo dice Db2 (SYSVIEWDEP).', orden: 0 },
  diccionario: { etiqueta: 'Diccionario de JD', explica: 'El diccionario de JD valida el campo contra esa tabla (regla de edición FILE).', orden: 1 },
  conocida: { etiqueta: 'Conocida de JD', explica: 'Relación clásica del producto, con su explicación.', orden: 2 },
  detalle: { etiqueta: 'Detalle de', explica: 'Su clave contiene la clave de la otra: es su detalle (línea → cabecera).', orden: 3 },
  clave: { etiqueta: 'Por clave', explica: 'Tiene todos los campos de la clave primaria de la otra. Inferida: confirmar.', orden: 4 },
  copia: { etiqueta: 'Variante', explica: 'Es copia, interfaz, extensión o respaldo de la otra.', orden: 5 },
}

export function filas(n: number | null | undefined): string {
  if (n == null) return '—'
  return n.toLocaleString('es-VE')
}

export function tamano(b: number | null | undefined): string {
  if (!b) return '—'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  let v = b
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toLocaleString('es-VE', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u[i]}`
}

/** El id de la URL (`PRODDTA.F4211`) → el de la tabla. Acepta el nombre solo y prefiere PRODDTA. */
export function resolverTabla(porId: Map<string, TablaJde>, crudo: string): TablaJde | null {
  const id = decodeURIComponent(crudo).toUpperCase()
  if (porId.has(id)) return porId.get(id)!
  return porId.get(`PRODDTA.${id}`) ?? [...porId.values()].find((t) => t.nombre === id) ?? null
}

/** El tipo de Postgres sugerido para el espejo, con la conversión que pide JD. */
export function tipoEspejo(c: ColumnaJde): { tipo: string; nota: string | null } {
  const [, , , db2, nota] = c
  if (nota === 'fecha') return { tipo: 'date', nota: 'fecha juliana de JD (CYYDDD) → convertir' }
  const dec = /^dec(\d+)$/.exec(nota)
  if (dec) return { tipo: `numeric`, nota: `${dec[1]} decimales implícitos → dividir entre 10^${dec[1]}` }
  const m = /^(\w+)(?:\((\d+)(?:,(\d+))?\))?/.exec(db2)
  const base = m?.[1] ?? db2
  if (/CHAR|GRAPHIC/.test(base)) return { tipo: 'text', nota: null }
  if (/NUMERIC|DECIMAL/.test(base)) return { tipo: m?.[3] && Number(m[3]) > 0 ? `numeric(${m[2]},${m[3]})` : Number(m?.[2]) <= 9 ? 'integer' : 'bigint', nota: null }
  if (/INTEGER|SMALLINT/.test(base)) return { tipo: 'integer', nota: null }
  if (/BIGINT/.test(base)) return { tipo: 'bigint', nota: null }
  if (/FLOAT|DOUBLE|REAL/.test(base)) return { tipo: 'double precision', nota: null }
  if (/TIMESTAMP/.test(base)) return { tipo: 'timestamptz', nota: null }
  if (/^DATE/.test(base)) return { tipo: 'date', nota: null }
  if (/^TIME/.test(base)) return { tipo: 'time', nota: null }
  if (/BLOB|BINARY|LOB/.test(base)) return { tipo: 'bytea', nota: null }
  return { tipo: 'text', nota: null }
}
