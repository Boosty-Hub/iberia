import type { Metadata } from 'next'
import Link from 'next/link'
import { puede, puedeDisenar, requerirPermiso } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fechaLarga, numero } from '@/lib/plataforma/formato'
import { dotacionPorDireccion } from '@/lib/plataforma/organizacion-datos'
import { leerContexto } from '@/lib/plataforma/servidor'
import { BarrasDotacion } from '@/components/sistema/organizacion/barras-dotacion'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { KpiMetrica, precargarMetricas, puedeVerMetrica, type Metrica } from '@/lib/plataforma/metricas'

export const metadata: Metadata = { title: 'Resumen · Organización y personas' }

const BASE = '/sistema/nucleo/organizacion'

type Alertas = {
  ocupaciones_por_nombre: number
  unidades_inferidas: number
  plazas_inferidas: number
  unidades_sin_plazas: number
  conciliacion_abierta: number
  requisiciones_en_ruta: number
}

const CIFRAS = [
  'dotacion_aprobada',
  'dotacion_ocupada',
  'dotacion_vacantes',
  'dotacion_por_encima',
  'personas_sin_plaza',
  'cargos_sin_descripcion',
  'procesos_sin_dueno',
  'vinculos_por_confirmar',
] as const

/**
 * Organización y personas · Resumen (30-nov-2026, fase 4; maqueta aprobada): la estructura y la gente al día de los
 * datos. **Todas las cifras salen del registro de métricas** (`ui.metrica` + una función `ui.m_*` por cifra): dotación
 * aprobada, ocupada, vacantes y por encima; personas sin plaza; cargos sin descripción; procesos sin dueño; y lo que está
 * por confirmar. «Lo que pide atención» lee esas mismas cifras (y las alertas de siempre de `ui.alertas_organizacion`),
 * cada una con el enlace a su tabla. Sin costos: viven en su pestaña 🔒.
 */
