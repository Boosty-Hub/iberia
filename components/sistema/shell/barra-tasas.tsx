'use client'

import Link from 'next/link'
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as EventoPuntero } from 'react'
import { IconoCandadito } from '@/components/sistema/shell/iconos'
import type { TasasDelDia } from '@/lib/plataforma/servidor'
import { fechaHora, fechaLarga, porcentaje, tasa, variacion } from '@/lib/plataforma/formato'
import { cn } from '@/lib/utils'

/** El tono del texto de la variación sobre blanco (≥ 4,5:1): sube = rojo, baja = verde. Nunca solo el color: lleva flecha. */
const TONO_VARIACION = { sube: 'text-[#b42d27]', baja: 'text-[#1a7a50]', igual: 'text-marca-500' } as const

/**
 * Las tasas en la barra (Anexo E §6), en un solo cuadro (4-dic-2026, Gabriel: los tres cuadros ocupaban
 * demasiado): la BCV en dólares con su variación contra la fecha valor anterior. El detalle —dólar y euro BCV
 * con su fecha valor, la captura, la verificación y, solo si la base lo manda (`sistema:tasas-paralelo`), el
 * paralelo con su brecha— se despliega al pasar el mouse, al enfocar con el teclado o con un toque (en táctil no
 * hay hover). Esc lo cierra (WCAG 1.4.13). La variación lleva flecha y signo: nunca solo el color.
 *
 * `enLinea`: dentro del menú del teléfono el detalle se abre debajo, en el flujo, y no flotando: el menú
 * se desplaza, y un panel absoluto quedaría cortado.
 */
