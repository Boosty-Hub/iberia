import type { Metadata } from 'next'
import Link from 'next/link'
import { puede, requerirPermiso } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { numero, plano } from '@/lib/plataforma/formato'
import { ROLES_CARGO_PROCESO, ROLES_GENERICOS, type RolGenerico } from '@/lib/types'
import { BandejaPorConfirmar, type GrupoPorConfirmar, type ItemPorConfirmar } from '@/components/sistema/organizacion/bandeja-por-confirmar'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Por confirmar · Cargos · Organización y personas' }

const BASE = '/sistema/nucleo/organizacion'
const POR_PAGINA = 20
const ROLES = ['dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado'] as const
const ETIQUETAS: Record<string, string> = { ...ROLES_CARGO_PROCESO, sugerido: 'Cargo sugerido', sin_cargo: 'Sin cargo' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** «3.1.10» después de «3.1.9»: por números, no por letras. */
function compararCodigo(a: string, b: string): number {
  // Sin código (procesos que el mapa todavía no numera), al final.
  if ((a === '—') !== (b === '—')) return a === '—' ? 1 : -1
  const x = a.split('.').map((n) => Number.parseInt(n, 10))
  const y = b.split('.').map((n) => Number.parseInt(n, 10))
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (Number.isNaN(x[i]) ? -1 : (x[i] ?? -1)) - (Number.isNaN(y[i]) ? -1 : (y[i] ?? -1))
    if (d) return d
  }
  return a.localeCompare(b, 'es')
}

/**
 * Cargos › Por confirmar (30-nov-2026, Organización y personas · fase 3): lo que el levantamiento sugirió y falta que una
 * persona confirme, con su cita. Dos vistas: los **vínculos cargo ↔ proceso** (dueño, aprueba, revisa, ejecuta, apoya,
 * informado; `org.vinculos_por_confirmar`) y los **carriles de los flujos** con el cargo por confirmar
 * (`sgc.carriles_por_confirmar`). Se marcan uno a uno o por proceso y se confirman o descartan en lote: es una propuesta
 * que aprueba otra persona (nunca quien la hace).
 */
