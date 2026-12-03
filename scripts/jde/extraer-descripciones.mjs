/**
 * Trae del catálogo de objetos de JD (F9860, «Object Librarian») la descripción oficial de cada tabla del mapa y de las
 * pantallas y vistas que usan las orquestaciones. Es el nombre que le puso quien la creó en JD («Tabla Cobros…»): la
 * única descripción que tienen las tablas propias. El usuario de Db2 no alcanza F9860, así que se lee por el AIS.
 *
 * **Solo lectura**: `consultar()` solo hace BROWSE de F9860 por `/v2/dataservice` (lo mismo que el Data Browser de JD).
 * No ejecuta orquestaciones ni escribe nada. Pide por tandas los nombres que ya están en el mapa, sin recorrer F9860 entero.
 *
 * Necesita JDE_AIS_URL, JDE_AIS_USUARIO, JDE_AIS_CLAVE y JDE_MAPA_DIR en `.env.local`. Lee `JDE_MAPA_DIR/mapa.json` y
 * escribe `objetos_jd.jsonl` en la última extracción; después hay que correr `armar-mapa.mjs`.
 *
 *   node --env-file=.env.local scripts/jde/extraer-descripciones.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const faltan = ['JDE_AIS_URL', 'JDE_AIS_USUARIO', 'JDE_AIS_CLAVE', 'JDE_MAPA_DIR'].filter((v) => !process.env[v])
if (faltan.length) {
  console.error(`Faltan en .env.local: ${faltan.join(', ')}`)
  process.exit(1)
}
const base = process.env.JDE_MAPA_DIR
const rutaMapa = path.join(base, 'mapa.json')
if (!existsSync(rutaMapa)) {
  console.error('Primero arma el mapa (armar-mapa.mjs): de ahí salen los nombres a buscar.')
  process.exit(1)
}
const carpeta = readdirSync(base)
  .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && statSync(path.join(base, d)).isDirectory())
  .sort()
  .pop()
const mapa = JSON.parse(readFileSync(rutaMapa, 'utf8'))

// Los nombres a buscar: todas las tablas y vistas del mapa, más las pantallas y vistas de negocio de las orquestaciones
const nombres = new Set(mapa.tablas.map((t) => t.nombre))
for (const o of mapa.orquestaciones?.lista ?? [])
  for (const p of o.pasos) {
    if (p.tipo === 'pantalla') nombres.add(p.app)
    if (p.tipo === 'lectura') nombres.add(p.objetivo)
  }
const lista = [...nombres].filter((n) => /^[A-Z0-9_$#@]{2,10}$/.test(n))

const AIS = `${process.env.JDE_AIS_URL.replace(/\/$/, '')}/jderest`
const DISPOSITIVO = 'mapa-jde-solo-lectura'
const TANDA = 300

const enviar = (ruta, cuerpo, token) =>
  fetch(`${AIS}${ruta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'jde-AIS-Auth': token, 'jde-AIS-Auth-Device': DISPOSITIVO } : {}) },
    body: JSON.stringify(cuerpo),
  })

/** Lo único que este script consulta: BROWSE de F9860 por nombre de objeto. */
async function consultar(token, objetos) {
  const r = await enviar(
    '/v2/dataservice',
    {
      token,
      deviceName: DISPOSITIVO,
      targetName: 'F9860',
      targetType: 'table',
      dataServiceType: 'BROWSE',
      outputType: 'GRID_DATA',
      maxPageSize: String(objetos.length * 3),
      returnControlIDs: 'F9860.OBNM|F9860.MD|F9860.FUNO|F9860.SY',
      query: { autoFind: true, condition: [{ controlId: 'F9860.OBNM', operator: 'LIST', value: objetos.map((content) => ({ content, specialValueId: 'LITERAL' })) }] },
    },
    token,
  )
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const j = await r.json()
  return j.fs_DATABROWSE_F9860?.data?.gridData?.rowset ?? []
}

const sesion = await enviar('/v2/tokenrequest', { username: process.env.JDE_AIS_USUARIO, password: process.env.JDE_AIS_CLAVE, deviceName: DISPOSITIVO })
const token = (await sesion.json().catch(() => ({}))).userInfo?.token
if (!token) {
  console.error(`No se pudo abrir sesión en el AIS (HTTP ${sesion.status}). No se reintenta, para no bloquear el usuario.`)
  process.exit(1)
}
const filas = []
try {
  for (let i = 0; i < lista.length; i += TANDA) {
    const tanda = await consultar(token, lista.slice(i, i + TANDA))
    for (const f of tanda) filas.push({ OBNM: f.F9860_OBNM?.trim(), MD: f.F9860_MD?.trim(), FUNO: f.F9860_FUNO?.trim(), SY: f.F9860_SY?.trim() })
    process.stdout.write(`\r${Math.min(i + TANDA, lista.length)} de ${lista.length} nombres · ${filas.length} objetos`)
  }
} finally {
  await enviar('/v2/tokenrequest/logout', { token }, token).catch(() => {})
}
const destino = path.join(base, carpeta, 'objetos_jd.jsonl')
writeFileSync(destino, filas.map((f) => JSON.stringify(f)).join('\n') + '\n')
console.log(`\n✓ ${destino} · sesión cerrada`)
