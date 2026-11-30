import 'server-only'
import { cache } from 'react'
import { FAMILIAS_OFICIO, type FamiliaOficio } from '@/lib/adiestramiento'
import { legible } from '@/lib/certificado'
import { cruzarPadron } from '@/lib/padron-cuentas'
import { plano } from '@/lib/plataforma/formato'
import { createClient } from '@/lib/supabase/server'
import { comoSeLee } from '@/lib/telefono'

/**
 * La lista única de personas (Organización y personas › Personas, desde el 29-nov-2026; antes «Padrón y accesos»):
 * una fila por ficha del padrón —en plaza, sin plaza o sobre la dotación—, de dos maneras según quién mira:
 *
 * - **Quien trabaja el padrón** (`modulo:empleados` · editar): `padron_estado` —la vista que corre como su dueña
 *   para poder mirar `accesos` y se cierra con `es_editor()`— con su cuenta, su enlace (Portal planta) y su
 *   matrícula, cruzada con las cuentas por el nombre (`cruzarPadron`: la ficha de muestra repetida y la cuenta que
 *   coincide). `leerPadron`.
 * - **Quien solo ve la estructura** (`sistema:estructura`): el directorio de `empleados` (las columnas que
 *   `authenticated` puede leer: nombre, ficha, cargo, área, nivel; solo las activas) y nada del padrón.
 *   `leerDirectorio`.
 *
 * Las dos cruzan la plaza que ocupa hoy (`ui.personas`, con la RLS de la estructura: sin ese permiso, vacía) y el
 * catálogo de cargos (`org.cargo`, para decir si el cargo del padrón es otro que el de su plaza, contando sinónimos).
 * Todo con la sesión de quien mira. Del enlace sale el estado —acuñado, mandado, entradas, caducidad—, nunca el token
 * ni su huella.
 */

export type FilaPadron = Record<string, string | number | boolean | null>

const ZONA = 'America/Caracas'
/** Un instante como fecha de Caracas (`AAAA-MM-DD`): `slice(0, 10)` de un ISO en UTC se corre un día de noche. */
const diaCaracas = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)) : null

export const ORIGEN_PADRON: Record<string, string> = {
  capital_humano: 'Capital Humano',
  a_mano: 'Cargada a mano',
  muestra_repetida: 'Muestra repetida',
}
export const CUENTA_PADRON: Record<string, string> = {
  enlace: 'La de su enlace',
  correo: 'Con su correo',
  por_enlazar: 'Por enlazar',
  sin_cuenta: 'Sin cuenta',
}
export const CURSO_PADRON: Record<string, string> = {
  sin_matricula: 'Sin matrícula',
  pendiente: 'Sin empezar',
  en_curso: 'En curso',
  completado: 'Terminó',
}
export const ENLACE_PADRON: Record<string, string> = {
  sin_acunar: 'Sin acuñar',
  acunado: 'Acuñado, sin mandar',
  sin_entrar: 'Mandado · no ha entrado',
  entro: 'Ya entró',
  caducado: 'Caducado',
}

/** En la estructura: en su plaza, por encima de la dotación aprobada, sin plaza, o inactiva en el padrón. */
export const ESTRUCTURA_PERSONA: Record<string, string> = {
  en_plaza: 'En su plaza',
  sobre_dotacion: 'Sobre la dotación',
  sin_plaza: 'Sin plaza',
  inactiva: 'Inactiva',
}

type PlazaHoy = { plaza_ref: string; cargo_id: string | null; cargo: string | null; unidad: string | null; direccion: string | null; tipo: string; tipo_nombre: string | null; desde: string | null; certeza: string | null; excede: string | null }

/**
 * La plaza de hoy de cada persona (la de titular si tiene varias) y los nombres de cada cargo del catálogo —el suyo y
 * sus sinónimos, sin tildes—, para decir si el cargo del padrón es otro. Con la RLS de la estructura.
 */
