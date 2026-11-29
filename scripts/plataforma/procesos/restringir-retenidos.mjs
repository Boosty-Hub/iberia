/**
 * Los archivos retenidos por datos sensibles pasan a cargarse, pero cerrados (Gabriel, 29-nov-2026): los de un documento
 * general se mueven a un documento hermano «<código>-R · registros con datos sensibles», en el perímetro
 * «datos_sensibles» y colgado de los mismos procesos; los de un documento que ya está en un perímetro se quedan ahí.
 * Deja en `--salida` los ids a subir (`subir-origen-macro.mjs --ids … --todo`) y la lista a transcribir. Idempotente.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/restringir-retenidos.mjs --salida <carpeta> [--revisar] [--destino produccion --confirmo]
 */
import { writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const salida = opc('--salida')
if (!salida) throw new Error('Falta --salida')
const sgc = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } }).schema('sgc')
const o = ({ data, error }) => { if (error) throw new Error(error.message); return data }
async function todo(f) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const d = o(await f().range(i, i + 999))
    out.push(...d)
    if (d.length < 1000) return out
  }
}
const base = (r) => String(r).split('\\').join('/').split('/').pop()
const retenidos = await todo(() => sgc.from('documento_archivo').select('id, documento_id, nombre').eq('estado', 'retenido').order('id'))
const porDoc = new Map()
for (const r of retenidos) porDoc.set(r.documento_id, [...(porDoc.get(r.documento_id) ?? []), r])
const ids = []
const lista = []
let hermanos = 0
for (const [docId, filas] of porDoc) {
  const d = o(await sgc.from('documento').select('*').eq('id', docId).single())
  const nombres = new Set(filas.map((f) => f.nombre))
  const rutas = (d.archivos ?? []).filter((r) => nombres.has(base(r)))
  let destino = d
  if (d.perimetro === 'general') {
    const codigo = `${d.codigo}-R`
    const titulo = `${d.titulo} · registros con datos sensibles`.slice(0, 290)
    let h = o(await sgc.from('documento').select('*').eq('codigo', codigo).eq('titulo', titulo).maybeSingle())
    if (!h) {
      hermanos++
      if (revisar) { lista.push(...rutas.map((r) => ({ documento_id: null, codigo, titulo, tipo_yy: d.tipo_yy, archivo: r }))); continue }
      h = o(await sgc.from('documento').insert({
        codigo, titulo, estado: 'sin_determinar', tipologia: 'formato_registro', perimetro: 'datos_sensibles', datos_sensibles: true,
        proceso_ref: d.proceso_ref, proceso_xx: d.proceso_xx, tipo_yy: d.tipo_yy, archivos: rutas,
        nota: `Registros con datos personales o de salud de ${d.codigo}. Solo los ve quien tiene «Documentos de perímetro».`,
      }).select('*').single())
      const enlaces = o(await sgc.from('documento_proceso').select('proceso_ref, rol, confianza').eq('documento_id', d.id).neq('estado', 'descartado'))
      if (enlaces.length) o(await sgc.from('documento_proceso').insert(enlaces.map((e) => ({ documento_id: h.id, proceso_ref: e.proceso_ref, rol: e.rol, estado: 'sugerido', confianza: e.confianza, razon: `Registros sensibles de ${d.codigo}.` }))))
    }
    if (!revisar) {
      o(await sgc.from('documento_archivo').update({ documento_id: h.id }).in('id', filas.map((f) => f.id)))
      o(await sgc.from('documento').update({ archivos: (d.archivos ?? []).filter((r) => !nombres.has(base(r))) }).eq('id', d.id))
      o(await sgc.from('documento').update({ archivos: [...new Set([...(h.archivos ?? []), ...rutas])] }).eq('id', h.id))
    }
    destino = h
    ids.push(h.id)
    for (const r of rutas) lista.push({ documento_id: h.id, codigo: h.codigo, titulo: h.titulo, tipo_yy: d.tipo_yy, archivo: r })
  } else {
    ids.push(d.id)
    for (const r of rutas) lista.push({ documento_id: destino.id, codigo: d.codigo, titulo: d.titulo, tipo_yy: d.tipo_yy, archivo: r })
  }
}
for (const x of lista) {
  const txt = `levantamiento-iso/texto/${x.archivo.split('\\').join('/')}.txt`
  x.texto = existsSync(txt) ? txt : null
}
await mkdir(salida, { recursive: true })
await writeFile(path.join(salida, 'ids.json'), JSON.stringify([...new Set(ids)]), 'utf8')
await writeFile(path.join(salida, 'pend.json'), JSON.stringify(lista, null, 1), 'utf8')
console.log(`retenidos: ${retenidos.length} en ${porDoc.size} documentos · hermanos restringidos: ${hermanos} · rutas a transcribir: ${lista.length}${revisar ? ' (revisión: no se escribió nada)' : ''}`)
