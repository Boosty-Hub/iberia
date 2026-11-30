/**
 * El plan de formación por cargo (Formación › Plan por cargo, migración 20261130120000_plan_formacion_cargo): qué
 * formación pide cada cargo. Vocabulario y tipos; lo usan la página, sus acciones y las fichas de cargo y persona.
 */

export const EXIGENCIA = { obligatoria: 'Obligatoria', recomendada: 'Recomendada' } as const
export type Exigencia = keyof typeof EXIGENCIA

export const TIPO_FORMACION: Record<string, string> = {
  induccion: 'Inducción',
  adiestramiento: 'Adiestramiento',
  curso_plataforma: 'Curso en la plataforma',
}

export type Formacion = {
  id: string
  clave: string
  nombre: string
  tipo: string
  descripcion: string | null
  documento_id: string | null
  en_plataforma: boolean
  activo: boolean
  orden: number
}

export type CeldaPlan = { id: string; exigencia: Exigencia; desde?: string | null; fuente?: string | null }

export type FilaPlan = {
  cargo_id: string
  cargo: string
  familia: string | null
  nivel: number | null
  plazas: number
  dotacion: number
  ocupantes: number
  plan: Record<string, CeldaPlan>
  sugerencias: Record<string, CeldaPlan>
}

/** El símbolo de la maqueta: ● obligatoria · ○ recomendada · — no aplica. */
export const SIMBOLO: Record<Exigencia | 'no', string> = { obligatoria: '●', recomendada: '○', no: '—' }

export const RUTA_PLAN = '/sistema/nucleo/formacion/plan'

/** Quien propone cambios al plan: la estructura o Capital Humano (la misma regla que `org.exigir_plan_formacion`). */
export const RECURSOS_EDITAR_PLAN = [
  { recurso: 'sistema:estructura', accion: 'editar' },
  { recurso: 'modulo:empleados', accion: 'editar' },
] as const

/** Quien lo lee: la estructura, el curso o Capital Humano (`privado.puede_ver_plan_formacion`). */
export const RECURSOS_VER_PLAN = [
  { recurso: 'sistema:estructura', accion: 'ver' },
  { recurso: 'modulo:adiestramiento', accion: 'ver' },
  { recurso: 'modulo:empleados', accion: 'editar' },
] as const