export default async function ResumenPage({ searchParams }: PageProps<'/sistema/nucleo/organizacion/resumen'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:estructura'), searchParams])
  const ctx = await leerContexto(sp)
  const supabase = await createClient()
  const conPlan = puede(sesion, 'sistema:dotacion')
  const disena = puedeDisenar(sesion)
  const [direcciones, { data: alertasCrudas }, metricas, { count: escenariosBorrador }, { data: miLote }] = await Promise.all([
    dotacionPorDireccion(supabase, ctx.al, conPlan),
    supabase.schema('ui').rpc('alertas_organizacion', { p_al: ctx.al }),
    precargarMetricas([...CIFRAS], ctx),
    disena ? supabase.schema('org').from('escenario').select('id', { count: 'exact', head: true }).eq('tipo', 'diseno').eq('alcance', 'estructura').eq('estado', 'borrador') : Promise.resolve({ count: null }),
    supabase.schema('org').from('escenario').select('id, cambio(count)').eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', sesion.userId).maybeSingle(),
  ])
  const a = (alertasCrudas ?? {}) as Partial<Alertas>
  const m = new Map(metricas.filter((x) => puedeVerMetrica(sesion, x) && !x.error).map((x) => [x.clave, x]))
  const v = (k: string) => Number(m.get(k)?.valor ?? 0) || 0
  const det = (k: string, d: string) => Number((m.get(k) as Metrica | undefined)?.detalle?.[d] ?? 0) || 0
  const misCambios = (miLote?.cambio as unknown as { count: number }[] | null)?.[0]?.count ?? 0
  const q = (href: string) => (ctx.esHoy ? href : `${href}${href.includes('?') ? '&' : '?'}al=${ctx.al}`)
  const conPlanAprobado = direcciones.some((d) => d.plan !== null)

  type Atencion = { n: number; texto: string; detalle?: string; href: string | null; tono: 'rojo' | 'ambar' | 'azul' | 'neutro' }
  const candidatas: Atencion[] = [
    ...(m.has('personas_sin_plaza') ? [{ n: v('personas_sin_plaza'), texto: 'personas activas sin plaza', detalle: `O falta la plaza o falta el movimiento. ${numero(det('personas_sin_plaza', 'a_mano'))} cargadas a mano.`, href: q(`${BASE}/personas?f.estructura=sin_plaza`), tono: 'rojo' as const }] : []),
    ...(m.has('dotacion_por_encima') ? [{ n: v('dotacion_por_encima'), texto: 'personas por encima de la dotación aprobada', detalle: `En ${numero(det('dotacion_por_encima', 'plazas_por_encima'))} plazas. Es un hallazgo, no un error de carga.`, href: q(`${BASE}/plazas?orden=exceso&dir=desc`), tono: 'rojo' as const }] : []),
    ...(m.has('vinculos_por_confirmar')
      ? [{ n: v('vinculos_por_confirmar'), texto: 'sugerencias por confirmar (vínculos cargo ↔ proceso y carriles de flujos)', detalle: `${numero(det('vinculos_por_confirmar', 'vinculos'))} vínculos (${numero(det('vinculos_por_confirmar', 'duenos'))} dueños) · ${numero(det('vinculos_por_confirmar', 'carriles'))} carriles con cargo sugerido · ${numero(det('vinculos_por_confirmar', 'carriles_sin_cargo'))} sin cargo.`, href: `${BASE}/cargos/por-confirmar`, tono: 'ambar' as const }]
      : []),
    ...(m.has('procesos_sin_dueno') ? [{ n: v('procesos_sin_dueno'), texto: 'procesos sin plaza dueña', detalle: `${numero(det('procesos_sin_dueno', 'duenos_sugeridos'))} con un dueño sugerido esperando confirmación.`, href: `${BASE}/cargos/por-confirmar?rol=dueno`, tono: 'ambar' as const }] : []),
    ...(m.has('cargos_sin_descripcion') ? [{ n: v('cargos_sin_descripcion'), texto: 'cargos activos sin descripción', detalle: `${numero(det('cargos_sin_descripcion', 'con_plaza'))} tienen plaza. Y ${numero(det('cargos_sin_descripcion', 'sin_vigente'))} descripciones sin versión vigente (por validar).`, href: `${BASE}/cargos`, tono: 'ambar' as const }] : []),
    ...(m.has('dotacion_vacantes') ? [{ n: det('dotacion_vacantes', 'plazas_vacias'), texto: 'plazas sin ningún titular', detalle: `${numero(v('dotacion_vacantes'))} puestos aprobados sin titular en total.`, href: q(`${BASE}/plazas?orden=ocupadas&dir=asc`), tono: 'azul' as const }] : []),
    { n: a.ocupaciones_por_nombre ?? 0, texto: 'ocupaciones casadas solo por el nombre del cargo: conviene confirmarlas', href: q(`${BASE}/personas?f.certeza=por_nombre_de_cargo`), tono: 'ambar' },
    { n: (a.unidades_inferidas ?? 0) + (a.plazas_inferidas ?? 0), texto: `datos inferidos por la carga (${numero(a.unidades_inferidas ?? 0)} unidades, ${numero(a.plazas_inferidas ?? 0)} plazas)`, href: q(`${BASE}/plazas?f.certeza=inferencia`), tono: 'azul' },
    { n: a.conciliacion_abierta ?? 0, texto: 'puntos abiertos en la cola de conciliación', href: '/sistema/nucleo/conciliacion?f.estado=abierto', tono: 'ambar' as const },
    ...(puede(sesion, 'sistema:requisiciones', 'crear') ? [{ n: a.requisiciones_en_ruta ?? 0, texto: 'requisiciones en su ruta de aprobación', href: `${BASE}/requisiciones?f.estado=en_aprobacion`, tono: 'neutro' as const }] : []),
    ...(disena ? [{ n: (escenariosBorrador ?? 0) + misCambios, texto: `escenario${escenariosBorrador === 1 ? '' : 's'} de diseño en borrador y cambios tuyos sin enviar`, detalle: `${numero(escenariosBorrador ?? 0)} escenario${escenariosBorrador === 1 ? '' : 's'} · ${numero(misCambios)} cambio${misCambios === 1 ? '' : 's'} en «Mis cambios».`, href: '/sistema/nucleo/escenarios', tono: 'neutro' as const }] : []),
  ]
  const atencion = candidatas.filter((x) => x.n > 0)
  const SIMBOLO: Record<string, string> = { rojo: '▲', ambar: '!', azul: 'i', neutro: '·' }
  const TONO: Record<string, string> = {
    rojo: 'bg-[#fbeceb] text-[#a3241f]',
    ambar: 'bg-[#fdf4e3] text-[#8a5a12]',
    azul: 'bg-[#eaf2fb] text-[#2f5f9a]',
    neutro: 'bg-[#eef0f3] text-marca-600',
  }

  // Las tres tarjetas de abajo: las mismas cifras, por partes (el complemento de una métrica no es otra métrica).
  const cargosTotal = Number(m.get('cargos_sin_descripcion')?.total ?? 0) || 0
  const descVigentes = det('cargos_sin_descripcion', 'vigentes')
  const descPorValidar = det('cargos_sin_descripcion', 'sin_vigente')
  const descSin = v('cargos_sin_descripcion')
  const procTotal = Number(m.get('procesos_sin_dueno')?.total ?? 0) || 0
  const procSin = v('procesos_sin_dueno')
  const pct = (n: number, t: number) => `${t ? (100 * n) / t : 0}%`

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        titulo="Organización y personas"
        migas={[{ etiqueta: 'Resumen' }]}
        descripcion={`La estructura y la gente de Iberia al ${fechaLarga(ctx.al)}: lo aprobado y lo ocupado, quién está sin plaza, qué cargos no tienen descripción, qué procesos no tienen dueño y qué falta confirmar. Cada cifra lleva a su tabla.`}
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4" data-resumen-cifras>
        <KpiMetrica clave="dotacion_aprobada" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="dotacion_ocupada" ctx={ctx} sesion={sesion} titulo="Ocupada" />
        <KpiMetrica clave="dotacion_vacantes" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="dotacion_por_encima" ctx={ctx} sesion={sesion} titulo="Por encima" />
        <KpiMetrica clave="personas_sin_plaza" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="cargos_sin_descripcion" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="procesos_sin_dueno" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="vinculos_por_confirmar" ctx={ctx} sesion={sesion} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="rounded-xl border border-[var(--borde)] bg-white p-4">
          <h2 className="text-[13px] font-semibold text-marca-800">Dotación por dirección{conPlan ? ', contra el plan' : ''}</h2>
          <p className="mb-3 text-[12px] text-marca-500">Ordenadas por tamaño. Una fila abre su detalle por unidad y cargo.</p>
          <BarrasDotacion
            titulo="Dotación aprobada, ocupada y plan por dirección"
            conPlan={conPlan}
            filas={direcciones.map((d) => ({
              clave: d.ref,
              etiqueta: d.nombre,
              aprobada: d.aprobada,
              ocupada: d.ocupada,
              plan: d.plan,
              porEncima: d.porEncima,
              enRequisicion: d.enRequisicion,
              href: conPlan ? q(`${BASE}/dotacion?f.direccion=${encodeURIComponent(d.nombre)}`) : `${BASE}?ficha=unidad:${d.ref}`,
            }))}
          />
          <p className="mt-3 text-[10.5px] text-marca-400">
            Fuente: plazas vigentes al {fechaLarga(ctx.al)}{conPlanAprobado ? ` y plan ${ctx.al.slice(0, 4)} aprobado` : ''}. La dirección es la unidad de tipo dirección más cercana hacia arriba.
          </p>
        </section>

        <section className="rounded-xl border border-[var(--borde)] bg-white p-4" data-pide-atencion>
          <h2 className="mb-2 text-[13px] font-semibold text-marca-800">Lo que pide atención</h2>
          {atencion.length ? (
            <ul className="flex flex-col gap-1">
              {atencion.map((x) => {
                const cuerpo = (
                  <>
                    <span className={`mt-0.5 grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1 text-[10px] font-bold ${TONO[x.tono]}`} aria-hidden>
                      {SIMBOLO[x.tono]}
                    </span>
                    <span className="min-w-0 flex-1 text-[12.5px] text-marca-700">
                      <strong className="font-semibold text-marca-900 tabular-nums">{numero(x.n)}</strong> {x.texto}
                      {x.detalle && <span className="block text-[11.5px] text-marca-500">{x.detalle}</span>}
                    </span>
                    {x.href && (
                      <span className="text-marca-400" aria-hidden>
                        ›
                      </span>
                    )}
                  </>
                )
                return (
                  <li key={x.texto}>
                    {x.href ? (
                      <Link href={x.href} className="flex items-start gap-2 rounded-lg px-1.5 py-1.5 hover:bg-marca-50">
                        {cuerpo}
                      </Link>
                    ) : (
                      <div className="flex items-start gap-2 px-1.5 py-1.5">{cuerpo}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="py-4 text-center text-sm text-marca-400">Nada pendiente.</p>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {m.has('cargos_sin_descripcion') && (
          <section className="rounded-xl border border-[var(--borde)] bg-white p-4">
            <h2 className="text-[13px] font-semibold text-marca-800">Descripciones de cargo</h2>
            <p className="mb-2 text-[12px] text-marca-500">{numero(cargosTotal)} cargos activos · cada descripción es un documento vivo del SGC</p>
            <div className="flex h-3.5 overflow-hidden rounded" aria-hidden>
              <i className="block h-full bg-[#1f8a5b]" style={{ width: pct(descVigentes, cargosTotal) }} />
              <i className="block h-full bg-[#e0b04a]" style={{ width: pct(descPorValidar, cargosTotal) }} />
              <i className="block h-full bg-[#dcdfe3]" style={{ width: pct(descSin, cargosTotal) }} />
            </div>
            <ul className="mt-2 grid gap-0.5 text-[12px] text-marca-600">
              <li>
                <b className="tabular-nums text-marca-900">{numero(descVigentes)}</b> vigentes
              </li>
              <li>
                <b className="tabular-nums text-marca-900">{numero(descPorValidar)}</b> por validar (separadas de los documentos viejos)
              </li>
              <li>
                <b className="tabular-nums text-marca-900">{numero(descSin)}</b> sin descripción: «Crear descripción» en la ficha del cargo
              </li>
            </ul>
            <Link href={`${BASE}/cargos`} className="mt-3 inline-block text-[12px] font-semibold text-acento-700 hover:underline">
              Ir a Cargos →
            </Link>
          </section>
        )}
        {m.has('procesos_sin_dueno') && (
          <section className="rounded-xl border border-[var(--borde)] bg-white p-4">
            <h2 className="text-[13px] font-semibold text-marca-800">Procesos con dueño</h2>
            <p className="mb-2 text-[12px] text-marca-500">{numero(procTotal)} procesos del mapa · el dueño es una plaza</p>
            <div className="flex h-3.5 overflow-hidden rounded" aria-hidden>
              <i className="block h-full bg-[#1f8a5b]" style={{ width: pct(procTotal - procSin, procTotal) }} />
              <i className="block h-full bg-[#e0b04a]" style={{ width: pct(det('procesos_sin_dueno', 'sin_plaza'), procTotal) }} />
              <i className="block h-full bg-[#dcdfe3]" style={{ width: pct(det('procesos_sin_dueno', 'sin_dueno'), procTotal) }} />
            </div>
            <ul className="mt-2 grid gap-0.5 text-[12px] text-marca-600">
              <li>
                <b className="tabular-nums text-marca-900">{numero(procTotal - procSin)}</b> con plaza dueña
              </li>
              <li>
                <b className="tabular-nums text-marca-900">{numero(det('procesos_sin_dueno', 'sin_plaza'))}</b> con el dueño solo como texto
              </li>
              <li>
                <b className="tabular-nums text-marca-900">{numero(det('procesos_sin_dueno', 'sin_dueno'))}</b> sin dueño
              </li>
            </ul>
            <Link href={`${BASE}/cargos/por-confirmar?rol=dueno`} className="mt-3 inline-block text-[12px] font-semibold text-acento-700 hover:underline">
              Confirmar dueños sugeridos →
            </Link>
          </section>
        )}
        <section className="rounded-xl border border-[var(--borde)] bg-white p-4">
          <h2 className="text-[13px] font-semibold text-marca-800">Escenarios y cambios</h2>
          <p className="mb-2 text-[12px] text-marca-500">Nada entra a la realidad sin firma, y quien hace el cambio no lo aprueba.</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12.5px]">
            {disena && (
              <>
                <dt className="text-marca-500">Escenarios de diseño</dt>
                <dd className="tabular-nums">{numero(escenariosBorrador ?? 0)} en borrador</dd>
              </>
            )}
            <dt className="text-marca-500">Mis cambios</dt>
            <dd className="tabular-nums">{numero(misCambios)} sin enviar</dd>
          </dl>
          <Link href="/sistema/nucleo/escenarios" className="mt-3 inline-block text-[12px] font-semibold text-acento-700 hover:underline">
            Abrir escenarios y cambios →
          </Link>
        </section>
      </div>
    </>
  )
}
