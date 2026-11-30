import type { Metadata } from 'next'
import Link from 'next/link'
import { EncabezadoPagina, Insignia } from '@/components/ui'
import { puede, requerirPermiso } from '@/lib/auth'
import { legible } from '@/lib/certificado'
import { mejorFicha } from '@/lib/coincidencia'
import { NIVELES, type Nivel } from '@/lib/permisos'
import { createClient } from '@/lib/supabase/server'
import { cn, formatFecha } from '@/lib/utils'
import { ORGANIZACIONES, type Organizacion } from '@/lib/types'
import { alternarActivo, cambiarRol, desenlazarFicha, eliminarUsuario, enlazarFicha } from './acciones'
import { BotonEliminar, NuevoUsuario, SelectorRol } from './controles'
import { TutorialDeRuta } from '@/components/sistema/ui/tutorial-de-ruta'

export const metadata: Metadata = { title: 'Usuarios' }

type Ficha = {
  id: string
  ficha: string | null
  nombre_completo: string
  cargo: string | null
  perfil_id: string | null
}
type Cuenta = {
  id: string
  email: string
  nombre_completo: string | null
  cargo: string | null
  rol: string
  rol_id: string
  organizacion: string
  activo: boolean
  created_at: string
  roles: { nombre: string; nivel: string } | null
}

/**
 * Las pestañas de la tabla (30-nov-2026, Gabriel: «todo en una tabla y que se pueda filtrar por pestañas»). Hasta ese día
 * la gente de Iberia con ficha salía aparte, sin poder cambiarle el rol desde aquí.
 */
