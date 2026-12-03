// Repetir un día del asistente en PRUEBAS (PEN-15515) · paso 2 de 3: repetir, turno por turno, con cuentas de prueba.
//
// Toma lo que dejó `extraer.mjs` y repite cada chat en PRUEBAS con el motor del repositorio que se indique: mismo
// modelo, esfuerzo, modo, archivos y mensajes, y las mismas pausas entre mensajes (la pausa decide si la caché sigue
// viva). Mide el gasto de cada turno y de cada vuelta (`asistente.turno_vuelta`) y guarda la respuesta para comparar.
// Nunca toca producción ni a un usuario real:
//  · una cuenta ficticia por chat y por corrida (`medicion.<etiqueta>.<chat8>@plataforma.local`), con la memoria vacía:
//    con una sola cuenta, la memoria y `buscar_en_mis_chats` filtraban lo de una corrida a la otra;
//  · pausas: hasta 5 min, la real; de 5 a 60 min, 5,5 min (vence la caché de 5 min y sigue la de 1 h, como en la
//    realidad); más de 60 min, también 5,5 min pero el turno queda marcado «largo» (en la realidad vencen las dos).
//
// Uso:
//   node --env-file=.env.local scripts/asistente/repetir-dia/repetir.mjs --etiqueta base [--datos <carpeta>]
//        [--ticket PEN-xxxx] [--motor <otro checkout del repo>] [--chats 4f7b,65e8] [--sin-pausa]
//   node --env-file=.env.local scripts/asistente/repetir-dia/repetir.mjs --limpiar [--etiqueta base] [--borrar-datos --ticket PEN-xxxx]
//
// `--motor` sirve para medir otra rama sin cambiar de rama: apunta a la carpeta de su checkout.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'

const argv = process.argv.slice(2)
const opc = (n, d = null) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d)
const TICKET = opc('--ticket', 'PEN-15515')
const DATOS = path.resolve(opc('--datos') ?? path.join(os.tmpdir(), 'iberia-repetir', TICKET))
const MOTOR = path.resolve(opc('--motor', '.'))
const ETIQUETA = opc('--etiqueta', argv.includes('--limpiar') ? null : 'base')
const SOLO = opc('--chats')?.split(',')
const SIN_PAUSA = argv.includes('--sin-pausa')

// 🔴 Todo contra PRUEBAS: el motor lee estas variables.
const PROD = process.env.NEXT_PUBLIC_SUPABASE_URL
if (!process.env.SUPABASE_PRUEBAS_URL || process.env.SUPABASE_PRUEBAS_URL === PROD) throw new Error('Falta SUPABASE_PRUEBAS_URL o apunta a producción')
process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.SUPABASE_PRUEBAS_URL
process.env.SUPABASE_SECRET_KEY = process.env.SUPABASE_PRUEBAS_SECRET_KEY
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
process.env.ASISTENTE_EJECUTOR = 'local'

const require = createRequire(path.join(MOTOR, 'package.json'))
const { createClient } = require('@supabase/supabase-js')
const db = createClient(process.env.SUPABASE_PRUEBAS_URL, process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })
const A = db.schema('asistente')
const esMedicion = (correo, etiqueta) => new RegExp(`^medicion\\.${etiqueta ? etiqueta.replace(/[^\w-]/g, '') : '[\\w-]+'}\\.[0-9a-f]{8}@plataforma\\.local$`).test(correo ?? '')

if (argv.includes('--limpiar')) {
  // Borra las cuentas de medición (de una etiqueta o todas) con sus chats, archivos y memoria; y, si se pide, los datos del cliente.
  const { data: l } = await db.auth.admin.listUsers({ perPage: 1000 })
  for (const u of (l?.users ?? []).filter((x) => esMedicion(x.email, ETIQUETA))) {
    const { data: arch } = await A.from('archivo').select('ruta, bucket').eq('dueno', u.id)
    const rutas = (arch ?? []).filter((a) => (a.bucket ?? 'asistente') === 'asistente' && a.ruta).map((a) => a.ruta)
    for (let i = 0; i < rutas.length; i += 100) await db.storage.from('asistente').remove(rutas.slice(i, i + 100))
    await A.from('chat').delete().eq('dueno', u.id)
    await A.from('archivo').delete().eq('dueno', u.id)
    await A.from('memoria').delete().eq('dueno', u.id)
    await A.from('politica_usuario').delete().eq('perfil_id', u.id)
    const { error } = await db.auth.admin.deleteUser(u.id)
    console.log(u.email, error ? `ERROR ${error.message}` : 'borrada')
  }
  if (argv.includes('--borrar-datos') && fs.existsSync(DATOS)) {
    fs.rmSync(DATOS, { recursive: true, force: true })
    console.log('borrados los datos del cliente en', DATOS)
  }
  process.exit(0)
}

