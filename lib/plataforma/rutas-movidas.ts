import { FUNDIDOS, PLANIFICADAS_ORG } from '@/lib/plataforma/dominios'

/**
 * Las rutas de la plataforma que se mudaron (29-nov-2026, Organización y personas): las redirige `proxy.ts` **antes**
 * de pintar nada, con sus parámetros (un `redirect()` dentro de una página de `/sistema` llega con la página en
 * streaming —hay `loading.tsx`— y el navegador recibe un 200 en vez de un 307). Las páginas viejas redirigen igual, por
 * si acaso. Sin `'use client'` ni `'use server'`: lo usa el proxy.
 *
 * - `/sistema/personas/padron` («Padrón y accesos») → Organización y personas › Personas.
 * - `/sistema/nucleo/formacion/avance/personas` (Avance por persona) → Personas, con `f.estado` como `f.curso` (sin
 *   filtro, las matriculadas).
 * - `/sistema/modulo/PER-TAL` y `PER-ADM` (fundidos en Organización y personas) → su primera pestaña «Planificado».
 * - `/sistema/cambios` («Mis cambios») y `/sistema/cambios/<lote>` → Escenarios y cambios (30-nov-2026).
 */
export function rutaMovida(pathname: string, sp: URLSearchParams): string | null {
  const ruta = pathname.replace(/\/+$/, '')
  if (ruta === '/sistema/personas/padron') return conParametros('/sistema/nucleo/organizacion/personas', sp)
  if (ruta === '/sistema/nucleo/formacion/avance/personas') {
    const q = new URLSearchParams()
    for (const [k, v] of sp) q.append(k === 'f.estado' ? 'f.curso' : k, v)
    if (!q.has('f.curso')) for (const v of ['pendiente', 'en_curso', 'completado']) q.append('f.curso', v)
    return conParametros('/sistema/nucleo/organizacion/personas', q)
  }
  // «Mis cambios» vive en Organización y personas › Escenarios y cambios (30-nov-2026, fase 5), y el lote con él.
  if (ruta === '/sistema/cambios') return conParametros('/sistema/nucleo/escenarios/mis-cambios', sp)
  const lote = ruta.match(/^\/sistema\/cambios\/([0-9a-f-]{36})$/i)
  if (lote) return conParametros(`/sistema/nucleo/escenarios/cambios/${lote[1]}`, sp)
  const m = ruta.match(/^\/sistema\/modulo\/([A-Z]{3}-[A-Z]{2,4})$/)
  if (m && FUNDIDOS[m[1]]) {
    const primera = PLANIFICADAS_ORG.find((p) => p.modulo === m[1])
    if (primera) return `/sistema/nucleo/organizacion/plan/${primera.clave}`
  }
  return null
}

function conParametros(destino: string, sp: URLSearchParams): string {
  const s = sp.toString()
  return s ? `${destino}?${s}` : destino
}
