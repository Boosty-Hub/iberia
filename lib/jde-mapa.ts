import 'server-only'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createAdminClient } from '@/lib/supabase/server'

/**
 * El mapa de la base de JD Edwards (Administración › Mapa de JD Edwards).
 *
 * Sale de leer el CATÁLOGO del AS400 en solo lectura (`scripts/jde/extraer-catalogo.mjs`) y armarlo
 * (`scripts/jde/armar-mapa.mjs`). Vive en `JDE_MAPA_DIR/mapa.json`, **fuera del repositorio**, porque el
 * repositorio es público y el mapa describe la base de Iberia. En el portal (Netlify) se lee del bucket privado
 * `jde-mapa` de Supabase (`mapa.json.gz`, lo sube `scripts/jde/subir-mapa.mjs`): sin políticas, solo lo alcanza el
 * servidor con la clave secreta, y cada página pide antes la casilla `sistema:jde-mapa`. Ningún camino de aquí se
 * conecta al AS400.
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
  /** conocida: de `conocimiento.mjs` · jd: el nombre oficial en JD (F9860) · uso: armada con su uso en la app de ventas y sus campos · inferida: deducida del nombre */
  origen: 'conocida' | 'jd' | 'uso' | 'inferida' | null
  /** El nombre que le dieron en JD (catálogo de objetos F9860), si se leyó. */
  oficial?: string | null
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
  /** Las orquestaciones del Orchestrator de JD, si se leyeron (`scripts/jde/extraer-orquestaciones.mjs`). */
  orquestaciones?: { extraccion: { carpeta: string; inicio: string; servidor: string; entorno: string; errores: number }; lista: OrquestacionJde[] } | null
}

// ── Orquestaciones ──────────────────────────────────────────────────────────────────────────────────────────
/** entra: graba en JD · sale: alimenta a la app de ventas · consulta: informes y consultas puntuales */
export type DireccionOrq = 'entra' | 'sale' | 'consulta'
export type UsoTabla = { tabla: string; uso: 'lee' | 'escribe'; seguro: boolean; via?: 'conocida' | 'deducida' | 'sql'; pasos?: string[] }
/** Una columna de JD tal como la nombra una orquestación (`F4211.LITM`) ya resuelta a la tabla y columna física. */
export type ColumnaOrq = { tabla: string | null; tablaNombre: string; item: string; col: string | null; nombre: string | null; variable?: string | null }
export type CampoPantalla = {
  variable: string
  control: string
  titulo: string | null
  grilla: boolean
  filtro?: boolean
  columna: { tabla: string; col: string; item: string; nombre: string; seguro: boolean } | null
}
type PasoBase = {
  nombre: string
  omw: string | null
  rama: 'si' | 'no' | null
  nivel: number
  entradas: { de: string | null; a: string; defecto: string | null }[]
  salidas: string[]
  leido: boolean
  toca?: UsoTabla[]
}
export type PasoOrq =
  | (PasoBase & { tipo: 'lectura'; objetivo: string; objetivoTipo: string; objetivoNombre?: string | null; agregado: boolean; columnas: ColumnaOrq[]; filtros: (ColumnaOrq & { operador: string; valor: string })[] })
  | (PasoBase & {
      tipo: 'pantalla'
      app: string
      appNombre: string | null
      graba: boolean
      formularios: {
        app: string
        formulario: string
        version: string | null
        titulo: string | null
        campos: CampoPantalla[]
        acciones: string[]
        devuelve: { control: string; variable: string; titulo: string; columna: string | null }[]
      }[]
    })
  | (PasoBase & { tipo: 'conector'; conexion: string; sql: { operacion: string; tabla: string | null; tablaNombre: string }[]; columnasQueCambia: string[]; script: string; sqlDirecto: boolean })
  | (PasoBase & { tipo: 'script'; script: string | null })
  | (PasoBase & { tipo: 'regla'; condicion: string })
export type OrquestacionJde = {
  nombre: string
  omw: string
  categoria: string | null
  descripcion: string | null
  actualizada: string | null
  producto: string | null
  direccion: DireccionOrq
  entradas: { nombre: string; tipo: string; campos: { nombre: string; tipo: string }[] | null }[]
  salidaScript: string | null
  pasos: PasoOrq[]
  toca: UsoTabla[]
  sqlDirecto: boolean
}

export const DIRECCIONES: Record<DireccionOrq, { etiqueta: string; explica: string }> = {
  entra: { etiqueta: 'Entra a JD', explica: 'La app de ventas le manda datos y la orquestación los graba en JD (pedidos, cobranzas, devoluciones).' },
  sale: { etiqueta: 'Sale de JD', explica: 'La app de ventas la llama para bajar sus listas: lee una tabla de JD y devuelve las filas.' },
  consulta: { etiqueta: 'Consulta', explica: 'Consultas e informes puntuales: leen JD y calculan algo, sin grabar.' },
}

