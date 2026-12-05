/**
 * La grabación larga de verdad: Chrome con un micrófono simulado graba una sesión de validación de N minutos contra
 * el proyecto de PRUEBAS (dev en el 3005), con un corte de red y una recarga de la pestaña en medio, y al final se
 * comprueba que TODO quedó guardado: sesión «completa», partes seguidas, y el audio unido dura lo que debe (ffmpeg).
 *
 *   node --env-file=.env.local scripts/plataforma/probar-validacion-larga.mjs --audio voz.wav [--minutos 190]
 *        [--corte-en 40 --corte-dura 6] [--recarga-en 95] [--base http://localhost:3005] [--dir capturas/validacion-larga]
 *
 * `--audio` es un WAV que Chrome repite como si fuera el micrófono (ver --use-file-for-fake-audio-capture).
 * Deja en `--dir` el registro, capturas y el audio unido de cada tramo.
 *
 * Desde el 4-dic-2026 la validación vive en la pestaña Flujo («● Validar»): la prueba elige un proceso con flujo vigente,
 * graba con el diagrama a la vista, marca pasos tocados en el diagrama y comprueba que la grabación sigue al cambiar
 * de versión del flujo y que un enlace a otra pestaña no la corta.
 */
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'
import { mkdir, writeFile, appendFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const argv = process.argv.slice(2)
const arg = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d)
const BASE = arg('base', 'http://localhost:3005')
const MIN = Number(arg('minutos', '190'))
const CORTE_EN = Number(arg('corte-en', String(Math.round(MIN * 0.2))))
const CORTE_DURA = Number(arg('corte-dura', '6'))
const RECARGA_EN = Number(arg('recarga-en', String(Math.round(MIN * 0.5))))
const MARCA_CADA = Number(arg('marca-cada', '10'))
const AUDIO = arg('audio')
const DIR = arg('dir', 'capturas/validacion-larga')
if (!AUDIO) throw new Error('Falta --audio <wav>')

