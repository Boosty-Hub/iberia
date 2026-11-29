/**
 * Saca de los procesos lo que no es procedimental (Gabriel, 29-nov-2026, voz: «nada de eso forma parte de un proceso…
 * entrará en la sección de estructura y personas»). No borra nada:
 *   1. los registros LLENOS de personas que cuelgan de un formato pasan a «<código>-P», restringido y sin proceso;
 *   2. los documentos que enteros son de personas se desenlazan de sus procesos;
 *   3. de lo que no estaba en el inventario (altas del 29-nov): galerías, material personal o ajeno, correspondencia,
 *      cursos, publicaciones y fotos se desenlazan.
 * Los enlaces quedan «descartado» con la razón (reversible). Idempotente.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/excluir-de-procesos.mjs [--revisar] [--destino produccion --confirmo] [--salida excluidos.json]
 */
import { writeFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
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
const RAZON = 'No es procedimental (29-nov-2026): irá en Estructura y personas o queda solo como archivo.'
const PERSONAL = /examen|audiom|espirom|morbilidad|reintegro|reposo|historia m|vacacion|pr[eé]stamo|anticipo de prest|autorizaci[oó]n de permiso|accidentes? ocurridos|reporte de accidente|reporte de gastos|desempe|per[ií]odo de prueba|requisici[oó]n de personal|solicitud de empleo|constancia de trabajo|amonest|locker|liquidaci|detecci[oó]n de necesidades|evaluaci[oó]n (te[oó]rica|del curso|reactiva)|personal expuesto|lista del personal|vida [uú]til y precio/i
const NO_PERSONAL = /^(control de revisi|solicitud de evaluaci|solicitud de actualizaci|descriptor|captura|carta compromiso|acuerdo|cuadro de aprob|memorando)|vida [uú]til/i
const ENTEROS = ['S/C-3.6-G04', 'S/C-3.6-G05', 'S/C-3.6-G06', 'S/C-3.6-G08', 'S/C-3.8-G01', 'II-24-40-027-R', 'II-24-40-038-R']
// Procedimentales aunque el título lleve una palabra de la lista.
const SE_QUEDAN = ['S/C-2.4-G01', 'S/C-2.5-G07', 'S/C-2.9-G16', 'S/C-2.4-G16', 'S/C-3.8-G08']
const NO_PROCEDIMENTAL = /memorando|correspondencia|comunicaciones enviad|\bfotos?\b|fotograf|logo|portada|fondos?\b|etiquetas? de|curso|charla|taller|publicaci|bolet[ií]n|semana de la calidad|foro|d[ií]a (de la|mundial)|presentaci[oó]n|diapositiva|v[ií]deo|m[uú]sica|afiche|volante|tr[ií]ptico|d[ií]ptico|carteler|felicitaci|invitaci/i

const docs = await todo(() => sgc.from('documento').select('id, codigo, titulo, nota, perimetro, proceso_ref, proceso_xx, tipo_yy, tipologia, archivos').order('id'))
const porId = new Map(docs.map((d) => [d.id, d]))
const cuenta = { registros_movidos: 0, documentos_desenlazados: 0 }
const excluidos = new Set()
const base = (r) => String(r).split('\\').join('/').split('/').pop()

// 1) Registros de personas colgados de un formato.
const registros = await todo(() => sgc.from('documento_registro').select('id, documento_id, titulo, archivo_ruta').order('id'))
const porDoc = new Map()
for (const r of registros) {
  const d = porId.get(r.documento_id)
  if (!d || d.codigo.endsWith('-P') || ENTEROS.includes(d.codigo)) continue
  if (PERSONAL.test(r.titulo ?? '') && !NO_PERSONAL.test(r.titulo ?? '')) porDoc.set(d.id, [...(porDoc.get(d.id) ?? []), r])
}
for (const [docId, rs] of porDoc) {
  const d = porId.get(docId)
  cuenta.registros_movidos += rs.length
  console.log(`registros → ${d.codigo}-P · ${rs.length} · ${rs[0].titulo.slice(0, 70)}`)
  if (revisar) continue
  const titulo = `${d.titulo.replace(' · registros con datos sensibles', '')} · registros de personas (para Estructura y personas)`.slice(0, 290)
  let p = o(await sgc.from('documento').select('id, archivos').eq('codigo', `${d.codigo}-P`).eq('titulo', titulo).maybeSingle())
  if (!p) p = o(await sgc.from('documento').insert({ codigo: `${d.codigo}-P`, titulo, estado: 'sin_determinar', tipologia: 'formato_registro', perimetro: 'datos_sensibles', datos_sensibles: true, tipo_yy: d.tipo_yy, archivos: [], nota: RAZON }).select('id, archivos').single())
  o(await sgc.from('documento_registro').update({ documento_id: p.id }).in('id', rs.map((r) => r.id)))
  const rutas = [...new Set(rs.map((r) => r.archivo_ruta).filter(Boolean))]
  if (rutas.length) {
    const nombres = rutas.map(base)
    const filas = o(await sgc.from('documento_archivo').select('id, nombre').eq('documento_id', docId).in('nombre', nombres))
    if (filas.length) o(await sgc.from('documento_archivo').update({ documento_id: p.id }).in('id', filas.map((f) => f.id)))
    const imgs = o(await sgc.from('documento_imagen').select('huella, ruta, ancho, alto, bytes, tipo_mime, pie, origen_archivo').eq('documento_id', docId).in('origen_archivo', rutas))
    if (imgs.length) {
      o(await sgc.from('documento_imagen').upsert(imgs.map((x) => ({ ...x, documento_id: p.id })), { onConflict: 'documento_id,huella' }))
      o(await sgc.from('documento_imagen').delete().eq('documento_id', docId).in('origen_archivo', rutas))
    }
    o(await sgc.from('documento').update({ archivos: (d.archivos ?? []).filter((r) => !rutas.includes(r)) }).eq('id', docId))
    o(await sgc.from('documento').update({ archivos: [...new Set([...(p.archivos ?? []), ...rutas])] }).eq('id', p.id))
  }
}

// 2 y 3) Documentos que salen enteros de los procesos.
for (const d of docs) {
  const alta = d.nota?.startsWith('Alta de archivos que no estaban')
  const sale = !SE_QUEDAN.includes(d.codigo) && (ENTEROS.includes(d.codigo) || (alta && (/ajeno a la empresa|Galería\./.test(d.nota) || NO_PROCEDIMENTAL.test(d.titulo))))
  if (!sale) continue
  excluidos.add(d.id)
  cuenta.documentos_desenlazados++
  if (revisar) continue
  o(await sgc.from('documento_proceso').update({ estado: 'descartado', razon: RAZON }).eq('documento_id', d.id).neq('estado', 'descartado'))
}
if (opc('--salida')) await writeFile(opc('--salida'), JSON.stringify([...excluidos]), 'utf8')
console.log(JSON.stringify(cuenta), revisar ? '(revisión: no se escribió nada)' : 'Listo.')
