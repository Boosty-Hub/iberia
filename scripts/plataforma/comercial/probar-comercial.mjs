/**
 * Comercial · F0: el alcance por territorio y quién escribe qué, con sesiones reales contra PRUEBAS.
 *
 *   node --env-file=.env.local scripts/plataforma/comercial/sembrar-comercial.mjs --demo   # antes, una vez
 *   node --env-file=.env.local scripts/plataforma/comercial/probar-comercial.mjs
 *
 * Arma (idempotente) dos roles de prueba y sus cuentas:
 *   · `prueba-asesor-comercial` (sistema:comercial-campo ver + crear) → asesor.pruebas@plataforma.local, enlazado al
 *     asesor de demostración de la zona 901.
 *   · `prueba-comercial` (sistema:comercial ver + editar) → comercial.pruebas@plataforma.local.
 * Y usa lector.pruebas (sin casillas comerciales). Deja todo como estaba: borra las visitas y contactos que crea.
 */
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
if (!URL_SUPA || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Faltan las SUPABASE_PRUEBAS_*')
const admin = createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
let fallos = 0
const ok = (c, t) => {
  console.log(`${c ? '✓' : '✖'} ${t}`)
  if (!c) fallos++
}
const idDe = (texto) => {
  const h = crypto.createHash('sha256').update(`comercial-demo:${texto}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}
async function cliente(email) {
  const anon = createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY, { auth: { persistSession: false } })
  const { data: e, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw error
  const { data } = await anon.auth.verifyOtp({ token_hash: e.properties.hashed_token, type: 'magiclink' })
  return { c: createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${data.session.access_token}` } } }), id: data.user.id }
}
async function cuentaConRol(clave, nombreRol, permisos, email, nombre) {
  let { data: rol } = await admin.from('roles').select('id').eq('clave', clave).maybeSingle()
  if (!rol) rol = (await admin.from('roles').insert({ clave, nombre: nombreRol, descripcion: 'Rol de prueba de probar-comercial.', nivel: 'usuario', sistema: false }).select('id').single()).data
  await admin.from('rol_permisos').delete().eq('rol_id', rol.id)
  await admin.from('rol_permisos').insert(permisos.map((p) => ({ rol_id: rol.id, ver: false, crear: false, editar: false, eliminar: false, ...p })))
  const { data: lista } = await admin.auth.admin.listUsers({ perPage: 500 })
  let u = lista.users.find((x) => x.email === email)
  if (!u) u = (await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { nombre_completo: nombre, rol_clave: 'usuario-iberia', organizacion: 'iberia' } })).data.user
  await admin.from('profiles').update({ rol_id: rol.id, rol: 'usuario', activo: true }).eq('id', u.id)
  return u.id
}

const zona901 = idDe('nodo:901')
const asesor901 = idDe('empleado:901')
const { count: hayDemo } = await admin.schema('comercial').from('nodo_venta').select('id', { count: 'exact', head: true }).eq('id', zona901)
if (!hayDemo) throw new Error('Falta el territorio de demostración: correr sembrar-comercial.mjs --demo')

const perfilAsesor = await cuentaConRol('prueba-asesor-comercial', 'Prueba · asesor comercial', [{ recurso: 'sistema:comercial-campo', ver: true, crear: true }], 'asesor.pruebas@plataforma.local', 'Asesor comercial (prueba)')
await cuentaConRol('prueba-comercial', 'Prueba · Comercial', [{ recurso: 'sistema:comercial', ver: true, editar: true }], 'comercial.pruebas@plataforma.local', 'Comercial (prueba)')
// El asesor de demostración de la 901 queda enlazado a la cuenta de prueba (y ninguna otra ficha la reclama).
await admin.from('empleados').update({ perfil_id: null }).eq('perfil_id', perfilAsesor).neq('id', asesor901)
await admin.from('empleados').update({ perfil_id: perfilAsesor }).eq('id', asesor901)

const asesor = await cliente('asesor.pruebas@plataforma.local')
const comercial = await cliente('comercial.pruebas@plataforma.local')
const lector = await cliente('lector.pruebas@plataforma.local')
const { count: totalPuntos } = await admin.schema('nucleo').from('punto_venta').select('id', { count: 'exact', head: true })
const { data: rutas901 } = await admin.schema('comercial').from('ruta_cliente').select('punto_venta_id').eq('zona_id', zona901)
const puntos901 = new Set(rutas901.map((r) => r.punto_venta_id))
const { data: otraRuta } = await admin.schema('comercial').from('ruta_cliente').select('punto_venta_id').eq('zona_id', idDe('nodo:902')).limit(1).single()
const creadas = []

