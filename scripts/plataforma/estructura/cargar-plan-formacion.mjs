/**
 * La primera carga del plan de formación por cargo (migración 20261130120000_plan_formacion_cargo). Dos cosas:
 *
 *   · VIGENTE (primera carga, por instrucción de Gabriel del 30-nov-2026: la carga inicial entra aprobada) — lo que el SGC
 *     exige a todo el personal, con su fuente:
 *       - Inducción de Seguridad y Salud Laboral, obligatoria: II-24-31-002, «2. Alcance» (aplica a todos los trabajadores)
 *         y 5.1 (nadie ingresa sin la inducción).
 *       - Inducción del cargo, obligatoria: formato vigente II-21-40-014 y procedimiento Ingreso e Inducción al Personal
 *         (II-21-20-004), que la pide a todo el personal nuevo.
 *   · SUGERIDO (lo decide Capital Humano en Formación › Plan por cargo) — lo que la descripción del cargo nombra en
 *     «Conocimientos específicos» o en «Perfil del cargo»:
 *       - buenas prácticas de fabricación / manipulación de alimentos / HACCP → Inducción en BPF, recomendada;
 *       - sistema de gestión de la calidad / ISO 9001 → Inducción al SGC, recomendada.
 *     La fuente lleva la frase de la descripción.
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/cargar-plan-formacion.mjs [--revisar] [--destino produccion --confirmo]
 *
 * Idempotente: no toca un cargo × formación que ya tenga una exigencia vigente o una sugerencia (abierta o atendida).
 * Informe: plataforma/_trabajo/estructura/informes/plan-formacion-<destino>.md
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { CARPETA, hoyCaracas, o, opciones, plano, proyecto, todo } from './comun.mjs'

const { produccion, revisar } = opciones()
const { admin, nombre: destino } = proyecto(produccion)
const HOY = hoyCaracas()
const NOTA = 'Carga inicial del plan de formación (30-nov-2026), aprobada sin firma de usuario por instrucción de Gabriel: es la primera carga.'

const [formaciones, cargos, existentes, descripciones] = await Promise.all([
  todo(admin, 'org', (s) => s.from('formacion').select('id, clave, nombre, documento_id')),
  todo(admin, 'org', (s) => s.from('cargo').select('id, nombre').eq('activo', true)),
  todo(admin, 'org', (s) => s.from('cargo_formacion').select('cargo_id, formacion_id')),
  todo(admin, 'sgc', (s) => s.from('documento').select('id, cargo_id').eq('tipologia', 'descripcion_cargo').not('cargo_id', 'is', null).neq('estado', 'retirado')),
])
const F = Object.fromEntries(formaciones.map((f) => [f.clave, f]))
for (const k of ['induccion-ssl', 'induccion-cargo', 'induccion-bpf', 'induccion-sgc']) if (!F[k]) throw new Error(`Falta la formación ${k}: ¿se aplicó la migración?`)

// Un par que ya tiene algo (vigente, cerrado, sugerido o atendido) ya se decidió o está por decidirse: no se toca.
const tomado = new Set(existentes.map((e) => `${e.cargo_id}|${e.formacion_id}`))

// La última versión con texto de la descripción de cada cargo (vigente o por validar).
const versiones = descripciones.length
  ? await todo(admin, 'sgc', (s) => s.from('documento_version').select('documento_id, numero, estado, contenido').in('documento_id', descripciones.map((d) => d.id)).in('estado', ['vigente', 'transcripcion']))
  : []
const cargoDeDoc = Object.fromEntries(descripciones.map((d) => [d.id, d.cargo_id]))
const textoDe = {}
for (const v of versiones.sort((a, b) => a.numero - b.numero)) {
  const frases = []
  for (const s of v.contenido?.secciones ?? []) {
    if (!/conocimientos|perfil/i.test(s.titulo ?? '')) continue
    for (const b of s.bloques ?? []) {
      if (b.items) frases.push(...b.items.map(String))
      if (b.texto) frases.push(String(b.texto))
    }
  }
  textoDe[cargoDeDoc[v.documento_id]] = frases
}

const REGLAS = [
  { clave: 'induccion-bpf', re: /buenas practicas de (fabricacion|manufactura|manipulacion)|manipulacion (segura )?de alimentos|haccp|\bbpf\b|\bbpm\b/ },
  { clave: 'induccion-sgc', re: /sistemas? de gestion de (la )?calidad|iso 9001|normas iso\b/ },
]

const filas = []
const informe = { vigentes: [], sugeridas: [] }
for (const c of cargos) {
  for (const [clave, fuente] of [
    ['induccion-ssl', 'II-24-31-002 Inducción de Seguridad y Salud Laboral al Personal: «2. Alcance» (aplica a todos los trabajadores) y 5.1 (nadie ingresa sin la inducción).'],
    ['induccion-cargo', 'II-21-40-014 Inducción del Cargo (formato vigente) y II-21-20-004 Ingreso e Inducción al Personal: la inducción del nuevo personal en su cargo.'],
  ]) {
    const f = F[clave]
    if (tomado.has(`${c.id}|${f.id}`)) continue
    filas.push({ cargo_id: c.id, formacion_id: f.id, exigencia: 'obligatoria', estado: 'vigente', vigencia: `[${HOY},)`, fuente, documento_id: f.documento_id, origen: 'carga_inicial', nota: NOTA, decidido_en: new Date().toISOString() })
    informe.vigentes.push(`${c.nombre} · ${f.nombre}`)
  }
  for (const r of REGLAS) {
    const f = F[r.clave]
    if (tomado.has(`${c.id}|${f.id}`)) continue
    const frase = (textoDe[c.id] ?? []).find((t) => r.re.test(plano(t)))
    if (!frase) continue
    filas.push({ cargo_id: c.id, formacion_id: f.id, exigencia: 'recomendada', estado: 'sugerido', fuente: `Descripción del cargo: «${frase.trim().slice(0, 240)}»`, documento_id: f.documento_id, origen: 'levantamiento' })
    informe.sugeridas.push(`${c.nombre} · ${f.nombre} · «${frase.trim().slice(0, 120)}»`)
  }
}

console.log(`${destino}: ${cargos.length} cargos activos · ${informe.vigentes.length} exigencias vigentes nuevas · ${informe.sugeridas.length} sugerencias nuevas`)
mkdirSync(path.join(CARPETA, 'informes'), { recursive: true })
const md = [`# Plan de formación por cargo · carga en ${destino} (${HOY})`, '', `## Vigentes (${informe.vigentes.length})`, '', ...informe.vigentes.map((x) => `- ${x}`), '', `## Sugeridas (${informe.sugeridas.length})`, '', ...informe.sugeridas.map((x) => `- ${x}`), ''].join('\n')
writeFileSync(path.join(CARPETA, 'informes', `plan-formacion-${destino}.md`), md)
if (revisar) {
  console.log('--revisar: no se escribió nada. Informe:', path.join(CARPETA, 'informes', `plan-formacion-${destino}.md`))
  process.exit(0)
}
for (let i = 0; i < filas.length; i += 200) o(await admin.schema('org').from('cargo_formacion').insert(filas.slice(i, i + 200)))
console.log('✓ cargado')
