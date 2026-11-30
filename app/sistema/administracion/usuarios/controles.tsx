'use client'

import { useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { CrearUsuario, type RolElegible } from '@/components/crear-usuario'
import { IconoBasura, IconoMas } from '@/components/iconos'

/**
 * «Crear usuario» en la cabecera de Usuarios: el formulario de alta vive en un popup (30-nov-2026, Gabriel) para que la
 * tabla de cuentas quede arriba. Se cierra con Esc, con ✕ o tocando fuera; lo escrito se pierde al cerrar.
 */
export function NuevoUsuario({ roles, fichas }: { roles: RolElegible[]; fichas: { id: string; rotulo: string }[] }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="btn-acento h-9 px-3 text-sm">
        <IconoMas className="h-4 w-4" />
        Crear usuario
      </button>
      {abierto && <Popup roles={roles} fichas={fichas} alCerrar={() => setAbierto(false)} />}
    </>
  )
}

function Popup({ roles, fichas, alCerrar }: { roles: RolElegible[]; fichas: { id: string; rotulo: string }[]; alCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    d.addEventListener('close', alCerrar)
    return () => d.removeEventListener('close', alCerrar)
  }, [alCerrar])
  return (
    <dialog
      ref={ref}
      aria-label="Crear usuario"
      data-popup-crear-usuario
      className="m-auto max-h-[92dvh] w-[min(46rem,calc(100vw-2rem))] max-w-none overflow-y-auto rounded-2xl border border-[var(--borde)] bg-[#f6f7f9] p-0 shadow-xl backdrop:bg-black/50"
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      <div className="sticky top-0 z-10 flex items-center justify-end bg-transparent px-2 pt-2">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="h-9 w-9 rounded-lg border border-[var(--borde)] bg-white text-[14px] hover:bg-marca-50"
          aria-label="Cerrar"
        >
          ✕
        </button>
      </div>
      <div className="-mt-9 p-3 sm:p-4">
        <CrearUsuario roles={roles} fichas={fichas} />
      </div>
    </dialog>
  )
}

/** El rol de una cuenta: cambia al elegir, sin botón aparte. */
export function SelectorRol({
  id,
  email,
  rolId,
  roles,
  accion,
}: {
  id: string
  email: string
  rolId: string
  roles: { id: string; etiqueta: string }[]
  accion: (fd: FormData) => Promise<void>
}) {
  return (
    <form action={accion} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`rol-${id}`} className="sr-only">
        Rol de {email}
      </label>
      <select
        id={`rol-${id}`}
        name="rol_id"
        defaultValue={rolId}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="campo h-9 w-[12.5rem] py-1 text-[13px]"
      >
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.etiqueta}
          </option>
        ))}
      </select>
      <Guardando />
    </form>
  )
}

function Guardando() {
  const { pending } = useFormStatus()
  return pending ? <span className="text-xs text-marca-500">Guardando…</span> : null
}

/** Eliminar pide un segundo toque: en una tabla larga, un clic suelto no puede borrar una cuenta. */
export function BotonEliminar({ id, email, accion }: { id: string; email: string; accion: (fd: FormData) => Promise<void> }) {
  const [confirmar, setConfirmar] = useState(false)
  useEffect(() => {
    if (!confirmar) return
    const t = setTimeout(() => setConfirmar(false), 5000)
    return () => clearTimeout(t)
  }, [confirmar])
  if (!confirmar) {
    return (
      <button
        type="button"
        onClick={() => setConfirmar(true)}
        className="btn-peligro h-9 w-9 p-0"
        title={`Eliminar la cuenta de ${email}`}
        aria-label={`Eliminar la cuenta de ${email}`}
      >
        <IconoBasura className="h-4 w-4" />
      </button>
    )
  }
  return (
    <form action={accion}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn-peligro h-9 px-2.5 text-xs" autoFocus>
        <IconoBasura className="h-3.5 w-3.5" />
        ¿Eliminar?
      </button>
    </form>
  )
}