const { createJiti } = require('jiti')
const jiti = createJiti(path.join(MOTOR, 'package.json'), { interopDefault: true })
const { ejecutarTurno } = await jiti.import(path.join(MOTOR, 'lib/asistente/motor/ejecutor.ts'))

// La cuenta de medición (ficticia), con el asistente habilitado y sin topes que la frenen.
async function cuenta(correo) {
  const { data: lista } = await db.auth.admin.listUsers({ perPage: 1000 })
  let u = lista?.users?.find((x) => x.email === correo)
  if (!u) {
    const { data, error } = await db.auth.admin.createUser({ email: correo, email_confirm: true, user_metadata: { nombre_completo: 'Medición de consumo', rol_clave: 'administrador', organizacion: 'boosty' } })
    if (error) throw error
    u = data.user
  }
  const { data: rol } = await db.from('roles').select('id').eq('clave', 'administrador').single()
  await db.from('profiles').update({ rol_id: rol.id, activo: true, nombre_completo: 'Medición de consumo' }).eq('id', u.id)
  const { error } = await A.from('politica_usuario').upsert({ perfil_id: u.id, habilitado: true, tope_diario_usd: 1000, tope_mensual_usd: 5000, ventanas_por_dia: 1, nota: `${TICKET}: cuenta de medición` })
  if (error) throw error
  await A.from('memoria').delete().eq('dueno', u.id)
  return u.id
}

const prod = JSON.parse(fs.readFileSync(path.join(DATOS, 'produccion.json'), 'utf8'))
const CORTE = opc('--desde', prod.desde ?? '1970-01-01T00:00:00Z')
const limpio = (n) => n.normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(-120) || 'archivo'

