import { createClient } from '@/lib/supabase/server'

/**
 * El aviso de qué datos se están viendo (F0): mientras el espejo de JD no llega, los maestros son de demostración (en
 * pruebas), los de la extracción de XSale (ambiente de pruebas de JD) o los que cargó la plataforma. Cuenta con la
 * sesión de quien mira.
 */
export async function AvisoDatosComerciales() {
  const supabase = await createClient()
  const cuenta = (origen: string) => supabase.schema('nucleo').from('cliente').select('id', { count: 'exact', head: true }).eq('origen', origen)
  const [{ count: demo }, { count: xsale }, { count: jde }] = await Promise.all([cuenta('demo'), cuenta('xsale'), cuenta('jde')])
  if (!demo && !xsale && jde) return null
  return (
    <p role="note" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
      {demo ? (
        <>
          <b className="font-semibold">Datos de demostración.</b> Los clientes, rutas y zonas marcados «(demo)» son ficticios. Los maestros reales
          entran con la extracción de XSale o con el espejo de JD Edwards, que se conecta al final.
        </>
      ) : xsale ? (
        <>
          <b className="font-semibold">Datos de la extracción de XSale.</b> Salieron del ambiente de pruebas de JD Edwards: sirven para construir,
          no para decidir. Los de producción llegan con el espejo de JD.
        </>
      ) : (
        <>
          <b className="font-semibold">Todavía sin maestros de JD.</b> Los clientes, puntos de venta y artículos llegan con la extracción de XSale o
          con el espejo de JD Edwards.
        </>
      )}
    </p>
  )
}
