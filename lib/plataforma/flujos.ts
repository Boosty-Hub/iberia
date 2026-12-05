/**
 * El flujo del proceso (29-nov-2026): el grafo de `sgc.flujo_version.contenido`, sus etiquetas y las operaciones de la
 * edición. Puro: lo usan el servidor (lectura, cargador) y el cliente (diagrama, lista, editor). La maqueta del
 * diagrama sale de aquí (`maquetar`), igual que en el prototipo aprobado (`plataforma/_trabajo/flujos/prototipo.html`).
 */

export type EnlaceCarril = 'catalogo' | 'sugerido' | 'generico' | 'externo' | 'equipo' | 'sin_cargo'
export type Carril = {
  clave: string
  cargo_id?: string | null
  rol_generico?: string | null
  externo?: string | null
  /** Cómo lo escribe el original (se ve siempre que no coincide con el nombre). */
  escrito?: string | null
  /** El nombre con que se muestra: el del catálogo, o el escrito. */
  nombre?: string | null
  enlace: EnlaceCarril
  nota?: string | null
}
export type RolDocumento = 'usa' | 'genera' | 'consulta'
export type DocNodo = {
  documento_id?: string | null
  codigo?: string | null
  titulo?: string | null
  rol: RolDocumento
  citado?: string | null
  enlace?: string | null
}
export type TipoNodo = 'inicio' | 'fin' | 'actividad' | 'decision' | 'subproceso' | 'espera'
export type Nodo = {
  id: string
  tipo: TipoNodo
  texto: string
  carril?: string | null
  apoyan?: string[]
  simbolo?: 'operacion' | 'transporte' | 'control' | 'almacenamiento' | 'demora' | null
  paralelo?: boolean
  documentos?: DocNodo[]
  sistemas?: string[]
  otro_proceso?: { proceso_ref?: string | null; codigo?: string | null; nombre?: string | null; relacion?: string | null; citado?: string | null } | null
  fuente?: { documento_id?: string | null; codigo?: string | null; donde?: string | null } | null
  confianza?: 'alta' | 'media' | 'baja' | null
  por_confirmar?: string | null
  nota?: string | null
  orden?: number | null
}
export type Arista = { de: string; a: string; etiqueta?: string | null; conector?: string | null }
export type ContenidoFlujo = { carriles: Carril[]; nodos: Nodo[]; aristas: Arista[]; maqueta?: Record<string, { fila?: number }> }

export type EstadoVersion = 'propuesta' | 'borrador' | 'en_revision' | 'vigente' | 'reemplazada' | 'descartada'
export const ESTADO_VERSION: Record<EstadoVersion, string> = {
  propuesta: 'Propuesta por validar',
  borrador: 'Borrador',
  en_revision: 'En revisión',
  vigente: 'Vigente',
  reemplazada: 'Reemplazada',
  descartada: 'Descartada',
}
export const ORIGEN_VERSION: Record<string, string> = {
  visio: 'Visio original reconstruido (carriles, formas y conectores)',
  pasos: 'Pasos transcritos del procedimiento',
  tabla: 'Tabla de desarrollo del procedimiento',
  imagen: 'Imagen del flujograma',
  phva: 'Actividades PHVA de la caracterización',
  manual: 'Dibujado en la plataforma',
  edicion: 'Edición en la plataforma',
}

