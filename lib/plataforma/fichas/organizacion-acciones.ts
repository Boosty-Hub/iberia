import 'server-only'
import { puede, puedeDisenar } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { mensajeDeError } from '@/components/sistema/organizacion/datos'
import type { ResultadoAccionFicha, TipoFicha } from '@/lib/plataforma/ficha-tipos'
import { fechaLarga, hoyCaracas } from '@/lib/plataforma/formato'
import type { EntradaAccionFicha, ManejadorFicha } from '@/lib/plataforma/fichas/acciones'
import { describirParche, nombreCargo, nombrePersona, nombrePlaza, nombreUnidad, proponer } from '@/lib/plataforma/cambios'
import { NIVEL_CARGO } from '@/lib/types'

/**
 * Lo que se edita desde las fichas y las tablas de Organización. **Nada entra a la realidad sin aprobación** (24-nov-2026,
 * Gabriel): cada edición se propone (`proponer`, `lib/plataforma/cambios.ts`) y queda en el borrador de cambios de quien
 * la hace; la base la simula con la función de siempre (`org.editar_plaza`…) y, cuando se aprueba el lote, la aplica en
 * la fecha elegida, cerrando la versión que rige y abriendo otra. Cada acción vuelve a pedir su permiso.
 */

type Cliente = Awaited<ReturnType<typeof createClient>>
const vigente = (d: string) => `[${d},${d}]`
const desde = (f: string) => (f === hoyCaracas() ? 'desde hoy' : `desde el ${fechaLarga(f)}`)
const nulo = (s: string | null | undefined) => (s === undefined || s === null || s.trim() === '' ? null : s.trim())
const sinPermiso = (que: string): ResultadoAccionFicha => ({ error: `Tu rol no puede ${que}.` })

