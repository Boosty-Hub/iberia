/**
 * Suma imágenes (y tipología) a lo que YA está cargado, sin crear versiones nuevas: reescribe el contenido de la versión
 * o el registro de cada (documento, archivo de origen) con las secciones de su salida en disco. Solo toca filas de
 * transcripción que nadie ha editado (versión `historica` o `transcripcion`, o registro sin edición).
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/actualizar-imagenes.mjs --carpeta <carpeta> [--revisar] [--destino produccion --confirmo]
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { resolutorDeIds } from './resolver-id.mjs'

const argv = process.argv.slice(2)
const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
const revisar = argv.includes('--revisar')
const produccion = opc('--destino') === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const lista = opc('--lista') ? (await readFile(opc('--lista'), 'utf8')).split(String.fromCharCode(10)).map((x) => x.trim()).filter(Boolean) : []
const carpetas = [...lista, ...argv.flatMap((a, i) => (a === '--carpeta' ? [argv[i + 1]] : []))].map((c) => path.resolve(c))
if (!carpetas.length) throw new Error('Falta --carpeta')
const raiz = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const sgc = raiz.schema('sgc')
const resolver = resolutorDeIds(sgc, produccion)
const IMGS = path.resolve('plataforma/propuestas/macros/_continuar/imgs')
const TIPOLOGIAS = new Set(['manual', 'politica', 'norma', 'programa_plan', 'procedimiento', 'instruccion', 'especificacion', 'metodo_analisis', 'formato_registro', 'organigrama', 'mapa_proceso', 'diagrama_flujo', 'mision_vision'])
const cuenta = { filas: 0, imagenes: 0, sin_fila: 0, tipologias: 0 }
const subidas = new Set()

for (const carpeta of carpetas) {
  for (const f of (await readdir(carpeta)).filter((x) => /^\d+-.*\.json$/.test(x))) {
    const t = JSON.parse(await readFile(path.join(carpeta, f), 'utf8'))
    if ((t.clase !== 'version' && t.clase !== 'registro') || !t.documento_id) continue
    const hayImagen = (t.secciones ?? []).some((s) => (s.bloques ?? []).some((b) => b?.tipo === 'imagen'))
    if (!hayImagen && !TIPOLOGIAS.has(t.tipologia)) continue
    const id = await resolver(t.documento_id)
    if (!id) { cuenta.sin_fila++; console.warn(`Sin documento: ${t.codigo} · ${t.archivo}`); continue }
    if (!revisar && TIPOLOGIAS.has(t.tipologia)) { await sgc.from('documento').update({ tipologia: t.tipologia }).eq('id', id); cuenta.tipologias++ }
    if (!hayImagen) continue
    const tabla = t.clase === 'registro' ? 'documento_registro' : 'documento_version'
    let q = sgc.from(tabla).select('id, contenido').eq('documento_id', id).eq('archivo_ruta', t.archivo)
    if (t.clase === 'version') q = q.in('estado', ['historica', 'transcripcion'])
    const { data: filas, error } = await q
    if (error) throw new Error(error.message)
    if (!filas.length) { cuenta.sin_fila++; continue }
    const secciones = []
    for (const s of t.secciones ?? []) {
      const bloques = []
      for (const b of (s.bloques ?? []).filter((x) => x && x.tipo)) {
        if (b.tipo !== 'imagen') { bloques.push(b); continue }
        const ruta = path.join(IMGS, `${b.huella}.webp`)
        if (!/^[0-9a-f]{64}$/.test(b.huella ?? '') || !(await stat(ruta).catch(() => null))) continue
        if (!revisar) {
          const bytes = await readFile(ruta)
          if (!subidas.has(b.huella)) {
            const r = await raiz.storage.from('documentos-imagenes').upload(`${b.huella}.webp`, bytes, { contentType: 'image/webp', upsert: true })
            if (r.error) throw new Error(r.error.message)
            subidas.add(b.huella)
          }
          const r = await sgc.from('documento_imagen').upsert({ documento_id: id, huella: b.huella, ruta: `${b.huella}.webp`, ancho: b.ancho ?? null, alto: b.alto ?? null, bytes: bytes.length, pie: (b.pie ?? '').slice(0, 300) || null, origen_archivo: t.archivo }, { onConflict: 'documento_id,huella' })
          if (r.error) throw new Error(r.error.message)
        }
        cuenta.imagenes++
        bloques.push({ tipo: 'imagen', huella: b.huella, ...(b.pie ? { pie: String(b.pie).slice(0, 300) } : {}), ...(b.ancho ? { ancho: b.ancho, alto: b.alto } : {}) })
      }
      secciones.push({ titulo: s.titulo ?? '', bloques })
    }
    cuenta.filas++
    if (!revisar) {
      const r = await sgc.from(tabla).update({ contenido: { ...(filas[0].contenido ?? {}), secciones } }).eq('id', filas[0].id)
      if (r.error) throw new Error(r.error.message)
    }
  }
}
console.log(JSON.stringify(cuenta), revisar ? '(revisión: no se escribió nada)' : 'Listo.')
