/**
 * Lanza la extracción del catálogo de JD Edwards (Db2 for i) en SOLO LECTURA.
 *
 *   node --env-file=.env.local scripts/jde/extraer-catalogo.mjs [--esquemas PRODDTA,PRODCTL] [--salida <carpeta>]
 *
 * Necesita en `.env.local` (nunca en el repositorio): JDE_DB2_HOST, JDE_DB2_USUARIO, JDE_DB2_CLAVE,
 * JT400_JAR (el controlador JTOpen de IBM) y, si `jjs` no está en el PATH, JJS (el de Java 8–14: Nashorn).
 * La salida va FUERA del repositorio (el repositorio es público): por defecto `../JDE_DB2_mapa/AAAA-MM-DD`.
 * Después: `node scripts/jde/armar-mapa.mjs` arma el mapa que lee Administración › Mapa de JD Edwards.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const raiz = path.resolve(aqui, '..', '..')
const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`)
  return i > -1 ? process.argv[i + 1] : d
}

const faltan = ['JDE_DB2_HOST', 'JDE_DB2_USUARIO', 'JDE_DB2_CLAVE', 'JT400_JAR'].filter((v) => !process.env[v])
if (faltan.length) {
  console.error(`✖ Faltan en .env.local: ${faltan.join(', ')}`)
  process.exit(1)
}
if (!existsSync(process.env.JT400_JAR)) {
  console.error(`✖ No existe JT400_JAR: ${process.env.JT400_JAR}`)
  process.exit(1)
}

const hoy = new Date().toISOString().slice(0, 10)
const salida = path.resolve(arg('salida', path.join(raiz, '..', 'JDE_DB2_mapa', hoy)))
if (salida.startsWith(raiz + path.sep)) {
  console.error('✖ La salida no puede ir dentro del repositorio: es público.')
  process.exit(1)
}
mkdirSync(salida, { recursive: true })

const jjs = process.env.JJS || 'jjs'
console.log(`Extrayendo el catálogo (solo lectura) → ${salida}`)
const r = spawnSync(jjs, ['-cp', process.env.JT400_JAR, path.join(aqui, 'extraer-catalogo.js')], {
  stdio: 'inherit',
  env: {
    ...process.env,
    JDE_SALIDA: salida,
    JDE_ESQUEMAS: arg('esquemas', process.env.JDE_ESQUEMAS || 'PRODDTA,PRODCTL'),
    JDE_DICCIONARIO: process.env.JDE_DICCIONARIO || 'DD920',
    JDE_CONTROL: process.env.JDE_CONTROL || 'PRODCTL',
  },
})
process.exit(r.status ?? 1)
