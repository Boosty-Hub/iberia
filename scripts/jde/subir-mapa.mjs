/**
 * Sube el mapa de JD Edwards (`JDE_MAPA_DIR/mapa.json`, comprimido) al bucket privado `jde-mapa` de Supabase, de donde
 * lo lee el portal (`leerMapa()` de lib/jde-mapa.ts). Reemplaza el anterior; el portal lo toma en 10 minutos o menos.
 *
 *   node --env-file=.env.local scripts/jde/subir-mapa.mjs [--destino pruebas|produccion] [--confirmo]
 *
 * Pruebas por defecto (SUPABASE_PRUEBAS_URL y SUPABASE_PRUEBAS_SECRET_KEY); producción con `--destino produccion
 * --confirmo` (NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY). No toca el AS400 ni JD.
 */
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const destino = argv.includes('--destino') ? argv[argv.indexOf('--destino') + 1] : 'pruebas'
if (destino === 'produccion' && !argv.includes('--confirmo')) {
  console.error('A producción, solo con --confirmo')
  process.exit(1)
}
const url = destino === 'produccion' ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL
const secreto = destino === 'produccion' ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY
if (!url || !secreto || !process.env.JDE_MAPA_DIR) {
  console.error(`Faltan en .env.local: JDE_MAPA_DIR y las variables de Supabase de ${destino}`)
  process.exit(1)
}
const origen = path.join(process.env.JDE_MAPA_DIR, 'mapa.json')
const crudo = readFileSync(origen)
JSON.parse(crudo.toString('utf8')) // que sea un mapa entero antes de reemplazar el del portal
const comprimido = gzipSync(crudo, { level: 9 })
const { error } = await createClient(url, secreto, { auth: { persistSession: false } })
  .storage.from('jde-mapa')
  .upload('mapa.json.gz', comprimido, { upsert: true, contentType: 'application/gzip' })
if (error) {
  console.error(`✖ No se pudo subir: ${error.message}`)
  process.exit(1)
}
const mb = (n) => (n / 1048576).toFixed(1)
console.log(`✓ Mapa del ${statSync(origen).mtime.toLocaleString('es-VE')} subido a ${destino} (${mb(crudo.length)} MB → ${mb(comprimido.length)} MB comprimido)`)