const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
const PUB = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
const SECRETO = process.env.SUPABASE_PRUEBAS_SECRET_KEY
if (!URL_SUPA || !SECRETO || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Faltan las SUPABASE_PRUEBAS_* (o apuntan a producción)')
const admin = createClient(URL_SUPA, SECRETO, { auth: { persistSession: false } })

await mkdir(DIR, { recursive: true })
const REG = path.join(DIR, 'registro.txt')
await writeFile(REG, '')
const t0 = Date.now()
const min = () => ((Date.now() - t0) / 60000).toFixed(1)
const log = async (x) => { const l = `[${new Date().toISOString()} · min ${min()}] ${x}`; console.log(l); await appendFile(REG, l + '\n') }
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

// Un proceso con flujo (la validación se hace mirando el flujo); mejor si tiene varios recorridos, para probar que
// cambiar de recorrido no corta la grabación.
const { data: conFlujo } = await admin.schema('sgc').from('flujo_version').select('flujo:flujo_id(proceso_ref, activo)').in('estado', ['vigente', 'propuesta']).limit(1000)
const cuenta = new Map()
for (const x of conFlujo ?? []) if (x.flujo?.activo) cuenta.set(x.flujo.proceso_ref, (cuenta.get(x.flujo.proceso_ref) ?? 0) + 1)
const refConFlujo = [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0]
if (!refConFlujo) throw new Error('No hay en pruebas un proceso con flujo')
const { data: proc } = await admin.schema('sgc').from('proceso').select('ref, nombre').eq('ref', refConFlujo).is('escenario_id', null).limit(1).single()
await log(`Proceso: ${proc.nombre} · ${MIN} min · corte de red en el min ${CORTE_EN} por ${CORTE_DURA} min · recarga en el min ${RECARGA_EN}`)

const nav = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.resolve(AUDIO)}`, '--autoplay-policy=no-user-gesture-required'],
})
const ctx = await nav.newContext({ viewport: { width: 1366, height: 900 }, permissions: ['microphone'] })
await ctx.addCookies(cookies(await sesionDe('admin.pruebas@plataforma.local')))
const p = await ctx.newPage()
p.on('dialog', (d) => d.accept())
const errores = []
p.on('pageerror', (e) => { errores.push(e.message); void log(`error de página: ${e.message}`) })
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(m.text())) void log(`consola: ${m.text().slice(0, 300)}`) })

// La ruta vieja lleva a la pestaña Flujo; en la cabecera ya no está el botón.
await p.goto(`${BASE}/sistema/nucleo/procesos/${proc.ref}/validar`, { waitUntil: 'networkidle', timeout: 180000 })
await ok(new URL(p.url()).searchParams.get('p') === 'flujo', `/validar lleva a la pestaña Flujo (${p.url()})`)
await ok(!(await p.locator('[data-validar-con-dueno]').count()), 'la cabecera ya no tiene «Validar con el dueño»')
await ok(await p.locator('[data-diagrama-flujo]').isVisible(), 'el diagrama del flujo está a la vista')
await p.locator('[data-validar]').click()
await p.screenshot({ path: path.join(DIR, '1-preparar.png'), fullPage: true })
const filas = p.locator('[data-participante]')
await filas.nth(0).locator('input').nth(0).fill('Dueño simulado')
await filas.nth(0).locator('input').nth(1).fill('Gerente de prueba')
await filas.nth(0).locator('input[type=checkbox]').check()
await filas.nth(1).locator('input').nth(0).fill('Validador simulado')
await filas.nth(1).locator('input[type=checkbox]').check()
await p.locator('[data-empezar-grabacion]').click()
await p.locator('[data-barra-grabacion][data-fase="grabando"]').waitFor({ timeout: 60000 })
const sesionId = await p.locator('[data-validar-sesion]').getAttribute('data-validar-sesion')
await log(`Grabando · sesión ${sesionId}`)
await admin.schema('sgc').from('validacion_sesion').update({ nota: `prueba larga automática (${MIN} min)` }).eq('id', sesionId)
await ok(await p.locator('[data-diagrama-flujo]').isVisible(), 'grabando, el diagrama sigue a la vista')
await p.screenshot({ path: path.join(DIR, '1b-grabando.png') })

// Un enlace a otra pestaña no saca del flujo mientras se graba.
await p.getByRole('link', { name: 'Caracterización', exact: true }).click()
await esperar(1500)
await ok(new URL(p.url()).searchParams.get('p') === 'flujo' && (await p.locator('[data-barra-grabacion][data-fase="grabando"]').count()) === 1, 'un clic en «Caracterización» no corta la grabación')
// Cambiar de versión del flujo (navegación dentro de la misma página) tampoco.
const otraVersion = p.locator('a[href*="fv="]:not([aria-current])').first()
if (await otraVersion.count()) {
  const deSiempre = await p.locator('a[href*="fv="][aria-current]').first().getAttribute('href')
  await otraVersion.click()
  await p.waitForURL(/fv=/, { timeout: 60000 })
  await esperar(3000)
  const sigue = async () => (await p.locator('[data-barra-grabacion][data-fase="grabando"]').count()) === 1 && (await p.locator('[data-validar-sesion]').getAttribute('data-validar-sesion')) === sesionId
  await ok(await sigue(), 'cambiar de versión del flujo no corta la grabación')
  await p.locator(`a[href="${deSiempre}"]`).first().click()
  await esperar(3000)
  await ok(await sigue(), 'volver a la versión de siempre tampoco')
} else await log('(el flujo tiene una sola versión: no se prueba el cambio de versión)')
const otroRecorrido = p.locator('nav[aria-label="Recorridos"] a:not([aria-current])').first()
if (await otroRecorrido.count()) {
  await otroRecorrido.click()
  await p.waitForURL(/[?&]r=/, { timeout: 60000 })
  await esperar(3000)
  await ok((await p.locator('[data-barra-grabacion][data-fase="grabando"]').count()) === 1 && (await p.locator('[data-validar-sesion]').getAttribute('data-validar-sesion')) === sesionId, `cambiar de recorrido del flujo no corta la grabación (${p.url()})`)
} else await log('(el proceso tiene un solo recorrido: no se prueba el cambio de recorrido)')
const pasos = p.locator('[data-diagrama-flujo] [data-id]')
const nPasos = await pasos.count()

const estadoBarra = async () => (await p.locator('[data-barra-grabacion]').innerText().catch(() => '')).replace(/\s+/g, ' ')
let cortado = false, recargado = false, marcas = 0
const fin = t0 + MIN * 60000
while (Date.now() < fin) {
  await esperar(30000)
  const m = (Date.now() - t0) / 60000
  if (!cortado && m >= CORTE_EN) {
    cortado = true
    await log(`Corte de red (${CORTE_DURA} min) · ${await estadoBarra()}`)
    await ctx.setOffline(true)
    await esperar(CORTE_DURA * 60000)
    await log(`Sin red al final del corte · ${await estadoBarra()}`)
    await p.screenshot({ path: path.join(DIR, '2-sin-red.png') })
    await ctx.setOffline(false)
    await log('Red de vuelta')
  }
  if (!recargado && m >= RECARGA_EN) {
    recargado = true
    await log(`Recarga de la pestaña (como si se cerrara) · ${await estadoBarra()}`)
    await p.reload({ waitUntil: 'networkidle', timeout: 180000 })
    await p.screenshot({ path: path.join(DIR, '3-retomar.png'), fullPage: true })
    await p.getByRole('button', { name: 'Retomar' }).first().click()
    await p.locator('[data-seguir]').click()
    await p.locator('[data-barra-grabacion][data-fase="grabando"]').waitFor({ timeout: 60000 })
    await log(`Retomada · ${await estadoBarra()}`)
  }
  // Una marca cada --marca-cada minutos (10 por defecto), como haría el validador.
  if (Math.floor(m / MARCA_CADA) > marcas) {
    marcas++
    if (nPasos) await pasos.nth(marcas % nPasos).click().catch(() => {})
    await p.locator(`[data-marcar="${marcas % 3 ? 'confirma' : 'cambia'}"]`).click().catch((e) => log(`no se pudo marcar: ${e.message}`))
    await log(`Marca ${marcas} · ${await estadoBarra()}`)
  }
}

await log(`Terminar · ${await estadoBarra()}`)
await p.screenshot({ path: path.join(DIR, '4-antes-de-terminar.png') })
await p.locator('[data-terminar]').click()
await p.locator('[data-validacion-terminada]').waitFor({ timeout: 15 * 60000 }).catch(async () => { await log(`No terminó · ${await p.locator('[data-terminando]').innerText().catch(() => '')}`) })
await p.screenshot({ path: path.join(DIR, '5-terminada.png'), fullPage: true })
const estadoPantalla = await p.locator('[data-validacion-terminada]').getAttribute('data-validacion-terminada').catch(() => null)
await ok(estadoPantalla === 'completa', `la pantalla dice «completa» (${estadoPantalla})`)
await ok(!errores.length, `sin errores de página (${errores.length})`)

// ── Verificación en la base y en Storage ──
const sgc = admin.schema('sgc')
const { data: s } = await sgc.from('validacion_sesion').select('estado, duracion_ms, partes, bytes, faltantes').eq('id', sesionId).single()
const { data: tramos } = await sgc.from('validacion_tramo').select('numero, inicio_ms, partes_total, duracion_ms, motivo_cierre').eq('sesion_id', sesionId).order('numero')
const { data: partes } = await sgc.from('validacion_parte').select('tramo, indice, ruta, bytes').eq('sesion_id', sesionId).order('tramo').order('indice').range(0, 9999)
const { data: lasMarcas } = await sgc.from('validacion_marca').select('seccion, nota').eq('sesion_id', sesionId)
const nMarcas = lasMarcas?.length ?? 0
await log(`Marcas: ${JSON.stringify(lasMarcas)}`)
if (nPasos && marcas) await ok((lasMarcas ?? []).some((m) => m.seccion === 'flujo' && /^Paso «/.test(m.nota ?? '')), 'las marcas van sobre el paso tocado en el diagrama')
await log(`Sesión: ${JSON.stringify(s)}`)
await log(`Tramos: ${JSON.stringify(tramos)}`)
await ok(s.estado === 'completa', 'la sesión quedó «completa» en la base')
await ok(tramos.length === 2, `dos tramos (el de la recarga abre otro): ${tramos.length}`)
for (const t of tramos) {
  const xs = partes.filter((x) => x.tramo === t.numero)
  await ok(xs.length === t.partes_total && xs.every((x, i) => x.indice === i), `tramo ${t.numero}: ${xs.length} de ${t.partes_total} partes, seguidas desde 0`)
}
await ok(partes.length === s.partes && partes.reduce((n, x) => n + Number(x.bytes), 0) === Number(s.bytes), `${s.partes} partes y ${(s.bytes / 1048576).toFixed(1)} MB cuadran`)
await ok((nMarcas ?? 0) >= marcas, `las ${marcas} marcas llegaron (${nMarcas})`)

// El audio unido de cada tramo, medido con ffmpeg (lo decodifica entero: si una parte estuviera dañada, se nota).
let totalAudio = 0
const medidas = []
for (const t of tramos) {
  const xs = partes.filter((x) => x.tramo === t.numero)
  const trozos = []
  for (let i = 0; i < xs.length; i += 8) {
    const lote = await Promise.all(xs.slice(i, i + 8).map(async (x) => {
      const { data, error } = await admin.storage.from('validaciones').download(x.ruta)
      if (error) throw new Error(`${x.ruta}: ${error.message}`)
      return Buffer.from(await data.arrayBuffer())
    }))
    trozos.push(...lote)
  }
  const archivo = path.join(DIR, `tramo-${t.numero}.webm`)
  await writeFile(archivo, Buffer.concat(trozos))
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-i', archivo, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const r2 = spawnSync('ffmpeg', ['-hide_banner', '-i', archivo, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const tiempos = [...(r2.stderr ?? '').matchAll(/time=(\d+):(\d+):(\d+\.\d+)/g)]
  const ult = tiempos.at(-1)
  const seg = ult ? Number(ult[1]) * 3600 + Number(ult[2]) * 60 + Number(ult[3]) : 0
  totalAudio += seg
  medidas.push(seg)
  const esperado = (t.duracion_ms ?? 0) / 1000
  await log(`tramo ${t.numero}: ffmpeg mide ${seg.toFixed(1)} s; el tramo dice ${esperado.toFixed(1)} s; errores de decodificación: ${(r.stderr ?? '').trim().split('\n').filter(Boolean).length}`)
  await ok(Math.abs(seg - esperado) < 20 + esperado * 0.01, `tramo ${t.numero}: la duración del audio cuadra (±20 s + 1 %)`)
  // Un tramo cortado por la recarga termina a mitad de un bloque (el grabador no alcanzó a cerrarlo): es lo único admitido.
  const errs = (r.stderr ?? '').trim().split(/\r?\n/).filter(Boolean).filter((l) => !(t.motivo_cierre === 'retomada' && /File ended prematurely/.test(l)))
  await ok(!errs.length, `tramo ${t.numero}: se decodifica entero sin errores${t.motivo_cierre === 'retomada' ? ' (salvo el final cortado por la recarga)' : ''}`, errs.join(' | ').slice(0, 300))
}
const pared = MIN * 60 + (cortado ? 0 : 0)
await log(`Audio total ${(totalAudio / 3600).toFixed(2)} h de ${(pared / 3600).toFixed(2)} h de reloj (la recarga pierde a lo sumo los ~15 s en curso y el tiempo de retomar)`)
await ok(totalAudio >= pared - 180, 'el audio total cubre la sesión (salvo el hueco de la recarga)')

// La pestaña «Validaciones» del proceso muestra la sesión.
await p.goto(`${BASE}/sistema/nucleo/procesos/${proc.ref}?p=validaciones`, { waitUntil: 'networkidle', timeout: 180000 })
await ok(await p.locator(`[data-validacion="${sesionId}"]`).isVisible(), 'la sesión aparece en la pestaña «Validaciones»')
await p.screenshot({ path: path.join(DIR, '6-pestana.png'), fullPage: true })

// Escucharla en el navegador: une las partes de cada tramo y la duración cuadra con la de ffmpeg.
{
  const tarjeta = p.locator(`[data-validacion="${sesionId}"]`)
  await tarjeta.locator('[data-escuchar]').click()
  await tarjeta.locator('audio').nth(tramos.length - 1).waitFor({ state: 'attached', timeout: 20 * 60000 })
  const duraciones = await tarjeta.locator('audio').evaluateAll(async (as) => {
    const medir = (a) => new Promise((r) => {
      const listo = () => (Number.isFinite(a.duration) && a.duration > 0 ? r(a.duration) : setTimeout(listo, 500))
      listo()
      setTimeout(() => r(a.duration), 120000)
    })
    return Promise.all(as.map(medir))
  })
  await log(`El reproductor mide: ${duraciones.map((d) => Number(d).toFixed(1)).join(' s, ')} s`)
  const enFfmpeg = medidas
  await ok(duraciones.length === tramos.length && duraciones.every((d, i) => Math.abs(d - enFfmpeg[i]) < 5), 'el reproductor une cada tramo y su duración cuadra con ffmpeg (±5 s)')
  // Saltar al minuto de una marca mueve el audio a su tramo.
  const marcaBtn = tarjeta.locator('ol button').first()
  if (await marcaBtn.count()) {
    await marcaBtn.click()
    await p.waitForTimeout(1500)
    const enJuego = await tarjeta.locator('audio').evaluateAll((as) => as.map((a) => ({ t: a.currentTime, pausa: a.paused })))
    await ok(enJuego.some((x) => !x.pausa && x.t > 0), `saltar a una marca reproduce desde su minuto (${JSON.stringify(enJuego)})`)
  }
  await p.screenshot({ path: path.join(DIR, '7-escuchando.png'), fullPage: true })
}

await nav.close()
await log(fallos ? `✖ ${fallos} fallo(s)` : '✓ todo bien')
process.exit(fallos ? 1 : 0)
