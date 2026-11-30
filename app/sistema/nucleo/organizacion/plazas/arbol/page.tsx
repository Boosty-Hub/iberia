import type { Metadata } from 'next'
import { requerirPermiso } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fechaLarga } from '@/lib/plataforma/formato'
import { KpiMetrica, precargarMetricas } from '@/lib/plataforma/metricas'
import { leerContexto } from '@/lib/plataforma/servidor'
import { ArbolDependencias, type NodoDependencia } from '@/components/sistema/organizacion/arbol-dependencias'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { ocupantesCon } from '@/lib/plataforma/fichas/organizacion'

export const metadata: Metadata = { title: 'Árbol de dependencias · Plazas y dotación' }

const vigente = (d: string) => `[${d},${d}]`

/**
 * Plazas y dotación › Árbol de dependencias (30-nov-2026, Organización y personas · fase 4): las mismas plazas de la
 * tabla (`ui.plazas(al, esc)`, así las cifras cuadran con su pie), colgadas de la que dice «reporta a» en esa fecha (o
 * en el escenario). Del padrón, solo el nombre.
 */
export default async function ArbolDependenciasPage({ searchParams }: PageProps<'/sistema/nucleo/organizacion/plazas/arbol'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:estructura'), searchParams])
  const ctx = await leerContexto(sp)
  const supabase = await createClient()
  const org = supabase.schema('org')
  const [{ data: plazas }, { data: reporta }, { data: ocupantes }] = await Promise.all([
    supabase.schema('ui').rpc('plazas', { p_al: ctx.al, ...(ctx.esc ? { p_escenario: ctx.esc } : {}) }).select('ref, cargo, unidad, dotacion, ocupadas, vacantes, exceso, certeza').range(0, 4999),
    ctx.esc
      ? org.from('plaza').select('ref, reporta_a_ref').eq('escenario_id', ctx.esc).range(0, 4999)
      : org.from('plaza').select('ref, reporta_a_ref').is('escenario_id', null).filter('vigencia', 'cs', vigente(ctx.al)).range(0, 4999),
    org.from('ocupacion').select('plaza_ref, empleado_id').filter('vigencia', 'cs', vigente(ctx.al)).range(0, 4999).then(async (r) => ({ data: await ocupantesCon(supabase, r.data ?? []) })),
    precargarMetricas(['dotacion_aprobada', 'dotacion_ocupada', 'dotacion_vacantes', 'dotacion_por_encima'], ctx),
  ])
  const jefe = new Map((reporta ?? []).map((r) => [r.ref, r.reporta_a_ref]))
  const gente = new Map<string, string[]>()
  for (const o of ocupantes ?? []) {
    const n = (o.empleados as unknown as { nombre_completo: string } | null)?.nombre_completo
    if (n) gente.set(o.plaza_ref, [...(gente.get(o.plaza_ref) ?? []), n])
  }
  const nodos: NodoDependencia[] = (plazas ?? []).map((p) => ({
    ref: p.ref as string,
    padre: jefe.get(p.ref as string) ?? null,
    cargo: p.cargo ?? 'Plaza',
    unidad: p.unidad ?? '',
    dotacion: Number(p.dotacion) || 0,
    ocupadas: Number(p.ocupadas) || 0,
    vacantes: Number(p.vacantes) || 0,
    exceso: Number(p.exceso) || 0,
    inferida: p.certeza === 'inferencia',
    personas: (gente.get(p.ref as string) ?? []).sort((a, b) => a.localeCompare(b, 'es')),
  }))

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        titulo="Organización y personas"
        migas={[{ etiqueta: 'Plazas y dotación', href: '/sistema/nucleo/organizacion/plazas' }, { etiqueta: 'Árbol de dependencias' }]}
        descripcion={`El headcount por «reporta a», al ${fechaLarga(ctx.al)}${ctx.esc ? ', con los cambios del escenario' : ''}: de quién depende cada plaza, cuánta gente tiene y cuánta le cuelga. Cambiar un «reporta a» o una dotación se hace en la ficha de la plaza: propone, no escribe.`}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiMetrica clave="dotacion_aprobada" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="dotacion_ocupada" ctx={ctx} sesion={sesion} titulo="Ocupada" />
        <KpiMetrica clave="dotacion_vacantes" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="dotacion_por_encima" ctx={ctx} sesion={sesion} titulo="Por encima" />
      </div>
      <ArbolDependencias nodos={nodos} />
    </>
  )
}
