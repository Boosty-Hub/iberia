import { redirect } from 'next/navigation'
import { rutaNueva } from '@/lib/plataforma/redireccion'

/**
 * «Avance por persona» desapareció el 29-nov-2026 (Organización y personas, fase 2): el avance de cada quien es una
 * columna y un filtro de Personas, y la pestaña Formación de su ficha. La dirección vieja redirige con sus parámetros;
 * el estado del curso (`f.estado`) pasa a `f.curso`, y sin él, a las matriculadas.
 */
export default async function AvancePorPersonaViejo({ searchParams }: PageProps<'/sistema/nucleo/formacion/avance/personas'>) {
  const sp = { ...(await searchParams) }
  if (sp['f.estado'] === undefined) sp['f.estado'] = ['pendiente', 'en_curso', 'completado']
  redirect(rutaNueva('/sistema/nucleo/organizacion/personas', sp, { 'f.estado': 'f.curso' }))
}
