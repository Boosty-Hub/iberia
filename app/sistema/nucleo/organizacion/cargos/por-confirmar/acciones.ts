'use server'

import { revalidatePath } from 'next/cache'
import { puede, requerirSesion } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Json } from '@/lib/database.types'
import { AVISO_PROPUESTO, proponer } from '@/lib/plataforma/cambios'
import { aContenido, type Carril } from '@/lib/plataforma/flujos'
import { fechaCorta, hoyCaracas } from '@/lib/plataforma/formato'
import { ROLES_CARGO_PROCESO, ROLES_GENERICOS, type RolGenerico } from '@/lib/types'
import { mensajeDeError } from '@/components/sistema/organizacion/datos'

/**
 * La bandeja «Por confirmar» (30-nov-2026, Organización y personas · fase 3). Nada se escribe aquí:
 *  - los vínculos cargo ↔ proceso se **proponen** (`org.proponer_cambio`: `confirmar_vinculo_proceso` para cada dueño,
 *    `confirmar_vinculos_proceso` / `descartar_vinculos_proceso` para los demás, en lote) y entran cuando otra persona con
 *    «Aprobar cambios» aprueba el borrador «Mis cambios»;
 *  - los carriles de un flujo pasan a una **versión nueva** del flujo (`sgc.guardar_flujo` + `sgc.enviar_flujo`), que
 *    aprueba otra persona por la misma ruta; si no se puede enviar todavía, queda en el borrador de quien la armó.
 * La descripción de cada cambio la arma el servidor con lo que dice la base, no con lo que manda la pantalla.
 */

export type ResultadoBandeja = { ok?: string; error?: string; aviso?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX = 300

type Vinculo = {
  vinculo_id: string
  proceso_codigo: string | null
  proceso: string
  cargo: string | null
  rol_generico: string | null
  rol: string
  plazas_del_cargo: number
  documento_codigo: string | null
}

async function vinculosDe(ids: string[]): Promise<Vinculo[]> {
  const supabase = await createClient()
  const quiero = new Set(ids)
  const out: Vinculo[] = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase.schema('org').rpc('vinculos_por_confirmar').range(desde, desde + 999)
    if (error) throw new Error(mensajeDeError(error))
    for (const v of data ?? []) if (quiero.has(v.vinculo_id)) out.push(v as Vinculo)
    if (!data || data.length < 1000 || out.length === quiero.size) break
  }
  return out
}

const quien = (v: Vinculo) => v.cargo ?? ROLES_GENERICOS[v.rol_generico as RolGenerico] ?? v.rol_generico ?? 'un cargo'
const rotulo = (v: Vinculo) => `${quien(v)} ${(ROLES_CARGO_PROCESO[v.rol as keyof typeof ROLES_CARGO_PROCESO] ?? v.rol).toLowerCase()} en ${v.proceso_codigo ?? ''} ${v.proceso}`.replace(/\s+/g, ' ')
function resumir(vs: Vinculo[], max = 6): string {
  const partes = vs.slice(0, max).map(rotulo)
  return `${partes.join('; ')}${vs.length > max ? `; y ${vs.length - max} más` : ''}`
}

function revalidar() {
  revalidatePath('/sistema/nucleo/organizacion', 'layout')
  revalidatePath('/sistema/nucleo/procesos', 'layout')
  revalidatePath('/sistema/nucleo/escenarios', 'layout')
}

function puedeVinculos(sesion: Awaited<ReturnType<typeof requerirSesion>>) {
  return puede(sesion, 'sistema:estructura', 'editar') || puede(sesion, 'sistema:procesos', 'editar')
}