export function BarraTasas({ t, enlace, enLinea = false }: { t: TasasDelDia | null; enlace: boolean; enLinea?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  // Abierto con un clic, un toque o el teclado: el mouse al salir no lo cierra.
  const [fijo, setFijo] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const cierre = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sinReabrir = useRef(false)
  const id = useId()

  const cerrar = useCallback((devolverFoco = false) => {
    setAbierto(false)
    setFijo(false)
    if (devolverFoco && boton.current && document.activeElement !== boton.current) {
      sinReabrir.current = true
      boton.current.focus()
    }
  }, [])

  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) cerrar()
    }
    // Esc también cuando se abrió con el mouse y el foco está en otra parte (1.4.13, «descartable»).
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // En el menú del teléfono, el Esc cierra el detalle y no el menú entero.
      if (enLinea) e.preventDefault()
      cerrar(caja.current?.contains(document.activeElement) ?? false)
    }
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto, enLinea, cerrar])

  useEffect(() => () => {
    if (cierre.current) clearTimeout(cierre.current)
  }, [])

  if (!t || t.usd === null) {
    return (
      <span className="inline-flex h-8 items-center rounded-lg border border-[#4a4845] bg-[#3a3936] px-2.5 text-xs whitespace-nowrap text-[#cfccc6]" title="Todavía no hay una tasa BCV cargada">
        BCV sin dato
      </span>
    )
  }
  const v = t.usdAnterior ? variacion(((t.usd - t.usdAnterior) / t.usdAnterior) * 100) : null
  const bv = t.brecha !== null && t.brechaAnterior !== null ? t.brecha - t.brechaAnterior : null
  const conParalelo = t.veParalelo && t.paralelo !== null

  const entrar = (e: EventoPuntero) => {
    if (e.pointerType !== 'mouse' || enLinea) return
    if (cierre.current) clearTimeout(cierre.current)
    setAbierto(true)
  }
  const salir = (e: EventoPuntero) => {
    if (e.pointerType !== 'mouse' || enLinea || fijo) return
    if (cierre.current) clearTimeout(cierre.current)
    cierre.current = setTimeout(() => setAbierto(false), 150)
  }

  const detalle = (
    <div
      id={id}
      hidden={!abierto}
      className={cn(
        enLinea
          ? 'mt-2'
          : // Flota bajo el cuadro; el `pt-2` transparente es el puente para que el mouse llegue al panel sin cerrarlo.
            // Por debajo de 640 px va a lo ancho de la pantalla: alineado al cuadro se saldría por la izquierda.
            'absolute top-full right-0 z-50 w-80 pt-2 max-sm:fixed max-sm:inset-x-2 max-sm:top-[calc(var(--alto-barra)-0.25rem)] max-sm:w-auto'
      )}
    >
      <div className="rounded-xl border border-[var(--borde)] bg-white p-3 text-left text-xs leading-relaxed text-marca-700 shadow-xl">
        <p className="font-semibold text-marca-900">BCV · tasa oficial (venta)</p>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-marca-500">Dólar</dt>
          <dd>
            <b className="text-marca-900 tabular-nums">{tasa(t.usd)} Bs</b>
            {v && <span className={cn('ml-1.5 tabular-nums', TONO_VARIACION[v.sentido])}>{v.texto}</span>}
            <span className="block text-marca-500">
              Fecha valor {fechaLarga(t.usdFechaValor)}
              {t.usdAnterior !== null && <> · la anterior, {tasa(t.usdAnterior)} Bs</>}
            </span>
          </dd>
          {t.eur !== null && (
            <>
              <dt className="text-marca-500">Euro</dt>
              <dd>
                <b className="text-marca-900 tabular-nums">{tasa(t.eur)} Bs</b>
                <span className="block text-marca-500">Fecha valor {fechaLarga(t.eurFechaValor)}</span>
              </dd>
            </>
          )}
        </dl>
        <p className="mt-1.5">
          Capturada {fechaHora(t.usdCapturada)}
          {t.usdVerificada ? ` · ${t.usdVerificada}` : ''}
        </p>
        <p className="mt-1 text-marca-500">La tasa que publica el BCV un día rige el día hábil siguiente.</p>
        {conParalelo && (
          <div className="mt-2 border-t border-[var(--borde)] pt-2">
            <p className="flex items-center gap-1.5 font-semibold text-marca-900">
              <IconoCandadito className="h-3.5 w-3.5 text-[#8a5a12]" />
              Paralelo · uso interno
            </p>
            <p className="mt-0.5">
              <b className="text-marca-900 tabular-nums">{tasa(t.paralelo)} Bs</b> · brecha <b className="text-marca-900 tabular-nums">{porcentaje(t.brecha)}</b>
              {bv !== null ? ` (${bv >= 0 ? '+' : '−'}${porcentaje(Math.abs(bv))} frente al día anterior)` : ''}
            </p>
            <p className="text-marca-500">Referencia de mercado, nunca para facturar. Tu lectura queda registrada.</p>
          </div>
        )}
        {enlace && (
          <Link
            href="/sistema/finanzas/tasas"
            onClick={() => cerrar()}
            className="mt-2 inline-flex min-h-6 items-center font-semibold text-[#b42d27] underline-offset-2 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42d27]"
          >
            Ver el historial de tasas →
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <div
      ref={caja}
      className={cn('shrink-0', enLinea ? 'block' : 'relative flex')}
      onPointerEnter={entrar}
      onPointerLeave={salir}
      onBlur={(e) => {
        // El foco pasó a otra cosa fuera del cuadro y su detalle (Tab): se cierra. Sin destino, o hacia un contenedor
        // que lo envuelve (un toque en el texto del detalle enfoca el menú del teléfono, que se desplaza), no: un toque
        // afuera ya lo cierra `pointerdown`.
        const destino = e.relatedTarget as Node | null
        if (destino && caja.current && !caja.current.contains(destino) && !destino.contains(caja.current)) cerrar()
      }}
    >
      <span className={cn(enLinea && 'inline-flex rounded-lg bg-[#2b2a28] p-1')}>
        <button
          ref={boton}
          type="button"
          aria-expanded={abierto}
          aria-controls={id}
          onClick={() => {
            if (fijo) cerrar()
            else {
              setFijo(true)
              setAbierto(true)
            }
          }}
          onFocus={(e) => {
            // Con el teclado se abre al enfocar; con el mouse o un toque, el clic decide.
            if (sinReabrir.current) {
              sinReabrir.current = false
              return
            }
            if (e.currentTarget.matches(':focus-visible')) {
              setFijo(true)
              setAbierto(true)
            }
          }}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#4a4845] bg-[#3a3936] px-2.5 text-xs whitespace-nowrap text-[#e8e5df] hover:bg-[#45433f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
            abierto && 'bg-[#45433f]'
          )}
        >
          {/* El nombre empieza por lo que se ve (WCAG 2.5.3); el contexto va en sr-only, al final. */}
          BCV $ <b className="font-semibold text-white tabular-nums">{tasa(t.usd)}</b>
          {v && (
            <span className={cn('tabular-nums', v.sentido === 'sube' ? 'text-[#ff9b8f]' : v.sentido === 'baja' ? 'text-[#8fe0b5]' : 'text-[#cfccc6]')}>{v.texto}</span>
          )}
          {conParalelo && <IconoCandadito className="h-3 w-3 text-[#e0b25c]" />}
          <span className="sr-only">
            {' '}
            bolívares por dólar. Detalle de las tasas{conParalelo ? ', con el paralelo' : ''}
          </span>
          <span aria-hidden className="text-[10px] text-[#cfccc6]">
            ▾
          </span>
        </button>
      </span>
      {detalle}
    </div>
  )
}

/** La frescura del espejo de JD. Hasta que exista el espejo (DAT-CNX), lo dice. */
export function PuntoJd() {
  return (
    <span
      tabIndex={0}
      role="note"
      className="group relative hidden h-8 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-xs text-[#cfccc6] focus-visible:outline-2 focus-visible:outline-white lg:inline-flex"
      aria-label="Espejo de JD: sin espejo aún"
    >
      <span className="h-2.5 w-2.5 rounded-full border-2 border-[#8d8785]" aria-hidden />
      <span>JD</span>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-[var(--borde)] bg-white p-3 text-xs leading-relaxed text-marca-700 opacity-0 shadow-xl group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <b className="block text-marca-900">Espejo de JD: sin espejo aún</b>
        Cuando el conector (DAT-CNX) esté operando, aquí verás la hora del último dato y si cuadra con JD.
      </span>
    </span>
  )
}
