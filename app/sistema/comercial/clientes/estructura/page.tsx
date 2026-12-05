import type { Metadata } from 'next'
import { requerirAlguno } from '@/lib/auth'
import { leerContexto } from '@/lib/plataforma/servidor'
import { KpiMetrica } from '@/lib/plataforma/metricas'
import { TABLA_COM_ESTRUCTURA } from '@/lib/plataforma/tablas-comercial'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { AvisoDatosComerciales } from '@/components/sistema/comercial/aviso-datos'

export const metadata: Metadata = { title: 'Estructura de venta · Comercial' }

/**
 * COM-CLI · Estructura de venta (K-02, F0): región → distrito → zona, con la modalidad de cada zona y quién la atiende
 * hoy. Define el alcance por territorio de la fuerza de venta, por eso su edición es sensible.
 */
export default async function EstructuraPage({ searchParams }: PageProps<'/sistema/comercial/clientes/estructura'>) {
  const [sesion, sp] = await Promise.all([requerirAlguno(['sistema:comercial', 'sistema:comercial-config']), searchParams])
  const ctx = await leerContexto(sp)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="COM-CLI"
        migas={[{ etiqueta: 'Estructura de venta' }]}
        descripcion="Regiones, distritos y zonas vigentes (K-02), con la modalidad de cada zona —maletín, distribuidores o entrega directa— y quién la atiende hoy. De aquí sale lo que cada asesor puede ver."
      />
      <AvisoDatosComerciales />
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiMetrica clave="com_zonas_con_asesor" ctx={ctx} sesion={sesion} />
      </div>
      <TablaServidor fuente={TABLA_COM_ESTRUCTURA} sp={sp} sesion={sesion} ctx={ctx} vacio="La estructura de venta todavía no está cargada." />
    </>
  )
}
