/**
 * Formatos por producto (Gabriel, 28-nov-2026, opción A): un documento por producto, colgado de los mismos procesos, con
 * sus propias versiones. El producto sale del título de cada transcripción («Formato · PRODUCTO · vigencia…»). Los
 * descriptores, el formato en blanco y el general se quedan en el documento del código.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/separar-por-producto.mjs --codigo II-32-40-009 [--revisar] [--destino produccion --confirmo]
 *
 * Mueve las filas de `documento_version` (y su archivo de origen) al documento del producto; la más nueva queda como
 * «transcripción por validar» y las demás como históricas. Idempotente.
 */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const codigo = opc('--codigo')
if (!codigo) throw new Error('Falta --codigo')
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const sgc = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } }).schema('sgc')
const o = ({ data, error }) => { if (error) throw new Error(error.message); return data }

const titulos = new Map()
async function andar(dir, prof = 0) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) { if (!e.name.startsWith('_') && prof < 3) await andar(p, prof + 1); continue }
    if (!/^\d+-.*\.json$/.test(e.name)) continue
    try {
      const t = JSON.parse(await readFile(p, 'utf8'))
      if (t.codigo === codigo && t.clase === 'version' && t.archivo) titulos.set(t.archivo, t.titulo ?? '')
    } catch { /* otra cosa */ }
  }
}
await andar(path.resolve('plataforma/propuestas/macros'))

const plano = (x) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
const NO_PRODUCTO = /descriptor|formato general|formato en blanco|formato generico|imagen del descriptor|respaldo firmado|titulo y fecha errados|aun sin aprobar/
function productoDe(titulo) {
  const partes = titulo.split('·').map((x) => x.trim())
  if (partes.length < 2 || NO_PRODUCTO.test(plano(partes[0])) || NO_PRODUCTO.test(plano(partes[1]))) return null
  const nombre = partes[1]
    .replace(/\((?:plantilla|formato en blanco|código viejo[^)]*|F\.?V\.?[^)]*|vigencia[^)]*|rev\.?[^)]*)\)/gi, '')
    .replace(/\b(vigencia|rev\.|F\.V\.)\s.*$/i, '')
    .trim()
  return nombre.length >= 3 ? nombre : null
}
const clave = (n) => plano(n).replace(/\b(de|del|la|el|para|en|y)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

const padre = o(await sgc.from('documento').select('*').eq('codigo', codigo).single())
const versiones = o(await sgc.from('documento_version').select('id, numero, estado, fecha, archivo_ruta').eq('documento_id', padre.id).eq('origen', 'transcripcion'))
const grupos = new Map()
for (const v of versiones) {
  const nombre = productoDe(titulos.get(v.archivo_ruta) ?? '')
  if (!nombre) continue
  const k = clave(nombre)
  const g = grupos.get(k) ?? { nombre, versiones: [] }
  g.versiones.push(v)
  grupos.set(k, g)
}
console.log(`${codigo}: ${versiones.length} versiones → ${grupos.size} productos · ${versiones.length - [...grupos.values()].reduce((a, g) => a + g.versiones.length, 0)} se quedan`)
if (revisar) {
  for (const g of [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))) console.log(`  ${g.nombre.slice(0, 70)}  (${g.versiones.length})`)
  process.exit(0)
}

const base = (r) => path.basename(String(r).replace(/\\/g, '/'))
const enlaces = o(await sgc.from('documento_proceso').select('proceso_ref, rol, confianza').eq('documento_id', padre.id).neq('estado', 'descartado'))
const archivos = o(await sgc.from('documento_archivo').select('id, nombre').eq('documento_id', padre.id))
const hijos = o(await sgc.from('documento').select('id, codigo, titulo, archivos').like('codigo', `${codigo}-%`))
let siguiente = Math.max(0, ...hijos.map((h) => parseInt(h.codigo.slice(codigo.length + 1), 10) || 0))
let movidas = new Set(padre.archivos ?? [])

for (const g of [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre))) {
  const titulo = `${padre.titulo} · ${g.nombre.charAt(0).toUpperCase()}${g.nombre.slice(1).toLowerCase()}`.slice(0, 290)
  let doc = hijos.find((h) => h.titulo === titulo)
  const rutas = [...new Set(g.versiones.map((v) => v.archivo_ruta))]
  if (!doc) {
    siguiente++
    doc = o(await sgc.from('documento').insert({
      codigo: `${codigo}-${String(siguiente).padStart(3, '0')}`, titulo, estado: 'sin_determinar', tipologia: 'formato_registro',
      perimetro: padre.perimetro, datos_sensibles: padre.datos_sensibles, proceso_ref: padre.proceso_ref, proceso_xx: padre.proceso_xx, tipo_yy: padre.tipo_yy,
      archivos: rutas, nota: `Separado de «${padre.titulo}» (${codigo}) por producto.`,
    }).select('id, codigo, titulo, archivos').single())
    if (enlaces.length) o(await sgc.from('documento_proceso').insert(enlaces.map((e) => ({ documento_id: doc.id, proceso_ref: e.proceso_ref, rol: e.rol, estado: 'sugerido', confianza: e.confianza, razon: `Formato del producto, separado de ${codigo}.` }))))
  }
  const orden = [...g.versiones].sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.numero - b.numero)
  for (const [i, v] of orden.entries()) {
    o(await sgc.from('documento_version').update({ documento_id: doc.id, numero: i + 1, estado: i === orden.length - 1 ? 'transcripcion' : 'historica' }).eq('id', v.id))
  }
  const ultima = orden[orden.length - 1]
  if (ultima.fecha) o(await sgc.from('documento').update({ fecha: ultima.fecha }).eq('id', doc.id))
  const nombres = new Set(rutas.map(base))
  const suyos = archivos.filter((a) => nombres.has(a.nombre))
  if (suyos.length) o(await sgc.from('documento_archivo').update({ documento_id: doc.id }).in('id', suyos.map((a) => a.id)))
  // Las imágenes de esas versiones pasan a verse desde el documento del producto.
  const imgs = o(await sgc.from('documento_imagen').select('huella, ruta, ancho, alto, bytes, tipo_mime, pie, origen_archivo').eq('documento_id', padre.id).in('origen_archivo', rutas))
  if (imgs.length) o(await sgc.from('documento_imagen').upsert(imgs.map((x) => ({ ...x, documento_id: doc.id })), { onConflict: 'documento_id,huella' }))
  for (const r of rutas) movidas.delete(r)
}
o(await sgc.from('documento').update({ archivos: [...movidas] }).eq('id', padre.id))
const quedan = o(await sgc.from('documento_version').select('id, estado, fecha, numero').eq('documento_id', padre.id))
// El documento del código necesita seguir teniendo algo que leer.
if (quedan.length && !quedan.some((v) => ['transcripcion', 'vigente', 'borrador', 'en_revision'].includes(v.estado))) {
  const u = quedan.sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '') || b.numero - a.numero)[0]
  o(await sgc.from('documento_version').update({ estado: 'transcripcion' }).eq('id', u.id))
}
console.log(`En el documento del código quedan ${quedan.length} versiones. Listo.`)
