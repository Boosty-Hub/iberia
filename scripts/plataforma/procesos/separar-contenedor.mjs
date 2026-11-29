/**
 * Separa un documento «contenedor» en un documento por hoja (Gabriel, 28-nov-2026, opción A: cada hoja de seguridad es su
 * propio documento, de tipología Especificación técnica, buscable por producto y colgado del mismo proceso). Las copias
 * se unen en una sola.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/separar-contenedor.mjs --codigo S/C-3.3-11 [--revisar] [--destino produccion --confirmo]
 *
 * Lee las transcripciones en disco (todas las carpetas de plataforma/propuestas/macros que citen el documento), agrupa las
 * iguales por parecido del texto (≥ 90 % de palabras en común), y por cada grupo crea `<codigo>-NNN` con su versión, su
 * enlace a los procesos del contenedor, sus imágenes y su archivo de origen. Del contenedor quita las «versiones» que
 * pasaron a documento propio. Los listados (formato o registro) se quedan en el contenedor.
 * Idempotente: un grupo cuyo archivo ya tiene documento propio no se vuelve a crear.
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const codigo = opc('--codigo')
if (!codigo) throw new Error('Falta --codigo')
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const raiz = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const sgc = raiz.schema('sgc')
const o = ({ data, error }) => { if (error) throw new Error(error.message); return data }

const padre = o(await sgc.from('documento').select('*').eq('codigo', codigo).single())
// En producción un documento dado de alta puede tener otro id que el que citan las transcripciones (hechas contra pruebas).
const idsEnDisco = new Set([padre.id, opc('--id-en-disco')].filter(Boolean))

async function carpetas(dir, prof = 0) {
  const out = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('_')) continue
    const p = path.join(dir, e.name)
    out.push(p)
    if (prof < 2) out.push(...await carpetas(p, prof + 1))
  }
  return out
}
const entradas = []
for (const dir of await carpetas(path.resolve('plataforma/propuestas/macros'))) {
  for (const f of (await readdir(dir)).filter((x) => /^\d+-.*\.json$/.test(x)).sort((a, b) => parseInt(a) - parseInt(b))) {
    let t
    try { t = JSON.parse(await readFile(path.join(dir, f), 'utf8')) } catch { continue }
    if (idsEnDisco.has(t.documento_id) && (t.clase === 'version' || t.clase === 'registro') && t.tipologia !== 'formato_registro' && t.secciones?.length) {
      entradas.push({ ...t, _de: path.join(dir, f) })
    }
  }
}

const palabras = (t) => new Set(JSON.stringify(t.secciones).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\[omitido\]/g, ' ').match(/[a-z]{4,}/g) ?? [])
const parecido = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n / Math.max(1, a.size + b.size - n) }
const cas = (t) => [...new Set(JSON.stringify(t.secciones).match(/\b\d{2,7}-\d{2}-\d\b/g) ?? [])].sort()[0] ?? ''
const grupos = []
for (const e of entradas) {
  const w = palabras(e)
  const c = cas(e)
  const g = grupos.find((x) => (x.cas === c || !x.cas || !c) && parecido(x.w, w) >= 0.9)
  if (g) g.todas.push(e)
  else grupos.push({ w, cas: c, todas: [e] })
}
console.log(`${codigo}: ${entradas.length} transcripciones → ${grupos.length} documentos distintos`)
if (revisar) {
  for (const g of grupos) console.log(`  ${(g.todas[0].titulo ?? '').slice(0, 80)}  (${g.todas.length})`)
  process.exit(0)
}

const base = (r) => path.basename(String(r).replace(/\\/g, '/'))
const enlaces = o(await sgc.from('documento_proceso').select('proceso_ref, rol, confianza').eq('documento_id', padre.id).neq('estado', 'descartado'))
const archivos = o(await sgc.from('documento_archivo').select('id, nombre, huella').eq('documento_id', padre.id))
const hijos = o(await sgc.from('documento').select('id, codigo, titulo, archivos').like('codigo', `${codigo}-%`))
let siguiente = Math.max(0, ...hijos.map((h) => parseInt(h.codigo.slice(codigo.length + 1), 10) || 0))
const titulos = new Set(hijos.map((h) => h.titulo))
const IMGS = path.resolve('plataforma/propuestas/macros/_continuar/imgs')
const fecha = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f ?? '') ? f : null)
let creados = 0

for (const g of grupos) {
  const rutas = [...new Set(g.todas.map((t) => t.archivo))]
  const t = g.todas[0]
  let doc = hijos.find((h) => (h.archivos ?? []).some((a) => rutas.includes(a)))
  if (!doc) {
    siguiente++
    let titulo = (t.titulo ?? base(t.archivo)).trim().slice(0, 280)
    for (let k = 2; titulos.has(titulo); k++) titulo = `${(t.titulo ?? base(t.archivo)).trim().slice(0, 270)} (${k})`
    titulos.add(titulo)
    doc = o(await sgc.from('documento').insert({
      codigo: `${codigo}-${String(siguiente).padStart(3, '0')}`, titulo, estado: 'sin_determinar', tipologia: 'especificacion',
      perimetro: padre.perimetro, datos_sensibles: padre.datos_sensibles, proceso_ref: padre.proceso_ref, proceso_xx: padre.proceso_xx,
      fecha: fecha(t.fecha), archivos: rutas, nota: `Separado de «${padre.titulo}» (${codigo}). ${g.todas.length > 1 ? `${g.todas.length} copias unidas.` : ''}`.trim(),
    }).select('id, codigo, titulo, archivos').single())
    creados++
    if (enlaces.length) o(await sgc.from('documento_proceso').insert(enlaces.map((e) => ({ documento_id: doc.id, proceso_ref: e.proceso_ref, rol: e.rol, estado: 'sugerido', confianza: e.confianza, razon: `Hoja separada de ${codigo}.` }))))
    // La versión que se lee: el texto de la primera copia, con sus imágenes.
    const secciones = []
    for (const s of t.secciones ?? []) {
      const bloques = []
      for (const b of (s.bloques ?? []).filter((x) => x && x.tipo)) {
        if (b.tipo !== 'imagen') { bloques.push(b); continue }
        const ruta = path.join(IMGS, `${b.huella}.webp`)
        if (!(await stat(ruta).catch(() => null))) continue
        const bytes = await readFile(ruta)
        o(await raiz.storage.from('documentos-imagenes').upload(`${b.huella}.webp`, bytes, { contentType: 'image/webp', upsert: true }))
        o(await sgc.from('documento_imagen').upsert({ documento_id: doc.id, huella: b.huella, ruta: `${b.huella}.webp`, ancho: b.ancho ?? null, alto: b.alto ?? null, bytes: bytes.length, pie: b.pie ?? null, origen_archivo: t.archivo }, { onConflict: 'documento_id,huella' }))
        bloques.push(b)
      }
      secciones.push({ titulo: s.titulo ?? '', bloques })
    }
    o(await sgc.from('documento_version').insert({
      documento_id: doc.id, numero: 1, etiqueta: t.version ? `Versión ${t.version}` : 'Transcripción', fecha: fecha(t.fecha), estado: 'transcripcion',
      origen: 'transcripcion', archivo_ruta: t.archivo, contenido: { control: { ...(t.control ?? {}), version_original: t.version ?? null }, secciones },
      motivo: `Transcripción del original. ${t.nota ?? ''}`.slice(0, 1000), creado_por: null,
    }))
  }
  // Su archivo de origen se va con él, y del contenedor salen las «versiones» que eran esta hoja.
  const nombres = new Set(rutas.map(base))
  const suyos = archivos.filter((a) => nombres.has(a.nombre))
  if (suyos.length) o(await sgc.from('documento_archivo').update({ documento_id: doc.id }).in('id', suyos.map((a) => a.id)))
  for (const a of suyos) archivos.splice(archivos.indexOf(a), 1)
  for (const r of rutas) o(await sgc.from('documento_version').delete().eq('documento_id', padre.id).eq('archivo_ruta', r).eq('origen', 'transcripcion'))
}
const quedan = o(await sgc.from('documento_version').select('id').eq('documento_id', padre.id))
console.log(`Creados ${creados}. En el contenedor quedan ${quedan.length} versiones y ${archivos.length} archivos. Listo.`)
