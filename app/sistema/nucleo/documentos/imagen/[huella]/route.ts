import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { puede, requerirSesion } from '@/lib/auth'

/**
 * Una imagen de un documento, servida desde el mismo origen. La huella (SHA-256 del contenido) es su nombre: el
 * contenido no cambia, así que el navegador la guarda un día. La RLS de `sgc.documento_imagen` y la política del
 * bucket preguntan por el documento con la sesión de quien mira: lo que no puede ver, no se alcanza.
 */
export async function GET(_peticion: NextRequest, { params }: { params: Promise<{ huella: string }> }) {
  const { huella } = await params
  if (!/^[0-9a-f]{64}$/.test(huella)) return NextResponse.json({ error: 'Imagen no válida' }, { status: 400 })
  const sesion = await requerirSesion()
  if (!puede(sesion, 'sistema:documentos', 'ver')) return NextResponse.json({ error: 'Sin permiso' }, { status: 403 })

  const supabase = await createClient()
  const { data: fila } = await supabase.schema('sgc').from('documento_imagen').select('ruta, tipo_mime').eq('huella', huella).limit(1).maybeSingle()
  if (!fila) return NextResponse.json({ error: 'No se encontró la imagen' }, { status: 404 })

  const { data, error } = await supabase.storage.from('documentos-imagenes').download(fila.ruta)
  if (error || !data) return NextResponse.json({ error: 'No se pudo leer la imagen' }, { status: 500 })

  return new NextResponse(data, {
    headers: {
      'Content-Type': fila.tipo_mime,
      'Cache-Control': 'private, max-age=86400, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; sandbox",
    },
  })
}