export async function confirmarVinculos(ids: string[]): Promise<ResultadoBandeja> {
  const sesion = await requerirSesion()
  if (!puedeVinculos(sesion)) return { error: 'Tu rol no puede proponer qué hace cada cargo en los procesos.' }
  const limpios = [...new Set(ids)].filter((x) => UUID.test(x))
  if (!limpios.length) return { error: 'Marca al menos un vínculo.' }
  if (limpios.length > MAX) return { error: `Son muchos de una vez: confirma hasta ${MAX} por lote.` }
  const vs = await vinculosDe(limpios).catch((e: Error) => e)
  if (vs instanceof Error) return { error: vs.message }
  if (vs.length !== limpios.length) return { error: 'Alguno de los marcados ya no está por confirmar (lo confirmó o descartó otro lote). Recarga la página.' }
  const supabase = await createClient()
  const errores: string[] = []
  let propuestos = 0
  // Cada dueño va por su cuenta: confirma la plaza dueña y estrena versión del proceso, y puede fallar solo (un cargo
  // con varias plazas tiene que decir cuál es la dueña: se hace desde la ficha del proceso o del cargo).
  for (const v of vs.filter((x) => x.rol === 'dueno')) {
    const r = await proponer(supabase, 'confirmar_vinculo_proceso', { p_id: v.vinculo_id, p_plaza_ref: null }, `Confirmar dueño: ${quien(v)} de ${v.proceso_codigo ?? ''} ${v.proceso}${v.documento_codigo ? ` (según ${v.documento_codigo})` : ''}`, { objeto: 'cargo_proceso', ref: v.vinculo_id })
    if (r.error) errores.push(`${v.proceso_codigo ?? v.proceso}: ${r.error}`)
    else propuestos++
  }
  const resto = vs.filter((x) => x.rol !== 'dueno')
  if (resto.length) {
    const r = await proponer(supabase, 'confirmar_vinculos_proceso', { p_ids: resto.map((x) => x.vinculo_id) }, `Confirmar ${resto.length} vínculo${resto.length === 1 ? '' : 's'} cargo ↔ proceso: ${resumir(resto)}`, { objeto: 'cargo_proceso' })
    if (r.error) errores.push(r.error)
    else propuestos += resto.length
  }
  revalidar()
  if (!propuestos) return { error: errores.join(' · ') || 'No se pudo proponer.' }
  return { ok: `${AVISO_PROPUESTO}: ${propuestos} vínculo${propuestos === 1 ? '' : 's'} por confirmar. Entran a la realidad cuando otra persona apruebe tu lote («Mis cambios»).`, aviso: errores.length ? `No se propusieron: ${errores.join(' · ')}` : undefined }
}

export async function descartarVinculos(ids: string[], motivo: string): Promise<ResultadoBandeja> {
  const sesion = await requerirSesion()
  if (!puedeVinculos(sesion)) return { error: 'Tu rol no puede proponer qué hace cada cargo en los procesos.' }
  const limpios = [...new Set(ids)].filter((x) => UUID.test(x))
  if (!limpios.length) return { error: 'Marca al menos un vínculo.' }
  if (limpios.length > MAX) return { error: `Son muchos de una vez: descarta hasta ${MAX} por lote.` }
  const vs = await vinculosDe(limpios).catch((e: Error) => e)
  if (vs instanceof Error) return { error: vs.message }
  if (vs.length !== limpios.length) return { error: 'Alguno de los marcados ya no está por confirmar. Recarga la página.' }
  const supabase = await createClient()
  const m = motivo.trim().slice(0, 300)
  const r = await proponer(supabase, 'descartar_vinculos_proceso', { p_ids: limpios, p_motivo: m }, `Descartar ${vs.length} vínculo${vs.length === 1 ? '' : 's'} sugerido${vs.length === 1 ? '' : 's'}${m ? ` (${m})` : ''}: ${resumir(vs)}`, { objeto: 'cargo_proceso' })
  revalidar()
  if (r.error) return { error: r.error }
  return { ok: `${AVISO_PROPUESTO}: ${vs.length} vínculo${vs.length === 1 ? '' : 's'} por descartar. Se descartan cuando otra persona apruebe tu lote («Mis cambios»).` }
}

// ── Los carriles de los flujos ───────────────────────────────────────────────

type ItemCarril = { version: string; clave: string }

