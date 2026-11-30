/**
 * Carga los vínculos cargo ↔ proceso del levantamiento (29-nov-2026) en `org.cargo_proceso`, como SUGERIDOS: nada queda
 * confirmado. Confirmar, descartar o crear un vínculo es un cambio que se propone y se aprueba (`org.proponer_cambio`).
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/cargar-cargo-proceso.mjs [--revisar] [--destino produccion --confirmo]
 *
 * Lee (fuera de git, plataforma/_trabajo/estructura/):
 *   · procesos-cargos.csv — 18.671 menciones proceso × documento × cargo × rol. Entran las de confianza ALTA y MEDIA;
 *     las bajas no (casi todas son «apoya» por una mención sin verbo claro).
 *   · procesos-duenos.csv — la propuesta de plaza dueña de los 132 procesos que no la tienen (todas, con su confianza:
 *     las bajas se revisan una por una). Los 72 que ya tienen dueño están confirmados desde la migración.
 *
 * Cómo resuelve (en pruebas los ids pueden no ser los de producción: nunca se fía solo del uuid):
 *   · proceso: ref → código del informe → código SGC → (nivel 2, «código del padre›») nombre bajo ese padre;
 *   · cargo: id → clave → nombre, sinónimos y nombres anteriores del catálogo APROBADO (no los propuestos: un sinónimo
 *     se confirma antes de enlazar). Un nombre que da con dos cargos no se enlaza. Un cargo histórico (activo = false)
 *     no recibe vínculos;
 *   · genéricos («Gerente del Área», «Jefe Inmediato», «Operario designado»…): `rol_generico`, no un cargo;
 *   · los nombres que no son sinónimo global («Auxiliar de Oficina», decisión del dueño del 30-nov-2026): por el ÁREA
 *     (`cargoPorArea` de comun.mjs, la misma regla de los flujos y las descripciones): lo que dice el nombre entre
 *     paréntesis, el área del proceso, las unidades de su dueño y, si nada de eso dice, el proceso del documento. En otra
 *     área no se enlaza (queda en el informe como «por confirmar por área»);
 *   · documento: id → código (si es único, o si es el único con ese código enlazado al proceso). Una evidencia de un
 *     documento de perímetro o con datos sensibles no se carga (su cita no se expone a quien no ve el documento).
 * Un vínculo = proceso × cargo/genérico × rol (× plaza, solo para el dueño), con todas sus evidencias.
 *
 * Idempotente: lo que ya existe no se duplica; a un sugerido se le suman las evidencias nuevas; lo confirmado o
 * descartado no se toca. Informe: plataforma/_trabajo/estructura/informes/cargo-proceso-<destino>.md (+ el CSV de lo que
 * no se pudo resolver).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { CARPETA, areasDeProceso, cargoPorArea, claveNombre, csv, hoyCaracas, o, opciones, pistaEnTexto, plano, proyecto, todo } from './comun.mjs'

const { produccion, revisar } = opciones()
const { admin, nombre: destino } = proyecto(produccion)
const ORIGEN = 'levantamiento-2026-11-29'
const ROL = { 'dueño': 'dueno', dueno: 'dueno', aprueba: 'aprueba', revisa: 'revisa', ejecuta: 'ejecuta', apoya: 'apoya', informado: 'informado' }
const RANGO = { alta: 0, media: 1, baja: 2 }
const ENLACE = { proceso: 0, ficha: 0, principal: 1, tambien: 2 }

// Los genéricos: una plantilla que nombra un puesto relativo, no un cargo (sobre `claveNombre`).
const GENERICOS = [
  [/\botra area|\botro departamento/, 'otras_areas'],
  [/solicitante|solicitada|\busuario\b/, 'area_solicitante'],
  [/inmediato/, 'jefe_inmediato'],
  [/designado|asignado|correspondiente/, 'designado'],
  [/^supervisor( produccion)?( area.*)?$/, 'supervisor_del_area'],
  [/^(director gerente|director|gerente|jefe|coordinador|responsable)( area.*)?$/, 'jefe_del_area'],
  [/\barea\b/, 'personal_del_area'],
]

// ── Lo que hay en el destino ────────────────────────────────────────────────
const existe = await admin.schema('org').from('cargo_proceso').select('id', { count: 'exact', head: true })
if (existe.error) throw new Error(`org.cargo_proceso no está en ${destino}: falta la migración 20261129120000_cargo_proceso (${existe.error.message})`)
const hoy = hoyCaracas()
const [cargos, plazas, procesos, documentos, enlacesDoc, existentes, unidades] = await Promise.all([
  todo(admin, 'org', (s) => s.from('cargo').select('id, clave, nombre, sinonimos, nombres_anteriores, activo')),
  todo(admin, 'org', (s) => s.from('plaza').select('ref, cargo_id, unidad_ref').is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`)),
  todo(admin, 'sgc', (s) => s.from('proceso').select('ref, codigo_informe, codigo_sgc, nombre, nivel, padre_ref, dueno_plaza_ref, area_texto').is('escenario_id', null).eq('estado', 'vigente')),
  todo(admin, 'sgc', (s) => s.from('documento').select('id, codigo, titulo, perimetro, datos_sensibles')),
  todo(admin, 'sgc', (s) => s.from('documento_proceso').select('documento_id, proceso_ref, rol').neq('estado', 'descartado')),
  todo(admin, 'org', (s) => s.from('cargo_proceso').select('id, proceso_ref, cargo_id, rol_generico, rol, plaza_ref, estado, vigencia, evidencias, confianza, documento_id, cita').is('escenario_id', null)),
  todo(admin, 'org', (s) => s.from('unidad').select('ref, nombre, tipo, padre_ref').is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`)),
])

const cargoPorId = new Map(cargos.map((c) => [c.id, c]))
const cargoPorClave = new Map(cargos.map((c) => [c.clave, c]))
const cargosPorNombre = new Map()
for (const c of cargos) {
  for (const n of [c.nombre, ...(c.sinonimos ?? []), ...(c.nombres_anteriores ?? []).map((x) => x.nombre)]) {
    const k = claveNombre(n)
    if (!k) continue
    const s = cargosPorNombre.get(k) ?? new Set()
    s.add(c.id)
    cargosPorNombre.set(k, s)
  }
}
const plazasDe = new Map()
for (const p of plazas) plazasDe.set(p.cargo_id, [...(plazasDe.get(p.cargo_id) ?? []), p.ref])
const plazaDe = new Map(plazas.map((p) => [p.ref, p.cargo_id]))
const procPorRef = new Map(procesos.map((p) => [p.ref, p]))
const procPorCodigo = new Map()
for (const p of procesos) for (const c of [p.codigo_informe, p.codigo_sgc]) if (c && !procPorCodigo.has(c)) procPorCodigo.set(c, p)
const docPorId = new Map(documentos.map((d) => [d.id, d]))
const docsPorCodigo = new Map()
for (const d of documentos) docsPorCodigo.set(d.codigo, [...(docsPorCodigo.get(d.codigo) ?? []), d])
const docsDeProceso = new Map()
for (const e of enlacesDoc) docsDeProceso.set(e.proceso_ref, new Set([...(docsDeProceso.get(e.proceso_ref) ?? []), e.documento_id]))
// Para la regla por área: el proceso principal de cada documento, las plazas y las unidades vigentes.
const procesoDeDoc = new Map(enlacesDoc.filter((e) => e.rol === 'principal').map((e) => [e.documento_id, e.proceso_ref]))
const plazaPorRef = new Map(plazas.map((p) => [p.ref, p]))
const unidadPorRef = new Map(unidades.map((u) => [u.ref, u]))

const abierto = (v) => typeof v === 'string' && v.endsWith(',)')
const clave = (x) => `${x.proceso_ref}|${x.cargo_id ?? `g:${x.rol_generico}`}|${x.rol}|${x.plaza_ref ?? ''}`
const yaHay = new Map(existentes.filter((x) => abierto(x.vigencia)).map((x) => [clave(x), x]))

// ── Resolver ────────────────────────────────────────────────────────────────
const cuenta = new Map()
const anotar = (tipo, nombre, fila) => {
  const k = `${tipo}|${claveNombre(nombre)}`
  const a = cuenta.get(k) ?? { tipo, nombre, variantes: new Map(), filas: 0, documentos: new Set(), procesos: new Set(), roles: new Map() }
  a.variantes.set(nombre, (a.variantes.get(nombre) ?? 0) + 1)
  a.nombre = [...a.variantes].sort((x, y) => y[1] - x[1])[0][0]
  a.filas++
  if (fila.documento_codigo) a.documentos.add(fila.documento_codigo)
  a.procesos.add(fila.proceso_codigo)
  a.roles.set(fila.rol, (a.roles.get(fila.rol) ?? 0) + 1)
  cuenta.set(k, a)
}

function resolverProceso(f) {
  if (procPorRef.has(f.proceso_ref)) return procPorRef.get(f.proceso_ref)
  const cod = (f.proceso_codigo ?? '').trim()
  if (cod && procPorCodigo.has(cod)) return procPorCodigo.get(cod)
  if (cod.endsWith('›')) {
    const padre = procPorCodigo.get(cod.slice(0, -1))
    if (padre) return procesos.find((p) => p.padre_ref === padre.ref && plano(p.nombre) === plano(f.proceso_nombre)) ?? null
  }
  return procesos.find((p) => plano(p.nombre) === plano(f.proceso_nombre)) ?? null
}

/** → { cargo } | { generico } | { historico } | { ambiguo } | { porArea } | { nada } */
function resolverQuien(f, proc = null, doc = null) {
  // Un nombre que se resuelve por el área (no es sinónimo global): manda la regla, también sobre el cargo del CSV.
  const pa = cargoPorArea(f.nombre || f.cargo_nombre, [
    pistaEnTexto(f.nombre, f.cita), ...areasDeProceso(proc, plazaPorRef, unidadPorRef),
    ...(doc && procesoDeDoc.get(doc.id) !== proc?.ref ? areasDeProceso(procPorRef.get(procesoDeDoc.get(doc.id)), plazaPorRef, unidadPorRef) : []),
  ])
  if (pa?.clave) {
    const c = cargoPorClave.get(pa.clave)
    if (c?.activo) return { cargo: c, porArea: pa }
    return { porArea: `el cargo «${pa.clave}» de la regla por área no está activo en ${destino}` }
  }
  if (pa?.porConfirmar) return { porArea: pa.porConfirmar }
  const directo = cargoPorId.get(f.cargo_id) ?? cargoPorClave.get(f.cargo_clave)
  const porNombre = (n) => {
    const s = cargosPorNombre.get(claveNombre(n))
    if (!s) return null
    if (s.size > 1) {
      const activos = [...s].filter((id) => cargoPorId.get(id).activo)
      if (activos.length === 1) return { cargo: cargoPorId.get(activos[0]) }
      return { ambiguo: [...s].map((id) => cargoPorId.get(id).nombre) }
    }
    return { cargo: cargoPorId.get([...s][0]) }
  }
  let r = directo ? { cargo: directo } : porNombre(f.cargo_nombre || f.nombre)
  if (!r && f.via === 'genérico') {
    const k = claveNombre(f.nombre)
    const g = GENERICOS.find(([re]) => re.test(k))
    if (g) return { generico: g[1] }
  }
  if (!r && f.cargo_nombre && f.nombre) r = porNombre(f.nombre)
  if (r?.cargo && !r.cargo.activo) return { historico: r.cargo }
  return r ?? { nada: true }
}

