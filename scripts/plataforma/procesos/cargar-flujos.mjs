/**
 * Carga los flujos de los procesos (los 55 con fuente completa: Visio de carriles, pasos transcritos o tabla de
 * desarrollo; y los de flujo parcial que la IA armó combinando fuentes, `flujos-parciales.json` de armar_parciales.py)
 * como versión PROPUESTA de `sgc.flujo_version` (nunca vigente: la valida el dueño y la aprueba otra persona).
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/cargar-flujos.mjs [--revisar] [--enlaces] [--destino produccion --confirmo]
 *   (`--enlaces` lista los carriles que empataron con un cargo de otro nombre, para revisarlos)
 *
 * Lee `plataforma/_trabajo/flujos/flujos-armados.json` (lo arma `armar_flujos.py`, por códigos y textos: sin ids) y
 * resuelve todo contra la base de destino, porque los ids cambian entre pruebas y producción:
 *   · el proceso, por su código (el del informe, el del SGC o el calculado del subproceso: 3.1.2.1);
 *   · los documentos, por código (y alias; el código anterior de TI 43 → 71), o por nombre entre los del proceso;
 *   · el original, por la huella SHA-256 del archivo (`sgc.documento_archivo.huella`);
 *   · el ejecutor de cada carril, contra `org.cargo` (nombre, sinónimos y nombres anteriores aprobados): lo que empata
 *     queda «del catálogo»; lo que no, «por confirmar» con su texto original visible (sugerido si se parece a un cargo).
 *     Un sinónimo que el dueño confirmó (la nota del cargo, `confirmadosDe`) nunca es «débil»; un nombre que no es
 *     sinónimo global («Auxiliar de Oficina») se resuelve por el ÁREA del proceso (`cargoPorArea`, la misma regla de
 *     cargar-cargo-proceso.mjs y separar-descripciones.mjs; decisión del dueño del 30-nov-2026).
 * Corrige los dos Visio mal enlazados (visio.md): «Procesamiento de Pago» → 3.1.2.1 y «Apertura y actualización de
 * clientes» → 2.9.12, solo si el destino existe; si no, se quedan donde estaban y se anota.
 *
 * Idempotente: un flujo es (proceso, recorrido); si su propuesta ya tiene la misma huella no se toca; si cambió, la
 * anterior queda «descartada» y entra otra (nada se pisa). Un flujo con trabajo de una persona (borrador, en revisión o
 * vigente) no se toca.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { areasDeProceso, cargoPorArea, claveNombre, confirmadosDe, csv, o, opciones, plano, proyecto, todo } from '../estructura/comun.mjs'

const { produccion, revisar } = opciones()
const { admin, nombre: destino } = proyecto(produccion)
const CARPETA = path.resolve('plataforma/_trabajo/flujos')
const entradas = JSON.parse(readFileSync(path.join(CARPETA, 'flujos-armados.json'), 'utf8'))
// Los procesos con flujo parcial (29-nov-2026): propuestas armadas por IA a partir de varias fuentes (armar_parciales.py).
// Van siempre juntas con las de arriba: un recorrido que la carga ya no trae se apaga.
const RUTA_PARCIALES = path.join(CARPETA, 'flujos-parciales.json')
if (existsSync(RUTA_PARCIALES)) entradas.push(...JSON.parse(readFileSync(RUTA_PARCIALES, 'utf8')))

const existe = await admin.schema('sgc').from('flujo_version').select('id', { count: 'exact', head: true })
if (existe.error) throw new Error(`sgc.flujo_version no está en ${destino}: falta la migración 20261129150000_flujo_proceso (${existe.error.message})`)

// ── Lo que hay en el destino ────────────────────────────────────────────────
const [cargos, procesos, documentos, enlacesDoc, archivos, flujos, versiones, unidades, plazas] = await Promise.all([
  todo(admin, 'org', (s) => s.from('cargo').select('id, clave, nombre, sinonimos, nombres_anteriores, activo, reemplazado_por, nota').order('id')),
  todo(admin, 'sgc', (s) => s.from('proceso').select('ref, codigo_informe, codigo_sgc, nombre, nivel, padre_ref, orden, dueno_plaza_ref, area_texto').is('escenario_id', null).eq('estado', 'vigente').order('nivel').order('orden')),
  todo(admin, 'sgc', (s) => s.from('documento').select('id, codigo, titulo, alias, estado, proceso_ref').order('id')),
  todo(admin, 'sgc', (s) => s.from('documento_proceso').select('documento_id, proceso_ref, rol').neq('estado', 'descartado').order('id')),
  todo(admin, 'sgc', (s) => s.from('documento_archivo').select('id, documento_id, huella, estado').order('id')),
  todo(admin, 'sgc', (s) => s.from('flujo').select('id, proceso_ref, clave, nombre, orden, activo').order('id')),
  todo(admin, 'sgc', (s) => s.from('flujo_version').select('id, flujo_id, numero, estado, huella, creado_por, contenido').order('id')),
  todo(admin, 'org', (s) => s.from('unidad').select('ref, nombre, tipo, padre_ref, vigencia').is('escenario_id', null).order('id')),
  todo(admin, 'org', (s) => s.from('plaza').select('ref, unidad_ref, cargo_id, vigencia').is('escenario_id', null).order('id')),
])

// Procesos por código, igual que `leerMapa`: los subprocesos sin código se numeran bajo su padre.
const procPorRef = new Map()
const procPorCodigo = new Map()
const cuenta = new Map()
for (const p of procesos) {
  let codigo = p.codigo_informe ?? p.codigo_sgc ?? ''
  if (!codigo && p.padre_ref) {
    const n = (cuenta.get(p.padre_ref) ?? 0) + 1
    cuenta.set(p.padre_ref, n)
    codigo = `${procPorRef.get(p.padre_ref)?.codigo ?? '?'}.${n}`
  }
  const x = { ...p, codigo }
  procPorRef.set(p.ref, x)
  if (codigo && !procPorCodigo.has(codigo)) procPorCodigo.set(codigo, x)
}

// Cargos: por nombre, sinónimos y nombres anteriores (la misma clave de la Fase 0).
const cargoPorId = new Map(cargos.map((c) => [c.id, c]))
const cargoPorClaveCatalogo = new Map(cargos.map((c) => [c.clave, c]))
// Los sinónimos que el dueño confirmó, por cargo (claves de `claveNombre`, leídas de la nota del cargo).
const confirmados = new Map(cargos.map((c) => [c.id, confirmadosDe(c)]))
const cargosPorClave = new Map()
// Por qué empata cada clave con cada cargo: su nombre, un sinónimo o un nombre anterior (lo usa la regla de empate).
const viaDe = new Map()
for (const c of cargos) {
  const vias = [[c.nombre, 'nombre'], ...(c.sinonimos ?? []).map((s) => [s, 'sinonimo']), ...(c.nombres_anteriores ?? []).map((x) => [x.nombre, 'anterior'])]
  for (const [n, via] of vias) {
    const k = claveNombre(n)
    if (!k) continue
    cargosPorClave.set(k, new Set([...(cargosPorClave.get(k) ?? []), c.id]))
    const kv = `${k}|${c.id}`
    if (!viaDe.has(kv) || via === 'nombre') viaDe.set(kv, via)
  }
}
const activoDe = (c) => {
  let x = c
  for (let i = 0; x && !x.activo && x.reemplazado_por && i < 5; i++) x = cargoPorId.get(x.reemplazado_por)
  return x?.activo ? x : null
}

// La dirección de cada cargo y del dueño de cada proceso: la unidad que cuelga de la Gerencia General (o de la dirección
// general). Lo de la cúpula (Gerencia General, Dirección Gerente, Junta, comités) es transversal: no cuenta como «otra».
const vigente = (r) => typeof r.vigencia === 'string' && r.vigencia.endsWith(',)')
const unidadPorRef = new Map(unidades.filter(vigente).map((u) => [u.ref, u]))
const CUPULA = new Set(['direccion_general', 'junta', 'comite'])
const ramaDe = (ref) => {
  let u = unidadPorRef.get(ref)
  for (let i = 0; u && i < 12; i++) {
    const pa = unidadPorRef.get(u.padre_ref)
    if (CUPULA.has(u.tipo) || !pa) return null
    if (CUPULA.has(pa.tipo)) return u.nombre
    u = pa
  }
  return null
}
const plazasVivas = plazas.filter(vigente)
const plazaPorRef = new Map(plazasVivas.map((p) => [p.ref, p]))
const ramasDeCargo = new Map()
for (const p of plazasVivas) {
  if (!p.cargo_id) continue
  const s = ramasDeCargo.get(p.cargo_id) ?? new Set()
  s.add(ramaDe(p.unidad_ref)) // null = transversal
  ramasDeCargo.set(p.cargo_id, s)
}
// Qué cargos nombran los documentos de cada proceso (Fase 0, `procesos-cargos.csv`) y quién es su dueño.
const evidenciaDe = new Map()
const duenosCsv = new Map()
for (const r of csv('procesos-cargos.csv')) {
  const c = r.cargo_id ? activoDe(cargoPorId.get(r.cargo_id)) : null
  if (!c) continue
  evidenciaDe.set(r.proceso_ref, new Set([...(evidenciaDe.get(r.proceso_ref) ?? []), c.id]))
  if (r.rol === 'dueño') duenosCsv.set(r.proceso_ref, new Set([...(duenosCsv.get(r.proceso_ref) ?? []), c.id]))
}
/** Las direcciones del dueño del proceso (vacío = no se sabe o es de la cúpula: no se compara). */
function ramasDueno(proc) {
  const out = new Set()
  const pl = proc.dueno_plaza_ref ? plazaPorRef.get(proc.dueno_plaza_ref) : null
  if (pl) out.add(ramaDe(pl.unidad_ref))
  else for (const id of duenosCsv.get(proc.ref) ?? []) for (const r of ramasDeCargo.get(id) ?? []) out.add(r)
  return out.has(null) ? new Set() : out
}
const RANGOS = new Set(['analista', 'gerente', 'jefe', 'coordinador', 'supervisor', 'asistente', 'auxiliar', 'director', 'inspector', 'operador',
  'especialista', 'tecnico', 'encargado', 'oficial', 'representante', 'asesor', 'lider', 'general', 'nacional', 'sub', 'subgerente'])
