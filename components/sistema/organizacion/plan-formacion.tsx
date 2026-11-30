'use client'

import { useActionState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { crearFormacion, fijarPlanCargo } from '@/app/sistema/nucleo/formacion/plan/acciones'
import { Desplegable } from '@/components/sistema/ui/desplegable'
import { avisarPropuesto } from '@/components/sistema/shell/mis-cambios'
import type { Estado } from '@/components/sistema/organizacion/formulario'
import { EXIGENCIA, type CeldaPlan, type Formacion } from '@/lib/plataforma/plan-formacion'

const BOTON_CABECERA_PRINCIPAL = 'inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2b2a28] px-3 text-xs font-semibold text-white hover:bg-marca-700'
const BOTON_FILA = 'inline-flex h-7 items-center rounded-md border border-[var(--borde)] bg-white px-2 text-[12px] font-semibold text-marca-700 hover:border-marca-400'
const CAMPO = 'h-8 w-full rounded-md border border-[var(--borde)] bg-white px-2 text-[13px] outline-none focus:border-marca-500'

function Mensaje({ estado }: { estado: Estado }) {
  if (estado.error)
    return (
      <p role="alert" className="rounded-md bg-[#fbeceb] px-2 py-1 text-[12px] text-[#a3241f]">
        {estado.error}
      </p>
    )
  if (estado.aviso) return <p className="rounded-md bg-amber-50 px-2 py-1 text-[12px] text-amber-900">{estado.aviso}</p>
  return null
}

/** Avisa a la barra («Mis cambios») y refresca la página cuando la acción propuso algo. */
function useAlProponer(estado: Estado, cerrar?: () => void) {
  const router = useRouter()
  const visto = useRef<Estado | null>(null)
  useEffect(() => {
    if (!estado.ok || visto.current === estado) return
    visto.current = estado
    avisarPropuesto(estado.ok)
    cerrar?.()
    router.refresh()
  }, [estado, cerrar, router])
}

function FormPlan({
  cargo,
  formaciones,
  plan,
  sugerencias,
  cerrar,
}: {
  cargo: { id: string; nombre: string }
  formaciones: Formacion[]
  plan: Record<string, CeldaPlan>
  sugerencias: Record<string, CeldaPlan>
  cerrar: () => void
}) {
  const [estado, accion, pendiente] = useActionState(fijarPlanCargo, {})
  useAlProponer(estado, cerrar)
  return (
    <form action={accion} className="flex flex-col gap-2.5 p-3 text-left text-[12.5px]">
      <input type="hidden" name="cargo" value={cargo.id} />
      <p className="font-semibold text-marca-800">Plan de formación · {cargo.nombre}</p>
      {formaciones.map((f) => {
        const rige = plan[f.id]?.exigencia ?? ''
        const sug = sugerencias[f.id]
        // Sin nada que rija, la sugerencia viene marcada: enviar es aceptarla; cambiarla a «no aplica» es descartarla.
        const inicial = rige || sug?.exigencia || ''
        return (
          <label key={f.id} className="flex flex-col gap-0.5 text-marca-600">
            <span>
              {f.nombre}
              {sug && (
                <span className="ml-1 rounded border border-dashed border-amber-500 px-1 text-[11px] text-amber-800" title={sug.fuente ?? undefined}>
                  sugerida: {EXIGENCIA[sug.exigencia].toLowerCase()}
                </span>
              )}
            </span>
            <select name={`f.${f.id}`} defaultValue={inicial} className={CAMPO}>
              <option value="">No aplica</option>
              <option value="recomendada">Recomendada</option>
              <option value="obligatoria">Obligatoria</option>
            </select>
            {sug?.fuente && <span className="text-[11px] leading-snug text-marca-500">{sug.fuente}</span>}
          </label>
        )
      })}
      <label className="flex flex-col gap-0.5 text-marca-600">
        Por qué (opcional)
        <input name="nota" maxLength={300} className={CAMPO} />
      </label>
      <Mensaje estado={estado} />
      <p className="text-[11.5px] leading-snug text-marca-500">Se propone: va a «Mis cambios» y rige desde la fecha del lote cuando otra persona lo aprueba. Lo anterior queda en la historia del cargo.</p>
      <button type="submit" disabled={pendiente} className={`${BOTON_CABECERA_PRINCIPAL} justify-center`}>
        {pendiente ? 'Proponiendo…' : 'Proponer el plan'}
      </button>
    </form>
  )
}

/** «Editar» en la fila del cargo: un select por formación. */
export function EditarPlanCargo(props: {
  cargo: { id: string; nombre: string }
  formaciones: Formacion[]
  plan: Record<string, CeldaPlan>
  sugerencias: Record<string, CeldaPlan>
}) {
  const conSug = Object.keys(props.sugerencias).length > 0
  return (
    <Desplegable etiqueta={`Editar el plan de formación de ${props.cargo.nombre}`} alinear="der" ancho="w-80" claseBoton={BOTON_FILA} boton={<>{conSug ? 'Decidir' : 'Editar'}</>}>
      {(cerrar) => <FormPlan {...props} cerrar={cerrar} />}
    </Desplegable>
  )
}

function FormNueva({ cerrar }: { cerrar: () => void }) {
  const [estado, accion, pendiente] = useActionState(crearFormacion, {})
  useAlProponer(estado, cerrar)
  return (
    <form action={accion} className="flex flex-col gap-2 p-3 text-[12.5px]">
      <label className="flex flex-col gap-0.5 text-marca-600">
        Nombre
        <input name="nombre" required minLength={3} maxLength={120} className={CAMPO} autoFocus />
      </label>
      <label className="flex flex-col gap-0.5 text-marca-600">
        Tipo
        <select name="tipo" className={CAMPO} defaultValue="adiestramiento">
          <option value="induccion">Inducción</option>
          <option value="adiestramiento">Adiestramiento</option>
        </select>
      </label>
      <label className="flex flex-col gap-0.5 text-marca-600">
        Código del documento del SGC (opcional)
        <input name="codigo" maxLength={40} placeholder="II-21-40-014" className={CAMPO} />
      </label>
      <label className="flex flex-col gap-0.5 text-marca-600">
        Para qué es (opcional)
        <input name="descripcion" maxLength={300} className={CAMPO} />
      </label>
      <Mensaje estado={estado} />
      <button type="submit" disabled={pendiente} className={`${BOTON_CABECERA_PRINCIPAL} justify-center`}>
        {pendiente ? 'Proponiendo…' : 'Proponer la formación'}
      </button>
    </form>
  )
}

/** «+ Nueva formación» en la cabecera: entra al catálogo cuando se aprueba el lote. */
export function NuevaFormacion() {
  return (
    <Desplegable etiqueta="Agregar una formación al catálogo" alinear="der" ancho="w-80" claseBoton={BOTON_CABECERA_PRINCIPAL} boton={<>+ Nueva formación</>}>
      {(cerrar) => <FormNueva cerrar={cerrar} />}
    </Desplegable>
  )
}
