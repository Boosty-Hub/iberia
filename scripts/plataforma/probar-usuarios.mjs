/**
 * Administración › Usuarios (30-nov-2026): una sola tabla con pestañas, el rol que cambia en la fila y «Crear usuario» en
 * un popup. Recorre todo contra el PROYECTO DE PRUEBAS con la cuenta admin.pruebas, crea una cuenta de prueba desde el
 * popup, le cambia el rol en la tabla, la busca en su pestaña y la borra con la confirmación. Deja todo como estaba.
 *
 *   node --env-file=.env.local scripts/plataforma/probar-usuarios.mjs [--base http://localhost:3005]
 */
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { mkdir } from 'node:fs/promises'

const argv = process.argv.slice(2)
const BASE = argv.includes('--base') ? argv[argv.indexOf('--base') + 1] : 'http://localhost:3005'
const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
const PUB = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
const SECRETO = process.env.SUPABASE_PRUEBAS_SECRET_KEY
if (!URL_SUPA || !SECRETO) throw new Error('Faltan las variables SUPABASE_PRUEBAS_* en .env.local')

const admin = createClient(URL_SUPA, SECRETO, { auth: { persistSession: false } })
const anon = createClient(URL_SUPA, PUB, { auth: { persistSession: false } })
const RUTA = '/sistema/administracion/usuarios'
const CORREO = `usuarios.popup.${Date.now()}@plataforma.local`

let fallos = 0
const ok = (cond, que) => {
  if (!cond) fallos++
  console.log(`${cond ? '✓' : '✖'} ${que}`)
}

function cookies(sesion) {
  const ref = new URL(URL_SUPA).hostname.split('.')[0]
  const nombre = `sb-${ref}-auth-token`
  const valor = 'base64-' + Buffer.from(JSON.stringify(sesion)).toString('base64url')
  const L = 3180
  const partes =
    valor.length <= L
      ? [{ name: nombre, value: valor }]
      : Array.from({ length: Math.ceil(valor.length / L) }, (_, i) => ({ name: `${nombre}.${i}`, value: valor.slice(i * L, (i + 1) * L) }))
  return partes.map((p) => ({ ...p, domain: new URL(BASE).hostname, path: '/' }))
}

const { data: enlace, error: e1 } = await admin.auth.admin.generateLink({ type: 'magiclink', email: 'admin.pruebas@plataforma.local' })
if (e1) throw e1
const { data: ver, error: e2 } = await anon.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: 'magiclink' })
if (e2) throw e2
const { data: roles } = await admin.from('roles').select('id, clave, nombre')
const lector = roles.find((r) => r.clave === 'lector')
const usuario = roles.find((r) => r.clave === 'usuario-iberia') ?? roles.find((r) => r.clave === 'consultor')

await mkdir('capturas/sistema', { recursive: true })
const nav = await chromium.launch()
try {
  for (const [tam, w, h] of [
    ['escritorio', 1440, 900],
    ['telefono', 390, 844],
  ]) {
    const ctx = await nav.newContext({ viewport: { width: w, height: h } })
    await ctx.addCookies(cookies(ver.session))
    const p = await ctx.newPage()
    const errores = []
    p.on('pageerror', (e) => errores.push(String(e)))
    await p.goto(BASE + RUTA, { waitUntil: 'networkidle', timeout: 90000 })

    // El formulario ya no está en la página: sale con el botón.
    ok((await p.getByRole('heading', { name: 'Provisionar acceso' }).count()) === 0, `${tam}: el formulario no se ve hasta tocar el botón`)
    await p.getByRole('button', { name: 'Crear usuario' }).click()
    const dialogo = p.locator('dialog[data-popup-crear-usuario]')
    await dialogo.waitFor({ state: 'visible' })
    ok(await dialogo.getByRole('heading', { name: 'Provisionar acceso' }).isVisible(), `${tam}: «Crear usuario» abre el popup`)
    const desborde = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(desborde <= 2, `${tam}: el popup no ensancha la página (${desborde}px)`)
    await p.screenshot({ path: `capturas/sistema/usuarios-popup-${tam}.png` })
    await p.keyboard.press('Escape')
    await dialogo.waitFor({ state: 'detached' })
    ok(true, `${tam}: Esc cierra el popup`)

    if (tam === 'escritorio') {
      // Alta desde el popup, sin ficha y de Iberia.
      await p.getByRole('button', { name: 'Crear usuario' }).click()
      await dialogo.waitFor({ state: 'visible' })
      await dialogo.locator('#email').fill(CORREO)
      await dialogo.locator('#password').fill('PruebaPopup-2026')
      await dialogo.locator('#nombre_completo').fill('Prueba Popup Usuarios')
      await dialogo.locator('#organizacion').selectOption('iberia')
      await dialogo.locator('#rol_id').selectOption(lector.id)
      await dialogo.getByRole('button', { name: 'Crear usuario' }).click()
      await dialogo.getByRole('status').waitFor({ timeout: 30000 })
      ok((await dialogo.getByRole('status').textContent()).includes(CORREO), 'el popup crea la cuenta sin ficha del padrón')
      await p.keyboard.press('Escape')

      // Sale en «Iberia sin ficha», buscándola.
      await p.goto(`${BASE}${RUTA}?vista=sin-ficha&q=${encodeURIComponent(CORREO)}`, { waitUntil: 'networkidle' })
      const fila = p.locator(`tr[data-cuenta="${CORREO}"]`)
      ok((await fila.count()) === 1, 'la cuenta nueva sale en la pestaña «Iberia sin ficha» y la búsqueda la encuentra')

      // El rol cambia al elegirlo.
      await fila.locator('select[name="rol_id"]').selectOption(usuario.id)
      let rolNuevo = null
      for (let i = 0; i < 20 && rolNuevo !== usuario.id; i++) {
        await p.waitForTimeout(500)
        const { data } = await admin.from('profiles').select('rol_id').eq('email', CORREO).single()
        rolNuevo = data.rol_id
      }
      ok(rolNuevo === usuario.id, `el rol cambia en la fila (a ${usuario.nombre})`)

      // Eliminar pide un segundo toque.
      await p.goto(`${BASE}${RUTA}?q=${encodeURIComponent(CORREO)}`, { waitUntil: 'networkidle' })
      await fila.getByRole('button', { name: `Eliminar la cuenta de ${CORREO}` }).click()
      const { count: sigue } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('email', CORREO)
      ok(sigue === 1, 'un solo toque en la papelera no borra')
      await fila.getByRole('button', { name: '¿Eliminar?' }).click()
      let quedan = 1
      for (let i = 0; i < 20 && quedan; i++) {
        await p.waitForTimeout(500)
        const r = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('email', CORREO)
        quedan = r.count
      }
      ok(quedan === 0, 'el segundo toque borra la cuenta')
    }
    ok(errores.length === 0, `${tam}: sin errores de página${errores.length ? `: ${errores[0].slice(0, 200)}` : ''}`)
    await ctx.close()
  }
} finally {
  await nav.close()
  // Por si algo falló a mitad: no deja la cuenta de prueba.
  const { data: lista } = await admin.auth.admin.listUsers({ perPage: 1000 })
  for (const u of lista?.users ?? []) if (u.email === CORREO) await admin.auth.admin.deleteUser(u.id)
}
console.log(fallos ? `\n${fallos} comprobación(es) fallaron` : '\nTodo bien')
process.exit(fallos ? 1 : 0)
