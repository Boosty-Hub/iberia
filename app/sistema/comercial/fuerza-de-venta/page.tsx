import type { Metadata } from 'next'
import { requerirPermiso } from '@/lib/auth'
import { leerContexto } from '@/lib/plataforma/servidor'
import { TABLA_COM_VISITAS } from '@/lib/plataforma/tablas-comercial'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'

export const metadata: Metadata = { title: 'Visitas · Fuerza de venta' }

/**
 * COM-VEN · Visitas (F0: el modelo; la app del asesor llega en F1 y el anaquel en F3). Cada visita con hora y lugar,
 * su resultado o el motivo de no visita (K-23) y, si se midió el anaquel, sus índices.
 */
export default async function VisitasPage({ searchParams }: PageProps<'/sistema/comercial/fuerza-de-venta'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:comercial'), searchParams])
  const ctx = await leerContexto(sp)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="COM-VEN"
        migas={[{ etiqueta: 'Visitas' }]}
        descripcion="Las visitas de la fuerza de venta con hora y lugar (sin rastreo continuo), su resultado y el anaquel cuando se midió. Las registra la app del asesor."
      />
      <TablaServidor
        fuente={TABLA_COM_VISITAS}
        sp={sp}
        sesion={sesion}
        ctx={ctx}
        vacio="Todavía no hay visitas: las registra la app del asesor (F1), y el anaquel se mide desde F3."
      />
    </>
  )
}
