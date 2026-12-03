/**
 * Arma el mapa de la base de JD Edwards a partir de la extracción del catálogo (`extraer-catalogo.mjs`).
 *
 *   node --env-file=.env.local scripts/jde/armar-mapa.mjs [--entrada <carpeta de la extracción>]
 *
 * Lee los .jsonl de la extracción más reciente de JDE_MAPA_DIR y deja `JDE_MAPA_DIR/mapa.json`, que es lo que lee
 * Administración › Mapa de JD Edwards. No se conecta a nada: trabaja sobre los archivos.
 *
 * Las dependencias salen de cinco fuentes, de más a menos segura:
 *   1. `vista`        — las vistas de Db2 dicen de qué tablas leen (SYSVIEWDEP).
 *   2. `diccionario`  — el diccionario de JD valida el campo contra una tabla (regla de edición FILE).
 *   3. `conocida`     — las relaciones clásicas de JD (conocimiento.mjs), con su explicación.
 *   4. `clave`        — la tabla tiene todos los campos de la clave primaria de otra (por el ítem del diccionario).
 *   5. `copia`        — la tabla es una variante (Z, tag, respaldo, copia) de otra.
 * JD Edwards no declara llaves foráneas en la base (SYSREFCST viene vacío): todo lo demás es inferencia y se dice.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ALIAS, GENERICOS, RELACIONES, SENSIBLES, SISTEMAS, TABLAS } from './conocimiento.mjs'
import { armarOrquestaciones } from './armar-orquestaciones.mjs'

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`)
  return i > -1 ? process.argv[i + 1] : d
}
const base = process.env.JDE_MAPA_DIR
if (!base) {
  console.error('✖ Falta JDE_MAPA_DIR en .env.local')
  process.exit(1)
}
const entrada =
  arg('entrada') ??
  readdirSync(base)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && statSync(path.join(base, d)).isDirectory())
    .sort()
    .map((d) => path.join(base, d))
    .pop()
if (!entrada) {
  console.error(`✖ No hay extracciones en ${base}`)
  process.exit(1)
}
console.log(`Armando el mapa desde ${entrada}`)

const leer = (n) => {
  const f = path.join(entrada, `${n}.jsonl`)
  if (!existsSync(f)) return []
  return readFileSync(f, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
}
const resumen = JSON.parse(readFileSync(path.join(entrada, '_resumen.json'), 'utf8'))
const num = (v) => (v == null || v === '' ? null : Number(v))
const t = (v) => (v ?? '').trim()

// ── Diccionario ────────────────────────────────────────────────────────────────────────────────────────────
const nombreEs = new Map()
const nombreEn = new Map()
const nombreSys = new Map() // `${item}|${sys}` → nombre en español propio del sistema
for (const r of leer('dd_alfa')) {
  const item = t(r.FRDTAI)
  const d = t(r.FRDSCA)
  if (!d || d === '*SAME') continue
  const sys = t(r.FRSYR)
  if (r.FRLNGP === 'S') {
    if (!sys) nombreEs.set(item, d)
    else nombreSys.set(`${item}|${sys}`, d)
  } else if (!t(r.FRLNGP) && !sys) nombreEn.set(item, d)
}
for (const r of leer('dd_textos')) {
  const item = t(r.FRDTAI)
  const d = t(r.FRDSCR)
  if (!d || d === '*SAME' || t(r.FRSYR)) continue
  if (r.FRLNGP === 'S' && !nombreEs.has(item)) nombreEs.set(item, d)
  if (!t(r.FRLNGP) && !nombreEn.has(item)) nombreEn.set(item, d)
}
const specs = new Map()
for (const r of leer('dd_specs')) specs.set(t(r.FRDTAI), r)
const sistemaItem = new Map()
for (const r of leer('dd_items')) sistemaItem.set(t(r.FRDTAI), t(r.FRSY))

// UDC: nombres de los sistemas y de cada lista (sy/rt)
const sistemasJd = new Map()
for (const r of leer('udc_sistemas')) if (t(r.DRKY) && !sistemasJd.has(t(r.DRKY))) sistemasJd.set(t(r.DRKY), t(r.DRDL01))
for (const r of leer('udc_sistemas_es')) if (r.DRLNGP === 'S' && t(r.DRKY) && t(r.DRDL01)) sistemasJd.set(t(r.DRKY), t(r.DRDL01))
const udc = new Map()
for (const r of leer('udc_tipos')) udc.set(`${t(r.DTSY)}/${t(r.DTRT)}`, t(r.DTDL01))
for (const r of leer('udc_tipos_es')) if (r.DTLNGP === 'S' && t(r.DTDL01)) udc.set(`${t(r.DTSY)}/${t(r.DTRT)}`, t(r.DTDL01))

// ── Tablas ─────────────────────────────────────────────────────────────────────────────────────────────────
const crudas = leer('tablas')
const id = (esq, nom) => `${esq}.${nom}`
const porNombre = new Map() // nombre → [ids]
for (const r of crudas) {
  const k = t(r.TABLE_NAME)
  porNombre.set(k, [...(porNombre.get(k) ?? []), id(r.TABLE_SCHEMA, k)])
}
const existe = (esq, nom) => crudas.some((r) => r.TABLE_SCHEMA === esq && t(r.TABLE_NAME) === nom)
const nombresDe = new Map(crudas.map((r) => [id(r.TABLE_SCHEMA, t(r.TABLE_NAME)), t(r.TABLE_NAME)]))

function sistemaDe(nombre) {
  const m = /^F(\d{2})([A-Z])?/.exec(nombre)
  if (!m) return null
  if (m[2] && (SISTEMAS[m[1] + m[2]] || sistemasJd.has(m[1] + m[2]))) return m[1] + m[2]
  return m[1]
}

/** La tabla de la que esta es variante (Z, tag, copia, respaldo), si existe en el mismo esquema. */
function baseDe(esq, nombre) {
  if (/^O(F.+)$/.test(nombre) && existe(esq, nombre.slice(1))) return { base: nombre.slice(1), sufijo: 'O' }
  for (let i = nombre.length - 1; i >= 4; i--) {
    const cand = nombre.slice(0, i)
    const suf = nombre.slice(i)
    if (/^[A-Z_]/.test(suf) && existe(esq, cand) && !/^\d+$/.test(suf)) return { base: cand, sufijo: suf }
  }
  return null
}