/** Nombre legible de una orquestación: `ORCH_ListCustomerPrice` → «List Customer Price». */
export const nombreOrq = (n: string) =>
  n
    .replace(/^ORCH_/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')

type MapaCargado = { mapa: MapaJde; porId: Map<string, TablaJde> }
let cache: (MapaCargado & { ruta: string; mtime: number; visto: number }) | null = null

/** El bucket privado donde vive el mapa en el portal, y el archivo. */
export const BUCKET_MAPA = 'jde-mapa'
export const ARCHIVO_MAPA = 'mapa.json.gz'
/** Cada cuánto el servidor vuelve a mirar si se subió un mapa nuevo. */
const REVISAR_CADA = 10 * 60_000

const cargar = (ruta: string, mtime: number, mapa: MapaJde) => {
  cache = { ruta, mtime, visto: Date.now(), mapa, porId: new Map(mapa.tablas.map((t) => [t.id, t])) }
  return cache
}

/**
 * El mapa, o `null` si no está cargado. En la máquina de quien lo extrae, de `JDE_MAPA_DIR` (se relee si el archivo
 * cambió); en el portal, del bucket (se revisa cada 10 minutos si cambió). Queda en memoria entre visitas.
 */
export async function leerMapa(): Promise<MapaCargado | null> {
  const dir = process.env.JDE_MAPA_DIR
  if (dir) {
    const ruta = path.join(dir, 'mapa.json')
    if (!existsSync(ruta)) return null
    const mtime = statSync(ruta).mtimeMs
    if (cache?.ruta === ruta && cache.mtime === mtime) return cache
    return cargar(ruta, mtime, JSON.parse(readFileSync(ruta, 'utf8')) as MapaJde)
  }
  if (cache?.ruta === BUCKET_MAPA && Date.now() - cache.visto < REVISAR_CADA) return cache
  try {
    const bucket = createAdminClient().storage.from(BUCKET_MAPA)
    const { data: lista } = await bucket.list('', { search: ARCHIVO_MAPA })
    const info = lista?.find((o) => o.name === ARCHIVO_MAPA)
    if (!info) return null
    const mtime = Date.parse(info.updated_at ?? info.created_at ?? '') || 0
    if (cache?.ruta === BUCKET_MAPA && cache.mtime === mtime) {
      cache.visto = Date.now()
      return cache
    }
    const { data, error } = await bucket.download(ARCHIVO_MAPA)
    if (error || !data) throw error ?? new Error('vacío')
    const texto = gunzipSync(Buffer.from(await data.arrayBuffer())).toString('utf8')
    return cargar(BUCKET_MAPA, mtime, JSON.parse(texto) as MapaJde)
  } catch (e) {
    console.error('[jde-mapa] no se pudo leer el mapa del bucket:', e)
    return cache?.ruta === BUCKET_MAPA ? cache : null
  }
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

/* ───────────────────────── Búsqueda ───────────────────────── */

export type Hallazgo = { t: TablaJde; puntos: number; donde: string | null }

type Entrada = { t: TablaJde; principal: string; compacta: string; xsale: string; secundario: string; columnas: [string, string][] }

/** Minúsculas, sin tildes y sin signos: «ListProduct» y «list-product» se buscan igual. */
function normal(s: string | null | undefined): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim()
}
/** «ListProductUnit» → «list product unit». */
const separarCamel = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
const compactar = (s: string) => s.replace(/ /g, '')

/**
 * Variantes de una palabra para que el español encuentre los nombres en inglés de XSALE y los plurales:
 * «producto» → «product», «clientes» → «client», «precios» → «preci».
 */
function variantes(p: string): string[] {
  const v = new Set([p])
  if (p.length >= 5) for (const fin of ['es', 'os', 'as', 'o', 'a', 's', 'e']) if (p.endsWith(fin) && p.length - fin.length >= 4) v.add(p.slice(0, -fin.length))
  for (const x of [...v]) for (const en of EN_INGLES[x] ?? []) v.add(en)
  return [...v]
}

/** Las palabras de las etiquetas de XSALE (ListProductPrice, ListCustomer…), en español: «precio producto» las encuentra. */
const EN_INGLES: Record<string, string[]> = Object.fromEntries(
  (
    [
      ['producto', 'product'], ['precio', 'price'], ['cliente', 'customer'], ['unidad', 'unit'], ['impuesto', 'tax'],
      ['tributacion', 'taxation'], ['catalogo', 'catalog'], ['ruta', 'route'], ['descuento', 'discount'], ['cobranza', 'collection'],
      ['cobro', 'collection'], ['territorio', 'territory'], ['condicion', 'condition'], ['cuenta', 'account'], ['metodo', 'method'],
      ['tipo', 'type'], ['vendedor', 'vendedores', 'login'], ['tasa', 'exchange', 'rate'], ['cambio', 'exchange'], ['clase', 'class'],
      ['emisor', 'issuer'], ['planificacion', 'planning'], ['detalle', 'detail'], ['lista', 'list'],
    ] as string[][]
  ).flatMap(([es, ...en]) => [[es, en], ...variantes0(es).map((x) => [x, en])]),
)
function variantes0(p: string): string[] {
  return ['es', 'os', 'as', 'o', 'a', 's', 'e'].filter((f) => p.endsWith(f) && p.length - f.length >= 4).map((f) => p.slice(0, -f.length))
}

const indices = new WeakMap<MapaJde, Entrada[]>()
function indice(mapa: MapaJde): Entrada[] {
  const hecho = indices.get(mapa)
  if (hecho) return hecho
  const modulo = new Map(mapa.modulos.map((m) => [m.codigo, `${m.nombre} ${m.nombre_jd ?? ''}`]))
  const entradas = mapa.tablas.map((t) => {
    const xsale = t.xsale ? normal(`${t.xsale} ${separarCamel(t.xsale)} xsale`) : ''
    const principal = normal(`${t.id} ${t.nombre} ${t.base ?? ''} ${t.descripcion ?? ''} ${t.oficial ?? ''} ${modulo.get(t.sistema ?? 'otros') ?? ''}`)
    const columnas = (mapa.detalle[t.id]?.columnas ?? []).map((c) => [c[0], c[2]] as [string, string])
    return {
      t,
      principal,
      compacta: compactar(`${normal(t.nombre)} ${xsale}`),
      xsale,
      secundario: normal(`${(t.pista ?? []).join(' ')} ${columnas.map(([c, n]) => `${c} ${n}`).join(' ')}`),
      columnas,
    }
  })
  indices.set(mapa, entradas)
  return entradas
}

/**
 * Busca tablas por nombre (F4211), por la etiqueta de XSALE (ListProduct, «list producto», «listproducto»), por
 * descripción, por módulo y, al final, por sus campos. Cada palabra tiene que aparecer en algún lado; sale primero
 * lo que coincide en el nombre o en XSALE. `donde` dice por qué salió cuando no es obvio.
 */
export function buscarTablas(mapa: MapaJde, consulta: string): Hallazgo[] {
  const q = normal(consulta)
  if (!q) return []
  const palabras = q.split(' ').map(variantes)
  const juntas = variantes(compactar(q))
  const esta = (texto: string, vs: string[]) => vs.some((v) => texto.includes(v))
  const res: Hallazgo[] = []
  for (const e of indice(mapa)) {
    const nombre = e.t.nombre.toLowerCase()
    let puntos = 0
    let donde: string | null = null
    if (juntas.some((v) => nombre === v || compactar(normal(e.t.xsale)) === v)) puntos = 100
    else if (juntas.some((v) => nombre.startsWith(v))) puntos = 85
    else if (e.xsale && juntas.some((v) => e.compacta.includes(v))) puntos = 75
    else if (palabras.every((vs) => esta(e.principal, vs) || esta(e.xsale, vs))) puntos = 50
    else if (palabras.every((vs) => esta(e.principal, vs) || esta(e.xsale, vs) || esta(e.secundario, vs))) {
      puntos = 20
      const col = e.columnas.find(([c, n]) => palabras.some((vs) => esta(normal(`${c} ${n}`), vs)))
      donde = col ? `campo ${col[0]}${col[1] ? ` (${col[1]})` : ''}` : 'sus campos'
    }
    if (!puntos) continue
    if (e.t.xsale && (puntos >= 75 || palabras.some((vs) => esta(e.xsale, vs)))) donde = `XSALE · ${e.t.xsale}`
    res.push({ t: e.t, puntos, donde })
  }
  const peso = (t: TablaJde) => (t.clave ? 3 : 0) + (['estandar', 'propia', 'vista'].includes(t.clase) ? 2 : ['interfaz', 'extension'].includes(t.clase) ? 1 : 0)
  return res.sort(
    (a, b) =>
      b.puntos - a.puntos ||
      peso(b.t) - peso(a.t) ||
      Number(b.t.tipo === 'V' || (b.t.filas ?? 0) > 0) - Number(a.t.tipo === 'V' || (a.t.filas ?? 0) > 0) ||
      (b.t.filas ?? 0) - (a.t.filas ?? 0) ||
      a.t.nombre.localeCompare(b.t.nombre),
  )
}
