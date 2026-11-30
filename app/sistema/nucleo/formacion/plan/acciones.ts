'use server'

import { revalidatePath } from 'next/cache'
import { puede, requerirSesion } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { proponer } from '@/lib/plataforma/cambios'
import { EXIGENCIA, RECURSOS_EDITAR_PLAN, RUTA_PLAN, type Exigencia } from '@/lib/plataforma/plan-formacion'
import type { Estado } from '@/components/sistema/organizacion/formulario'

const texto = (fd: FormData, campo: string) => {
  const v = fd.get(campo)
  return typeof v === 'string' ? v.trim() : ''
}

/** La acción no confía en que el botón estuviera escondido: la base lo vuelve a preguntar al proponer y al publicar. */
async function exigirEditar() {
  const sesion = await requerirSesion()
  if (!RECURSOS_EDITAR_PLAN.some((r) => puede(sesion, r.recurso, r.accion))) return null
  return sesion
}

/**
 * El plan de un cargo: un select por formación (`f.<id>`: obligatoria, recomendada o vacío = no aplica). Va en el lote
 * solo lo que cambia contra lo que rige, más toda formación con una sugerencia abierta (decidir la atiende, se acepte o no).
 */
export async function fijarPlanCargo(_a: Estado, fd: FormData): Promise<Estado> {
  if (!(await exigirEditar())) return { error: 'Tu rol no puede cambiar el plan de formación.' }
  const supabase = await createClient()
  const cargo = texto(fd, 'cargo')
  const org = supabase.schema('org')
  const [{ data: c }, { data: filas }, { data: formaciones }] = await Promise.all([
    org.from('cargo').select('id, nombre, activo').eq('id', cargo).maybeSingle(),
    org.from('cargo_formacion').select('formacion_id, exigencia, estado, vigencia').eq('cargo_id', cargo).in('estado', ['vigente', 'sugerido']),
    org.from('formacion').select('id, nombre'),
  ])
  if (!c || !c.activo) return { error: 'Ese cargo no existe o ya no está activo.' }
  const nombre = new Map((formaciones ?? []).map((f) => [f.id, f.nombre]))
  const rige = new Map<string, string>()
  const sugerida = new Set<string>()
  for (const f of filas ?? []) {
    if (f.estado === 'sugerido') sugerida.add(f.formacion_id)
    else if (String(f.vigencia).endsWith(',)')) rige.set(f.formacion_id, f.exigencia)
  }
  const plan: Record<string, Exigencia | null> = {}
  const partes: string[] = []
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith('f.') || typeof v !== 'string') continue
    const id = k.slice(2)
    if (!nombre.has(id)) return { error: 'Una de las formaciones ya no está en el catálogo. Recarga la página.' }
    const nueva = v === 'obligatoria' || v === 'recomendada' ? v : null
    const actual = rige.get(id) ?? null
    if (nueva === actual && !sugerida.has(id)) continue
    plan[id] = nueva
    partes.push(`${nombre.get(id)}: ${nueva ? EXIGENCIA[nueva].toLowerCase() : 'no aplica'}${nueva === actual ? ' (se queda)' : ''}`)
  }
  if (!partes.length) return { aviso: 'No cambiaste nada del plan de este cargo.' }
  const r = await proponer(
    supabase,
    'fijar_plan_formacion',
    { p_cargo: cargo, p_plan: plan, p_nota: texto(fd, 'nota') || null },
    `Plan de formación de «${c.nombre}»: ${partes.join('; ')}`,
    { objeto: 'cargo', ref: cargo }
  )
  revalidatePath(RUTA_PLAN)
  return r.error ? { error: r.error } : { ok: r.ok }
}

/** Una formación nueva en el catálogo (inducción o adiestramiento), con el documento del SGC que la regula si lo hay. */
export async function crearFormacion(_a: Estado, fd: FormData): Promise<Estado> {
  if (!(await exigirEditar())) return { error: 'Tu rol no puede cambiar el plan de formación.' }
  const supabase = await createClient()
  const nombre = texto(fd, 'nombre')
  const tipo = texto(fd, 'tipo')
  if (nombre.length < 3) return { error: 'El nombre de la formación necesita al menos tres letras.' }
  if (!['induccion', 'adiestramiento'].includes(tipo)) return { error: 'Elige si es una inducción o un adiestramiento.' }
  const codigo = texto(fd, 'codigo')
  let documento: string | null = null
  if (codigo) {
    const { data: docs } = await supabase.schema('sgc').from('documento').select('id, estado').eq('codigo', codigo).neq('estado', 'retirado').range(0, 9)
    if (!docs?.length) return { error: `No encuentro el documento ${codigo} en el SGC (o no lo puedes ver).` }
    documento = (docs.find((d) => d.estado === 'vigente') ?? docs[0]).id
  }
  const r = await proponer(
    supabase,
    'crear_formacion',
    { p_nombre: nombre, p_tipo: tipo, p_descripcion: texto(fd, 'descripcion') || null, p_documento_id: documento },
    `Formación nueva en el catálogo: «${nombre}»${codigo ? ` (${codigo})` : ''}`,
    { objeto: 'formacion' }
  )
  revalidatePath(RUTA_PLAN)
  return r.error ? { error: r.error } : { ok: r.ok }
}
