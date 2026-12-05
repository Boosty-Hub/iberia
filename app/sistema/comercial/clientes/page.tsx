import type { Metadata } from 'next'
import { requerirAlguno } from '@/lib/auth'
import { leerContexto } from '@/lib/plataforma/servidor'
import { KpiMetrica, precargarMetricas } from '@/lib/plataforma/metricas'
import { TABLA_COM_CLIENTES } from '@/lib/plataforma/tablas-comercial'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { AvisoDatosComerciales } from '@/components/sistema/comercial/aviso-datos'

export const metadata: Metadata = { title: 'Clientes · Comercial' }

/**
 * COM-CLI · Clientes (F0). El maestro de clientes: lo de JD (número, nombre, RIF, condición de pago) y lo propio de
 * Comercial (canal K-01, clase K-24), con sus puntos de venta, su zona y sus contactos. La RLS decide qué ve cada quien.
 */
export default async function ClientesPage({ searchParams }: PageProps<'/sistema/comercial/clientes'>) {
  const [sesion, sp] = await Promise.all([requerirAlguno(['sistema:comercial', 'sistema:comercial-config']), searchParams])
  const ctx = await leerContexto(sp)
  await precargarMetricas(['com_clientes_activos', 'com_puntos_ubicados', 'com_puntos_en_ruta', 'com_zonas_con_asesor'], ctx)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="COM-CLI"
        migas={[{ etiqueta: 'Clientes' }]}
        descripcion="El maestro de clientes: lo que viene de JD Edwards y lo que decide Comercial (canal, clase, ubicación, contactos y ruta)."
      />
      <AvisoDatosComerciales />
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiMetrica clave="com_clientes_activos" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="com_puntos_ubicados" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="com_puntos_en_ruta" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="com_zonas_con_asesor" ctx={ctx} sesion={sesion} />
      </div>
      <TablaServidor fuente={TABLA_COM_CLIENTES} sp={sp} sesion={sesion} ctx={ctx} vacio="Todavía no hay clientes: llegan con la extracción de XSale o con el espejo de JD." />
    </>
  )
}
