/**
 * El catálogo de cargos propuesto por el levantamiento (plataforma/_trabajo/estructura/catalogo-propuesto.csv), como
 * CAMBIOS PROPUESTOS: nada entra directo. Va al borrador de cambios de quien corre el script (`--como`), que lo envía y
 * lo aprueba otra persona con «Aprobar cambios».
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/proponer-catalogo.mjs [--revisar] [--como <correo>] [--enviar]
 *        [--aprobar-como <correo>]            (solo pruebas: aprueba el lote enviado con otra cuenta)
 *        [--destino produccion --confirmo]    (en producción, --como es obligatorio)
 *
 * Qué propone, por cargo (`ajustar_cargo`, un solo cambio con varios campos):
 *   · el nivel (1–8), que hoy está vacío en los 110;
 *   · los sinónimos que absorbe (cómo se escribe hoy el mismo cargo);
 *   · el nombre canónico, si cambia (no los provisionales con paréntesis, como «Director (sin denominación)»);
 *   · los nombres anteriores que prueban las descripciones de cargo («renombrado» en mapa-descripciones.csv).
 * Y además: el cargo nuevo que el levantamiento pide crear (Coordinador de Comunicaciones) y los 30 cargos que ya no
 * existen pero tienen descripciones (`crear_cargo_historico`, activo = false), para colgarles su historia.
 *
 * Las decisiones del dueño sobre los sinónimos dudosos (sinonimos-dudosos.csv, columnas `decision`, `fecha`,
 * `cargo_clave` y `confirmar`; la primera, del 30-nov-2026) van a la `nota` del cargo con la frase que leen los cargadores
 * (`fraseConfirmados` de comun.mjs): `confirmado` = mismo puesto (si el nombre es de un cargo histórico, además ese
 * histórico queda «reemplazado por» este y su nombre pasa a nombres anteriores); `por_area` = no es sinónimo global
 * (`NOMBRES_POR_AREA`: se quita de los sinónimos del cargo si estaba y la nota lo dice).
 *
 * Lo que no es del catálogo (fusionar, crear plazas, corregir dependencias o dotación, confirmar si es plantilla propia)
 * va al informe como «por decidir»: lo decide Capital Humano.
 *
 * Idempotente: lo que ya está en el catálogo, o ya está propuesto en un lote abierto, no se vuelve a proponer.
 * Informe: plataforma/_trabajo/estructura/informes/catalogo-<destino>.md
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { CARPETA, NOMBRES_POR_AREA, csv, fraseConfirmados, hoyCaracas, o, opciones, plano, proyecto, reglaDeArea, todo } from './comun.mjs'

const { opc, produccion, revisar, tiene } = opciones()
const { admin, sesion, nombre: destino } = proyecto(produccion)
const como = opc('--como') ?? (produccion ? null : 'admin.pruebas@plataforma.local')
if (!como && !revisar) throw new Error('En producción, --como <correo> es obligatorio: los cambios se proponen a nombre de una persona')
if (produccion && opc('--aprobar-como')) throw new Error('--aprobar-como es solo para pruebas: en producción aprueba una persona en la Bandeja')

const FAMILIA_POR_NIVEL = { 1: 'direccion', 2: 'direccion', 3: 'gerencia', 4: 'jefatura', 5: 'coordinacion', 6: 'analista', 7: 'administrativo', 8: 'operativo' }
const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en'])
const titulo = (t) => {
  const s = String(t ?? '').trim().replace(/\.+$/, '')
  if (s !== s.toUpperCase()) return s
  return s.toLowerCase().split(/\s+/).map((w, i) => (i > 0 && VACIAS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ')
}
const NIVEL_DE_PALABRA = [
  [/^gerente/, 3, 'gerencia'], [/^jefe/, 4, 'jefatura'], [/^coordinador/, 5, 'coordinacion'], [/^supervisor/, 5, 'supervision'],
  [/^analista|^activador/, 6, 'analista'], [/^(auxiliar|asistente|secretaria|cajera)/, 7, 'administrativo'],
  [/^(almacenista|pre almacenista|ayudante|vigilante)/, 8, 'operativo'],
]

// ── Lo que hay ───────────────────────────────────────────────────────────────
const cargos = await todo(admin, 'org', (s) => s.from('cargo').select('id, clave, nombre, nivel, familia, sinonimos, nombres_anteriores, activo, nota, visto_hasta, reemplazado_por'))
const porClave = new Map(cargos.map((c) => [c.clave, c]))
const porId = new Map(cargos.map((c) => [c.id, c]))
const porPlano = new Map(cargos.map((c) => [plano(c.nombre), c]))
const lotes = await todo(admin, 'org', (s) => s.from('escenario').select('id').eq('tipo', 'cambios').in('estado', ['borrador', 'en_aprobacion']))
const pendientes = lotes.length
  ? await todo(admin, 'org', (s) => s.from('cambio').select('funcion, args, parche, objeto_ref').in('escenario_id', lotes.map((l) => l.id)).in('funcion', ['ajustar_cargo', 'crear_cargo', 'crear_cargo_historico']))
  : []
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const yaPropuesto = (funcion, args, parche) => pendientes.some((p) => p.funcion === funcion && (
  funcion === 'ajustar_cargo' ? p.objeto_ref === args.p_id && igual(p.parche, parche) : plano(p.args?.p_nombre) === plano(args.p_nombre)))

const propuesto = csv('catalogo-propuesto.csv')
const mapa = csv('mapa-descripciones.csv')
const informe = { ajustes: [], nuevos: [], historicos: [], decidir: [], omitidos: [], sin_cargo: [], decisiones: [] }
const acciones = []

// Los cargos que ya no existen (las descripciones «sin cargo en catálogo»): nombre, familia, nivel, última evidencia.
const historicos = new Map()
for (const m of mapa.filter((x) => x.estado_mapeo === 'sin cargo en catálogo')) {
  const g = historicos.get(m.grupo_separacion) ?? { nombres: new Map(), fechas: [], carpetas: new Set(), externo: false, versiones: 0 }
  const n = titulo(m.cargo_descrito)
  g.nombres.set(n, (g.nombres.get(n) ?? 0) + 1)
  if (m.fecha_pie) g.fechas.push(m.fecha_pie)
  g.carpetas.add(m.documento.replace(/^Descripci[oó]n(es)? de [Cc]argo( — | - )?/, '') || m.documento)
  g.externo ||= m.relacion === 'externo'
  g.versiones++
  historicos.set(m.grupo_separacion, g)
}
const planosHistoricos = new Set([...historicos.values()].map((g) => plano([...g.nombres.entries()].sort((a, b) => b[1] - a[1])[0][0])))

// Los nombres anteriores que prueban las descripciones («renombrado»), por cargo.
const anteriores = new Map()
for (const m of mapa.filter((x) => x.relacion === 'renombrado' && ['alta', 'media'].includes(x.confianza) && x.clave)) {
  const l = anteriores.get(m.clave) ?? new Map()
  const n = titulo(m.cargo_descrito)
  const prev = l.get(plano(n))
  if (!prev || (m.fecha_pie ?? '') > (prev.visto_hasta ?? '')) l.set(plano(n), { nombre: n, visto_hasta: m.fecha_pie || null, fuente: `Descripción de cargo: ${m.archivo}` })
  anteriores.set(m.clave, l)
}

// Un sinónimo que apuntaría a dos cargos (en el CSV o contra lo que ya hay) no sirve para empatar: no se propone.
const duenoDeNombre = new Map()
const anotar = (n, clave) => { const k = plano(n); if (!k) return; const s = duenoDeNombre.get(k) ?? new Set(); s.add(clave); duenoDeNombre.set(k, s) }
for (const c of cargos) { anotar(c.nombre, c.clave); for (const s of c.sinonimos ?? []) anotar(s, c.clave) }
for (const r of propuesto) for (const s of r.sinonimos_que_absorbe.split(';')) anotar(s.replace(/\(.*\)\s*$/, ''), r.clave_actual || r.nombre_canonico)

// ── Lo que se propone ───────────────────────────────────────────────────────
for (const r of propuesto) {
  const decidir = !/^mantener/.test(r.accion) || /corregir|confirmar/.test(r.accion)
  if (decidir) informe.decidir.push(`${r.nombre_canonico} — ${r.accion}${r.observacion ? `: ${r.observacion}` : ''}`)
  const sinonimos = [], nombresAnt = []
  for (const s0 of r.sinonimos_que_absorbe.split(';').map((x) => x.trim()).filter(Boolean)) {
    const m = s0.match(/^(.*?)\s*\((.*)\)\s*$/)
    const s = m ? m[1].trim() : s0
    if (planosHistoricos.has(plano(s))) { informe.omitidos.push(`«${s0}» (de ${r.nombre_canonico}): es un cargo histórico propio, no un sinónimo`); continue }
    if (plano(s).split(' ').length < 2) { informe.omitidos.push(`«${s0}» (de ${r.nombre_canonico}): una sola palabra es demasiado genérica para empatar`); continue }
    if ((duenoDeNombre.get(plano(s))?.size ?? 0) > 1) { informe.omitidos.push(`«${s0}» (de ${r.nombre_canonico}): también es de ${[...duenoDeNombre.get(plano(s))].filter((x) => x !== (r.clave_actual || r.nombre_canonico)).join(', ')}`); continue }
    if (m && /\b(19|20)\d{2}\b/.test(m[2])) nombresAnt.push({ nombre: s, visto_hasta: m[2].match(/\b(19|20)\d{2}\b/)[0], fuente: 'catalogo-propuesto.csv' })
    else if (m) informe.omitidos.push(`«${s0}» (de ${r.nombre_canonico}): la nota entre paréntesis pide revisarlo`)
    else sinonimos.push(s)
  }
  const nivel = r.nivel ? Number(r.nivel) : null

  if (!r.clave_actual) {
    const args = { p_nombre: r.nombre_canonico, p_familia: FAMILIA_POR_NIVEL[nivel] ?? null, p_nivel: nivel ? String(nivel) : null, p_sinonimos: sinonimos, p_proposito: null }
    if (porPlano.has(plano(r.nombre_canonico)) || yaPropuesto('crear_cargo', args)) continue
    acciones.push({ funcion: 'crear_cargo', args, descripcion: `Cargo nuevo «${r.nombre_canonico}» (nivel ${nivel ?? '—'}) · ${r.accion}`, objeto: 'cargo' })
    informe.nuevos.push(`${r.nombre_canonico} (nivel ${nivel}) — ${r.observacion}`)
    continue
  }
  const c = porClave.get(r.clave_actual) ?? porId.get(r.cargo_id)
  if (!c) { informe.sin_cargo.push(`${r.clave_actual} (${r.nombre_canonico}): no está en ${destino}`); continue }
  const parche = {}
  const quePasa = []
  if (r.nombre_canonico && r.nombre_canonico !== c.nombre && !/[()]/.test(r.nombre_canonico)) { parche.nombre = r.nombre_canonico; quePasa.push(`nombre «${c.nombre}» → «${r.nombre_canonico}»`) }
  if (nivel && nivel !== c.nivel) { parche.nivel = nivel; quePasa.push(`nivel ${nivel}`) }
  const tiene = new Set([plano(c.nombre), plano(parche.nombre), ...(c.sinonimos ?? []).map(plano)])
  const nuevos = [...new Map(sinonimos.filter((s) => !tiene.has(plano(s))).map((s) => [plano(s), s])).values()]
  if (nuevos.length) { parche.sinonimos_agregar = nuevos; quePasa.push(`sinónimos + ${nuevos.join('; ')}`) }
  const yaAnt = new Set((c.nombres_anteriores ?? []).map((x) => plano(x.nombre)))
  const ant = [...nombresAnt, ...(anteriores.get(c.clave)?.values() ?? [])].filter((x) => !yaAnt.has(plano(x.nombre)) && plano(x.nombre) !== plano(c.nombre))
  if (ant.length) { parche.nombres_anteriores_agregar = [...new Map(ant.map((x) => [plano(x.nombre), x])).values()]; quePasa.push(`antes: ${parche.nombres_anteriores_agregar.map((x) => x.nombre).join('; ')}`) }
  if (!Object.keys(parche).length) continue
  if (yaPropuesto('ajustar_cargo', { p_id: c.id }, parche)) continue
  acciones.push({ funcion: 'ajustar_cargo', args: { p_id: c.id }, parche, descripcion: `Cargo «${c.nombre}»: ${quePasa.join(' · ')}`, objeto: 'cargo', ref: c.id })
  informe.ajustes.push(`${c.nombre}: ${quePasa.join(' · ')}`)
}

for (const [, g] of historicos) {
  const nombre = [...g.nombres.entries()].sort((a, b) => b[1] - a[1])[0][0]
  const p = plano(nombre)
  const [, nivel, familia] = NIVEL_DE_PALABRA.find(([re]) => re.test(p)) ?? [null, null, null]
  const visto = g.fechas.sort().at(-1) ?? null
  const otros = [...g.nombres.keys()].filter((n) => plano(n) !== p)
  const args = {
    p_nombre: nombre, p_familia: familia, p_nivel: nivel ? String(nivel) : null, p_sinonimos: otros, p_visto_hasta: visto, p_reemplazado_por: null,
    p_nota: `Cargo que ya no existe: ${g.versiones} descripción(es) de cargo (${[...g.carpetas].join(', ')}), la última de ${visto ?? 'fecha desconocida'}.${g.externo ? ' Personal de terceros.' : ''}`,
  }
  if (porPlano.has(p)) { if (porPlano.get(p).activo) informe.omitidos.push(`${nombre}: ya es un cargo activo del catálogo`); continue }
  if (yaPropuesto('crear_cargo_historico', args)) continue
  acciones.push({ funcion: 'crear_cargo_historico', args, descripcion: `Cargo histórico «${nombre}» (ya no existe; visto hasta ${visto ?? '—'})`, objeto: 'cargo' })
  informe.historicos.push(`${nombre} — nivel ${nivel ?? '—'}, ${g.versiones} versión(es), visto hasta ${visto ?? '—'}`)
}

// ── Las decisiones del dueño sobre los sinónimos dudosos ─────────────────────
const RUTA_DUDOSOS = path.join(CARPETA, 'sinonimos-dudosos.csv')
const decisiones = existsSync(RUTA_DUDOSOS) ? csv('sinonimos-dudosos.csv').filter((r) => r.decision) : []
const deDecision = new Map() // cargo_id → { frases, quitar, anteriores, reemplazado_por, fuentes }
const de = (c) => { if (!deDecision.has(c.id)) deDecision.set(c.id, { c, frases: [], quitar: [], anteriores: [], reemplazado_por: null, fuentes: [] }); return deDecision.get(c.id) }
for (const r of decisiones) {
  const nombres = r.confirmar.split(';').map((x) => x.trim()).filter(Boolean)
  for (const clave of r.cargo_clave.split(';').map((x) => x.trim()).filter(Boolean)) {
    const c = porClave.get(clave)
    if (!c) { informe.sin_cargo.push(`${clave} (decisión n.º ${r.n}): no está en ${destino}`); continue }
    const x = de(c)
    x.fuentes.push(`n.º ${r.n}`)
    if (r.decision === 'por_area') {
      for (const n of nombres) {
        const regla = NOMBRES_POR_AREA.find((g) => plano(g.nombre) === plano(n))
        const areas = regla ? regla.areas.map((a) => `${a.area} → ${a.cargo}`).join('; ') : 'por confirmar'
        x.frases.push(`«${n}» no es sinónimo global (decisión del dueño, ${r.fecha}): se resuelve por el área del documento o del proceso (${areas}; en otra área, por confirmar).`)
        if ((c.sinonimos ?? []).some((s) => plano(s) === plano(n))) x.quitar.push(n)
      }
      continue
    }
    if (r.decision !== 'confirmado') { informe.omitidos.push(`Decisión n.º ${r.n} «${r.decision}»: no se reconoce`); continue }
    const confirmados = []
    for (const n of nombres) {
      const regla = reglaDeArea(n)
      if (regla) {
        const a = regla.regla.areas.find((y) => y.clave === c.clave)
        x.frases.push(`«${n}» es este cargo (decisión del dueño, ${r.fecha}); por ser un nombre genérico, solo empata en ${a?.area ?? 'su área'} (regla por área).`)
        continue
      }
      const h = cargos.find((y) => !y.activo && y.id !== c.id && plano(y.nombre) === plano(n))
      if (h) {
        // Un cargo histórico con ese nombre: es el mismo puesto con otro nombre → lo sucede este, y su nombre es anterior.
        if (!(c.nombres_anteriores ?? []).some((y) => plano(y.nombre) === plano(n))) x.anteriores.push({ nombre: h.nombre, visto_hasta: h.visto_hasta, fuente: `Decisión del dueño (${r.fecha}): mismo puesto` })
        if (h.reemplazado_por !== c.id) {
          const xh = de(h)
          xh.reemplazado_por = c.id
          xh.fuentes.push(`n.º ${r.n}`)
          xh.frases.push(`Mismo puesto que «${c.nombre}», que lo sucede (decisión del dueño, ${r.fecha}).`)
        }
      }
      confirmados.push(n)
    }
    if (confirmados.length) x.frases.push(fraseConfirmados(r.fecha, confirmados))
  }
}
for (const x of deDecision.values()) {
  const { c } = x
  const nuevas = [...new Set(x.frases)].filter((f) => !(c.nota ?? '').includes(f))
  const parche = {}
  if (nuevas.length) parche.nota = [c.nota, ...nuevas].filter(Boolean).join(' ')
  if (x.quitar.length) parche.sinonimos_quitar = x.quitar
  if (x.anteriores.length) parche.nombres_anteriores_agregar = x.anteriores
  if (x.reemplazado_por && c.reemplazado_por !== x.reemplazado_por) parche.reemplazado_por = x.reemplazado_por
  if (!Object.keys(parche).length) continue
  const quePasa = [nuevas.length && `nota + ${nuevas.join(' ')}`, x.quitar.length && `sinónimos − ${x.quitar.join('; ')}`,
    x.anteriores.length && `antes: ${x.anteriores.map((y) => y.nombre).join('; ')}`, parche.reemplazado_por && `reemplazado por ${porId.get(parche.reemplazado_por)?.nombre}`].filter(Boolean)
  // Si el cargo ya tiene un ajuste en esta corrida, se suma a ese (un cambio por cargo).
  const ya = acciones.find((a) => a.funcion === 'ajustar_cargo' && a.ref === c.id)
  if (ya) { Object.assign(ya.parche, parche); ya.descripcion += ` · decisión del dueño (${x.fuentes.join(', ')})`; informe.decisiones.push(`${c.nombre}: ${quePasa.join(' · ')}`); continue }
  if (yaPropuesto('ajustar_cargo', { p_id: c.id }, parche)) continue
  acciones.push({ funcion: 'ajustar_cargo', args: { p_id: c.id }, parche, descripcion: `Cargo «${c.nombre}»: decisión del dueño sobre sinónimos dudosos (${x.fuentes.join(', ')})`, objeto: 'cargo', ref: c.id, decision: true })
  informe.decisiones.push(`${c.nombre}: ${quePasa.join(' · ')}`)
}

// ── Informe y propuesta ─────────────────────────────────────────────────────
const linea = (t, l) => [`## ${t} (${l.length})`, '', ...(l.length ? l.map((x) => `- ${x}`) : ['- (nada)']), ''].join('\n')
mkdirSync(path.join(CARPETA, 'informes'), { recursive: true })
const archivo = path.join(CARPETA, 'informes', `catalogo-${destino}.md`)
writeFileSync(archivo, [
  `# Catálogo de cargos propuesto · ${destino} · ${hoyCaracas()}`, '',
  `${acciones.length} cambio(s) por proponer${revisar ? ' (revisión: no se propuso nada)' : ''}. Lo ya propuesto en un lote abierto o ya aplicado no se repite.`, '',
  linea('Ajustes de cargos (nivel, sinónimos, nombre, nombres anteriores)', informe.ajustes),
  linea('Cargos nuevos', informe.nuevos),
  linea('Cargos históricos (activo = false)', informe.historicos),
  linea('Decisiones del dueño (sinonimos-dudosos.csv)', informe.decisiones),
  linea('Por decidir con Capital Humano (no se propone: no es del catálogo o está por confirmar)', informe.decidir),
  linea('Nombres que no entraron como sinónimos', informe.omitidos),
  linea(`Cargos del CSV que no están en ${destino}`, informe.sin_cargo),
].join('\n'))
console.log(`${destino}: ${informe.ajustes.length} ajustes, ${informe.nuevos.length} nuevos, ${informe.historicos.length} históricos, ${informe.decisiones.length} por decisión del dueño; ${informe.decidir.length} por decidir. Informe: ${archivo}`)
if (revisar || !acciones.length) process.exit(0)

const autor = await sesion(como)
let lote = null
for (const [i, a] of acciones.entries()) {
  const { data, error } = await autor.c.schema('org').rpc('proponer_cambio', {
    p_funcion: a.funcion, p_args: a.args, p_descripcion: a.descripcion, p_parche: a.parche ?? null, p_objeto: a.objeto, p_objeto_ref: a.ref ?? null,
  })
  if (error) throw new Error(`«${a.descripcion}»: ${error.message}`)
  lote = data.escenario
  if ((i + 1) % 20 === 0) console.log(`  ${i + 1}/${acciones.length}`)
}
console.log(`Propuestos ${acciones.length} cambios en el borrador de ${como} (lote ${lote}).`)

if (tiene('--enviar') || opc('--aprobar-como')) {
  const sol = o(await autor.c.schema('org').rpc('enviar_cambios', { p_esc: lote, p_vigente_desde: hoyCaracas(), p_nota: acciones.every((a) => a.decision) ? `Decisión del dueño sobre los sinónimos dudosos del catálogo (${[...new Set(decisiones.map((r) => r.fecha))].join(', ')})` : 'Catálogo de cargos del levantamiento de estructura (29-nov-2026)' }))
  console.log(`Enviado a aprobación (solicitud ${sol}).`)
  if (opc('--aprobar-como')) {
    const aprobador = await sesion(opc('--aprobar-como'))
    const paso = o(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
    o(await aprobador.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' }))
    const { data: e } = await admin.schema('org').from('escenario').select('estado').eq('id', lote).single()
    console.log(`Aprobado por ${opc('--aprobar-como')}: el lote quedó «${e.estado}».`)
  }
}
