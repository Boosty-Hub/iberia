import { NextResponse, type NextRequest } from 'next/server'
import { obtenerSesion, puede } from '@/lib/auth'
import { CLASES, buscarTablas, filas, leerMapa } from '@/lib/jde-mapa'

/** Las sugerencias del buscador de tablas (Mapa de JD Edwards): las 12 más relevantes. Solo lee el mapa local. */
export async function GET(req: NextRequest) {
  const sesion = await obtenerSesion()
  if (!sesion) return NextResponse.json({ error: 'Sesión requerida' }, { status: 401 })
  if (!puede(sesion, 'sistema:jde-mapa')) return NextResponse.json({ error: 'Sin acceso al mapa de JD Edwards' }, { status: 403 })
  const cargado = await leerMapa()
  if (!cargado) return NextResponse.json({ total: 0, tablas: [] })
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 80)
  const hallados = buscarTablas(cargado.mapa, q)
  return NextResponse.json({
    total: hallados.length,
    tablas: hallados.slice(0, 12).map(({ t, donde }) => ({
      id: t.id,
      nombre: t.nombre,
      descripcion: t.descripcion ?? t.pista?.slice(0, 3).join(' · ') ?? null,
      clase: CLASES[t.clase].etiqueta,
      sistema: t.sistema,
      filas: t.tipo === 'V' ? 'vista' : filas(t.filas),
      xsale: t.xsale,
      donde,
    })),
  })
}