function claseDe(r, nombre, sistema, variante) {
  if (r.TABLE_TYPE === 'V') return 'vista'
  if (TABLAS[nombre]) return /T$/.test(nombre) && variante ? 'extension' : 'estandar'
  if (variante) {
    const s = variante.sufijo
    if (s === 'O' || /^(BK|OLD|FIX|TEM|TMP|BAK)/.test(s) || /\d{3,}/.test(s) || /BK\d*$/.test(s)) return 'respaldo'
    if (/^Z/.test(s) || /Z\d?$/.test(s)) return 'interfaz'
    if (/^T{1,2}\d?$/.test(s)) return 'extension'
    if (/^W/.test(s)) return 'trabajo'
    return 'copia'
  }
  if (!sistema) return /^(BORRAME|Q)/.test(nombre) ? 'respaldo' : 'propia'
  if (/^(5[5-9])/.test(sistema)) return 'propia'
  if (/^9\d/.test(sistema)) return 'tecnica'
  if (/^(F\d{2}UI|F\d{3}UI)/.test(nombre) || /W$/.test(nombre)) return 'trabajo'
  return 'estandar'
}

// Diario, disparadores
const diario = new Map()
for (const esq of resumen.esquemas) for (const r of leer(`diario_${esq.toLowerCase()}`)) diario.set(id(esq, t(r.OBJNAME)), r)
const disparadores = new Map()
for (const r of leer('disparadores')) {
  const k = id(r.EVENT_OBJECT_SCHEMA, t(r.EVENT_OBJECT_TABLE))
  disparadores.set(k, [...(disparadores.get(k) ?? []), { nombre: t(r.TRIGGER_NAME), evento: t(r.EVENT_MANIPULATION), momento: t(r.ACTION_TIMING) }])
}

