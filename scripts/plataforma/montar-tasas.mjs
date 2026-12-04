/**
 * Monta el reloj de las tasas en pg_cron (PEN-15538, 4-dic-2026): trabajos que llaman
 * por pg_net a `<sitio>/api/tasas/capturar` con el secreto `TASAS_SECRETO`, guardado
 * en Vault (nunca en una tabla ni en este archivo).
 *
 * Reemplaza al programador de GitHub Actions, que llegaba con 3 a 20 horas de
 * retraso o no llegaba: las corridas del BCV del 2-dic nunca corrieron y la barra
 * mostró todo el 3-dic la tasa del 2. pg_cron, en el mismo proyecto, corre al minuto
 * (el del asistente lleva miles de corridas seguidas).
 *
 * Horario (UTC; Caracas es UTC−4 todo el año):
 *   · BCV, solo oficial: 4:50, 5:20 y 6:20 p. m. de lunes a viernes (el BCV publica
 *     entre las 4:13 y las 4:47 p. m.).
 *   · Completa (oficial con relleno + paralelo): 9 a. m., 1 p. m. y 5 p. m., todos los días.
 * La captura es idempotente y cada corrida con oficial rellena huecos de los últimos días.
 *
 *   node --env-file=.env.local scripts/plataforma/montar-tasas.mjs                       # simulacro: dice qué haría
 *   node --env-file=.env.local scripts/plataforma/montar-tasas.mjs --destino produccion --confirmo [--url https://iberiavenezuela.netlify.app]
 *   node --env-file=.env.local scripts/plataforma/montar-tasas.mjs --destino produccion --confirmo --quitar
 */
const e = process.env
const argv = process.argv.slice(2)
const valor = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null)
const produccion = valor('--destino') === 'produccion'
const ejecutar = produccion && argv.includes('--confirmo')
const quitar = argv.includes('--quitar')
const REF = produccion ? e.SUPABASE_PROJECT_REF : e.SUPABASE_PRUEBAS_REF
const URL_SITIO = (valor('--url') || 'https://iberiavenezuela.netlify.app').replace(/\/$/, '')
const SECRETO = e.TASAS_SECRETO
if (!e.SUPABASE_ACCESS_TOKEN || !REF) throw new Error('Faltan SUPABASE_ACCESS_TOKEN o el ref del proyecto')
if (!SECRETO || SECRETO.length < 16) throw new Error('Falta TASAS_SECRETO')
if (!/^https:\/\/[a-z0-9.-]+$/i.test(URL_SITIO)) throw new Error('La URL del sitio tiene que ser https://dominio, sin ruta')

const TRABAJOS = [
  { nombre: 'tasas-bcv-1650', cron: '50 20 * * 1-5', modo: '?oficial' },
  { nombre: 'tasas-bcv-1720', cron: '20 21 * * 1-5', modo: '?oficial' },
  { nombre: 'tasas-bcv-1820', cron: '20 22 * * 1-5', modo: '?oficial' },
  { nombre: 'tasas-0900', cron: '0 13 * * *', modo: '' },
  { nombre: 'tasas-1300', cron: '0 17 * * *', modo: '' },
  { nombre: 'tasas-1700', cron: '0 21 * * *', modo: '' },
]

async function sql(q) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${e.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: q }),
  })
  const t = await r.text()
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 400)}`)
  return JSON.parse(t)
}
const literal = (s) => `'${String(s).replaceAll("'", "''")}'`
const quitarTodos = `select cron.unschedule(jobname) from cron.job where jobname like 'tasas-%'`

console.log(`${ejecutar ? '⚠️  EJECUCIÓN' : 'SIMULACRO'} · proyecto ${REF} · ${quitar ? 'quitar el reloj de tasas' : `llamará a ${URL_SITIO}/api/tasas/capturar`}`)
const actual = await sql(`select jobname, schedule, active from cron.job where jobname like 'tasas-%' order by jobname`).catch(() => [])
console.log('· trabajos actuales:', actual.length ? actual.map((j) => `${j.jobname} (${j.schedule})`).join(', ') : 'ninguno')
if (!quitar) for (const t of TRABAJOS) console.log(`  → ${t.nombre}  ${t.cron}  ${t.modo || '(completa)'}`)
if (!ejecutar) {
  console.log('· (simulacro: agrega --destino produccion --confirmo para hacerlo)')
  process.exit(0)
}

if (quitar) {
  await sql(quitarTodos)
  console.log('✓ reloj de tasas quitado')
  process.exit(0)
}

await sql(`create extension if not exists pg_cron; create extension if not exists pg_net;`)
// El secreto, en Vault (se crea o se cambia). El texto viaja en el cuerpo de la petición, no por argv.
await sql(`
  do $$
  declare v_id uuid;
  begin
    select id into v_id from vault.secrets where name = 'tasas_secreto';
    if v_id is null then perform vault.create_secret(${literal(SECRETO)}, 'tasas_secreto', 'Secreto del capturador de tasas');
    else perform vault.update_secret(v_id, ${literal(SECRETO)}); end if;
  end $$;`)
await sql(`${quitarTodos};
  ${TRABAJOS.map((t) => `select cron.schedule(${literal(t.nombre)}, ${literal(t.cron)}, $cron$
    select net.http_post(
      url := ${literal(`${URL_SITIO}/api/tasas/capturar${t.modo}`)},
      headers := jsonb_build_object('x-tasas-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'tasas_secreto')),
      timeout_milliseconds := 55000
    );
  $cron$);`).join('\n')}`)
const montado = await sql(`select jobname, schedule, active from cron.job where jobname like 'tasas-%' order by jobname`)
console.log('✓ reloj montado:', montado.map((j) => `${j.jobname} (${j.schedule})`).join(', '))
console.log("· Tras una corrida: select status_code, left(content, 300), created from net._http_response order by created desc limit 5;  (200 = capturó)")
