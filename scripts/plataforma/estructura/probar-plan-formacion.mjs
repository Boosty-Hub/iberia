/**
 * El plan de formación por cargo (migración 20261130120000_plan_formacion_cargo), con sesiones reales contra PRUEBAS:
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/probar-plan-formacion.mjs
 *
 * Cuentas: autor = administración de pruebas; aprobador = administración Iberia de pruebas; lector = lector de pruebas
 * (ve la estructura, no edita); ajeno = la cuenta del canal (sin estructura ni padrón ni curso).
 * Comprueba: quién lee la matriz y el catálogo; que nadie escribe por la API; que el plan de un cargo se propone, que el
 * autor no se lo aprueba y que al aprobarse cierra lo que regía (queda en la historia), abre lo nuevo y atiende lo
 * sugerido; una formación nueva por propuesta; los errores en el acto (exigencia inválida, cargo inactivo, sin permiso).
 * Al final deja el cargo de prueba como estaba (las filas de la prueba se borran con la clave de servicio).
 */
import { hoyCaracas, o, proyecto } from './comun.mjs'

const { admin, sesion } = proyecto(false)
const org = admin.schema('org')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? '✓' : '✖'} ${t}`); if (!c) fallos++ }
const hoy = hoyCaracas()
const sello = Date.now().toString(36).slice(-5)

const autor = await sesion('admin.pruebas@plataforma.local')
const aprobador = await sesion('admin.iberia.pruebas@plataforma.local')
const lector = await sesion('lector.pruebas@plataforma.local')
const ajeno = await sesion('canal.pruebas@plataforma.local')

await org.from('escenario').update({ estado: 'descartado' }).eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id)
const prop = (quien, funcion, args, descripcion) =>
  quien.c.schema('org').rpc('proponer_cambio', { p_funcion: funcion, p_args: args, p_descripcion: descripcion, p_objeto: 'prueba' })
const miLote = async () => (await org.from('escenario').select('id').eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id).maybeSingle()).data?.id
async function enviarYAprobar(probarAutor = false) {
  const lote = await miLote()
  const { data: sol, error } = await autor.c.schema('org').rpc('enviar_cambios', { p_esc: lote, p_vigente_desde: hoy, p_nota: 'prueba del plan de formación' })
  if (error) throw new Error(`enviar: ${error.message}`)
  const paso = o(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
  if (probarAutor) {
    const propio = await autor.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
    ok(!!propio.error, 'el autor no aprueba su propio lote')
  }
  const dec = await aprobador.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
  if (dec.error) throw new Error(`aprobar: ${dec.error.message}`)
  return (await org.from('escenario').select('estado').eq('id', lote).single()).data.estado
}

const F = Object.fromEntries(o(await org.from('formacion').select('id, clave, nombre')).map((f) => [f.clave, f]))
// Un cargo activo con plazas y una sugerencia abierta (de la carga), o el primero con plazas.
const matriz = o(await admin.schema('org').rpc('plan_formacion', { p_al: hoy }))
const cargo = matriz.find((m) => m.plazas > 0 && Object.keys(m.sugerencias ?? {}).length) ?? matriz.find((m) => m.plazas > 0)
const inactivo = o(await org.from('cargo').select('id, nombre').eq('activo', false).limit(1))[0]
const antes = o(await org.from('cargo_formacion').select('*').eq('cargo_id', cargo.cargo_id))
console.log(`Cargo de la prueba: «${cargo.cargo}» (${antes.length} filas del plan).\n`)
const limpiar = { formaciones: [] }

try {
  // ── Lectura ──────────────────────────────────────────────────────────────────
  const lm = await lector.c.schema('org').rpc('plan_formacion', { p_al: hoy })
  ok(!lm.error && lm.data?.length === matriz.length, `el lector (estructura · ver) lee la matriz (${lm.data?.length ?? lm.error?.message} filas)`)
  const lf = await lector.c.schema('org').from('formacion').select('id')
  ok((lf.data ?? []).length >= 5, 'el lector lee el catálogo de formaciones')
  const af = await ajeno.c.schema('org').from('cargo_formacion').select('id').limit(5)
  ok(!af.error && (af.data ?? []).length === 0, 'sin estructura, curso ni Capital Humano no se lee el plan')

  // ── Nadie escribe por la API ─────────────────────────────────────────────────
  const ins = await autor.c.schema('org').from('cargo_formacion').insert({ cargo_id: cargo.cargo_id, formacion_id: F['induccion-sgc'].id, exigencia: 'obligatoria', estado: 'vigente', vigencia: `[${hoy},)` })
  ok(!!ins.error, `ni el administrador inserta en cargo_formacion por la API (${ins.error?.code ?? 'insertó'})`)
  const dir = await autor.c.schema('org').rpc('fijar_plan_formacion', { p_cargo: cargo.cargo_id, p_plan: {}, p_fecha: hoy })
  ok(!!dir.error, 'la función directa no se llama con la sesión (solo por el lote)')

  // ── Errores en el acto ───────────────────────────────────────────────────────
  const e1 = await prop(autor, 'fijar_plan_formacion', { p_cargo: cargo.cargo_id, p_plan: { [F['induccion-sgc'].id]: 'a veces' } }, 'prueba: exigencia inválida')
  ok(!!e1.error && /no válida/.test(e1.error.message), `una exigencia inválida falla al proponer (${e1.error?.message?.slice(0, 50)})`)
  if (inactivo) {
    const e2 = await prop(autor, 'fijar_plan_formacion', { p_cargo: inactivo.id, p_plan: { [F['induccion-sgc'].id]: 'obligatoria' } }, 'prueba: cargo inactivo')
    ok(!!e2.error && /activo/.test(e2.error.message), 'un cargo histórico no recibe plan')
  }
  const e3 = await prop(lector, 'fijar_plan_formacion', { p_cargo: cargo.cargo_id, p_plan: { [F['induccion-sgc'].id]: 'obligatoria' } }, 'prueba: lector')
  ok(!!e3.error, `el lector no propone cambios al plan (${e3.error?.message?.slice(0, 50)})`)

  // ── El plan de un cargo, por lote ────────────────────────────────────────────
  // SSL pasa de obligatoria a recomendada; SGC entra obligatoria; cada sugerencia abierta se decide «no aplica».
  const sugeridas = Object.keys(cargo.sugerencias ?? {})
  const plan = { [F['induccion-ssl'].id]: 'recomendada', [F['induccion-sgc'].id]: 'obligatoria' }
  for (const s of sugeridas) if (!(s in plan)) plan[s] = null
  const p1 = await prop(autor, 'fijar_plan_formacion', { p_cargo: cargo.cargo_id, p_plan: plan, p_nota: 'prueba' }, `prueba: plan de ${cargo.cargo}`)
  ok(!p1.error, `se propone el plan del cargo (${p1.error?.message ?? 'ok'})`)
  const nf = `Formación de prueba ${sello}`
  const p2 = await prop(autor, 'crear_formacion', { p_nombre: nf, p_tipo: 'adiestramiento', p_descripcion: 'prueba' }, 'prueba: formación nueva')
  ok(!p2.error, `se propone una formación nueva (${p2.error?.message ?? 'ok'})`)
  const sinAprobar = o(await org.from('cargo_formacion').select('id').eq('cargo_id', cargo.cargo_id).eq('formacion_id', F['induccion-sgc'].id).eq('estado', 'vigente'))
  ok(sinAprobar.length === 0, 'propuesto no es vigente: nada cambia hasta que se aprueba')
  const est = await enviarYAprobar(true)
  ok(est === 'publicado', `el lote se aprueba y se publica (${est})`)

  const despues = o(await org.from('cargo_formacion').select('formacion_id, exigencia, estado, vigencia, decidido_por, aprobado_por').eq('cargo_id', cargo.cargo_id))
  const ssl = despues.filter((r) => r.formacion_id === F['induccion-ssl'].id && r.estado === 'vigente')
  ok(ssl.some((r) => r.exigencia === 'recomendada' && r.vigencia.endsWith(',)')) && ssl.some((r) => r.exigencia === 'obligatoria' && !r.vigencia.endsWith(',)')),
    'SSL: la obligatoria se cierra (queda en la historia) y rige la recomendada')
  const sgc = despues.find((r) => r.formacion_id === F['induccion-sgc'].id && r.estado === 'vigente' && r.vigencia.endsWith(',)'))
  ok(sgc?.exigencia === 'obligatoria' && sgc.decidido_por === autor.id && sgc.aprobado_por === aprobador.id, 'SGC rige obligatoria, a nombre del autor y con quien la aprobó')
  ok(!despues.some((r) => r.estado === 'sugerido' && sugeridas.includes(r.formacion_id)), `las ${sugeridas.length} sugerencias del cargo quedan atendidas`)
  const nueva = o(await org.from('formacion').select('id, clave').eq('nombre', nf))
  ok(nueva.length === 1, `la formación nueva entra al catálogo (${nueva[0]?.clave})`)
  limpiar.formaciones.push(...nueva.map((x) => x.id))
  const m2 = o(await lector.c.schema('org').rpc('plan_formacion', { p_al: hoy })).find((m) => m.cargo_id === cargo.cargo_id)
  ok(m2?.plan?.[F['induccion-sgc'].id]?.exigencia === 'obligatoria' && !Object.keys(m2.sugerencias ?? {}).length, 'la matriz lo muestra a la fecha de hoy')
} finally {
  // Deja el cargo como estaba: borra lo que no estaba antes y repone las filas de antes.
  const ids = new Set(antes.map((r) => r.id))
  const ahora = o(await org.from('cargo_formacion').select('id').eq('cargo_id', cargo.cargo_id))
  const nuevas = ahora.filter((r) => !ids.has(r.id)).map((r) => r.id)
  if (nuevas.length) o(await org.from('cargo_formacion').delete().in('id', nuevas))
  for (const r of antes) o(await org.from('cargo_formacion').update({ estado: r.estado, vigencia: r.vigencia, decidido_por: r.decidido_por, aprobado_por: r.aprobado_por, decidido_en: r.decidido_en }).eq('id', r.id))
  if (limpiar.formaciones.length) o(await org.from('formacion').delete().in('id', limpiar.formaciones))
  const quedo = o(await org.from('cargo_formacion').select('id, estado, vigencia').eq('cargo_id', cargo.cargo_id))
  ok(quedo.length === antes.length && quedo.every((q) => { const a = antes.find((x) => x.id === q.id); return a && a.estado === q.estado && a.vigencia === q.vigencia }), 'el cargo de la prueba quedó como estaba')
}
console.log(fallos ? `\n✖ ${fallos} con fallas` : '\n✓ todo bien')
process.exit(fallos ? 1 : 0)
