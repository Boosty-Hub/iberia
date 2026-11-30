import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { puede, requerirSesion } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { leerContexto } from '@/lib/plataforma/servidor'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { EditarPlanCargo, NuevaFormacion } from '@/components/sistema/organizacion/plan-formacion'
import {
  EXIGENCIA,
  RECURSOS_EDITAR_PLAN,
  RECURSOS_VER_PLAN,
  RUTA_PLAN,
  SIMBOLO,
  TIPO_FORMACION,
  type CeldaPlan,
  type FilaPlan,
  type Formacion,
} from '@/lib/plataforma/plan-formacion'

export const metadata: Metadata = { title: 'Plan por cargo · Formación · Organización y personas' }

const VISTAS = [
  { clave: 'plazas', etiqueta: 'Cargos con plazas' },
  { clave: 'sugerencias', etiqueta: 'Con sugerencias por decidir' },
  { clave: 'todos', etiqueta: 'Todo el catálogo' },
] as const

/**
 * Formación › Plan por cargo (migración 20261130120000_plan_formacion_cargo): qué formación pide cada cargo, con su
 * fuente. Una columna por formación del catálogo (`org.formacion`) y una fila por cargo (`org.plan_formacion`, con la
 * RLS de quien mira). El plan de un cargo se PROPONE (`fijar_plan_formacion`) y rige cuando otra persona aprueba el lote;
 * lo sugerido por el levantamiento (lo que nombra la descripción del cargo) espera aquí hasta que alguien decide.
 */
