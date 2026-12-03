// Repetir un día del asistente en PRUEBAS (PEN-15515) · paso 1 de 3: extraer de PRODUCCIÓN, solo lectura.
//
// Lee los mensajes SOLO por `asistente.leer_para_soporte(chat, motivo, ticket)` (queda registrado con el ticket), y con
// la clave de servicio las cifras de los turnos y los archivos subidos. Todo va a una carpeta TEMPORAL fuera del
// repositorio: es material del cliente y se borra al terminar (`repetir.mjs --limpiar --borrar-datos`).
//
// Uso:
//   node --env-file=.env.local scripts/asistente/repetir-dia/extraer.mjs \
//     --chats <id>,<id> --ticket PEN-xxxx --motivo "<para qué>" --como <correo de una cuenta del equipo Boosty> \
//     [--desde 2026-12-02T04:00:00Z] [--datos <carpeta>]
//
// `--desde` es el corte: lo anterior se siembra como historia y lo posterior se repite (medianoche de Caracas = 04:00Z).
// Sin `--datos`, la carpeta es <temporal del sistema>/iberia-repetir/<ticket>.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const opc = (n, d = null) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d)
const CHATS = (opc('--chats') ?? '').split(',').map((x) => x.trim()).filter(Boolean)
const TICKET = opc('--ticket')
const MOTIVO = opc('--motivo')
const COMO = opc('--como')
const DESDE = opc('--desde')
if (!CHATS.length || !TICKET || !MOTIVO || !COMO) {
  console.error('Faltan --chats, --ticket, --motivo o --como (ver el encabezado).')
  process.exit(1)
}
const DATOS = path.resolve(opc('--datos') ?? path.join(os.tmpdir(), 'iberia-repetir', TICKET))

const URL_SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const admin = createClient(URL_SUPA, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const anon = createClient(URL_SUPA, PUB, { auth: { persistSession: false } })

// Sesión de la cuenta del equipo de Boosty, acuñada con la clave de servicio: `leer_para_soporte` exige es_equipo_boosty().
const { data: enlace, error: e1 } = await admin.auth.admin.generateLink({ type: 'magiclink', email: COMO })
if (e1) throw e1
const { data: v, error: e2 } = await anon.auth.verifyOtp({ token_hash: enlace.properties.hashed_token, type: 'magiclink' })
if (e2) throw e2
const yo = createClient(URL_SUPA, PUB, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${v.session.access_token}` } } })

const salida = { extraido_en: new Date().toISOString(), ticket: TICKET, desde: DESDE, chats: [] }
fs.mkdirSync(path.join(DATOS, 'archivos'), { recursive: true })
try {
  for (const chatId of CHATS) {
    const { data: mensajes, error } = await yo.schema('asistente').rpc('leer_para_soporte', { p_chat: chatId, p_motivo: MOTIVO, p_ticket: TICKET })
    if (error) throw new Error(`${chatId}: ${error.message}`)
    const { data: chat } = await admin.schema('asistente').from('chat').select('id, titulo, proyecto_id, creado_en').eq('id', chatId).single()
    const { data: turnos } = await admin
      .schema('asistente')
      .from('turno')
      .select('id, estado, motor, modelo, esfuerzo, modo, tokens_entrada, tokens_salida, tokens_cache_lee, tokens_cache_escribe, busquedas, costo_usd, duracion_ms, creado_en, error, categoria')
      .eq('chat_id', chatId)
      .order('creado_en')
    const { data: archivos } = await admin.schema('asistente').from('archivo').select('id, origen, estado, nombre, mime, bytes, ruta, bucket, mensaje_id, creado_en').eq('chat_id', chatId).order('creado_en')
    for (const a of archivos ?? []) {
      if (a.origen !== 'subido' || a.estado !== 'listo') continue
      const destino = path.join(DATOS, 'archivos', a.id)
      if (fs.existsSync(destino)) continue
      const { data, error: eb } = await admin.storage.from(a.bucket || 'asistente').download(a.ruta)
      if (eb) {
        console.error('no se bajó un archivo:', eb.message)
        continue
      }
      fs.writeFileSync(destino, Buffer.from(await data.arrayBuffer()))
    }
    salida.chats.push({ chat, mensajes, turnos, archivos })
    console.log(chatId.slice(0, 8), '·', mensajes.length, 'mensajes ·', turnos.length, 'turnos ·', (archivos ?? []).filter((a) => a.origen === 'subido').length, 'subidos')
  }
  fs.writeFileSync(path.join(DATOS, 'produccion.json'), JSON.stringify(salida, null, 1))
  console.log('listo en', DATOS, '(material del cliente: bórralo al terminar)')
} finally {
  await admin.auth.admin.signOut(v.session.access_token).catch(() => {})
}