// 1 · Lectura por territorio.
{
  const { data: pa } = await asesor.c.schema('nucleo').from('punto_venta').select('id')
  ok(pa?.length === puntos901.size && pa.every((p) => puntos901.has(p.id)), `el asesor ve solo los ${puntos901.size} puntos de venta de su zona (ve ${pa?.length})`)
  const { data: ca } = await asesor.c.schema('nucleo').from('cliente').select('id')
  ok(ca?.length === puntos901.size, `y solo los clientes de esos puntos (${ca?.length})`)
  const { data: va } = await asesor.c.schema('comercial').from('v_clientes').select('id, zonas')
  ok(va?.length === puntos901.size && va.every((x) => x.zonas === '901'), 'la vista de clientes respeta la misma RLS')
  const { data: ra } = await asesor.c.schema('comercial').from('ruta_cliente').select('zona_id')
  ok(ra?.every((r) => r.zona_id === zona901), 'sus rutas son solo las de la 901')
  const { data: pc } = await comercial.c.schema('nucleo').from('punto_venta').select('id')
  ok(pc?.length === totalPuntos, `Comercial ve todo el país (${pc?.length} de ${totalPuntos})`)
  const { data: pl } = await lector.c.schema('nucleo').from('punto_venta').select('id')
  ok((pl ?? []).length === 0, 'sin casilla comercial no se ve ningún punto de venta')
  const { data: kl } = await lector.c.schema('nucleo').from('cliente_contacto').select('id')
  ok((kl ?? []).length === 0, 'ni ningún contacto')
  const { data: ml } = await lector.c.schema('nucleo').from('marca').select('id')
  ok((ml ?? []).length === 0, 'ni el catálogo de productos')
}

// 2 · Lo de JD no se escribe con sesión; lo propio, solo quien tiene la casilla.
{
  const unPunto = [...puntos901][0]
  const { data: cli } = await admin.schema('nucleo').from('punto_venta').select('cliente_id').eq('id', unPunto).single()
  const { data: antes } = await admin.schema('nucleo').from('cliente').select('clase').eq('id', cli.cliente_id).single()
  const r1 = await comercial.c.schema('nucleo').from('cliente').update({ nombre: 'cambiado' }).eq('id', cli.cliente_id)
  ok(!!r1.error, `nadie con sesión cambia el nombre (campo de JD): ${r1.error?.code ?? 'lo cambió'}`)
  const r2 = await comercial.c.schema('nucleo').from('cliente').update({ clase: antes.clase === 'B' ? 'C' : 'B' }).eq('id', cli.cliente_id).select('id')
  ok(!r2.error && r2.data?.length === 1, `Comercial cambia la clase (campo propio) ${r2.error?.message ?? ''}`)
  const r3 = await asesor.c.schema('nucleo').from('cliente').update({ clase: 'A' }).eq('id', cli.cliente_id).select('id')
  ok(!!r3.error || (r3.data ?? []).length === 0, 'el asesor no cambia la clase')
  const r4 = await asesor.c.schema('comercial').from('nodo_venta').update({ nombre: 'x' }).eq('id', zona901).select('id')
  ok(!!r4.error || (r4.data ?? []).length === 0, 'el asesor no toca la estructura de venta')
  const r5 = await comercial.c.schema('comercial').from('nodo_venta').update({ nombre: 'x' }).eq('id', zona901).select('id')
  ok(!!r5.error || (r5.data ?? []).length === 0, 'Comercial (sin configuración) tampoco')
  // Contactos: el asesor agrega uno a su cliente, pero no le da acceso al portal.
  const idK = crypto.randomUUID()
  const k1 = await asesor.c.schema('nucleo').from('cliente_contacto').insert({ id: idK, cliente_id: cli.cliente_id, nombre: 'Contacto de prueba' })
  ok(!k1.error, `el asesor agrega un contacto a un cliente suyo ${k1.error?.message ?? ''}`)
  if (!k1.error) creadas.push(['nucleo', 'cliente_contacto', idK])
  const k2 = await asesor.c.schema('nucleo').from('cliente_contacto').insert({ cliente_id: cli.cliente_id, nombre: 'Con portal', acceso_portal: true })
  ok(!!k2.error, `pero no le da acceso al portal (${k2.error?.code ?? 'lo dio'})`)
  const { data: ajeno } = await admin.schema('nucleo').from('punto_venta').select('cliente_id').eq('id', otraRuta.punto_venta_id).single()
  const k3 = await asesor.c.schema('nucleo').from('cliente_contacto').insert({ cliente_id: ajeno.cliente_id, nombre: 'Ajeno' })
  ok(!!k3.error, 'ni agrega contactos a un cliente de otra zona')
  await admin.schema('nucleo').from('cliente').update({ clase: antes.clase }).eq('id', cli.cliente_id)
}

