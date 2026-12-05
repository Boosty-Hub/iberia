/**
 * Comercial · F0: carga las semillas del dominio comercial y, en pruebas, un territorio de demostración.
 *
 *   node --env-file=.env.local scripts/plataforma/comercial/sembrar-comercial.mjs [--demo] [--revisar]
 *   node --env-file=.env.local scripts/plataforma/comercial/sembrar-comercial.mjs --limpiar   # borra lo «(demo)»
 *   … --destino produccion --confirmo                                                        # solo semillas, nunca demo
 *
 * - **Semillas** (`plataforma/semillas/comercial.json`, fuera de git: NDA): marcas, líneas y los artículos conocidos.
 *   Idempotente por clave; no pisa lo que se corrigió en la plataforma (solo inserta lo que falta).
 * - **`--demo`** (solo pruebas): una región, un distrito y cinco zonas ficticias (códigos 9xx), tres asesores de
 *   demostración, ~40 clientes con sus puntos de venta en barrios de Caracas, rutas por día, artículos por línea,
 *   competencia, portafolio y metas del anaquel. Todo con `origen = 'demo'` o «(demo)» en el nombre, e ids
 *   deterministas: volver a correrlo no duplica.
 *
 * Nada de esto toca JD ni el AS400. Cuando llegue el espejo (o la extracción de XSale), los maestros de JD entran por
 * su propio cargador y lo de demostración se borra con `--limpiar`.
 */
