import type { ReactNode } from 'react'
import { createClient } from '@/lib/supabase/server'
import { leerPreguntas } from '@/lib/validacion/datos'
import { ValidacionEnFlujo, type SesionAbierta } from './validar-cliente'

/**
 * La validación con el dueño en la pestaña Flujo: lee las sesiones sin terminar de quien mira y las preguntas guía, y
 * envuelve el bloque del flujo con la grabación (validar-cliente.tsx). Solo para quien edita procesos.
 */
export async function ValidarEnFlujo({ refProceso, dueno, yo, children }: { refProceso: string; dueno: string | null; yo: string; children: ReactNode }) {
  const supabase = await createClient()
  const [preguntas, { data: abiertas }, { data: cap }] = await Promise.all([
    leerPreguntas(supabase, refProceso),
    supabase.schema('sgc').from('validacion_sesion')
      .select('id, iniciada_en, estado, participantes, validacion_parte!validacion_parte_sesion_id_fkey(count)')
      .eq('proceso_ref', refProceso).eq('creado_por', yo).in('estado', ['grabando', 'guardando']).order('iniciada_en', { ascending: false }),
    supabase.schema('ia').from('capacidad').select('nivel_actual, encendida').eq('codigo', 'NUC-PRO-IA-04').maybeSingle(),
  ])
  const iaDisponible = !!cap?.encendida && cap.nivel_actual !== 'N0'
  const iaMotivo = iaDisponible ? null : 'La IA que propone las preguntas (NUC-PRO-IA-04) todavía está apagada: se enciende desde Gobierno de la IA. Mientras tanto se usan las preguntas base y las que escribas a mano.'
  const lista: SesionAbierta[] = (abiertas ?? []).map((a) => ({
    id: a.id,
    iniciada_en: a.iniciada_en,
    iniciada_texto: new Date(a.iniciada_en).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Caracas' }),
    estado: a.estado,
    participantes: a.participantes as SesionAbierta['participantes'],
    partes: (a.validacion_parte as unknown as { count: number }[])?.[0]?.count ?? 0,
  }))
  return (
    <ValidacionEnFlujo refProceso={refProceso} dueno={dueno} preguntasIniciales={preguntas} abiertas={lista} iaDisponible={iaDisponible} iaMotivo={iaMotivo}>
      {children}
    </ValidacionEnFlujo>
  )
}