function resolverDocumento(f, proc) {
  if (!f.documento_id && !f.documento_codigo) return { sin: true }
  if (docPorId.has(f.documento_id)) return { doc: docPorId.get(f.documento_id) }
  const mismos = docsPorCodigo.get(f.documento_codigo) ?? []
  if (mismos.length === 1) return { doc: mismos[0] }
  const delProceso = mismos.filter((d) => docsDeProceso.get(proc.ref)?.has(d.id))
  if (delProceso.length === 1) return { doc: delProceso[0] }
  // El código se repite y no se sabe cuál es: la evidencia entra con el código y sin el documento, solo si ninguno de los
  // candidatos es de perímetro o tiene datos sensibles.
  if (mismos.length && mismos.every((d) => d.perimetro === 'general' && !d.datos_sensibles)) return { codigo: f.documento_codigo }
  return { perdido: true }
}

const vinculos = new Map()
const avisos = { proceso: new Map(), docPerdido: new Set(), perimetro: new Set(), duenoGenerico: 0, filas: 0, evidencias: 0, menPerimetro: 0, porArea: new Map() }
function sumar(v) {
  const k = clave(v)
  const x = vinculos.get(k) ?? { ...v, evidencias: [] }
  for (const e of v.evidencias) {
    if (!x.evidencias.some((y) => y.documento_id === e.documento_id && y.cita === e.cita && y.fuente === e.fuente)) x.evidencias.push(e)
  }
  vinculos.set(k, x)
}
const plazaUnica = (cargo) => ((plazasDe.get(cargo) ?? []).length === 1 ? plazasDe.get(cargo)[0] : null)

