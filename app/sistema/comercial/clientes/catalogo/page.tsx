import type { Metadata } from 'next'
import { requerirAlguno } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { leerContexto } from '@/lib/plataforma/servidor'
import { TABLA_COM_ARTICULOS } from '@/lib/plataforma/tablas-comercial'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { AvisoDatosComerciales } from '@/components/sistema/comercial/aviso-datos'

export const metadata: Metadata = { title: 'Catálogo · Comercial' }

const FAMILIA: Record<string, string> = {
  no_visita: 'No visita',
  no_venta: 'No venta',
  no_pago: 'No pago',
  no_inventario: 'No inventario',
  ausencia_anaquel: 'Falta en el anaquel',
}
const COMPONENTE: Record<string, string> = {
  disponibilidad: 'Disponibilidad de obligatorios',
  share: 'Share of shelf contra la meta',
  precio: 'Precio dentro de la banda',
  ubicacion: 'Nivel en el anaquel',
  material: 'Hablador y material POP',
  frescura: 'Vencimiento y estado',
}
const FRECUENCIA: Record<string, string> = { semanal: 'Semanal', quincenal: 'Quincenal', mensual: 'Mensual', televenta: 'Televenta' }

/**
 * COM-CLI · Catálogo (F0): marca → línea → SKU como se vende en la calle (caja de venta, docena de inventario) y los
 * catálogos de la ejecución en el punto de venta: K-21 portafolio y metas del anaquel, K-22 competencia, K-23 motivos
 * de visita y K-24 frecuencia por clase, con los pesos del índice de tienda perfecta.
 */
export default async function CatalogoPage({ searchParams }: PageProps<'/sistema/comercial/clientes/catalogo'>) {
  const [sesion, sp] = await Promise.all([requerirAlguno(['sistema:comercial', 'sistema:comercial-config']), searchParams])
  const ctx = await leerContexto(sp)
  const supabase = await createClient()
  const com = supabase.schema('comercial')
  const [{ data: motivos }, { data: frecuencias }, { data: pesos }, { count: portafolio }, { count: metas }, { count: competencia }] = await Promise.all([
    com.from('motivo').select('familia, etiqueta, orden').eq('activo', true).order('familia').order('orden'),
    com.from('frecuencia_clase').select('clase, canal, frecuencia, por_confirmar').order('clase'),
    com.from('peso_tienda_perfecta').select('componente, peso, por_confirmar').order('peso', { ascending: false }),
    com.from('portafolio').select('id', { count: 'exact', head: true }),
    com.from('meta_anaquel').select('id', { count: 'exact', head: true }),
    com.from('articulo_competencia').select('id', { count: 'exact', head: true }).eq('activo', true),
  ])
  const porFamilia = new Map<string, string[]>()
  for (const m of motivos ?? []) porFamilia.set(m.familia, [...(porFamilia.get(m.familia) ?? []), m.etiqueta])
  const sumaPesos = (pesos ?? []).reduce((s, p) => s + Number(p.peso), 0)

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="COM-CLI"
        migas={[{ etiqueta: 'Catálogo' }]}
        descripcion="Los productos por marca y línea, como se venden hoy, y los catálogos con los que se mide la ejecución en el punto de venta."
      />
      <AvisoDatosComerciales />
      <TablaServidor fuente={TABLA_COM_ARTICULOS} sp={sp} sesion={sesion} ctx={ctx} vacio="Todavía no hay artículos: llegan con el espejo de JD o la extracción de XSale." />

      <h2 className="mb-3 mt-8 text-base font-semibold text-marca-900">Ejecución en el punto de venta</h2>
      <div className="grid gap-3 lg:grid-cols-3">
        <section className="tarjeta p-5" aria-labelledby="k21">
          <h3 id="k21" className="text-sm font-semibold text-marca-900">K-21 · Picture of success</h3>
          <p className="mt-1 text-sm text-marca-600">SKU obligatorios por canal y clase, y meta de espacio por línea.</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <dt className="text-marca-600">Obligatorios cargados</dt>
            <dd className="text-right font-semibold tabular-nums text-marca-900">{portafolio ?? 0}</dd>
            <dt className="text-marca-600">Metas de anaquel</dt>
            <dd className="text-right font-semibold tabular-nums text-marca-900">{metas ?? 0}</dd>
            <dt className="text-marca-600">Artículos de la competencia (K-22)</dt>
            <dd className="text-right font-semibold tabular-nums text-marca-900">{competencia ?? 0}</dd>
          </dl>
          <p className="mt-3 text-xs text-marca-500">Los define Trade Marketing con el Gerente Nacional de Ventas.</p>
        </section>

        <section className="tarjeta p-5" aria-labelledby="pesos">
          <h3 id="pesos" className="text-sm font-semibold text-marca-900">Índice de tienda perfecta</h3>
          <p className="mt-1 text-sm text-marca-600">Pesos vigentes ({sumaPesos} de 100). Se calibran con 4 semanas del piloto.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {(pesos ?? []).map((p) => (
              <li key={p.componente} className="flex items-center justify-between gap-3">
                <span className="text-marca-700">{COMPONENTE[p.componente] ?? p.componente}</span>
                <span className="font-semibold tabular-nums text-marca-900">{Number(p.peso)}</span>
              </li>
            ))}
          </ul>
          {(pesos ?? []).some((p) => p.por_confirmar) && <p className="mt-3 text-xs text-amber-700">Propuesta por confirmar.</p>}
        </section>

        <section className="tarjeta p-5" aria-labelledby="k24">
          <h3 id="k24" className="text-sm font-semibold text-marca-900">K-24 · Frecuencia por clase</h3>
          <p className="mt-1 text-sm text-marca-600">Cada cuánto se visita un cliente según su clase.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {(frecuencias ?? []).map((f) => (
              <li key={`${f.clase}-${f.canal ?? ''}`} className="flex items-center justify-between gap-3">
                <span className="text-marca-700">
                  Clase {f.clase}
                  {f.canal ? ` · ${f.canal}` : ''}
                </span>
                <span className="font-semibold text-marca-900">{FRECUENCIA[f.frecuencia] ?? f.frecuencia}</span>
              </li>
            ))}
          </ul>
          {(frecuencias ?? []).some((f) => f.por_confirmar) && <p className="mt-3 text-xs text-amber-700">A calibrar con Comercialización.</p>}
        </section>
      </div>

      <section className="tarjeta mt-3 p-5" aria-labelledby="k23">
        <h3 id="k23" className="text-sm font-semibold text-marca-900">K-23 · Motivos</h3>
        <p className="mt-1 text-sm text-marca-600">Por qué no hubo visita, venta, cobro o inventario, y por qué falta un SKU en el anaquel.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(FAMILIA).map(([clave, titulo]) => (
            <div key={clave}>
              <p className="text-xs font-semibold uppercase tracking-wide text-marca-500">{titulo}</p>
              <ul className="mt-1.5 space-y-1 text-sm text-marca-700">
                {(porFamilia.get(clave) ?? []).map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
