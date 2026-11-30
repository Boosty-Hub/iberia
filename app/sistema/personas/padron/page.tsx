import { redirect } from 'next/navigation'
import { rutaNueva } from '@/lib/plataforma/redireccion'

/**
 * «Padrón y accesos» desapareció como pantalla el 29-nov-2026 (Organización y personas, fase 2): la lista única de
 * personas está en Organización y personas › Personas, con las mismas columnas, filtros y acciones en lote, y lo de
 * cada quien (cuenta, Portal planta, enlace, datos de Capital Humano 🔒) en su ficha. La dirección vieja —los enlaces
 * guardados, `?ficha=persona:…`, `?q=…`, `?f.enlace=…`— redirige con sus parámetros.
 */
export default async function PadronViejo({ searchParams }: PageProps<'/sistema/personas/padron'>) {
  redirect(rutaNueva('/sistema/nucleo/organizacion/personas', await searchParams))
}
