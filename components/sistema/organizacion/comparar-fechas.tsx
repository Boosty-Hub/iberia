import 'server-only'
import type { Sesion } from '@/lib/auth'
import { fechaCorta, fechaLarga, numero } from '@/lib/plataforma/formato'
import { KpiMetrica } from '@/lib/plataforma/metricas'
import { createClient } from '@/lib/supabase/server'
import { BarrasDotacion } from './barras-dotacion'

/**
 * «Comparar fechas» y la evolución de la dotación (29-nov-2026, Gabriel: «que todo quede como versiones anteriores
 * para saber cómo se ha movido»). Las dos salen de la base sobre `org.estructura_al`: `org.comparar_fechas(a, b)` da cada
 * diferencia (unidades, plazas, dependencias, dotación, ocupantes y cargos) y `org.dotacion_por_mes` la dotación al cierre
 * de cada mes. Las cifras de cada fecha son las métricas del registro (`dotacion_aprobada`, `dotacion_ocupada`) a esa fecha.
 */

type Fila = { objeto: string; ref: string; nombre: string | null; cambio: string; antes: Record<string, unknown> | null; despues: Record<string, unknown> | null }
type Mes = { mes: string; al: string; unidades: number; plazas: number; aprobada: number; ocupada: number; por_encima: number; vacantes: number }

const GRUPOS: { objeto: string; titulo: string }[] = [
  { objeto: 'unidad', titulo: 'Unidades' },
  { objeto: 'plaza', titulo: 'Plazas' },
  { objeto: 'ocupante', titulo: 'Personas en plazas' },
  { objeto: 'cargo', titulo: 'Cargos' },
]
const CAMBIO: Record<string, string> = {
  alta: 'Nueva',
  baja: 'Ya no está',
  renombre: 'Renombrada',
  movimiento: 'Se movió',
  cambio: 'Cambió',
  cargo: 'Cambió de cargo',
  dotacion: 'Cambió la dotación',
  dependencia: 'Cambió a quién reporta',
  entra: 'Entra',
  sale: 'Sale',
  nivel: 'Cambió el nivel',
}
const TONO: Record<string, string> = {
  alta: 'bg-[#e7f5ee] text-[#1f6f4b]',
  entra: 'bg-[#e7f5ee] text-[#1f6f4b]',
  baja: 'bg-[#fbeceb] text-[#a3241f]',
  sale: 'bg-[#fbeceb] text-[#a3241f]',
}
const ETIQUETA: Record<string, string> = {
  nombre: 'nombre',
  tipo: 'tipo',
  sede: 'sede',
  depende_de: 'depende de',
  cargo: 'cargo',
  unidad: 'unidad',
  dotacion: 'dotación',
  ocupadas: 'titulares',
  estado: 'estado',
  reporta_a: 'reporta a',
  plaza: 'plaza',
  familia: 'familia',
  nivel: 'nivel',
  activo: 'activo',
}

function texto(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'sí' : 'no'
  return String(v)
}

/** Lo que cambió entre antes y después, campo por campo («dotación 2 → 3»); en un alta o una baja, lo que había. */
function detalle(f: Fila): string {
  const a = f.antes ?? {}
  const d = f.despues ?? {}
  if (!f.antes || !f.despues) {
    const lado = f.despues ?? f.antes ?? {}
    return Object.entries(lado)
      .filter(([k, v]) => v !== null && v !== '' && k !== 'nombre')
      .map(([k, v]) => `${ETIQUETA[k] ?? k}: ${texto(v)}`)
      .join(' · ')
  }
  return Object.keys({ ...a, ...d })
    .filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(d[k] ?? null))
    .map((k) => `${ETIQUETA[k] ?? k}: ${texto(a[k])} → ${texto(d[k])}`)
    .join(' · ')
}

const restarDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) - n * 86400e3).toISOString().slice(0, 10)
const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

