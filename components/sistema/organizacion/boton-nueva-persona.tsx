import 'server-only'
import { puede, type Sesion } from '@/lib/auth'
import { FAMILIAS_OFICIO } from '@/lib/adiestramiento'
import { NIVELES_EMPLEADO } from '@/lib/canal'
import { plazasParaAsignar } from '@/lib/plataforma/cambios'
import { createClient } from '@/lib/supabase/server'
import { NuevaPersona } from './nueva-persona'

/** «+ Nueva persona» con sus opciones (áreas, plazas con vacante y las nuevas del borrador). Solo con `modulo:empleados` · editar. */
export async function BotonNuevaPersona({ sesion }: { sesion: Sesion }) {
  if (!puede(sesion, 'modulo:empleados', 'editar')) return null
  const supabase = await createClient()
  const asigna = puede(sesion, 'sistema:estructura', 'crear') || puede(sesion, 'sistema:estructura', 'editar')
  const [{ data: areas }, plazas] = await Promise.all([
    supabase.from('areas').select('id, nombre').order('nombre').range(0, 299),
    asigna ? plazasParaAsignar(supabase, sesion.userId) : Promise.resolve([]),
  ])
  return (
    <NuevaPersona
      areas={(areas ?? []).map((a) => ({ valor: a.id, etiqueta: a.nombre }))}
      plazas={plazas}
      niveles={Object.entries(NIVELES_EMPLEADO).map(([valor, etiqueta]) => ({ valor, etiqueta }))}
      oficios={Object.entries(FAMILIAS_OFICIO).map(([valor, etiqueta]) => ({ valor, etiqueta }))}
    />
  )
}