async function plazasYCargos(supabase: Awaited<ReturnType<typeof createClient>>, al?: string) {
  const dia = al ?? diaCaracas(new Date().toISOString())!
  const [{ data: plazas }, { data: cargos }] = await Promise.all([
    supabase.schema('ui').rpc('personas', { p_al: dia }).select('empleado_id, plaza_ref, cargo_id, cargo, unidad, direccion, tipo, tipo_nombre, desde, certeza, excede').range(0, 4999),
    supabase.schema('org').from('cargo').select('id, nombre, sinonimos').range(0, 1999),
  ])
  const plazaDe = new Map<string, PlazaHoy>()
  for (const p of (plazas ?? []) as (PlazaHoy & { empleado_id: string })[]) {
    const ya = plazaDe.get(p.empleado_id)
    if (!ya || (ya.tipo !== 'titular' && p.tipo === 'titular')) plazaDe.set(p.empleado_id, p)
  }
  const nombresDe = new Map<string, Set<string>>()
  for (const c of cargos ?? []) nombresDe.set(c.id, new Set([c.nombre, ...((c.sinonimos as string[] | null) ?? [])].map((n) => plano(n).trim())))
  /** ¿El cargo que escribe el padrón es otro que el de su plaza? Sin plaza o sin cargo en el padrón, no se dice. */
  const distinto = (cargoPadron: string | null | undefined, plaza: PlazaHoy | undefined) => {
    if (!plaza || !cargoPadron || !plaza.cargo_id) return false
    const nombres = nombresDe.get(plaza.cargo_id)
    const p = plano(cargoPadron).trim()
    return nombres ? !nombres.has(p) : p !== plano(plaza.cargo).trim()
  }
  return { plazaDe, distinto }
}

/** Las columnas de la estructura, iguales en las dos lecturas. */
function columnasEstructura(activo: boolean, cargoPadron: string | null, area: string | null, plaza: PlazaHoy | undefined, distinto: boolean) {
  const cargo = cargoPadron ? legible(cargoPadron) : null
  return {
    cargo: plaza?.cargo ?? cargo,
    cargo_de: plaza ? 'plaza' : cargo ? 'padron' : null,
    cargo_padron: cargo,
    cargo_distinto: distinto ? 'si' : null,
    unidad: plaza?.unidad ?? area,
    direccion: plaza?.direccion ?? null,
    estructura: !activo ? 'inactiva' : !plaza ? 'sin_plaza' : plaza.excede === 'si' ? 'sobre_dotacion' : 'en_plaza',
    ocupacion: plaza?.tipo ?? null,
    ocupacion_nombre: plaza?.tipo_nombre ?? null,
    desde: plaza?.desde ?? null,
    certeza: plaza?.certeza ?? null,
    plaza_ref: plaza?.plaza_ref ?? null,
    plaza: plaza ? [plaza.cargo, plaza.unidad].filter(Boolean).join(' · ') : null,
    ver_plaza: plaza ? 'plaza' : '',
  }
}

/**
 * La lista para quien solo ve la estructura (`sistema:estructura`): el directorio del padrón (solo las activas: es lo
 * que la política «directorio visible» deja leer) con su plaza de hoy. Sin cuenta, enlace ni matrícula.
 */
export const leerDirectorio = cache(async (al?: string, cliente?: Awaited<ReturnType<typeof createClient>>): Promise<FilaPadron[]> => {
  // `cliente`: el del asistente de IA, que consulta con el token de quien pregunta (sin él, la sesión de la petición).
  const supabase = cliente ?? (await createClient())
  const [{ data: gente }, { data: areas }, { plazaDe, distinto }] = await Promise.all([
    supabase.from('empleados').select('id, nombre_completo, ficha, cargo, area_id, activo').eq('activo', true).order('nombre_completo').range(0, 4999),
    supabase.from('areas').select('id, nombre').range(0, 999),
    plazasYCargos(supabase, al),
  ])
  const area = new Map((areas ?? []).map((a) => [a.id, a.nombre]))
  return (gente ?? []).map((e) => {
    const plaza = plazaDe.get(e.id)
    const nombreArea = e.area_id ? (area.get(e.area_id) ?? null) : null
    return {
      id: e.id,
      nombre: e.nombre_completo,
      ficha: e.ficha,
      origen: e.ficha ? 'capital_humano' : 'a_mano',
      area: nombreArea,
      activo: 'si',
      ...columnasEstructura(true, e.cargo, nombreArea, plaza, distinto(e.cargo, plaza)),
      busqueda: plano([e.nombre_completo, e.ficha, e.cargo, nombreArea, plaza?.cargo, plaza?.unidad].filter(Boolean).join(' ')),
    }
  })
})

