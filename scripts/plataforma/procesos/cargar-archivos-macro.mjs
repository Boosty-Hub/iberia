/**
 * Carga la transcripción archivo por archivo de un macroproceso (28-nov-2026, Gabriel: «todo debe estar transcrito en la
 * plataforma»). Lee `plataforma/propuestas/macros/<macro>/archivos/*.json`, uno por archivo de origen:
 *   - clase "version": otra versión o copia del texto del documento → `sgc.documento_version` como «histórica»;
 *   - clase "registro": un formato LLENO → `sgc.documento_registro`;
 *   - "duplicado" y "sin_texto": no se cargan (se informan).
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/cargar-archivos-macro.mjs --macro 1.1 [--revisar] [--destino produccion --confirmo]
 *
 * Idempotente por (documento, archivo de origen).
 *
 * Imágenes (28-nov-2026): un bloque {"tipo":"imagen","huella","pie"} cita una imagen optimizada que dejó
 * `extraer-imagenes.py` en `plataforma/propuestas/macros/_continuar/imgs/<huella>.webp`. Aquí se sube al bucket
 * `documentos-imagenes` (nombre = huella) y se anota en `sgc.documento_imagen`. Una huella que no existe en disco
 * se quita del contenido y se avisa.
 * Tipología: si el archivo trae "tipologia" válida, se la pone al documento (la que leyó el agente manda sobre el código YY).
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { resolutorDeIds } from './resolver-id.mjs'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const macro = opc('--macro')
if (!macro) throw new Error('Falta --macro')
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const raiz = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL, produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const sgc = raiz.schema('sgc')
const resolver = resolutorDeIds(sgc, produccion)
const carpeta = opc('--carpeta') ? path.resolve(opc('--carpeta')) : path.resolve('plataforma/propuestas/macros', macro, 'archivos')

const fecha = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f ?? '') ? f : null)
const contenido = (t) => ({
  control: { elaboro: t.control?.elaboro ?? null, reviso: t.control?.reviso ?? null, aprobo: t.control?.aprobo ?? null, elaboracion: t.control?.elaboracion ?? null, actualizacion: t.control?.actualizacion ?? null, version_original: t.version ?? null },
  secciones: (t.secciones ?? []).map((s) => ({ titulo: s.titulo ?? '', bloques: (s.bloques ?? []).filter((b) => b && b.tipo) })),
})
const IMGS = path.resolve('plataforma/propuestas/macros/_continuar/imgs')
const TIPOLOGIAS = new Set(['manual', 'politica', 'norma', 'programa_plan', 'procedimiento', 'instruccion', 'especificacion', 'metodo_analisis', 'formato_registro', 'organigrama', 'mapa_proceso', 'diagrama_flujo', 'mision_vision'])
const subidas = new Set()
const cuenta = { version: 0, registro: 0, duplicado: 0, sin_texto: 0, ya: 0, imagenes: 0, sin_imagen: 0 }
/** Sube las imágenes citadas por los bloques y devuelve las secciones sin las que no existen. */
async function conImagenes(documentoId, t, secciones) {
  for (const s of secciones) {
    const ok = []
    for (const b of s.bloques) {
      if (b.tipo !== 'imagen') { ok.push(b); continue }
      const huella = String(b.huella ?? '')
      const ruta = path.join(IMGS, `${huella}.webp`)
      if (!/^[0-9a-f]{64}$/.test(huella) || !(await stat(ruta).catch(() => null))) { cuenta.sin_imagen++; console.warn(`  imagen sin archivo: ${huella.slice(0, 12)}`); continue }
      if (!revisar) {
        const bytes = await readFile(ruta)
        if (!subidas.has(huella)) {
          const { error } = await raiz.storage.from('documentos-imagenes').upload(`${huella}.webp`, bytes, { contentType: 'image/webp', upsert: true })
          if (error) throw new Error(`imagen ${huella.slice(0, 12)}: ${error.message}`)
          subidas.add(huella)
        }
        const { error } = await sgc.from('documento_imagen').upsert({
          documento_id: documentoId, huella, ruta: `${huella}.webp`, ancho: b.ancho ?? null, alto: b.alto ?? null, bytes: bytes.length,
          pie: (b.pie ?? '').slice(0, 300) || null, origen_archivo: t.archivo ?? null,
        }, { onConflict: 'documento_id,huella' })
        if (error) throw new Error(`documento_imagen: ${error.message}`)
      }
      cuenta.imagenes++
      ok.push({ tipo: 'imagen', huella, ...(b.pie ? { pie: String(b.pie).slice(0, 300) } : {}), ...(b.ancho ? { ancho: b.ancho, alto: b.alto } : {}) })
    }
    s.bloques = ok
  }
  return secciones
}
const cargados = []
for (const f of (await readdir(carpeta)).filter((x) => x.endsWith('.json')).sort((a, b) => parseInt(a) - parseInt(b))) {
  const t = JSON.parse(await readFile(path.join(carpeta, f), 'utf8'))
  cuenta[t.clase] = (cuenta[t.clase] ?? 0) + 1
  // En producción, el id de un documento dado de alta en pruebas se traduce por código y título.
  if (t.documento_id) t.documento_id = await resolver(t.documento_id)
  // Sin id (documento dado de alta por la revisión): se busca por el archivo de origen entre los archivos del documento.
  if (!t.documento_id) {
    // Por el título de su documento; si no, por la ruta (en el literal de arreglo de PostgREST la barra invertida va doble).
    let { data: candidatos } = t.titulo_documento ? await sgc.from('documento').select('id, codigo, titulo').eq('titulo', t.titulo_documento) : { data: [] }
    if (!candidatos?.length) ({ data: candidatos } = await sgc.from('documento').select('id, codigo, titulo').contains('archivos', [t.archivo.split(String.fromCharCode(92)).join(String.fromCharCode(92, 92))]))
    const c = (candidatos ?? []).find((x) => !t.codigo || x.codigo === t.codigo) ?? candidatos?.[0]
    if (!c) { console.warn(`Sin documento para ${t.archivo}`); continue }
    t.documento_id = c.id
  }
  if (t.clase !== 'version' && t.clase !== 'registro') {
    console.log(`${t.codigo} · ${path.basename(t.archivo ?? '')} → ${t.clase}: ${t.nota ?? ''}`)
    // La copia de algo ya transcrito: se anota en su archivo, para que «Archivo de origen» diga dónde está su contenido.
    if (!revisar && t.documento_id && t.archivo) {
      const texto = t.clase === 'duplicado' ? `Mismo contenido que lo ya transcrito: ${t.nota ?? ''}`
        : t.clase === 'solo_origen' ? `Mismo contenido que el original, sin transcribir: ${t.nota ?? ''}` : `No se pudo leer: ${t.nota ?? ''}`
      await sgc.from('documento_archivo').update({ transcripcion: texto.slice(0, 500) }).eq('documento_id', t.documento_id).eq('nombre', path.basename(t.archivo.replace(/\\/g, '/')))
    }
    continue
  }
  if (!revisar && TIPOLOGIAS.has(t.tipologia)) await sgc.from('documento').update({ tipologia: t.tipologia }).eq('id', t.documento_id)
  if (t.secciones) t.secciones = await conImagenes(t.documento_id, t, t.secciones)
  if (t.clase === 'registro') {
    const { data: ya } = await sgc.from('documento_registro').select('id').eq('documento_id', t.documento_id).eq('archivo_ruta', t.archivo).maybeSingle()
    if (ya) { cuenta.ya++; continue }
    console.log(`${t.codigo} · registro «${t.titulo}»`)
    if (!revisar) {
      const { error } = await sgc.from('documento_registro').insert({ documento_id: t.documento_id, titulo: (t.titulo ?? path.basename(t.archivo)).slice(0, 300), fecha: fecha(t.fecha), contenido: contenido(t), archivo_ruta: t.archivo, origen: 'transcripcion', nota: t.nota ?? null, creado_por: null })
      if (error) throw new Error(`${f}: ${error.message}`)
    }
  } else {
    const { data: vs } = await sgc.from('documento_version').select('numero, archivo_ruta').eq('documento_id', t.documento_id)
    if ((vs ?? []).some((v) => v.archivo_ruta === t.archivo)) { cuenta.ya++; continue }
    const numero = Math.max(0, ...(vs ?? []).map((v) => v.numero)) + 1
    console.log(`${t.codigo} · versión ${numero} «${t.titulo}»`)
    cargados.push(t.documento_id)
    if (!revisar) {
      const { error } = await sgc.from('documento_version').insert({
        documento_id: t.documento_id, numero, etiqueta: [t.version ? `Versión ${t.version}` : null, fecha(t.fecha)?.slice(0, 4)].filter(Boolean).join(' · ') || path.basename(t.archivo).slice(0, 80),
        fecha: fecha(t.fecha), estado: 'historica', origen: 'transcripcion', archivo_ruta: t.archivo, contenido: contenido(t), motivo: `Transcripción del original. ${t.nota ?? ''}`.slice(0, 1000), creado_por: null,
      })
      if (error) throw new Error(`${f}: ${error.message}`)
    }
  }
}
// Un documento activo que solo quedó con versiones históricas: la más nueva pasa a «transcripción por validar».
if (!revisar) {
  const ids = [...new Set(cargados)]
  for (const id of ids) {
    const { data: d } = await sgc.from('documento').select('estado').eq('id', id).maybeSingle()
    if (!d || !['vigente', 'sin_determinar', 'borrador'].includes(d.estado)) continue
    const { data: vs } = await sgc.from('documento_version').select('id, estado, fecha, numero').eq('documento_id', id)
    if (!vs?.length || vs.some((v) => ['transcripcion', 'vigente', 'borrador', 'en_revision'].includes(v.estado))) continue
    const ult = vs.sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '') || b.numero - a.numero)[0]
    await sgc.from('documento_version').update({ estado: 'transcripcion' }).eq('id', ult.id)
  }
}
console.log(JSON.stringify(cuenta), revisar ? '(revisión: no se escribió nada)' : 'Listo.')