for (const f of csv('procesos-cargos.csv')) {
  if (f.confianza === 'baja') continue
  avisos.filas++
  const rol = ROL[f.rol]
  const proc = resolverProceso(f)
  if (!proc) { avisos.proceso.set(f.proceso_codigo, f.proceso_nombre); continue }
  const dr = resolverDocumento(f, proc)
  const q = resolverQuien(f, proc, dr.doc ?? null)
  if (q.nada) { anotar('sin catálogo', f.nombre, f); continue }
  if (q.porArea && !q.cargo) { anotar('por confirmar por área', f.nombre, f); continue }
  if (q.ambiguo) { anotar(`ambiguo (${q.ambiguo.join(' / ')})`, f.nombre, f); continue }
  if (q.historico) { anotar(`cargo histórico (${q.historico.nombre})`, f.nombre, f); continue }
  if (q.generico && rol === 'dueno') { avisos.duenoGenerico++; anotar('genérico como dueño', f.nombre, f); continue }
  if (dr.perdido) { avisos.docPerdido.add(f.documento_codigo); continue }
  if (dr.doc && (dr.doc.perimetro !== 'general' || dr.doc.datos_sensibles)) { avisos.perimetro.add(dr.doc.codigo); avisos.menPerimetro++; continue }
  avisos.evidencias++
  if (q.porArea) avisos.porArea.set(`${proc.codigo_informe ?? proc.codigo_sgc ?? proc.nombre} · ${f.nombre} → ${q.cargo.nombre}`, q.porArea.texto)
  sumar({
    proceso_ref: proc.ref, cargo_id: q.cargo?.id ?? null, rol_generico: q.generico ?? null, rol,
    plaza_ref: rol === 'dueno' && q.cargo ? plazaUnica(q.cargo.id) : null,
    evidencias: [{ documento_id: dr.doc?.id ?? null, documento_codigo: dr.doc?.codigo ?? dr.codigo ?? null, cita: f.cita || null, fuente: f.fuente,
                   confianza: f.confianza, enlace: f.enlace, nombre: f.nombre }],
  })
}

