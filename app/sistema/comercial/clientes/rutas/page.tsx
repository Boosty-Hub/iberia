import type { Metadata } from 'next'
import { requerirAlguno } from '@/lib/auth'
import { leerContexto } from '@/lib/plataforma/servidor'
import { KpiMetrica } from '@/lib/plataforma/metricas'
import { TABLA_COM_RUTAS } from '@/lib/plataforma/tablas-comercial'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { AvisoDatosComerciales } from '@/components/sistema/comercial/aviso-datos'

export const metadata: Metadata = { title: 'Rutas · Comercial' }

/**
 * COM-CLI · Rutas (F0): qué punto de venta se visita, en qué zona, qué día y cada cuánto. Es lo que el asesor verá como
 * «Lista de clientes por día» y lo que permite el «Cambio de día» de XSale.
 */
export default async function RutasPage({ searchParams }: PageProps<'/sistema/comercial/clientes/rutas'>) {
  const [sesion, sp] = await Promise.all([requerirAlguno(['sistema:comercial', 'sistema:comercial-config']), searchParams])
  const ctx = await leerContexto(sp)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="COM-CLI"
        migas={[{ etiqueta: 'Rutas' }]}
        descripcion="La ruta de cada zona por día de la semana, con la frecuencia de cada punto de venta (semanal, quincenal o mensual) según su clase. Agrupa por zona y día para ver la carga de cada asesor."
      />
      <AvisoDatosComerciales />
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiMetrica clave="com_puntos_en_ruta" ctx={ctx} sesion={sesion} />
      </div>
      <TablaServidor fuente={TABLA_COM_RUTAS} sp={sp} sesion={sesion} ctx={ctx} vacio="Todavía no hay rutas cargadas." />
    </>
  )
}
