import type { Metadata } from 'next'
import Link from 'next/link'
import { puede, puedeDisenar, requerirSesion } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fechaCorta, fechaHora, hoyCaracas, numero } from '@/lib/plataforma/formato'
import { ESTADOS_ESCENARIO } from '@/lib/plataforma/tablas-organizacion'
import { ESTADO_LOTE } from '@/components/sistema/cambios/estado'
import { NuevoEscenario } from '@/components/sistema/organizacion/nuevo-escenario'
import { BOTON_CABECERA, CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { redirect } from 'next/navigation'

export const metadata: Metadata = { title: 'Escenarios y cambios · Organización y personas' }

const TONO_ESTADO: Record<string, string> = {
  borrador: 'bg-[#f1edfa] text-[#5a3f9e]',
  en_aprobacion: 'bg-[#fdf4e3] text-[#8a5a12]',
  aprobado: 'bg-[#e7f5ee] text-[#1f6f4b]',
  publicado: 'bg-[#e7f5ee] text-[#1f6f4b]',
  descartado: 'bg-[#eef0f3] text-marca-600',
}

/**
 * Escenarios y cambios (30-nov-2026, Organización y personas · fase 5; maqueta aprobada): en una sola pestaña, los
 * escenarios de diseño de la estructura —lista con lo que cambia cada uno contra la realidad de su fecha base y sus
 * choques; una fila abre el escenario: lienzo, comparar, choques y enviar— y el borrador «Mis cambios» de quien mira (lo
 * que edita en tablas, fichas y el lienzo). Los crea quien tiene «Escenarios» o quien edita la estructura; los aprueba
 * quien tiene «Aprobar cambios», y nunca su autor. Los escenarios de procesos siguen en Procesos › Herramientas.
 */
export default async function EscenariosPage({ searchParams }: PageProps<'/sistema/nucleo/escenarios'>) {
  const [sesion, sp] = await Promise.all([requerirSesion(), searchParams])
  // Sin escenarios ni estructura que editar, la pestaña lleva a «Mis cambios» (la vista que sí abre).
  if (!puedeDisenar(sesion)) redirect('/sistema/nucleo/escenarios/mis-cambios')
  const supabase = await createClient()
  const org = supabase.schema('org')
  const hoy = hoyCaracas()
  const [{ data: escenarios }, { data: cuentas }, { data: lotes }, { data: bandeja }] = await Promise.all([
    org
      .from('escenario')
      .select('id, nombre, descripcion, estado, fecha_base, vigente_desde, creado_por, creado_en')
      .eq('alcance', 'estructura')
      .eq('tipo', 'diseno')
      .order('creado_en', { ascending: false })
      .range(0, 99),
    supabase.schema('ui').rpc('escenarios').select('id, creado_por, altas, bajas, cambios, delta_dotacion').range(0, 199),
    org.from('escenario').select('id, estado, vigente_desde, creado_en, publicado_en, cambio(count)').eq('tipo', 'cambios').eq('creado_por', sesion.userId).order('creado_en', { ascending: false }).range(0, 9),
    // Lo que le toca decidir a quien mira (la misma Bandeja): lotes de cambios y escenarios de estructura.
    supabase.schema('flujo').rpc('bandeja'),
  ])
  const porDecidir = (bandeja ?? []).filter((p) => p.tipo_objeto === 'cambios' || p.tipo_objeto === 'escenario_estructura').length
  const porId = new Map((cuentas ?? []).map((c) => [c.id, c]))
  const vivos = (escenarios ?? []).filter((e) => e.estado !== 'descartado')
  const borradores = vivos.filter((e) => e.estado === 'borrador')
  // Los choques de cada borrador, contra la realidad de hoy (los mismos que niegan el envío).
  const choques = new Map<string, string[]>(
    await Promise.all(
      borradores.slice(0, 20).map(async (e) => {
        const { data } = await org.rpc('choques_escenario', { p_esc: e.id, p_fecha: hoy })
        return [e.id, ((data ?? []) as unknown[]).map((x) => (typeof x === 'string' ? x : String(Object.values(x as object)[0] ?? '')))] as [string, string[]]
      })
    )
  )
  const borrador = (lotes ?? []).find((l) => l.estado === 'borrador')
  const nBorrador = borrador ? ((borrador.cambio as unknown as { count: number }[] | null)?.[0]?.count ?? 0) : 0
  const enviados = (lotes ?? []).filter((l) => l.estado !== 'borrador').slice(0, 5)
  const crear = puedeDisenar(sesion, 'crear')
  const apruebo = puede(sesion, 'sistema:cambios', 'editar') || sesion.rol.nivel === 'admin'
  const mostrarDescartados = sp.descartados === '1'
  const lista = mostrarDescartados ? (escenarios ?? []) : vivos

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        titulo="Organización y personas"
        migas={[{ etiqueta: 'Escenarios y cambios' }]}
        acciones={
          <>
            {puede(sesion, 'sistema:escenarios') && (
              <Link href="/sistema/nucleo/procesos/escenarios" className={BOTON_CABECERA}>
                Escenarios de procesos
              </Link>
            )}
            {crear && <NuevoEscenario abierto={sp.nuevo === '1'} />}
          </>
        }
        descripcion={
          <>
            Diseña la estructura como debería ser sin tocar la de hoy (unidades, plazas, «reporta a», dotación) y compárala con la realidad. Toda edición directa también es una
            propuesta: va a tu borrador «Mis cambios». Aprueba quien tiene «Aprobar cambios»; <b className="font-semibold text-marca-700">quien hace el cambio no lo aprueba</b>.
          </>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-3" data-resumen-escenarios>
        <Link href="/sistema/nucleo/escenarios/mis-cambios" className="rounded-2xl border border-[#f3dfa0] bg-[#fffaf0] p-4 shadow-[var(--sombra-tarjeta)] hover:border-[#e8c55a]">
          <p className="text-[12px] font-semibold text-[#8a5a12]">Mi borrador de cambios</p>
          <p className="mt-1 text-[26px] leading-none font-bold text-marca-900 tabular-nums">
            {numero(nBorrador)} <span className="text-[13px] font-medium text-marca-500">sin enviar</span>
          </p>
          <p className="mt-2 text-[12px] text-marca-600">Lo que editaste en tablas, fichas y el lienzo. Se envía junto, con fecha y nota.</p>
        </Link>
        <div className="rounded-2xl border border-[var(--borde)] bg-white p-4 shadow-[var(--sombra-tarjeta)]">
          <p className="text-[12px] font-semibold text-marca-600">Escenarios de diseño</p>
          <p className="mt-1 text-[26px] leading-none font-bold text-marca-900 tabular-nums">
            {numero(borradores.length)} <span className="text-[13px] font-medium text-marca-500">en borrador</span>
          </p>
          <p className="mt-2 text-[12px] text-marca-600">{numero(vivos.filter((e) => e.estado === 'en_aprobacion').length)} en aprobación · {numero(vivos.filter((e) => e.estado === 'publicado').length)} publicados</p>
        </div>
        <Link href="/sistema/bandeja" className="rounded-2xl border border-[var(--borde)] bg-white p-4 shadow-[var(--sombra-tarjeta)] hover:border-marca-300">
          <p className="text-[12px] font-semibold text-marca-600">Por aprobar en la Bandeja</p>
          <p className="mt-1 text-[26px] leading-none font-bold text-marca-900 tabular-nums">{apruebo ? numero(porDecidir) : '—'}</p>
          <p className="mt-2 text-[12px] text-marca-600">{apruebo ? 'Lotes y escenarios esperando firma. Los tuyos los aprueba otra persona.' : 'Tu rol no aprueba cambios: lo hace quien tiene «Aprobar cambios».'}</p>
        </Link>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[var(--borde)] bg-white shadow-[var(--sombra-tarjeta)]" data-lista-escenarios>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--borde)] px-4 py-3">
          <h2 className="text-[14px] font-bold text-marca-900">Escenarios de estructura</h2>
          <Link href={mostrarDescartados ? '/sistema/nucleo/escenarios' : '/sistema/nucleo/escenarios?descartados=1'} className="text-[12px] text-marca-500 underline-offset-2 hover:underline">
            {mostrarDescartados ? 'Ocultar los descartados' : 'Ver también los descartados'}
          </Link>
        </div>
        {lista.length ? (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="bg-marca-50 text-left text-[11px] tracking-[0.06em] text-marca-500 uppercase">
                <tr>
                  <th className="px-4 py-2 font-semibold">Escenario</th>
                  <th className="px-3 py-2 font-semibold">Estado</th>
                  <th className="px-3 py-2 font-semibold">Fecha base</th>
                  <th className="px-3 py-2 font-semibold">Autor</th>
                  <th className="px-3 py-2 text-right font-semibold">Cambios</th>
                  <th className="px-3 py-2 text-right font-semibold">Δ dotación</th>
                  <th className="px-3 py-2 font-semibold">Choques</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--borde)]">
                {lista.map((e) => {
                  const c = porId.get(e.id)
                  const n = c ? (c.altas ?? 0) + (c.bajas ?? 0) + (c.cambios ?? 0) : null
                  const ch = choques.get(e.id)
                  const mio = e.creado_por === sesion.userId
                  return (
                    <tr key={e.id} className="hover:bg-marca-50">
                      <td className="px-4 py-2.5">
                        <Link href={`/sistema/nucleo/escenarios/${e.id}`} className="font-semibold text-marca-900 hover:text-acento-700">
                          ◆ {e.nombre}
                        </Link>
                        {e.descripcion && <span className="block max-w-[46ch] truncate text-[11.5px] text-marca-500">{e.descripcion}</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${TONO_ESTADO[e.estado] ?? ''}`}>{ESTADOS_ESCENARIO[e.estado] ?? e.estado}</span>
                        {e.vigente_desde && <span className="block text-[11px] text-marca-500">rige desde {fechaCorta(e.vigente_desde)}</span>}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">{fechaCorta(e.fecha_base)}</td>
                      <td className="px-3 py-2.5">
                        {c?.creado_por ?? '—'}
                        {mio && <span className="ml-1 text-[11px] text-marca-400">(tú)</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{n === null ? '—' : numero(n)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{c ? `${(c.delta_dotacion ?? 0) > 0 ? '+' : ''}${numero(c.delta_dotacion ?? 0)}` : '—'}</td>
                      <td className="px-3 py-2.5">
                        {e.estado !== 'borrador' ? (
                          <span className="text-marca-400">—</span>
                        ) : ch?.length ? (
                          <span className="rounded-md bg-[#fbeceb] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#a3241f]" title={ch.join('\n')}>
                            ▲ {ch.length} bloquea{ch.length === 1 ? '' : 'n'} el envío
                          </span>
                        ) : (
                          <span className="rounded-md bg-[#e7f5ee] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#1f6f4b]">✓ ninguno</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-8 text-center text-[13px] text-marca-500">
            Todavía no hay escenarios de estructura.{crear ? ' El primero se abre con «+ Nuevo escenario»: copia la estructura de hoy.' : ''}
          </p>
        )}
        <p className="border-t border-[var(--borde)] px-4 py-2.5 text-[11.5px] text-marca-500">
          Una fila abre el escenario: el lienzo en modo escenario, «Comparar e impacto», los choques y «Enviar a aprobación». Enviar se niega mientras haya choques (una plaza que
          cierra con gente, o algo que la realidad cambió después de la fecha base).
        </p>
      </section>

      <section className="mt-4 overflow-hidden rounded-2xl border border-[var(--borde)] bg-white shadow-[var(--sombra-tarjeta)]" data-mis-lotes>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--borde)] px-4 py-3">
          <h2 className="text-[14px] font-bold text-marca-900">Mis cambios</h2>
          <Link href="/sistema/nucleo/escenarios/mis-cambios" className={BOTON_CABECERA}>
            Abrir mi borrador ({numero(nBorrador)})
          </Link>
        </div>
        {enviados.length ? (
          <ul className="divide-y divide-[var(--borde)]">
            {enviados.map((l) => {
              const e = ESTADO_LOTE[l.estado] ?? { etiqueta: l.estado, clase: 'bg-[#eef0f3] text-marca-600' }
              const n = (l.cambio as unknown as { count: number }[] | null)?.[0]?.count ?? 0
              return (
                <li key={l.id}>
                  <Link href={`/sistema/nucleo/escenarios/cambios/${l.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-marca-50">
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${e.clase}`}>{e.etiqueta}</span>
                    <span className="min-w-0 flex-1 text-[13px] text-marca-900">
                      Lote de {numero(n)} cambio{n === 1 ? '' : 's'}
                      {l.vigente_desde ? ` · rige desde ${fechaCorta(l.vigente_desde)}` : ''}
                    </span>
                    <span className="text-[11.5px] text-marca-400">{fechaHora(l.publicado_en ?? l.creado_en)}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-4 py-5 text-center text-[13px] text-marca-500">Todavía no has enviado lotes de cambios.</p>
        )}
      </section>
    </>
  )
}
