/**
 * La validación grabada, de punta a punta (fases 2 y 3), contra PRUEBAS con el dev en el 3005:
 *
 *   Chrome con un micrófono simulado (un diálogo de verdad, en español, a dos voces) graba la sesión en la pestaña Flujo
 *   del recorrido r1.2 de «Arquitectura de Marca…», marcando pasos del diagrama → «Terminar y guardar» → la plataforma
 *   transcribe (Azure por lotes, es-VE, por hablante) y la IA (NUC-PRO-IA-05) arma la minuta y la propuesta → la pestaña
 *   Validaciones la muestra en «Hoy | To-be» → «Crear las versiones nuevas con lo marcado» deja el borrador del flujo
 *   y el de la caracterización → se comprueba en la base qué cambió → se deja todo como estaba.
 *
 *   node --env-file=.env.local scripts/plataforma/probar-validacion-procesada.mjs --audio capturas/validacion-procesada/dialogo.wav
 *   (el wav lo genera scripts/plataforma/generar-dialogo-validacion.mjs)
 *
 * Gasta: ~3 min de Azure por lotes y una llamada a Opus 5.5 (centavos). Deja capturas en `--dir`.
 */
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'
import { mkdir, writeFile, appendFile } from 'node:fs/promises'
import path from 'node:path'

const argv = process.argv.slice(2)
const arg = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d)
const BASE = arg('base', 'http://localhost:3005')
const AUDIO = arg('audio')
const DIR = arg('dir', 'capturas/validacion-procesada')
const SEGUNDOS = Number(arg('segundos', '255'))
const REF = arg('ref', '1f81166e-fd8b-5a66-ab7b-a227edc739be')
const RECORRIDO = arg('recorrido', 'r1.2')
const CORREO = 'admin.pruebas@plataforma.local'
if (!AUDIO) throw new Error('Falta --audio <wav>')

const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
const PUB = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
const SECRETO = process.env.SUPABASE_PRUEBAS_SECRET_KEY
if (!URL_SUPA || !SECRETO || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Faltan las SUPABASE_PRUEBAS_* (o apuntan a producción)')
const admin = createClient(URL_SUPA, SECRETO, { auth: { persistSession: false } })
const sgc = admin.schema('sgc')

await mkdir(DIR, { recursive: true })
const REG = path.join(DIR, 'registro.txt')
await writeFile(REG, '')
const t0 = Date.now()
const log = async (x) => { const l = `[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s] ${x}`; console.log(l); await appendFile(REG, l + '\n') }
let fallos = 0
const ok = async (c, t, extra) => { await log(`${c ? '✓' : '✖'} ${t}${!c && extra ? ` — ${extra}` : ''}`); if (!c) fallos++ }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

async function sesionDe(email) {
  const anon = createClient(URL_SUPA, PUB, { auth: { persistSession: false } })
  const { data: enlace, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw new Error(`${email}: ${error.message}`)
  const { data } = await anon.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: 'magiclink' })
  return data.session
}
function cookies(sesion) {
  const ref = new URL(URL_SUPA).hostname.split('.')[0]
  const nombre = `sb-${ref}-auth-token`
  const valor = 'base64-' + Buffer.from(JSON.stringify(sesion)).toString('base64url')
  const L = 3180
  const partes = valor.length <= L ? [{ name: nombre, value: valor }] : Array.from({ length: Math.ceil(valor.length / L) }, (_, i) => ({ name: `${nombre}.${i}`, value: valor.slice(i * L, (i + 1) * L) }))
  return partes.map((p) => ({ ...p, domain: new URL(BASE).hostname, path: '/' }))
}

