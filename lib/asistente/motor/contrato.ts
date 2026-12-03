import type { Bloque, ClaseArtefacto, Esfuerzo, EventoTurno } from '../tipos'
import type { Datos } from './datos'
import type { ApiMemoria } from './memoria'

export type ArtefactoTurno = { grupo: string; titulo: string; clase: ClaseArtefacto; version: number }

/** Un archivo tal como lo necesita un motor. */
export type ArchivoTurno = {
  id: string
  nombre: string
  mime: string
  bytes: number
  ruta: string
  /** El bucket donde vive (un adjunto de Mis archivos puede venir de otro: documentos, expediente…). */
  bucket: string
  origen: 'subido' | 'generado' | 'microsoft' | 'referencia' | 'biblioteca'
  anthropic_file_id: string | null
}

export type TurnoHistorial = { rol: 'usuario' | 'asistente'; texto: string; adjuntos: string[]; generados: string[] }

/**
 * El contrato de un motor: la pantalla, la base y las herramientas no saben
 * cuál está detrás (plan, «Los adaptadores de motor»).
 */
export type ContextoMotor = {
  turno: string
  modelo: string
  esfuerzo: Esfuerzo
  sistema: string
  historial: TurnoHistorial[]
  texto: string
  /** Los adjuntos de este mensaje. */
  adjuntos: ArchivoTurno[]
  /** Todos los archivos del chat (para volver a montarlos si el contenedor es nuevo). */
  archivosDelChat: ArchivoTurno[]
  /** Los archivos del proyecto del chat: se montan en cada turno (pueden haberse sumado después). */
  archivosFijos: ArchivoTurno[]
  contenedorId: string | null
  /** ¿El contenedor sigue vivo? (vive 30 días desde su último uso; se renueva a los 25). */
  contenedorVigente: boolean
  /** Las habilidades propias de Iberia (custom skills) que se montan además de xlsx, docx, pptx y pdf. */
  habilidades: string[]
  /** Las fuentes de datos de la plataforma que esta persona puede consultar (fase 2), o null. */
  datos: Datos | null
  /** La memoria de quien pregunta (fase 3), o null si la apagó o el chat es compartido. */
  memoria: ApiMemoria | null
  /** El resumen vivo del chat y lo resuelto en otros chats del proyecto (26-nov-2026), para el mensaje del turno. */
  recuerdo?: string
  senal: AbortSignal
  emitir: (e: EventoTurno) => void
  /** Sube (una vez) un archivo de Storage a la Files API de Anthropic y devuelve su `file_id`. */
  asegurarEnAnthropic: (a: ArchivoTurno) => Promise<string>
  /** Baja un archivo generado por la ejecución de código y lo guarda en Storage. */
  guardarGenerado: (fileId: string) => Promise<Extract<Bloque, { tipo: 'archivo' }> | null>
  /** Los artefactos del chat (la última versión de cada uno), para que el modelo los actualice. */
  artefactos: ArtefactoTurno[]
  /** Crea un artefacto o le agrega una versión (si `grupo` es de este chat). */
  publicarArtefacto: (a: { grupo: string | null; titulo: string; clase: ClaseArtefacto; contenido: string }) => Promise<Extract<Bloque, { tipo: 'artefacto' }>>
  /** El contenido de la última versión de un artefacto del chat. */
  leerArtefacto: (grupo: string) => Promise<string | null>
  /** Fase 5: el modo del turno. La investigación profunda tiene más vueltas, más búsquedas y su propio tope. */
  modo: 'normal' | 'investigacion'
  /** ¿Puede proponer tareas programadas? (política, y nunca dentro de una corrida programada). */
  puedeProgramar: boolean
  /** El tope en USD de este turno (investigación profunda), o null. */
  topeUsd: number | null
  /** Pasado este tiempo, el motor guarda su estado y pide otro tramo (función de fondo de 15 min). Null = sin límite. */
  limiteMs: number | null
  /**
   * Pasado este tiempo desde que arrancó el tramo, la vuelta en curso se corta aunque esté a mitad y el turno
   * sigue en otro tramo (repite esa vuelta). `limiteMs` solo se revisa entre vueltas, y una vuelta larga
   * llegaba viva a los 15 min de Netlify. Null = sin corte.
   */
  corteDuroMs: number | null
  /** Un archivo del chat por su id (el que trajo una herramienta a mitad del turno, para montarlo). */
  archivoPorId: (id: string) => Promise<ArchivoTurno | null>
  /** El estado que dejó el tramo anterior, para reanudar. */
  reanudar: unknown | null
  /**
   * El gasto acumulado del turno, después de cada vuelta (el motor lo llama con el total, no con la vuelta).
   * Lo anota el ejecutor en el turno en el acto: si la función muere a mitad (el límite de 15 min de Netlify),
   * lo que Anthropic ya cobró queda registrado y cuenta contra los topes (1-dic-2026).
   */
  anotarUso?: (uso: Uso) => void
  /**
   * Lo de UNA vuelta (una llamada al proveedor), para el registro por vuelta (PEN-15515, Fase 2 · Etapa 0): sin
   * contenido, solo cifras. El ejecutor lo guarda en `asistente.turno_vuelta`; si falla, el turno sigue igual.
   */
  anotarVuelta?: (v: Vuelta) => void
}

