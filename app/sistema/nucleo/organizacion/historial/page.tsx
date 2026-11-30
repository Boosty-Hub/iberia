import type { Metadata } from 'next'
import { puede, requerirPermiso } from '@/lib/auth'
import { hoyCaracas } from '@/lib/plataforma/formato'
import { leerContexto } from '@/lib/plataforma/servidor'
import { TABLA_HISTORIAL_ORG } from '@/lib/plataforma/tablas-organizacion'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { CompararFechas } from '@/components/sistema/organizacion/comparar-fechas'

export const metadata: Metadata = { title: 'Historial · Organización y personas' }

/**
 * Historial de la estructura. Arriba, «Comparar fechas» (la estructura de una fecha contra la de otra) y la dotación mes
 * a mes, con `sistema:estructura`. Abajo, la auditoría de `org.*` (y de los parámetros y la conciliación), de solo
 * inserción y encadenada, con el objeto por su nombre y el cambio escrito para leerse («Dotación: 2 → 3 · Vigencia:
 * desde …»). Lo que es perímetro de nómina sale solo con `sistema:costos`: la base lo filtra.
 */
export default async function HistorialPage({ searchParams }: PageProps<'/sistema/nucleo/organizacion/historial'>) {
  const [sesion, sp] = await Promise.all([requerirPermiso('sistema:auditoria'), searchParams])
  const ctx = await leerContexto(sp)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        titulo="Organización y personas"
        migas={[{ etiqueta: 'Historial' }]}
        descripcion={`Cómo se ha movido la estructura y quién cambió qué y cuándo: unidades, plazas, cargos, personas, el plan, las requisiciones y los escenarios. Nada se borra: un cambio cierra la versión anterior y abre otra.${puede(sesion, 'sistema:costos') ? ' Incluye lo del perímetro de nómina (🔒).' : ''}`}
      />
      {puede(sesion, 'sistema:estructura') && <CompararFechas sesion={sesion} sp={sp} hoy={hoyCaracas()} />}
      <h2 className="mb-2 text-sm font-semibold text-marca-800">Quién cambió qué</h2>
      <TablaServidor fuente={TABLA_HISTORIAL_ORG} sp={sp} sesion={sesion} ctx={ctx} vacio="Sin cambios con estos filtros." />
    </>
  )
}
