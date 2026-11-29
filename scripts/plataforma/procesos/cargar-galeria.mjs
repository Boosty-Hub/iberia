/**
 * Carga la galería de un contenedor de imágenes: una sola versión («Galería»), sin las «versiones» que eran un archivo cada
 * una (Gabriel, 28-nov-2026, opción A). Con `--exportar <ruta>` solo deja la lista de archivos para `galeria.py`.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/cargar-galeria.mjs --codigo S/C-2.9-05 [--exportar x.json] [--destino produccion --confirmo]
 */
import { readFile, writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const codigo = opc('--codigo')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const raiz = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const sgc = raiz.schema('sgc')
const o = ({ data, error }) => { if (error) throw new Error(error.message); return data }
const doc = o(await sgc.from('documento').select('id, titulo, archivos').eq('codigo', codigo).single())

if (opc('--exportar')) {
  await writeFile(opc('--exportar'), JSON.stringify({ titulo: doc.titulo, archivos: doc.archivos }), 'utf8')
  console.log(`${codigo}: ${doc.archivos.length} archivos`)
  process.exit(0)
}

const g = JSON.parse(await readFile(`plataforma/propuestas/macros/_continuar/galerias/${codigo.replace('/', '-')}.json`, 'utf8'))
let n = 0
for (const s of g.secciones) {
  for (const b of s.bloques) {
    const bytes = await readFile(`plataforma/propuestas/macros/_continuar/imgs/${b.huella}.webp`)
    o(await raiz.storage.from('documentos-imagenes').upload(`${b.huella}.webp`, bytes, { contentType: 'image/webp', upsert: true }))
    o(await sgc.from('documento_imagen').upsert({ documento_id: doc.id, huella: b.huella, ruta: `${b.huella}.webp`, ancho: b.ancho, alto: b.alto, bytes: bytes.length, pie: b.pie, origen_archivo: b.archivo }, { onConflict: 'documento_id,huella' }))
    delete b.archivo
    n++
  }
}
const contenido = { secciones: g.secciones }
const versiones = o(await sgc.from('documento_version').select('id, etiqueta, origen').eq('documento_id', doc.id))
const galeria = versiones.find((v) => v.etiqueta === 'Galería')
if (galeria) o(await sgc.from('documento_version').update({ contenido }).eq('id', galeria.id))
else {
  const sueltas = versiones.filter((v) => v.origen === 'transcripcion').map((v) => v.id)
  if (sueltas.length) o(await sgc.from('documento_version').delete().in('id', sueltas))
  o(await sgc.from('documento_version').insert({ documento_id: doc.id, numero: 1, etiqueta: 'Galería', estado: 'transcripcion', origen: 'transcripcion', contenido, motivo: 'Galería de los archivos de este documento.', creado_por: null }))
}
// Los archivos quedan anotados: su contenido está en la galería.
o(await sgc.from('documento_archivo').update({ transcripcion: 'Mismo contenido que la galería de este documento.' }).eq('documento_id', doc.id).neq('estado', 'retenido'))
console.log(`${codigo}: galería con ${n} imágenes en ${g.secciones.length} secciones. Listo.`)
