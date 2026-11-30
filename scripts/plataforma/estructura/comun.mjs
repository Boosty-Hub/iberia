/**
 * Lo común de los scripts de Organización y personas (Fase 0, 29-nov-2026): leer los CSV del levantamiento, normalizar
 * nombres de cargo, elegir el proyecto (pruebas por defecto; producción solo con `--destino produccion --confirmo`),
 * paginar lecturas (Supabase corta en 1.000 filas sin avisar) y abrir la sesión de quien propone los cambios.
 *
 * Los insumos viven fuera de git, en `plataforma/_trabajo/estructura/`.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

export const CARPETA = path.resolve('plataforma/_trabajo/estructura')

export function opciones() {
  const argv = process.argv.slice(2)
  const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
  const produccion = opc('--destino') === 'produccion'
  if (opc('--destino') && !['produccion', 'pruebas'].includes(opc('--destino'))) throw new Error('--destino es pruebas o produccion')
  if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
  return { argv, opc, produccion, revisar: argv.includes('--revisar'), tiene: (n) => argv.includes(n) }
}

export function proyecto(produccion) {
  const url = produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL
  const secreta = produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY
  const publica = produccion ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY : process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
  if (!url || !secreta || !publica) throw new Error('Faltan las variables del proyecto (¿--env-file=.env.local?)')
  if (!produccion && url === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('SUPABASE_PRUEBAS_URL apunta a producción')
  const admin = createClient(url, secreta, { auth: { persistSession: false } })
  // La sesión de una persona: para proponer cambios a su nombre (la base exige `auth.uid()` y sus permisos).
  async function sesion(email) {
    const anon = createClient(url, publica, { auth: { persistSession: false } })
    const { data: e, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    if (error) throw new Error(`${email}: ${error.message}`)
    const { data, error: e2 } = await anon.auth.verifyOtp({ token_hash: e.properties.hashed_token, type: 'magiclink' })
    if (e2) throw new Error(`${email}: ${e2.message}`)
    const c = createClient(url, publica, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${data.session.access_token}` } } })
    return { c, id: data.user.id, email }
  }
  return { admin, sesion, nombre: produccion ? 'produccion' : 'pruebas' }
}

/** Todas las filas de una consulta, de mil en mil. `armar` recibe el cliente del esquema y devuelve el select. */
export async function todo(cliente, esquema, armar) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await armar(cliente.schema(esquema)).range(i, i + 999)
    if (error) throw new Error(error.message)
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

export const o = ({ data, error }) => {
  if (error) throw new Error(error.message)
  return data
}

/** CSV con comillas (RFC 4180), con o sin BOM. */
export function csv(nombre) {
  const t = readFileSync(path.join(CARPETA, nombre), 'utf8').replace(/^﻿/, '')
  const filas = []
  let fila = [], campo = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') { campo += '"'; i++ } else q = false
      } else campo += c
    } else if (c === '"') q = true
    else if (c === ',') { fila.push(campo); campo = '' }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); filas.push(fila); fila = []; campo = '' }
    else campo += c
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila) }
  const [cab, ...resto] = filas
  return resto.filter((r) => r.length > 1).map((r) => Object.fromEntries(cab.map((k, i) => [k, r[i] ?? ''])))
}

/** Minúsculas, sin tildes ni puntuación (igual que `org.plano_cargo`). */
export const plano = (t) => (t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const ABREVIATURAS = { gte: 'gerente', gtes: 'gerente', ger: 'gerente', coord: 'coordinador', jef: 'jefe', sup: 'supervisor', aux: 'auxiliar',
  asist: 'asistente', dir: 'director', dpto: 'departamento', sr: '', sra: '', gerencia: 'gerente', jefatura: 'jefe', coordinacion: 'coordinador',
  direccion: 'director', supervision: 'supervisor', informatica: 'ti', rrhh: 'recursos humanos', ssl: 'seguridad salud laboral',
  sst: 'seguridad salud trabajo', amp: 'almacen materia prima', capt: 'captacion' }
const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'a', 'al', 'para', 'o'])
const singular = (w) => (w.length > 4 && /[rlnd]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)

/** La clave para empatar un nombre de cargo: abreviaturas y siglas expandidas, sin palabras vacías, en singular. */
export function claveNombre(t) {
  return plano(t).split(' ').flatMap((w) => (ABREVIATURAS[w] ?? w).split(' ')).filter((w) => w && !VACIAS.has(w)).map(singular).join(' ')
}

// ── Decisiones del dueño sobre el catálogo (30-nov-2026) ─────────────────────
// Lo que decide el dueño queda en el catálogo, en la `nota` del cargo (por propuesta y aprobación, `proponer-catalogo.mjs`
// con las columnas `decision` de sinonimos-dudosos.csv), con una frase que los cargadores leen:
//   «Sinónimos confirmados por el dueño el 2026-11-30: «Analista de RRHH»; «…».»
// Un sinónimo confirmado no es «débil» en la regla de empate de los flujos (`cargar-flujos.mjs`).
export const FRASE_CONFIRMADOS = 'Sinónimos confirmados por el dueño el'
const RE_CONFIRMADOS = /Sinónimos confirmados por el dueño el (\d{4}-\d{2}-\d{2}): ((?:«[^»]+»(?:; )?)+)/g