// Las propuestas de dueño.
const duenos = { cargadas: 0, sinPlaza: [], sinCargo: [], verificacion: [] }
for (const f of csv('procesos-duenos.csv')) {
  if (!f.grupo.startsWith('propuesta')) {
    if (/firmas apuntan/.test(f.estado)) duenos.verificacion.push(`${f.proceso_codigo} ${f.proceso_nombre}: dueño ${f.actual_cargo}; ${f.estado.replace(/^coincide \(texto y plaza\) · /, '')}`)
    continue
  }
  const proc = resolverProceso(f)
  if (!proc) { avisos.proceso.set(f.proceso_codigo, f.proceso_nombre); continue }
  const q = resolverQuien({ cargo_id: f.propuesta_cargo_id, cargo_nombre: f.propuesta_cargo, nombre: f.propuesta_cargo })
  if (!q.cargo) { duenos.sinCargo.push(`${f.proceso_codigo} ${f.proceso_nombre}: «${f.propuesta_cargo}»`); continue }
  const plaza = plazaDe.get(f.propuesta_plaza_ref) === q.cargo.id ? f.propuesta_plaza_ref : plazaUnica(q.cargo.id)
  if (!plaza) duenos.sinPlaza.push(`${f.proceso_codigo} ${f.proceso_nombre}: ${q.cargo.nombre} (${(plazasDe.get(q.cargo.id) ?? []).length} plazas)`)
  duenos.cargadas++
  sumar({
    proceso_ref: proc.ref, cargo_id: q.cargo.id, rol_generico: null, rol: 'dueno', plaza_ref: plaza,
    evidencias: [{ documento_id: null, documento_codigo: null, cita: `Propuesta de dueño (${f.estado.replace(/^propuesta \(|\)$/g, '')}): ${f.evidencia}`.slice(0, 400),
                   fuente: 'propuesta_dueno', confianza: f.confianza, enlace: 'proceso', alternativas: f.alternativas || null }],
  })
}

