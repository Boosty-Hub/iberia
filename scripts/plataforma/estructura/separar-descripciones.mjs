/**
 * Separa las descripciones de cargo: de los 21 documentos «Descripciones de cargo — <área>» (uno por carpeta del
 * levantamiento) a un documento vivo por cargo, de tipología `descripcion_cargo`, enlazado al cargo (migración
 * 20261129130000_descripcion_cargo). Lo decide plataforma/_trabajo/estructura/mapa-descripciones.csv (237 versiones):
 *
 *   · «cargo del catálogo» (168) → versiones del documento de su cargo: la más reciente queda «transcripción» (por
 *     validar: al enviarla y aprobarla es la primera vigente) y las anteriores «histórica»;
 *   · «sin cargo en catálogo» (59) → el documento del cargo histórico (activo = false; lo crea, con aprobación,
 *     proponer-catalogo.mjs), obsoleto y solo con versiones históricas. Si el cargo histórico aún no está aprobado, esas
 *     versiones esperan y salen en el informe;
 *   · «plantilla del formato» (10) → se descartan: se quedan en su documento de formato, sin cargo.
 * Un cargo descrito que no es sinónimo global («Auxiliar de Oficina», decisión del dueño del 30-nov-2026) va al cargo que
 * dice el ÁREA de su carpeta (`cargoPorArea`, la misma regla de los vínculos y los flujos): Contabilidad → Auxiliar de
 * Contabilidad, SSL → Auxiliar del Servicio SST; en otra área espera (sale en el informe), aunque el mapa traiga un cargo.
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/separar-descripciones.mjs [--revisar] [--destino produccion --confirmo]
 *
 * Se MUEVEN las versiones (no se copian: conservan su id, su texto y su auditoría), con su archivo de origen y sus
 * imágenes. Cada documento nuevo hereda del contenedor el proceso (3.6.11), el perímetro y sus enlaces (como sugeridos).
 * Un contenedor que queda vacío pasa a «retirado». En pruebas los ids de las versiones no son los de producción: se
 * ubican por documento + número de versión + archivo.
 *
 * Idempotente: una versión que ya está en el documento de su cargo no se vuelve a mover.
 * Informe: plataforma/_trabajo/estructura/informes/descripciones-<destino>.md
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { CARPETA, base, cargoPorArea, csv, hoyCaracas, o, opciones, plano, proyecto, todo } from './comun.mjs'

const { produccion, revisar } = opciones()
const { admin, nombre: destino } = proyecto(produccion)
const sgc = admin.schema('sgc')
const HOY = hoyCaracas()

const mapa = csv('mapa-descripciones.csv')
const titulos = [...new Set(mapa.map((m) => m.documento))]
const [cargos, contenedores, propios, plazas] = await Promise.all([
  todo(admin, 'org', (s) => s.from('cargo').select('id, clave, nombre, sinonimos, activo')),
  todo(admin, 'sgc', (s) => s.from('documento').select('id, codigo, titulo, estado, proceso_ref, proceso_xx, tipo_yy, perimetro, datos_sensibles, archivos, nota').in('titulo', titulos)),
  todo(admin, 'sgc', (s) => s.from('documento').select('id, codigo, titulo, estado, cargo_id, archivos').eq('tipologia', 'descripcion_cargo').neq('estado', 'retirado')),
  todo(admin, 'org', (s) => s.from('plaza').select('cargo_id').is('escenario_id', null).filter('vigencia', 'cs', `[${HOY},${HOY}]`)),
])
const contPorTitulo = new Map(contenedores.map((d) => [d.titulo, d]))
const ids = [...contenedores, ...propios].map((d) => d.id)
const versiones = ids.length ? await todo(admin, 'sgc', (s) => s.from('documento_version').select('id, documento_id, numero, archivo_ruta, fecha, estado, contenido').in('documento_id', ids)) : []
const cargoPorClave = new Map(cargos.map((c) => [c.clave, c]))
const cargoPorId = new Map(cargos.map((c) => [c.id, c]))
const historicoPor = new Map()
for (const c of cargos.filter((x) => !x.activo)) for (const n of [c.nombre, ...(c.sinonimos ?? [])]) historicoPor.set(plano(n), c)
const docDeCargo = new Map(propios.map((d) => [d.cargo_id, d]))
const idsPropios = new Set(propios.map((d) => d.id))

// ── Ubicar cada versión del mapa ────────────────────────────────────────────
const inf = { plantillas: 0, esperan: [], noHallada: [], yaMovidas: 0, porMover: 0, cargos: new Map(), porArea: [] }
const mover = new Map() // cargo_id → [{ v, m, contenedor }]
for (const m of mapa) {
  if (m.estado_mapeo.startsWith('plantilla')) { inf.plantillas++; continue }
  // La regla por área manda sobre el mapa: el área de la carpeta decide el cargo.
  const pa = cargoPorArea(m.cargo_descrito, [m.area_descrita, m.documento, m.carpeta])
  if (pa?.porConfirmar) { inf.esperan.push(`${m.documento} v${m.numero_version} (${m.cargo_descrito}): ${pa.porConfirmar}`); continue }
  const cargo = pa?.clave
    ? cargoPorClave.get(pa.clave)
    : m.estado_mapeo === 'cargo del catálogo'
      ? cargoPorClave.get(m.clave) ?? cargoPorId.get(m.cargo_id)
      : historicoPor.get(plano(m.grupo_separacion.replace(/^sin-catalogo:/, '')))
  if (pa?.clave) inf.porArea.push(`${m.archivo} («${m.cargo_descrito}», ${pa.texto}) → ${cargo?.nombre ?? pa.clave}${m.clave && m.clave !== pa.clave ? ` (el mapa decía ${m.clave})` : ''}`)
  if (!cargo) { inf.esperan.push(`${m.documento} v${m.numero_version} (${m.cargo_descrito}): el cargo ${m.estado_mapeo === 'cargo del catálogo' ? `«${m.clave}» no está` : 'histórico aún no está aprobado'} en ${destino}`); continue }
  const propio = docDeCargo.get(cargo.id)
  if (propio && versiones.some((v) => v.documento_id === propio.id && base(v.archivo_ruta) === m.archivo)) { inf.yaMovidas++; continue }
  const cont = contPorTitulo.get(m.documento)
  const v = cont && versiones.find((x) => x.documento_id === cont.id && x.numero === Number(m.numero_version) && base(x.archivo_ruta) === m.archivo)
  if (!v) { inf.noHallada.push(`${m.documento} v${m.numero_version} · ${m.archivo}`); continue }
  if (!['transcripcion', 'historica'].includes(v.estado)) { inf.noHallada.push(`${m.documento} v${m.numero_version}: está «${v.estado}», no se mueve`); continue }
  mover.set(cargo.id, [...(mover.get(cargo.id) ?? []), { v, m, cont }])
  inf.porMover++
}

const sinDescripcion = [...new Set(plazas.map((p) => p.cargo_id))].filter((id) => !docDeCargo.has(id) && !mover.has(id)).map((id) => cargoPorId.get(id)?.nombre).filter(Boolean).sort()
const escribirInforme = (hechos) => {
  mkdirSync(path.join(CARPETA, 'informes'), { recursive: true })
  const archivo = path.join(CARPETA, 'informes', `descripciones-${destino}.md`)
  const sec = (t, l) => [`## ${t} (${l.length})`, '', ...(l.length ? l.map((x) => `- ${x}`) : ['- (nada)']), ''].join('\n')
  writeFileSync(archivo, [
    `# Descripciones de cargo · ${destino} · ${HOY}`, '',
    `${mapa.length} versiones en el mapa: ${inf.porMover} por mover${revisar ? ' (revisión: no se movió nada)' : ''}, ${inf.yaMovidas} ya estaban en el documento de su cargo, ${inf.plantillas} plantillas descartadas (se quedan en su formato), ${inf.esperan.length} esperan su cargo y ${inf.noHallada.length} no se hallaron.`, '',
    sec('Documentos de cargo', hechos),
    sec('Esperan (el cargo no está en el destino)', inf.esperan),
    sec('No se hallaron (o no están en un estado que se mueva)', inf.noHallada),
    sec('Por la regla de área (decisión del dueño, 30-nov-2026)', inf.porArea),
    sec('Cargos con plaza vigente y sin ninguna descripción (las redacta Capital Humano)', sinDescripcion),
  ].join('\n'))
  return archivo
}
if (revisar) {
  const l = [...mover].map(([id, xs]) => `${cargoPorId.get(id).nombre}${cargoPorId.get(id).activo ? '' : ' (histórico)'}: ${xs.length} versión(es)${docDeCargo.has(id) ? ' (documento ya existe)' : ''}`)
  console.log(`${destino}: ${inf.porMover} versiones por mover a ${mover.size} documentos; ${inf.yaMovidas} ya movidas; ${inf.plantillas} plantillas; ${inf.esperan.length} esperan; ${inf.noHallada.length} no halladas. Informe: ${escribirInforme(l.sort())}`)
  process.exit(0)
}

// ── Mover ───────────────────────────────────────────────────────────────────
const hechos = []
const archivosSalen = new Map() // contenedor → rutas que se fueron
const fechaDe = (x) => (/^\d{4}-\d{2}-\d{2}$/.test(x.m.fecha_pie ?? '') ? x.m.fecha_pie : x.v.fecha ?? '')
for (const [cargoId, xs] of mover) {
  const cargo = cargoPorId.get(cargoId)
  xs.sort((a, b) => fechaDe(a).localeCompare(fechaDe(b)) || a.v.numero - b.v.numero)
  const cont = xs[0].cont
  let doc = docDeCargo.get(cargoId)
  if (!doc) {
    doc = o(await sgc.from('documento').insert({
      codigo: `II-21-40-023-${cargo.clave}`, titulo: `Descripción de cargo — ${cargo.nombre}`, estado: cargo.activo ? 'sin_determinar' : 'obsoleto',
      tipologia: 'descripcion_cargo', cargo_id: cargo.id, proceso_ref: cont.proceso_ref, proceso_xx: cont.proceso_xx, tipo_yy: cont.tipo_yy,
      perimetro: cont.perimetro, datos_sensibles: cont.datos_sensibles, fecha: fechaDe(xs.at(-1)) || null, archivos: [],
      nota: `Separada el ${HOY} de las descripciones por área (mapa-descripciones.csv).${cargo.activo ? '' : ' Cargo que ya no existe.'}`,
    }).select('id, codigo, titulo, estado, cargo_id, archivos').single())
    docDeCargo.set(cargoId, doc)
    const enl = o(await sgc.from('documento_proceso').select('proceso_ref, rol, confianza').eq('documento_id', cont.id).neq('estado', 'descartado'))
    if (enl.length) {
      o(await sgc.from('documento_proceso').upsert(enl.map((e) => ({ documento_id: doc.id, proceso_ref: e.proceso_ref, rol: e.rol, estado: 'sugerido', confianza: e.confianza,
        razon: `Descripción separada de «${cont.titulo}».`, origen: 'separar-descripciones', decidido_por: null, decidido_en: null })), { onConflict: 'documento_id,proceso_ref', ignoreDuplicates: true }))
    }
  }
  let numero = Math.max(0, ...versiones.filter((v) => v.documento_id === doc.id).map((v) => v.numero))
  const rutas = new Set(doc.archivos ?? [])
  for (const x of xs) {
    numero++
    const motivo = `Separada de «${x.cont.titulo}» (versión ${x.v.numero}) el ${HOY}.`
    o(await sgc.from('documento_version').update({ documento_id: doc.id, numero, motivo }).eq('id', x.v.id).eq('documento_id', x.cont.id))
    Object.assign(x.v, { documento_id: doc.id, numero })
    if (x.v.archivo_ruta) {
      rutas.add(x.v.archivo_ruta)
      archivosSalen.set(x.cont.id, new Set([...(archivosSalen.get(x.cont.id) ?? []), x.v.archivo_ruta]))
      // Su archivo de origen se va con ella (una copia idéntica, misma huella, que ya está en el documento del cargo se
      // queda en el contenedor: no se borra nada).
      const suyos = o(await sgc.from('documento_archivo').select('id, huella').eq('documento_id', x.cont.id).eq('nombre', base(x.v.archivo_ruta)))
      const yaTiene = new Set(o(await sgc.from('documento_archivo').select('huella').eq('documento_id', doc.id)).map((a) => a.huella))
      const van = suyos.filter((a) => !yaTiene.has(a.huella))
      if (van.length) o(await sgc.from('documento_archivo').update({ documento_id: doc.id }).in('id', van.map((a) => a.id)))
    }
    // Y las imágenes que cita su texto.
    const huellas = [...JSON.stringify(x.v.contenido ?? {}).matchAll(/"huella":"([0-9a-f]{16,})"/g)].map((r) => r[1])
    if (huellas.length) {
      const imgs = o(await sgc.from('documento_imagen').select('huella, ruta, ancho, alto, bytes, tipo_mime, pie, origen_archivo').eq('documento_id', x.cont.id).in('huella', huellas))
      if (imgs.length) o(await sgc.from('documento_imagen').upsert(imgs.map((i) => ({ ...i, documento_id: doc.id })), { onConflict: 'documento_id,huella', ignoreDuplicates: true }))
    }
  }
  o(await sgc.from('documento').update({ archivos: [...rutas] }).eq('id', doc.id))
  hechos.push(`${doc.titulo}: ${xs.length} versión(es) movida(s)${cargo.activo ? '' : ' (cargo histórico)'}`)
}

// En cada documento de cargo, la más reciente es la que se valida y las demás son historia (sobre el documento entero,
// no solo sobre lo que se movió en esta corrida). Un cargo histórico, o uno que ya tiene versión vigente o en curso, solo
// tiene historia entre sus transcripciones.
const fechaPorArchivo = new Map()
for (const m of mapa) if (/^\d{4}-\d{2}-\d{2}$/.test(m.fecha_pie) && (fechaPorArchivo.get(m.archivo) ?? '') < m.fecha_pie) fechaPorArchivo.set(m.archivo, m.fecha_pie)
const fechaV = (v) => fechaPorArchivo.get(base(v.archivo_ruta)) ?? v.fecha ?? ''
let ajustadas = 0
for (const [cargoId, doc] of docDeCargo) {
  const cargo = cargoPorId.get(cargoId)
  const todas = versiones.filter((v) => v.documento_id === doc.id)
  const enCurso = todas.some((v) => ['vigente', 'en_revision', 'borrador'].includes(v.estado))
  const suyas = todas.filter((v) => ['transcripcion', 'historica'].includes(v.estado)).sort((a, b) => fechaV(b).localeCompare(fechaV(a)) || b.numero - a.numero)
  for (const [i, v] of suyas.entries()) {
    const estado = cargo?.activo && !enCurso && i === 0 ? 'transcripcion' : 'historica'
    if (v.estado !== estado) { o(await sgc.from('documento_version').update({ estado }).eq('id', v.id)); v.estado = estado; ajustadas++ }
  }
}
if (ajustadas) hechos.push(`(${ajustadas} versión(es) cambiaron de estado: la más reciente de cada cargo queda por validar)`)

// Los contenedores sueltan las rutas que se fueron; el que queda vacío se retira.
for (const c of contenedores) {
  const salen = archivosSalen.get(c.id)
  const quedan = versiones.filter((v) => v.documento_id === c.id).length
  const cambio = {}
  if (salen?.size) cambio.archivos = (c.archivos ?? []).filter((r) => !salen.has(r))
  if (!quedan && c.estado !== 'retirado' && /^Descripci[oó]n(es)? de [Cc]argo (—|-) /.test(c.titulo)) {
    cambio.estado = 'retirado'
    cambio.nota = [c.nota, `Retirado el ${HOY}: sus descripciones pasaron al documento de cada cargo.`].filter(Boolean).join(' · ')
  }
  if (Object.keys(cambio).length) o(await sgc.from('documento').update(cambio).eq('id', c.id))
}
console.log(`${destino}: ${inf.porMover} versiones movidas a ${mover.size} documentos de cargo. Informe: ${escribirInforme(hechos.sort())}`)