const GENERICO_FUERTE =/^(el |la |los |las )?(usuarios?|clientes?|proveedor(es)?|solicitantes?|visitantes?|contratistas?|trabajador(es)?|personal|participantes?|interesados?)\b|\b(inmediato|del area|de area|solicitante|designado|asignado|correspondiente)\b/

// Documentos por código y alias; enlaces por proceso; archivos por huella.
const docPorId = new Map(documentos.map((d) => [d.id, d]))
const docsPorCodigo = new Map()
for (const d of documentos) for (const c of [d.codigo, ...(d.alias ?? [])]) if (c) docsPorCodigo.set(c, [...(docsPorCodigo.get(c) ?? []), d])
const docsDeProceso = new Map()
for (const e of enlacesDoc) docsDeProceso.set(e.proceso_ref, new Set([...(docsDeProceso.get(e.proceso_ref) ?? []), e.documento_id]))
const procesoDeDoc = new Map()
for (const e of enlacesDoc) if (e.rol === 'principal') procesoDeDoc.set(e.documento_id, e.proceso_ref)
const archivoPorHuella = new Map()
for (const a of archivos) if (a.huella && (!archivoPorHuella.has(a.huella) || a.estado === 'disponible')) archivoPorHuella.set(a.huella, a)

// ── Resolver ────────────────────────────────────────────────────────────────
const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 'para', 'por', 'con', 'e', 'o', 'u', 'al', 'a'])
const palabras = (t) => new Set(plano(t).split(' ').filter((w) => w && !VACIAS.has(w)))
const jaccard = (a, b) => { const x = palabras(a), y = palabras(b); if (!x.size || !y.size) return 0; let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n) }
const inactivo = (d) => d.estado === 'obsoleto' || d.estado === 'retirado'
const titulo = (t) => (t && t === t.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(t) ? t.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Del|La|Las|Los|El|Y|En|Para|Por|Con|A|Al)\b/g, (w) => w.toLowerCase()) : t)