/** «1.234,5» o «1234.5» → 1234.5. */
export function aNumero(v: string | undefined): number | null {
  let s = (v ?? '').replace(/\s/g, '').replace(/^(Bs|USD)/i, '')
  if (!s) return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

// -----------------------------------------------------------------------------
// Estructura: unidad y plaza (versionadas, con fecha)
// -----------------------------------------------------------------------------

type CambiosUnidad = Partial<{ nombre: string; tipo: string; padre_ref: string | null; sede: string | null; codigo: string | null; certeza: string }>

export async function editarUnidad(supabase: Cliente, ref: string, _fecha: string, c: CambiosUnidad): Promise<ResultadoAccionFicha> {
  const { data: u } = await supabase
    .schema('org')
    .from('unidad')
    .select('nombre, tipo, padre_ref, sede, codigo_organigrama, certeza')
    .eq('ref', ref)
    .is('escenario_id', null)
    .filter('vigencia', 'cs', vigente(hoyCaracas()))
    .maybeSingle()
  if (!u) return { error: 'La unidad no está vigente hoy.' }
  const antes = { ...u, codigo: u.codigo_organigrama } as Record<string, unknown>
  const detalle = await describirParche(supabase, antes, c)
  return proponer(supabase, 'editar_unidad', { p_ref: ref }, `Unidad «${u.nombre}»: ${detalle}`, { parche: c, objeto: 'unidad', ref })
}

type CambiosPlaza = Partial<{ dotacion: number; reporta_a_ref: string | null; estado: string; tipo_nomina: string | null; sede: string | null; unidad_ref: string; certeza: string }>

export async function editarPlaza(supabase: Cliente, ref: string, _fecha: string, c: CambiosPlaza): Promise<ResultadoAccionFicha> {
  const { data: p } = await supabase
    .schema('org')
    .from('plaza')
    .select('dotacion, reporta_a_ref, estado, tipo_nomina, sede, unidad_ref, certeza')
    .eq('ref', ref)
    .is('escenario_id', null)
    .filter('vigencia', 'cs', vigente(hoyCaracas()))
    .maybeSingle()
  if (!p) return { error: 'La plaza no está vigente hoy.' }
  const detalle = await describirParche(supabase, p as Record<string, unknown>, c)
  return proponer(supabase, 'editar_plaza', { p_ref: ref }, `Plaza «${await nombrePlaza(supabase, ref)}»: ${detalle}`, { parche: c, objeto: 'plaza', ref })
}

/** La dotación de una plaza dentro de un escenario en borrador (la realidad no se toca). */
export async function dotacionEnEscenario(supabase: Cliente, esc: string, ref: string, dotacion: number): Promise<ResultadoAccionFicha> {
  const org = supabase.schema('org')
  const { data: e } = await org.from('escenario').select('estado, alcance').eq('id', esc).maybeSingle()
  if (!e || e.alcance !== 'estructura') return { error: 'Ese escenario no existe o no es de estructura.' }
  if (e.estado !== 'borrador') return { error: 'El escenario ya no está en borrador: no se edita.' }
  const { data, error } = await org.from('plaza').update({ dotacion }).eq('escenario_id', esc).eq('ref', ref).select('id')
  if (error) return { error: mensajeDeError(error) }
  if (!data?.length) return { error: 'Esa plaza no está en el escenario.' }
  return { ok: `Dotación en ${dotacion} dentro del escenario.` }
}

export async function terminarOcupacion(supabase: Cliente, id: string, _fecha: string, motivo?: string): Promise<ResultadoAccionFicha> {
  const { data: o } = await supabase.schema('org').from('ocupacion').select('empleado_id, plaza_ref').eq('id', id).maybeSingle()
  if (!o) return { error: 'Esa ocupación no existe.' }
  return proponer(
    supabase,
    'terminar_ocupacion',
    { p_id: id, p_motivo: motivo ?? '' },
    `${await nombrePersona(supabase, o.empleado_id)} deja la plaza «${await nombrePlaza(supabase, o.plaza_ref)}»${motivo ? ` (${motivo})` : ''}`,
    { objeto: 'ocupacion', ref: o.plaza_ref }
  )
}

// -----------------------------------------------------------------------------
// Cargos: catálogo directo, con auditoría
// -----------------------------------------------------------------------------

/**
 * Un campo del cargo, por `org.ajustar_cargo` (29-nov-2026): el cambio deja la versión anterior en `org.cargo_version`
 * con la fecha del lote, y un nombre que cambia queda entre los anteriores. Los sinónimos se proponen como lo que se
 * agrega y lo que se quita (se completan con lo que haya al aprobarse: dos cambios no se pisan). Pasar a histórico no
 * es «inactivo»: es «Dar de baja», que pide motivo y comprueba que no queden plazas.
 */
export async function editarCargo(supabase: Cliente, id: string, campo: string, valor: string): Promise<ResultadoAccionFicha> {
  const org = supabase.schema('org')
  const v = valor.trim()
  const { data: c } = await org.from('cargo').select('nombre, familia, nivel, sinonimos, proposito, activo').eq('id', id).maybeSingle()
  if (!c) return { error: 'Ese cargo no existe.' }
  let parche: Record<string, unknown>
  let texto: string
  switch (campo) {
    case 'nombre': {
      if (v.length < 3) return { error: 'El nombre del cargo necesita al menos tres letras.' }
      const { data: iguales } = await org.from('cargo').select('id').ilike('nombre', v).neq('id', id)
      if (iguales?.length) return { error: 'Ya hay otro cargo con ese nombre. Si es el mismo cargo, fusiónalos desde la ficha del que sobra.' }
      parche = { nombre: v }
      texto = `nombre «${c.nombre}» → «${v}» (el de antes queda entre los anteriores)`
      break
    }
    case 'familia':
      parche = { familia: nulo(v) }
      texto = `familia ${c.familia ?? '—'} → ${nulo(v) ?? '—'}`
      break
    case 'nivel': {
      const n = v ? Number.parseInt(v, 10) : null
      if (n !== null && (!Number.isInteger(n) || !NIVEL_CARGO[n])) return { error: 'El nivel va del 1 (Gobierno) al 8 (Operativo).' }
      parche = { nivel: n ?? '' }
      texto = `nivel ${c.nivel ? `${c.nivel} ${NIVEL_CARGO[c.nivel]}` : '—'} → ${n ? `${n} ${NIVEL_CARGO[n]}` : '—'}`
      break
    }
    case 'sinonimos': {
      const nuevos = [...new Set(v.split(/[\n;]+/).map((s) => s.trim()).filter(Boolean))]
      const antes = c.sinonimos ?? []
      const agregar = nuevos.filter((s) => !antes.includes(s))
      const quitar = antes.filter((s) => !nuevos.includes(s))
      if (!agregar.length && !quitar.length) return { error: 'No hay cambios que guardar.' }
      parche = { ...(agregar.length ? { sinonimos_agregar: agregar } : {}), ...(quitar.length ? { sinonimos_quitar: quitar } : {}) }
      texto = `sinónimos${agregar.length ? ` + ${agregar.join(', ')}` : ''}${quitar.length ? ` − ${quitar.join(', ')}` : ''}`
      break
    }
    case 'proposito':
      parche = { proposito: nulo(v) }
      texto = 'propósito'
      break
    case 'activo':
      if (v === 'inactivo') return { error: 'Para pasarlo a histórico usa «Dar de baja»: pide el motivo y comprueba que no le queden plazas.' }
      if (c.activo) return { error: 'El cargo ya está activo.' }
      parche = { activo: true }
      texto = 'vuelve a estar activo'
      break
    default:
      return { error: 'Ese campo del cargo no se edita.' }
  }
  return proponer(supabase, 'ajustar_cargo', { p_id: id }, `Cargo «${c.nombre}»: ${texto}`, { parche, objeto: 'cargo', ref: id })
}

/** Cambiar el cargo de una plaza: la misma plaza (ocupantes, dueño de procesos, dependencias) con otro cargo desde la fecha. */
export async function cambiarCargoPlaza(supabase: Cliente, ref: string, cargo: string, motivo?: string): Promise<ResultadoAccionFicha> {
  if (!cargo) return { error: 'Elige el cargo nuevo de la plaza.' }
  const antes = await nombrePlaza(supabase, ref)
  return proponer(
    supabase,
    'cambiar_cargo_plaza',
    { p_ref: ref, p_cargo_id: cargo, p_motivo: motivo ?? '' },
    `Plaza «${antes}»: el cargo pasa a «${await nombreCargo(supabase, cargo)}» (conserva ocupantes, dueño de procesos y vínculos)`,
    { objeto: 'plaza', ref }
  )
}

// -----------------------------------------------------------------------------
// Costos · perímetro de nómina
// -----------------------------------------------------------------------------

export async function fijarCostoCargo(supabase: Cliente, cargo: string, fecha: string, c: Partial<{ salario: number; moneda: string; bonos: number }>): Promise<ResultadoAccionFicha> {
  const org = supabase.schema('org')
  const { data: r } = await org.from('costo_referencia').select('salario_mensual, moneda, bonos_usd_mensual, fuente').eq('cargo_id', cargo).filter('vigencia', 'cs', vigente(fecha)).maybeSingle()
  const salario = c.salario ?? r?.salario_mensual ?? null
  if (salario === null) return { error: 'Primero escribe el salario de referencia del cargo.' }
  if (salario < 0 || (c.bonos ?? 0) < 0) return { error: 'Los montos no pueden ser negativos.' }
  const moneda = c.moneda ?? r?.moneda ?? 'VES'
  const bonos = c.bonos ?? r?.bonos_usd_mensual ?? 0
  return proponer(
    supabase,
    'fijar_costo_referencia',
    { p_cargo: cargo, p_salario: salario, p_moneda: moneda, p_bonos_usd: bonos, p_fuente: 'Edición en la plataforma' },
    `🔒 Costo de referencia de «${await nombreCargo(supabase, cargo)}»: ${salario} ${moneda} y ${bonos} USD en bonos`,
    { objeto: 'cargo', ref: cargo }
  )
}

export async function editarComponente(supabase: Cliente, id: string, fecha: string, c: Partial<{ valor: number; base_legal: string; por_confirmar: boolean }>): Promise<ResultadoAccionFicha> {
  const org = supabase.schema('org')
  const { data: x } = await org.from('componente_costo').select('*').eq('id', id).maybeSingle()
  if (!x) return { error: 'Ese componente no existe.' }
  return proponer(supabase, 'editar_componente_costo', {
    p_id: id,
    p_forma: x.forma,
    p_valor: c.valor ?? Number(x.valor),
    p_base: x.base,
    p_tope: x.tope_salarios_minimos as number,
    p_piso: x.piso_parametro ?? '',
    p_moneda: x.moneda ?? '',
    p_aplica_a: x.aplica_a,
    p_base_legal: c.base_legal ?? x.base_legal ?? '',
    p_fuente: x.fuente ?? '',
    p_por_confirmar: c.por_confirmar ?? x.por_confirmar,
    p_nota: x.nota ?? '',
  }, `🔒 Componente de costo «${x.nombre}»: ${c.valor !== undefined ? `valor ${x.valor} → ${c.valor}` : c.base_legal !== undefined ? 'base legal' : c.por_confirmar !== undefined ? (c.por_confirmar ? 'por confirmar' : 'confirmado') : 'cambio'}`, { objeto: 'componente_costo', ref: id })
}

// -----------------------------------------------------------------------------
// Aprobaciones (la misma `flujo.decidir` de la bandeja)
// -----------------------------------------------------------------------------

async function decidir(supabase: Cliente, e: EntradaAccionFicha, requisicion?: string): Promise<ResultadoAccionFicha> {
  const [decision, paso] = (e.param ?? '').split(':')
  if (!paso || !['aprobado', 'rechazado', 'devuelto'].includes(decision)) return { error: 'Decisión no válida.' }
  const comentario = (e.motivo ?? '').trim()
  if (decision !== 'aprobado' && comentario.length < 3) return { error: 'Para devolver o rechazar, escribe el motivo: quien lo pidió lo va a leer.' }
  if (requisicion && decision === 'aprobado') {
    const { data: p } = await supabase.schema('flujo').from('paso').select('accion').eq('id', paso).maybeSingle()
    if (p?.accion === 'completar') {
      if (comentario.length < 3) return { error: 'Escribe el nombre del candidato.' }
      if (!e.fecha) return { error: 'Falta la fecha de ingreso.' }
      const { error } = await supabase.schema('org').rpc('registrar_candidato', { p_req: requisicion, p_candidato: comentario, p_fecha: e.fecha })
      if (error) return { error: mensajeDeError(error) }
    }
  }
  const { data, error } = await supabase
    .schema('flujo')
    .rpc('decidir', { p_paso: paso, p_decision: decision, p_comentario: decision === 'aprobado' && requisicion ? undefined : comentario || undefined })
  if (error) return { error: mensajeDeError(error) }
  return {
    ok:
      decision === 'aprobado'
        ? data === 'aprobada'
          ? 'Aprobado. Era el último paso: quedó aprobada.'
          : 'Aprobado. Pasó al siguiente paso.'
        : decision === 'devuelto'
          ? 'Devuelto a quien lo pidió, con tu comentario.'
          : 'Rechazado. Quien lo pidió verá tu motivo.',
  }
}

// -----------------------------------------------------------------------------
// Los manejadores por tipo
// -----------------------------------------------------------------------------

const unidad: ManejadorFicha = async (sesion, ref, accion, e) => {
  const supabase = await createClient()
  const fecha = e.fecha ?? hoyCaracas()
  if (!puede(sesion, 'sistema:estructura', 'editar')) return sinPermiso('editar la estructura')
  const v = e.valor ?? ''
  switch (accion) {
    case 'unidad.nombre':
      return editarUnidad(supabase, ref, fecha, { nombre: v })
    case 'unidad.tipo':
      return editarUnidad(supabase, ref, fecha, { tipo: v })
    case 'unidad.padre':
      return editarUnidad(supabase, ref, fecha, { padre_ref: nulo(v) })
    case 'unidad.sede':
      return editarUnidad(supabase, ref, fecha, { sede: nulo(v) })
    case 'unidad.codigo':
      return editarUnidad(supabase, ref, fecha, { codigo: nulo(v) })
    case 'unidad.confirmar':
      return editarUnidad(supabase, ref, fecha, { certeza: 'hecho' })
    case 'unidad.cerrar':
      return proponer(supabase, 'cerrar_unidad', { p_ref: ref, p_motivo: e.motivo ?? '' }, `Cerrar la unidad «${await nombreUnidad(supabase, ref)}»${e.motivo ? `: ${e.motivo}` : ''}`, { objeto: 'unidad', ref })
  }
  return { error: 'Acción no válida.' }
}

const plaza: ManejadorFicha = async (sesion, ref, accion, e) => {
  const supabase = await createClient()
  const fecha = e.fecha ?? hoyCaracas()
  if (!puede(sesion, 'sistema:estructura', 'editar')) return sinPermiso('editar la estructura')
  const v = e.valor ?? ''
  switch (accion) {
    case 'plaza.dotacion': {
      const n = Number.parseInt(v, 10)
      if (!Number.isInteger(n) || n < 1 || n > 999) return { error: 'La dotación es un número entero de 1 en adelante. Para quitar la plaza, ciérrala.' }
      return editarPlaza(supabase, ref, fecha, { dotacion: n })
    }
    case 'plaza.estado':
      return editarPlaza(supabase, ref, fecha, { estado: v })
    case 'plaza.nomina':
      return editarPlaza(supabase, ref, fecha, { tipo_nomina: nulo(v) })
    case 'plaza.sede':
      return editarPlaza(supabase, ref, fecha, { sede: nulo(v) })
    case 'plaza.reporta':
      return editarPlaza(supabase, ref, fecha, { reporta_a_ref: nulo(v) })
    case 'plaza.unidad':
      if (!v) return { error: 'Elige la unidad.' }
      return editarPlaza(supabase, ref, fecha, { unidad_ref: v })
    case 'plaza.confirmar':
      return editarPlaza(supabase, ref, fecha, { certeza: 'hecho' })
    case 'plaza.cargo':
      return cambiarCargoPlaza(supabase, ref, nulo(v) ?? '', e.motivo)
    case 'plaza.cerrar':
      return proponer(supabase, 'cerrar_plaza', { p_ref: ref, p_motivo: e.motivo ?? '' }, `Cerrar la plaza «${await nombrePlaza(supabase, ref)}»${e.motivo ? `: ${e.motivo}` : ''}`, { objeto: 'plaza', ref })
    case 'ocupacion.terminar':
      if (!e.param) return { error: 'Falta la ocupación.' }
      return terminarOcupacion(supabase, e.param, fecha, e.motivo)
  }
  return { error: 'Acción no válida.' }
}

const cargo: ManejadorFicha = async (sesion, id, accion, e) => {
  const supabase = await createClient()
  const fecha = e.fecha ?? hoyCaracas()
  const v = e.valor ?? ''
  if (accion.startsWith('cargo.') && ['cargo.salario', 'cargo.moneda', 'cargo.bonos'].includes(accion)) {
    if (!puede(sesion, 'sistema:costos', 'editar')) return sinPermiso('editar costos')
    if (accion === 'cargo.moneda') return fijarCostoCargo(supabase, id, fecha, { moneda: v === 'USD' ? 'USD' : 'VES' })
    const n = aNumero(v)
    if (n === null) return { error: 'Escribe un monto (por ejemplo, 1.250,00).' }
    return fijarCostoCargo(supabase, id, fecha, accion === 'cargo.salario' ? { salario: n } : { bonos: n })
  }
  // La descripción del cargo desde la plantilla (30-nov-2026): nace en el borrador de quien la pide y rige cuando la
  // aprueba la ruta de los documentos del SGC. La pide quien edita documentos, no quien edita la estructura.
  if (accion === 'cargo.descripcion') {
    if (!puede(sesion, 'sistema:documentos', 'editar')) return sinPermiso('editar documentos del SGC')
    const { error } = await supabase.schema('sgc').rpc('crear_descripcion_cargo', { p_cargo: id })
    if (error) return { error: mensajeDeError(error) }
    return { ok: 'Descripción creada con la plantilla, en tu borrador. Complétala sección por sección y envíala a revisión: nadie más la ve hasta entonces.' }
  }
  if (!puede(sesion, 'sistema:estructura', 'editar')) return sinPermiso('editar el catálogo de cargos')
  if (accion === 'cargo.baja') {
    return proponer(
      supabase,
      'dar_de_baja_cargo',
      { p_id: id, p_motivo: e.motivo ?? '', p_reemplazado_por: null },
      `Cargo «${await nombreCargo(supabase, id)}» pasa a histórico${e.motivo ? `: ${e.motivo}` : ''}`,
      { objeto: 'cargo', ref: id }
    )
  }
  if (accion === 'cargo.fusionar') {
    const queda = nulo(v)
    if (!queda) return { error: 'Elige el cargo que queda.' }
    if (queda === id) return { error: 'Elige otro cargo: uno se absorbe en el otro.' }
    return proponer(
      supabase,
      'fusionar_cargos',
      { p_absorbido: id, p_queda: queda, p_motivo: '' },
      `Fusionar «${await nombreCargo(supabase, id)}» en «${await nombreCargo(supabase, queda)}»: sus plazas, vínculos, descripciones y rutas pasan al que queda; el absorbido queda histórico`,
      { objeto: 'cargo', ref: id }
    )
  }
  const campo = accion.replace(/^cargo\./, '')
  return editarCargo(supabase, id, campo, v)
}

const persona: ManejadorFicha = async (sesion, id, accion, e) => {
  const supabase = await createClient()
  const fecha = e.fecha ?? hoyCaracas()
  if (!puede(sesion, 'sistema:estructura', 'editar')) return sinPermiso('mover personas entre plazas')
  if (accion === 'ocupacion.terminar') {
    if (!e.param) return { error: 'Falta la ocupación.' }
    // La ocupación tiene que ser de esta persona.
    const { data } = await supabase.schema('org').from('ocupacion').select('id').eq('id', e.param).eq('empleado_id', id).maybeSingle()
    if (!data) return { error: 'Esa ocupación no es de esta persona.' }
    return terminarOcupacion(supabase, e.param, fecha, e.motivo)
  }
  if (accion === 'persona.mover') {
    const destino = nulo(e.valor)
    if (!destino) return { error: 'Elige la plaza de destino.' }
    const hoy = hoyCaracas()
    const { data: o } = await supabase
      .schema('org')
      .from('ocupacion')
      .select('id, tipo')
      .eq('empleado_id', id)
      .filter('vigencia', 'cs', vigente(fecha < hoy ? hoy : fecha))
      .order('tipo')
      .range(0, 9)
    const actual = (o ?? []).find((x) => x.tipo === 'titular') ?? o?.[0]
    if (!actual) return { error: 'La persona no ocupa ninguna plaza en esa fecha.' }
    return proponer(
      supabase,
      'mover_ocupacion',
      { p_id: actual.id, p_plaza_destino: destino, p_tipo: '', p_excede: false, p_motivo: '' },
      `Mover a ${await nombrePersona(supabase, id)} a la plaza «${await nombrePlaza(supabase, destino)}»`,
      { objeto: 'ocupacion', ref: destino }
    )
  }
  return { error: 'Acción no válida.' }
}

const requisicion: ManejadorFicha = async (sesion, id, accion, e) => {
  const supabase = await createClient()
  const org = supabase.schema('org')
  switch (accion) {
    case 'decidir':
      return decidir(supabase, e, id)
    case 'req.enviar': {
      if (!puede(sesion, 'sistema:requisiciones', 'crear')) return sinPermiso('enviar requisiciones')
      const { error } = await org.rpc('enviar_requisicion', { p_req: id })
      if (error) return { error: mensajeDeError(error) }
      return { ok: 'Enviada. El impacto quedó congelado y arrancó la ruta de aprobación.' }
    }
    case 'req.cancelar': {
      const { error } = await org.rpc('cancelar_requisicion', { p_req: id, p_motivo: e.motivo || undefined })
      if (error) return { error: mensajeDeError(error) }
      return { ok: 'Requisición cancelada.' }
    }
    case 'req.salario':
    case 'req.moneda':
    case 'req.bonos':
    case 'req.nota': {
      if (!puede(sesion, 'sistema:costos', 'editar')) return sinPermiso('editar la propuesta salarial')
      const { data: actual } = await org.from('requisicion_costo').select('salario_propuesto, moneda, bonos_usd, nota').eq('requisicion_id', id).maybeSingle()
      const fila = { salario_propuesto: actual?.salario_propuesto ?? null, moneda: actual?.moneda ?? 'VES', bonos_usd: actual?.bonos_usd ?? null, nota: actual?.nota ?? null }
      const v = e.valor ?? ''
      if (accion === 'req.moneda') fila.moneda = v === 'USD' ? 'USD' : 'VES'
      else if (accion === 'req.nota') fila.nota = nulo(v)
      else {
        const n = v.trim() === '' ? null : aNumero(v)
        if (v.trim() !== '' && (n === null || n < 0)) return { error: 'Escribe un monto positivo (por ejemplo, 1.250,00).' }
        if (accion === 'req.salario') fila.salario_propuesto = n
        else fila.bonos_usd = n
      }
      const { error } = await org.from('requisicion_costo').upsert({ requisicion_id: id, ...fila }, { onConflict: 'requisicion_id' })
      if (error) return { error: mensajeDeError(error) }
      return { ok: 'Propuesta salarial guardada.' }
    }
  }
  return { error: 'Acción no válida.' }
}

const escenario: ManejadorFicha = async (sesion, id, accion, e) => {
  const supabase = await createClient()
  const org = supabase.schema('org')
  switch (accion) {
    case 'decidir':
      return decidir(supabase, e)
    case 'esc.nombre':
    case 'esc.descripcion': {
      if (!puedeDisenar(sesion, 'editar')) return sinPermiso('editar escenarios')
      const v = (e.valor ?? '').trim()
      if (accion === 'esc.nombre' && v.length < 3) return { error: 'El nombre necesita al menos tres letras.' }
      const cambio = accion === 'esc.nombre' ? { nombre: v } : { descripcion: nulo(v) }
      const { data, error } = await org.from('escenario').update(cambio).eq('id', id).eq('estado', 'borrador').select('id')
      if (error) return { error: mensajeDeError(error) }
      if (!data?.length) return { error: 'Solo se edita un escenario en borrador.' }
      return { ok: 'Guardado.' }
    }
    case 'esc.enviar': {
      if (!puedeDisenar(sesion, 'editar')) return sinPermiso('enviar escenarios')
      const fecha = e.fecha ?? hoyCaracas()
      if (fecha < hoyCaracas()) return { error: 'No se permite una vigencia retroactiva: elige hoy o una fecha futura.' }
      const { error } = await org.rpc('enviar_escenario', { p_esc: id, p_vigente_desde: fecha })
      if (error) return { error: mensajeDeError(error) }
      return { ok: `Enviado a aprobación. Al firmar el último paso se publica solo, y rige ${desde(fecha)}.` }
    }
    case 'esc.descartar': {
      if (!puede(sesion, 'sistema:escenarios', 'eliminar')) return sinPermiso('descartar escenarios')
      const { data, error } = await org.from('escenario').update({ estado: 'descartado' }).eq('id', id).eq('estado', 'borrador').select('id')
      if (error) return { error: mensajeDeError(error) }
      if (!data?.length) return { error: 'Solo se descarta un escenario en borrador.' }
      return { ok: 'Escenario descartado. Queda como registro.' }
    }
  }
  return { error: 'Acción no válida.' }
}

const conciliacion: ManejadorFicha = async (_sesion, id, accion, e) => {
  // El permiso lo decide `control.resolver_conciliacion` según el módulo del punto.
  const supabase = await createClient()
  const estado = accion === 'conc.resolver' ? 'resuelto' : accion === 'conc.descartar' ? 'descartado' : accion === 'conc.reabrir' ? 'abierto' : null
  if (!estado) return { error: 'Acción no válida.' }
  const { error } = await supabase.schema('control').rpc('resolver_conciliacion', { p_id: id, p_estado: estado, p_resolucion: e.motivo ?? '' })
  if (error) return { error: mensajeDeError(error) }
  return { ok: estado === 'resuelto' ? 'Resuelto. Sale de la cola.' : estado === 'descartado' ? 'Descartado, con su motivo.' : 'Reabierto: vuelve a la cola.' }
}

export const ACCIONES_ORGANIZACION: Partial<Record<TipoFicha, ManejadorFicha>> = {
  unidad,
  plaza,
  cargo,
  persona,
  requisicion,
  escenario,
  conciliacion,
}