/** Las cifras de una vuelta (una llamada a la API). `iteraciones` es el desglose crudo de `usage.iterations`. */
export type Vuelta = {
  n: number
  modelo: string
  parada: string | null
  entrada: number
  cacheLee: number
  cacheEscribe5m: number
  cacheEscribe1h: number
  salida: number
  razonamiento: number | null
  codigo: number
  busquedas: number
  pasos: number
  compactaciones: number
  iteraciones: unknown[] | null
  ms: number
  costoUsd: number
  /** Cortada por tiempo a mitad (la salida es estimada y la vuelta se repite en el tramo siguiente). */
  cortada: boolean
}

export type Uso ={ entrada: number; salida: number; cacheLee: number; cacheEscribe: number; busquedas: number; costoUsd: number }

export type ResultadoMotor = {
  texto: string
  bloques: Bloque[]
  uso: Uso
  contenedorId: string | null
  modeloServido: string
  primerTokenMs: number | null
  estado: 'listo' | 'detenido' | 'fallido' | 'continuar'
  error?: string
  /** Con estado «continuar»: lo que hace falta para seguir en otro tramo. */
  continuacion?: unknown
}

export function usoVacio(): Uso {
  return { entrada: 0, salida: 0, cacheLee: 0, cacheEscribe: 0, busquedas: 0, costoUsd: 0 }
}

export function sumarUso(a: Uso, b: Partial<Uso>): Uso {
  return {
    entrada: a.entrada + (b.entrada ?? 0),
    salida: a.salida + (b.salida ?? 0),
    cacheLee: a.cacheLee + (b.cacheLee ?? 0),
    cacheEscribe: a.cacheEscribe + (b.cacheEscribe ?? 0),
    busquedas: a.busquedas + (b.busquedas ?? 0),
    costoUsd: a.costoUsd + (b.costoUsd ?? 0),
  }
}

export type Precio = { entrada: number; salida: number; cacheLee: number; cacheEscribe: number }

/**
 * USD de una llamada: tokens por el precio de lista + búsquedas a US$ 10 por 1.000. `cacheEscribe1h` es la parte de
 * `cacheEscribe` que se escribió con la caché de 1 hora (PEN-15515): esa cuesta 2× la entrada, no el precio de 5 minutos.
 */
export function costoDe(p: Precio, u: Pick<Uso, 'entrada' | 'salida' | 'cacheLee' | 'cacheEscribe' | 'busquedas'> & { cacheEscribe1h?: number }): number {
  const unaHora = Math.min(u.cacheEscribe1h ?? 0, u.cacheEscribe)
  const escribe = (u.cacheEscribe - unaHora) * p.cacheEscribe + unaHora * p.entrada * 2
  return (u.entrada * p.entrada + u.salida * p.salida + u.cacheLee * p.cacheLee + escribe) / 1_000_000 + u.busquedas * 0.01
}