// ── Antes: la IA encendida, el recorrido sin borrador ajeno y una foto de la caracterización para dejarla igual ──
const { data: cap } = await admin.schema('ia').from('capacidad').select('nivel_actual, encendida').eq('codigo', 'NUC-PRO-IA-05').single()
await ok(cap?.encendida && cap.nivel_actual !== 'N0', `NUC-PRO-IA-05 encendida en pruebas (${cap?.nivel_actual})`)
const { data: flujo } = await sgc.from('flujo').select('id, clave, nombre').eq('proceso_ref', REF).eq('clave', RECORRIDO).single()
const { data: abiertas } = await sgc.from('flujo_version').select('id, estado, creado_por').eq('flujo_id', flujo.id).in('estado', ['borrador', 'en_revision'])
if (abiertas?.length) throw new Error(`El recorrido ${RECORRIDO} ya tiene una versión abierta (${abiertas.map((x) => x.estado).join(', ')}): ciérrala antes de probar`)
const { data: fichas } = await sgc.from('proceso').select('id, version, estado, ficha').eq('ref', REF).is('escenario_id', null).order('version', { ascending: false })
const borradorAntes = fichas.find((x) => x.estado === 'borrador') ?? null
// El procedimiento del que salió el recorrido (II-11-20-001) no puede tener una versión abierta: ahí cae el cambio del documento.
const { data: procs } = await sgc.from('documento').select('id').eq('codigo', 'II-11-20-001')
const { data: docsAbiertos } = await sgc.from('documento_version').select('id').in('documento_id', (procs ?? []).map((d) => d.id)).in('estado', ['borrador', 'en_revision'])
if (docsAbiertos?.length) throw new Error('II-11-20-001 ya tiene una versión abierta: ciérrala antes de probar')
await log(`Proceso ${REF} · recorrido ${RECORRIDO} «${flujo.nombre}» · caracterización: ${borradorAntes ? `borrador v${borradorAntes.version} existente` : 'sin borrador'}`)