// 3 · La visita y el anaquel: a su nombre, en su zona, idempotente.
{
  const hoy = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)
  const unPunto = [...puntos901][1]
  const idV = crypto.randomUUID()
  const v = { id: idV, punto_venta_id: unPunto, empleado_id: asesor901, zona_id: zona901, fecha: hoy, entrada_en: new Date().toISOString(), resultado: 'visitado', origen: 'demo' }
  const v1 = await asesor.c.schema('comercial').from('visita').insert(v)
  ok(!v1.error, `el asesor registra una visita en su zona ${v1.error?.message ?? ''}`)
  if (!v1.error) creadas.push(['comercial', 'visita', idV])
  const v2 = await asesor.c.schema('comercial').from('visita').upsert(v, { onConflict: 'id', ignoreDuplicates: true })
  const { count } = await admin.schema('comercial').from('visita').select('id', { count: 'exact', head: true }).eq('id', idV)
  ok(!v2.error && count === 1, 'reenviar la misma visita (sin señal) no la duplica')
  const v3 = await asesor.c.schema('comercial').from('visita').insert({ ...v, id: crypto.randomUUID(), punto_venta_id: otraRuta.punto_venta_id })
  ok(!!v3.error, 'no registra visitas en un punto de venta de otra zona')
  const v4 = await asesor.c.schema('comercial').from('visita').insert({ ...v, id: crypto.randomUUID(), empleado_id: idDe('empleado:902') })
  ok(!!v4.error, 'ni a nombre de otro asesor')
  const v5 = await asesor.c.schema('comercial').from('visita').insert({ ...v, id: crypto.randomUUID(), resultado: 'no_visitado' })
  ok(!!v5.error, 'una no visita exige su motivo (K-23)')
  const { data: an, error: ea } = await asesor.c.schema('comercial').from('anaquel').insert({ visita_id: idV, obligatorios: 9, presentes: 7 }).select('id').single()
  ok(!ea && !!an, `y le carga el anaquel ${ea?.message ?? ''}`)
  if (an) {
    const { data: art } = await admin.schema('nucleo').from('articulo').select('id').eq('origen', 'demo').limit(1).single()
    const l1 = await asesor.c.schema('comercial').from('anaquel_linea').insert({ anaquel_id: an.id, articulo_id: art.id, presente: true, frentes: 6, nivel: 'ojos', precio_bs: 1234.5, pmvp_bs: 1300 })
    ok(!l1.error, `una línea del anaquel con precio en Bs y PMVP ${l1.error?.message ?? ''}`)
    const l2 = await asesor.c.schema('comercial').from('anaquel_linea').insert({ anaquel_id: an.id, presente: true })
    ok(!!l2.error, 'una línea sin artículo propio ni de la competencia no entra')
  }
  const { data: vc } = await comercial.c.schema('comercial').from('v_visitas').select('id, asesor, zona').eq('id', idV)
  ok(vc?.length === 1 && vc[0].zona === '901', 'Comercial la ve en la vista de visitas')
  const { data: vl } = await lector.c.schema('comercial').from('visita').select('id').eq('id', idV)
  ok((vl ?? []).length === 0, 'el lector no la ve')
}

// 4 · Las cifras del registro.
{
  const { data: m, error } = await comercial.c.schema('ui').rpc('metricas', { p_claves: ['com_clientes_activos', 'com_puntos_ubicados', 'com_puntos_en_ruta', 'com_zonas_con_asesor'] })
  ok(!error && !!m, `Comercial lee las cuatro cifras ${error?.message ?? ''}`)
  const { error: e2 } = await lector.c.schema('ui').rpc('m_com_clientes_activos')
  ok(!!e2, 'el lector no')
}

for (const [esquema, tabla, id] of creadas.reverse()) await admin.schema(esquema).from(tabla).delete().eq('id', id)
console.log(fallos ? `\n✖ ${fallos} fallaron` : '\n✓ Todo bien')
process.exit(fallos ? 1 : 0)
