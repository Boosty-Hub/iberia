/**
 * La propuesta de la validación grabada: sus tipos, los campos de la caracterización que se pueden proponer y la cuenta
 * del to-be (aplicar los cambios elegidos a la versión base). Puro: lo usan el ejecutor, la vista «Hoy | To-be» del
 * navegador y la acción que crea las versiones nuevas, así que la cuenta es la misma en los tres lados.
 */
import { agregarDecisionDespues, agregarDespues, cambiarEjecutor, editarNodo, etiquetarSalidas, quitarNodo, type ContenidoFlujo, type DocNodo, type RolDocumento } from '../../plataforma/flujos'
import type { Bloque, Contenido } from '../../plataforma/procesos-vivos'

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

export type TipoCambioFlujo = 'editar_texto' | 'cambiar_ejecutor' | 'agregar_despues' | 'quitar' | 'agregar_documento' | 'quitar_documento' | 'editar_salidas' | 'agregar_decision'
export type Salida = { a: string; etiqueta: string }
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
  /** agregar_documento / quitar_documento: el documento como se dijo (código o nombre) y su papel en el paso. */
  documento?: string | null
  rol?: RolDocumento | null
  /** Lo resuelve el servidor contra el SGC; null = no está en el SGC (queda «por nombre» en el paso). */
  documento_resuelto?: { id: string; codigo: string; titulo: string } | null
  /** editar_salidas / agregar_decision: a qué paso va cada salida y con qué texto. */
  salidas?: Salida[]
}

/** Un bloque de un documento del SGC tal como lo propone la IA (las tablas y las imágenes no se escriben, solo se quitan). */
export type BloquePropuesto =
  | { tipo: 'parrafo'; texto: string }
  | { tipo: 'lista'; items: string[] }
  | { tipo: 'paso'; responsable?: string; actividad: string }
  | { tipo: 'decision'; pregunta: string; si?: string; no?: string }
export type TipoCambioDocumento = 'editar_bloque' | 'agregar_bloque' | 'quitar_bloque'
/**
 * Un cambio al texto de un documento del SGC del proceso. `seccion` y `bloque` cuentan desde 0 en la versión base;
 * en agregar_bloque, `bloque` es el bloque tras el que va (-1 = al comienzo de la sección).
 */
export type CambioDocumento = {
  id: string
  tipo: TipoCambioDocumento
  seccion: number
  bloque: number
  nuevo: BloquePropuesto | null
  motivo: string
  cita: string
  minuto: string
}
export type PropuestaDocumento = { documento_id: string; codigo: string; titulo: string; base_id: string; numero: number; estado: string; cambios: CambioDocumento[] }
export type CambioCampo = { id: string; campo: CampoPropuesta; propuesto: string; motivo: string; cita: string; minuto: string }
export type Minuta = {
  resumen: string
  hablantes: { voz: string; quien: string }[]
  acuerdos: { texto: string; minuto: string }[]
  pendientes: { texto: string; quien: string | null; minuto: string }[]
}
export type Propuesta = {
  flujos: { clave: string; nombre: string; base_id: string; cambios: CambioFlujo[] }[]
  caracterizacion: CambioCampo[]
  /** Desde el 4-dic-2026: los documentos del SGC del proceso (las propuestas anteriores no lo traen). */
  documentos?: PropuestaDocumento[]
}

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
    } else if (k.tipo === 'agregar_documento' || k.tipo === 'quitar_documento') {
      const antes = c
      c = documentoEnPaso(c, k)
      if (c === antes) fallidos.push(k.id)
    } else if (k.tipo === 'editar_salidas') {
      const antes = c
      c = etiquetarSalidas(c, k.paso_id, k.salidas ?? [])
      if (c === antes) fallidos.push(k.id)
    } else if (k.tipo === 'agregar_decision' && k.texto) {
      const tras = ultimoTras.get(k.paso_id) ?? k.paso_id
      const r = agregarDecisionDespues(c, tras, k.texto, k.salidas ?? [])
      if (!r.id) { fallidos.push(k.id); continue }
      c = r.contenido
      nuevos[k.id] = r.id
    }
  }
  for (const k of quitar) {
    const antes = c
    c = quitarNodo(c, k.paso_id)
    if (c === antes) fallidos.push(k.id)
  }
  return { contenido: c, nuevos, fallidos }
}

