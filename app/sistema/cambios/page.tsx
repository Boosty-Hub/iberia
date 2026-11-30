import { redirect } from 'next/navigation'

/**
 * «Mis cambios» se mudó a Organización y personas › Escenarios y cambios (30-nov-2026, fase 5). Lo redirige `proxy.ts`
 * con sus parámetros (`lib/plataforma/rutas-movidas.ts`); esta página lo hace igual, por si acaso.
 */
export default async function CambiosViejaPage({ searchParams }: PageProps<'/sistema/cambios'>) {
  const sp = await searchParams
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) for (const x of [v].flat()) if (x) q.append(k, String(x))
  redirect(`/sistema/nucleo/escenarios/mis-cambios${q.size ? `?${q}` : ''}`)
}
