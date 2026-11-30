import { notFound, redirect } from 'next/navigation'
import { requerirPermiso } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

/** El enlace de una solicitud de aprobación de un flujo (Bandeja): lleva a la pestaña Flujo de su proceso, en esa versión. */
export default async function VersionFlujoPage({ params }: PageProps<'/sistema/nucleo/procesos/flujo/[version]'>) {
  const [, { version }] = await Promise.all([requerirPermiso('sistema:procesos'), params])
  if (!/^[0-9a-f-]{36}$/i.test(version)) notFound()
  const supabase = await createClient()
  const { data } = await supabase.schema('sgc').from('flujo_version').select('id, flujo(proceso_ref, clave)').eq('id', version).maybeSingle()
  const f = data?.flujo as { proceso_ref: string; clave: string } | null | undefined
  if (!f) notFound()
  redirect(`/sistema/nucleo/procesos/${f.proceso_ref}?p=flujo&r=${encodeURIComponent(f.clave)}&fv=${version}`)
}
