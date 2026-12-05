import { redirect } from 'next/navigation'

/**
 * Hasta el 4-dic-2026 la validación grabada tenía su propia página (recorrido por las 16 secciones). Ahora vive en la
 * pestaña Flujo del proceso: se valida mirando el flujo. Esta ruta queda para los enlaces viejos.
 */
export default async function ValidarPage({ params }: PageProps<'/sistema/nucleo/procesos/[ref]/validar'>) {
  const { ref } = await params
  redirect(`/sistema/nucleo/procesos/${ref}?p=flujo`)
}
