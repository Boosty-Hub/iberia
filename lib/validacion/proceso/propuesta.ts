/**
 * La propuesta de la validación grabada: sus tipos, los campos de la caracterización que se pueden proponer y la cuenta
 * del to-be (aplicar los cambios elegidos a la versión base). Puro: lo usan el ejecutor, la vista «Hoy | To-be» del
 * navegador y la acción que crea las versiones nuevas, así que la cuenta es la misma en los tres lados.
 */
import { agregarDespues, cambiarEjecutor, editarNodo, quitarNodo, type ContenidoFlujo } from '../../plataforma/flujos'

/** Los campos de la caracterización que la IA puede proponer, con el formato en que se guardan (guardarCampoProceso). */
export const CAMPOS_PROPUESTA = [
  { clave: 'objetivo', titulo: 'Objetivo', forma: 'texto' },
  { clave: 'alcance', titulo: 'Alcance', forma: 'texto' },
  { clave: 'proveedores', titulo: 'Proveedores', forma: 'lista' },
  { clave: 'entradas', titulo: 'Entradas', forma: 'lista' },
  { clave: 'actividades.planificar', titulo: 'Actividades · Planificar', forma: 'lista' },
  { clave: 'actividades.hacer', titulo: 'Actividades · Hacer', forma: 'lista' },
  { clave: 'actividades.verificar', titulo: 'Actividades · Verificar', forma: 'lista' },
  { clave: 'actividades.actuar', titulo: 'Actividades · Actuar', forma: 'lista' },
  { clave: 'salidas', titulo: 'Salidas', forma: 'lista' },
  { clave: 'clientes', titulo: 'Clientes', forma: 'lista' },
  { clave: 'criterios', titulo: 'Criterios y métodos de control', forma: 'lista' },
  { clave: 'indicadores', titulo: 'Indicadores', forma: 'indicadores' },
  { clave: 'recursos', titulo: 'Recursos', forma: 'lista' },
  { clave: 'responsabilidades', titulo: 'Responsabilidades y autoridades', forma: 'lista' },
  { clave: 'riesgos', titulo: 'Riesgos', forma: 'lista' },
  { clave: 'oportunidades', titulo: 'Oportunidades', forma: 'lista' },
  { clave: 'evaluacion', titulo: 'Cómo se evalúa', forma: 'texto' },
  { clave: 'mejora', titulo: 'Cómo se mejora', forma: 'texto' },
] as const
export type CampoPropuesta = (typeof CAMPOS_PROPUESTA)[number]['clave']

/** El texto editable de un campo de la ficha, en el mismo formato que acepta el editor (un renglón por elemento). */
export function textoDeCampo(ficha: Record<string, unknown>, clave: string): string {
  const [campo, sub] = clave.split('.')
  let v = ficha[campo]
  if (sub) v = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>)[sub] : null
  if (v == null || v === '') return ''
  if (typeof v === 'string') return v.trim()
  if (Array.isArray(v)) {
    return v.map((x) => {
      if (typeof x === 'string') return x
      const i = x as { nombre?: string | null; formula?: string | null; meta?: string | null; frecuencia?: string | null; texto?: string }
      if (campo === 'indicadores') return [i.nombre ?? '', i.formula ?? '', i.meta ?? '', i.frecuencia ?? ''].join(' | ').replace(/( \| )+$/, '')
      return i.nombre ?? i.texto ?? JSON.stringify(x)
    }).join('\n')
  }
  if (typeof v === 'object' && !sub) {
    return Object.entries(v as Record<string, unknown>).flatMap(([f, xs]) => (Array.isArray(xs) ? xs.map((x) => `${f}: ${String(x)}`) : [])).join('\n')
  }
  return String(v)
}

export type TipoCambioFlujo = 'editar_texto' | 'cambiar_ejecutor' | 'agregar_despues' | 'quitar'
export type CambioFlujo = {
  id: string
  tipo: TipoCambioFlujo
  paso_id: string
  texto: string | null
  ejecutor: string | null
  motivo: string
  cita: string
  minuto: string
  /** Lo resuelve el servidor: el carril existente o el cargo del catálogo; null = no se encontró (queda por confirmar). */
  ejecutor_resuelto?: { carril: string } | { id: string; nombre: string } | null
}
export type CambioCampo = { id: string; campo: CampoPropuesta; propuesto: string; motivo: string; cita: string; minuto: string }
export type Minuta = {
  resumen: string
  hablantes: { voz: string; quien: string }[]
  acuerdos: { texto: string; minuto: string }[]
  pendientes: { texto: string; quien: string | null; minuto: string }[]
}
export type Propuesta = { flujos: { clave: string; nombre: string; base_id: string; cambios: CambioFlujo[] }[]; caracterizacion: CambioCampo[] }

/** «h:mm:ss» o «mm:ss» → ms (para saltar en el audio). */
export function msDeMinuto(t: string | null | undefined): number | null {
  const p = String(t ?? '').trim().split(':').map(Number)
  if (!p.length || p.some((n) => !Number.isFinite(n))) return null
  return (p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0]) * 1000
}

/**
 * El to-be de un recorrido con los cambios elegidos (en el orden de la propuesta). Lo usan la vista «Hoy | To-be» y la
 * acción que crea las versiones nuevas: es la misma cuenta en los dos lados. Devuelve también qué paso nuevo salió de
 * cada «agregar_despues» y qué cambios no se pudieron aplicar.
 */
export function aplicarCambios(base: ContenidoFlujo, cambios: CambioFlujo[]): { contenido: ContenidoFlujo; nuevos: Record<string, string>; fallidos: string[] } {
  let c = base
  const nuevos: Record<string, string> = {}
  const fallidos: string[] = []
  const ultimoTras = new Map<string, string>()
  const quitar: CambioFlujo[] = []
  const ejecutor = (x: ContenidoFlujo, id: string, r: CambioFlujo['ejecutor_resuelto'], nombre: string | null) => {
    if (r) return cambiarEjecutor(x, id, r)
    if (!nombre) return x
    return editarNodo(x, id, { por_confirmar: `Ejecutor por confirmar: «${nombre}» (no está en el catálogo).` })
  }
  for (const k of cambios) {
    if (k.tipo === 'quitar') { quitar.push(k); continue } // al final: lo agregado «después» de un paso quitado se queda
    const existe = c.nodos.some((x) => x.id === k.paso_id)
    if (!existe) { fallidos.push(k.id); continue }
    if (k.tipo === 'editar_texto' && k.texto) c = editarNodo(c, k.paso_id, { texto: k.texto })
    else if (k.tipo === 'cambiar_ejecutor') c = ejecutor(c, k.paso_id, k.ejecutor_resuelto, k.ejecutor)
    else if (k.tipo === 'agregar_despues' && k.texto) {
      const tras = ultimoTras.get(k.paso_id) ?? k.paso_id
      const r = agregarDespues(c, tras, k.texto)
      if (!r.id) { fallidos.push(k.id); continue }
      c = r.contenido
      nuevos[k.id] = r.id
      ultimoTras.set(k.paso_id, r.id)
      if (k.ejecutor) c = ejecutor(c, r.id, k.ejecutor_resuelto, k.ejecutor)
    }
  }
  for (const k of quitar) {
    const antes = c
    c = quitarNodo(c, k.paso_id)
    if (c === antes) fallidos.push(k.id)
  }
  return { contenido: c, nuevos, fallidos }
}
