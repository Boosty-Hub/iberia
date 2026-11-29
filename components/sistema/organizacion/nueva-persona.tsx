'use client'

import { useActionState } from 'react'
import { crearPersona } from '@/app/sistema/nucleo/organizacion/acciones'
import { Desplegable } from '@/components/sistema/ui/desplegable'

const BOTON_CABECERA_PRINCIPAL = 'inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2b2a28] px-3 text-xs font-semibold text-white hover:bg-marca-700'

type Opcion = { valor: string; etiqueta: string }

/**
 * «Nueva persona» en la cabecera de Personas y del Padrón: el alta se propone (entra cuando otra persona aprueba el lote)
 * y, si se elige, su plaza va en el mismo lote, también una plaza nueva del borrador.
 */
export function NuevaPersona({ areas, plazas, niveles, oficios }: { areas: Opcion[]; plazas: Opcion[]; niveles: Opcion[]; oficios: Opcion[] }) {
  const [estado, accion, pendiente] = useActionState(crearPersona, {})
  const campo = 'h-8 w-full rounded-md border border-[var(--borde)] bg-white px-2 text-[13px] outline-none focus:border-marca-500'
  const rotulo = 'flex flex-col gap-0.5 text-marca-600'
  return (
    <Desplegable etiqueta="Dar de alta a una persona" alinear="der" ancho="w-[min(26rem,calc(100vw-2rem))] max-sm:left-0 max-sm:right-auto" claseBoton={BOTON_CABECERA_PRINCIPAL} boton={<>+ Nueva persona</>}>
      <form action={accion} className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto p-3 text-[12.5px]">
        <label className={rotulo}>
          Nombre y apellido
          <input name="nombre_completo" required minLength={5} maxLength={160} className={campo} autoFocus />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className={rotulo}>
            Ficha
            <input name="ficha" maxLength={20} className={campo} />
          </label>
          <label className={rotulo}>
            Cédula
            <input name="cedula" maxLength={14} placeholder="V12345678" className={campo} />
          </label>
        </div>
        <label className={rotulo}>
          Cargo (como lo escribe Capital Humano)
          <input name="cargo" maxLength={160} className={campo} />
        </label>
        <label className={rotulo}>
          Área
          <select name="area_id" className={campo} defaultValue="">
            <option value="">Sin área</option>
            {areas.map((a) => (
              <option key={a.valor} value={a.valor}>
                {a.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className={rotulo}>
            Nivel
            <select name="nivel" className={campo} defaultValue="administrativo">
              {niveles.map((n) => (
                <option key={n.valor} value={n.valor}>
                  {n.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Nómina
            <select name="tipo_nomina" className={campo} defaultValue="mensual">
              <option value="mensual">Mensual</option>
              <option value="diaria">Diaria</option>
            </select>
          </label>
          <label className={rotulo}>
            Sede
            <select name="sede" className={campo} defaultValue="">
              <option value="">Sin sede</option>
              <option value="caracas">Caracas</option>
              <option value="cagua">Cagua</option>
              <option value="campo">Campo</option>
            </select>
          </label>
          <label className={rotulo}>
            Oficio (para el curso)
            <select name="familia_oficio" className={campo} defaultValue="generico">
              {oficios.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className={rotulo}>
            Teléfono
            <input name="telefono" inputMode="tel" maxLength={20} placeholder="0414…" className={campo} />
          </label>
          <label className={rotulo}>
            Ingreso
            <input name="fecha_ingreso" type="date" className={campo} />
          </label>
        </div>
        <label className={rotulo}>
          Correo
          <input name="email" type="email" maxLength={160} className={campo} />
        </label>
        <label className={rotulo}>
          Plaza que ocupa (opcional)
          <select name="plaza_ref" className={campo} defaultValue="">
            <option value="">Sin plaza por ahora</option>
            {plazas.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <p className="text-[11.5px] text-marca-500">
          Queda en tus cambios por aprobar y entra cuando otra persona lo apruebe. Cédula, teléfono, correo, nómina e ingreso no se muestran en el lote.
        </p>
        {estado.error && (
          <p role="alert" className="rounded-md bg-[#fbeceb] px-2 py-1 text-[12px] text-[#a3241f]">
            {estado.error}
          </p>
        )}
        {estado.ok && (
          <p role="status" className="rounded-md bg-[#e7f5ee] px-2 py-1 text-[12px] text-[#1f6f4b]">
            {estado.ok}
          </p>
        )}
        {estado.aviso && (
          <p role="status" className="rounded-md bg-[#fdf4e3] px-2 py-1 text-[12px] text-[#8a5a12]">
            {estado.aviso}
          </p>
        )}
        <button type="submit" disabled={pendiente} className={`${BOTON_CABECERA_PRINCIPAL} justify-center`}>
          {pendiente ? 'Proponiendo…' : 'Proponer el alta'}
        </button>
      </form>
    </Desplegable>
  )
}