const GENERICOS = [
  [/\busuario\b|solicitante/, 'Área solicitante'],
  [/inmediato/, 'Jefe inmediato'],
  [/designado|asignado|correspondiente|respectivo/, 'Personal designado'],
  [/^trabajador|^personal\b|^empleado|^operario\b/, 'Personal del área'],
  [/^(supervisor|director gerente|director|gerente|jefe|coordinador|responsable)( area.*)?$/, 'Jefe del área'],
  [/\barea\b/, 'Personal del área'],
  [/^comite|^junta|^comision/, 'Comité'],
]
const EXTERNOS = /proveedor|cliente|banco|transportista|operador logistic|seniat|vigilancia|vigilante|visitante|contratista|tercero|laboratorio extern|auditor extern|empresa|ente|ministerio|aseguradora|courier|agencia|maquilador|inspector extern/
const EQUIPOS = /^(maquina|equipo|sistema|tanque|agitador|celofanadora|termoencog|banda|horno|molino|tapadora|etiquetadora|tunel|acumulador|deshidratador|llenadora|volteador|tornillo|codificadora|mezclador|cernidor|transportador|envasadora|selladora|dosificador|marmita|caldera|compresor|jde\b|xrt\b)/

/** El texto de un carril → { cargo_id?, rol_generico?, externo?, nombre, enlace, nota }. */
const cacheCarril = new Map()
function resolverCarril(escrito) {
  const k0 = escrito.trim()
  if (k0 === 'Por confirmar') return { nombre: 'Por confirmar', enlace: 'sin_cargo', nota: 'Ninguna fuente dice quién la hace: confirmar con el dueño del proceso.' }
  if (cacheCarril.has(k0)) return cacheCarril.get(k0)
  const r = (() => {
    const partes = k0.split(/\s*\/\s*|\s+y\/o\s+/).map((x) => x.trim()).filter(Boolean)
    const porClave = (t) => {
      const s = cargosPorClave.get(claveNombre(t.replace(/\(\d+\)$/, '')))
      if (!s) return null
      const vivos = [...new Set([...s].map((id) => activoDe(cargoPorId.get(id))).filter(Boolean))]
      if (vivos.length === 1) return { cargo: vivos[0], historico: [...s].some((id) => !cargoPorId.get(id).activo) }
      if (vivos.length > 1) return { ambiguo: vivos }
      return { soloHistorico: cargoPorId.get([...s][0]) }
    }
    const todo_ = porClave(k0)
    if (todo_?.cargo && /sin denominaci/i.test(todo_.cargo.nombre)) return { cargo_id: todo_.cargo.id, nombre: todo_.cargo.nombre, enlace: 'sugerido', nota: `«${k0}» no dice cuál cargo: confirmar.` }
    const confirmado = todo_?.cargo ? confirmados.get(todo_.cargo.id)?.has(claveNombre(k0.replace(/\(\d+\)$/, ''))) : false
    if (todo_?.cargo && todo_.historico && !confirmado) return { cargo_id: todo_.cargo.id, nombre: todo_.cargo.nombre, enlace: 'sugerido', nota: `«${k0}» es un cargo que ya no existe; hoy lo hace ${todo_.cargo.nombre}.` }
    if (todo_?.cargo) {
      // La regla de empate (corregida el 29-nov-2026): por el nombre, o por un sinónimo/nombre anterior que se le parece,
      // es del catálogo; un sinónimo que no comparte ninguna palabra con el nombre («Representantes de Ventas» →
      // «Asesor Comercial Multicanal») es débil y queda por confirmar. Luego `enContexto` mira el proceso.
      const k = claveNombre(k0)
      const via = confirmado ? 'confirmado' : viaDe.get(`${k}|${todo_.cargo.id}`) ?? 'equivalencia'
      // Las palabras del rango («analista», «jefe»…) no cuentan: «Analista de Recursos Humanos» y «Analista de Nómina» no se parecen.
      const delCargo = claveNombre(todo_.cargo.nombre).split(' ').filter((w) => !RANGOS.has(w))
      const comunes = [...new Set(k.split(' '))].filter((w) => w.length > 2 && !RANGOS.has(w) && delCargo.includes(w))
      // Las siglas cuentan como parecido: «Informática» → TI = Tecnología de la Información; «S.G.C» = Sistema de Gestión de la Calidad.
      const iniciales = delCargo.map((w) => w[0]).join('')
      const ws = k.split(' ')
      const siglas = [ws.filter((w) => w.length === 1).join(''), ...ws.filter((w) => w.length >= 2 && w.length <= 4)]
      const porSigla = iniciales.length >= 2 && siglas.some((s) => s.length >= 2 && iniciales.includes(s))
      // Un sinónimo que el dueño confirmó como el mismo puesto no es débil (decisión del 30-nov-2026).
      const debil = via !== 'nombre' && via !== 'confirmado' && comunes.length === 0 && !porSigla
      return { cargo_id: todo_.cargo.id, nombre: todo_.cargo.nombre, enlace: 'catalogo', nota: null, via, debil }
    }
    if (todo_?.ambiguo) return { cargo_id: todo_.ambiguo[0].id, nombre: todo_.ambiguo[0].nombre, enlace: 'sugerido', nota: `Puede ser ${todo_.ambiguo.map((c) => c.nombre).join(' o ')}.` }
    if (partes.length > 1) {
      const p = porClave(partes[0])
      if (p?.cargo) return { cargo_id: p.cargo.id, nombre: p.cargo.nombre, enlace: 'sugerido', nota: `El original nombra a varios («${k0}»): se tomó el primero.` }
    }
    const k = claveNombre(k0)
    // Un texto en mayúsculas con un modelo (EMPACADORA MAISA EC-12-C) es una máquina.
    if (EQUIPOS.test(k) || (k0 === k0.toUpperCase() && /\d/.test(k0) && /[A-ZÁÉÍÓÚ]{4}/.test(k0))) return { nombre: titulo(k0), enlace: 'equipo', nota: 'Es un equipo o un sistema, no un cargo.' }
    if (EXTERNOS.test(k)) return { externo: titulo(k0), nombre: titulo(k0), enlace: 'externo', nota: 'Es de afuera de Iberia: no va al catálogo.' }
    const g = GENERICOS.find(([re]) => re.test(k))
    if (g) return { rol_generico: g[1], nombre: titulo(k0), enlace: 'generico', nota: `Rol genérico (${g[1].toLowerCase()}): le toca a quien corresponda en cada caso.` }
    // El cargo del catálogo contenido en el texto (el más largo), como sugerencia.
    let mejor = null
    for (const [kc, ids] of cargosPorClave) {
      if (kc.length < 8 || !(` ${k} `).includes(` ${kc} `)) continue
      const c = activoDe(cargoPorId.get([...ids][0]))
      if (!c || /sin denominaci/i.test(c.nombre)) continue
      if (c && (!mejor || kc.length > mejor[0].length)) mejor = [kc, c]
    }
    if (mejor) return { cargo_id: mejor[1].id, nombre: mejor[1].nombre, enlace: 'sugerido', nota: `Coincide en parte con «${mejor[1].nombre}»: confirmar.` }
    return { nombre: titulo(k0), enlace: 'sin_cargo', nota: 'No está en el catálogo de cargos: enlazarlo a uno o crearlo.' }
  })()
  cacheCarril.set(k0, r)
  return r
}