async function decidirCarriles(items: ItemCarril[], decision: 'confirmar' | 'descartar', motivo = ''): Promise<ResultadoBandeja> {
  const sesion = await requerirSesion()
  if (!puede(sesion, 'sistema:procesos', 'editar')) return { error: 'Los carriles de un flujo los cambia quien edita procesos.' }
  const limpios = items.filter((x) => UUID.test(x.version) && /^[\w.:-]{1,60}$/.test(x.clave)).slice(0, MAX)
  if (!limpios.length) return { error: 'Marca al menos un carril.' }
  const supabase = await createClient()
  const sgc = supabase.schema('sgc')
  const porVersion = new Map<string, Set<string>>()
  for (const x of limpios) porVersion.set(x.version, new Set([...(porVersion.get(x.version) ?? []), x.clave]))
  const hoy = fechaCorta(hoyCaracas())
  const enviados: string[] = []
  const enBorrador: string[] = []
  const errores: string[] = []
  for (const [version, claves] of porVersion) {
    const { data: v } = await sgc.from('flujo_version').select('id, flujo_id, estado, contenido, flujo(nombre)').eq('id', version).maybeSingle()
    const nombre = (v?.flujo as unknown as { nombre: string } | null)?.nombre ?? 'el flujo'
    if (!v || !['vigente', 'propuesta'].includes(v.estado)) {
      errores.push(`${nombre}: esa versión ya no es la que rige; recarga la página`)
      continue
    }
    const { count } = await sgc.from('flujo_version').select('id', { count: 'exact', head: true }).eq('flujo_id', v.flujo_id).in('estado', ['borrador', 'en_revision'])
    if (count) {
      errores.push(`${nombre}: tiene un borrador o una versión en revisión; decide ahí`)
      continue
    }
    const c = aContenido(v.contenido)
    let cambiados = 0
    const carriles: Carril[] = c.carriles.map((k) => {
      if (!claves.has(k.clave)) return k
      if (decision === 'confirmar') {
        if (k.enlace !== 'sugerido' || !k.cargo_id) return k
        cambiados++
        return { ...k, enlace: 'catalogo', nota: `Confirmado en Organización y personas › Por confirmar el ${hoy}${k.nota ? ` (la sugerencia decía: ${k.nota})` : ''}` }
      }
      if (k.enlace !== 'sugerido') return k
      cambiados++
      return { ...k, cargo_id: null, enlace: 'sin_cargo', nombre: k.escrito ?? k.nombre ?? null, nota: `Sugerencia descartada el ${hoy}${motivo ? `: ${motivo}` : ''}${k.nombre ? ` (era «${k.nombre}»)` : ''}` }
    })
    if (!cambiados) {
      errores.push(`${nombre}: nada que ${decision === 'confirmar' ? 'confirmar (un carril sin cargo se enlaza en el flujo)' : 'descartar'}`)
      continue
    }
    const motivoFlujo = `${decision === 'confirmar' ? 'Confirmar' : 'Descartar'} ${cambiados} carril${cambiados === 1 ? '' : 'es'} desde Organización y personas › Por confirmar${motivo ? ` (${motivo})` : ''}`
    const { data: borrador, error: eg } = await sgc.rpc('guardar_flujo', { p_flujo: v.flujo_id, p_contenido: { ...c, carriles } as unknown as Json, p_motivo: motivoFlujo, p_base: v.id })
    if (eg || !borrador) {
      errores.push(`${nombre}: ${mensajeDeError(eg)}`)
      continue
    }
    const { error: ee } = await sgc.rpc('enviar_flujo', { p_version: borrador as string, p_motivo: motivoFlujo })
    if (ee) enBorrador.push(`${nombre} (${mensajeDeError(ee)})`)
    else enviados.push(nombre)
  }
  revalidar()
  if (!enviados.length && !enBorrador.length) return { error: errores.join(' · ') || 'No se pudo.' }
  const partes = [
    enviados.length ? `${enviados.length} flujo${enviados.length === 1 ? '' : 's'} enviado${enviados.length === 1 ? '' : 's'} a revisión con la versión nueva: lo aprueba otra persona con «Aprobar cambios»` : null,
    enBorrador.length ? `${enBorrador.length} quedó en tu borrador del flujo porque todavía no se puede enviar: ${enBorrador.join(' · ')}` : null,
  ].filter(Boolean)
  return { ok: `${partes.join('. ')}.`, aviso: errores.length ? errores.join(' · ') : undefined }
}

export async function confirmarCarriles(items: ItemCarril[]): Promise<ResultadoBandeja> {
  return decidirCarriles(items, 'confirmar')
}

export async function descartarCarriles(items: ItemCarril[], motivo: string): Promise<ResultadoBandeja> {
  return decidirCarriles(items, 'descartar', motivo.trim().slice(0, 300))
}