async function repetirChat(c) {
  const corto = c.chat.id.slice(0, 8)
  const yo = await cuenta(`medicion.${ETIQUETA}.${corto}@plataforma.local`)
  const chatId = crypto.randomUUID()
  {
    const { error } = await A.from('chat').insert({ id: chatId, dueno: yo, titulo: `[${TICKET} ${ETIQUETA}] ${c.chat.titulo}`.slice(0, 200) })
    if (error) throw error
  }
  // Archivos subidos: mismo contenido, otro dueño y otra ruta.
  const mapa = new Map()
  for (const a of c.archivos.filter((x) => x.origen === 'subido' && x.estado === 'listo')) {
    const local = path.join(DATOS, 'archivos', a.id)
    if (!fs.existsSync(local)) continue
    const id = crypto.randomUUID()
    const ruta = `${yo}/${chatId}/${id}-${limpio(a.nombre)}`
    const { error: eu } = await db.storage.from('asistente').upload(ruta, fs.readFileSync(local), { contentType: a.mime, upsert: true })
    if (eu) throw new Error(`subida: ${eu.message}`)
    const { error } = await A.from('archivo').insert({ id, dueno: yo, chat_id: null, origen: 'subido', estado: 'listo', nombre: a.nombre, mime: a.mime, bytes: a.bytes, ruta, bucket: 'asistente' })
    if (error) throw error
    mapa.set(a.id, id)
  }
  const turnoProd = new Map(c.turnos.map((t) => [t.id, t]))
  const previos = c.mensajes.filter((m) => m.creado_en < CORTE)
  const hoy = c.mensajes.filter((m) => m.creado_en >= CORTE && m.rol === 'usuario')
  // Lo anterior al corte se siembra como historia (sin correr), y sus adjuntos se montan con el primer mensaje repetido.
  const adjuntosPrevios = []
  for (const m of previos) {
    const adj = (m.adjuntos ?? []).map((x) => mapa.get(x)).filter(Boolean)
    if (m.rol === 'usuario') adjuntosPrevios.push(...adj)
    const mid = crypto.randomUUID()
    const { error } = await A.from('mensaje').insert({ id: mid, chat_id: chatId, rol: m.rol, autor: m.rol === 'usuario' ? yo : null, texto: m.texto, adjuntos: adj, bloques: m.bloques ?? [], creado_en: m.creado_en })
    if (error) throw error
    if (adj.length) await A.from('archivo').update({ chat_id: chatId, mensaje_id: mid }).in('id', adj)
  }
  const filas = []
  let finPrevioProd = null
  for (const [i, m] of hoy.entries()) {
    const tp = turnoProd.get(m.turno_id) ?? {}
    let pausa = null
    if (finPrevioProd && !SIN_PAUSA) {
      const idle = (Date.parse(m.creado_en) - finPrevioProd) / 60000
      pausa = idle <= 5 ? { min: Math.max(0, idle), tipo: 'corta' } : idle <= 60 ? { min: 5.5, tipo: 'media' } : { min: 5.5, tipo: 'largo' }
      await new Promise((r) => setTimeout(r, pausa.min * 60000))
      pausa.real_min = Math.round(idle * 10) / 10
    }
    finPrevioProd = Date.parse(m.creado_en) + (tp.duracion_ms ?? 0)
    const adjuntos = [...new Set([...(i === 0 ? adjuntosPrevios : []), ...(m.adjuntos ?? []).map((x) => mapa.get(x)).filter(Boolean)])]
    const turnoId = crypto.randomUUID()
    const mensajeId = crypto.randomUUID()
    {
      const { error } = await A.from('turno').insert({ id: turnoId, chat_id: chatId, solicitante: yo, motor: 'anthropic', modelo: tp.modelo ?? 'claude-sonnet-5-5', esfuerzo: tp.esfuerzo ?? 'medium', modo: tp.modo ?? 'normal' })
      if (error) throw error
    }
    {
      const { error } = await A.from('mensaje').insert({ id: mensajeId, chat_id: chatId, turno_id: turnoId, rol: 'usuario', autor: yo, texto: m.texto, adjuntos, bloques: [] })
      if (error) throw error
    }
    // Como la app: el adjunto entra al chat cuando se manda.
    if (adjuntos.length) await A.from('archivo').update({ chat_id: chatId, mensaje_id: mensajeId }).in('id', adjuntos)
    const t0 = Date.now()
    await ejecutarTurno(turnoId, { token: null })
    const { data: t } = await A.from('turno').select('*').eq('id', turnoId).single()
    const { data: resp } = await A.from('mensaje').select('texto, bloques').eq('turno_id', turnoId).eq('rol', 'asistente').maybeSingle()
    const { data: vueltas } = await A.from('turno_vuelta').select('tramo, n, parada, entrada, cache_lee, cache_escribe_5m, cache_escribe_1h, salida, razonamiento, codigo, pasos, compactaciones, ms, costo_usd, cortada').eq('turno_id', turnoId).order('tramo').order('n')
    const respProd = c.mensajes.find((x) => x.rol === 'asistente' && x.turno_id === m.turno_id)
    const generados = (resp?.bloques ?? []).filter((b) => b.tipo === 'archivo' || b.tipo === 'artefacto').map((b) => b.nombre ?? b.titulo)
    const fila = {
      n: i + 1,
      hora_prod: m.creado_en.slice(11, 16),
      modelo: t.modelo,
      pausa,
      prod: { usd: Number(tp.costo_usd ?? 0), sal: tp.tokens_salida, cl: tp.tokens_cache_lee, ce: tp.tokens_cache_escribe, ent: tp.tokens_entrada, seg: Math.round((tp.duracion_ms ?? 0) / 1000), estado: tp.estado },
      rep: { usd: Number(t.costo_usd ?? 0), sal: t.tokens_salida, cl: t.tokens_cache_lee, ce: t.tokens_cache_escribe, ent: t.tokens_entrada, seg: Math.round((Date.now() - t0) / 1000), estado: t.estado, error: t.error },
      vueltas: vueltas ?? [],
      generados,
      texto_prod: respProd?.texto ?? null,
      texto_rep: resp?.texto ?? null,
    }
    filas.push(fila)
    console.log(`${corto} #${fila.n} ${fila.hora_prod} prod US$ ${fila.prod.usd.toFixed(3)} · ${ETIQUETA} US$ ${fila.rep.usd.toFixed(3)} (${fila.rep.estado}, ${fila.rep.seg} s, ${fila.vueltas.length} vueltas)`)
    fs.writeFileSync(path.join(DATOS, `resultado-${ETIQUETA}-${corto}.json`), JSON.stringify({ chat_prod: c.chat.id, chat_pruebas: chatId, filas }, null, 1))
  }
  const suma = (k) => filas.reduce((s, f) => s + f[k].usd, 0)
  console.log(`== ${corto}: prod US$ ${suma('prod').toFixed(2)} · ${ETIQUETA} US$ ${suma('rep').toFixed(2)}`)
  return { corto, prod: suma('prod'), rep: suma('rep') }
}

const chats = prod.chats.filter((c) => !SOLO || SOLO.some((s) => c.chat.id.startsWith(s)))
const r = await Promise.all(
  chats.map((c) =>
    repetirChat(c).catch((e) => {
      console.error('✖', c.chat.id.slice(0, 8), e)
      return { corto: c.chat.id.slice(0, 8), prod: 0, rep: 0, error: String(e) }
    })
  )
)
console.log('TOTAL', ETIQUETA, JSON.stringify(r), 'prod', r.reduce((s, x) => s + x.prod, 0).toFixed(2), 'rep', r.reduce((s, x) => s + x.rep, 0).toFixed(2))
process.exit(0)
