/**
 * Pone en el perímetro «Claves y datos personales» los documentos cuyo original muestra claves o cédulas (Gabriel,
 * 28-nov-2026). Solo los ve quien tiene `sistema:perimetros`. No retiene ni borra archivos.
 * ⚠️ Correr DESPUÉS de subir los originales: `subir-origen-macro.mjs` retiene los de documentos de perímetro, y Gabriel
 * decidió que todos van.
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/marcar-sensibles.mjs [--revisar] [--destino produccion --confirmo]
 */
import { createClient } from '@supabase/supabase-js'

const argv = process.argv.slice(2)
const revisar = argv.includes('--revisar')
const produccion = argv.includes('--destino') && argv[argv.indexOf('--destino') + 1] === 'produccion'
if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
const sgc = createClient(produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL,
  produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } }).schema('sgc')

// [código, parte del título que lo identifica]
const DOCUMENTOS = [
  ['S/C-1.3-16', 'Expediente de implantación de ISODOCUMENT'],
  ['II-21-31-001', 'Sistemas Informáticos'],
  ['II-41-31-003', 'J.D. Edwards'],
  ['II-43-20-004', 'greso'],
  ['S/C-3.4-03', 'Dominio de Seguridad'],
  ['S/C-3.6-02', 'Inducción al SGC'],
]

for (const [codigo, parte] of DOCUMENTOS) {
  const { data, error } = await sgc.from('documento').select('id, titulo, perimetro').eq('codigo', codigo).ilike('titulo', `%${parte}%`)
  if (error) throw new Error(error.message)
  if (!data.length) { console.warn(`NO ENCONTRADO ${codigo} · ${parte}`); continue }
  for (const d of data) {
    // El que ya está en otro perímetro (nómina) se queda en el suyo: ya está cerrado.
    if (d.perimetro !== 'general') { console.log(`${codigo} ya está en «${d.perimetro}»`); continue }
    console.log(`${codigo} · ${d.titulo.slice(0, 70)} → datos sensibles`)
    if (revisar) continue
    const r = await sgc.from('documento').update({ perimetro: 'datos_sensibles', datos_sensibles: true }).eq('id', d.id)
    if (r.error) throw new Error(r.error.message)
  }
}
console.log(revisar ? '(revisión: no se escribió nada)' : 'Listo.')