/** Las filas del padrón, leídas una vez por petición. */
export const leerPadron = cache(async (al?: string): Promise<FilaPadron[]> => {
  const supabase = await createClient()
  const [{ data: padron }, { data: correcciones }, cruces, { plazaDe, distinto }] = await Promise.all([
    supabase.from('padron_estado').select('*').order('nombre_completo').range(0, 4999),
    supabase.from('correcciones_padron').select('empleado_id').is('resuelta_en', null).range(0, 4999),
    cruzarPadron(supabase),
    // La plaza de hoy: con la RLS de la estructura (sin ese permiso, las columnas de la estructura salen vacías).
    plazasYCargos(supabase, al),
  ])

  const pendientes = new Map<string, number>()
  for (const c of correcciones ?? []) pendientes.set(c.empleado_id, (pendientes.get(c.empleado_id) ?? 0) + 1)

  return (padron ?? []).map((p) => {
    const id = p.id ?? ''
    const duplicada = cruces.duplicadas.get(id) ?? null
    const propuesta = cruces.propuestas.get(id) ?? null
    const activo = Boolean(p.activo)
    const plaza = plazaDe.get(id)
    const conPlaza = Boolean(plaza)
    const cuenta = p.cuenta_email
      ? p.cuenta_email.endsWith('@iberia.local')
        ? 'enlace'
        : 'correo'
      : propuesta
        ? 'por_enlazar'
        : 'sin_cuenta'
    const vigente = Boolean(p.acceso_expira && new Date(p.acceso_expira) > new Date())
    const usos = Number(p.acceso_usos ?? 0)
    const enlace = !p.acceso_expira
      ? 'sin_acunar'
      : !vigente
        ? 'caducado'
        : !p.acceso_enviado
          ? 'acunado'
          : usos === 0
            ? 'sin_entrar'
            : 'entro'
    const hechas = Number(p.lecciones_hechas ?? 0)
    const curso = p.matricula_id ? (p.estado_matricula ?? 'pendiente') : 'sin_matricula'
    const familia = (p.familia_oficio ?? 'generico') as FamiliaOficio
    const telefono = comoSeLee(p.telefono) ?? p.telefono
    const muestra = !p.ficha
    // Lo que no se hace en lote, y por qué (la casilla sale apagada con este motivo).
    const bloqueo = !activo
      ? 'Inactiva en el padrón'
      : duplicada
        ? `Ficha de muestra repetida: la de Capital Humano es «${duplicada.nombre}», ficha ${duplicada.ficha}`
        : null
    const marcable = !bloqueo
    return {
      id,
      nombre: p.nombre_completo ?? '',
      ficha: p.ficha,
      origen: duplicada ? 'muestra_repetida' : muestra ? 'a_mano' : 'capital_humano',
      repite_a: duplicada ? `${duplicada.nombre} · ficha ${duplicada.ficha}` : null,
      area: p.area_nombre ?? null,
      // Cargo, unidad y estado en la estructura (el cargo, como se lee en el canal: el listado llega en mayúsculas).
      ...columnasEstructura(activo, p.cargo, p.area_nombre ?? null, plaza, distinto(p.cargo, plaza)),
      nivel: p.nivel,
      familia,
      familia_nombre: FAMILIAS_OFICIO[familia] ?? familia,
      telefono,
      con_telefono: telefono ? 'si' : 'no',
      activo: activo ? 'si' : 'no',
      cuenta,
      cuenta_email: cuenta === 'correo' ? p.cuenta_email : cuenta === 'por_enlazar' ? (propuesta?.email ?? null) : null,
      curso,
      lecciones_hechas: p.matricula_id ? hechas : null,
      enlace,
      entradas: p.acceso_expira ? usos : null,
      mandado_el: diaCaracas(p.acceso_enviado),
      caduca_el: diaCaracas(p.acceso_expira),
      correcciones: pendientes.get(id) ?? 0,
      con_correccion: pendientes.has(id) ? 'si' : 'no',
      // ── Para la barra de lo marcado ──
      bloqueo,
      puede_matricular: marcable && !p.matricula_id,
      // Acuñar crea la cuenta con la cédula: sin cédula no se acuña (no se inventa
      // una). A quien ya tiene una cuenta que coincide se le enlaza, no se le acuña.
      puede_acunar: marcable && !vigente && Boolean(p.cedula) && cuenta !== 'por_enlazar',
      puede_mandar: marcable && vigente && !p.acceso_enviado,
      sin_cedula: marcable && !vigente && !p.cedula,
      sin_telefono: marcable && !telefono,
      por_enlazar: marcable && cuenta === 'por_enlazar',
      // Mover a otra plaza (o asignar a una, si no tiene): propone; entra cuando se aprueba el lote.
      puede_mover: marcable,
      con_plaza: conPlaza,
      busqueda: plano([p.nombre_completo, p.ficha, p.cargo, p.area_nombre, plaza?.cargo, plaza?.unidad].filter(Boolean).join(' ')),
    }
  })
})
