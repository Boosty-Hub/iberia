import 'server-only'
import { open, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { normalizarFila, tablaPorSlug, TABLAS_JDE, type Fila, type TablaJde } from '@/lib/jde'

/**
 * Lee la extracción de XSALE desde el disco: la carpeta de `JDE_DATOS_DIR`, con
 * un JSON por orquestación en `json/` y la salida cruda del ejecutable (`*.txt`)
 * al lado.
 *
 * ⚠️ **Es la fase A: la extracción vive en la máquina de quien la corrió, fuera
 * del repositorio.** Son datos comerciales de Iberia y el repositorio no es lugar
 * para ellos. Sin la variable —en Netlify, por ejemplo— la sección lo dice y no
 * muestra nada. La fase B los lleva a un esquema `jde` de Supabase con RLS, y
 * entonces este archivo pasa a leer de ahí.
 */

export const carpetaDatos = () => process.env.JDE_DATOS_DIR?.trim() || null

type Cargada = { mtime: number; filas: Fila[]; columnas: string[] }
const memoria = new Map<string, Cargada>()

async function archivoDe(dir: string, tabla: TablaJde): Promise<string | null> {
  const archivos = await readdir(join(dir, 'json')).catch(() => [] as string[])
  const nombre = archivos.find((a) => a.replace(/^\d+_ORCH_(List)?/, '').replace(/\.json$/, '') === tabla.origen)
  return nombre ? join(dir, 'json', nombre) : null
}

/**
 * Las filas de una tabla, normalizadas. Se memoriza por fecha del archivo: la
 * cobranza son 9.171 filas y no se vuelve a leer en cada clic, pero una
 * extracción nueva se ve sin reiniciar el servidor.
 */
export async function leerTabla(tabla: TablaJde): Promise<Cargada | null> {
  const dir = carpetaDatos()
  if (!dir) return null
  const ruta = await archivoDe(dir, tabla)
  if (!ruta) return null
  const { mtimeMs } = await stat(ruta)
  const previa = memoria.get(ruta)
  if (previa && previa.mtime === mtimeMs) return previa

  const crudo: unknown = JSON.parse((await readFile(ruta, 'utf8')).replace(/^﻿/, ''))
  // PowerShell escribe un arreglo de un solo elemento como el objeto suelto.
  const lista = (Array.isArray(crudo) ? crudo : crudo ? [crudo] : []) as Record<string, unknown>[]
  const montos = new Set(tabla.montos ?? [])
  const filas = lista.map((f) => normalizarFila(f, montos))
  const columnas = lista[0] ? Object.keys(lista[0]) : []
  const cargada = { mtime: mtimeMs, filas, columnas }
  memoria.set(ruta, cargada)
  return cargada
}

/** Para cada tabla referida: clave → nombre. Sirve para mostrar «21 · Carabobo» y para saber qué falta. */
export type Referencias = Map<string, Map<string, string>>

export async function referenciasDe(tabla: TablaJde): Promise<Referencias> {
  const refs: Referencias = new Map()
  for (const r of tabla.relaciones ?? []) {
    if (refs.has(`${r.tabla}:${r.destino ?? r.campo}`)) continue
    const otra = tablaPorSlug(r.tabla)
    if (!otra) continue
    const datos = await leerTabla(otra)
    const mapa = new Map<string, string>()
    const destino = r.destino ?? r.campo
    for (const f of datos?.filas ?? []) {
      mapa.set(String(f[destino] ?? ''), otra.nombreCampo ? String(f[otra.nombreCampo] ?? '') : '')
    }
    refs.set(`${r.tabla}:${destino}`, mapa)
  }
  return refs
}

/** Las relaciones de la fila que apuntan a algo que no vino en la extracción. Un código vacío no cuenta. */
export function relacionesRotas(tabla: TablaJde, refs: Referencias) {
  return (f: Fila): string[] =>
    (tabla.relaciones ?? [])
      .filter((r) => {
        const v = String(f[r.campo] ?? '')
        const mapa = refs.get(`${r.tabla}:${r.destino ?? r.campo}`)
        return v !== '' && mapa !== undefined && !mapa.has(v)
      })
      .map((r) => r.campo)
}

export type ResumenTabla = { tabla: TablaJde; registros: number | null; rotas: number }

/** Lo que pinta la portada: cuántos registros trae cada tabla y cuántos apuntan a algo que falta. */
export async function resumen(): Promise<ResumenTabla[]> {
  return Promise.all(
    TABLAS_JDE.map(async (tabla) => {
      const datos = await leerTabla(tabla)
      if (!datos) return { tabla, registros: null, rotas: 0 }
      const rotas = relacionesRotas(tabla, await referenciasDe(tabla))
      return { tabla, registros: datos.filas.length, rotas: datos.filas.filter((f) => rotas(f).length > 0).length }
    })
  )
}

export type Extraccion = { ambiente: string | null; fecha: Date | null; archivo: string | null }

/**
 * De cuándo es la extracción y de qué ambiente. La primera línea de la salida
 * del ejecutable lo dice («Este ambiente de es Prueba DV920…»): se lee esa línea
 * y nada más, que el archivo pesa 12 MB.
 */
export async function extraccion(): Promise<Extraccion> {
  const dir = carpetaDatos()
  if (!dir) return { ambiente: null, fecha: null, archivo: null }
  const txts = (await readdir(dir).catch(() => [] as string[])).filter((a) => a.toLowerCase().endsWith('.txt'))
  let ultimo: { nombre: string; mtime: number } | null = null
  for (const nombre of txts) {
    const { mtimeMs } = await stat(join(dir, nombre))
    if (!ultimo || mtimeMs > ultimo.mtime) ultimo = { nombre, mtime: mtimeMs }
  }
  if (!ultimo) return { ambiente: null, fecha: null, archivo: null }

  const archivo = await open(join(dir, ultimo.nombre), 'r')
  try {
    const { buffer, bytesRead } = await archivo.read(Buffer.alloc(400), 0, 400, 0)
    // El ejecutable escribe en la página de códigos de Windows, no en UTF-8.
    const primera = new TextDecoder('windows-1252').decode(buffer.subarray(0, bytesRead)).split(/\r?\n/)[0]
    return { ambiente: primera.trim() || null, fecha: new Date(ultimo.mtime), archivo: ultimo.nombre }
  } finally {
    await archivo.close()
  }
}

/** ¿La extracción es del ambiente de pruebas? Lo dice la primera línea del ejecutable. */
export const esPruebas = (ambiente: string | null) => Boolean(ambiente && /prueba|DV9|TESTDTA/i.test(ambiente))
