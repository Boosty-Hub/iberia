'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { numero } from '@/lib/plataforma/formato'
import { leerConsumoDiario, type ConsumoDiario } from './admin-acciones'

/**
 * Administración › Asistente de IA › Resumen: el nombre de cada persona en «Consumo del mes por persona» abre su
 * consumo día por día (4-dic-2026, Gabriel): gasto del día contra su tope diario, el acumulado del mes contra el
 * mensual y los turnos. Solo cifras (`asistente.consumo_diario`), nunca el contenido de un chat. Esc, ✕ o tocar
 * fuera cierran y el foco vuelve al nombre.
 */
export function BotonConsumoDiario({ perfil, nombre, mes }: { perfil: string; nombre: string; mes: string }) {
  const [abierto, setAbierto] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setAbierto(true)}
        title="Ver su consumo día por día"
        className="rounded text-left text-marca-900 underline decoration-marca-300 underline-offset-2 hover:decoration-marca-700 focus-visible:ring-2 focus-visible:ring-acento-500/40 focus-visible:outline-none"
      >
        {nombre}
      </button>
      {abierto && (
        <Popup
          perfil={perfil}
          nombre={nombre}
          mes={mes}
          alCerrar={() => {
            setAbierto(false)
            boton.current?.focus()
          }}
        />
      )}
    </>
  )
}

const usd = (n: number) => `US$ ${numero(n, 2)}`
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

/** «2026-12-02» → «mié 2 dic» (a mano: el servidor y el navegador pintan igual). */
function etiquetaDia(f: string) {
  const [, m, d] = f.split('-').map(Number)
  return `${SEMANA[new Date(`${f}T12:00:00Z`).getUTCDay()]} ${d} ${MES_CORTO[m - 1]}`
}
function etiquetaMes(mes: string) {
  const [a, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} de ${a}`
}
/** Porcentaje entero de un tope; sin tope no hay porcentaje. */
const pct = (v: number, tope: number) => (tope > 0 ? Math.round((v / tope) * 100) : null)
/** «12 %»; lo que no llega al 1 %, «< 1 %» (y no un 0 que parece «nada»). */
const textoPct = (p: number, v: number) => (p === 0 && v > 0 ? '< 1 %' : `${p} %`)
/** Tono de lo usado: nunca solo el color, siempre con su cifra. */
const tono = (p: number | null) => (p === null ? 'normal' : p >= 100 ? 'tope' : p >= 85 ? 'cerca' : 'normal')

function Popup({ perfil, nombre, mes, alCerrar }: { perfil: string; nombre: string; mes: string; alCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [estado, setEstado] = useState<{ t: 'cargando' } | { t: 'error'; error: string } | { t: 'listo'; consumo: ConsumoDiario }>({ t: 'cargando' })

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    d.addEventListener('close', alCerrar)
    return () => d.removeEventListener('close', alCerrar)
  }, [alCerrar])

  useEffect(() => {
    let vivo = true
    leerConsumoDiario(perfil, mes)
      .then((r) => vivo && setEstado(r.ok ? { t: 'listo', consumo: r.consumo } : { t: 'error', error: r.error }))
      .catch(() => vivo && setEstado({ t: 'error', error: 'No se pudo leer el consumo diario.' }))
    return () => {
      vivo = false
    }
  }, [perfil, mes])

  const titulo = `Consumo diario de ${nombre}`
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      data-popup-consumo-diario
      className="m-auto max-h-[92dvh] w-[min(52rem,calc(100vw-2rem))] max-w-none overflow-y-auto rounded-2xl border border-[var(--borde)] bg-white p-0 shadow-xl backdrop:bg-black/50"
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[var(--borde)] bg-white px-4 py-3">
        <div>
          <h2 className="text-[15px] font-semibold text-marca-900">{titulo}</h2>
          <p className="text-[12px] text-marca-500">
            {etiquetaMes(mes)}
            {estado.t === 'listo' && estado.consumo.dias.length > 0 && estado.consumo.mes === estado.consumo.hoy.slice(0, 7) ? `, hasta hoy ${etiquetaDia(estado.consumo.hoy)}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="h-9 w-9 shrink-0 rounded-lg border border-[var(--borde)] bg-white text-[14px] hover:bg-marca-50"
          aria-label="Cerrar"
        >
          ✕
        </button>
      </header>
      <div className="p-4" aria-busy={estado.t === 'cargando'}>
        {estado.t === 'cargando' && <p className="py-6 text-[13px] text-marca-500">Cargando el consumo…</p>}
        {estado.t === 'error' && (
          <p role="alert" className="py-6 text-[13px] text-[#b42d27]">
            {estado.error}
          </p>
        )}
        {estado.t === 'listo' && <Detalle consumo={estado.consumo} />}
      </div>
    </dialog>
  )
}