// La evidencia más fuerte va al frente; la confianza del vínculo es la de su mejor evidencia.
for (const v of vinculos.values()) {
  v.evidencias.sort((a, b) => RANGO[a.confianza] - RANGO[b.confianza] || (ENLACE[a.enlace] ?? 3) - (ENLACE[b.enlace] ?? 3) || (a.documento_codigo ?? '').localeCompare(b.documento_codigo ?? ''))
  v.confianza = v.evidencias[0].confianza
  v.documento_id = v.evidencias.find((e) => e.documento_id)?.documento_id ?? null
  v.cita = (v.evidencias.find((e) => e.documento_id === v.documento_id) ?? v.evidencias[0]).cita
}

// ── Qué cambia ──────────────────────────────────────────────────────────────
const nuevos = [], suman = [], quedan = []
for (const [k, v] of vinculos) {
  const ya = yaHay.get(k)
  if (!ya) { nuevos.push(v); continue }
  if (ya.estado !== 'sugerido') { quedan.push(ya); continue }
  const previas = ya.evidencias ?? []
  const extra = v.evidencias.filter((e) => !previas.some((y) => y.documento_id === e.documento_id && y.cita === e.cita && y.fuente === e.fuente))
  if (extra.length) suman.push({ id: ya.id, evidencias: [...previas, ...extra], confianza: RANGO[v.confianza] < RANGO[ya.confianza ?? 'baja'] ? v.confianza : ya.confianza })
  else quedan.push(ya)
}

