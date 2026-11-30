/**
 * Organización y personas (fases 1 y 2) en pantalla, contra el PROYECTO DE PRUEBAS (dev :3005), en escritorio y a
 * 390 px: el riel con el dominio nuevo, Personas con filas marcadas (y el formulario de «Mover a una plaza…»), la ficha
 * de una persona (Accesos y Procesos), Administración › Portal planta y una ruta vieja que redirige. Deja las capturas
 * en `capturas/sistema/personas-*.png` y falla si hay errores de consola, respuestas 500 o desborde horizontal.
 *
 *   node --env-file=.env.local scripts/plataforma/mirar-personas.mjs [--base http://localhost:3005]
 *
 * No escribe nada: marca filas y abre el formulario, pero no propone.
 */
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { mkdir } from 'node:fs/promises'

const argv = process.argv.slice(2)
const BASE = argv.includes('--base') ? argv[argv.indexOf('--base') + 1] : 'http://localhost:3005'
const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
if (!URL_SUPA || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Esto corre solo contra pruebas')
const admin = createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const anon = createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY, { auth: { persistSession: false } })
let fallos = 0
const ok = (c, t) => {
  console.log(`${c ? '✓' : '✖'} ${t}`)
  if (!c) fallos++
}

// Una persona con cuenta y con plaza cuyo cargo tenga procesos vinculados (para que Accesos y Procesos digan algo).
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date())
const { data: vinc } = await admin.schema('org').from('cargo_proceso').select('cargo_id').neq('estado', 'descartado').range(0, 4999)
const cuenta = new Map()
for (const v of vinc ?? []) cuenta.set(v.cargo_id, (cuenta.get(v.cargo_id) ?? 0) + 1)
const { data: ocup } = await admin.schema('org').from('ocupacion').select('empleado_id, plaza_ref').filter('vigencia', 'cs', `[${hoy},${hoy}]`).range(0, 999)
const { data: plazas } = await admin.schema('org').from('plaza').select('ref, cargo_id').is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`).range(0, 999)
const cargoDe = new Map((plazas ?? []).map((p) => [p.ref, p.cargo_id]))
const { data: conCuenta } = await admin.from('empleados').select('id, nombre_completo, perfil_id').not('perfil_id', 'is', null).eq('activo', true).range(0, 999)
const conCuentaIds = new Set((conCuenta ?? []).map((e) => e.id))
const candidatos = (ocup ?? []).map((o) => ({ ...o, n: cuenta.get(cargoDe.get(o.plaza_ref)) ?? 0 })).sort((a, b) => Number(conCuentaIds.has(b.empleado_id)) - Number(conCuentaIds.has(a.empleado_id)) || b.n - a.n)
const elegida = candidatos[0]
const { data: persona } = await admin.from('empleados').select('id, nombre_completo').eq('id', elegida.empleado_id).single()
console.log(`  persona: ${persona.nombre_completo} (${elegida.n} vínculos de su cargo${conCuentaIds.has(persona.id) ? ', con cuenta' : ''})`)

const { data: enlace } = await admin.auth.admin.generateLink({ type: 'magiclink', email: 'admin.pruebas@plataforma.local' })
const { data: ver } = await anon.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: 'magiclink' })
const ref = new URL(URL_SUPA).hostname.split('.')[0]
const valor = 'base64-' + Buffer.from(JSON.stringify(ver.session)).toString('base64url')
const n = `sb-${ref}-auth-token`
const partes = valor.length <= 3180 ? [{ name: n, value: valor }] : Array.from({ length: Math.ceil(valor.length / 3180) }, (_, i) => ({ name: `${n}.${i}`, value: valor.slice(i * 3180, (i + 1) * 3180) }))

await mkdir('capturas/sistema', { recursive: true })
const nav = await chromium.launch()
for (const [tam, w, h] of [
  ['escritorio', 1440, 900],
  ['telefono', 390, 844],
]) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h } })
  await ctx.addCookies(partes.map((x) => ({ ...x, domain: new URL(BASE).hostname, path: '/' })))
  const p = await ctx.newPage()
  const errores = []
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource.*(403|401)/.test(m.text()) && errores.push(m.text()))
  p.on('pageerror', (e) => errores.push(String(e)))
  const desborde = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  const foto = async (nombre, completa = false) => {
    const d = await desborde()
    ok(d <= 2, `${tam} · ${nombre}: sin desborde (${d}px)`)
    await p.screenshot({ path: `capturas/sistema/personas-${tam}-${nombre}.png`, fullPage: completa })
  }

  // 1. El riel (en el teléfono, el menú abierto) con Organización y personas.
  await p.goto(`${BASE}/sistema/nucleo/organizacion/personas`, { waitUntil: 'networkidle' })
  if (tam === 'telefono') {
    await p.getByRole('button', { name: /menú/i }).first().click()
    await p.waitForTimeout(400)
    ok(await p.getByText('Seguridad y salud').first().isVisible(), `${tam} · el menú tiene «Seguridad y salud»`)
    await foto('menu')
    await p.keyboard.press('Escape')
  } else {
    const riel = p.getByRole('navigation', { name: 'Dominios' })
    for (const d of ['Organización y personas', 'Procesos', 'Seguridad y salud', 'Administración']) ok(await riel.getByRole('link', { name: new RegExp(`^${d}`) }).count() > 0, `el riel tiene «${d}»`)
    ok((await riel.getByRole('link', { name: /^Personas$/ }).count()) === 0, 'el riel ya no tiene «Personas»')
    await foto('riel')
  }

  // 2. Personas con filas marcadas y el formulario de «Mover a una plaza…».
  for (const caja of (await p.getByRole('checkbox', { name: /^Marcar a /i }).all()).slice(0, 3)) await caja.check()
  const barra = p.getByRole('region', { name: 'Acciones con lo marcado' })
  ok(await barra.isVisible(), `${tam} · marcar filas saca la barra de acciones en lote`)
  for (const b of [/Matricular/, /Acuñar enlace/, /Marcar mandados|Mandar por WhatsApp/, /Enlazar cuenta/, /Mover a una plaza/]) ok((await barra.getByRole('button', { name: b }).count()) > 0, `${tam} · la barra tiene ${b.source}`)
  await barra.getByRole('button', { name: /Mover a una plaza/ }).click()
  ok(await barra.getByLabel('Plaza de destino').isVisible(), `${tam} · «Mover a una plaza…» pide la plaza de destino y la fecha`)
  await barra.scrollIntoViewIfNeeded()
  await foto('seleccion')

  // 3. La ficha de la persona: Accesos y Procesos.
  await p.goto(`${BASE}/sistema/nucleo/organizacion/personas?ficha=persona:${persona.id}`, { waitUntil: 'networkidle' })
  const pestanas = p.getByRole('tablist', { name: 'Secciones de la ficha' })
  await pestanas.waitFor()
  const nombres = (await pestanas.getByRole('tab').allTextContents()).map((t) => t.replace(/\d+$/, '').trim())
  ok(['Resumen', 'Cargo y plaza', 'Procesos', 'Formación', 'Accesos', 'Datos de Capital Humano 🔒', 'Historial'].every((x) => nombres.includes(x)), `${tam} · la ficha tiene sus pestañas (${nombres.join(' · ')})`)
  await pestanas.getByRole('tab', { name: /^Accesos/ }).click()
  ok(await p.getByText('El enlace es la credencial').first().isVisible(), `${tam} · Accesos dice el estado del enlace, nunca el enlace`)
  await foto('ficha-accesos')
  await pestanas.getByRole('tab', { name: /^Procesos/ }).click()
  await p.waitForTimeout(200)
  await foto('ficha-procesos')

  // 4. Administración › Portal planta.
  await p.goto(`${BASE}/sistema/nucleo/canal`, { waitUntil: 'networkidle' })
  ok((await p.getByRole('navigation', { name: 'Migas' }).textContent()).includes('Administración'), `${tam} · Portal planta está en Administración`)
  await foto('portal-planta')

  // 5. Una ruta vieja que redirige con sus parámetros.
  await p.goto(`${BASE}/sistema/personas/padron?f.enlace=sin_entrar&ficha=persona:${persona.id}`, { waitUntil: 'networkidle' })
  const u = new URL(p.url())
  ok(u.pathname === '/sistema/nucleo/organizacion/personas' && u.searchParams.get('f.enlace') === 'sin_entrar' && u.searchParams.get('ficha') === `persona:${persona.id}`, `${tam} · /sistema/personas/padron redirige con sus parámetros (${u.pathname}${u.search})`)
  await foto('ruta-vieja')

  ok(!errores.length, `${tam} · sin errores de consola${errores.length ? `: ${errores.slice(0, 3).join(' | ')}` : ''}`)
  await ctx.close()
}
await nav.close()
console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien.')
process.exit(fallos ? 1 : 0)
