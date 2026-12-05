import type { Metadata } from 'next'
import { requerirAlguno } from '@/lib/auth'
import { leerContexto } from '@/lib/plataforma/servidor'
import { KpiMetrica } from '@/lib/plataforma/metricas'
import { TABLA_COM_PUNTOS } from '@/lib/plataforma/tablas-comercial'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { AvisoDatosComerciales } from '@/components/sistema/comercial/aviso-datos'

export const metadata: Metadata = { title: 'Ubicación · Comercial' }

/**
 * COM-CLI · Ubicación de los puntos de venta (F0). La meta es 95 % verificada: la dirección de JD se normaliza, el
 * geocodificador o la IA proponen la coordenada y una persona (o el GPS de la primera visita) la verifica.
 */
export default async function UbicacionPage({ searchParams }: PageProps<'/sistema/comercial/clientes/ubicacion'>) {
  const [sesion, sp] = await Promise.all([requerirAlguno(['sistema:comercial', 'sistema:comercial-config']), searchParams])
  const ctx = await leerContexto(sp)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="COM-CLI"
        migas={[{ etiqueta: 'Ubicación' }]}
        descripcion="Dónde está cada punto de venta. Lo propuesto por el geocodificador o la IA no cuenta hasta que una persona o el GPS de una visita lo verifica."
      />
      <AvisoDatosComerciales />
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiMetrica clave="com_puntos_ubicados" ctx={ctx} sesion={sesion} />
        <KpiMetrica clave="com_puntos_ubicados" ctx={ctx} sesion={sesion} parte={{ detalle: 'propuesta', titulo: 'Propuestas por verificar', texto: 'Coordenadas del geocodificador o de la IA que nadie ha confirmado' }} />
        <KpiMetrica clave="com_puntos_ubicados" ctx={ctx} sesion={sesion} parte={{ detalle: 'sin_ubicar', titulo: 'Sin ubicar', texto: 'Puntos de venta activos sin coordenadas' }} />
      </div>
      <TablaServidor fuente={TABLA_COM_PUNTOS} sp={sp} sesion={sesion} ctx={ctx} vacio="Todavía no hay puntos de venta." />
    </>
  )
}
