/**
 * Carga como versión aparte cada hoja FIRMADA que difiere de su Word (Gabriel, 29-nov-2026: «si hay diferencias déjalo como
 * versiones distintas y que vayan los dos»). Lee `plataforma/propuestas/macros/_continuar/firmados/*.json`. La versión del
 * Word no se toca. Idempotente.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/cargar-firmados.mjs [--revisar] [--destino produccion --confirmo]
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
const norm = (r) => String(r).split('\\').join('/').normalize('NFC').toLowerCase()

const dir = 'plataforma/propuestas/macros/_continuar/firmados'
const versiones = []
for (let i = 0; ; i += 1000) {
  const d = o(await sgc.from('documento_version').select('id, documento_id, archivo_ruta').not('archivo_ruta', 'is', null).order('id').range(i, i + 999))
  versiones.push(...d)
  if (d.length < 1000) break
}
let puestas = 0
let ya = 0
for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json'))) {
  const t = JSON.parse(await readFile(path.join(dir, f), 'utf8'))
  const word = versiones.find((v) => norm(v.archivo_ruta) === norm(t.word_comparado))
  if (!word) { console.warn(`Sin documento para ${t.producto} (${t.word_comparado})`); continue }
  const vs = o(await sgc.from('documento_version').select('numero, etiqueta').eq('documento_id', word.documento_id))
  const etiqueta = `Firmado · ${t.producto}`.slice(0, 80)
  if (vs.some((v) => v.etiqueta === etiqueta)) { ya++; continue }
  const doc = o(await sgc.from('documento').select('codigo, titulo').eq('id', word.documento_id).single())
  console.log(`${doc.codigo} · ${doc.titulo} ← firmado (${t.diferencias.length} diferencias)`)
  puestas++
  if (revisar) continue
  const secciones = [
    { titulo: 'Diferencias del firmado con el Word', bloques: [{ tipo: 'lista', items: t.diferencias.map(String) }] },
    ...(t.secciones ?? []).map((s) => ({ titulo: s.titulo ?? '', bloques: (s.bloques ?? []).filter((b) => b && b.tipo && b.tipo !== 'imagen') })),
  ]
  o(await sgc.from('documento_version').insert({
    documento_id: word.documento_id, numero: Math.max(0, ...vs.map((v) => v.numero)) + 1, etiqueta, fecha: /^\d{4}-\d{2}-\d{2}$/.test(t.fecha ?? '') ? t.fecha : null,
    estado: 'historica', origen: 'transcripcion', archivo_ruta: t.archivo, contenido: { control: t.control ?? {}, secciones },
    motivo: `Hoja firmada (página ${t.pagina} del PDF), distinta del Word. ${t.diferencias.join('; ')}`.slice(0, 1000), creado_por: null,
  }))
}
console.log(`firmadas cargadas: ${puestas} · ya estaban: ${ya}${revisar ? ' (revisión)' : ''}`)