// ── La sesión, grabada en el navegador ──
const nav = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.resolve(AUDIO)}`, '--autoplay-policy=no-user-gesture-required'],
})
const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] })
const sesionUsuario = await sesionDe(CORREO)
await ctx.addCookies(cookies(sesionUsuario))
const p = await ctx.newPage()
const errores = []
p.on('pageerror', (e) => { errores.push(e.message); void log(`error de página: ${e.message}`) })

await p.goto(`${BASE}/sistema/nucleo/procesos/${REF}?p=flujo&r=${RECORRIDO}`, { waitUntil: 'networkidle', timeout: 180000 })
await p.locator('[data-validar]').click()
const filas = p.locator('[data-participante]')
await filas.nth(0).locator('input').nth(0).fill('Paola (dueña, voz simulada)')
await filas.nth(0).locator('input').nth(1).fill('Directora de Comercialización')
await filas.nth(0).locator('input[type=checkbox]').check()
await filas.nth(1).locator('input').nth(0).fill('Sebastián (validador, voz simulada)')
await filas.nth(1).locator('input[type=checkbox]').check()
await p.locator('[data-empezar-grabacion]').click()
await p.locator('[data-barra-grabacion][data-fase="grabando"]').waitFor({ timeout: 60000 })
const sesionId = await p.locator('[data-validar-sesion]').getAttribute('data-validar-sesion')
await sgc.from('validacion_sesion').update({ nota: 'prueba automática de la validación procesada (voces simuladas)' }).eq('id', sesionId)
await log(`Grabando · sesión ${sesionId}`)

// Las marcas, como las pondría el validador mientras el diálogo avanza (aprox. al minuto de cada paso).
const marcar = async (paso, estado, nota) => {
  if (paso) await p.locator(`[data-diagrama-flujo] [data-id="${paso}"]`).click()
  else await p.locator('[data-diagrama-flujo]').click({ position: { x: 5, y: 5 } }).catch(() => {})
  const barra = p.locator('[data-barra-grabacion]')
  if (nota) await barra.locator('input').last().fill(nota)
  await barra.locator(`[data-marcar="${estado}"]`).click()
  await log(`Marca ${estado} en ${paso ?? 'el flujo en general'}${nota ? ` · ${nota}` : ''}`)
}
const guion = [
  [22, 'n2', 'cambia', 'Falta el Jefe de Trade Marketing en la reunión'],
  [50, 'n3', 'cambia', 'La minuta la elabora el Gerente Nacional de Ventas'],
  [75, 'n3', 'cambia', 'Falta el paso de aprobación de la minuta'],
  [100, 'n4', 'confirma', null],
  [125, 'n3', 'cambia', 'Si el Director no aprueba la minuta, vuelve a Ventas'],
  [150, 'n2', 'cambia', 'En la reunión se consulta la solicitud de diseño'],
]
for (const [s, paso, estado, nota] of guion) {
  await esperar(Math.max(0, t0 + s * 1000 + 20_000 - Date.now()))
  await marcar(paso, estado, nota).catch((e) => log(`no se pudo marcar: ${e.message}`))
}
await p.screenshot({ path: path.join(DIR, '1-grabando.png') })
await esperar(Math.max(0, t0 + SEGUNDOS * 1000 + 20_000 - Date.now()))
await p.locator('[data-terminar]').click()
await p.locator('[data-validacion-terminada]').waitFor({ timeout: 10 * 60000 })
await p.screenshot({ path: path.join(DIR, '2-terminada.png') })
const estadoSesion = await p.locator('[data-validacion-terminada]').getAttribute('data-validacion-terminada')
await ok(estadoSesion === 'completa', `sesión guardada «${estadoSesion}»`)
const { data: marcas } = await sgc.from('validacion_marca').select('t_ms, estado, flujo_clave, paso_id, nota').eq('sesion_id', sesionId).order('t_ms')
await ok(marcas.length === 6 && marcas.every((m) => m.flujo_clave === RECORRIDO && m.paso_id), `las 6 marcas llevan recorrido y paso (${JSON.stringify(marcas.map((m) => [m.flujo_clave, m.paso_id]))})`)

// ── El procesamiento: en cola → transcribiendo → analizando → listo ──
let r = null, ultimo = ''
const limite = Date.now() + 25 * 60000
while (Date.now() < limite) {
  const { data } = await sgc.from('validacion_resultado').select('estado, paso, error, transcripcion, minuta, propuesta, costo_usd, modelo').eq('sesion_id', sesionId).maybeSingle()
  r = data
  const ahora = `${data?.estado ?? 'sin pedir'} · ${data?.paso ?? ''}`
  if (ahora !== ultimo) { await log(`Procesamiento: ${ahora}`); ultimo = ahora }
  if (data && ['listo', 'sin_ia', 'fallido'].includes(data.estado)) break
  await esperar(10_000)
}
await ok(r?.estado === 'listo', `la propuesta quedó lista (${r?.estado}${r?.error ? ` · ${r.error}` : ''})`)
const frases = r?.transcripcion ?? []
await writeFile(path.join(DIR, 'resultado.json'), JSON.stringify(r, null, 2))
await ok(frases.length >= 8, `la transcripción trae frases (${frases.length})`)
const texto = frases.map((f) => f.texto).join(' ').toLowerCase()
await ok(/trade marketing/.test(texto) && /minuta/.test(texto), 'la transcripción dice lo que se habló («Trade Marketing», «minuta»)')
await ok(new Set(frases.map((f) => f.hablante)).size >= 2, `separa a quien habla (${[...new Set(frases.map((f) => f.hablante))].join(', ')})`)
const pf = r?.propuesta?.flujos?.find((f) => f.clave === RECORRIDO)
const cambios = pf?.cambios ?? []
await log(`Cambios al flujo: ${JSON.stringify(cambios.map((c) => [c.tipo, c.paso_id, c.texto ?? c.ejecutor]))}`)
await log(`Caracterización: ${JSON.stringify((r?.propuesta?.caracterizacion ?? []).map((c) => [c.campo, c.propuesto.slice(0, 120)]))}`)
await ok(cambios.some((c) => c.tipo === 'editar_texto' && c.paso_id === 'n2' && /trade marketing/i.test(c.texto ?? '')), 'propone el texto nuevo del paso n2 con el Jefe de Trade Marketing')
await ok(cambios.some((c) => c.tipo === 'cambiar_ejecutor' && c.paso_id === 'n3' && /nacional de ventas/i.test(c.ejecutor ?? '')), 'propone que la minuta (n3) la haga el Gerente Nacional de Ventas')
await ok(cambios.some((c) => c.tipo === 'agregar_despues' && c.paso_id === 'n3' && /aprueba|aprobaci/i.test(c.texto ?? '')), 'propone el paso nuevo de aprobación de la minuta después de n3')
await ok(!cambios.some((c) => c.paso_id === 'n4'), 'no toca el paso que se confirmó tal cual (n4)')
await ok(cambios.every((c) => c.cita && c.minuto), 'cada cambio trae su cita y su minuto')
const caract = r?.propuesta?.caracterizacion ?? []
await ok(caract.some((c) => c.campo === 'objetivo' && /voz del cliente/i.test(c.propuesto)), 'propone el objetivo nuevo de la caracterización')
await ok(caract.some((c) => c.campo === 'indicadores' && /solicitudes/i.test(c.propuesto) && /70|setenta/i.test(c.propuesto)), 'propone el indicador nuevo con su meta')
await ok((r?.minuta?.pendientes ?? []).some((x) => /planta/i.test(x.texto)), 'la minuta deja lo pendiente con Planta')
// Lo nuevo del 4-dic-2026: decisiones, documentos de los pasos, entradas y los documentos del SGC.
const decision = cambios.find((c) => c.tipo === 'agregar_decision')
await ok(!!decision && (decision.salidas ?? []).length >= 2 && decision.salidas.some((x) => x.a === 'n4') && decision.salidas.some((x) => x.a === 'n3'), `propone la decisión tras la aprobación (sí → n4, no → n3): ${JSON.stringify(decision?.salidas)}`)
const docPaso = cambios.find((c) => c.tipo === 'agregar_documento')
await ok(docPaso?.paso_id === 'n2' && docPaso?.documento_resuelto?.codigo === 'II-34-40-022' && docPaso?.rol === 'consulta', `propone que n2 consulte la solicitud de diseño, resuelta en el SGC (${docPaso?.paso_id} · ${docPaso?.documento_resuelto?.codigo} · ${docPaso?.rol})`)
await ok(caract.some((c) => c.campo === 'entradas' && /sell.?out/i.test(c.propuesto)), 'propone la entrada nueva (el reporte de sell out)')
const pdocs = r?.propuesta?.documentos ?? []
await log(`Documentos: ${JSON.stringify(pdocs.map((d) => [d.codigo, d.cambios.map((c) => [c.tipo, c.seccion, c.bloque, JSON.stringify(c.nuevo ?? null).slice(0, 140)])]))}`)
const proc = pdocs.find((d) => d.codigo === 'II-11-20-001')
await ok(!!proc && proc.cambios.some((c) => /nacional de ventas/i.test(JSON.stringify(c.nuevo ?? ''))), 'propone cambiar el procedimiento II-11-20-001: la minuta la elabora el Gerente Nacional de Ventas')
await ok(pdocs.every((d) => d.cambios.every((c) => c.cita && c.minuto)), 'cada cambio de documento trae su cita y su minuto')
await log(`Costo de la IA: US$ ${r?.costo_usd} (${r?.modelo})`)

// ── La revisión en la pestaña Validaciones: Hoy | To-be, y crear las versiones ──
await p.goto(`${BASE}/sistema/nucleo/procesos/${REF}?p=validaciones`, { waitUntil: 'networkidle', timeout: 180000 })
const tarjeta = p.locator(`[data-validacion="${sesionId}"]`)
await tarjeta.locator('[data-sesion-procesada="listo"]').waitFor({ timeout: 60000 })
await ok(await tarjeta.locator('[data-minuta]').isVisible(), 'la minuta se ve')
const bloque = tarjeta.locator(`[data-propuesta-flujo="${RECORRIDO}"]`)
await ok(await bloque.isVisible(), 'el recorrido sale con su propuesta')
await ok((await bloque.locator('svg').count()) === 2, 'dos diagramas: hoy y to-be')
await ok((await bloque.locator('[data-tobe] [data-id]').count()) > (await bloque.locator('[data-id]').count()) / 2, 'el to-be tiene el paso nuevo (más nodos que el de hoy)')
await ok(await tarjeta.locator('[data-propuesta-documentos]').isVisible(), 'los cambios a los documentos del SGC se ven, hoy contra to-be')
await bloque.scrollIntoViewIfNeeded()
await p.screenshot({ path: path.join(DIR, '3-hoy-tobe.png'), fullPage: true })
// Saltar al minuto de una cita baja el audio y lo pone a sonar.
await bloque.locator('[data-saltar]').first().click()
await tarjeta.locator('audio').first().waitFor({ state: 'attached', timeout: 120000 })
await esperar(2500)
const sonando = await tarjeta.locator('audio').first().evaluate((a) => ({ t: a.currentTime, pausa: a.paused }))
await ok(sonando.t > 0, `tocar el minuto de una cita salta al audio (${sonando.t.toFixed(1)} s)`)
await tarjeta.locator('audio').first().evaluate((a) => a.pause())
await tarjeta.locator('[data-crear-versiones]').click()
await tarjeta.locator('[data-aplicada]').waitFor({ timeout: 120000 })
await p.screenshot({ path: path.join(DIR, '4-aplicada.png'), fullPage: true })

// ── En la base: el borrador del flujo y el de la caracterización ──
const { data: nuevaV } = await sgc.from('flujo_version').select('id, estado, contenido, creado_por, motivo').eq('flujo_id', flujo.id).eq('estado', 'borrador').maybeSingle()
await ok(!!nuevaV, 'el recorrido tiene una versión nueva en borrador')
if (nuevaV) {
  const c = nuevaV.contenido
  const n2 = c.nodos.find((n) => n.id === 'n2'), n3 = c.nodos.find((n) => n.id === 'n3')
  const carril = (n) => { const k = c.carriles.find((x) => x.clave === n?.carril); return k?.nombre ?? k?.escrito ?? '' }
  await ok(/trade marketing/i.test(n2?.texto ?? ''), 'n2 dice el texto nuevo')
  await ok(/nacional de ventas/i.test(carril(n3)), `n3 lo hace el Gerente Nacional de Ventas (${carril(n3)})`)
  const siguiente = c.aristas.find((a) => a.de === 'n3')?.a
  const nuevo = c.nodos.find((n) => n.id === siguiente)
  await ok(!!nuevo && /aprueba|aprobaci/i.test(nuevo.texto), `después de n3 va el paso nuevo («${nuevo?.texto}»)`)
}
if (nuevaV) {
  const c = nuevaV.contenido
  const dec = c.nodos.find((n) => n.tipo === 'decision')
  const salidas = c.aristas.filter((a) => a.de === dec?.id)
  await ok(!!dec && salidas.length >= 2 && salidas.every((a) => a.etiqueta), `el borrador tiene la decisión con sus dos salidas etiquetadas (${JSON.stringify(salidas.map((a) => [a.a, a.etiqueta]))})`)
  const docsN2 = c.nodos.find((n) => n.id === 'n2')?.documentos ?? []
  await ok(docsN2.some((d) => d.codigo === 'II-34-40-022' && d.rol === 'consulta' && d.documento_id), 'n2 consulta la II-34-40-022, enlazada al SGC')
}
const { data: fichas2 } = await sgc.from('proceso').select('id, version, estado, ficha').eq('ref', REF).is('escenario_id', null).eq('estado', 'borrador').maybeSingle()
await ok(/voz del cliente/i.test(String(fichas2?.ficha?.objetivo ?? '')), 'el borrador de la caracterización tiene el objetivo nuevo')
await ok((fichas2?.ficha?.indicadores ?? []).some((i) => /solicitudes/i.test(i.nombre ?? '')), 'y el indicador nuevo')
await ok((fichas2?.ficha?.entradas ?? []).some((x) => /sell.?out/i.test(String(x))), 'y la entrada nueva')
const { data: r2 } = await sgc.from('validacion_resultado').select('aplicada_en, aplicada').eq('sesion_id', sesionId).single()
await ok(!!r2.aplicada_en, 'la sesión anota que se pasó a borradores')
const docsCreados = r2.aplicada?.documentos ?? []
const { data: dvs } = docsCreados.length ? await sgc.from('documento_version').select('id, estado, contenido, creado_por').in('id', docsCreados.map((d) => d.version)) : { data: [] }
await ok(docsCreados.some((d) => d.codigo === 'II-11-20-001') && (dvs ?? []).some((v) => v.estado === 'borrador' && /nacional de ventas/i.test(JSON.stringify(v.contenido))), `el procedimiento queda en borrador con el cambio (${docsCreados.map((d) => d.codigo).join(', ')})`)
await ok(!!r2.aplicada?.caracterizacion?.id, 'la sesión guarda qué versión de la caracterización quedó en borrador')
await ok(!errores.length, `sin errores de página (${errores.length})`)

// ── Descartar lo creado: la sesión deja de decir «Ya se pasó a borradores» y se puede volver a pasar ──
const usuario = createClient(URL_SUPA, PUB, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${sesionUsuario.access_token}` } } })
async function descartarTodo() {
  const { data: a } = await sgc.from('validacion_resultado').select('aplicada').eq('sesion_id', sesionId).single()
  for (const f of a.aplicada?.flujos ?? []) {
    const { error } = await usuario.schema('sgc').rpc('descartar_borrador_flujo', { p_version: f.version })
    await log(error ? `no se pudo descartar el borrador del flujo: ${error.message}` : 'borrador del flujo descartado')
  }
  for (const d of a.aplicada?.documentos ?? []) {
    const { error } = await usuario.schema('sgc').rpc('descartar_borrador_documento', { p_version: d.version })
    await log(error ? `no se pudo descartar el borrador de ${d.codigo}: ${error.message}` : `borrador de ${d.codigo} descartado`)
  }
  const { data: b } = await sgc.from('proceso').select('id').eq('ref', REF).is('escenario_id', null).eq('estado', 'borrador').maybeSingle()
  if (b) {
    if (borradorAntes) await sgc.from('proceso').update({ ficha: borradorAntes.ficha }).eq('id', borradorAntes.id)
    else await sgc.from('proceso').delete().eq('id', b.id).eq('estado', 'borrador')
    await log(borradorAntes ? 'caracterización: el borrador que ya estaba volvió a su ficha' : 'caracterización: borrador de la prueba borrado')
  }
}
await descartarTodo()
// Si la caracterización ya tenía un borrador ajeno a la prueba, ese borrador sigue vivo (con razón la sesión diría que algo
// quedó): se reinicia la anotación y la vuelta se hace solo con el flujo y los documentos.
if (borradorAntes) {
  await sgc.from('validacion_resultado').update({ aplicada_en: null, aplicada: null }).eq('sesion_id', sesionId)
  await log('(la caracterización ya tenía un borrador: se vuelve a pasar solo el flujo y los documentos)')
}
for (const vuelta of [1, 2]) {
  await p.goto(`${BASE}/sistema/nucleo/procesos/${REF}?p=validaciones`, { waitUntil: 'networkidle', timeout: 180000 })
  await tarjeta.locator('[data-sesion-procesada="listo"]').waitFor({ timeout: 60000 })
  await ok((await tarjeta.locator('[data-aplicada]').count()) === 0, `descartado todo, la sesión ya no dice «Ya se pasó a borradores» (vuelta ${vuelta})`)
  await ok(await tarjeta.locator('[data-crear-versiones]').isVisible(), 'y se puede volver a pasar')
  if (vuelta === 2) break
  if (borradorAntes) for (const c of await tarjeta.locator('[data-propuesta-caracterizacion] input[type=checkbox]').all()) await c.uncheck()
  await tarjeta.locator('[data-crear-versiones]').click()
  await tarjeta.locator('[data-aplicada]').waitFor({ timeout: 120000 })
  await ok(true, 'volver a pasarla crea los borradores otra vez')
  await descartarTodo()
}
if (borradorAntes) await sgc.from('validacion_resultado').update({ aplicada_en: null, aplicada: null }).eq('sesion_id', sesionId)

await nav.close()
await log(fallos ? `✖ ${fallos} comprobación(es) fallaron` : '✓ todo bien')
process.exit(fallos ? 1 : 0)
