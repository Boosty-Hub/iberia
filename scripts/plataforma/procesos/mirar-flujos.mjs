/**
 * El bloque «Flujo del proceso» en pantalla, contra PRUEBAS (dev en el :3005), en escritorio (1440) y teléfono (390):
 * el diagrama o la lista, el detalle al tocar una actividad (también con el teclado), y la edición (cambiar el texto y
 * el ejecutor genera un borrador; se descarta al final). Deja las capturas en `capturas/flujos/`.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/mirar-flujos.mjs [--base http://localhost:3005] [--codigos 3.1.2.1,3.4.1,2.6.3]
 */
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { mkdir } from 'node:fs/promises'
import { cookiesDePrueba } from '../sesion-pruebas.mjs'

const argv = process.argv.slice(2)
const opc = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d)
const BASE = opc('--base', 'http://localhost:3005')
const CODIGOS = opc('--codigos', '3.1.2.1,3.4.1,2.6.3').split(',')
const admin = createClient(process.env.SUPABASE_PRUEBAS_URL, process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })

// El proceso de cada código (los subprocesos sin código se numeran bajo su padre, como en el mapa).
const { data: procesos } = await admin.schema('sgc').from('proceso').select('ref, codigo_informe, codigo_sgc, padre_ref, nivel, orden').is('escenario_id', null).eq('estado', 'vigente').order('nivel').order('orden').range(0, 999)
const codigo = new Map()
const cuenta = new Map()
for (const p of procesos) {
  let c = p.codigo_informe ?? p.codigo_sgc ?? ''
  if (!c && p.padre_ref) { const n = (cuenta.get(p.padre_ref) ?? 0) + 1; cuenta.set(p.padre_ref, n); c = `${codigo.get(p.padre_ref) ?? '?'}.${n}` }
  codigo.set(p.ref, c)
}
const refDe = (c) => [...codigo].find(([, x]) => x === c)?.[0]

await mkdir('capturas/flujos', { recursive: true })
const nav = await chromium.launch()
let fallos = 0
const ok = (c, t) => { console.log(`${c ? '✓' : '✖'} ${t}`); if (!c) fallos++ }
const capturas = []