/** El estado del cargo de un carril: tono del chip y lo que dice. «Por confirmar» lleva el texto original visible. */
export const ENLACE_CARRIL: Record<EnlaceCarril, { tono: 'ok' | 'sug' | 'az' | 'gris' | 'sin'; texto: string }> = {
  catalogo: { tono: 'ok', texto: 'Cargo del catálogo' },
  sugerido: { tono: 'sug', texto: 'Por confirmar' },
  generico: { tono: 'az', texto: 'Rol genérico' },
  externo: { tono: 'az', texto: 'Externo' },
  equipo: { tono: 'gris', texto: 'Equipo, no cargo' },
  sin_cargo: { tono: 'sin', texto: 'Sin cargo · por confirmar' },
}
export const ENLACE_DOC: Record<string, { tono: 'ok' | 'sug' | 'az' | 'gris' | 'sin'; texto: string }> = {
  exacto: { tono: 'ok', texto: 'En el SGC' },
  alias: { tono: 'ok', texto: 'En el SGC (alias)' },
  codigo_anterior: { tono: 'sug', texto: 'Código anterior' },
  por_nombre: { tono: 'sug', texto: 'Por nombre · confirmar' },
  reporte_sistema: { tono: 'az', texto: 'Reporte del sistema' },
  solo_nombre: { tono: 'gris', texto: 'Sin código en el SGC' },
  no_encontrado: { tono: 'sin', texto: 'No está en el SGC' },
  manual: { tono: 'ok', texto: 'En el SGC' },
}
export const SIMBOLOS: Record<string, string> = { operacion: 'Operación', transporte: 'Transporte', control: 'Control', almacenamiento: 'Almacenamiento', demora: 'Demora' }
export const COLORES_CARRIL = ['#2c5d9c', '#1f7a4d', '#b87700', '#9c221c', '#6b4fa0', '#0f7a7a', '#7a4a08']

export const esPaso = (n: Nodo) => n.tipo === 'actividad' || n.tipo === 'subproceso' || n.tipo === 'espera'
export const porConfirmar = (c: Carril) => c.enlace === 'sugerido' || c.enlace === 'sin_cargo'

/** Lee el jsonb de la base con defensas: lo que falte queda vacío. */
export function aContenido(j: unknown): ContenidoFlujo {
  const o = (j && typeof j === 'object' ? j : {}) as Partial<ContenidoFlujo>
  return {
    carriles: Array.isArray(o.carriles) ? o.carriles : [],
    nodos: Array.isArray(o.nodos) ? o.nodos : [],
    aristas: Array.isArray(o.aristas) ? o.aristas : [],
    ...(o.maqueta && typeof o.maqueta === 'object' ? { maqueta: o.maqueta } : {}),
  }
}

export function nombreCarril(c: Carril | undefined | null): string {
  if (!c) return ''
  return c.nombre || c.rol_generico || c.externo || c.escrito || c.clave
}

// ── Maqueta: fila por precedencia (las vueltas aparte) y columna por carril ────────────────────────────────────────

export type NodoMaquetado = Nodo & { fila: number; carrilM: string }
export type Maqueta = { nodos: NodoMaquetado[]; porId: Record<string, NodoMaquetado>; carriles: string[]; vuelta: Set<number>; orden: NodoMaquetado[]; numero: Record<string, number> }

