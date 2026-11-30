/**
 * Respaldo de los DATOS de producción antes de migrar (el plan gratis no tiene
 * PITR). Solo lectura en producción. Deja, fuera de git (NDA), en
 * plataforma/respaldos/<fecha>/: una carpeta por esquema con un JSON por tabla,
 * las políticas, las funciones y la lista de migraciones aplicadas.
 *
 *   node --env-file=.env.local scripts/plataforma/respaldar-produccion.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
const e = process.env
const REF = e.SUPABASE_PROJECT_REF
const db = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SECRET_KEY, { auth: { persistSession: false } })
const sql = async (query) => {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, { method: 'POST', headers: { Authorization: `Bearer ${e.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) })
  if (!r.ok) throw new Error(`SQL ${r.status}: ${await r.text()}`)
  return r.json()
}
const sello = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const raiz = path.join('plataforma', 'respaldos', `produccion-${sello}`)
fs.mkdirSync(raiz, { recursive: true })
const tablas = await sql("select table_schema s, table_name t from information_schema.tables where table_type='BASE TABLE' and table_schema in ('public','privado','org','sgc','flujo','control','ui','nucleo','ia') order by 1,2")
// Paginar sin orden no es estable: el 30-nov-2026 un respaldo guardó control.auditoria con 12.000 de 38.160 filas
// (una página falló, se cortó en silencio y el archivo quedó a medias). Ahora se ordena por la clave primaria, cada
// página se reintenta y al final se compara contra la cuenta exacta: un respaldo incompleto falla en voz alta.
const claves = new Map()
for (const r of await sql("select tc.table_schema s, tc.table_name t, array_agg(k.column_name::text order by k.ordinal_position) c from information_schema.table_constraints tc join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name and k.table_schema = tc.table_schema and k.table_name = tc.table_name where tc.constraint_type = 'PRIMARY KEY' group by 1, 2"))
  claves.set(`${r.s}.${r.t}`, r.c)
const pagina = async (s, t, desde) => {
  for (let intento = 1; ; intento++) {
    let q = db.schema(s).from(t).select('*')
    for (const c of claves.get(`${s}.${t}`) ?? []) q = q.order(c, { ascending: true })
    const { data, error } = await q.range(desde, desde + 999)
    if (!error) return data
    if (intento === 4) throw new Error(`${s}.${t} desde ${desde}: ${error.message}`)
    console.log(`  … ${s}.${t} desde ${desde}: ${error.message} (reintento ${intento})`)
    await new Promise((r) => setTimeout(r, 2000 * intento))
  }
}
let total = 0
const incompletas = []
for (const { s, t } of tablas) {
  const filas = []
  let esperadas
  if (s === 'privado') { const r = await sql(`select * from privado."${t}"`); filas.push(...r); esperadas = filas.length }
  else {
    const { count, error } = await db.schema(s).from(t).select('*', { count: 'exact', head: true })
    if (error) { console.log(`  ⚠️ ${s}.${t}: ${error.message}`); incompletas.push(`${s}.${t} (${error.message})`); continue }
    esperadas = count
    if (!claves.has(`${s}.${t}`)) console.log(`  ⚠️ ${s}.${t}: sin clave primaria, se pagina sin orden`)
    for (let desde = 0; ; desde += 1000) {
      const data = await pagina(s, t, desde)
      filas.push(...data); if (data.length < 1000) break
    }
  }
  fs.mkdirSync(path.join(raiz, s), { recursive: true })
  fs.writeFileSync(path.join(raiz, s, `${t}.json`), JSON.stringify(filas))
  total += filas.length
  // La tabla puede crecer mientras se lee (auditoría, avisos): menos filas que la cuenta es lo que no puede pasar.
  if (filas.length < esperadas) incompletas.push(`${s}.${t} (${filas.length} de ${esperadas})`)
  console.log(`  ${s}.${t}: ${filas.length}${filas.length < esperadas ? ` ⚠️ de ${esperadas}` : ''}`)
}
fs.writeFileSync(path.join(raiz, '_politicas.json'), JSON.stringify(await sql('select * from pg_policies'), null, 1))
fs.writeFileSync(path.join(raiz, '_funciones.json'), JSON.stringify(await sql("select n.nspname, p.proname, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','privado','storage') and p.prokind='f'"), null, 1))
fs.writeFileSync(path.join(raiz, '_migraciones.json'), JSON.stringify(await sql('select version, name from supabase_migrations.schema_migrations order by 1'), null, 1))
fs.writeFileSync(path.join(raiz, '_storage_politicas.json'), JSON.stringify(await sql("select * from pg_policies where schemaname='storage'"), null, 1))
console.log(`Respaldo: ${tablas.length} tablas, ${total} filas → ${raiz}`)
if (incompletas.length) {
  console.error(`🔴 RESPALDO INCOMPLETO, no migrar con él: ${incompletas.join('; ')}`)
  process.exit(1)
}
