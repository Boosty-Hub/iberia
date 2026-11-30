'use server'

import { revalidatePath } from 'next/cache'
import { puede, requerirSesion } from '@/lib/auth'
import {
  acunarEnlacesDe,
  enlazarCuentasPropuestas,
  marcarEnlacesMandadosDe,
  mandarEnlacesDe,
  matricularFichas,
  resolverCorreccionPadron,
  type Resultado,
} from '@/lib/padron-acciones'
import { AVISO_PROPUESTO, nombrePersona, nombrePlaza, proponer } from '@/lib/plataforma/cambios'
import { esFecha, hoyCaracas } from '@/lib/plataforma/formato'
import { createClient } from '@/lib/supabase/server'

/**
 * Las acciones en lote de Organización y personas › Personas (las que vivían en «Padrón y accesos») y la lista de
 * correcciones. Las del padrón solo enrutan: cada una vuelve a pedir `modulo:empleados` · editar en
 * `lib/padron-acciones.ts`. Mover a una plaza propone (pide la estructura). Solo funciones async.
 */

export async function matricular(ids: string[]): Promise<Resultado> {
  return matricularFichas(ids)
}

export async function acunar(ids: string[]): Promise<Resultado> {
  return acunarEnlacesDe(ids)
}

export async function mandarPorWhatsapp(ids: string[]): Promise<Resultado> {
  return mandarEnlacesDe(ids)
}

export async function marcarMandados(ids: string[]): Promise<Resultado> {
  return marcarEnlacesMandadosDe(ids)
}

export async function enlazarCuentas(ids: string[]): Promise<Resultado> {
  return enlazarCuentasPropuestas(ids)
}

const UUID = /^[0-9a-f-]{36}$/i

/**
 * «Mover a una plaza…» en lote: a quien ocupa una plaza en esa fecha se le propone el movimiento (`mover_ocupacion`,
 * que cierra la de hoy y abre la de destino); a quien no ocupa ninguna, la ocupación de titular (`asignar_ocupacion`).
 * Todo va al borrador «Mis cambios» de quien lo hace y entra cuando otra persona aprueba el lote; la base simula el
 * lote al proponer, así que si la plaza se llena el error sale en el acto.
 */
export async function moverAPlaza(ids: string[], entrada?: { valor: string; fecha?: string }): Promise<Resultado> {
  const sesion = await requerirSesion()
  if (!puede(sesion, 'sistema:estructura', 'editar')) return { error: 'Tu rol no mueve personas entre plazas (pide la estructura · editar).' }
  const destino = entrada?.valor ?? ''
  if (!UUID.test(destino)) return { error: 'Elige la plaza de destino.' }
  const fecha = entrada?.fecha && esFecha(entrada.fecha) ? entrada.fecha : hoyCaracas()
  const lista = [...new Set(ids.filter((x) => UUID.test(x)))].slice(0, 200)
  if (!lista.length) return { error: 'Marca al menos una persona.' }
  const supabase = await createClient()
  const plaza = await nombrePlaza(supabase, destino)
  const dia = fecha < hoyCaracas() ? hoyCaracas() : fecha
  let hechas = 0
  const fallas: string[] = []
  for (const id of lista) {
    const { data: o } = await supabase.schema('org').from('ocupacion').select('id, tipo, plaza_ref').eq('empleado_id', id).filter('vigencia', 'cs', `[${dia},${dia}]`).order('tipo').range(0, 9)
    const actual = (o ?? []).find((x) => x.tipo === 'titular') ?? o?.[0]
    const nombre = await nombrePersona(supabase, id)
    if (actual?.plaza_ref === destino) {
      fallas.push(`${nombre} ya ocupa esa plaza`)
      continue
    }
    const r = actual
      ? await proponer(supabase, 'mover_ocupacion', { p_id: actual.id, p_plaza_destino: destino, p_tipo: '', p_excede: false, p_motivo: '' }, `Mover a ${nombre} a la plaza «${plaza}»`, {
          objeto: 'ocupacion',
          ref: destino,
        })
      : await proponer(
          supabase,
          'asignar_ocupacion',
          { p_plaza_ref: destino, p_empleado_id: id, p_tipo: 'titular', p_excede: false, p_motivo: 'Asignada desde Personas' },
          `${nombre} entra a la plaza «${plaza}» como titular`,
          { objeto: 'plaza', ref: destino }
        )
    if (r.error) fallas.push(`${nombre}: ${r.error}`)
    else hechas++
  }
  revalidatePath('/sistema/nucleo/organizacion/personas')
  if (!hechas) return { error: fallas.slice(0, 3).join(' · ') || 'No se propuso nada.' }
  return {
    ok: `${AVISO_PROPUESTO}: ${hechas === 1 ? 'un movimiento' : `${hechas} movimientos`} a «${plaza}». Siguen en su plaza actual hasta que se apruebe el lote.${fallas.length ? ` No entraron ${fallas.length}: ${fallas.slice(0, 2).join(' · ')}` : ''}`,
  }
}

/** «Ya se le pasó», desde la lista de correcciones de arriba de Personas. */
export async function yaSeLePaso(datos: FormData): Promise<void> {
  await resolverCorreccionPadron(String(datos.get('id') ?? ''))
}