const VISTAS = [
  { clave: 'todas', etiqueta: 'Todas', cumple: () => true },
  {
    clave: 'iberia',
    etiqueta: 'Iberia con ficha',
    cumple: (u: Cuenta, f?: Ficha) => u.organizacion === 'iberia' && Boolean(f),
  },
  {
    clave: 'sin-ficha',
    etiqueta: 'Iberia sin ficha',
    cumple: (u: Cuenta, f?: Ficha) => u.organizacion === 'iberia' && !f,
  },
  {
    clave: 'externas',
    etiqueta: 'Externas',
    cumple: (u: Cuenta) => u.organizacion !== 'iberia',
  },
  {
    clave: 'desactivadas',
    etiqueta: 'Desactivadas',
    cumple: (u: Cuenta) => !u.activo,
  },
] as const

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default async function UsuariosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sesion = await requerirPermiso('modulo:usuarios')
  const { userId } = sesion
  const sp = await searchParams
  const vistaPedida = typeof sp.vista === 'string' ? sp.vista : 'todas'
  const vista = VISTAS.find((v) => v.clave === vistaPedida) ?? VISTAS[0]
  const q = typeof sp.q === 'string' ? sp.q.trim() : ''
  const supabase = await createClient()

  const [{ data: usuarios }, { data: roles }, { data: padron }, { data: conCanal }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, nombre_completo, cargo, rol, rol_id, organizacion, activo, created_at, roles(nombre, nivel)')
      .order('organizacion')
      .order('email'),
    supabase.from('roles').select('id, clave, nombre, nivel, descripcion, sistema').order('sistema', { ascending: false }).order('nombre'),
    // El padrón, para enlazar cada cuenta con su ficha: sin ficha no se entra al
    // canal. Son menos de mil, así que va de una.
    supabase.from('empleados').select('id, ficha, nombre_completo, cargo, perfil_id').eq('activo', true).order('nombre_completo'),
    supabase.from('rol_permisos').select('rol_id').eq('recurso', 'modulo:canal').eq('ver', true),
  ])

  const todas = (usuarios ?? []) as unknown as Cuenta[]
  const rolesLista = roles ?? []
  const puedeCrear = puede(sesion, 'modulo:usuarios', 'crear')
  const puedeEditar = puede(sesion, 'modulo:usuarios', 'editar')
  const puedeEliminar = puede(sesion, 'modulo:usuarios', 'eliminar')

  const fichas = (padron ?? []) as Ficha[]
  const libres = fichas.filter((f) => !f.perfil_id)
  const fichaDe = new Map(fichas.filter((f) => f.perfil_id).map((f) => [f.perfil_id as string, f]))
  // Qué roles entran al canal: los que lo tienen en la matriz, y el de nivel
  // administrador, que lo puede todo y no tiene matriz.
  const rolesConCanal = new Set([
    ...(conCanal ?? []).map((p) => p.rol_id),
    ...rolesLista.filter((r) => r.nivel === 'admin').map((r) => r.id),
  ])
  const opcionesRol = rolesLista.map((r) => ({
    id: r.id,
    etiqueta: `${r.nombre} · ${NIVELES[r.nivel as Nivel] ?? r.nivel}`,
  }))

  const buscada = sinTildes(q)
  const coincide = (u: Cuenta) => {
    if (!buscada) return true
    const f = fichaDe.get(u.id)
    return sinTildes([u.email, u.nombre_completo, u.cargo, f?.nombre_completo, f?.ficha].filter(Boolean).join(' ')).includes(buscada)
  }
  const buscadas = todas.filter(coincide)
  const cuenta = Object.fromEntries(VISTAS.map((v) => [v.clave, buscadas.filter((u) => v.cumple(u, fichaDe.get(u.id))).length]))
  const filas = buscadas.filter((u) => vista.cumple(u, fichaDe.get(u.id)))

  const hrefVista = (clave: string) => {
    const p = new URLSearchParams()
    if (clave !== 'todas') p.set('vista', clave)
    if (q) p.set('q', q)
    const s = p.toString()
    return `/sistema/administracion/usuarios${s ? `?${s}` : ''}`
  }

  return (
    <>
      <EncabezadoPagina
        acciones={
          <>
            <TutorialDeRuta ruta="/sistema/administracion/usuarios" />
            {puedeCrear && (
              <NuevoUsuario
                roles={rolesLista}
                fichas={libres.map((f) => ({
                  id: f.id,
                  rotulo: rotuloFicha(f),
                }))}
              />
            )}
          </>
        }
        rotulo="Administración"
        titulo="Usuarios"
        descripcion={
          <>
            Todas las cuentas que entran al programa, con su rol y su ficha del padrón. Lo que cada rol puede ver, crear, editar o eliminar
            se decide en{' '}
            <Link
              href="/sistema/administracion/roles"
              className="font-medium text-acento-700 underline decoration-acento-300 underline-offset-2"
            >
              Roles y permisos
            </Link>
            .
          </>
        }
      />

      <section className="tarjeta overflow-hidden" data-tabla-usuarios>
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--borde)] px-4 py-3">
          <nav aria-label="Filtrar cuentas" className="relative -mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1">
            {VISTAS.map((v) => {
              const activa = v.clave === vista.clave
              return (
                <Link
                  key={v.clave}
                  href={hrefVista(v.clave)}
                  aria-current={activa ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap',
                    activa ? 'bg-marca-800 text-white' : 'text-marca-600 hover:bg-marca-50 hover:text-marca-900',
                  )}
                >
                  {v.etiqueta}
                  <span className={cn('text-xs', activa ? 'text-white/75' : 'text-marca-400')}>{cuenta[v.clave]}</span>
                </Link>
              )
            })}
          </nav>
          <form action="/sistema/administracion/usuarios" className="flex w-full items-center gap-1.5 sm:w-auto">
            {vista.clave !== 'todas' && <input type="hidden" name="vista" value={vista.clave} />}
            <label htmlFor="buscar-cuenta" className="sr-only">
              Buscar por nombre, correo o ficha
            </label>
            <input
              id="buscar-cuenta"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Buscar nombre, correo o ficha"
              className="campo h-9 w-full py-1 text-[13px] sm:w-64"
            />
          </form>
        </div>

        {filas.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-marca-500">
            {q ? `Ninguna cuenta coincide con «${q}» en esta pestaña.` : 'No hay cuentas en esta pestaña.'}
          </p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[50rem] text-left text-[13px]">
              <thead className="bg-marca-50/60 text-xs text-marca-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Persona
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Ficha del padrón
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-medium">
                    Rol
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--borde)]">
                {filas.map((u) => {
                  const esYo = u.id === userId
                  const ficha = fichaDe.get(u.id)
                  const deIberia = u.organizacion === 'iberia'
                  // El aviso solo va donde hace falta: una cuenta de Iberia que entra al canal. Las externas no están en
                  // el padrón, y está bien.
                  const leFaltaFicha = !ficha && deIberia && rolesConCanal.has(u.rol_id)
                  const propuesta = !ficha && deIberia ? mejorFicha(u.nombre_completo, libres) : null
                  return (
                    <tr key={u.id} className="align-top" data-cuenta={u.email}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-marca-800">
                          {ficha?.nombre_completo ?? (u.nombre_completo || u.email)}
                          {esYo && <span className="ml-1.5 text-xs font-normal text-acento-700">(tú)</span>}
                          <Insignia tono={deIberia ? 'neutro' : 'marca'} className="ml-2 align-middle whitespace-nowrap">
                            {ORGANIZACIONES[u.organizacion as Organizacion] ?? u.organizacion}
                          </Insignia>
                        </p>
                        <p className="max-w-[17rem] truncate text-marca-500">{u.email}</p>
                        <p className="text-xs text-marca-400">
                          {[(ficha?.cargo || u.cargo) && legible(ficha?.cargo ?? u.cargo ?? ''), `Alta ${formatFecha(u.created_at)}`]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        {ficha ? (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1" data-ficha-enlazada>
                            <Link
                              href={`/sistema/ficha/persona/${ficha.id}`}
                              className="font-medium text-acento-700 underline decoration-acento-300 underline-offset-2"
                            >
                              {ficha.ficha ? `Ficha ${ficha.ficha}` : 'Cargada a mano'}
                            </Link>
                            {puedeEditar && !esYo && (
                              <form action={desenlazarFicha}>
                                <input type="hidden" name="id" value={u.id} />
                                <button type="submit" className="text-xs text-marca-500 underline underline-offset-2 hover:text-marca-800">
                                  Quitar
                                </button>
                              </form>
                            )}
                          </div>
                        ) : deIberia ? (
                          <div className={cn('rounded-lg px-2 py-1.5', leFaltaFicha && 'bg-amber-50')} data-sin-ficha>
                            <p className={cn('text-xs', leFaltaFicha ? 'text-amber-800' : 'text-marca-500')}>
                              {leFaltaFicha ? 'Sin ficha: no entra al Portal planta' : 'Sin ficha'}
                            </p>
                            {puedeEditar && libres.length > 0 && (
                              <form action={enlazarFicha} className="mt-1 flex items-center gap-1">
                                <input type="hidden" name="id" value={u.id} />
                                <label htmlFor={`ficha-${u.id}`} className="sr-only">
                                  Ficha del padrón de {u.email}
                                </label>
                                <select
                                  id={`ficha-${u.id}`}
                                  name="empleado_id"
                                  required
                                  defaultValue={propuesta?.id ?? ''}
                                  className="campo h-8 w-[10rem] min-w-0 py-0.5 text-xs"
                                >
                                  <option value="" disabled>
                                    Elige la ficha…
                                  </option>
                                  {libres.map((f) => (
                                    <option key={f.id} value={f.id}>
                                      {rotuloFicha(f)}
                                    </option>
                                  ))}
                                </select>
                                <button type="submit" className="btn-neutro h-8 px-2 text-xs">
                                  Enlazar
                                </button>
                              </form>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-marca-400">No aplica</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {puedeEditar && !esYo ? (
                          <SelectorRol id={u.id} email={u.email} rolId={u.rol_id} roles={opcionesRol} accion={cambiarRol} />
                        ) : (
                          <Link href={`/sistema/administracion/roles/${u.rol_id}`}>
                            <Insignia tono={u.rol === 'lector' ? 'neutro' : 'acento'}>{u.roles?.nombre ?? u.rol}</Insignia>
                          </Link>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {u.activo ? <Insignia tono="verde">Activa</Insignia> : <Insignia tono="rojo">Desactivada</Insignia>}
                          {/* El propio admin no puede degradarse, desactivarse ni borrarse. */}
                          {!esYo && (puedeEditar || puedeEliminar) && (
                            <>
                              {puedeEditar && (
                                <form action={alternarActivo}>
                                  <input type="hidden" name="id" value={u.id} />
                                  <button type="submit" className="btn-neutro h-9 px-2.5 text-xs whitespace-nowrap">
                                    {u.activo ? 'Desactivar' : 'Reactivar'}
                                  </button>
                                </form>
                              )}
                              {puedeEliminar && <BotonEliminar id={u.id} email={u.email} accion={eliminarUsuario} />}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-4 text-xs text-marca-500">
        Enlazar la ficha le abre el Portal planta con su nombre, su cargo y su área del padrón; las cuentas que se acuñan desde el padrón
        nacen enlazadas. El rol cambia al elegirlo. Desactivar bloquea el acceso conservando la cuenta y su rastro. Eliminar la borra por
        completo y pide confirmación. Siempre queda al menos un administrador activo: la base no deja quitar el último.
      </p>
    </>
  )
}

/**
 * «Martha Elena Alvarez Trejo · Gerente de mercadeo · ficha 5034». Las fichas sin
 * número son las que se cargaron a mano antes del listado de Capital Humano, y hay
 * gente que está dos veces: el rótulo lo dice, para no enlazar la equivocada.
 */
function rotuloFicha(f: { nombre_completo: string; cargo: string | null; ficha: string | null }): string {
  return [f.nombre_completo, f.cargo && legible(f.cargo), f.ficha ? `ficha ${f.ficha}` : 'cargada a mano'].filter(Boolean).join(' · ')
}
