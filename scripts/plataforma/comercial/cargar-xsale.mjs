/**
 * Comercial · carga los maestros desde la extracción de XSale (las listas que el ejecutable de XSale pide al
 * Orchestrator de JD), mientras el espejo de JD no existe. Solo PRUEBAS.
 *
 *   node --env-file=.env.local scripts/plataforma/comercial/cargar-xsale.mjs --dir <carpeta>            # revisa
 *   node --env-file=.env.local scripts/plataforma/comercial/cargar-xsale.mjs --dir <carpeta> --cargar   # escribe
 *
 * `<carpeta>` es la de la extracción (la `JDE_DATOS_DIR` del PR #2): un JSON por orquestación en `json/`
 * (`NN_ORCH_ListCustomer.json`…). Vive fuera del repositorio: son datos comerciales de Iberia.
 *
 * Qué toma (claves confirmadas en el catálogo del PR #2, `lib/jde.ts` de la rama `jde-visor`):
 *   Class1 → marca · Class2 → línea · Product (+ ProductUnit) → artículo
 *   LoginVendedores → asesores (solo para nombrar; no crea fichas del padrón) · Territory → distrito · Route → zona
 *   Customer → cliente y su punto de venta · CustomerPrice → la ruta de cada cliente (zona) y su lista de precio
 * Todo entra con `origen = 'xsale'`: ⚠️ la extracción del 11-nov salió del ambiente de pruebas de JD (TESTDTA).
 *
 * Lo que el catálogo no confirma (día de visita y frecuencia, dirección, coordenadas, nombres exactos de columnas
 * fuera de las claves) se resuelve leyendo la extracción: el modo revisar lista las columnas de cada archivo y dice
 * cuáles no usa, para cerrar el mapeo con los datos delante y no a ciegas.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const args = process.argv.slice(2)
const DIR = args.includes('--dir') ? args[args.indexOf('--dir') + 1] : process.env.JDE_DATOS_DIR
const CARGAR = args.includes('--cargar')
if (!DIR) throw new Error('Falta --dir <carpeta de la extracción> (o JDE_DATOS_DIR)')
const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
if (!URL_SUPA || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Solo pruebas: faltan las SUPABASE_PRUEBAS_*')
const sb = createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })

const idDe = (texto) => {
  const h = crypto.createHash('sha256').update(`xsale:${texto}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}
/** Los códigos llegan rellenos de espacios y a veces como número: todo es texto recortado. */
const txt = (v) => (v === null || v === undefined ? null : String(v).trim() || null)
const claveDe = (v) => txt(v)?.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || null

function leer(origen) {
  const carpeta = path.join(DIR, 'json')
  const archivo = fs.existsSync(carpeta) && fs.readdirSync(carpeta).find((a) => a.replace(/^\d+_ORCH_(List)?/, '').replace(/\.json$/, '') === origen)
  if (!archivo) return null
  const crudo = JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8').replace(/^﻿/, ''))
  return Array.isArray(crudo) ? crudo : crudo ? [crudo] : []
}

// Columnas que usa este cargador por archivo: el resto se reporta.
const USA = {
  Class1: ['cl1Code', 'cl1Name'],
  Class2: ['cl2Code', 'cl2Name', 'cl1Code'],
  Product: ['proCode', 'proName', 'untCode', 'cl2Code'],
  ProductUnit: ['proCode', 'untCode', 'pruDivideBy'],
  LoginVendedores: ['lgnCode', 'lgnName'],
  Territory: ['tryCode', 'tryName', 'lgnCode'],
  Route: ['rotCode', 'rotName', 'lgnCode', 'tryCode'],
  Customer: ['cusCode', 'cusName', 'tp1Code', 'tp2Code', 'conCode'],
  CustomerPrice: ['cusCode', 'rotCode', 'prcCode'],
}
const datos = {}
console.log(`Extracción en ${DIR}`)
for (const [origen, usadas] of Object.entries(USA)) {
  const filas = leer(origen)
  datos[origen] = filas ?? []
  if (!filas) {
    console.log(`  ✖ ${origen}: no está`)
    continue
  }
  const columnas = filas[0] ? Object.keys(filas[0]) : []
  const faltan = usadas.filter((c) => !columnas.includes(c))
  const sobran = columnas.filter((c) => !usadas.includes(c))
  console.log(`  · ${origen}: ${filas.length} filas${faltan.length ? ` · ✖ faltan ${faltan.join(', ')}` : ''}`)
  if (sobran.length) console.log(`      sin usar: ${sobran.join(', ')}`)
}
if (!CARGAR) {
  console.log('\nRevisión, sin escribir. Con --cargar, escribe en pruebas.')
  process.exit(0)
}

async function subir(esquema, tabla, filas, que) {
  for (let i = 0; i < filas.length; i += 500) {
    const { error } = await sb.schema(esquema).from(tabla).upsert(filas.slice(i, i + 500), { onConflict: 'id' })
    if (error) throw new Error(`${que}: ${error.message}`)
  }
  console.log(`  ✓ ${que}: ${filas.length}`)
}
const hoy = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)
const vig = `[${hoy},)`

