/**
 * Anota en cada archivo de origen que no tiene cuenta propia dónde quedó su contenido, cuando esa MISMA ruta ya está
 * transcrita en alguna salida (copias de una hoja separada, o un archivo que cuelga de dos documentos). No transcribe
 * ni borra nada. Además saca de los contenedores separados las rutas que ya tienen documento propio.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/conciliar-copias.mjs [--revisar] [--destino produccion --confirmo]
 */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const revisar = argv.includes('--revisar')
const produccion = argv.includes('--destino') && argv[argv.indexOf('--destino') + 1] === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const sgc = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } }).schema('sgc')
const o = ({ data, error }) => { if (error) throw new Error(error.message); return data }
const CONTENEDORES = ['S/C-3.3-11', 'II-24-40-043']

// Rutas transcritas (versión, registro o copia declarada) según las salidas en disco.
const transcritas = new Map()
async function andar(dir, prof = 0) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) { if (!e.name.startsWith('_') && prof < 3) await andar(p, prof + 1); continue }
    if (!/^\d+-.*\.json$/.test(e.name)) continue
    let t
    try { t = JSON.parse(await readFile(p, 'utf8')) } catch { continue }
    if (!t.archivo || t.clase === 'sin_texto') continue
    const previo = transcritas.get(t.archivo)
    if (!previo || (previo.clase === 'duplicado' && t.clase !== 'duplicado')) transcritas.set(t.archivo, { clase: t.clase, codigo: t.codigo })
  }
}
await andar(path.resolve('plataforma/propuestas/macros'))

async function todo(consulta) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const d = o(await consulta().range(i, i + 999))
    out.push(...d)
    if (d.length < 1000) return out
  }
}
const barra = String.fromCharCode(92)
const nombre = (r) => r.split(barra).pop().split('/').pop()
const docs = await todo(() => sgc.from('documento').select('id, codigo, archivos').order('id'))
const versiones = await todo(() => sgc.from('documento_version').select('id, documento_id, archivo_ruta').not('archivo_ruta', 'is', null).order('id'))
const registros = await todo(() => sgc.from('documento_registro').select('id, documento_id, archivo_ruta').not('archivo_ruta', 'is', null).order('id'))
const archivos = await todo(() => sgc.from('documento_archivo').select('id, documento_id, nombre, transcripcion').order('id'))
const hechos = new Map()
for (const x of [...versiones, ...registros]) hechos.set(x.documento_id, (hechos.get(x.documento_id) ?? new Set()).add(nombre(x.archivo_ruta)))

// 1) Los contenedores separados se quedan solo con las rutas que no tienen documento propio.
for (const codigo of CONTENEDORES) {
  const padre = docs.find((d) => d.codigo === codigo)
  if (!padre) continue
  const deHijos = new Set(docs.filter((d) => d.codigo.startsWith(`${codigo}-`)).flatMap((d) => (d.archivos ?? []).map(nombre)))
  if (!deHijos.size) continue
  const quedan = (padre.archivos ?? []).filter((r) => !deHijos.has(nombre(r)) && !transcritas.has(r))
  console.log(`${codigo}: rutas ${padre.archivos?.length ?? 0} → ${quedan.length}`)
  if (!revisar) o(await sgc.from('documento').update({ archivos: quedan }).eq('id', padre.id))
  padre.archivos = quedan
}

// 2) Anotar las copias sin cuenta.
let anotadas = 0
let sinFila = 0
for (const d of docs) {
  const ya = hechos.get(d.id) ?? new Set()
  for (const ruta of d.archivos ?? []) {
    const n = nombre(ruta)
    const t = transcritas.get(ruta)
    if (ya.has(n) || !t) continue
    const filas = archivos.filter((a) => a.documento_id === d.id && a.nombre === n)
    if (!filas.length) { sinFila++; continue }
    for (const a of filas) {
      if (a.transcripcion?.startsWith('Mismo contenido')) continue
      anotadas++
      if (!revisar) o(await sgc.from('documento_archivo').update({ transcripcion: `Mismo contenido que lo ya transcrito en ${t.codigo ?? 'otro documento'} (misma ruta de origen).` }).eq('id', a.id))
    }
  }
}
console.log(`anotadas: ${anotadas} · rutas sin fila de archivo: ${sinFila}${revisar ? ' (revisión: no se escribió nada)' : ''}`)
