/**
 * Los bloques de audio que se mandan a transcribir (validación grabada, fase 2).
 *
 * Cada parte de 15 s de un tramo es un trozo del MISMO archivo: solo la parte 0 trae la cabecera (EBML en webm,
 * ftyp+moov en mp4) y las demás empiezan a mitad de un Cluster (medido el 4-dic-2026). Por eso un tramo se une entero
 * —parte 0, 1, 2… en orden— y eso es un archivo válido. Solo si un tramo pasa del tope del bucket de trabajo se corta,
 * y siempre en el borde de un Cluster (webm) o de un `moof` (mp4), con la cabecera delante.
 *
 * El crudo (bucket `validaciones`) no se toca: los bloques van al bucket `validaciones-trabajo`.
 * Sin Next y con rutas relativas: lo carga la función de fondo de Netlify.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

/** Tope por bloque (el bucket de trabajo admite 100 MB; se deja margen). A 64 kbps son ~3 h de audio. */
export const TOPE_BLOQUE = 90 * 1024 * 1024

export type Bloque = { tramo: number; desde_indice: number; hasta_indice: number; inicio_ms: number; desfase_ms: number; ruta: string; bytes: number; mime: string }

type Parte = { tramo: number; indice: number; ruta: string; bytes: number }
type Tramo = { numero: number; inicio_ms: number; mime: string }

const CLUSTER = Buffer.from([0x1f, 0x43, 0xb6, 0x75])

/** Dónde empiezan los grupos que se pueden cortar: los Cluster de webm o los `moof` de mp4. */
function cortes(b: Buffer, mp4: boolean): number[] {
  const xs: number[] = []
  if (mp4) {
    // Cajas de primer nivel: [tamaño 4][tipo 4].
    let i = 0
    while (i + 8 <= b.length) {
      const tam = b.readUInt32BE(i)
      const tipo = b.toString('latin1', i + 4, i + 8)
      if (tipo === 'moof') xs.push(i)
      if (tam < 8) break
      i += tam
    }
    return xs
  }
  let i = b.indexOf(CLUSTER)
  while (i >= 0) { xs.push(i); i = b.indexOf(CLUSTER, i + 4) }
  return xs
}

/** El tiempo (ms desde el inicio del tramo) del Cluster que empieza en `pos` (su Timecode, id 0xE7). */
function tiempoCluster(b: Buffer, pos: number): number {
  // Cluster id (4) + tamaño (vint) → primer hijo, que en MediaRecorder es el Timecode.
  let i = pos + 4
  const largo = (x: number) => { let n = 1; for (let m = 0x80; m && !(x & m); m >>= 1) n++; return n }
  i += largo(b[i])
  if (b[i] !== 0xe7) return 0
  i += 1
  const l = largo(b[i]); const tam = b[i] & (0xff >> l)
  let v = tam
  for (let k = 1; k < l; k++) v = v * 256 + b[i + k]
  i += l
  let t = 0
  for (let k = 0; k < v; k++) t = t * 256 + b[i + k]
  return t // en ms (TimecodeScale por defecto de MediaRecorder: 1 ms)
}

async function bajar(db: SupabaseClient, ruta: string): Promise<Buffer> {
  for (let intento = 1; ; intento++) {
    const { data, error } = await db.storage.from('validaciones').download(ruta)
    if (data) return Buffer.from(await data.arrayBuffer())
    if (intento >= 3) throw new Error(`No se pudo bajar ${ruta}: ${error?.message ?? 'sin respuesta'}`)
    await new Promise((r) => setTimeout(r, 1000 * intento))
  }
}