const plano = (t: string | null | undefined) => String(t ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** Agrega o quita un documento de un paso (el resuelto del SGC, o por nombre si no está). */
function documentoEnPaso(c: ContenidoFlujo, k: CambioFlujo): ContenidoFlujo {
  const n = c.nodos.find((x) => x.id === k.paso_id)
  if (!n || !k.documento?.trim()) return c
  const docs = n.documentos ?? []
  const r = k.documento_resuelto
  const es = (d: DocNodo) => (r && d.documento_id === r.id) || [d.codigo, d.titulo, d.citado].some((x) => x && (plano(x) === plano(k.documento) || (r && (plano(x) === plano(r.codigo) || plano(x) === plano(r.titulo)))))
  if (k.tipo === 'quitar_documento') {
    const quedan = docs.filter((d) => !es(d))
    return quedan.length === docs.length ? c : editarNodo(c, k.paso_id, { documentos: quedan })
  }
  const rol: RolDocumento = k.rol ?? 'usa'
  if (docs.some((d) => es(d) && d.rol === rol)) return c
  const nuevo: DocNodo = r ? { documento_id: r.id, codigo: r.codigo, titulo: r.titulo, rol, citado: k.documento.trim() } : { documento_id: null, codigo: null, titulo: k.documento.trim(), rol, citado: k.documento.trim() }
  return editarNodo(c, k.paso_id, { documentos: [...docs, nuevo] })
}

/** El texto de un bloque de documento para leerlo de un vistazo (la vista «Hoy | To-be» y el registro de la IA). */
export function textoBloque(b: Bloque | BloquePropuesto | null | undefined): string {
  if (!b) return ''
  switch (b.tipo) {
    case 'parrafo': return b.texto ?? ''
    case 'lista': return (b.items ?? []).map((x) => `• ${x}`).join('\n')
    case 'paso': return `${b.responsable ? `${b.responsable}: ` : ''}${b.actividad ?? ''}`
    case 'decision': return `${b.pregunta ?? ''}${b.si ? `\nSí: ${b.si}` : ''}${b.no ? `\nNo: ${b.no}` : ''}`
    case 'tabla': return (b.filas ?? []).map((f) => f.join(' | ')).join('\n')
    case 'referencia': return `${b.codigo}${b.titulo ? ` ${b.titulo}` : ''}`
    case 'imagen': return `(imagen${b.pie ? `: ${b.pie}` : ''})`
  }
}

/**
 * El to-be de un documento con los cambios elegidos: la misma cuenta en la vista y en la acción. Los índices son los de
 * la base (se aplican de atrás hacia adelante para que no se corran). Devuelve las secciones tocadas.
 */
export function aplicarCambiosDocumento(base: Contenido, cambios: CambioDocumento[]): { contenido: Contenido; secciones: number[]; fallidos: string[] } {
  const c: Contenido = JSON.parse(JSON.stringify(base))
  const fallidos: string[] = []
  const tocadas = new Set<number>()
  // De atrás hacia adelante; en el mismo bloque, primero lo que se agrega después de él (no lo corre) y, entre los
  // agregados, el orden de la propuesta (sort es estable).
  const primero = (x: CambioDocumento) => (x.tipo === 'agregar_bloque' ? 0 : 1)
  const orden = [...cambios].sort((a, b) => b.seccion - a.seccion || b.bloque - a.bloque || primero(a) - primero(b))
  // Varios bloques agregados tras el mismo: se insertan en el orden de la propuesta.
  const agregados = new Map<string, number>()
  for (const k of orden) {
    const s = c.secciones[k.seccion]
    if (!s) { fallidos.push(k.id); continue }
    if (k.tipo === 'agregar_bloque') {
      if (!k.nuevo || k.bloque < -1 || k.bloque >= s.bloques.length) { fallidos.push(k.id); continue }
      const clave = `${k.seccion}:${k.bloque}`
      const ya = agregados.get(clave) ?? 0
      s.bloques.splice(k.bloque + 1 + ya, 0, k.nuevo as Bloque)
      agregados.set(clave, ya + 1)
    } else {
      const b = s.bloques[k.bloque]
      if (!b) { fallidos.push(k.id); continue }
      if (k.tipo === 'quitar_bloque') s.bloques.splice(k.bloque, 1)
      else if (k.nuevo && b.tipo !== 'tabla' && b.tipo !== 'imagen') s.bloques[k.bloque] = k.nuevo as Bloque
      else { fallidos.push(k.id); continue }
    }
    tocadas.add(k.seccion)
  }
  return { contenido: c, secciones: [...tocadas].sort((a, b) => a - b), fallidos }
}