// XSALE: qué orquestación lee cada tabla (del mapa de la Fase A, si está a mano)
const xsale = new Map()
const mapaXsale = path.join(base, '..', 'MAPA_TABLAS.md')
if (existsSync(mapaXsale)) {
  for (const m of readFileSync(mapaXsale, 'utf8').matchAll(/^\| \d+ \| ([^|(`]+?)\s*(?:\(`[^`]+`\))?\s*\| (F[0-9A-Z]+) /gm)) xsale.set(m[2], m[1].trim())
}

// Columnas
const columnasPor = new Map()
for (const r of leer('columnas')) {
  const k = id(r.TABLE_SCHEMA, t(r.TABLE_NAME))
  if (!columnasPor.has(k)) columnasPor.set(k, [])
  columnasPor.get(k).push(r)
}
for (const l of columnasPor.values()) l.sort((a, b) => num(a.ORDINAL_POSITION) - num(b.ORDINAL_POSITION))

/** Prefijo de columnas de la tabla (las 2 letras de JD: SD de F4211, AB de F0101), si lo hay. */
function prefijoDe(cols) {
  const c = new Map()
  for (const x of cols) c.set(x.COLUMN_NAME.slice(0, 2), (c.get(x.COLUMN_NAME.slice(0, 2)) ?? 0) + 1)
  const [p, n] = [...c.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
  return n >= Math.max(2, cols.length * 0.6) ? p : ''
}

// Claves e índices
const pk = new Map()
for (const r of leer('claves').filter((r) => r.CONSTRAINT_TYPE === 'PRIMARY KEY').sort((a, b) => num(a.ORDINAL_POSITION) - num(b.ORDINAL_POSITION))) {
  const k = id(r.TABLE_SCHEMA, t(r.TABLE_NAME))
  pk.set(k, [...(pk.get(k) ?? []), t(r.COLUMN_NAME)])
}
const colsIndice = new Map()
for (const r of leer('indices_columnas').sort((a, b) => num(a.ORDINAL_POSITION) - num(b.ORDINAL_POSITION))) {
  const k = id(r.INDEX_SCHEMA, t(r.INDEX_NAME))
  colsIndice.set(k, [...(colsIndice.get(k) ?? []), t(r.COLUMN_NAME)])
}
const indices = new Map()
for (const r of leer('indices')) {
  const k = id(r.TABLE_SCHEMA, t(r.TABLE_NAME))
  indices.set(k, [...(indices.get(k) ?? []), { n: t(r.INDEX_NAME), u: r.IS_UNIQUE === 'U' || r.IS_UNIQUE === 'P', c: colsIndice.get(id(r.INDEX_SCHEMA, t(r.INDEX_NAME))) ?? [] }])
}

// Vistas
const vistaDef = new Map(leer('vistas').map((r) => [id(r.TABLE_SCHEMA, t(r.TABLE_NAME)), r.VIEW_DEFINITION]))
const vistaUsa = new Map()
for (const r of leer('vistas_dependencias')) {
  const k = id(r.VIEW_SCHEMA, t(r.VIEW_NAME))
  vistaUsa.set(k, [...(vistaUsa.get(k) ?? []), id(r.OBJECT_SCHEMA, t(r.OBJECT_NAME))])
}

// ── Armar cada tabla ───────────────────────────────────────────────────────────────────────────────────────
// El nombre oficial de cada objeto en JD (F9860, leído por el AIS con extraer-descripciones.mjs): la única
// descripción que tienen las tablas propias
const oficial = new Map(leer('objetos_jd').map((r) => [r.OBNM, r.MD]))

const tablas = []
const detalle = {} // id → columnas e índices (solo de las que tienen datos o son vistas)
for (const r of crudas) {
  const nombre = t(r.TABLE_NAME)
  const k = id(r.TABLE_SCHEMA, nombre)
  const sistema = sistemaDe(nombre)
  const variante = baseDe(r.TABLE_SCHEMA, nombre)
  const clase = claseDe(r, nombre, sistema, variante)
  const filas = num(r.NUMBER_ROWS)
  const cols = columnasPor.get(k) ?? []
  const prefijo = prefijoDe(cols)
  const itemDe = (c) => (prefijo && c.startsWith(prefijo) ? c.slice(2) : c)
  const dj = diario.get(k)
  const conocida = TABLAS[nombre]
  const nombreJd = oficial.get(nombre) || null
  let descripcion = conocida?.d ?? null
  let origen = conocida ? 'conocida' : null
  // Las copias se explican mejor por su tabla base (abajo); las demás, con el nombre que les dieron en JD
  if (!descripcion && nombreJd && !variante) {
    descripcion = nombreJd
    origen = 'jd'
  }
  if (!descripcion && variante) {
    const b = TABLAS[variante.base]?.d
    const tipo = { interfaz: 'Interfaz (Z)', extension: 'Extensión (tag)', respaldo: 'Respaldo o copia antigua', trabajo: 'Tabla de trabajo', copia: 'Copia o variante' }[clase] ?? 'Variante'
    descripcion = `${tipo} de ${variante.base}${b ? ` — ${b.charAt(0).toLowerCase()}${b.slice(1)}` : '.'}`
    origen = 'inferida'
  }
  if (!descripcion && clase === 'propia') {
    const m = /^F5[5-9](V?\d{2}[A-Z]?\d*)/.exec(nombre)
    const parecida = m && ['F' + m[1], 'F' + m[1].slice(0, -1)].find((x) => TABLAS[x])
    descripcion = parecida ? `Tabla propia de Iberia, emparentada con ${parecida} (${TABLAS[parecida].d.charAt(0).toLowerCase()}${TABLAS[parecida].d.slice(1)})` : null
    if (descripcion) origen = 'inferida'
  }
  const fila = {
    id: k,
    nombre,
    esquema: r.TABLE_SCHEMA,
    tipo: r.TABLE_TYPE,
    sistema,
    clase,
    base: variante?.base ?? null,
    descripcion,
    origen,
    oficial: nombreJd,
    clave: !!conocida?.clave,
    sensible: !!sistema && SENSIBLES.has(sistema),
    filas,
    bytes: num(r.DATA_SIZE),
    cambio: r.LAST_CHANGE_TIMESTAMP ? r.LAST_CHANGE_TIMESTAMP.slice(0, 19) : null,
    columnas: cols.length,
    prefijo,
    pk: (pk.get(k) ?? []).map((c) => ({ c, i: itemDe(c) })),
    diario: dj ? { activo: dj.JOURNALED === 'YES', nombre: dj.JOURNAL_NAME ? `${dj.JOURNAL_LIBRARY}/${dj.JOURNAL_NAME}` : null, uso: dj.LAST_USED_TIMESTAMP?.slice(0, 10) ?? null } : null,
    disparadores: disparadores.get(k) ?? [],
    xsale: xsale.get(nombre) ?? null,
  }
  tablas.push(fila)

  const conDetalle = (filas ?? 0) > 0 || r.TABLE_TYPE === 'V' || conocida
  const auditoria = /^(USER|PID|JOBN|UPMJ|UPMT|TDAY|UKID|MKEY|ENTJ|TORG|CRTU|CRTJ|CRTT|WRKSTNID|UPDT)$/
  // Los campos principales, para las que no tienen descripción o solo un nombre corto puesto en JD
  if (!fila.descripcion || fila.origen === 'jd') {
    const claves = new Set(fila.pk.map((p) => p.c))
    fila.pista = cols
      .filter((c) => !claves.has(c.COLUMN_NAME) && !auditoria.test(itemDe(c.COLUMN_NAME)))
      .slice(0, 6)
      .map((c) => nombreEs.get(itemDe(c.COLUMN_NAME)) ?? nombreEn.get(itemDe(c.COLUMN_NAME)) ?? c.COLUMN_NAME)
  }
  // Las que alimentan a la app de ventas se explican por lo que son para ella
  if (fila.xsale && fila.origen !== 'conocida') {
    const campos = [...new Set(fila.pista ?? [])].slice(0, 5)
    fila.descripcion =
      `Lista «${fila.xsale}» que baja la app de ventas${nombreJd ? ` («${nombreJd}» en JD)` : ''}` +
      (campos.length ? `: ${campos.map((c) => c.charAt(0).toLowerCase() + c.slice(1)).join(', ')}.` : '.')
    fila.origen = 'uso'
  }
  if (!conDetalle) continue
  detalle[k] = {
    columnas: cols.map((c) => {
      const item = itemDe(c.COLUMN_NAME)
      const s = specs.get(item)
      const regla = s && t(s.FRERUL)
      return [
        c.COLUMN_NAME,
        item,
        nombreSys.get(`${item}|${sistema}`) ?? nombreEs.get(item) ?? nombreEn.get(item) ?? t(c.COLUMN_TEXT) ?? '',
        `${c.DATA_TYPE}${c.LENGTH ? `(${c.LENGTH}${num(c.NUMERIC_SCALE) ? `,${c.NUMERIC_SCALE}` : ''})` : ''}`,
        s && /^DATE/.test(t(s.FRCLAS)) ? 'fecha' : s && num(s.FRCDEC) > 0 && /DEC|NUM/.test(c.DATA_TYPE) && !num(c.NUMERIC_SCALE) ? `dec${num(s.FRCDEC)}` : '',
        regla === 'UDC' ? `udc:${t(s.FRERO1)}/${t(s.FRERO2)}` : regla === 'FILE' ? `tabla:${t(s.FRERO1)}` : '',
      ]
    }),
    indices: indices.get(k) ?? [],
    vista: vistaDef.get(k) ?? null,
  }
}
const porId = new Map(tablas.map((x) => [x.id, x]))

// ── Dependencias ──────────────────────────────────────────────────────────────────────────────────────────
const relaciones = []
const yaEsta = new Set()
const agregar = (rel) => {
  const k = `${rel.de}>${rel.a}>${rel.cols.map((c) => c.join('=')).join(',')}`
  if (yaEsta.has(k) || rel.de === rel.a) return
  yaEsta.add(k)
  relaciones.push(rel)
}
/** Resuelve un nombre de tabla (o archivo lógico de JD, como F0101LA) a su id, prefiriendo PRODDTA. */
function resolver(nombre, preferido = 'PRODDTA') {
  for (let i = nombre.length; i >= 4; i--) {
    const ids = porNombre.get(nombre.slice(0, i))
    if (ids) return ids.find((x) => x.startsWith(preferido)) ?? ids[0]
  }
  return null
}
const colDeItem = (tid, item) => {
  const tb = porId.get(tid)
  const cols = detalle[tid]?.columnas ?? []
  return cols.find((c) => c[1] === item)?.[0] ?? (tb?.prefijo ? tb.prefijo + item : item)
}

// 1. Vistas
for (const [v, usa] of vistaUsa) for (const o of usa) if (porId.has(o)) agregar({ de: v, a: o, cols: [], tipo: 'vista', confianza: 'alta', d: 'La vista lee de esta tabla.' })

// 2. Diccionario (regla de edición FILE: el campo se valida contra esa tabla)
const pkItems = new Map(tablas.map((x) => [x.id, x.pk.map((p) => p.i)]))
for (const [tid, d] of Object.entries(detalle)) {
  for (const c of d.columnas) {
    if (!c[5].startsWith('tabla:')) continue
    const destino = resolver(c[5].slice(6))
    if (!destino || destino === tid) continue
    const pkd = pkItems.get(destino) ?? []
    const colA = pkd.length === 1 ? porId.get(destino).pk[0].c : colDeItem(destino, ALIAS[c[1]] ?? c[1])
    agregar({ de: tid, a: destino, cols: [[c[0], colA]], tipo: 'diccionario', confianza: 'alta', d: `JD valida ${c[0]} (${c[2]}) contra ${nombresDe.get(destino)}.` })
  }
}

// 3. Conocidas
for (const r of RELACIONES) {
  const de = resolver(r.de)
  const a = resolver(r.a)
  if (!de || !a || !detalle[de]) continue
  const cols = r.por.map(([x, y]) => [colDeItem(de, x), colDeItem(a, y)])
  const existe = detalle[de].columnas.map((c) => c[0])
  if (!cols.every(([x]) => existe.includes(x))) continue
  // Si la inferencia ya la tenía, se le pone la explicación; si no, se agrega.
  agregar({ de, a, cols, tipo: 'conocida', confianza: 'alta', d: r.d })
}

// 4. Por clave: la tabla tiene todos los ítems de la clave primaria de otra
const AUDITORIA = new Set(['USER', 'PID', 'JOBN', 'UPMJ', 'UPMT', 'TDAY', 'ICU', 'ICUT', 'UKID', 'EDUS', 'EDBT', 'EDTN', 'EDLN'])
const maestros = tablas.filter((x) => x.pk.length && x.tipo !== 'V' && ['estandar', 'propia'].includes(x.clase) && ((x.filas ?? 0) > 0 || TABLAS[x.nombre]))
const porFirma = new Map()
for (const m of maestros) {
  const items = m.pk.map((p) => p.i)
  // Una clave hecha solo de campos genéricos, o con campos de auditoría (usuario, programa, fecha de cambio), no
  // identifica a un maestro: relacionar por ella solo mete ruido.
  if (items.every((i) => GENERICOS.has(i)) || items.some((i) => AUDITORIA.has(i))) continue
  if (items.length > 5) continue
  const f = [...items].sort().join('+')
  porFirma.set(f, [...(porFirma.get(f) ?? []), m])
}
// Un maestro por firma: el conocido, o los dos con más filas
const CANONICO = { AN8: 'F0101', ITM: 'F4101', MCU: 'F0006', CO: 'F0010', AID: 'F0901', CRCD: 'F0013', PTC: 'F0014' }
for (const [f, lista] of porFirma) {
  const canon = CANONICO[f] && lista.find((m) => m.nombre === CANONICO[f])
  porFirma.set(f, canon ? [canon] : lista.sort((a, b) => Number(!!TABLAS[b.nombre]) - Number(!!TABLAS[a.nombre]) || (b.filas ?? 0) - (a.filas ?? 0)).slice(0, 2))
}
for (const [tid, d] of Object.entries(detalle)) {
  const tb = porId.get(tid)
  if (tb.clase === 'tecnica') continue
  const items = new Map() // ítem → [columnas]
  for (const c of d.columnas) {
    for (const it of new Set([c[1], ALIAS[c[1]]].filter(Boolean))) items.set(it, [...(items.get(it) ?? []), c[0]])
  }
  const propiaFirma = [...(pkItems.get(tid) ?? [])].sort().join('+')
  for (const [f, ms] of porFirma) {
    const req = f.split('+')
    if (!req.every((i) => items.has(i))) continue
    if (f === propiaFirma) continue // misma clave: es su gemela, no su padre
    const pkPropia = new Set(pkItems.get(tid) ?? [])
    const esDetalle = req.length > 1 && req.every((i) => pkPropia.has(i))
    for (const m of ms) {
      if (m.id === tid) continue
      if (req.length === 1) {
        // Una relación por cada columna que apunta (AN8 y SHAN van a F0101 por separado)
        for (const col of items.get(req[0])) agregar({ de: tid, a: m.id, cols: [[col, m.pk[0].c]], tipo: 'clave', confianza: ms.length > 1 ? 'media' : 'alta' })
      } else {
        const cols = m.pk.map((p) => [items.get(p.i).find((c) => c.slice(2) === p.i || c === p.i) ?? items.get(p.i)[0], p.c])
        agregar({ de: tid, a: m.id, cols, tipo: esDetalle ? 'detalle' : 'clave', confianza: ms.length > 1 ? 'media' : 'alta' })
      }
    }
  }
}
// La explicación de una conocida pisa a la de clave si son la misma relación
const conocidas = new Map(relaciones.filter((r) => r.tipo === 'conocida').map((r) => [`${r.de}>${r.a}>${r.cols.map((c) => c.join('=')).join(',')}`, r]))
for (const r of relaciones) {
  if (r.tipo === 'conocida') continue
  const k = `${r.de}>${r.a}>${r.cols.map((c) => c.join('=')).join(',')}`
  if (conocidas.has(k)) r.duplicada = true
}

// 5. Variantes
for (const x of tablas) if (x.base) {
  const b = resolver(x.base, x.esquema)
  if (b) agregar({ de: x.id, a: b, cols: [], tipo: 'copia', confianza: 'alta', d: `Variante de ${x.base} (${x.clase}).` })
}

const finales = relaciones.filter((r) => !r.duplicada)
const salientes = new Map()
const entrantes = new Map()
for (const r of finales) {
  salientes.set(r.de, (salientes.get(r.de) ?? 0) + 1)
  entrantes.set(r.a, (entrantes.get(r.a) ?? 0) + 1)
}
for (const x of tablas) {
  x.salen = salientes.get(x.id) ?? 0
  x.entran = entrantes.get(x.id) ?? 0
}

// ── Módulos ───────────────────────────────────────────────────────────────────────────────────────────────
const modulos = {}
for (const x of tablas) {
  const s = x.sistema ?? 'otros'
  const m = (modulos[s] ??= {
    codigo: s,
    nombre: SISTEMAS[s]?.nombre ?? (s === 'otros' ? 'Fuera de la nomenclatura de JD' : sistemasJd.get(s) ?? `Sistema ${s}`),
    nombre_jd: sistemasJd.get(s) ?? null,
    area: SISTEMAS[s]?.area ?? (s === 'otros' ? 'Otros' : /^5[5-9]/.test(s) ? 'Propio de Iberia' : 'Otros'),
    para: SISTEMAS[s]?.para ?? null,
    sensible: SENSIBLES.has(s),
    tablas: 0,
    con_datos: 0,
    filas: 0,
    bytes: 0,
  })
  m.tablas++
  if ((x.filas ?? 0) > 0) m.con_datos++
  m.filas += x.filas ?? 0
  m.bytes += x.bytes ?? 0
}

// Con qué permisos se leyó (sale de la extracción, no se escribe en el código: el repositorio es público)
const privilegios = leer('privilegios')
const escritura = privilegios.filter((r) => ['INSERT', 'UPDATE', 'DELETE', 'ALTER'].includes(r.PRIVILEGE_TYPE))
const seguridad = {
  usuario: leer('sesion')[0]?.USUARIO ?? null,
  escribe: escritura.length > 0,
  quien_escribe: [...new Set(escritura.map((r) => r.GRANTEE))],
  tablas_que_escribe: [...new Set(escritura.map((r) => `${r.TABLE_SCHEMA}.${r.TABLE_NAME}`))],
  catalogo_objetos: leer('acceso_catalogo').some((r) => r.OBJECT_AUTHORITY === '*EXCLUDE') ? 'sin_acceso' : 'con_acceso',
}

// Las orquestaciones del Orchestrator (si hay una extracción de extraer-orquestaciones.mjs)
const orquestaciones = armarOrquestaciones({ base, resolver, detalle, nombreEn, oficial })

const mapa = {
  version: 1,
  seguridad,
  orquestaciones,
  armado: new Date().toISOString(),
  extraccion: { carpeta: path.basename(entrada), inicio: resumen.inicio, fin: resumen.fin, esquemas: resumen.esquemas, diccionario: resumen.diccionario, consultas: resumen.consultas },
  modulos: Object.values(modulos).sort((a, b) => b.filas - a.filas),
  tablas,
  detalle,
  relaciones: finales,
  udc: Object.fromEntries([...new Set(Object.values(detalle).flatMap((d) => d.columnas.map((c) => c[5]).filter((v) => v.startsWith('udc:')).map((v) => v.slice(4))))].map((k) => [k, udc.get(k) ?? null])),
}
const destino = path.join(base, 'mapa.json')
writeFileSync(destino, JSON.stringify(mapa))
const porTipo = finales.reduce((o, r) => ((o[r.tipo] = (o[r.tipo] ?? 0) + 1), o), {})
console.log(`✓ ${tablas.length} tablas (${tablas.filter((x) => (x.filas ?? 0) > 0).length} con datos), ${Object.keys(detalle).length} con esquema completo`)
console.log(`✓ ${finales.length} dependencias:`, porTipo)
if (orquestaciones) console.log(`✓ ${orquestaciones.lista.length} orquestaciones (${orquestaciones.lista.filter((o) => o.direccion === 'entra').length} graban en JD)`)
console.log(`✓ ${destino} (${(statSync(destino).size / 1048576).toFixed(1)} MB)`)