/**
 * Un nombre que no es sinónimo global («Auxiliar de Oficina»): el cargo sale del área del proceso (su `area_texto`, las
 * unidades de su dueño) o, si eso no dice, del proceso del documento fuente. → null si el nombre no es de la regla.
 */
function resolverPorArea(escrito, proc, docFuenteId) {
  const otro = docFuenteId ? procesoDeDoc.get(docFuenteId) : null
  const pa = cargoPorArea(escrito, [...areasDeProceso(proc, plazaPorRef, unidadPorRef), ...(otro && otro !== proc.ref ? areasDeProceso(procPorRef.get(otro), plazaPorRef, unidadPorRef) : [])])
  if (!pa) return null
  if (pa.porConfirmar) return { nombre: escrito, enlace: 'sin_cargo', nota: pa.porConfirmar }
  const c = activoDe(cargoPorClaveCatalogo.get(pa.clave))
  if (!c) return { nombre: escrito, enlace: 'sin_cargo', nota: `Por el área (${pa.area}) sería «${pa.clave}», que no está activo en el catálogo.` }
  if (pa.varios) return { cargo_id: c.id, nombre: c.nombre, enlace: 'sugerido', nota: `El original nombra a varios («${escrito}»); por el área (${pa.area}) se sugiere ${c.nombre}: confirmar.` }
  return { cargo_id: c.id, nombre: c.nombre, enlace: 'catalogo', via: 'area', debil: false,
           nota: `En el original: «${escrito}» (por el área: ${pa.area}; decisión del dueño, 30-nov-2026).` }
}

/**
 * El enlace de un carril visto en su proceso. Un «del catálogo» es dudoso si (1) empató por un sinónimo débil, (2) el
 * texto es un rol genérico (Usuario, Cliente, Proveedor, Solicitante…) que el catálogo tiene como sinónimo de un cargo, o
 * (3) el cargo es de otra dirección que el dueño del proceso Y ningún documento del proceso lo nombra (`procesos-cargos.csv`).
 * Lo dudoso queda «por confirmar» (sugerido) con su texto original y la razón; el cargo queda como sugerencia.
 */
function enContexto(x, escrito, proc) {
  if (x.enlace !== 'catalogo') return { ...x, dudas: [] }
  const dudas = []
  if (x.debil) dudas.push('sinonimo_debil')
  if (GENERICO_FUERTE.test(plano(escrito))) dudas.push('rol_generico')
  const rd = ramasDueno(proc)
  const rc = ramasDeCargo.get(x.cargo_id) ?? new Set()
  const otra = rd.size > 0 && rc.size > 0 && !rc.has(null) && ![...rc].some((r) => rd.has(r))
  const sinEvidencia = !(evidenciaDe.get(proc.ref) ?? new Set()).has(x.cargo_id)
  if (otra) dudas.push('otra_direccion')
  if (sinEvidencia) dudas.push('sin_evidencia')
  // El sinónimo débil y el rol genérico bastan solos; «otra dirección» y «sin evidencia», solo juntos (un montacarguista
  // en un proceso de Seguridad es de otra dirección y está bien; un cargo renombrado puede no salir en los documentos viejos).
  const puntos = (dudas.includes('rol_generico') ? 2 : 0) + (x.debil ? 2 : 0) + (otra ? 1 : 0) + (sinEvidencia ? 1 : 0)
  const dudoso = puntos >= 2
  if (!dudoso) return { ...x, dudas }
  const razones = []
  if (dudas.includes('rol_generico')) razones.push(`«${escrito}» es un rol genérico y el catálogo lo tiene como sinónimo de ${x.nombre}`)
  else if (dudas.includes('sinonimo_debil')) razones.push(`el catálogo tiene «${escrito}» como sinónimo de ${x.nombre}, pero no se parecen`)
  if (otra) razones.push(`${x.nombre} es de ${[...rc].join(' / ')} y el dueño del proceso, de ${[...rd].join(' / ')}`)
  if (sinEvidencia) razones.push('ningún documento del proceso nombra ese cargo')
  const nota = `Por confirmar: ${razones.join('; ')}. ${dudas.includes('rol_generico') ? 'Puede ser quien corresponda en cada caso.' : `Se sugiere ${x.nombre}; confirmar o cambiarlo.`}`
  // El carril se nombra como lo escribe el original (lo que el dueño reconoce); el cargo queda como sugerencia.
  return { ...x, nombre: escrito, enlace: 'sugerido', nota: nota.charAt(0).toUpperCase() + nota.slice(1), dudas, dudoso: true }
}