export function maquetar(c: ContenidoFlujo): Maqueta {
  const nodos: NodoMaquetado[] = c.nodos.map((n) => ({ ...n, fila: 0, carrilM: n.carril ?? '' }))
  const porId: Record<string, NodoMaquetado> = Object.fromEntries(nodos.map((n) => [n.id, n]))
  const carriles = c.carriles.map((x) => x.clave)
  const aristas = c.aristas.filter((a) => porId[a.de] && porId[a.a])
  // Inicio y fin (sin carril): el de su vecino.
  for (const n of nodos) {
    if (n.carrilM && carriles.includes(n.carrilM)) continue
    const v = aristas.find((a) => a.de === n.id)?.a ?? aristas.find((a) => a.a === n.id)?.de
    n.carrilM = (v && porId[v]?.carril) || carriles[0] || ''
  }
  const sal: Record<string, number[]> = {}
  aristas.forEach((a, i) => (sal[a.de] ??= []).push(i))
  const estado: Record<string, number> = {}
  const vuelta = new Set<number>()
  // DFS iterativo (los Visio grandes pasan de 150 nodos): las aristas que cierran un ciclo son «vuelta atrás».
  const visitar = (inicio: string) => {
    const pila: { id: string; k: number }[] = [{ id: inicio, k: 0 }]
    estado[inicio] = 1
    while (pila.length) {
      const top = pila[pila.length - 1]
      const xs = sal[top.id] ?? []
      if (top.k >= xs.length) { estado[top.id] = 2; pila.pop(); continue }
      const i = xs[top.k++]
      const t = aristas[i].a
      if (estado[t] === 1) vuelta.add(i)
      else if (!estado[t]) { estado[t] = 1; pila.push({ id: t, k: 0 }) }
    }
  }
  const entra = new Set(aristas.map((a) => a.a))
  const porOrden = [...nodos].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
  porOrden.filter((n) => !entra.has(n.id)).forEach((n) => !estado[n.id] && visitar(n.id))
  porOrden.forEach((n) => !estado[n.id] && visitar(n.id))
  const preds: Record<string, string[]> = {}
  aristas.forEach((a, i) => { if (!vuelta.has(i)) (preds[a.a] ??= []).push(a.de) })
  const grado: Record<string, number> = Object.fromEntries(nodos.map((n) => [n.id, (preds[n.id] ?? []).length]))
  const cola = porOrden.filter((n) => !grado[n.id]).map((n) => n.id).sort((a, b) => (porId[a].paralelo ? 1 : 0) - (porId[b].paralelo ? 1 : 0))
  const ocupado = new Set<string>()
  const orden: NodoMaquetado[] = []
  while (cola.length) {
    const id = cola.shift()!
    const n = porId[id]
    orden.push(n)
    let f = n.paralelo ? 1 : Math.max(0, ...(preds[id] ?? []).map((p) => porId[p].fila + 1))
    const fijada = c.maqueta?.[id]?.fila
    if (typeof fijada === 'number' && fijada >= f) f = fijada
    while (ocupado.has(n.carrilM + '|' + f)) f++
    n.fila = f
    ocupado.add(n.carrilM + '|' + f)
    for (const i of sal[id] ?? []) {
      if (vuelta.has(i)) continue
      const t = aristas[i].a
      if (--grado[t] === 0) cola.push(t)
    }
  }
  // Lo que no tiene antecesor (un subproceso que alimenta, un documento de entrada): justo encima de su sucesor.
  for (const n of nodos) {
    if (n.tipo === 'inicio' || n.paralelo || (preds[n.id] ?? []).length) continue
    const sig = (sal[n.id] ?? []).map((i) => porId[aristas[i].a].fila)
    if (!sig.length) continue
    ocupado.delete(n.carrilM + '|' + n.fila)
    let f = Math.min(...sig) - 1
    while (f > 0 && ocupado.has(n.carrilM + '|' + f)) f--
    if (f < 0 || ocupado.has(n.carrilM + '|' + f)) f = n.fila
    n.fila = f
    ocupado.add(n.carrilM + '|' + f)
  }
  const ordenado = orden.slice().sort((a, b) => a.fila - b.fila || carriles.indexOf(a.carrilM) - carriles.indexOf(b.carrilM))
  const numero: Record<string, number> = {}
  let k = 0
  ordenado.forEach((n) => { if (esPaso(n)) numero[n.id] = ++k })
  return { nodos, porId, carriles, vuelta, orden: ordenado, numero }
}

// ── Edición: cada operación devuelve un contenido nuevo (el original no se toca) ─────────────────────────────────────

const copia = (c: ContenidoFlujo): ContenidoFlujo => JSON.parse(JSON.stringify(c))
const nuevoId = (c: ContenidoFlujo, base = 'e') => {
  const ids = new Set(c.nodos.map((n) => n.id))
  let i = c.nodos.length + 1
  while (ids.has(`${base}${i}`)) i++
  return `${base}${i}`
}
const renumerar = (c: ContenidoFlujo) => {
  const m = maquetar(c)
  const pos = new Map(m.orden.map((n, i) => [n.id, i + 1]))
  for (const n of c.nodos) n.orden = pos.get(n.id) ?? n.orden ?? null
  return c
}

export function editarNodo(c: ContenidoFlujo, id: string, cambios: Partial<Pick<Nodo, 'texto' | 'documentos' | 'por_confirmar' | 'nota' | 'otro_proceso'>>, etiquetas?: Record<number, string>): ContenidoFlujo {
  const x = copia(c)
  const n = x.nodos.find((y) => y.id === id)
  if (!n) return c
  Object.assign(n, cambios)
  if (etiquetas) {
    let k = 0
    x.aristas.forEach((a) => { if (a.de === id) { if (etiquetas[k] !== undefined) a.etiqueta = etiquetas[k].trim() || null; k++ } })
  }
  return x
}