for (const [tam, w, h] of [['escritorio', 1440, 900], ['telefono', 390, 844]]) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  await ctx.addCookies(await cookiesDePrueba('admin', BASE))
  const pg = await ctx.newPage()
  const errores = []
  pg.on('pageerror', (e) => errores.push(String(e)))
  pg.on('console', (m) => m.type() === 'error' && errores.push(m.text()))
  for (const c of CODIGOS) {
    const ref = refDe(c)
    if (!ref) { ok(false, `${c}: no existe`); continue }
    errores.length = 0
    await pg.goto(`${BASE}/sistema/nucleo/procesos/${ref}?p=flujo`, { waitUntil: 'networkidle', timeout: 120000 })
    await pg.waitForSelector('[data-flujo]', { timeout: 60000 })
    const desborde = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(desborde <= 2, `${tam} ${c}: sin desborde horizontal de la página (${desborde}px)`)
    const vista = tam === 'escritorio' ? '[data-diagrama-flujo] [data-tipo=actividad]' : '[data-lista-flujo] button[data-tipo=actividad]'
    await pg.waitForSelector(vista, { timeout: 30000 })
    let archivo = `capturas/flujos/${tam}-${c}.png`
    await pg.screenshot({ path: archivo, fullPage: tam === 'telefono' ? false : true })
    capturas.push(archivo)
    // Detalle: con el teclado en el diagrama, tocando en la lista.
    const nodo = pg.locator(vista).nth(2)
    if (tam === 'escritorio') { await nodo.focus(); await pg.keyboard.press('Enter') } else await nodo.click()
    await pg.waitForSelector('[data-detalle-flujo]', { timeout: 10000 })
    const foco = await pg.evaluate(() => document.activeElement?.getAttribute('aria-label'))
    ok(foco === 'Cerrar detalle', `${tam} ${c}: el detalle abre y el foco va a «Cerrar» (${foco})`)
    archivo = `capturas/flujos/${tam}-${c}-detalle.png`
    await pg.screenshot({ path: archivo })
    capturas.push(archivo)
    await pg.keyboard.press('Escape')
    ok(!(await pg.locator('[data-detalle-flujo]').count()), `${tam} ${c}: Esc cierra el detalle`)
    // Objetivos táctiles en el teléfono: los botones del bloque miden al menos 36 px de alto.
    if (tam === 'telefono') {
      const chicos = await pg.$$eval('[data-flujo] header button, [data-flujo] header a', (xs) => xs.filter((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.height < 36 }).length)
      ok(!chicos, `${tam} ${c}: botones de la cabecera con alto táctil (${chicos} chicos)`)
    }
    ok(!errores.length, `${tam} ${c}: sin errores de consola${errores.length ? ` (${errores[0].slice(0, 120)})` : ''}`)
  }

  // La edición (en el primero): texto y ejecutor → borrador propio; se descarta al final.
  {
    const ref = refDe(CODIGOS[0])
    await pg.goto(`${BASE}/sistema/nucleo/procesos/${ref}?p=flujo`, { waitUntil: 'networkidle', timeout: 120000 })
    await pg.click('[data-editar-flujo]')
    const vista = tam === 'escritorio' ? '[data-diagrama-flujo] [data-tipo=actividad]' : '[data-lista-flujo] button[data-tipo=actividad]'
    await pg.locator(vista).nth(2).click()
    await pg.waitForSelector('[data-editor-flujo]')
    const area = pg.locator('[data-editor-flujo] textarea').first()
    const antes = await area.inputValue()
    await area.fill(`${antes} (revisado)`)
    await pg.locator('[data-editor-flujo] button', { hasText: /^Guardar$/ }).click()
    await pg.waitForSelector('[role=status]', { timeout: 30000 })
    const estado = await pg.locator('[role=status]').first().innerText()
    ok(/borrador/i.test(estado), `${tam}: editar el texto guarda en el borrador («${estado.slice(0, 70)}»)`)
    await pg.waitForURL(/ed=1/, { timeout: 30000 }).catch(() => {})
    await pg.waitForSelector('[data-flujo]')
    await pg.locator(vista).nth(2).click()
    await pg.waitForSelector('[data-editor-flujo]', { timeout: 15000 }).catch(async () => { await pg.click('[data-editar-flujo]'); await pg.locator(vista).nth(2).click(); await pg.waitForSelector('[data-editor-flujo]') })
    await pg.locator('[data-editor-flujo] input[type=search]').first().fill('analista de caja')
    const opcion = pg.locator('[data-editor-flujo] ul button').first()
    if (await opcion.count()) {
      await opcion.click()
      await pg.waitForFunction(() => /Ahora la ejecuta/.test(document.querySelector('[role=status]')?.textContent ?? ''), null, { timeout: 30000 })
      ok(true, `${tam}: cambiar el ejecutor por un cargo del catálogo`)
    } else ok(false, `${tam}: el selector de cargos no encontró «analista de caja»`)
    await pg.waitForTimeout(1500)
    const archivo = `capturas/flujos/${tam}-edicion.png`
    await pg.screenshot({ path: archivo })
    capturas.push(archivo)
    const versiones = await pg.locator('[aria-current=true]', { hasText: /Borrador/ }).count()
    ok(versiones > 0, `${tam}: se ve «Borrador (tuyo)» como versión nueva`)
    // Se descarta el borrador (la versión vigente o la propuesta no cambiaron).
    const { data: prop } = await admin.schema('sgc').from('flujo').select('id').eq('proceso_ref', ref)
    await admin.schema('sgc').from('flujo_version').update({ estado: 'descartada' }).in('flujo_id', prop.map((x) => x.id)).eq('estado', 'borrador')
  }
  await ctx.close()
}
await nav.close()
console.log(capturas.join('\n'))
console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien.')
process.exit(fallos ? 1 : 0)
