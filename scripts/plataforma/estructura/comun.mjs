/**
 * Lo común de los scripts de Organización y personas (Fase 0, 29-nov-2026): leer los CSV del levantamiento, normalizar
 * nombres de cargo, elegir el proyecto (pruebas por defecto; producción solo con `--destino produccion --confirmo`),
 * paginar lecturas (Supabase corta en 1.000 filas sin avisar) y abrir la sesión de quien propone los cambios.
 *
 * Los insumos viven fuera de git, en `plataforma/_trabajo/estructura/`.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

export const CARPETA = path.resolve('plataforma/_trabajo/estructura')

export function opciones() {
  const argv = process.argv.slice(2)
  const opc = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null)
  const produccion = opc('--destino') === 'produccion'
  if (opc('--destino') && !['produccion', 'pruebas'].includes(opc('--destino'))) throw new Error('--destino es pruebas o produccion')
  if (produccion && !argv.includes('--confirmo')) throw new Error('Para producción hace falta --confirmo')
  return { argv, opc, produccion, revisar: argv.includes('--revisar'), tiene: (n) => argv.includes(n) }
}

export function proyecto(produccion) {
  const url = produccion ? process.env.NEXT_PUBLIC_SUPABASE_URL : process.env.SUPABASE_PRUEBAS_URL
  const secreta = produccion ? process.env.SUPABASE_SECRET_KEY : process.env.SUPABASE_PRUEBAS_SECRET_KEY
  const publica = produccion ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY : process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
  if (!url || !secreta || !publica) throw new Error('Faltan las variables del proyecto (¿--env-file=.env.local?)')
  if (!produccion && url === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('SUPABASE_PRUEBAS_URL apunta a producción')
  const admin = createClient(url, secreta, { auth: { persistSession: false } })
  // La sesión de una persona: para proponer cambios a su nombre (la base exige `auth.uid()` y sus permisos).
  async function sesion(email) {
    const anon = createClient(url, publica, { auth: { persistSession: false } })
    const { data: e, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    if (error) throw new Error(`${email}: ${error.message}`)
    const { data, error: e2 } = await anon.auth.verifyOtp({ token_hash: e.properties.hashed_token, type: 'magiclink' })
    if (e2) throw new Error(`${email}: ${e2.message}`)
    const c = createClient(url, publica, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${data.session.access_token}` } } })
    return { c, id: data.user.id, email }
  }
  return { admin, sesion, nombre: produccion ? 'produccion' : 'pruebas' }
}

/** Todas las filas de una consulta, de mil en mil. `armar` recibe el cliente del esquema y devuelve el select. */
export async function todo(cliente, esquema, armar) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await armar(cliente.schema(esquema)).range(i, i + 999)
    if (error) throw new Error(error.message)
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

export const o = ({ data, error }) => {
  if (error) throw new Error(error.message)
  return data
}

/** CSV con comillas (RFC 4180), con o sin BOM. */
export function csv(nombre) {
  const t = readFileSync(path.join(CARPETA, nombre), 'utf8').replace(/^﻿/, '')
  const filas = []
  let fila = [], campo = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') { campo += '"'; i++ } else q = false
      } else campo += c
    } else if (c === '"') q = true
    else if (c === ',') { fila.push(campo); campo = '' }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); filas.push(fila); fila = []; campo = '' }
    else campo += c
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila) }
  const [cab, ...resto] = filas
  return resto.filter((r) => r.length > 1).map((r) => Object.fromEntries(cab.map((k, i) => [k, r[i] ?? ''])))
}

/** Minúsculas, sin tildes ni puntuación (igual que `org.plano_cargo`). */
export const plano = (t) => (t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const ABREVIATURAS = { gte: 'gerente', gtes: 'gerente', ger: 'gerente', coord: 'coordinador', jef: 'jefe', sup: 'supervisor', aux: 'auxiliar',
  asist: 'asistente', dir: 'director', dpto: 'departamento', sr: '', sra: '', gerencia: 'gerente', jefatura: 'jefe', coordinacion: 'coordinador',
  direccion: 'director', supervision: 'supervisor', informatica: 'ti', rrhh: 'recursos humanos', ssl: 'seguridad salud laboral',
  sst: 'seguridad salud trabajo', amp: 'almacen materia prima' }
const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'a', 'al', 'para', 'o'])
const singular = (w) => (w.length > 4 && /[rlnd]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)

/** La clave para empatar un nombre de cargo: abreviaturas y siglas expandidas, sin palabras vacías, en singular. */
export function claveNombre(t) {
  return plano(t).split(' ').flatMap((w) => (ABREVIATURAS[w] ?? w).split(' ')).filter((w) => w && !VACIAS.has(w)).map(singular).join(' ')
}

export const base = (r) => path.basename(String(r ?? '').replace(/\\/g, '/'))
export const hoyCaracas = () => new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)