/** Cambia quién ejecuta una actividad: a un carril que ya está o a uno nuevo con un cargo del catálogo. */
export function cambiarEjecutor(c: ContenidoFlujo, id: string, cargo: { id: string; nombre: string } | { carril: string }): ContenidoFlujo {
  const x = copia(c)
  const n = x.nodos.find((y) => y.id === id)
  if (!n) return c
  if ('carril' in cargo) n.carril = cargo.carril
  else {
    let k = x.carriles.find((y) => y.cargo_id === cargo.id)
    if (!k) {
      k = { clave: `c:${cargo.id}`, cargo_id: cargo.id, nombre: cargo.nombre, escrito: cargo.nombre, enlace: 'catalogo' }
      x.carriles.push(k)
    }
    n.carril = k.clave
  }
  // Un carril que se quedó sin actividades sale.
  const usados = new Set(x.nodos.map((y) => y.carril).filter(Boolean))
  x.carriles = x.carriles.filter((y) => usados.has(y.clave))
  return x
}

/** Enlaza un carril entero a un cargo del catálogo (confirma el «por confirmar»); el texto original se queda. */
export function enlazarCarril(c: ContenidoFlujo, clave: string, cargo: { id: string; nombre: string }): ContenidoFlujo {
  const x = copia(c)
  const otro = x.carriles.find((y) => y.cargo_id === cargo.id && y.clave !== clave)
  if (otro) {
    // Ya hay un carril de ese cargo: se juntan.
    for (const n of x.nodos) if (n.carril === clave) n.carril = otro.clave
    x.carriles = x.carriles.filter((y) => y.clave !== clave)
    return x
  }
  const k = x.carriles.find((y) => y.clave === clave)
  if (!k) return c
  Object.assign(k, { cargo_id: cargo.id, nombre: cargo.nombre, enlace: 'catalogo' as const, rol_generico: null, externo: null, nota: k.escrito && k.escrito !== cargo.nombre ? `En el original: «${k.escrito}».` : null })
  return x
}

/** Sube o baja una actividad: cambia de lugar con la vecina de la lista (mismo tipo), sin tocar las flechas. */
export function moverNodo(c: ContenidoFlujo, id: string, dir: -1 | 1): ContenidoFlujo {
  const m = maquetar(c)
  const i = m.orden.findIndex((n) => n.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= m.orden.length) return c
  const a = m.orden[i]
  const b = m.orden[j]
  if (!esPaso(a) || !esPaso(b)) return c
  const x = copia(c)
  const na = x.nodos.find((n) => n.id === a.id)!
  const nb = x.nodos.find((n) => n.id === b.id)!
  const CAMPOS = ['tipo', 'texto', 'carril', 'apoyan', 'simbolo', 'paralelo', 'documentos', 'sistemas', 'otro_proceso', 'fuente', 'confianza', 'por_confirmar', 'nota'] as const
  for (const k of CAMPOS) {
    const t = (na as Record<string, unknown>)[k]
    ;(na as Record<string, unknown>)[k] = (nb as Record<string, unknown>)[k]
    ;(nb as Record<string, unknown>)[k] = t
  }
  return x
}

/** Agrega una actividad después de `id`: lo que salía de `id` sale ahora de la nueva. Devuelve el contenido y el id nuevo. */
export function agregarDespues(c: ContenidoFlujo, id: string, texto = 'Actividad nueva'): { contenido: ContenidoFlujo; id: string } {
  const x = copia(c)
  const n = x.nodos.find((y) => y.id === id)
  if (!n || n.tipo === 'fin' || n.tipo === 'decision') return { contenido: c, id: '' }
  const nid = nuevoId(x)
  const carril = n.carril ?? x.nodos.find((y) => x.aristas.some((a) => a.de === id && a.a === y.id))?.carril ?? x.carriles[0]?.clave ?? null
  x.nodos.push({ id: nid, tipo: 'actividad', texto, carril, documentos: [], confianza: 'alta', fuente: { donde: 'Agregada en la plataforma' } })
  for (const a of x.aristas) if (a.de === id) a.de = nid
  x.aristas.push({ de: id, a: nid })
  return { contenido: renumerar(x), id: nid }
}

