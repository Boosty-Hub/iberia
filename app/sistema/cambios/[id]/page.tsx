import { redirect } from 'next/navigation'

/** El lote de cambios se mudó con «Mis cambios» (30-nov-2026); lo redirige `proxy.ts`, y esta página por si acaso. */
export default async function LoteViejoPage({ params }: PageProps<'/sistema/cambios/[id]'>) {
  const { id } = await params
  redirect(`/sistema/nucleo/escenarios/cambios/${encodeURIComponent(id)}`)
}
