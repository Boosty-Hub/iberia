/**
 * Lee las orquestaciones de JD Edwards del Orchestrator (AIS) **en solo lectura** y guarda la definición de cada
 * pieza (orquestación, solicitud de servicio, regla) para que `armar-mapa.mjs` las cruce con las tablas.
 *
 * Usa las mismas llamadas que hace el Orchestrator Studio cuando alguien abre una orquestación para verla
 * (`/jderest/studio/udo/getList/ORCH` y `/jderest/studio/udo/getSingle/<tipo>/<objeto>`). **Nunca ejecuta una
 * orquestación** ni llama a guardar, reservar, publicar o borrar: `leer()` solo deja pasar las rutas de `PERMITIDAS`.
 *
 * Necesita en `.env.local` (nunca en el repositorio): JDE_AIS_URL (http://servidor:puerto), JDE_AIS_USUARIO,
 * JDE_AIS_CLAVE. Escribe en `JDE_MAPA_DIR/AAAA-MM-DD/orquestaciones/` (o `JDE_SALIDA`), fuera del repo.
 *
 *   node --env-file=.env.local scripts/jde/extraer-orquestaciones.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const faltan = ['JDE_AIS_URL', 'JDE_AIS_USUARIO', 'JDE_AIS_CLAVE'].filter((v) => !process.env[v])
if (faltan.length) {
  console.error(`Faltan en .env.local: ${faltan.join(', ')}`)
  process.exit(1)
}
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hoy = new Date().toLocaleDateString('sv-SE', {
  timeZone: 'America/Caracas',
})
const base = process.env.JDE_SALIDA ?? path.join(process.env.JDE_MAPA_DIR ?? path.join(RAIZ, '..', 'JDE_DB2_mapa'), hoy)
const SALIDA = path.join(path.resolve(base), 'orquestaciones')
if (SALIDA.startsWith(RAIZ + path.sep)) {
  console.error('La salida no puede quedar dentro del repositorio (es público).')
  process.exit(1)
}
mkdirSync(SALIDA, { recursive: true })

const AIS = `${process.env.JDE_AIS_URL.replace(/\/$/, '')}/jderest`
const DISPOSITIVO = 'mapa-jde-solo-lectura'
/** Lo único que este script puede pedir. Todo es lectura. */
const PERMITIDAS = [/^\/studio\/udo\/getList\/ORCH$/, /^\/studio\/udo\/getSingle\/(ORCH|SREQ|RULE|XREF|WLST)\/[A-Z0-9_]+$/]
/** El prefijo del objeto dice su tipo de UDO. */
const TIPO_POR_PREFIJO = {
  ORC: 'ORCH',
  SRE: 'SREQ',
  RUL: 'RULE',
  XRF: 'XREF',
  WHL: 'WLST',
}

let token = null
async function leer(ruta) {
  if (!PERMITIDAS.some((p) => p.test(ruta))) throw new Error(`Ruta no permitida (solo lectura): ${ruta}`)
  const r = await fetch(`${AIS}${ruta}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'jde-AIS-Auth': token,
      'jde-AIS-Auth-Device': DISPOSITIVO,
    },
    body: '{}',
  })
  if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status}`)
  const t = await r.text()
  return t === 'null' || !t ? null : JSON.parse(t)
}

/** Los objetos que usa un paso (y sus acciones si/no, que pueden anidar más pasos). */
function objetosDe(pasos, acumulado = []) {
  for (const p of pasos ?? []) {
    if (p.omwObjectName)
      acumulado.push({
        omw: p.omwObjectName,
        nombre: p.name,
        tipo: p.type,
        subtipo: p.subType,
      })
    objetosDe(p.trueActions, acumulado)
    objetosDe(p.falseActions, acumulado)
    objetosDe(p.actions, acumulado)
    objetosDe(p.iterationSteps ?? p.steps, acumulado)
  }
  return acumulado
}

const inicio = new Date()
const sesion = await fetch(`${AIS}/v2/tokenrequest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: process.env.JDE_AIS_USUARIO,
    password: process.env.JDE_AIS_CLAVE,
    deviceName: DISPOSITIVO,
  }),
})
const info = await sesion.json().catch(() => ({}))
token = info.userInfo?.token
if (!token) {
  console.error(`No se pudo abrir sesión en el AIS (HTTP ${sesion.status}). No se reintenta, para no bloquear el usuario.`)
  process.exit(1)
}
console.log(`Sesión en ${process.env.JDE_AIS_URL} · entorno ${info.environment} · solo lectura`)

const resumen = {
  inicio: inicio.toISOString(),
  servidor: process.env.JDE_AIS_URL,
  entorno: info.environment,
  orquestaciones: 0,
  piezas: 0,
  errores: [],
}
try {
  const lista = (await leer('/studio/udo/getList/ORCH')) ?? []
  writeFileSync(path.join(SALIDA, '_lista.json'), JSON.stringify(lista, null, 1))
  const vistos = new Set()
  const pendientes = lista.map((o) => ({
    omw: o.omwObjectName,
    nombre: o.name,
  }))
  while (pendientes.length) {
    const { omw, nombre } = pendientes.shift()
    if (!omw || vistos.has(omw)) continue
    vistos.add(omw)
    const tipo = TIPO_POR_PREFIJO[omw.slice(0, 3)]
    if (!tipo) {
      resumen.errores.push({ omw, nombre, error: 'tipo desconocido' })
      continue
    }
    try {
      const pieza = await leer(`/studio/udo/getSingle/${tipo}/${omw}`)
      if (!pieza) {
        resumen.errores.push({
          omw,
          nombre,
          error: 'vacío (sin permiso o no existe)',
        })
        continue
      }
      const meta = typeof pieza.metaData === 'string' ? JSON.parse(pieza.metaData) : pieza.metaData
      // Lo que el Studio usa para editar (guardar, reservar…) no hace falta: solo la definición
      const limpio = {
        tipo,
        omw,
        nombre: pieza.name,
        descripcion: pieza.description,
        producto: pieza.prodCode,
        categoria: pieza.category,
        subtipo: pieza.subType,
        meta,
      }
      writeFileSync(path.join(SALIDA, `${omw}.json`), JSON.stringify(limpio, null, 1))
      if (tipo === 'ORCH') resumen.orquestaciones++
      else resumen.piezas++
      for (const o of objetosDe(meta?.orchestrationSteps)) if (!vistos.has(o.omw)) pendientes.push({ omw: o.omw, nombre: o.nombre })
      process.stdout.write('.')
    } catch (e) {
      resumen.errores.push({ omw, nombre, error: String(e.message ?? e) })
    }
  }
} finally {
  await fetch(`${AIS}/v2/tokenrequest/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  resumen.fin = new Date().toISOString()
  writeFileSync(path.join(SALIDA, '_resumen.json'), JSON.stringify(resumen, null, 1))
}
console.log(
  `\n✓ ${resumen.orquestaciones} orquestaciones y ${resumen.piezas} piezas en ${SALIDA}${resumen.errores.length ? ` · ${resumen.errores.length} con error` : ''}. Sesión cerrada.`,
)