/** Quita una actividad: lo que entraba a ella pasa a lo que salía de ella. */
export function quitarNodo(c: ContenidoFlujo, id: string): ContenidoFlujo {
  const x = copia(c)
  const n = x.nodos.find((y) => y.id === id)
  if (!n || !esPaso(n)) return c
  const entran = x.aristas.filter((a) => a.a === id && a.de !== id)
  const salen = x.aristas.filter((a) => a.de === id && a.a !== id)
  x.aristas = x.aristas.filter((a) => a.a !== id && a.de !== id)
  for (const e of entran) for (const s of salen) {
    if (!x.aristas.some((a) => a.de === e.de && a.a === s.a)) x.aristas.push({ de: e.de, a: s.a, etiqueta: e.etiqueta ?? s.etiqueta ?? null })
  }
  x.nodos = x.nodos.filter((y) => y.id !== id)
  const usados = new Set(x.nodos.map((y) => y.carril).filter(Boolean))
  x.carriles = x.carriles.filter((y) => usados.has(y.clave))
  return renumerar(x)
}

/** Cambia el texto de las salidas de una decisión, por destino (`a` = el id del paso al que va la flecha). */
export function etiquetarSalidas(c: ContenidoFlujo, id: string, salidas: { a: string; etiqueta: string }[]): ContenidoFlujo {
  const n = c.nodos.find((y) => y.id === id)
  if (!n || n.tipo !== 'decision') return c
  const x = copia(c)
  let tocadas = 0
  for (const s of salidas) {
    const a = x.aristas.find((y) => y.de === id && y.a === s.a)
    if (a && s.etiqueta.trim()) { a.etiqueta = s.etiqueta.trim(); tocadas++ }
  }
  return tocadas ? x : c
}

/**
 * Agrega una decisión justo después de `id`: lo que salía de `id` deja de salir, y la decisión sale hacia los destinos
 * dados, cada uno con su etiqueta (los destinos tienen que existir; hacen falta dos). Devuelve el contenido y el id nuevo.
 */
export function agregarDecisionDespues(c: ContenidoFlujo, id: string, pregunta: string, salidas: { a: string; etiqueta: string }[]): { contenido: ContenidoFlujo; id: string } {
  const n = c.nodos.find((y) => y.id === id)
  const ids = new Set(c.nodos.map((y) => y.id))
  const validas = salidas.filter((s) => ids.has(s.a) && s.a !== id && s.etiqueta.trim())
  if (!n || n.tipo === 'fin' || n.tipo === 'decision' || validas.length < 2) return { contenido: c, id: '' }
  const x = copia(c)
  const nid = nuevoId(x, 'd')
  x.nodos.push({ id: nid, tipo: 'decision', texto: pregunta, carril: n.carril ?? null, confianza: 'alta', fuente: { donde: 'Agregada en la plataforma' } })
  x.aristas = x.aristas.filter((a) => a.de !== id)
  x.aristas.push({ de: id, a: nid })
  for (const s of validas) x.aristas.push({ de: nid, a: s.a, etiqueta: s.etiqueta.trim() })
  return { contenido: renumerar(x), id: nid }
}

/** Un flujo nuevo, vacío: inicio → una actividad → fin. */
export function flujoVacio(): ContenidoFlujo {
  return {
    carriles: [{ clave: 'k1', escrito: 'Por definir', nombre: 'Por definir', enlace: 'sin_cargo', nota: 'Elige el cargo del catálogo que la ejecuta.' }],
    nodos: [
      { id: 'i', tipo: 'inicio', texto: 'Inicio', carril: null, orden: 1 },
      { id: 'e1', tipo: 'actividad', texto: 'Primera actividad', carril: 'k1', documentos: [], orden: 2 },
      { id: 'f', tipo: 'fin', texto: 'Fin', carril: null, orden: 3 },
    ],
    aristas: [{ de: 'i', a: 'e1' }, { de: 'e1', a: 'f' }],
  }
}

/** Cifras de una versión: actividades, decisiones, carriles, con documento, por confirmar. */
export function cifras(c: ContenidoFlujo) {
  return {
    actividades: c.nodos.filter(esPaso).length,
    decisiones: c.nodos.filter((n) => n.tipo === 'decision').length,
    carriles: c.carriles.length,
    conDocumento: c.nodos.filter((n) => (n.documentos ?? []).length).length,
    porConfirmar: c.carriles.filter(porConfirmar).length,
  }
}
