/**
 * Sube los archivos de origen de los documentos que dio de alta la revisión de un macroproceso (`cargar-macro.mjs`):
 * esos no estaban en el manifiesto del 24-nov, así que no tenían PDF. Para cada archivo del documento:
 *   - .pdf: se sube tal cual;
 *   - Word, Excel y PowerPoint: se convierte con Office (`documentos-pdf/word-pdf.ps1`, el mismo de la carga grande);
 *   - Visio y Publisher: se convierte con LibreOffice (`soffice --headless`, instalado el 28-nov-2026 a pedido de
 *     Gabriel para poder ver los Visio);
 *   - imágenes y lo demás: se anota `sin_conversion` (sube el original con el plan de pago).
 * Al bucket `documentos` como `pdf/<huella>.pdf` y a `sgc.documento_archivo`, igual que `cargar-documentos.mjs`.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/subir-origen-macro.mjs --macro 1.1 [--revisar] [--destino produccion --confirmo]
 *
 * Idempotente por (documento, huella). El trabajo queda en `plataforma/_trabajo/origen-macros/<macro>/` (fuera de git).
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
// --ids <json con [ids]>: sube los archivos de esos documentos (29-nov-2026). --todo: sin retener nada (Gabriel: «los
// retenidos también se suben»; lo sensible queda cerrado por el perímetro del documento, no por no subirlo).
const idsFijos = opc('--ids') ? JSON.parse(await readFile(opc('--ids'), 'utf8')) : null
const todoSeSube = argv.includes('--todo')
const macro = opc('--macro') ?? (idsFijos ? 'lista' : null)
if (!macro) throw new Error('Falta --macro o --ids')
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const db = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL, produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const BASE = path.resolve('Procesos Iberia')
const TRABAJO = path.resolve('plataforma/_trabajo/origen-macros', macro)
await mkdir(TRABAJO, { recursive: true })

// Los documentos del macroproceso: los dados de alta por su revisión y los del inventario enlazados a sus procesos.
const { data: altas, error } = await db.schema('sgc').from('documento').select('id, codigo, titulo, archivos, datos_sensibles, perimetro').like('nota', `Revisión a fondo del macroproceso ${macro}%`)
if (error) throw error
const { data: procs } = await db.schema('sgc').from('proceso').select('ref, codigo_informe').is('escenario_id', null).eq('estado', 'vigente')
const refs = procs.filter((p) => p.codigo_informe === macro || (p.codigo_informe ?? '').startsWith(`${macro}.`)).map((p) => p.ref)
const { data: enlaces } = await db.schema('sgc').from('documento_proceso').select('documento_id').in('proceso_ref', refs).neq('estado', 'descartado')
const ids = [...new Set(enlaces.map((e) => e.documento_id))].filter((id) => !altas.some((a) => a.id === id))
// Por tandas: con cientos de ids la dirección de la consulta pasa del largo que acepta PostgREST.
const enTandas = async (xs, f) => { const out = []; for (let i = 0; i < xs.length; i += 150) { const { data, error: e } = await f(xs.slice(i, i + 150)); if (e) throw e; out.push(...data) } return out }
const inventario = await enTandas(ids, (t) => db.schema('sgc').from('documento').select('id, codigo, titulo, archivos, datos_sensibles, perimetro').in('id', t))
const docs = idsFijos
  ? await enTandas(idsFijos, (t) => db.schema('sgc').from('documento').select('id, codigo, titulo, archivos, datos_sensibles, perimetro').in('id', t))
  : [...altas, ...inventario]
// Lo ya disponible no se vuelve a subir; lo que la carga grande ya convirtió (manifiesto + pdf-final) se reusa.
const hechos = await enTandas(docs.map((d) => d.id), (t) => db.schema('sgc').from('documento_archivo').select('documento_id, huella, estado').in('documento_id', t))
const yaDisponible = new Set((hechos ?? []).filter((h) => h.estado === 'disponible').map((h) => `${h.documento_id}|${h.huella}`))
const CARGA = path.resolve('plataforma/_trabajo/documentos-pdf')
const manifiesto = existsSync(path.join(CARGA, 'manifiesto.json')) ? JSON.parse(await readFile(path.join(CARGA, 'manifiesto.json'), 'utf8')) : []
const pdfDeHuella = new Map(manifiesto.filter((a) => a.pdf).map((a) => [a.hash, path.join(CARGA, 'pdf-final', a.pdf)]))
console.log(`${docs.length} documentos`)
const OFFICE = new Set(['.doc', '.docx', '.rtf', '.xls', '.xlsx', '.ppt', '.pptx'])
const LIBRE = new Set(['.vsd', '.vsdx', '.pub'])
const IMAGEN = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.bmp', '.gif', '.psd'])
const SOFFICE = ['C:/Program Files/LibreOffice/program/soffice.exe', 'C:/Program Files (x86)/LibreOffice/program/soffice.exe'].find((x) => existsSync(x))
// Archivos que la revisión marcó «solo metadatos» (registros llenos con datos personales o de salud, 28-nov-2026): se
// retienen —no se suben ni se transcriben— aunque el documento no sea de perímetro sensible.
const retener = new Set()
const revision = path.resolve('plataforma/propuestas/macros', macro, 'documentos.json')
if (existsSync(revision)) {
  let D = JSON.parse(await readFile(revision, 'utf8'))
  if (!Array.isArray(D)) D = D.documentos ?? []
  for (const x of D) for (const a of x.archivos ?? []) if (a?.ruta && /solo metadatos|no transcribir/i.test(a.nota ?? '')) retener.add(a.ruta)
}
const tareas = []
for (const d of docs) {
  for (const [orden, ruta] of (d.archivos ?? []).entries()) {
    const src = path.join(BASE, ruta.replace(/\\/g, path.sep))
    if (!existsSync(src)) { tareas.push({ d, ruta, orden, estado: 'falta' }); continue }
    const bytes = await readFile(src)
    const huella = createHash('sha256').update(bytes).digest('hex')
    const ext = path.extname(ruta).toLowerCase()
    if (yaDisponible.has(`${d.id}|${huella}`)) continue
    const t = { d, ruta, orden, huella, ext, tam: bytes.length, src, pdf: path.join(TRABAJO, `${huella.slice(0, 20)}.pdf`) }
    const previo = pdfDeHuella.get(huella)
    if (previo && existsSync(previo) && !existsSync(t.pdf) && !revisar) await copyFile(previo, t.pdf)
    // El perímetro «datos_sensibles» restringe quién ve, no retiene (Gabriel, 28-nov-2026: «todos van»).
    if (!todoSeSube && ((d.datos_sensibles && d.perimetro !== 'datos_sensibles') || retener.has(ruta))) t.estado = 'retenido'
    else if (existsSync(t.pdf)) t.estado = 'disponible'
    else if (ext === '.pdf') { t.estado = 'disponible'; if (!revisar && !existsSync(t.pdf)) await copyFile(src, t.pdf) }
    else if (OFFICE.has(ext)) t.estado = 'convertir'
    else if (LIBRE.has(ext) && SOFFICE) t.estado = 'convertir_libre'
    else if (IMAGEN.has(ext)) t.estado = 'convertir_imagen'
    else t.estado = 'sin_conversion'
    tareas.push(t)
  }
}

// Office: una sola tanda con el convertidor de la carga grande.
const porConvertir = tareas.filter((t) => t.estado === 'convertir' && !existsSync(t.pdf))
if (porConvertir.length && !revisar) {
  const lista = path.join(TRABAJO, 'tanda.tsv')
  await writeFile(lista, porConvertir.map((t) => `${t.ruta}\t${path.basename(t.pdf)}`).join('\n'), 'utf8')
  console.log(`Convirtiendo ${porConvertir.length} archivo(s) con Office…`)
  const r = spawnSync('pwsh', ['-NoProfile', '-File', path.resolve('scripts/plataforma/documentos-pdf/word-pdf.ps1'), '-Lista', lista, '-Base', BASE, '-Salida', TRABAJO], { stdio: 'inherit', timeout: 20 * 60_000 })
  if (r.status !== 0) console.warn('El convertidor terminó con errores; lo que no convirtió queda pendiente.')
}
// Visio y Publisher: uno por uno con LibreOffice (deja <nombre>.pdf en una carpeta propia; se renombra a la huella).
for (const t of tareas.filter((x) => x.estado === 'convertir_libre' && !existsSync(x.pdf))) {
  if (revisar) continue
  const dir = path.join(TRABAJO, `libre-${t.huella.slice(0, 12)}`)
  await mkdir(dir, { recursive: true })
  spawnSync(SOFFICE, ['--headless', '--convert-to', 'pdf', '--outdir', dir, t.src], { stdio: 'ignore', timeout: 3 * 60_000 })
  const hecho = path.join(dir, `${path.basename(t.src, path.extname(t.src))}.pdf`)
  if (existsSync(hecho)) await copyFile(hecho, t.pdf)
}
// Imágenes: un PDF de una página para la vista previa (Pillow, en el sitio de usuario).
for (const t of tareas.filter((x) => x.estado === 'convertir_imagen')) {
  if (!revisar && !existsSync(t.pdf)) {
    spawnSync('python', [path.resolve('scripts/plataforma/procesos/imagen-a-pdf.py'), t.src, t.pdf], { stdio: 'ignore', timeout: 2 * 60_000 })
  }
  t.estado = existsSync(t.pdf) ? 'disponible' : 'sin_conversion'
}
for (const t of tareas) if (t.estado === 'convertir_libre') t.estado = existsSync(t.pdf) ? 'disponible' : 'sin_conversion'
for (const t of tareas) if (t.estado === 'convertir') t.estado = existsSync(t.pdf) ? 'disponible' : 'pendiente_plan'

for (const t of tareas) {
  console.log(`${t.d.codigo} · ${path.basename(t.ruta)} → ${t.estado}`)
  if (revisar || t.estado === 'falta') continue
  let pdf_ruta = null, pdf_tamano = null
  if (t.estado === 'disponible') {
    const cuerpo = await readFile(t.pdf)
    pdf_ruta = `pdf/${t.huella}.pdf`
    pdf_tamano = cuerpo.length
    const { error: eu } = await db.storage.from('documentos').upload(pdf_ruta, cuerpo, { contentType: 'application/pdf', upsert: true })
    if (eu) { console.warn('  no subió:', eu.message); continue }
  }
  // Sin PDF: se sube el editable como original (Gabriel, 29-nov-2026). Tope del proyecto: 50 MB por archivo.
  let original_ruta = null
  if (t.estado !== 'disponible' && t.estado !== 'retenido' && t.tam <= 50 * 1024 * 1024) {
    const ruta = `original/${t.huella}${t.ext}`
    const { error: eo } = await db.storage.from('documentos').upload(ruta, await readFile(t.src), { contentType: 'application/octet-stream', upsert: true })
    if (eo) console.warn('  original no subió:', eo.message)
    else original_ruta = ruta
  }
  const { error: ei } = await db.schema('sgc').from('documento_archivo').upsert({
    documento_id: t.d.id, nombre: path.basename(t.ruta), formato: t.ext.replace('.', ''), huella: t.huella, tamano_original: t.tam,
    estado: t.estado, pdf_ruta, pdf_tamano, paginas: null, original_ruta, orden: t.orden, actualizado_en: new Date().toISOString(),
    ...(t.estado === 'retenido' ? { transcripcion: 'Retenido: registro con datos personales o de salud; solo metadatos, no se transcribe hasta sanearlo.' } : {}),
    ...(todoSeSube ? { transcripcion: null } : {}),
  }, { onConflict: 'documento_id,huella' })
  if (ei) console.warn('  fila:', ei.message)
}
const n = (e) => tareas.filter((t) => t.estado === e).length
console.log(`Disponibles ${n('disponible')} · sin conversión ${n('sin_conversion')} · pendientes ${n('pendiente_plan')} · faltan ${n('falta')}${revisar ? ' (revisión: no se subió nada)' : ''}`)
void stat