export default async function PlanPorCargoPage({ searchParams }: PageProps<'/sistema/nucleo/formacion/plan'>) {
  const [sesion, sp] = await Promise.all([requerirSesion(), searchParams])
  if (!RECURSOS_VER_PLAN.some((r) => puede(sesion, r.recurso, r.accion))) redirect('/sistema?aviso=sin-permiso')
  const editar = RECURSOS_EDITAR_PLAN.some((r) => puede(sesion, r.recurso, r.accion))
  const ctx = await leerContexto(sp)
  const supabase = await createClient()
  const org = supabase.schema('org')
  const [{ data: cat, error: e1 }, { data: matriz, error: e2 }] = await Promise.all([
    org.from('formacion').select('id, clave, nombre, tipo, descripcion, documento_id, en_plataforma, activo, orden').order('orden'),
    org.rpc('plan_formacion', { p_al: ctx.al }),
  ])
  const formaciones = ((cat ?? []) as Formacion[]).filter((f) => f.activo)
  const docIds = formaciones.map((f) => f.documento_id).filter(Boolean) as string[]
  const { data: docs } = docIds.length ? await supabase.schema('sgc').from('documento').select('id, codigo, titulo').in('id', docIds) : { data: [] as { id: string; codigo: string | null; titulo: string }[] }
  const docDe = new Map((docs ?? []).map((d) => [d.id, d]))

  const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
  const ver = (VISTAS.find((v) => v.clave === uno(sp.ver))?.clave ?? 'plazas') as (typeof VISTAS)[number]['clave']
  const q = uno(sp.q).trim()
  const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const todas = ((matriz ?? []) as unknown as FilaPlan[]).map((f) => ({ ...f, plan: f.plan ?? {}, sugerencias: f.sugerencias ?? {} }))
  const conSug = todas.filter((f) => Object.keys(f.sugerencias).length > 0)
  const filas = todas
    .filter((f) => (ver === 'plazas' ? f.plazas > 0 : ver === 'sugerencias' ? Object.keys(f.sugerencias).length > 0 : true))
    .filter((f) => !q || plano(f.cargo).includes(plano(q)))

  const params = (extra: Record<string, string>) => {
    const u = new URLSearchParams()
    if (ver !== 'plazas') u.set('ver', ver)
    if (q) u.set('q', q)
    if (!ctx.esHoy) u.set('al', ctx.al)
    for (const [k, v] of Object.entries(extra)) u.set(k, v)
    return u.toString()
  }

  const celda = (rige: CeldaPlan | undefined, sug: CeldaPlan | undefined) => (
    <span className="inline-flex items-center gap-1">
      {rige ? (
        <span
          title={`${EXIGENCIA[rige.exigencia]}${rige.desde ? ` desde el ${rige.desde}` : ''}${rige.fuente ? ` · ${rige.fuente}` : ''}`}
          className={rige.exigencia === 'obligatoria' ? 'text-[15px] font-bold text-acento-600' : 'text-[15px] text-marca-500'}
        >
          {SIMBOLO[rige.exigencia]}
          <span className="sr-only">{EXIGENCIA[rige.exigencia]}</span>
        </span>
      ) : (
        <span className="text-marca-400">
          {SIMBOLO.no}
          <span className="sr-only">No aplica</span>
        </span>
      )}
      {sug && (
        <span className="rounded border border-dashed border-amber-500 px-1 text-[10.5px] font-semibold text-amber-800" title={sug.fuente ?? undefined}>
          sugerida {SIMBOLO[sug.exigencia]}
        </span>
      )}
    </span>
  )

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        migas={[{ etiqueta: 'Formación', href: '/sistema/nucleo/formacion' }, { etiqueta: 'Plan por cargo' }]}
        acciones={editar ? <NuevaFormacion /> : undefined}
        descripcion="Qué formación pide cada cargo: obligatoria o recomendada, con su fuente. Cambiar el plan de un cargo se propone (va a «Mis cambios») y rige cuando otra persona lo aprueba; lo anterior queda en su historia. El cumplimiento de cada persona sale en su ficha."
      />

      {(e1 || e2) && (
        <p role="alert" className="mb-3 rounded-lg bg-[#fbeceb] px-3 py-2 text-[12.5px] text-[#a3241f]">
          No se pudo leer el plan: {(e1 ?? e2)?.message}
        </p>
      )}

      <form method="get" action={RUTA_PLAN} className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px]">
        <div className="inline-flex overflow-hidden rounded-lg border border-[var(--borde)] bg-white">
          {VISTAS.map((v) => (
            <Link
              key={v.clave}
              href={`${RUTA_PLAN}?${new URLSearchParams({ ...(v.clave !== 'plazas' ? { ver: v.clave } : {}), ...(q ? { q } : {}) }).toString()}`}
              aria-current={ver === v.clave ? 'page' : undefined}
              className={`px-3 py-1.5 font-semibold ${ver === v.clave ? 'bg-[#2b2a28] text-white' : 'text-marca-700 hover:bg-marca-50'}`}
            >
              {v.etiqueta}
              {v.clave === 'sugerencias' ? ` (${conSug.length})` : ''}
            </Link>
          ))}
        </div>
        {ver !== 'plazas' && <input type="hidden" name="ver" value={ver} />}
        <label className="sr-only" htmlFor="buscar-cargo">
          Buscar un cargo
        </label>
        <input id="buscar-cargo" name="q" defaultValue={q} placeholder="Buscar un cargo…" className="h-8 w-56 rounded-md border border-[var(--borde)] bg-white px-2 outline-none focus:border-marca-500" />
        <button type="submit" className="h-8 rounded-md border border-[var(--borde)] bg-white px-3 font-semibold text-marca-700">
          Buscar
        </button>
        <span className="text-marca-500">
          {filas.length} {filas.length === 1 ? 'cargo' : 'cargos'}
        </span>
      </form>

      <section className="tarjeta mb-4 overflow-hidden p-0">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[720px] text-[12.5px]">
            <thead className="bg-[#f6f7f9] text-left text-[11.5px] text-marca-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Cargo</th>
                <th className="px-2 py-2 text-right font-semibold" title="Plazas vigentes · personas que las ocupan">
                  Plazas · personas
                </th>
                {formaciones.map((f) => (
                  <th key={f.id} className="px-2 py-2 text-center font-semibold" title={f.descripcion ?? undefined}>
                    {f.nombre}
                    {f.en_plataforma && <span className="block text-[10.5px] font-normal text-marca-500">lo registra la plataforma</span>}
                  </th>
                ))}
                {editar && <th className="px-2 py-2" />}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.cargo_id} className="border-t border-[var(--borde)]">
                  <td className="px-3 py-1.5">
                    <Link href={`${RUTA_PLAN}?${params({ ficha: `cargo:${f.cargo_id}`, fp: 'formacion' })}`} scroll={false} className="font-semibold text-marca-800 hover:underline">
                      {f.cargo}
                    </Link>
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-marca-600">
                    {f.plazas} · {f.ocupantes}
                  </td>
                  {formaciones.map((x) => (
                    <td key={x.id} className="px-2 py-1.5 text-center">
                      {celda(f.plan[x.id], f.sugerencias[x.id])}
                    </td>
                  ))}
                  {editar && (
                    <td className="px-2 py-1.5 text-right">
                      <EditarPlanCargo cargo={{ id: f.cargo_id, nombre: f.cargo }} formaciones={formaciones} plan={f.plan} sugerencias={f.sugerencias} />
                    </td>
                  )}
                </tr>
              ))}
              {!filas.length && (
                <tr>
                  <td colSpan={formaciones.length + 3} className="px-3 py-6 text-center text-marca-500">
                    {ver === 'sugerencias' ? 'No hay sugerencias por decidir.' : 'Ningún cargo coincide.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="border-t border-[var(--borde)] px-3 py-2 text-[11.5px] text-marca-500">
          ● obligatoria · ○ recomendada · — no aplica · <span className="rounded border border-dashed border-amber-500 px-1 text-amber-800">sugerida</span> la propone la descripción del cargo y espera a que alguien decida. Pasa el cursor por una marca para ver su fuente.
        </p>
      </section>

      <section className="tarjeta p-4">
        <h2 className="mb-2 text-[13px] font-semibold text-marca-800">El catálogo de formaciones</h2>
        <ul className="flex flex-col gap-2 text-[12.5px]">
          {formaciones.map((f) => {
            const d = f.documento_id ? docDe.get(f.documento_id) : null
            return (
              <li key={f.id} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-marca-800">{f.nombre}</span>
                <span className="text-marca-500">{TIPO_FORMACION[f.tipo] ?? f.tipo}</span>
                {d ? (
                  <Link href={`/sistema/nucleo/documentos/${d.id}`} className="text-acento-700 hover:underline">
                    {d.codigo ? `${d.codigo} · ` : ''}
                    {d.titulo}
                  </Link>
                ) : f.documento_id ? (
                  <span className="text-marca-500">documento restringido</span>
                ) : null}
                <span className="text-marca-500">· {f.en_plataforma ? 'el avance lo registra la plataforma' : 'el cumplimiento lo lleva Capital Humano'}</span>
                {f.descripcion && <span className="basis-full text-marca-600">{f.descripcion}</span>}
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
