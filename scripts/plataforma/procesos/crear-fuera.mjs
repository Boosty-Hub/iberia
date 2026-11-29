/**
 * Da de alta lo que nunca entró al inventario (29-nov-2026, Gabriel: «incluye los 1894… quedan como documentos de
 * origen; lo sensible, con el permiso»). Lee la clasificación (`_continuar/g8/documentos.json` + `archivos.tsv`) y la
 * reverificación por contenido: lo que ya está publicado se cuelga del documento que existe; lo demás, documento nuevo
 * «S/C-<proceso>-G<n>», enlazado a su proceso. Deja en `_continuar/g8/` los ids a subir y la lista a transcribir.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/crear-fuera.mjs [--revisar] [--destino produccion --confirmo]
 */
import { readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const revisar = argv.includes('--revisar')
const produccion = argv.includes('--destino') && argv[argv.indexOf('--destino') + 1] === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const sgc = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } }).schema('sgc')
const o = ({ data, error }) => { if (error) throw new Error(error.message); return data }

const dir = 'plataforma/propuestas/macros/_continuar/g8'
const rutaDe = new Map((await readFile(`${dir}/archivos.tsv`, 'utf8')).split('\n').filter(Boolean).map((l) => { const [n, r] = l.split('\t'); return [Number(n), r] }))
const grupos = JSON.parse(await readFile(`${dir}/documentos.json`, 'utf8'))
const re = new Map(JSON.parse(await readFile('plataforma/_trabajo/extraccion/reverificacion.json', 'utf8')).map((x) => [x.ruta, x]))
const procs = o(await sgc.from('proceso').select('ref, codigo_informe').is('escenario_id', null).eq('estado', 'vigente'))
const refDe = new Map(procs.map((p) => [p.codigo_informe, p.ref]))
const ids = []
const lista = []
const cuenta = { nuevos: 0, colgados: 0, ya: 0, sin_proceso: 0 }
const numero = new Map()

// 1) Lo que ya está publicado por contenido: se cuelga del documento que lo tiene.
const publicadas = new Map()
for (const [ruta, x] of re) if (x.grupo.startsWith('B') && x.doc) publicadas.set(x.doc, [...(publicadas.get(x.doc) ?? []), ruta])
for (const [codigo, rutas] of publicadas) {
  const d = o(await sgc.from('documento').select('id, archivos').eq('codigo', codigo).order('creado_en').limit(1))[0]
  if (!d) { for (const r of rutas) publicadas.delete(r); continue }
  const nuevas = rutas.filter((r) => !(d.archivos ?? []).includes(r))
  cuenta.colgados += nuevas.length
  if (!revisar && nuevas.length) o(await sgc.from('documento').update({ archivos: [...(d.archivos ?? []), ...nuevas] }).eq('id', d.id))
  ids.push(d.id)
}
const colgadas = new Set([...publicadas.values()].flat())

// 2) Documentos nuevos con lo demás.
for (const g of grupos) {
  const rutas = (g.n ?? []).map((n) => rutaDe.get(n)).filter((r) => r && !colgadas.has(r))
  if (!rutas.length) continue
  const proceso = String(g.proceso)
  const ref = refDe.get(proceso) ?? refDe.get(proceso.split('.').slice(0, 2).join('.'))
  if (!ref) { cuenta.sin_proceso++; console.warn(`Sin proceso ${proceso}: ${g.titulo}`) }
  const macro = proceso.split('.').slice(0, 2).join('.')
  const k = (numero.get(macro) ?? 0) + 1
  numero.set(macro, k)
  const codigo = `S/C-${macro}-G${String(k).padStart(2, '0')}`
  const titulo = `${String(g.titulo).slice(0, 280)}`
  let d = o(await sgc.from('documento').select('id').eq('codigo', codigo).eq('titulo', titulo).maybeSingle())
  if (d) cuenta.ya++
  else {
    cuenta.nuevos++
    if (!revisar) {
      d = o(await sgc.from('documento').insert({
        codigo, titulo, estado: 'sin_determinar', tipologia: g.tipologia ?? null, perimetro: g.sensible ? 'datos_sensibles' : 'general',
        datos_sensibles: !!g.sensible, proceso_ref: ref ?? null, archivos: rutas,
        nota: `Alta de archivos que no estaban en el inventario (29-nov-2026).${g.ajeno ? ' Material personal o ajeno a la empresa.' : ''}${g.tipo === 'galeria' ? ' Galería.' : ''}`,
      }).select('id').single())
      if (ref) o(await sgc.from('documento_proceso').insert({ documento_id: d.id, proceso_ref: ref, rol: 'principal', estado: 'sugerido', confianza: 'media', razon: 'Clasificación de lo que no estaba en el inventario.' }))
    }
  }
  if (d) ids.push(d.id)
  if (g.tipo !== 'galeria') for (const r of rutas) lista.push({ documento_id: d?.id ?? null, codigo, titulo, tipo_yy: null, archivo: r })
}
for (const x of lista) {
  const txt = `levantamiento-iso/texto/${x.archivo.split('\\').join('/')}.txt`
  x.texto = existsSync(txt) ? txt : null
}
const imagen = /\.(jpe?g|tiff?|png|gif|bmp|psd|eps|ai|cdr)$/i
const aLeer = lista.filter((x) => !imagen.test(x.archivo))
const sufijo = produccion ? '-prod' : ''
await writeFile(`${dir}/ids${sufijo}.json`, JSON.stringify([...new Set(ids)]), 'utf8')
if (!produccion) await writeFile(`${dir}/pend.json`, JSON.stringify(aLeer, null, 1), 'utf8')
console.log(JSON.stringify(cuenta), '· ids a subir:', new Set(ids).size, '· archivos a transcribir:', aLeer.length, revisar ? '(revisión: no se escribió nada)' : '')