function Detalle({ consumo }: { consumo: ConsumoDiario }) {
  const { dias, tope_diario_usd: topeDia, tope_mensual_usd: topeMes } = consumo
  if (dias.length === 0) return <p className="py-6 text-[13px] text-marca-500">Sin días que mostrar en este mes.</p>

  const total = dias[dias.length - 1].acumulado_usd
  const turnos = dias.reduce((s, d) => s + d.turnos, 0)
  const fallidos = dias.reduce((s, d) => s + d.fallidos, 0)
  const enCurso = dias.reduce((s, d) => s + d.en_curso_usd, 0)
  const diasConUso = dias.filter((d) => d.turnos > 0).length
  const mayor = dias.reduce((m, d) => (d.gasto_usd > m.gasto_usd ? d : m), dias[0])
  const pctMes = pct(total, topeMes)
  const pctMayor = pct(mayor.gasto_usd, topeDia)

  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Cifra etiqueta="Gasto del mes" valor={usd(total)} nota={`de ${usd(topeMes)} de tope mensual`} porcentaje={total > 0 ? pctMes : null} />
        <Cifra
          etiqueta="Día de mayor gasto"
          valor={mayor.gasto_usd > 0 ? usd(mayor.gasto_usd) : '—'}
          nota={mayor.gasto_usd > 0 ? `${etiquetaDia(mayor.dia)}, de ${usd(topeDia)} de tope diario` : 'Sin gasto en el mes'}
          porcentaje={mayor.gasto_usd > 0 ? pctMayor : null}
        />
        <Cifra
          etiqueta="Turnos del mes"
          valor={numero(turnos)}
          nota={`${numero(diasConUso)} ${diasConUso === 1 ? 'día' : 'días'} con uso${fallidos ? ` · ${numero(fallidos)} ${fallidos === 1 ? 'fallido' : 'fallidos'}` : ''}`}
        />
      </div>

      <div className="relative overflow-x-auto rounded-xl border border-[var(--borde)]">
        <table className="w-full min-w-[640px] text-[13px]">
          <caption className="sr-only">Consumo día por día contra el tope diario y el mensual</caption>
          <thead className="bg-marca-50 text-left text-[12px] text-marca-600">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Día</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Turnos</th>
              <th scope="col" className="px-3 py-2 font-semibold">Gasto del día · tope diario {usd(topeDia)}</th>
              <th scope="col" className="px-3 py-2 font-semibold">Acumulado del mes · tope {usd(topeMes)}</th>
            </tr>
          </thead>
          <tbody>
            {dias.map((d) => {
              const pDia = pct(d.gasto_usd, topeDia)
              const pAcum = pct(d.acumulado_usd, topeMes)
              const esHoy = d.dia === consumo.hoy
              return (
                <tr key={d.dia} className={cn('border-t border-[var(--borde)]', esHoy && 'bg-marca-50/60')}>
                  <th scope="row" className="px-3 py-1.5 text-left font-normal whitespace-nowrap text-marca-800">
                    {etiquetaDia(d.dia)}
                    {esHoy && <span className="ml-1.5 text-[11px] font-semibold text-marca-500">hoy</span>}
                  </th>
                  <td className="px-3 py-1.5 text-right whitespace-nowrap">
                    {d.turnos ? numero(d.turnos) : <span className="text-marca-400">—</span>}
                    {d.fallidos > 0 && <span className="ml-1 text-[11.5px] text-marca-500">({numero(d.fallidos)} {d.fallidos === 1 ? 'fallido' : 'fallidos'})</span>}
                    {d.programados > 0 && <span className="ml-1 text-[11.5px] text-marca-500">· {numero(d.programados)} {d.programados === 1 ? 'programado' : 'programados'}</span>}
                  </td>
                  <td className="px-3 py-1.5">
                    <Barra valor={d.gasto_usd} porcentaje={pDia} vacio={d.gasto_usd === 0} />
                  </td>
                  <td className="px-3 py-1.5">
                    <Barra valor={d.acumulado_usd} porcentaje={pAcum} vacio={d.acumulado_usd === 0} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11.5px] text-marca-500">
        Topes de su política vigente hoy (persona, rol o empresa){consumo.ventanas_por_dia > 1 ? `; el diario se reparte en ${consumo.ventanas_por_dia} ventanas de 5 horas` : ''}. El gasto incluye las
        tareas programadas{enCurso > 0 ? ` y ${usd(enCurso)} reservados de un turno en curso` : ''}. Solo cifras: nunca el contenido de los chats.
      </p>
    </>
  )
}

function Cifra({ etiqueta, valor, nota, porcentaje }: { etiqueta: string; valor: string; nota: string; porcentaje?: number | null }) {
  const t = tono(porcentaje ?? null)
  return (
    <div className="rounded-xl border border-[var(--borde)] px-3 py-2.5">
      <p className="text-[12px] text-marca-600">{etiqueta}</p>
      <p className="mt-0.5 text-[18px] font-semibold text-marca-900">
        {valor}
        {porcentaje !== undefined && porcentaje !== null && (
          <span className={cn('ml-1.5 text-[12px] font-semibold', t === 'tope' ? 'text-[#b42d27]' : t === 'cerca' ? 'text-amber-700' : 'text-marca-500')}>{textoPct(porcentaje, 1)}</span>
        )}
      </p>
      <p className="text-[11.5px] text-marca-500">{nota}</p>
    </div>
  )
}

/** Una barra contra su tope (llena = 100 %), con la cifra y el porcentaje en texto al lado. */
function Barra({ valor, porcentaje, vacio }: { valor: number; porcentaje: number | null; vacio: boolean }) {
  if (vacio) return <span className="text-marca-400">—</span>
  const t = tono(porcentaje)
  const ancho = porcentaje === null ? 0 : Math.min(100, Math.max(porcentaje, valor > 0 ? 1 : 0))
  return (
    <div className="flex items-center gap-2">
      <div aria-hidden className="h-2 w-24 shrink-0 overflow-hidden rounded-full bg-marca-100 sm:w-32">
        <div className={cn('h-full rounded-full', t === 'tope' ? 'bg-[#d4332c]' : t === 'cerca' ? 'bg-amber-500' : 'bg-marca-500')} style={{ width: `${ancho}%` }} />
      </div>
      <span className="whitespace-nowrap">
        <span className="font-medium text-marca-900">{usd(valor)}</span>
        {porcentaje !== null && (
          <span className={cn('ml-1 text-[11.5px]', t === 'tope' ? 'font-semibold text-[#b42d27]' : t === 'cerca' ? 'font-semibold text-amber-700' : 'text-marca-500')}>
            {textoPct(porcentaje, valor)}
            {t === 'tope' ? ' · llegó al tope' : ''}
          </span>
        )}
      </span>
    </div>
  )
}
