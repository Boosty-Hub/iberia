/**
 * De qué clave de Anthropic sale la IA de la plataforma (Ajito, el asistente, los dibujos).
 *
 * Hay **dos**, cada una en una organización distinta de Anthropic, y el nombre de la variable
 * dice de quién es (decisión de Gabriel, 2-dic-2026):
 *
 * - `ANTHROPIC_API_KEY_IBERIA` — la de la organización de Iberia (`6695249d-…`). **Es la que
 *   se usa.** El consumo queda en la cuenta del cliente.
 * - `ANTHROPIC_API_KEY_BOOSTY` — «Boosty API», de la organización de Boosty (`e87efea8-…`). Es
 *   el **respaldo**: solo entra si la de Iberia no está configurada. Hasta el 2-dic se llamaba
 *   `ANTHROPIC_API_KEY_SALDO` y era la que se usaba, porque la de Iberia se quedó sin crédito
 *   en agosto.
 *
 * No se lee la `ANTHROPIC_API_KEY` a secas: en Netlify esa variable la puede poner la pasarela
 * de IA de Netlify, con una clave que no sirve contra api.anthropic.com.
 *
 * El respaldo NO entra solo cuando la de Iberia falla (sin crédito, revocada): eso daría
 * consumo en la cuenta de Boosty sin que nadie se entere. Para usarlo hay que quitar
 * `ANTHROPIC_API_KEY_IBERIA` del entorno a propósito. **La función dice cuál eligió**, y
 * Administración › Asistente › Motor lo muestra.
 */

/** Por orden de preferencia. La primera con valor gana. */
const NOMBRES = ['ANTHROPIC_API_KEY_IBERIA', 'ANTHROPIC_API_KEY_BOOSTY'] as const

type NombreClave = (typeof NOMBRES)[number]

/** Cómo se llama cada clave para una persona. */
export const CUENTA_CLAVE: Record<NombreClave, string> = {
  ANTHROPIC_API_KEY_IBERIA: 'Cuenta de Iberia',
  ANTHROPIC_API_KEY_BOOSTY: 'Boosty API (respaldo)',
}

export type ClaveAnthropic = {
  /** La clave, o `null` si no hay ninguna configurada. */
  clave: string | null
  /** El nombre de la variable de la que salió, para poder decirlo en un error. */
  nombre: NombreClave | null
  /** De qué cuenta es, en palabras («Cuenta de Iberia», «Boosty API (respaldo)»). */
  cuenta: string | null
}

export function claveAnthropic(): ClaveAnthropic {
  for (const nombre of NOMBRES) {
    const clave = process.env[nombre]?.trim()
    if (clave) return { clave, nombre, cuenta: CUENTA_CLAVE[nombre] }
  }
  return { clave: null, nombre: null, cuenta: null }
}
