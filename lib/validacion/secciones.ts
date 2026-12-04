/** Lo de la validación grabada que también usa el navegador (sin nada de servidor). */

export type EstadoMarca = 'confirma' | 'cambia' | 'no_aplica' | 'pendiente'
export const ESTADO_MARCA: Record<EstadoMarca, string> = { confirma: 'Se confirma', cambia: 'Cambia', no_aplica: 'No aplica', pendiente: 'Queda pendiente' }

/** Texto de consentimiento que se lee antes de grabar (queda guardado con la sesión). */
export const CONSENTIMIENTO =
  'Esta sesión se graba en audio para usar la conversación como insumo del rediseño del proceso. La grabación queda guardada en la plataforma de Iberia y solo la consulta quien administra los procesos. ¿Están de acuerdo en que se grabe?'

/** Formato h:mm:ss. */
export function reloj(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`
}