/** Baja las partes de una sesión, arma los bloques y los sube al bucket de trabajo. Devuelve lo subido. */
export async function armarBloques(db: SupabaseClient, sesion: string, alPaso?: (texto: string) => Promise<void>): Promise<Bloque[]> {
  const sgc = db.schema('sgc')
  const [{ data: tramos, error: e1 }, { data: partes, error: e2 }] = await Promise.all([
    sgc.from('validacion_tramo').select('numero, inicio_ms, mime').eq('sesion_id', sesion).order('numero'),
    sgc.from('validacion_parte').select('tramo, indice, ruta, bytes').eq('sesion_id', sesion).order('tramo').order('indice').limit(20_000),
  ])
  if (e1 || e2) throw new Error(`No se pudieron leer las partes: ${(e1 ?? e2)!.message}`)
  const salida: Bloque[] = []
  for (const t of (tramos ?? []) as Tramo[]) {
    const ps = ((partes ?? []) as Parte[]).filter((p) => p.tramo === t.numero)
    if (!ps.length) continue
    // Solo lo seguido desde la parte 0: un hueco corta el archivo (lo que viene después no se puede decodificar).
    const seguidas: Parte[] = []
    for (let i = 0; i < ps.length && ps[i].indice === i; i++) seguidas.push(ps[i])
    if (!seguidas.length) continue
    await alPaso?.(`Uniendo el audio del tramo ${t.numero} (${seguidas.length} partes)`)
    const trozos: Buffer[] = new Array(seguidas.length)
    for (let i = 0; i < seguidas.length; i += 8) {
      const lote = seguidas.slice(i, i + 8)
      const bs = await Promise.all(lote.map((p) => bajar(db, p.ruta)))
      bs.forEach((b, k) => { trozos[i + k] = b })
    }
    const todo = Buffer.concat(trozos)
    const mp4 = t.mime.includes('mp4')
    const ext = mp4 ? 'mp4' : 'webm'
    const tipo = mp4 ? 'audio/mp4' : 'audio/webm'
    // Los grupos que caben en un bloque (casi siempre, uno solo: el tramo entero).
    const grupos: { desde: number; hasta: number; desfase: number }[] = []
    if (todo.length <= TOPE_BLOQUE) grupos.push({ desde: 0, hasta: todo.length, desfase: 0 })
    else {
      const cs = cortes(todo, mp4)
      if (!cs.length) throw new Error(`El tramo ${t.numero} no tiene dónde cortarse`)
      const cabecera = cs[0]
      let desde = 0
      for (let k = 1; k <= cs.length; k++) {
        const fin = k < cs.length ? cs[k] : todo.length
        if (fin - desde + (desde ? cabecera : 0) > TOPE_BLOQUE && k > 1 && cs[k - 1] > desde) {
          const corte = cs[k - 1]
          grupos.push({ desde, hasta: corte, desfase: desde && !mp4 ? tiempoCluster(todo, desde) : 0 })
          desde = corte
        }
      }
      grupos.push({ desde, hasta: todo.length, desfase: desde && !mp4 ? tiempoCluster(todo, desde) : 0 })
    }
    for (let g = 0; g < grupos.length; g++) {
      const { desde, hasta, desfase } = grupos[g]
      const cs = desde ? cortes(todo, mp4) : []
      const cuerpo = desde ? Buffer.concat([todo.subarray(0, cs[0]), todo.subarray(desde, hasta)]) : todo.subarray(desde, hasta)
      const ruta = `${sesion}/${t.numero}-${g}.${ext}`
      const { error } = await db.storage.from('validaciones-trabajo').upload(ruta, cuerpo, { contentType: tipo, upsert: true })
      if (error) throw new Error(`No se pudo subir el bloque ${ruta}: ${error.message}`)
      salida.push({ tramo: t.numero, desde_indice: seguidas[0].indice, hasta_indice: seguidas[seguidas.length - 1].indice, inicio_ms: t.inicio_ms, desfase_ms: desfase, ruta, bytes: cuerpo.length, mime: tipo })
    }
  }
  return salida
}

/** Borra los bloques de trabajo de una sesión (el crudo queda). */
export async function borrarBloques(db: SupabaseClient, bloques: Bloque[]): Promise<void> {
  if (!bloques.length) return
  await db.storage.from('validaciones-trabajo').remove(bloques.map((b) => b.ruta))
}
