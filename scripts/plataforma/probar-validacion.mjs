/**
 * La validación grabada (sgc.validacion_*, bucket `validaciones`) contra el proyecto de PRUEBAS, por la API, sin
 * navegador. Lo del navegador (3 horas con micrófono simulado) está en `probar-validacion-larga.mjs`.
 *
 *   node --env-file=.env.local scripts/plataforma/probar-validacion.mjs
 *
 * Comprueba: sin consentimiento no se graba; quien no edita procesos no inicia, no sube, no lee; otra persona no
 * escribe en una sesión ajena; una parte solo se anota si ya está en Storage; el crudo no se sobrescribe ni se
 * borra; «completa» solo con todas las partes seguidas; un tramo huérfano se cierra y el hueco queda a la vista;
 * cerrada la sesión, no se sube nada más. Las sesiones de prueba quedan (el crudo es inmutable) con la nota
 * «prueba automática».
 */
import { createClient } from '@supabase/supabase-js'

const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
const PUB = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
const SECRETO = process.env.SUPABASE_PRUEBAS_SECRET_KEY
if (!URL_SUPA || !SECRETO || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Faltan las SUPABASE_PRUEBAS_* (o apuntan a producción)')
const admin = createClient(URL_SUPA, SECRETO, { auth: { persistSession: false } })

let fallos = 0
const ok = (cond, texto, extra) => {
  console.log(`${cond ? '✓' : '✖'} ${texto}${!cond && extra ? ` — ${extra}` : ''}`)
  if (!cond) fallos++
}

async function clienteDe(email) {
  const anon = createClient(URL_SUPA, PUB, { auth: { persistSession: false } })
  const { data: enlace, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw new Error(`${email}: ${error.message}`)
  const { data, error: e2 } = await anon.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: 'magiclink' })
  if (e2) throw new Error(`${email}: ${e2.message}`)
  return createClient(URL_SUPA, PUB, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${data.session.access_token}` } } })
}

const yo = await clienteDe('admin.pruebas@plataforma.local')
const otro = await clienteDe('admin.iberia.pruebas@plataforma.local')
const lector = await clienteDe('lector.pruebas@plataforma.local')
const sgc = (c) => c.schema('sgc')
const parte = (n) => new Blob([new Uint8Array(1000 + n).fill(n % 251)], { type: 'audio/webm' })
const subir = (c, ruta, n, opciones = {}) => c.storage.from('validaciones').upload(ruta, parte(n), { contentType: 'audio/webm', upsert: false, ...opciones })

const { data: proc } = await admin.schema('sgc').from('proceso').select('ref, nombre').is('escenario_id', null).eq('estado', 'vigente').gt('nivel', 0).limit(1).single()
ok(!!proc, `hay un proceso vigente para probar (${proc?.nombre})`)
const PERSONAS = [{ nombre: 'Dueño de prueba', cargo: 'Gerente', rol: 'dueno', consiente: true }]

// ── Iniciar ──
{
  const { error } = await sgc(lector).rpc('iniciar_validacion', { p_ref: proc.ref, p_participantes: PERSONAS, p_consentimiento: 'x', p_mime: 'audio/webm' })
  ok(!!error, 'quien no edita procesos no inicia una sesión', error?.message)
  const { error: e2 } = await sgc(yo).rpc('iniciar_validacion', { p_ref: proc.ref, p_participantes: [{ nombre: 'Sin permiso', consiente: false }], p_consentimiento: 'x', p_mime: 'audio/webm' })
  ok(/consentimiento/.test(e2?.message ?? ''), 'sin consentimiento no se graba', e2?.message)
  const { error: e3 } = await sgc(yo).rpc('iniciar_validacion', { p_ref: proc.ref, p_participantes: [], p_consentimiento: 'x', p_mime: 'audio/webm' })
  ok(!!e3, 'sin participantes no se graba')
}
const { data: S, error: eS } = await sgc(yo).rpc('iniciar_validacion', { p_ref: proc.ref, p_participantes: PERSONAS, p_consentimiento: 'Prueba automática', p_mime: 'audio/webm;codecs=opus', p_dispositivo: 'probar-validacion.mjs' })
ok(!!S && !eS, 'quien edita procesos inicia la sesión', eS?.message)
await admin.schema('sgc').from('validacion_sesion').update({ nota: 'prueba automática' }).eq('id', S)
const { data: T1 } = await sgc(yo).rpc('abrir_tramo', { p_sesion: S, p_inicio_ms: 0, p_mime: 'audio/webm;codecs=opus' })
ok(T1 === 1, 'el primer tramo es el 1')

// ── Partes ──
{
  const { error } = await sgc(yo).rpc('registrar_parte', { p_sesion: S, p_tramo: 1, p_indice: 0 })
  ok(/todavía no está/.test(error?.message ?? ''), 'una parte no se anota si no está en Storage', error?.message)
  for (const i of [0, 1, 2]) {
    const { error: eu } = await subir(yo, `${S}/1-${i}.webm`, i)
    ok(!eu, `sube la parte 1-${i}`, eu?.message)
    const { data: b, error: er } = await sgc(yo).rpc('registrar_parte', { p_sesion: S, p_tramo: 1, p_indice: i })
    ok(!er && b === 1000 + i, `anota la parte 1-${i} con su tamaño real (${b} bytes)`, er?.message)
  }
  const { error: dup } = await subir(yo, `${S}/1-0.webm`, 99)
  ok(!!dup, 'la misma parte no se sube dos veces (409)', dup?.message)
  const { error: up } = await subir(yo, `${S}/1-0.webm`, 99, { upsert: true })
  ok(!!up, 'el crudo no se sobrescribe (sin upsert)', up?.message)
  const { data: dl } = await admin.storage.from('validaciones').download(`${S}/1-0.webm`)
  ok(dl?.size === 1000, 'la parte 1-0 sigue siendo la original')
  const { data: borradas } = await yo.storage.from('validaciones').remove([`${S}/1-1.webm`])
  const { data: sigue } = await admin.storage.from('validaciones').download(`${S}/1-1.webm`)
  ok(!borradas?.length && !!sigue, 'el crudo no se borra')
  const { error: dobleReg } = await sgc(yo).rpc('registrar_parte', { p_sesion: S, p_tramo: 1, p_indice: 0 })
  ok(!dobleReg, 'anotar dos veces la misma parte no falla (reintento)')
  const { error: mal } = await subir(yo, `${S}/../x.webm`, 1)
  ok(!!mal, 'una ruta que no es <sesión>/<tramo>-<índice> se rechaza')
  const { error: malTipo } = await yo.storage.from('validaciones').upload(`${S}/1-50.webm`, new Blob(['hola']), { contentType: 'text/plain' })
  ok(!!malTipo, 'solo se aceptan audios')
}

// ── Ajenos ──
{
  const { error } = await subir(lector, `${S}/1-3.webm`, 3)
  ok(!!error, 'quien no edita procesos no sube partes')
  const { data: ver } = await sgc(lector).from('validacion_sesion').select('id').eq('id', S)
  ok(!ver?.length, 'quien no edita procesos no ve la sesión')
  const { data: firmada } = await lector.storage.from('validaciones').createSignedUrl(`${S}/1-0.webm`, 60)
  ok(!firmada?.signedUrl, 'quien no edita procesos no escucha el audio')
  const { error: e2 } = await subir(otro, `${S}/1-3.webm`, 3)
  ok(!!e2, 'otra persona no sube partes a una sesión ajena')
  const { error: e3 } = await sgc(otro).rpc('registrar_parte', { p_sesion: S, p_tramo: 1, p_indice: 0 })
  ok(!!e3, 'otra persona no anota partes en una sesión ajena', e3?.message)
  const { error: e4 } = await sgc(otro).rpc('terminar_validacion', { p_sesion: S })
  ok(!!e4, 'otra persona no termina una sesión ajena')
  const { error: e5 } = await sgc(yo).from('validacion_sesion').update({ estado: 'completa' }).eq('id', S).select()
  const { data: est } = await admin.schema('sgc').from('validacion_sesion').select('estado').eq('id', S).single()
  ok(est.estado === 'grabando', 'la sesión no se edita a mano (solo por las funciones)', e5?.message)
}

// ── Marcas y cierre ──
{
  const { error } = await sgc(yo).rpc('marcar_seccion', { p_sesion: S, p_seccion: 'objetivo', p_t_ms: 12000, p_estado: 'cambia', p_nota: 'Medir en días, no en semanas' })
  ok(!error, 'se marca una sección mientras se graba', error?.message)
  await sgc(yo).rpc('cerrar_tramo', { p_sesion: S, p_tramo: 1, p_partes_total: 4, p_duracion_ms: 60000 })
  const { data: r1 } = await sgc(yo).rpc('terminar_validacion', { p_sesion: S })
  ok(r1?.estado === 'guardando' && JSON.stringify(r1.faltan?.[0]?.faltan) === '[3]', 'con una parte sin llegar no queda «completa» y dice cuál falta', JSON.stringify(r1))
  await subir(yo, `${S}/1-3.webm`, 3)
  await sgc(yo).rpc('registrar_parte', { p_sesion: S, p_tramo: 1, p_indice: 3 })
  const { data: r2 } = await sgc(yo).rpc('terminar_validacion', { p_sesion: S })
  ok(r2?.estado === 'completa' && r2.partes === 4 && r2.bytes === 4006, 'con todas las partes queda «completa» (4 partes, 4006 bytes)', JSON.stringify(r2))
  const { error: tarde } = await subir(yo, `${S}/1-4.webm`, 4)
  ok(!!tarde, 'cerrada la sesión no se sube nada más')
  const { error: marcaTarde } = await sgc(yo).rpc('marcar_seccion', { p_sesion: S, p_seccion: 'alcance', p_t_ms: 1, p_estado: 'confirma' })
  ok(!!marcaTarde, 'cerrada la sesión no se marca nada más')
}

// ── Tramo huérfano (la pestaña se cayó) y cierre forzado ──
{
  const { data: S2 } = await sgc(yo).rpc('iniciar_validacion', { p_ref: proc.ref, p_participantes: PERSONAS, p_consentimiento: 'Prueba automática', p_mime: 'audio/webm' })
  await admin.schema('sgc').from('validacion_sesion').update({ nota: 'prueba automática' }).eq('id', S2)
  await sgc(yo).rpc('abrir_tramo', { p_sesion: S2, p_inicio_ms: 0, p_mime: 'audio/webm' })
  for (const i of [0, 2]) { await subir(yo, `${S2}/1-${i}.webm`, i); await sgc(yo).rpc('registrar_parte', { p_sesion: S2, p_tramo: 1, p_indice: i }) }
  const { data: T2 } = await sgc(yo).rpc('abrir_tramo', { p_sesion: S2, p_inicio_ms: 600000, p_mime: 'audio/webm' })
  ok(T2 === 2, 'retomar abre el tramo 2')
  const { data: t1 } = await admin.schema('sgc').from('validacion_tramo').select('partes_total, motivo_cierre').eq('sesion_id', S2).eq('numero', 1).single()
  ok(t1.partes_total === 3 && t1.motivo_cierre === 'retomada', 'el tramo huérfano se cerró con el mayor índice + 1 (3)', JSON.stringify(t1))
  await subir(yo, `${S2}/2-0.webm`, 0); await sgc(yo).rpc('registrar_parte', { p_sesion: S2, p_tramo: 2, p_indice: 0 })
  await sgc(yo).rpc('cerrar_tramo', { p_sesion: S2, p_tramo: 2, p_partes_total: 1, p_duracion_ms: 15000 })
  const { data: r } = await sgc(yo).rpc('terminar_validacion', { p_sesion: S2 })
  ok(r?.estado === 'guardando' && JSON.stringify(r.faltan?.[0]?.faltan) === '[1]', 'el hueco del tramo 1 queda a la vista', JSON.stringify(r))
  const { data: rf } = await sgc(yo).rpc('terminar_validacion', { p_sesion: S2, p_forzar: true })
  ok(rf?.estado === 'incompleta', 'forzado, queda «incompleta» con lo que faltó')
  const { data: guardada } = await admin.schema('sgc').from('validacion_sesion').select('faltantes, partes').eq('id', S2).single()
  ok(guardada.partes === 3 && JSON.stringify(guardada.faltantes).includes('[1]'), 'la sesión guarda la lista de lo que faltó')
}

// ── Preguntas ──
{
  const { error } = await sgc(lector).from('pregunta_proceso').upsert({ proceso_ref: proc.ref, seccion: 'objetivo', pregunta: 'x', origen: 'manual' })
  ok(!!error, 'quien no edita procesos no escribe preguntas')
  const { data: base } = await sgc(lector).from('pregunta_base').select('seccion')
  ok(base?.length === 16, 'hay 16 preguntas base (15 secciones y el flujo)', String(base?.length))
  const { error: e2 } = await sgc(yo).from('pregunta_proceso').upsert({ proceso_ref: proc.ref, seccion: 'objetivo', pregunta: '¿Prueba?', origen: 'manual' }, { onConflict: 'proceso_ref,seccion' })
  ok(!e2, 'quien edita procesos escribe la pregunta específica', e2?.message)
  await sgc(yo).from('pregunta_proceso').delete().eq('proceso_ref', proc.ref).eq('seccion', 'objetivo')
}

console.log(fallos ? `\n✖ ${fallos} fallo(s)` : '\n✓ todo bien')
process.exit(fallos ? 1 : 0)
