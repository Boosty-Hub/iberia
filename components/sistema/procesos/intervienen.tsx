import Link from 'next/link'
import { puede, type Sesion } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { ROLES_CARGO_PROCESO, ROLES_GENERICOS, type RolGenerico } from '@/lib/types'
import { Chip } from './bloques'

const ORDEN = ['dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado'] as const
const BASE = '/sistema/nucleo/organizacion'

/**
 * Quién interviene en el proceso (30-nov-2026, Organización y personas · fase 4): el dueño y los cargos de
 * `org.cargo_proceso`, por rol, con su evidencia. Cada uno enlaza a su caja del organigrama (la plaza, desplegada y con
 * su ficha) o a la ficha del cargo; sin la casilla de la estructura, se leen sin enlace. Los sugeridos se confirman en
 * Organización y personas › Cargos › Por confirmar.
 */
export async function QuienInterviene({ refProceso, sesion }: { refProceso: string; sesion: Sesion }) {
  const supabase = await createClient()
  const { data } = await supabase.schema('org').rpc('cargos_de_proceso', { p_proceso: refProceso })
  const filas = data ?? []
  const estructura = puede(sesion, 'sistema:estructura')
  const porRol = new Map<string, typeof filas>()
  for (const f of filas) {
    const r = f.es_dueno ? 'dueno' : f.rol
    porRol.set(r, [...(porRol.get(r) ?? []), f])
  }
  const sugeridos = filas.filter((f) => f.estado === 'sugerido').length
  const dueno = filas.find((f) => f.es_dueno)
  return (
    <section className="overflow-hidden rounded-xl border border-[var(--borde)]" data-quien-interviene>
      <header className="flex flex-wrap items-center justify-between gap-2 bg-marca-50 px-3 py-2 text-[12.5px] font-semibold">
        <span>Quién interviene</span>
        <span className="font-normal text-marca-500">{filas.length ? `${filas.length} cargo${filas.length === 1 ? '' : 's'} · por rol` : 'sin cargos vinculados'}</span>
      </header>
      {!dueno && (
        <p className="border-t border-[var(--borde)] bg-oro-50 px-3 py-2 text-[12.5px] text-oro-900">
          Sin plaza dueña.{' '}
          {estructura && (
            <Link className="font-semibold underline" href={`${BASE}/cargos/por-confirmar?proceso=${refProceso}`}>
              {sugeridos ? 'Ver los sugeridos para confirmar' : 'Por confirmar'}
            </Link>
          )}
        </p>
      )}
      {ORDEN.filter((r) => porRol.has(r)).map((r) => (
        <div key={r} className="border-t border-[var(--borde)] px-3 py-2">
          <p className="mb-1 font-mono text-[10.5px] tracking-wider text-marca-500 uppercase">{ROLES_CARGO_PROCESO[r]}</p>
          <ul className="grid gap-1">
            {porRol.get(r)!.map((f) => {
              const nombre = f.cargo ?? ROLES_GENERICOS[f.rol_generico as RolGenerico] ?? f.rol_generico ?? 'Cargo'
              const href = !estructura ? null : f.plaza_ref ? `${BASE}?caja=p:${f.plaza_ref}&ficha=plaza:${f.plaza_ref}` : f.cargo_id ? `${BASE}/cargos?ficha=cargo:${f.cargo_id}` : null
              return (
                <li key={f.vinculo_id} className="grid gap-0.5 text-[13px]">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {href ? (
                      <Link href={href} className="font-medium text-marca-900 hover:text-acento-700 hover:underline" title={f.plaza_ref ? 'Abre su caja en el organigrama' : 'Abre la ficha del cargo'}>
                        {nombre}
                      </Link>
                    ) : (
                      <span className="font-medium">{nombre}</span>
                    )}
                    {f.es_dueno && <Chip tono="ok">plaza dueña</Chip>}
                    {f.estado === 'sugerido' && <Chip tono="sugerido">sugerido{f.confianza ? ` · ${f.confianza}` : ''}</Chip>}
                    {f.rol_generico && <Chip>genérico</Chip>}
                  </span>
                  {(f.cita || f.documento_codigo) && (
                    <span className="text-[11.5px] text-marca-500">
                      {f.documento_codigo ? `${f.documento_codigo}${f.cita ? ': ' : ''}` : ''}
                      {f.cita ? `«${f.cita.length > 110 ? `${f.cita.slice(0, 107)}…` : f.cita}»` : ''}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {sugeridos > 0 && estructura && (
        <p className="border-t border-[var(--borde)] px-3 py-2 text-[12px] text-marca-600">
          {sugeridos} sugerido{sugeridos === 1 ? '' : 's'} por los documentos.{' '}
          <Link className="font-semibold text-acento-700 underline-offset-2 hover:underline" href={`${BASE}/cargos/por-confirmar?proceso=${refProceso}`}>
            Confirmar o descartar →
          </Link>
        </p>
      )}
    </section>
  )
}