/** Un documento citado → { documento_id?, codigo, titulo?, citado, enlace }. */
function resolverDoc(d, proc) {
  const del = docsDeProceso.get(proc.ref) ?? new Set()
  const elegir = (xs, texto) => [...xs].sort((a, b) =>
    (del.has(b.id) ? 1 : 0) - (del.has(a.id) ? 1 : 0) || (inactivo(a) ? 1 : 0) - (inactivo(b) ? 1 : 0) || jaccard(texto, b.titulo) - jaccard(texto, a.titulo))[0]
  const cod = d.citado?.trim()
  if (cod && /^JDE-/i.test(cod)) return { codigo: cod, titulo: d.como_se_cita ?? null, citado: cod, enlace: 'reporte_sistema', rol: d.rol }
  if (cod) {
    let xs = docsPorCodigo.get(cod)
    if (xs?.length) { const x = elegir(xs, d.como_se_cita ?? ''); return { documento_id: x.id, codigo: x.codigo, citado: cod, enlace: x.codigo === cod ? 'exacto' : 'alias', rol: d.rol } }
    const m = cod.match(/^II-(\d{2})-(\d{2})-(\d{3})$/)
    const nuevo = m && { 43: '71' }[m[1]]
    xs = nuevo ? docsPorCodigo.get(`II-${nuevo}-${m[2]}-${m[3]}`) : null
    if (xs?.length) { const x = elegir(xs, d.como_se_cita ?? ''); return { documento_id: x.id, codigo: x.codigo, citado: cod, enlace: 'codigo_anterior', rol: d.rol } }
    return { codigo: cod, titulo: d.como_se_cita ?? null, citado: cod, enlace: 'no_encontrado', rol: d.rol }
  }
  if (d.como_se_cita) {
    const nombre = d.como_se_cita.replace(/^(IT|I\.T)\.?\s*/i, '')
    let mejor = null
    let puntos = 0
    for (const id of del) { const x = docPorId.get(id); if (!x) continue; const j = jaccard(nombre, x.titulo); if (j > puntos) { mejor = x; puntos = j } }
    if (!mejor || puntos < 0.75) for (const x of documentos) { if (inactivo(x)) continue; const j = jaccard(nombre, x.titulo); if (j > puntos) { mejor = x; puntos = j } }
    if (mejor && puntos >= 0.75) return { documento_id: mejor.id, codigo: mejor.codigo, citado: d.como_se_cita, enlace: 'por_nombre', rol: d.rol }
    return { codigo: null, titulo: d.como_se_cita, citado: d.como_se_cita, enlace: 'solo_nombre', rol: d.rol }
  }
  return null
}