export async function CompararFechas({ sesion, sp, hoy }: { sesion: Sesion; sp: Record<string, string | string[] | undefined>; hoy: string }) {
  const b = esFecha(sp.cb) && sp.cb <= hoy ? sp.cb : hoy
  const a = esFecha(sp.ca) && sp.ca < b ? sp.ca : restarDias(b, 30)
  const desde = `${restarDias(hoy, 330).slice(0, 7)}-01`
  const supabase = await createClient()
  const org = supabase.schema('org')
  const [{ data: filas, error }, { data: meses }] = await Promise.all([org.rpc('comparar_fechas', { p_a: a, p_b: b }), org.rpc('dotacion_por_mes', { p_desde: desde })])
  const lista = (filas ?? []) as Fila[]
  // Los meses antes de que hubiera estructura cargada no dicen nada: se omiten.
  const serie = ((meses ?? []) as Mes[]).filter((m, i, t) => m.aprobada > 0 || t.slice(0, i).some((x) => x.aprobada > 0))
  const cuenta = (objeto: string) => lista.filter((f) => f.objeto === objeto).length

  return (
    <section aria-labelledby="t-comparar" className="mb-8 space-y-4">
      <div className="tarjeta p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 id="t-comparar" className="text-sm font-semibold text-marca-900">
              Comparar fechas
            </h2>
            <p className="mt-0.5 text-xs text-pretty text-marca-500">
              La estructura del {fechaLarga(a)} contra la del {fechaLarga(b)}: qué unidades, plazas, dependencias, dotación, personas y cargos cambiaron.
            </p>
          </div>
          <form method="get" className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-0.5 text-xs text-marca-600">
              Fecha A
              <input type="date" name="ca" defaultValue={a} max={hoy} className="campo h-9 w-40" />
            </label>
            <label className="flex flex-col gap-0.5 text-xs text-marca-600">
              Fecha B
              <input type="date" name="cb" defaultValue={b} max={hoy} className="campo h-9 w-40" />
            </label>
            <button type="submit" className="btn-primario h-9">
              Comparar
            </button>
          </form>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiMetrica clave="dotacion_aprobada" ctx={{ al: a, esc: null }} sesion={sesion} titulo={`Aprobada al ${fechaCorta(a)}`} sinTendencia />
          <KpiMetrica clave="dotacion_aprobada" ctx={{ al: b, esc: null }} sesion={sesion} titulo={`Aprobada al ${fechaCorta(b)}`} sinTendencia />
          <KpiMetrica clave="dotacion_ocupada" ctx={{ al: a, esc: null }} sesion={sesion} titulo={`Ocupada al ${fechaCorta(a)}`} sinTendencia />
          <KpiMetrica clave="dotacion_ocupada" ctx={{ al: b, esc: null }} sesion={sesion} titulo={`Ocupada al ${fechaCorta(b)}`} sinTendencia />
        </div>

        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-[#fbeceb] px-3 py-2 text-sm text-[#a3241f]">
            No se pudo comparar: {error.message}
          </p>
        ) : !lista.length ? (
          <p className="mt-4 rounded-lg border border-dashed border-marca-200 px-3 py-4 text-center text-sm text-marca-500">Entre esas dos fechas la estructura no cambió.</p>
        ) : (
          <>
            <p className="mt-4 text-xs text-marca-600">
              {GRUPOS.map((g) => `${g.titulo}: ${numero(cuenta(g.objeto))}`).join(' · ')}
            </p>
            <div className="mt-2 space-y-2">
              {GRUPOS.filter((g) => cuenta(g.objeto)).map((g) => {
                const de = lista.filter((f) => f.objeto === g.objeto)
                return (
                  <details key={g.objeto} open={de.length <= 12} className="rounded-xl border border-marca-200/70">
                    <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-semibold text-marca-800">
                      {g.titulo}
                      <span className="text-xs font-normal text-marca-500">{numero(de.length)}</span>
                    </summary>
                    <ul className="divide-y divide-marca-100 border-t border-marca-100">
                      {de.slice(0, 200).map((f) => (
                        <li key={`${f.objeto}-${f.ref}-${f.cambio}-${JSON.stringify(f.despues?.plaza ?? f.antes?.plaza ?? '')}`} className="flex flex-col gap-1 px-3 py-2 text-sm sm:flex-row sm:items-baseline sm:gap-3">
                          <span className={`inline-flex w-fit shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${TONO[f.cambio] ?? 'bg-[#eef0f3] text-marca-600'}`}>{CAMBIO[f.cambio] ?? f.cambio}</span>
                          <span className="min-w-0">
                            <span className="font-medium text-marca-900">{f.nombre ?? '—'}</span>
                            <span className="block text-xs text-pretty text-marca-500">{detalle(f) || '—'}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                    {de.length > 200 && <p className="px-3 py-2 text-xs text-marca-500">Y {numero(de.length - 200)} más.</p>}
                  </details>
                )
              })}
            </div>
          </>
        )}
      </div>

      <div className="tarjeta p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-marca-900">La dotación mes a mes</h2>
        <p className="mt-0.5 mb-3 text-xs text-marca-500">Aprobada y ocupada al cierre de cada mes (el mes en curso, a hoy). Sale de las versiones de las plazas y sus ocupaciones.</p>
        <BarrasDotacion
          titulo="Dotación aprobada y ocupada por mes"
          conPlan={false}
          filas={serie.map((m) => ({
            clave: m.mes,
            etiqueta: `${new Intl.DateTimeFormat('es-VE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m.mes}T12:00:00Z`))}${m.al !== hoy ? '' : ' (a hoy)'} · ${numero(m.plazas)} plazas`,
            aprobada: m.aprobada,
            ocupada: m.ocupada,
            porEncima: m.por_encima,
            href: `?ca=${m.al}&cb=${b}`,
          }))}
        />
      </div>
    </section>
  )
}
