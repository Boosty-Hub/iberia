// Repetir un día del asistente en PRUEBAS (PEN-15515) · paso 3 de 3: comparar dos corridas, por chat, por turno y por vuelta.
//
// Uso:
//   node scripts/asistente/repetir-dia/comparar.mjs base v2 [--datos <carpeta>] [--ticket PEN-xxxx] [--vueltas]
//
// Sin `--vueltas`, una línea por turno (producción, A y B). Con `--vueltas`, además el detalle de cada vuelta de B: el
// contexto que leyó (entrada + caché), lo que escribió, la salida, el razonamiento y las llamadas a código. La calidad
// se revisa aparte, leyendo `texto_prod` / `texto_rep` de los `resultado-*.json`.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const argv = process.argv.slice(2)
const opc = (n, d = null) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d)
const sueltos = argv.filter((x, i) => !x.startsWith('--') && !(i > 0 && ['--datos', '--ticket'].includes(argv[i - 1])))
const [A = 'base', B = 'v1'] = sueltos
const DATOS = path.resolve(opc('--datos') ?? path.join(os.tmpdir(), 'iberia-repetir', opc('--ticket', 'PEN-15515')))
const VUELTAS = argv.includes('--vueltas')

const leer = (et) =>
  Object.fromEntries(
    fs
      .readdirSync(DATOS)
      .filter((f) => f.startsWith(`resultado-${et}-`) && f.endsWith('.json'))
      .map((f) => [f.slice(-13, -5), JSON.parse(fs.readFileSync(path.join(DATOS, f), 'utf8'))])
  )
const ra = leer(A)
const rb = leer(B)
const usd = (x) => (x ?? 0).toFixed(3).padStart(7)
const mil = (x) => `${Math.round((x ?? 0) / 1000)}k`
const tot = { prod: 0, a: 0, b: 0 }
for (const chat of Object.keys(ra)) {
  const fa = ra[chat].filas
  const fb = rb[chat]?.filas ?? []
  console.log(`\n== ${chat}  (turnos: ${A} ${fa.length}, ${B} ${fb.length})`)
  console.log(`  #  hora  pausa          prod     ${A.padEnd(8)}${B.padEnd(8)} vueltas(a/b)  salida(p/a/b)`)
  const s = { prod: 0, a: 0, b: 0 }
  for (let i = 0; i < Math.max(fa.length, fb.length); i++) {
    const x = fa[i]
    const y = fb[i]
    const p = x ?? y
    const pausa = p.pausa ? `${p.pausa.tipo}(${p.pausa.real_min}m)` : '-'
    const aviso = `${x && x.rep.estado !== 'listo' ? ` ⚠${A}:${x.rep.estado}` : ''}${y && y.rep.estado !== 'listo' ? ` ⚠${B}:${y.rep.estado}` : ''}`
    console.log(`  ${String(p.n).padStart(2)} ${p.hora_prod} ${pausa.padEnd(14)} ${usd(p.prod.usd)} ${usd(x?.rep.usd)} ${usd(y?.rep.usd)}  ${String(x?.vueltas?.length ?? '-').padStart(3)}/${String(y?.vueltas?.length ?? '-').padEnd(3)}      ${p.prod.sal}/${x?.rep.sal ?? '-'}/${y?.rep.sal ?? '-'}${aviso}`)
    if (VUELTAS && y?.vueltas?.length) {
      for (const v of y.vueltas) {
        const leido = v.entrada + v.cache_lee + v.cache_escribe_5m + v.cache_escribe_1h
        console.log(`       · t${v.tramo} v${v.n} ${String(v.parada ?? '').padEnd(12)} leído ${mil(leido).padStart(5)} escribe ${mil(v.cache_escribe_5m + v.cache_escribe_1h).padStart(4)} salida ${String(v.salida).padStart(6)} razon ${String(v.razonamiento ?? '-').padStart(6)} código ${v.codigo} pasos ${v.pasos}${v.compactaciones ? ` compacta ${v.compactaciones}` : ''} US$ ${Number(v.costo_usd).toFixed(3)}${v.cortada ? ' (cortada)' : ''}`)
      }
    }
    if (x && y) {
      s.prod += p.prod.usd
      s.a += x.rep.usd
      s.b += y.rep.usd
    }
  }
  console.log(`  TOTAL (turnos comunes): prod ${s.prod.toFixed(2)} · ${A} ${s.a.toFixed(2)} · ${B} ${s.b.toFixed(2)}  (${B} vs ${A}: ${s.a ? (((s.b - s.a) / s.a) * 100).toFixed(0) : '-'}%)`)
  tot.prod += s.prod
  tot.a += s.a
  tot.b += s.b
}
console.log(`\nTOTAL: prod ${tot.prod.toFixed(2)} · ${A} ${tot.a.toFixed(2)} · ${B} ${tot.b.toFixed(2)}  (${B} vs ${A}: ${tot.a ? (((tot.b - tot.a) / tot.a) * 100).toFixed(1) : '-'}%)`)