export default async function PorConfirmarPage({ searchParams }: PageProps<'/sistema/nucleo/organizacion/cargos/por-confirmar'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:estructura'), searchParams])
  const uno = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const tipo = uno('tipo') === 'carriles' ? 'carriles' : 'vinculos'
  const rol = uno('rol')
  const confianza = uno('confianza')
  const enlace = uno('enlace')
  const q = uno('q').trim()
  const cargo = UUID.test(uno('cargo')) ? uno('cargo') : null
  const proceso = UUID.test(uno('proceso')) ? uno('proceso') : null
  const pagina = Math.max(1, Number.parseInt(uno('pag') || '1', 10) || 1)
  const supabase = await createClient()
  const verProcesos = puede(sesion, 'sistema:procesos')
  const verDocs = puede(sesion, 'sistema:documentos')

  // Todo lo sugerido (unos miles de filas: se pagina de a mil, Supabase corta ahí sin avisar).
  type V = { vinculo_id: string; proceso_ref: string; proceso_codigo: string | null; proceso: string; cargo_id: string | null; cargo: string | null; rol_generico: string | null; rol: string; plazas_del_cargo: number; confianza: string | null; documento_id: string | null; documento_codigo: string | null; cita: string | null; evidencias: number; dueno_actual: string | null }
  const vinculos: V[] = []
  for (let desde = 0; ; desde += 1000) {
    const { data } = await supabase.schema('org').rpc('vinculos_por_confirmar', { ...(cargo ? { p_cargo: cargo } : {}), ...(proceso ? { p_proceso: proceso } : {}) }).range(desde, desde + 999)
    vinculos.push(...((data ?? []) as V[]))
    if (!data || data.length < 1000) break
  }
  const { data: carrilesCrudos } = await supabase.schema('sgc').rpc('carriles_por_confirmar', cargo ? { p_cargo: cargo } : {}).range(0, 1999)
  const carriles = (carrilesCrudos ?? []).filter((k) => !proceso || k.proceso_ref === proceso)
  const { data: nombreCargo } = cargo ? await supabase.schema('org').from('cargo').select('nombre').eq('id', cargo).maybeSingle() : { data: null }
  const nombreProceso = proceso ? (vinculos.find((v) => v.proceso_ref === proceso)?.proceso ?? carriles[0]?.proceso ?? 'ese proceso') : null

  const busca = plano(q).toLowerCase()
  const calza = (...t: (string | null)[]) => !busca || plano(t.filter(Boolean).join(' ')).toLowerCase().includes(busca)
  const vFiltrados = vinculos.filter((v) => (!rol || v.rol === rol) && (!confianza || v.confianza === confianza) && calza(v.proceso_codigo, v.proceso, v.cargo, v.cita, v.documento_codigo))
  const kFiltrados = carriles.filter((k) => (!enlace || k.enlace === enlace) && calza(k.proceso_codigo, k.proceso, k.flujo, k.escrito, k.cargo, k.nombre))

  // Agrupar por proceso, en el orden del mapa.
  const grupos = new Map<string, GrupoPorConfirmar>()
  const grupo = (ref: string, codigo: string | null, nombre: string) => {
    let g = grupos.get(ref)
    if (!g) grupos.set(ref, (g = { ref, codigo: codigo ?? '—', nombre, href: verProcesos ? `/sistema/nucleo/procesos/${ref}` : `${BASE}/cargos/por-confirmar?proceso=${ref}`, items: [] }))
    return g
  }
  if (tipo === 'vinculos') {
    for (const v of vFiltrados) {
      const it: ItemPorConfirmar = {
        id: v.vinculo_id,
        rol: v.rol,
        quien: v.cargo ?? ROLES_GENERICOS[v.rol_generico as RolGenerico] ?? v.rol_generico ?? 'Cargo',
        cita: v.cita ? (v.cita.length > 220 ? `${v.cita.slice(0, 217)}…` : v.cita) : null,
        documento: v.documento_codigo && v.documento_id && verDocs ? { codigo: v.documento_codigo, href: `/sistema/nucleo/documentos/${v.documento_id}` } : null,
        confianza: v.confianza,
        detalle:
          [
            v.rol === 'dueno' ? `Hoy: ${v.dueno_actual ? `dueña la plaza de ${v.dueno_actual}` : 'sin plaza dueña'}` : null,
            v.rol === 'dueno' && v.plazas_del_cargo > 1 ? `el cargo tiene ${v.plazas_del_cargo} plazas: la dueña se elige en la ficha del cargo` : null,
            v.rol === 'dueno' && v.plazas_del_cargo === 0 ? 'el cargo no tiene plaza vigente: no puede ser dueño todavía' : null,
            v.rol_generico ? 'rol genérico: se resuelve por la unidad del dueño' : null,
            v.evidencias > 1 ? `${v.evidencias} documentos lo dicen` : null,
          ]
            .filter(Boolean)
            .join(' · ') || null,
        confirmable: true,
        href: v.cargo_id ? `${BASE}/cargos/por-confirmar?cargo=${v.cargo_id}` : null,
      }
      grupo(v.proceso_ref, v.proceso_codigo, v.proceso).items.push(it)
    }
  } else {
    for (const k of kFiltrados) {
      const it: ItemPorConfirmar = {
        id: `${k.version_id}|${k.carril}`,
        rol: k.enlace,
        quien: k.enlace === 'sugerido' ? (k.cargo ?? k.nombre ?? 'Cargo') : (k.escrito ?? k.nombre ?? 'Sin cargo'),
        // Lo que dice el original, cuando no es el nombre que se muestra (en un carril sin cargo, lo es).
        cita: k.enlace === 'sugerido' && k.escrito && k.escrito !== k.cargo ? k.escrito : null,
        documento: null,
        confianza: null,
        detalle: [`Flujo «${k.flujo}»${k.version_estado === 'propuesta' ? ' (propuesta por validar)' : ''}`, `${k.actividades} actividad${k.actividades === 1 ? '' : 'es'} en el carril`, k.nota, k.abierta ? 'el flujo tiene un borrador o una revisión abierta: se decide ahí' : null, k.enlace === 'sin_cargo' ? 'sin cargo sugerido: se elige en el flujo del proceso' : null]
          .filter(Boolean)
          .join(' · '),
        confirmable: !k.abierta && (k.enlace === 'sugerido' || false),
        href: verProcesos ? `/sistema/nucleo/procesos/${k.proceso_ref}?p=flujo` : null,
      }
      grupo(k.proceso_ref, k.proceso_codigo, k.proceso).items.push(it)
    }
  }
  const todos = [...grupos.values()].sort((a, b) => compararCodigo(a.codigo, b.codigo))
  const paginas = Math.max(1, Math.ceil(todos.length / POR_PAGINA))
  const pag = Math.min(pagina, paginas)
  const visibles = todos.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA)
  const puedeActuar = tipo === 'vinculos' ? puede(sesion, 'sistema:estructura', 'editar') || puede(sesion, 'sistema:procesos', 'editar') : puede(sesion, 'sistema:procesos', 'editar')

  const conServidor = (cambios: Record<string, string | null>) => {
    const p = new URLSearchParams()
    const base: Record<string, string> = { tipo: tipo === 'carriles' ? 'carriles' : '', rol, confianza, enlace, q, cargo: cargo ?? '', proceso: proceso ?? '' }
    for (const [k, v] of Object.entries({ ...base, ...cambios })) if (v) p.set(k, v)
    const s = p.toString()
    return `${BASE}/cargos/por-confirmar${s ? `?${s}` : ''}`
  }
  const chip = (activo: boolean, href: string, texto: string, n?: number) => (
    <Link key={texto} href={href} aria-current={activo ? 'true' : undefined} className={cn('inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] whitespace-nowrap', activo ? 'border-[#2b2a28] bg-[#2b2a28] font-semibold text-white' : 'border-[var(--borde)] bg-white text-marca-700 hover:bg-marca-50')}>
      {texto}
      {n !== undefined && <b className={cn('tabular-nums', activo ? 'text-white' : 'text-marca-900')}>{numero(n)}</b>}
    </Link>
  )
  const nRol = (r: string) => vinculos.filter((v) => v.rol === r && (!confianza || v.confianza === confianza)).length

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        titulo="Organización y personas"
        migas={[{ etiqueta: 'Cargos', href: `${BASE}/cargos` }, { etiqueta: 'Por confirmar' }]}
        cuentas={{ [`${BASE}/cargos`]: vinculos.length + carriles.filter((k) => k.enlace === 'sugerido').length }}
        descripcion={
          <>
            Lo que el levantamiento de los documentos sugirió y falta que una persona confirme, con su cita. Marca uno a uno o todo un proceso y decide en lote.{' '}
            <b className="font-semibold text-marca-700">Confirmar o descartar no escribe: propone</b>, y entra cuando lo aprueba otra persona con «Aprobar cambios».
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex rounded-lg border border-[var(--borde)] bg-white p-0.5">
          {[
            ['vinculos', `Vínculos cargo ↔ proceso · ${numero(vinculos.length)}`],
            ['carriles', `Carriles de flujos · ${numero(carriles.length)}`],
          ].map(([k, t]) => (
            <Link key={k} href={conServidor({ tipo: k === 'carriles' ? 'carriles' : '', rol: null, confianza: null, enlace: null, pag: null })} aria-current={tipo === k ? 'page' : undefined} className={cn('inline-flex min-h-8 items-center rounded-md px-3 text-xs whitespace-nowrap', tipo === k ? 'bg-[#2b2a28] font-semibold text-white' : 'text-marca-600 hover:bg-marca-50')}>
              {t}
            </Link>
          ))}
        </span>
        {(cargo || proceso) && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2f5f9a]/30 bg-[#eaf2fb] px-3 py-1 text-[12px] text-[#2f5f9a]">
            {cargo ? `Cargo: ${nombreCargo?.nombre ?? '—'}` : `Proceso: ${nombreProceso}`}
            <Link href={conServidor({ cargo: null, proceso: null, pag: null })} className="font-semibold hover:underline" aria-label="Quitar el filtro">
              ✕
            </Link>
          </span>
        )}
        <form action={`${BASE}/cargos/por-confirmar`} className="ml-auto flex min-w-[220px] flex-1 justify-end gap-1.5 sm:max-w-sm">
          {tipo === 'carriles' && <input type="hidden" name="tipo" value="carriles" />}
          {rol && <input type="hidden" name="rol" value={rol} />}
          {cargo && <input type="hidden" name="cargo" value={cargo} />}
          {proceso && <input type="hidden" name="proceso" value={proceso} />}
          <label className="sr-only" htmlFor="buscar-por-confirmar">
            Buscar proceso, cargo o cita
          </label>
          <input id="buscar-por-confirmar" name="q" defaultValue={q} placeholder="Buscar proceso, cargo o cita…" className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--borde)] bg-white px-3 text-[13px]" />
          <button type="submit" className="h-9 rounded-lg border border-[var(--borde)] bg-white px-3 text-[12px] font-medium hover:bg-marca-50">
            Buscar
          </button>
        </form>
      </div>

      <div className="mb-3 flex max-w-full flex-wrap gap-1.5" data-filtros-por-confirmar>
        {tipo === 'vinculos' ? (
          <>
            {chip(!rol, conServidor({ rol: null, pag: null }), 'Todos', vinculos.filter((v) => !confianza || v.confianza === confianza).length)}
            {ROLES.map((r) => chip(rol === r, conServidor({ rol: r, pag: null }), ROLES_CARGO_PROCESO[r], nRol(r)))}
            <span className="mx-1 w-px self-stretch bg-[var(--borde)]" aria-hidden />
            {(['alta', 'media', 'baja'] as const).map((c) => chip(confianza === c, conServidor({ confianza: confianza === c ? null : c, pag: null }), `Confianza ${c}`, vinculos.filter((v) => v.confianza === c && (!rol || v.rol === rol)).length))}
          </>
        ) : (
          <>
            {chip(!enlace, conServidor({ enlace: null, pag: null }), 'Todos', carriles.length)}
            {chip(enlace === 'sugerido', conServidor({ enlace: 'sugerido', pag: null }), 'Con cargo sugerido', carriles.filter((k) => k.enlace === 'sugerido').length)}
            {chip(enlace === 'sin_cargo', conServidor({ enlace: 'sin_cargo', pag: null }), 'Sin cargo', carriles.filter((k) => k.enlace === 'sin_cargo').length)}
          </>
        )}
      </div>

      {!puedeActuar && (
        <p className="mb-3 rounded-xl border border-[var(--borde)] bg-white px-4 py-2.5 text-[12.5px] text-marca-600">
          {tipo === 'vinculos' ? 'Tu rol lee lo que está por confirmar; lo confirma quien edita la estructura o los procesos.' : 'Los carriles de un flujo los confirma quien edita los procesos.'}
        </p>
      )}

      {visibles.length ? (
        <BandejaPorConfirmar tipo={tipo} grupos={visibles} puedeActuar={puedeActuar} etiquetasRol={ETIQUETAS} />
      ) : (
        <p className="rounded-2xl border border-[var(--borde)] bg-white px-4 py-10 text-center text-[13px] text-marca-500">Nada por confirmar con estos filtros.</p>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-marca-600">
          <span>
            Procesos {numero((pag - 1) * POR_PAGINA + 1)}–{numero(Math.min(todos.length, pag * POR_PAGINA))} de {numero(todos.length)} · {numero(tipo === 'vinculos' ? vFiltrados.length : kFiltrados.length)} por confirmar
          </span>
          <span className="flex gap-1.5">
            {pag > 1 && (
              <Link href={conServidor({ pag: String(pag - 1) })} className="inline-flex h-8 items-center rounded-lg border border-[var(--borde)] bg-white px-3 hover:bg-marca-50">
                ‹ Anterior
              </Link>
            )}
            <span className="inline-flex h-8 items-center px-2 tabular-nums">
              {pag} / {paginas}
            </span>
            {pag < paginas && (
              <Link href={conServidor({ pag: String(pag + 1) })} className="inline-flex h-8 items-center rounded-lg border border-[var(--borde)] bg-white px-3 hover:bg-marca-50">
                Siguiente ›
              </Link>
            )}
          </span>
        </nav>
      )}
    </>
  )
}