import fs from 'node:fs'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const args = process.argv.slice(2)
const REVISAR = args.includes('--revisar')
const DEMO = args.includes('--demo')
const LIMPIAR = args.includes('--limpiar')
const destino = args.includes('--destino') ? args[args.indexOf('--destino') + 1] : 'pruebas'
if (destino === 'produccion' && !args.includes('--confirmo')) throw new Error('Producción pide --confirmo.')
if (destino === 'produccion' && (DEMO || LIMPIAR)) throw new Error('Lo de demostración vive solo en pruebas.')
const env = process.env
const url = destino === 'produccion' ? env.NEXT_PUBLIC_SUPABASE_URL : env.SUPABASE_PRUEBAS_URL
const clave = destino === 'produccion' ? env.SUPABASE_SECRET_KEY : env.SUPABASE_PRUEBAS_SECRET_KEY
if (!url || !clave) throw new Error(`Faltan las variables de Supabase de ${destino}`)
if (destino === 'pruebas' && url === env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('SUPABASE_PRUEBAS_URL es producción')
const sb = createClient(url, clave, { auth: { persistSession: false } })
const nucleo = sb.schema('nucleo')
const com = sb.schema('comercial')

/** uuid determinista (forma v4) a partir de un texto: las corridas repetidas apuntan a la misma fila. */
const idDe = (texto) => {
  const h = crypto.createHash('sha256').update(`comercial-demo:${texto}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}
const hecho = (error, que) => {
  if (error) throw new Error(`${que}: ${error.message}`)
}
async function upsert(esquema, tabla, filas, onConflict, que) {
  if (!filas.length) return
  if (REVISAR) return console.log(`  · ${que}: ${filas.length} (revisar: no se escribe)`)
  for (let i = 0; i < filas.length; i += 500) {
    const { error } = await sb.schema(esquema).from(tabla).upsert(filas.slice(i, i + 500), { onConflict, ignoreDuplicates: true })
    hecho(error, que)
  }
  console.log(`  ✓ ${que}: ${filas.length}`)
}

// ── Limpiar lo de demostración ─────────────────────────────────────────────
if (LIMPIAR) {
  const { data: zonas } = await com.from('nodo_venta').select('id').like('nombre', '%(demo)%')
  const ids = (zonas ?? []).map((z) => z.id)
  const { data: pvs } = await nucleo.from('punto_venta').select('id').eq('origen', 'demo')
  const pvIds = (pvs ?? []).map((p) => p.id)
  if (pvIds.length) {
    const { data: vis } = await com.from('visita').select('id').in('punto_venta_id', pvIds)
    if (vis?.length) hecho((await com.from('visita').delete().in('id', vis.map((v) => v.id))).error, 'visitas')
    hecho((await com.from('ruta_cliente').delete().in('punto_venta_id', pvIds)).error, 'rutas')
  }
  if (ids.length) hecho((await com.from('asignacion').delete().in('nodo_id', ids)).error, 'asignaciones')
  const { data: artDemo } = await nucleo.from('articulo').select('id').eq('origen', 'demo')
  if (artDemo?.length) hecho((await com.from('portafolio').delete().in('articulo_id', artDemo.map((a) => a.id))).error, 'portafolio')
  // Las metas de demostración tienen ids deterministas (canal × línea).
  const { data: lin } = await nucleo.from('linea').select('clave')
  const metas = ['independiente', 'abasto', 'cuenta_clave'].flatMap((canal) => (lin ?? []).map((l) => idDe(`meta:${canal}:${l.clave}`)))
  if (metas.length) hecho((await com.from('meta_anaquel').delete().in('id', metas)).error, 'metas')
  hecho((await com.from('articulo_competencia').delete().like('marca', '%(demo)%')).error, 'competencia')
  hecho((await nucleo.from('cliente_contacto').delete().like('nombre', '%(demo)%')).error, 'contactos')
  hecho((await nucleo.from('punto_venta').delete().eq('origen', 'demo')).error, 'puntos de venta')
  hecho((await nucleo.from('cliente').delete().eq('origen', 'demo')).error, 'clientes')
  hecho((await nucleo.from('articulo').delete().eq('origen', 'demo')).error, 'artículos')
  // Los nodos: primero zonas, después distritos, al final regiones.
  for (const tipo of ['zona', 'distrito', 'region']) hecho((await com.from('nodo_venta').delete().eq('tipo', tipo).like('nombre', '%(demo)%')).error, `nodos ${tipo}`)
  hecho((await sb.from('empleados').delete().like('nombre_completo', '%(demo)%').is('perfil_id', null)).error, 'asesores demo')
  console.log('✓ Lo de demostración quedó borrado.')
  process.exit(0)
}

// ── Semillas ───────────────────────────────────────────────────────────────
const ruta = 'plataforma/semillas/comercial.json'
if (!fs.existsSync(ruta)) throw new Error(`No está ${ruta} (fuera de git).`)
const semillas = JSON.parse(fs.readFileSync(ruta, 'utf8'))
console.log(`Semillas comerciales → ${destino}`)
await upsert('nucleo', 'marca', semillas.marcas.map((m) => ({ id: idDe(`marca:${m.clave}`), ...m })), 'clave', 'marcas')
const { data: marcas } = await nucleo.from('marca').select('id, clave')
const marcaPor = new Map((marcas ?? []).map((m) => [m.clave, m.id]))
await upsert(
  'nucleo',
  'linea',
  semillas.lineas.map((l) => ({ id: idDe(`linea:${l.marca}:${l.clave}`), marca_id: marcaPor.get(l.marca), clave: l.clave, nombre: l.nombre, orden: l.orden })),
  'marca_id,clave',
  'líneas',
)
const { data: lineas } = await nucleo.from('linea').select('id, clave, marca_id, nombre')
const lineaPor = new Map((lineas ?? []).map((l) => [l.clave, l]))
await upsert(
  'nucleo',
  'articulo',
  (semillas.articulos ?? []).map((a) => {
    const l = lineaPor.get(a.linea)
    return { id: idDe(`articulo:${a.litm}`), litm: a.litm, nombre: a.nombre, presentacion: a.presentacion, unidad_venta: a.unidad_venta, unidad_inventario: a.unidad_inventario, factor_venta: a.factor_venta, linea_id: l?.id, marca_id: l?.marca_id, origen: a.origen ?? 'plataforma' }
  }),
  'litm',
  'artículos conocidos',
)
if (!DEMO) process.exit(0)

// ── Territorio de demostración (solo pruebas) ──────────────────────────────
console.log('Territorio de demostración (pruebas)')
const BARRIOS = {
  '901': [['Bello Campo', 10.4975, -66.853], ['Chacao', 10.4935, -66.8565], ['Petare', 10.477, -66.809], ['Palo Verde', 10.487, -66.785], ['Horizonte', 10.4905, -66.8175], ['El Marqués', 10.4885, -66.809], ['La California Norte', 10.489, -66.825], ['Boleíta Norte', 10.495, -66.827], ['Sebucán', 10.5, -66.839], ['Los Dos Caminos', 10.498, -66.833], ['Los Palos Grandes', 10.5, -66.844], ['La Castellana', 10.5005, -66.85]],
  '902': [['Propatria', 10.5135, -66.953], ['La Paz', 10.492, -66.944], ['El Paraíso', 10.488, -66.93], ['San Martín', 10.493, -66.923], ['Quinta Crespo', 10.498, -66.915], ['La Hoyada', 10.5015, -66.911], ['Capitolio', 10.505, -66.915], ['Agua Salud', 10.512, -66.928], ['Pérez Bonalde', 10.51, -66.938], ['Gato Negro', 10.5135, -66.942]],
  '903': [['Santa Mónica', 10.482, -66.89], ['El Valle', 10.463, -66.907], ['Coche', 10.447, -66.92], ['Prado de María', 10.481, -66.906], ['Los Rosales', 10.478, -66.9], ['Jardines del Valle', 10.462, -66.915], ['Las Acacias', 10.483, -66.894], ['Los Chaguaramos', 10.489, -66.887]],
  '920': [['La Yaguara', 10.4805, -66.951], ['Guarenas', 10.4706, -66.613]],
  '930': [['Los Ruices', 10.4955, -66.828], ['La Trinidad', 10.433, -66.869], ['El Cafetal', 10.462, -66.83]],
}
const MODALIDAD = { '901': 'maletin', '902': 'maletin', '903': 'maletin', '920': 'distribuidor', '930': 'entrega_directa' }
const NOMBRE_ZONA = { '901': 'Este (demo)', '902': 'Oeste (demo)', '903': 'Sur (demo)', '920': 'Distribuidores Caracas (demo)', '930': 'Entrega directa Caracas (demo)' }
const hoy = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)
const vig = `[${hoy},)`

const region = { id: idDe('nodo:R9'), tipo: 'region', codigo: 'R9', nombre: 'Región Capital (demo)', vigencia: vig }
const distrito = { id: idDe('nodo:90'), tipo: 'distrito', codigo: '90', nombre: 'Distrito Caracas (demo)', padre_id: region.id, vigencia: vig }
await upsert('comercial', 'nodo_venta', [region], 'id', 'región')
await upsert('comercial', 'nodo_venta', [distrito], 'id', 'distrito')
await upsert(
  'comercial',
  'nodo_venta',
  Object.keys(BARRIOS).map((z) => ({ id: idDe(`nodo:${z}`), tipo: 'zona', codigo: z, nombre: NOMBRE_ZONA[z], padre_id: distrito.id, modalidad: MODALIDAD[z], vigencia: vig })),
  'id',
  'zonas',
)

// Asesores de demostración (sin cuenta; `probar-comercial.mjs` enlaza uno a la cuenta asesor.pruebas).
const ASESORES = [
  ['901', 'María Rodríguez (demo)'],
  ['902', 'José Pérez (demo)'],
  ['903', 'Carmen Silva (demo)'],
  ['90', 'Luis Mendoza (demo)'],
]
await upsert(
  'public',
  'empleados',
  ASESORES.map(([z, n]) => ({ id: idDe(`empleado:${z}`), nombre_completo: n, cargo: z === '90' ? 'Gerente de Territorio Comercial' : 'Asesor Comercial Multicanal', nivel: 'administrativo', tipo_nomina: 'mensual', familia_oficio: 'generico', activo: true })),
  'id',
  'asesores (demo)',
)
await upsert(
  'comercial',
  'asignacion',
  ASESORES.map(([z]) => ({ id: idDe(`asignacion:${z}`), nodo_id: idDe(`nodo:${z}`), empleado_id: idDe(`empleado:${z}`), rol: z === '90' ? 'gerente_territorio' : 'asesor', vigencia: vig })),
  'id',
  'asignaciones',
)

// Clientes, puntos de venta, contactos y rutas.
const TIPOS = ['Abasto', 'Supermercado', 'Bodegón', 'Comercial', 'Inversiones', 'Minimarket']
const CANAL_DE = { '901': 'independiente', '902': 'independiente', '903': 'abasto', '920': 'distribuidor', '930': 'cuenta_clave' }
const clientes = []
const puntos = []
const rutas = []
const contactos = []
let n = 0
for (const [zona, barrios] of Object.entries(BARRIOS)) {
  barrios.forEach(([barrio, lat, lng], i) => {
    n++
    const tipo = zona === '920' ? 'Distribuidora' : zona === '930' ? 'Cadena' : TIPOS[n % TIPOS.length]
    const nombre = `${tipo} ${barrio} (demo)`
    const cid = idDe(`cliente:${zona}:${barrio}`)
    const clase = zona === '930' || i % 4 === 0 ? 'A' : i % 4 === 1 ? 'B' : 'C'
    clientes.push({ id: cid, an8: 9900000 + n, nombre, rif: `J-9${String(n).padStart(7, '0')}-0`, ciudad: 'Caracas', estado_geo: zona === '920' && barrio === 'Guarenas' ? 'Miranda' : 'Distrito Capital', condicion_pago: clase === 'C' ? 'contado' : 'credito', plazo_dias: clase === 'C' ? 0 : clase === 'A' ? 30 : 15, lista_precio: 'LISTAPRECIOBASE', canal: CANAL_DE[zona], clase, origen: 'demo' })
    // Ubicación: la mitad verificada, un cuarto propuesta, el resto sin ubicar (la meta de F0 es 95 %).
    const estado = n % 4 === 0 ? 'sin_ubicar' : n % 4 === 1 ? 'propuesta' : 'verificada'
    const jitter = (k) => ((parseInt(crypto.createHash('md5').update(`${barrio}${k}`).digest('hex').slice(0, 4), 16) / 65535) - 0.5) * 0.004
    const pid = idDe(`punto:${zona}:${barrio}`)
    puntos.push({ id: pid, cliente_id: cid, an8_envio: 9950000 + n, nombre: `${tipo} ${barrio} (demo)`, direccion: `Calle principal de ${barrio}, local ${n}`, ciudad: 'Caracas', estado_geo: 'Distrito Capital', lat: estado === 'sin_ubicar' ? null : lat + jitter('a'), lng: estado === 'sin_ubicar' ? null : lng + jitter('b'), geo_estado: estado, geo_fuente: estado === 'verificada' ? 'asesor' : estado === 'propuesta' ? 'geocodificador' : null, geo_confianza: estado === 'propuesta' ? 0.72 : null, origen: 'demo' })
    const dia = (i % 5) + 1
    const frecuencia = clase === 'A' ? 'semanal' : clase === 'B' ? 'quincenal' : 'mensual'
    rutas.push({ id: idDe(`ruta:${zona}:${barrio}`), punto_venta_id: pid, zona_id: idDe(`nodo:${zona}`), dia_semana: dia, frecuencia, semana_ciclo: frecuencia === 'quincenal' ? 1 + (i % 2) : frecuencia === 'mensual' ? 1 + (i % 4) : null, orden: i + 1, vigencia: vig, origen: 'demo' })
    contactos.push({ id: idDe(`contacto:${zona}:${barrio}`), cliente_id: cid, nombre: `Encargado de ${barrio} (demo)`, cargo: 'Encargado de compras', telefono: '0412-0000000', whatsapp: true, principal: true })
  })
}
await upsert('nucleo', 'cliente', clientes, 'id', 'clientes (demo)')
await upsert('nucleo', 'punto_venta', puntos, 'id', 'puntos de venta (demo)')
await upsert('nucleo', 'cliente_contacto', contactos, 'id', 'contactos (demo)')
await upsert('comercial', 'ruta_cliente', rutas, 'id', 'rutas (demo)')

// Artículos de demostración por línea propia (códigos 99xxxxx).
const articulos = []
let k = 0
for (const l of lineas ?? []) {
  if (l.clave === 'reventa') continue
  for (const [j, pres] of ['12 x 90 g', '24 x 50 g', '6 x 500 g'].entries()) {
    k++
    articulos.push({ id: idDe(`articulo-demo:${l.clave}:${j}`), litm: `99${String(k).padStart(5, '0')}`, nombre: `${l.nombre} · producto ${j + 1} (demo)`, presentacion: pres, linea_id: l.id, marca_id: l.marca_id, unidad_venta: 'CJ', unidad_inventario: 'DO', factor_venta: pres.startsWith('24') ? 2 : 1, origen: 'demo' })
  }
}
await upsert('nucleo', 'articulo', articulos, 'id', 'artículos (demo)')

// K-22 competencia, K-21 portafolio y metas (todo de demostración).
const competencia = []
for (const l of (lineas ?? []).filter((x) => ['adobos', 'cubitos', 'saleros_4oz', 'tradicionales'].includes(x.clave))) {
  for (const [m, fab] of [['Marca A (demo)', 'Fabricante A'], ['Marca B (demo)', 'Fabricante B']]) {
    const eq = articulos.find((a) => a.linea_id === l.id)
    competencia.push({ id: idDe(`competencia:${l.clave}:${m}`), fabricante: fab, marca: m, nombre: `${l.nombre} ${m}`, presentacion: eq?.presentacion, linea_id: l.id, equivalente_id: eq?.id })
  }
}
await upsert('comercial', 'articulo_competencia', competencia, 'id', 'competencia (demo)')
const obligatorios = articulos.filter((_, i) => i % 4 === 0).slice(0, 9)
await upsert(
  'comercial',
  'portafolio',
  ['independiente', 'abasto', 'cuenta_clave'].flatMap((canal) => obligatorios.map((a) => ({ id: idDe(`portafolio:${canal}:${a.id}`), canal, articulo_id: a.id, vigencia: vig }))),
  'id',
  'portafolio (demo)',
)
await upsert(
  'comercial',
  'meta_anaquel',
  ['independiente', 'abasto', 'cuenta_clave'].flatMap((canal) =>
    (lineas ?? []).filter((x) => ['adobos', 'cubitos', 'saleros_4oz', 'tradicionales'].includes(x.clave)).map((l) => ({ id: idDe(`meta:${canal}:${l.clave}`), canal, linea_id: l.id, meta_share: canal === 'cuenta_clave' ? 30 : 35, nivel_objetivo: 'ojos', vigencia: vig })),
  ),
  'id',
  'metas del anaquel (demo)',
)
console.log('✓ Listo.')