// ── Informe ─────────────────────────────────────────────────────────────────
const porRol = {}, porConf = {}
for (const v of vinculos.values()) { porRol[v.rol] = (porRol[v.rol] ?? 0) + 1; porConf[v.confianza] = (porConf[v.confianza] ?? 0) + 1 }
const duenosPorProceso = new Map()
for (const v of vinculos.values()) if (v.rol === 'dueno') duenosPorProceso.set(v.proceso_ref, [...(duenosPorProceso.get(v.proceso_ref) ?? []), cargoPorId.get(v.cargo_id)?.nombre])
const dobles = [...duenosPorProceso].filter(([, l]) => l.length > 1).map(([r, l]) => `${procPorRef.get(r)?.codigo_informe ?? procPorRef.get(r)?.codigo_sgc ?? '—'} ${procPorRef.get(r)?.nombre}: ${l.join(' / ')}`)
const sinResolver = [...cuenta.values()].sort((a, b) => b.filas - a.filas)
const fila = (a) => `${a.nombre}${a.variantes.size > 1 ? ` (+${a.variantes.size - 1} variante(s))` : ''} — ${a.tipo}: ${a.filas} mención(es), ${a.documentos.size} documento(s), ${a.procesos.size} proceso(s); ${[...a.roles].map(([r, n]) => `${r} ${n}`).join(', ')}`
const seccion = (t, l, max = 60) => [`## ${t} (${l.length})`, '', ...(l.length ? l.slice(0, max).map((x) => `- ${x}`) : ['- (nada)']), ...(l.length > max ? [`- … y ${l.length - max} más (ver el CSV)`] : []), ''].join('\n')
mkdirSync(path.join(CARPETA, 'informes'), { recursive: true })
const md = path.join(CARPETA, 'informes', `cargo-proceso-${destino}.md`)
const csvSalida = path.join(CARPETA, 'informes', `cargo-proceso-sin-resolver-${destino}.csv`)
const q = (x) => `"${String(x ?? '').replaceAll('"', '""')}"`
writeFileSync(csvSalida, '﻿nombre,tipo,menciones,documentos,procesos,roles,variantes\n' + sinResolver.map((a) => [a.nombre, a.tipo, a.filas, a.documentos.size, a.procesos.size, [...a.roles].map(([r, n]) => `${r} ${n}`).join('; '), [...a.variantes.keys()].join(' | ')].map(q).join(',')).join('\n'))
writeFileSync(md, [
  `# Vínculos cargo ↔ proceso · ${destino} · ${hoy}`, '',
  `${avisos.filas} menciones de confianza alta y media → ${avisos.evidencias} evidencias resueltas → **${vinculos.size} vínculos** (más ${duenos.cargadas} propuestas de dueño sumadas).`,
  `${revisar ? 'Revisión: no se escribió nada.' : `Insertados ${nuevos.length} como sugeridos; a ${suman.length} sugeridos se les sumaron evidencias; ${quedan.length} ya estaban.`}`, '',
  `Por rol: ${Object.entries(porRol).map(([r, n]) => `${r} ${n}`).join(' · ')}. Por confianza: ${Object.entries(porConf).map(([r, n]) => `${r} ${n}`).join(' · ')}.`,
  `Con cargo del catálogo: ${[...vinculos.values()].filter((v) => v.cargo_id).length}; con rol genérico: ${[...vinculos.values()].filter((v) => v.rol_generico).length}.`, '',
  seccion('Nombres que no se pudieron enlazar (por menciones)', sinResolver.map(fila)),
  seccion('Enlazados por la regla de área (decisión del dueño, 30-nov-2026: proceso · nombre → cargo, y el área que decidió)', [...avisos.porArea].map(([k, t]) => `${k} (${t})`)),
  seccion(`Vínculos nuevos de esta corrida${revisar ? ' (por insertar)' : ''}`, nuevos.map((v) => `${procPorRef.get(v.proceso_ref)?.codigo_informe ?? procPorRef.get(v.proceso_ref)?.codigo_sgc ?? '—'} ${procPorRef.get(v.proceso_ref)?.nombre} · ${cargoPorId.get(v.cargo_id)?.nombre ?? v.rol_generico} · ${v.rol} (${[...new Set(v.evidencias.map((e) => e.nombre).filter(Boolean))].join(' | ')})`)),
  seccion('Procesos del CSV que no están en el destino', [...avisos.proceso].map(([c, n]) => `${c} ${n}`)),
  seccion('Documentos del CSV que no se hallaron en el destino (su evidencia no entró)', [...avisos.docPerdido]),
  seccion(`Documentos de perímetro o con datos sensibles (${avisos.menPerimetro} menciones no entraron)`, [...avisos.perimetro]),
  seccion('Propuestas de dueño sin plaza (el cargo tiene varias o ninguna: se elige al confirmar)', duenos.sinPlaza),
  seccion('Propuestas de dueño sin cargo en el destino', duenos.sinCargo),
  seccion('Procesos con más de un dueño sugerido (se confirma uno)', dobles),
  seccion('Dueños actuales que las firmas contradicen (para revisar; no se cambió nada)', duenos.verificacion),
].join('\n'))
console.log(`${destino}: ${vinculos.size} vínculos (${Object.entries(porRol).map(([r, n]) => `${r} ${n}`).join(', ')}); nuevos ${nuevos.length}, con evidencia nueva ${suman.length}, sin cambios ${quedan.length}. ${sinResolver.length} nombres sin enlazar. Informe: ${md}`)
if (revisar) process.exit(0)

// ── Escribir (clave de servicio: son sugerencias, no realidad) ───────────────
const filasNuevas = nuevos.map((v) => ({
  proceso_ref: v.proceso_ref, cargo_id: v.cargo_id, rol_generico: v.rol_generico, rol: v.rol, plaza_ref: v.plaza_ref,
  documento_id: v.documento_id, cita: v.cita, evidencias: v.evidencias, confianza: v.confianza, estado: 'sugerido',
  origen: ORIGEN, nota: null, creado_por: null, decidido_por: null, decidido_en: null,
}))
for (let i = 0; i < filasNuevas.length; i += 500) {
  o(await admin.schema('org').from('cargo_proceso').insert(filasNuevas.slice(i, i + 500)))
  console.log(`  insertados ${Math.min(i + 500, filasNuevas.length)}/${filasNuevas.length}`)
}
for (const s of suman) o(await admin.schema('org').from('cargo_proceso').update({ evidencias: s.evidencias, confianza: s.confianza }).eq('id', s.id).eq('estado', 'sugerido'))
console.log('Listo.')