// Marcas y líneas: se empatan con las semillas por nombre (Iberia, Olympia, Granco ya existen).
const { data: marcasHoy } = await sb.schema('nucleo').from('marca').select('id, clave, nombre')
const marcaPorNombre = new Map((marcasHoy ?? []).map((m) => [claveDe(m.nombre), m.id]))
const marcas = datos.Class1.filter((m) => !marcaPorNombre.has(claveDe(m.cl1Name))).map((m) => ({ id: idDe(`marca:${txt(m.cl1Code)}`), clave: `xs_${claveDe(m.cl1Code)}`, nombre: txt(m.cl1Name), propia: true }))
await subir('nucleo', 'marca', marcas, 'marcas nuevas')
const marcaDe = (cl1) => {
  const m = datos.Class1.find((x) => txt(x.cl1Code) === txt(cl1))
  return m ? (marcaPorNombre.get(claveDe(m.cl1Name)) ?? idDe(`marca:${txt(cl1)}`)) : null
}
const lineas = datos.Class2.filter((l) => marcaDe(l.cl1Code)).map((l) => ({ id: idDe(`linea:${txt(l.cl2Code)}`), marca_id: marcaDe(l.cl1Code), clave: `xs_${claveDe(l.cl2Code)}`, nombre: txt(l.cl2Name) }))
await subir('nucleo', 'linea', lineas, 'líneas')
const lineaDe = new Map(lineas.map((l) => [l.id, l]))
const factor = new Map(datos.ProductUnit.filter((u) => Number(u.pruDivideBy) > 0).map((u) => [txt(u.proCode), Number(u.pruDivideBy)]))
await subir(
  'nucleo',
  'articulo',
  datos.Product.map((p) => {
    const linea = lineaDe.get(idDe(`linea:${txt(p.cl2Code)}`))
    return { id: idDe(`articulo:${txt(p.proCode)}`), litm: txt(p.proCode), nombre: txt(p.proName), unidad_venta: txt(p.untCode) ?? 'CJ', factor_venta: factor.get(txt(p.proCode)) ?? null, linea_id: linea?.id ?? null, marca_id: linea?.marca_id ?? null, origen: 'xsale' }
  }),
  'artículos',
)

// Estructura: una región «XSale», un distrito por territorio y una zona por ruta (la modalidad por confirmar: maletín).
const region = { id: idDe('region'), tipo: 'region', codigo: 'XS', nombre: 'XSale (extracción)', vigencia: vig }
await subir('comercial', 'nodo_venta', [region], 'región')
await subir('comercial', 'nodo_venta', datos.Territory.map((t) => ({ id: idDe(`distrito:${txt(t.tryCode)}`), tipo: 'distrito', codigo: `T${txt(t.tryCode)}`, nombre: txt(t.tryName), padre_id: region.id, vigencia: vig })), 'distritos (territorios)')
await subir(
  'comercial',
  'nodo_venta',
  datos.Route.filter((r) => txt(r.tryCode)).map((r) => ({ id: idDe(`zona:${txt(r.rotCode)}`), tipo: 'zona', codigo: txt(r.rotCode), nombre: txt(r.rotName) ?? txt(r.rotCode), padre_id: idDe(`distrito:${txt(r.tryCode)}`), modalidad: 'maletin', vigencia: vig })),
  'zonas (rutas)',
)

// Clientes con un punto de venta cada uno (el ship-to llega con el espejo).
await subir(
  'nucleo',
  'cliente',
  datos.Customer.map((c) => ({ id: idDe(`cliente:${txt(c.cusCode)}`), an8: Number(txt(c.cusCode)) || null, nombre: txt(c.cusName), origen: 'xsale' })),
  'clientes',
)
await subir(
  'nucleo',
  'punto_venta',
  datos.Customer.map((c) => ({ id: idDe(`punto:${txt(c.cusCode)}`), cliente_id: idDe(`cliente:${txt(c.cusCode)}`), nombre: txt(c.cusName), origen: 'xsale' })),
  'puntos de venta',
)
// La ruta de cada cliente: el día de visita no está confirmado en el catálogo; hasta mapearlo, lunes.
const rutas = datos.CustomerPrice.filter((r) => txt(r.rotCode) && datos.Route.some((x) => txt(x.rotCode) === txt(r.rotCode)))
await subir(
  'comercial',
  'ruta_cliente',
  rutas.map((r) => ({ id: idDe(`ruta:${txt(r.cusCode)}`), punto_venta_id: idDe(`punto:${txt(r.cusCode)}`), zona_id: idDe(`zona:${txt(r.rotCode)}`), dia_semana: 1, frecuencia: 'semanal', vigencia: vig, origen: 'xsale' })),
  'rutas (día por mapear)',
)
console.log('✓ Cargado en pruebas. ⚠️ Extracción del ambiente de pruebas de JD; el día de visita queda en lunes hasta mapearlo.')
