/**
 * Asistente de IA · un turno sin señal de vida (la función de fondo murió) se cierra desde la pantalla, contra el
 * PROYECTO DE PRUEBAS (dev en el 3005). Uno con latido reciente no se toca; uno con el latido vencido
 * (`SIN_SENAL_MS`) queda fallido con su aviso y el botón de reintentar. No gasta API: los turnos son de mentira y
 * se borran al final.
 *
 *   node --env-file=.env.local scripts/asistente/probar-sin-senal.mjs [--base http://localhost:3005]
 */
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { mkdir } from 'node:fs/promises'

const argv = process.argv.slice(2)
const opc = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d)
const BASE = opc('--base', 'http://localhost:3005')
const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
const PUB = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
const SECRETO = process.env.SUPABASE_PRUEBAS_SECRET_KEY
if (!URL_SUPA || !SECRETO || !PUB) throw new Error('Faltan SUPABASE_PRUEBAS_*')
if (URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Esto corre solo contra pruebas')

const admin = createClient(URL_SUPA, SECRETO, { auth: { persistSession: false } })
const anon = createClient(URL_SUPA, PUB, { auth: { persistSession: false } })
const CUENTAS = {
  admin: { email: 'admin.pruebas@plataforma.local', nombre: 'Administración de pruebas', rol: 'administrador' },
  usuario: { email: 'usuario.pruebas@plataforma.local', nombre: 'Usuaria de pruebas', rol: 'usuario-iberia' },
}

async function sesionDe(clave) {
  const c = CUENTAS[clave]
  const { data: lista } = await admin.auth.admin.listUsers({ perPage: 200 })
  let u = lista?.users?.find((x) => x.email === c.email)
  if (!u) {
    const { data, error } = await admin.auth.admin.createUser({ email: c.email, email_confirm: true, user_metadata: { nombre_completo: c.nombre, rol_clave: c.rol, organizacion: 'boosty' } })
    if (error) throw error
    u = data.user
  }
  const { data: rol } = await admin.from('roles').select('id').eq('clave', c.rol).single()
  await admin.from('profiles').update({ rol_id: rol.id, activo: true, nombre_completo: c.nombre }).eq('id', u.id)
  const { data: enlace } = await admin.auth.admin.generateLink({ type: 'magiclink', email: c.email })
  const { data: ver, error } = await anon.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: 'magiclink' })
  if (error) throw error
  return { sesion: ver.session, id: u.id }
}

function cookies(sesion) {
  const ref = new URL(URL_SUPA).hostname.split('.')[0]
  const nombre = `sb-${ref}-auth-token`
  const valor = 'base64-' + Buffer.from(JSON.stringify(sesion)).toString('base64url')
  const L = 3180
  const partes = valor.length <= L ? [{ name: nombre, value: valor }] : Array.from({ length: Math.ceil(valor.length / L) }, (_, i) => ({ name: `${nombre}.${i}`, value: valor.slice(i * L, (i + 1) * L) }))
  return partes.map((p) => ({ ...p, domain: new URL(BASE).hostname, path: '/' }))
}

let fallos = 0
const ok = (cond, texto) => {
  console.log(`${cond ? '✓' : '✖'} ${texto}`)
  if (!cond) fallos++
}
const nav = await chromium.launch()
const yo = await sesionDe('admin')
const { data: chat } = await admin.schema('asistente').from('chat').select('id').eq('dueno', yo.id).is('tarea_id', null).order('actualizado_en', { ascending: false }).limit(1).single()
const hace = (min) => new Date(Date.now() - min * 60_000).toISOString()
async function turnoFalso(latidoMin) {
  const { data, error } = await admin.schema('asistente').from('turno').insert({ chat_id: chat.id, solicitante: yo.id, estado: 'corriendo', motor: 'anthropic', modelo: 'claude-haiku-5-5', esfuerzo: 'low', latido: hace(latidoMin), empezado_en: hace(latidoMin) }).select('id').single()
  if (error) throw error
  return data.id
}
const estadoDe = async (id) => (await admin.schema('asistente').from('turno').select('estado, error').eq('id', id).single()).data
const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 } })
await ctx.addCookies(cookies(yo.sesion))
const p = await ctx.newPage()
const creados = []
try {
  // 1) Un turno vivo (latido de hace 1 min) no se toca.
  const vivo = await turnoFalso(1); creados.push(vivo)
  await p.goto(`${BASE}/sistema/asistente/c/${chat.id}`, { waitUntil: 'networkidle' })
  await p.waitForTimeout(10_000)
  ok((await estadoDe(vivo)).estado === 'corriendo', 'turno con latido de hace 1 min: sigue corriendo')
  await admin.schema('asistente').from('turno').delete().eq('id', vivo)
  // 2) Uno sin señal (latido de hace 10 min) se cierra y la pantalla avisa.
  const muerto = await turnoFalso(10); creados.push(muerto)
  await p.goto(`${BASE}/sistema/asistente/c/${chat.id}`, { waitUntil: 'networkidle' })
  const aviso = await p.getByText('La respuesta se interrumpió').first().waitFor({ timeout: 20_000 }).then(() => true, () => false)
  const e = await estadoDe(muerto)
  ok(e.estado === 'fallido' && e.error?.startsWith('La respuesta se interrumpió'), `turno sin señal: ${e.estado} · ${e.error}`)
  ok(aviso, 'la pantalla muestra el aviso «La respuesta se interrumpió»')
  const reintentar = await p.getByRole('button', { name: /reintentar/i }).count()
  ok(reintentar > 0, `botón de reintentar visible (${reintentar})`)
  await mkdir('capturas/asistente', { recursive: true })
  await p.screenshot({ path: 'capturas/asistente/sin-senal.png' })
} finally {
  if (creados.length) await admin.schema('asistente').from('turno').delete().in('id', creados)
  await nav.close()
}
console.log(fallos ? `\n${fallos} fallo(s)` : '\nTodo bien.')