/** El salto a otro proceso: por el código del documento citado, por un código de proceso o por el nombre. */
function resolverOtro(op, proc) {
  if (!op) return null
  const cita = (op.citado ?? '').replace(/^de\s+/i, '').replace(/[“”«»"]/g, '').trim()
  let ref = null
  if (op.codigo && procPorCodigo.has(op.codigo)) ref = procPorCodigo.get(op.codigo).ref
  if (!ref && op.codigo) {
    const ds = docsPorCodigo.get(op.codigo) ?? []
    const d = ds.find((x) => !inactivo(x)) ?? ds[0]
    if (d) ref = procesoDeDoc.get(d.id) ?? d.proceso_ref ?? null
  }
  if (!ref && cita) {
    let mejor = null
    let puntos = 0
    for (const p of procPorRef.values()) { if (p.nivel === 0) continue; const j = jaccard(cita, p.nombre); if (j > puntos) { mejor = p; puntos = j } }
    if (mejor && puntos >= 0.6) ref = mejor.ref
  }
  if (ref === proc.ref) ref = null
  const p = ref ? procPorRef.get(ref) : null
  return { proceso_ref: p?.ref ?? null, codigo: p?.codigo ?? op.codigo ?? null, nombre: p?.nombre ?? null, relacion: 'pasa_a', citado: cita || op.citado || null }
}

// ── Destinos: el proceso de cada entrada (con las dos correcciones) y la mejor fuente por proceso ───────────────────
const avisos = []
const porDestino = new Map()
for (const e of entradas) {
  if (!e.recorridos?.length) { avisos.push(`${e.codigo}: sin recorridos (${e.nota ?? 'sin fuente'}); no se carga.`); continue }
  let cod = e.codigo
  let nota = e.nota ?? ''
  if (e.mover_a) {
    if (procPorCodigo.has(e.mover_a)) { cod = e.mover_a; nota = `${nota} Se cargó en ${e.mover_a} y no en ${e.codigo}, donde estaba enlazado el documento.`.trim() }
    else { nota = `${nota} Debería ir en ${e.mover_a}, que no existe en este proyecto: se dejó en ${e.codigo}.`.trim(); avisos.push(`${e.codigo}: ${e.mover_a} no existe; el Visio se queda en ${e.codigo}.`) }
  }
  const proc = procPorCodigo.get(cod)
  if (!proc) { avisos.push(`${cod}: el proceso no existe en ${destino}; no se carga.`); continue }
  porDestino.set(proc.ref, [...(porDestino.get(proc.ref) ?? []), { ...e, nota, proc }])
}

const huella = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const cifras = { procesos: 0, flujos: 0, nuevas: 0, iguales: 0, reemplazadas: 0, conTrabajo: 0, nodos: 0, carriles: 0, catalogo: 0, sugerido: 0, sin_cargo: 0, generico: 0, externo: 0, equipo: 0, docs: 0, docsEnlazados: 0, saltos: 0, saltosEnlazados: 0, estrictos: 0, empatados: 0, dudosos: 0, ia_procesos: 0, ia_recorridos: 0, ia_actividades: 0, ia_sin_ejecutor: 0, ia_sin_fuente: 0 }
const porConfirmar = new Map()
const dudosos = []
const textos = [] // cada texto de carril del original con su enlace (antes de juntar los del mismo cargo)
const plan = []

for (const [ref, es] of porDestino) {
  const top = Math.max(...es.map((e) => e.prioridad ?? 1))
  const usadas = es.filter((e) => (e.prioridad ?? 1) === top)
  const otras = es.filter((e) => (e.prioridad ?? 1) !== top)
  const proc = procPorRef.get(ref)
  cifras.procesos++
  if (es.some((e) => e.ia)) cifras.ia_procesos++
  let orden = 0
  const claves = new Set()
  for (const [ie, e] of usadas.entries()) {
    const notaOtras = otras.length ? ` Otras fuentes del mismo proceso por conciliar (no se sumaron): ${otras.map((x) => `${x.fuente.tipo} ${x.fuente.documento}`).join(', ')}.` : ''
    const docFuente = (codigo) => { const xs = docsPorCodigo.get(codigo) ?? []; return xs.find((x) => (docsDeProceso.get(e.proc.ref) ?? new Set()).has(x.id)) ?? xs.find((x) => !inactivo(x)) ?? xs[0] ?? null }
    const fuentes = []
    for (const a of e.fuente.archivos ?? (e.fuente.archivo ? [e.fuente.archivo] : [])) {
      const ar = archivoPorHuella.get(a.huella)
      const d = ar ? docPorId.get(ar.documento_id) : docFuente(e.fuente.documento)
      fuentes.push({ tipo: e.fuente.tipo, documento_id: d?.id ?? null, codigo: d?.codigo ?? e.fuente.documento, titulo: e.fuente.titulo, archivo_id: ar?.id ?? null, huella: a.huella, ruta: a.ruta })
    }
    for (const c of e.fuente.documentos ?? [e.fuente.documento]) {
      if (fuentes.some((f) => f.codigo === c)) continue
      const d = docFuente(c)
      fuentes.push({ tipo: e.fuente.tipo, documento_id: d?.id ?? null, codigo: d?.codigo ?? c, titulo: d?.titulo ?? e.fuente.titulo, archivo_id: null, huella: null, ruta: null })
    }
    // Armado por IA: cada fuente dice qué se tomó de ella, y la caracterización también es una fuente.
    if (e.ia) {
      for (const f of fuentes) Object.assign(f, { ia: true, que: e.ia.fuentes.find((x) => x.documento === f.codigo)?.que ?? null })
      for (const x of e.ia.fuentes.filter((x) => !x.documento)) fuentes.push({ tipo: 'phva', ia: true, documento_id: null, codigo: null, titulo: 'Caracterización del proceso', que: x.que, archivo_id: null, huella: null, ruta: null })
    }
    for (const r of e.recorridos) {
      let clave = usadas.length > 1 ? `${ie + 1}${r.clave}` : r.clave
      while (claves.has(clave)) clave += 'b'
      claves.add(clave)
      // Carriles: cada texto se resuelve; dos textos del mismo cargo van en un carril.
      const carriles = []
      const mapa = new Map()
      for (const k of r.carriles) {
        const x = enContexto(resolverPorArea(k.escrito, e.proc, fuentes[0]?.documento_id) ?? resolverCarril(k.escrito), k.escrito, e.proc)
        // Dos textos del mismo cargo van en un carril, pero solo si los dos empataron firme; lo dudoso va por su texto.
        textos.push({ proceso: e.proc.codigo, flujo: `${e.proc.ref}|${clave}`, escrito: k.escrito, enlace: x.enlace, cargo: x.cargo_id ? cargoPorId.get(x.cargo_id)?.nombre ?? null : null, via: x.via ?? null })
        const igual = x.enlace === 'catalogo' ? carriles.find((y) => y.enlace === 'catalogo' && y.cargo_id === x.cargo_id) : carriles.find((y) => y.enlace !== 'catalogo' && plano(y.escrito) === plano(k.escrito))
        if (igual) { mapa.set(k.clave, igual.clave); continue }
        const c = { clave: k.clave, cargo_id: x.cargo_id ?? null, rol_generico: x.rol_generico ?? null, externo: x.externo ?? null, escrito: k.escrito, nombre: x.nombre, enlace: x.enlace, nota: x.nota }
        carriles.push(c)
        mapa.set(k.clave, k.clave)
        cifras[x.enlace]++
        cifras.carriles++
        if (x.via) { cifras.empatados++; for (const d of x.dudas) cifras[`duda_${d}`] = (cifras[`duda_${d}`] ?? 0) + 1 }
        if (x.dudas?.length) dudosos.push({ proceso: e.proc.codigo, recorrido: r.nombre, escrito: k.escrito, cargo: x.nombre, dudas: x.dudas, dudoso: !!x.dudoso, nota: x.dudoso ? x.nota : null })
        if (x.dudoso) cifras.dudosos++
        if (x.enlace === 'sugerido' || x.enlace === 'sin_cargo') porConfirmar.set(k.escrito, { n: (porConfirmar.get(k.escrito)?.n ?? 0) + 1, x })
      }
      const nodos = r.nodos.map((n) => {
        const docs = (n.documentos ?? []).map((d) => resolverDoc(d, e.proc)).filter(Boolean)
        cifras.docs += docs.length
        cifras.docsEnlazados += docs.filter((d) => d.documento_id).length
        const otro = resolverOtro(n.otro_proceso, e.proc)
        if (otro) { cifras.saltos++; if (otro.proceso_ref) cifras.saltosEnlazados++ }
        const fd = n.fuente?.documento ? docFuente(n.fuente.documento) : null
        return {
          id: n.id, tipo: n.tipo, texto: n.texto, carril: n.carril ? mapa.get(n.carril) ?? null : null, apoyan: n.apoyan ?? [],
          simbolo: n.simbolo ?? null, paralelo: !!n.paralelo, documentos: docs, otro_proceso: otro,
          fuente: { documento_id: fd?.id ?? null, codigo: n.fuente?.documento ?? null, donde: n.fuente?.donde ?? null },
          confianza: n.confianza ?? 'alta', por_confirmar: n.por_confirmar ?? null, nota: n.nota ?? null, orden: n.orden ?? null,
        }
      })
      cifras.nodos += nodos.length
      const contenido = { carriles, nodos, aristas: r.aristas.map((a) => ({ de: a.de, a: a.a, etiqueta: a.etiqueta ?? null, conector: a.conector ?? null })) }
      // Las notas de la extracción citan sus archivos de trabajo (visio.md): eso no va a la pantalla.
      const nota = `${e.nota ?? ''}${notaOtras}`.replace(/\s*\((?:ver )?[\w-]+\.(?:md|csv|json)\)/g, '').trim() || null
      if (e.ia) {
        cifras.ia_recorridos++
        const act = nodos.filter((n) => n.tipo === 'actividad')
        cifras.ia_actividades += act.length
        cifras.ia_sin_ejecutor += act.filter((n) => { const k = carriles.find((c) => c.clave === n.carril); return !k || k.enlace === 'sugerido' || k.enlace === 'sin_cargo' }).length
        cifras.ia_sin_fuente += act.filter((n) => carriles.find((c) => c.clave === n.carril)?.escrito === 'Por confirmar').length
      }
      const motivo = e.ia ? 'Armado por IA a partir de sus fuentes (29-nov-2026): por validar con el dueño del proceso' : null
      plan.push({ proc, clave, nombre: r.nombre, orden: orden++, origen: e.fuente.tipo, contenido, fuentes, nota, motivo, huella: huella({ contenido, fuentes, nota }) })
    }
  }
}

// ── Validar con la base (la misma función que usa la edición) ───────────────
for (const p of plan) {
  const v = o(await admin.schema('sgc').rpc('validar_flujo', { p_contenido: p.contenido, p_estricto: false }))
  if (v?.length) throw new Error(`${p.proc.codigo} ${p.nombre}: ${v.join('; ')}`)
  const e = o(await admin.schema('sgc').rpc('validar_flujo', { p_contenido: p.contenido, p_estricto: true }))
  p.pendiente = e ?? []
  if (!p.pendiente.length) cifras.estrictos++
}

// ── Escribir ────────────────────────────────────────────────────────────────
const flujoDe = new Map(flujos.map((f) => [`${f.proceso_ref}|${f.clave}`, f]))
const versionesDe = new Map()
for (const v of versiones) versionesDe.set(v.flujo_id, [...(versionesDe.get(v.flujo_id) ?? []), v])

// Qué cambia en los ejecutores contra la propuesta que ya estaba (por texto original del carril).
const cambiosEnlace = { carriles: 0, deCatalogoAPorConfirmar: 0, dePorConfirmarACatalogo: 0, otros: 0, flujos: 0, ejemplos: [] }
for (const p of plan) {
  const f = flujoDe.get(`${p.proc.ref}|${p.clave}`)
  const prev = f ? (versionesDe.get(f.id) ?? []).find((v) => v.estado === 'propuesta') : null
  if (!prev?.contenido?.carriles) continue
  const antes = new Map(prev.contenido.carriles.map((c) => [plano(c.escrito), c]))
  let aqui = 0
  for (const c of p.contenido.carriles) {
    const a = antes.get(plano(c.escrito))
    if (!a || (a.enlace === c.enlace && (a.cargo_id ?? null) === (c.cargo_id ?? null))) continue
    cambiosEnlace.carriles++; aqui++
    if (a.enlace === 'catalogo' && c.enlace === 'sugerido') cambiosEnlace.deCatalogoAPorConfirmar++
    else if (a.enlace !== 'catalogo' && c.enlace === 'catalogo') cambiosEnlace.dePorConfirmarACatalogo++
    else cambiosEnlace.otros++
    if (cambiosEnlace.ejemplos.length < 400) cambiosEnlace.ejemplos.push({ proceso: p.proc.codigo, recorrido: p.nombre, escrito: c.escrito, antes: `${a.enlace} ${a.nombre ?? ''}`.trim(), ahora: `${c.enlace} ${c.nombre ?? ''}`.trim() })
  }
  if (aqui) cambiosEnlace.flujos++
}
const vistos = new Set()
for (const p of plan) {
  cifras.flujos++
  let f = flujoDe.get(`${p.proc.ref}|${p.clave}`)
  vistos.add(`${p.proc.ref}|${p.clave}`)
  const vs = f ? versionesDe.get(f.id) ?? [] : []
  if (vs.some((v) => ['borrador', 'en_revision', 'vigente'].includes(v.estado))) { cifras.conTrabajo++; continue }
  const prop = vs.find((v) => v.estado === 'propuesta')
  if (prop?.huella === p.huella) { cifras.iguales++; continue }
  if (revisar) { cifras.nuevas++; if (prop) cifras.reemplazadas++; continue }
  if (!f) {
    f = o(await admin.schema('sgc').from('flujo').insert({ proceso_ref: p.proc.ref, clave: p.clave, nombre: p.nombre, orden: p.orden }).select('id').single())
  } else if (f.nombre !== p.nombre || f.orden !== p.orden || !f.activo) {
    o(await admin.schema('sgc').from('flujo').update({ nombre: p.nombre, orden: p.orden, activo: true }).eq('id', f.id).select('id'))
  }
  if (prop) { o(await admin.schema('sgc').from('flujo_version').update({ estado: 'descartada' }).eq('id', prop.id).select('id')); cifras.reemplazadas++ }
  const numero = Math.max(0, ...vs.map((v) => v.numero)) + 1
  o(await admin.schema('sgc').from('flujo_version').insert({
    flujo_id: f.id, numero, estado: 'propuesta', contenido: p.contenido, origen: p.origen, fuentes: p.fuentes, nota: p.nota,
    motivo: p.motivo ?? 'Armado desde el original (carga del 29-nov-2026): por validar con el dueño del proceso', huella: p.huella, creado_por: null,
  }).select('id'))
  cifras.nuevas++
}
// Recorridos que la carga ya no trae (solo con propuestas de la carga): se apagan.
let apagados = 0
for (const f of flujos) {
  if (vistos.has(`${f.proceso_ref}|${f.clave}`) || !f.activo) continue
  const vs = versionesDe.get(f.id) ?? []
  if (!vs.length || vs.some((v) => v.creado_por || v.estado !== 'propuesta' && v.estado !== 'descartada')) continue
  if (!revisar) o(await admin.schema('sgc').from('flujo').update({ activo: false }).eq('id', f.id).select('id'))
  apagados++
}

const informe = {
  destino, revisar, fecha: new Date().toISOString(), cifras, apagados, avisos, cambios_enlace: cambiosEnlace, dudosos, textos,
  por_confirmar: [...porConfirmar].sort((a, b) => b[1].n - a[1].n).map(([t, { n, x }]) => ({ escrito: t, flujos: n, cargo_id: x.cargo_id ?? null, nombre: x.nombre, enlace: x.enlace, nota: x.nota })),
  procesos: [...new Set(plan.map((p) => p.proc.codigo))].sort(),
}
writeFileSync(path.join(CARPETA, `informe-carga-${destino}.json`), JSON.stringify(informe, null, 1))
console.log(`Destino: ${destino}${revisar ? ' (revisar: no se escribió nada)' : ''}`)
console.log(`Procesos: ${cifras.procesos} · recorridos: ${cifras.flujos} · nodos: ${cifras.nodos}`)
console.log(`Versiones propuestas nuevas: ${cifras.nuevas} (reemplazan ${cifras.reemplazadas}) · iguales: ${cifras.iguales} · con trabajo de una persona (no se tocan): ${cifras.conTrabajo} · recorridos apagados: ${apagados}`)
console.log(`Carriles: ${cifras.carriles} → del catálogo ${cifras.catalogo} · por confirmar ${cifras.sugerido + cifras.sin_cargo} (sugeridos ${cifras.sugerido}, sin cargo ${cifras.sin_cargo}) · genéricos ${cifras.generico} · externos ${cifras.externo} · equipos ${cifras.equipo}`)
console.log(`Enlaces por empate: ${cifras.empatados} · dudosos que quedan por confirmar: ${cifras.dudosos} (sinónimo débil ${cifras.duda_sinonimo_debil ?? 0}, rol genérico ${cifras.duda_rol_generico ?? 0}, otra dirección ${cifras.duda_otra_direccion ?? 0}, sin evidencia en el proceso ${cifras.duda_sin_evidencia ?? 0})`)
console.log(`Contra la propuesta anterior: ${cambiosEnlace.carriles} carriles cambian (${cambiosEnlace.deCatalogoAPorConfirmar} de «del catálogo» a «por confirmar», ${cambiosEnlace.dePorConfirmarACatalogo} de «por confirmar» a «del catálogo», ${cambiosEnlace.otros} otros) en ${cambiosEnlace.flujos} recorridos`)
console.log(`Armados por IA (procesos con flujo parcial): ${cifras.ia_procesos} procesos · ${cifras.ia_recorridos} recorridos · ${cifras.ia_actividades} actividades, ${cifras.ia_sin_ejecutor} con ejecutor por confirmar (${cifras.ia_sin_fuente} porque ninguna fuente lo dice; las demás, porque el cargo escrito no está en el catálogo o es dudoso)`)
console.log(`Documentos citados: ${cifras.docs} (${cifras.docsEnlazados} enlazados al SGC) · saltos a otro proceso: ${cifras.saltos} (${cifras.saltosEnlazados} enlazados)`)
console.log(`Listos para enviar sin tocar: ${cifras.estrictos} de ${plan.length} (los demás piden etiquetar salidas o poner ejecutor)`)
for (const a of avisos) console.log(`· ${a}`)
console.log(`Informe: ${path.relative(process.cwd(), path.join(CARPETA, `informe-carga-${destino}.json`))}`)
if (opciones().tiene('--enlaces')) for (const [t, x] of cacheCarril) if (x.enlace === 'catalogo' && plano(t) !== plano(x.nombre)) console.log(`  ${t} → ${x.nombre}`)