/** Las claves (`claveNombre`) de los sinónimos que el dueño confirmó para este cargo, leídas de su nota. */
export function confirmadosDe(cargo) {
  const out = new Set()
  for (const m of String(cargo?.nota ?? '').matchAll(RE_CONFIRMADOS)) for (const n of m[2].matchAll(/«([^»]+)»/g)) out.add(claveNombre(n[1]))
  return out
}
/** La frase de la nota para unos nombres confirmados en una fecha. */
export const fraseConfirmados = (fecha, nombres) => `${FRASE_CONFIRMADOS} ${fecha}: ${nombres.map((n) => `«${n}»`).join('; ')}.`

/**
 * Nombres que NO son sinónimo global: el mismo texto es de un cargo u otro según el ÁREA del documento o del proceso
 * (decisión del dueño, 30-nov-2026). Lo usan los tres cargadores (cargo ↔ proceso, flujos y descripciones de cargo).
 *   · «Auxiliar de Oficina»: hay dos plazas reales (Auxiliar de Contabilidad y Auxiliar del Servicio SST) y descripciones
 *     con ese nombre en las carpetas de Contabilidad (II-41-40-023) y de SSL (II-21-40-023). En otra área, por confirmar.
 *   · «Auxiliar» a secas: el dueño lo confirmó como Auxiliar de Recursos Humanos; una palabra sola es demasiado genérica
 *     para empatar en todo el catálogo, así que vale solo en Capital Humano.
 */
export const NOMBRES_POR_AREA = [
  { nombre: 'Auxiliar de Oficina', areas: [
    { area: 'Finanzas / Contabilidad', clave: 'auxiliar-contabilidad', cargo: 'Auxiliar de Contabilidad', re: /contab|finanz|cuentas por pagar|\bcxp\b|tributar|impuesto|tesorer/ },
    { area: 'Seguridad y Salud en el Trabajo', clave: 'auxiliar-sst', cargo: 'Auxiliar del Servicio de Seguridad y Salud en el Trabajo', re: /seguridad (y )?salud|salud ocupacional|salud laboral|\bsst\b|\bssl\b|inpsasel/ },
  ] },
  { nombre: 'Auxiliar', solo: true, areas: [
    { area: 'Capital Humano', clave: 'auxiliar-recursos-humanos', cargo: 'Auxiliar de Recursos Humanos', re: /recursos humanos|\brrhh\b|capital humano|administracion de persona|nomina/ },
  ] },
]

/**
 * ¿Este nombre se resuelve por área? → null (no es de la regla) | { regla, varios, pista }.
 * `varios`: el texto nombra además a otro («Auxiliar de Oficina o Custodio del Registro»); `pista`: lo que dice entre
 * paréntesis («Auxiliar de Oficina (SSL)»), que es la primera señal del área.
 */
export function reglaDeArea(nombre) {
  const t = String(nombre ?? '').trim()
  const pista = [...t.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).filter((x) => !/^\d+$/.test(x.trim())).join(' ')
  const k = claveNombre(t.replace(/\([^)]*\)/g, ' '))
  for (const regla of NOMBRES_POR_AREA) {
    const kr = claveNombre(regla.nombre)
    if (k === kr) return { regla, varios: false, pista }
    if (!regla.solo && k.startsWith(`${kr} `)) return { regla, varios: true, pista }
  }
  return null
}

/** Lo que dice entre paréntesis justo después del nombre en un texto (la cita): «Auxiliar de Oficina (SSL) (01)» → «SSL». */
export function pistaEnTexto(nombre, texto) {
  const k = plano(nombre)
  const t = String(texto ?? '')
  const m = [...t.matchAll(/([^()]*)\(([^)]*)\)/g)].find((x) => plano(x[1]).endsWith(k) && !/^\d+$/.test(x[2].trim()))
  return m ? m[2] : null
}

/**
 * El cargo de un nombre por área. `areas`: los textos del área en orden (la pista del propio nombre, el área del proceso,
 * las unidades de su dueño, el proceso del documento…); manda el primero que calza con UN área de la regla.
 * → null (el nombre no es de la regla) | { clave, area, texto, varios } | { porConfirmar: motivo }
 */
export function cargoPorArea(nombre, areas) {
  const r = reglaDeArea(nombre)
  if (!r) return null
  for (const texto of [r.pista, ...areas].filter(Boolean)) {
    const p = plano(texto)
    const hits = r.regla.areas.filter((a) => a.re.test(p))
    if (hits.length === 1) return { clave: hits[0].clave, area: hits[0].area, texto, varios: r.varios }
    if (hits.length > 1) return { porConfirmar: `«${nombre}» en un área que es de varios (${texto}): confirmar si es ${hits.map((h) => h.cargo).join(' o ')}.` }
  }
  return { porConfirmar: `«${r.regla.nombre}» no es sinónimo global (decisión del dueño, 30-nov-2026): se resuelve por el área (${r.regla.areas.map((a) => `${a.area} → ${a.cargo}`).join('; ')}) y aquí el área es otra: confirmar.` }
}

/**
 * Los textos del área de un proceso, del más fuerte al más débil: su `area_texto` y las unidades de la plaza dueña
 * (de abajo hacia arriba, sin la cúpula). `plazaPorRef` y `unidadPorRef`: las vigentes del destino.
 */
export function areasDeProceso(proc, plazaPorRef, unidadPorRef) {
  if (!proc) return []
  const out = [proc.area_texto]
  let u = unidadPorRef.get(plazaPorRef.get(proc.dueno_plaza_ref)?.unidad_ref)
  for (let i = 0; u && i < 6 && !['direccion_general', 'junta', 'comite'].includes(u.tipo); i++) { out.push(u.nombre); u = unidadPorRef.get(u.padre_ref) }
  return out.filter((x) => x && x !== '—')
}

export const base = (r) => path.basename(String(r ?? '').replace(/\\/g, '/'))
export const hoyCaracas = () => new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)
