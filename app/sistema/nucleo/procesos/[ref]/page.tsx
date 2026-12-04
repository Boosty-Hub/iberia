import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { puede, requerirPermiso } from '@/lib/auth'
import { PESTANAS } from '@/lib/plataforma/dominios'
import { fichaProceso } from '@/lib/plataforma/fichas/procesos'
import { activos, CAMPOS_CARACTERIZACION, estadoDocumental, leerMapa, principales } from '@/lib/plataforma/procesos-vivos'
import { createClient } from '@/lib/supabase/server'
import { BOTON_CABECERA, BOTON_CABECERA_PRINCIPAL, CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { FichaObjeto } from '@/components/sistema/ui/ficha-objeto'
import { Chip, EscaleraDocumentos } from '@/components/sistema/procesos/vivos'
import { AccionesEstructura, BandaCaracterizacion, BotonConfirmarTodos, DesplegarTodo, EditorCampo } from '@/components/sistema/procesos/vivos-cliente'
import { diferencias } from '@/lib/plataforma/comparar-texto'
import { BloqueFlujo, VersionesFlujo } from '@/components/sistema/procesos/flujo'
import { QuienInterviene } from '@/components/sistema/procesos/intervienen'
import { ValidacionesProceso } from '@/components/sistema/procesos/validaciones'

export const metadata: Metadata = { title: 'Proceso · Procesos' }

type Ficha = Record<string, unknown> & { fuentes?: Record<string, string>; actividades?: Record<string, string[]>; indicadores?: { nombre: string; formula?: string | null; meta?: string | null; frecuencia?: string | null; fuente?: string }[] }

// Lo que dijo el levantamiento del informe. «nuevo» (no documentado) no se muestra: la revisión de los documentos del SGC
// encontró documentos para muchos de esos procesos (comparación de mapas, 27-nov-2026).
const ESTADO_INFORME: Record<string, string> = { propuesto: 'Propuesto por el informe', no_se_ejecuta: 'No se ejecuta hoy', sin_evidencia: 'Sin evidencia en el levantamiento' }

const PESTANAS_PROCESO = [
  { clave: 'caracterizacion', etiqueta: 'Caracterización' },
  { clave: 'flujo', etiqueta: 'Flujo' },
  { clave: 'documentos', etiqueta: 'Documentos' },
  { clave: 'indicadores', etiqueta: 'Indicadores' },
  { clave: 'versiones', etiqueta: 'Versiones' },
  { clave: 'aprobaciones', etiqueta: 'Aprobaciones' },
  { clave: 'validaciones', etiqueta: 'Validaciones' },
] as const

/**
 * Un proceso (rediseño del 28-nov-2026): su caracterización con los campos de ISO 9001 (cláusula 4.4) y sus
 * documentos escalonados. La edición de la caracterización sigue el ciclo de siempre (borrador → revisión → vigente),
 * en la ficha completa (`?vista=ficha`).
 */
export default async function ProcesoPage({ params, searchParams }: PageProps<'/sistema/nucleo/procesos/[ref]'>) {
  const [sesion, { ref }, sp] = await Promise.all([requerirPermiso('sistema:procesos'), params, searchParams])
  if (sp.vista === 'ficha') return <FichaCompleta sesion={sesion} ref_={ref} />
  const supabase = await createClient()
  const [mapa, { data: versiones }, { data: flujos }] = await Promise.all([
    leerMapa(supabase),
    supabase.schema('sgc').from('proceso').select('id, version, estado, ficha, creado_en, vigencia, nota').eq('ref', ref).is('escenario_id', null).order('version', { ascending: false }),
    supabase.schema('sgc').from('flujo').select('id').eq('proceso_ref', ref).eq('activo', true),
  ])
  const p = mapa.porRef.get(ref)
  if (!p) notFound()
  const macro = mapa.macroDe(ref)
  const padre = p.padre ? mapa.porRef.get(p.padre) : null
  const pest = PESTANAS_PROCESO.some((x) => x.clave === sp.p) ? (sp.p as string) : 'caracterizacion'
  const editar = puede(sesion, 'sistema:procesos', 'editar')
  const vigente = versiones?.find((v) => v.estado === 'vigente')
  const propuesta = versiones?.find((v) => v.estado === 'borrador' || v.estado === 'en_revision')
  const ficha = ((propuesta ?? vigente)?.ficha ?? {}) as Ficha
  const docs = principales(activos(p.docs))
  const tambien = activos(p.docs).filter((d) => d.enlace.rol === 'tambien').map((d) => {
    const casa = mapa.procesos.find((x) => x.docs.some((y) => y.id === d.id && y.enlace.rol === 'principal'))
    return { ...d, vive: casa ? casa.codigo : '—' }
  })
  const sugeridos = docs.filter((d) => d.enlace.estado === 'sugerido').length
  const e = estadoDocumental(p)
  const migas = [{ etiqueta: 'Mapa', href: '/sistema/nucleo/procesos' }]
  if (macro && macro.ref !== p.ref) migas.push({ etiqueta: `${macro.codigo} ${macro.nombre}`, href: `/sistema/nucleo/procesos/m/${macro.codigo}` })
  if (padre && padre.nivel > 0) migas.push({ etiqueta: `${padre.codigo} ${padre.nombre}`, href: `/sistema/nucleo/procesos/${padre.ref}` })
  migas.push({ etiqueta: `${p.codigo} ${p.nombre}`, href: '' })

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-PRO"
        titulo="Procesos"
        migas={migas.map((m) => (m.href ? m : { etiqueta: m.etiqueta }))}
        acciones={
          <>
            {editar && p.nivel > 0 && (
              <AccionesEstructura
                refProceso={ref}
                nombre={p.nombre}
                padre={p.padre}
                opciones={mapa.procesos.filter((x) => x.nivel === p.nivel - 1 && x.ref !== ref).map((x) => ({ ref: x.ref, etiqueta: `${x.codigo} ${x.nombre}` }))}
                puedeCrear={puede(sesion, 'sistema:procesos', 'crear') && p.nivel < 3}
              />
            )}
            {editar && <Link href={`/sistema/nucleo/procesos/${ref}/validar`} className={BOTON_CABECERA_PRINCIPAL} data-validar-con-dueno>● Validar con el dueño</Link>}
            <Link href={`/sistema/nucleo/procesos/${ref}/imprimir`} className={BOTON_CABECERA}>Imprimir</Link>
            <Link href="/sistema/nucleo/procesos/herramientas" className={BOTON_CABECERA}>Herramientas del SGC</Link>
          </>
        }
      />
      <section className="overflow-clip rounded-2xl border border-[var(--borde)] bg-white shadow-[var(--sombra-tarjeta)]" data-proceso-pagina={p.codigo}>
        <div className="grid gap-2 px-5 pb-3 pt-5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-marca-500">
            {p.nivel === 0 ? 'Macroproceso' : p.nivel === 2 ? 'Subproceso' : 'Proceso'} {p.codigo}{p.codigoSgc ? ` · código SGC ${p.codigoSgc}` : ''}{p.dueno ? ` · dueño: ${p.dueno}` : ''}
          </span>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold">{p.nombre}</h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip tono={e.tono}>{e.texto}</Chip>
            {vigente && Object.keys(vigente.ficha as object ?? {}).length > 0 ? <Chip tono="ok">Caracterización vigente · v{vigente.version}</Chip> : <Chip>Caracterización por redactar</Chip>}
            {propuesta && <Chip tono="sugerido">{propuesta.estado === 'en_revision' ? 'Propuesta en revisión' : 'Propuesta por validar'} · v{propuesta.version}</Chip>}
            {ESTADO_INFORME[p.estadoOperativo] && <Chip>{ESTADO_INFORME[p.estadoOperativo]}</Chip>}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-b border-[var(--borde)] px-3" aria-label="Secciones del proceso">
          {PESTANAS_PROCESO.map((x) => {
            const n = x.clave === 'documentos' ? docs.length : x.clave === 'indicadores' ? (ficha.indicadores?.length ?? 0) : x.clave === 'flujo' ? (flujos?.length ?? 0) : 0
            return (
              <Link key={x.clave} href={`/sistema/nucleo/procesos/${ref}?p=${x.clave}`} className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-[13.5px] ${pest === x.clave ? 'border-acento-500 font-semibold' : 'border-transparent text-marca-500 hover:text-marca-800'}`}>
                {x.etiqueta}{n ? <span className="ml-1 rounded-full bg-marca-100 px-1.5 text-[11px]">{n}</span> : null}
              </Link>
            )
          })}
        </nav>

        {pest === 'caracterizacion' && (
          <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <div className="grid content-start gap-4">
              {propuesta?.estado === 'borrador' && editar && (
                <BandaCaracterizacion refProceso={ref} version={propuesta.version} nota={propuesta.nota} puedeDescartar={puede(sesion, 'sistema:procesos', 'eliminar')} />
              )}
              {propuesta?.estado === 'en_revision' && (
                <div className="rounded-xl bg-[#e8f0fa] px-4 py-3 text-[13px] text-[#2c5d9c]"><b>Versión {propuesta.version} en revisión.</b> {propuesta.nota ?? ''} Se decide en la Bandeja de quien aprueba.</div>
              )}
              {!propuesta && editar && <p className="text-[12.5px] text-marca-500">Toca «Editar» en cualquier campo: el cambio abre una versión nueva (borrador) que se envía a revisión; la vigente no se borra.</p>}
              <Caracterizacion ficha={ficha} refProceso={ref} editable={editar && propuesta?.estado !== 'en_revision'} />
            </div>
            <div className="grid content-start gap-2">
              <QuienInterviene refProceso={ref} sesion={sesion} />
              {sugeridos > 0 && editar && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-oro-50 px-3 py-2 text-[12.5px] text-oro-900">
                  <span>{sugeridos} documento{sugeridos === 1 ? '' : 's'} con enlace sugerido por la revisión.</span>
                  <BotonConfirmarTodos proceso={ref} n={sugeridos} />
                </div>
              )}
              <EscaleraDocumentos docs={docs} tambien={tambien} compacto editar={editar} refProceso={ref} />
            </div>
          </div>
        )}
        {pest === 'flujo' && (
          <div className="grid gap-3 p-3 sm:p-5" data-pestana-flujo>
            <BloqueFlujo
              refProceso={ref}
              mapa={mapa}
              editar={editar}
              yo={sesion.userId}
              recorrido={typeof sp.r === 'string' ? sp.r : undefined}
              version={typeof sp.fv === 'string' ? sp.fv : undefined}
              editando={sp.ed === '1'}
              docsProceso={activos(p.docs)}
            />
          </div>
        )}
        {pest === 'documentos' && (
          <div className="grid gap-3 p-5">
            {sugeridos > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-oro-50 px-4 py-2.5 text-[13px] text-oro-900">
                <span>Los documentos en ámbar son <b>enlaces sugeridos</b>: por lo que dicen por dentro, van con este proceso aunque su código diga otra cosa. Confírmalos o di que no van aquí.</span>
                {editar && <BotonConfirmarTodos proceso={ref} n={sugeridos} />}
              </div>
            )}
            <EscaleraDocumentos docs={docs} tambien={tambien} editar={editar} refProceso={ref} />
          </div>
        )}
        {pest === 'indicadores' && <Indicadores ficha={ficha} refProceso={ref} editable={editar && propuesta?.estado !== 'en_revision'} />}
        {pest === 'validaciones' && <ValidacionesProceso refProceso={ref} editar={editar} />}
        {pest === 'aprobaciones' && <AprobacionesProceso ids={(versiones ?? []).map((v) => v.id)} flujos={(flujos ?? []).map((f) => f.id)} />}
        {pest === 'versiones' && (
          <div className="grid gap-2 p-5">
            {(versiones ?? []).map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--borde)] px-4 py-2.5 text-[13px]">
                <span><b>v{v.version}</b> · {v.nota ?? (v.estado === 'vigente' ? 'Versión vigente' : '')}</span>
                <Chip tono={v.estado === 'vigente' ? 'ok' : v.estado === 'borrador' || v.estado === 'en_revision' ? 'sugerido' : 'gris'}>{v.estado.replace('_', ' ')}</Chip>
              </div>
            ))}
            <p className="text-[12.5px] text-marca-500">Cada edición va a una versión nueva (borrador) y la vigente no se toca; al aprobarse, la anterior queda reemplazada y se conserva aquí.</p>
            {propuesta && <CambiosCaracterizacion antes={(vigente?.ficha ?? {}) as Ficha} despues={(propuesta.ficha ?? {}) as Ficha} vAntes={vigente?.version ?? null} vDespues={propuesta.version} />}
            <VersionesFlujo refProceso={ref} />
          </div>
        )}
      </section>
    </>
  )
}

function Fuente({ texto }: { texto?: string }) {
  return texto ? <span className="block text-[11.5px] text-marca-500">↳ {texto}</span> : null
}

function Valor({ v }: { v: unknown }): ReactNode {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return <span className="text-[13px] text-marca-400">Por definir con el dueño del proceso</span>
  if (typeof v === 'string') return <p className="max-w-[72ch] text-[14px] leading-relaxed">{v}</p>
  if (Array.isArray(v)) return <ul className="grid list-disc gap-1 pl-5 text-[13.5px]">{v.map((x, i) => <li key={i}>{typeof x === 'string' ? x : (x as { nombre?: string; texto?: string }).nombre ?? (x as { texto?: string }).texto ?? JSON.stringify(x)}</li>)}</ul>
  return <p className="text-[13.5px]">{JSON.stringify(v)}</p>
}

/** La caracterización con los campos de la cláusula 4.4.1 de ISO 9001; cada campo dice de dónde salió. */
function Caracterizacion({ ficha, refProceso, editable }: { ficha: Ficha; refProceso: string; editable: boolean }) {
  const Campo = ({ titulo, iso, clave, inicial, ayuda, children }: { titulo: string; iso: string; clave?: string; inicial?: string; ayuda?: string; children: ReactNode }) => {
    const cuerpo = <CampoVista titulo={titulo} iso={iso} vacio={!!clave && !(inicial ?? '').trim()}>{children}</CampoVista>
    return editable && clave ? <EditorCampo refProceso={refProceso} clave={clave} titulo={titulo} inicial={inicial ?? ''} ayuda={ayuda}>{cuerpo}</EditorCampo> : cuerpo
  }
  const f = ficha.fuentes ?? {}
  const act = ficha.actividades as Record<string, string[]> | string[] | undefined
  const vacia = !Object.keys(ficha).filter((k) => k !== 'fuentes' && k !== 'origen').length
  if (vacia && !editable) {
    return (
      <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-[var(--borde)] p-8 text-center text-sm text-marca-500">
        <b className="text-marca-800">Este proceso todavía no tiene caracterización escrita.</b>
        Se arma en la revisión de su macroproceso, a partir de sus documentos y del levantamiento, y la aprueban el dueño y Gestión de la Calidad.
      </div>
    )
  }
  const brechas = Array.isArray(ficha.brechas) ? (ficha.brechas as string[]) : []
  return (
    <div className="grid gap-2" data-caracterizacion>
      <DesplegarTodo />
      {typeof ficha.estado_hoy === 'string' && (
        <Campo titulo="Cómo se hace hoy" iso="" clave="estado_hoy" inicial={ficha.estado_hoy as string}><p className="max-w-[72ch] text-[14px] leading-relaxed">{ficha.estado_hoy}</p><Fuente texto={f.estado_hoy} /></Campo>
      )}
      {(typeof ficha.dueno === 'string' || editable) && <Campo titulo="Dueño del proceso" iso="4.4.1 e)" clave="dueno" inicial={(ficha.dueno as string) ?? ''}><Valor v={ficha.dueno} /><Fuente texto={f.dueno} /></Campo>}
      {CAMPOS_CARACTERIZACION.filter((c) => c.clave !== 'indicadores').map((c) => {
        if (c.clave === 'actividades') {
          if (Array.isArray(act)) return <Campo key={c.clave} titulo={c.titulo} iso={c.iso} clave="actividades.hacer" inicial={act.join('\n')} ayuda="Un renglón por actividad."><Valor v={act} /><Fuente texto={f[c.clave]} /></Campo>
          const fases = act || editable ? (['planificar', 'hacer', 'verificar', 'actuar'] as const) : []
          return (
            <Campo key={c.clave} titulo="Actividades · ciclo PHVA" iso={c.iso}>
              {fases.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {fases.map((k) => (
                    <Campo key={k} titulo={k[0].toUpperCase() + k.slice(1)} iso="" clave={`actividades.${k}`} inicial={(act?.[k] ?? []).join('\n')} ayuda="Un renglón por actividad.">
                      <div className="rounded-lg border border-[var(--borde)] p-2.5 text-[12.5px]"><Valor v={act?.[k]} /></div>
                    </Campo>
                  ))}
                </div>
              ) : <Valor v={null} />}
              <Fuente texto={f[c.clave]} />
            </Campo>
          )
        }
        const v = ficha[c.clave]
        const inicial = Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n') : typeof v === 'string' ? v : ''
        const lista = !['objetivo', 'alcance', 'evaluacion', 'mejora'].includes(c.clave)
        return <Campo key={c.clave} titulo={c.titulo} iso={c.iso} clave={c.clave} inicial={inicial} ayuda={lista ? 'Un renglón por elemento.' : undefined}><Valor v={v} /><Fuente texto={f[c.clave]} /></Campo>
      })}
      {brechas.length > 0 && (
        <section className="grid gap-1.5 rounded-xl bg-acento-50 p-3">
          <h3 className="font-mono text-[11px] uppercase tracking-wider text-acento-700">Brechas encontradas en la revisión</h3>
          <ul className="grid list-disc gap-1 pl-5 text-[13.5px]">{brechas.map((b, i) => <li key={i}>{b}</li>)}</ul>
        </section>
      )}
    </div>
  )
}

function CampoVista({ titulo, iso, vacio, children }: { titulo: string; iso: string; vacio?: boolean; children: ReactNode }) {
  return (
    <details className={`group/campo rounded-xl border ${vacio ? 'border-oro-400 bg-oro-50' : 'border-[var(--borde)] bg-white'}`} data-seccion-caracterizacion data-vacio={vacio ? '' : undefined}>
      <summary className="flex cursor-pointer list-none items-baseline gap-2 py-2.5 pl-3 pr-28 font-mono text-[11px] uppercase tracking-wider text-marca-600 marker:hidden [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="inline-block transition group-open/campo:rotate-90">›</span>
        <span>{titulo}</span>
        {iso && <span className="normal-case tracking-normal text-marca-400">ISO {iso}</span>}
        {vacio && <span className="rounded-full bg-oro-200 px-2 py-0.5 font-sans text-[10.5px] font-semibold normal-case tracking-normal text-oro-900">Falta</span>}
      </summary>
      <div className="grid gap-1.5 px-3 pb-3">{children}</div>
    </details>
  )
}

function Indicadores({ ficha, refProceso, editable }: { ficha: Ficha; refProceso: string; editable: boolean }) {
  const xs = ficha.indicadores ?? []
  const inicial = xs.map((i) => [i.nombre, i.formula ?? '', i.meta ?? '', i.frecuencia ?? ''].join(' | ')).join('\n')
  if (editable) {
    return (
      <div className="p-5">
        <EditorCampo refProceso={refProceso} clave="indicadores" titulo="Indicadores" inicial={inicial} ayuda="Un indicador por renglón: nombre | fórmula | meta | frecuencia.">
          <TablaIndicadores xs={xs} />
        </EditorCampo>
      </div>
    )
  }
  return <TablaIndicadores xs={xs} />
}

function TablaIndicadores({ xs }: { xs: NonNullable<Ficha['indicadores']> }) {
  if (!xs.length) return <p className="p-5 text-sm text-marca-500">Sin indicadores definidos. Se definen con el dueño del proceso: fórmula, meta y frecuencia.</p>
  return (
    <div className="overflow-x-auto p-5">
      <table className="w-full text-[13px]">
        <thead><tr className="text-left font-mono text-[10.5px] uppercase tracking-wider text-marca-500"><th className="py-2 pr-3">Indicador</th><th className="pr-3">Fórmula</th><th className="pr-3">Meta</th><th>Frecuencia</th></tr></thead>
        <tbody>{xs.map((i, k) => (
          <tr key={k} className="border-t border-[var(--borde)]"><td className="py-2 pr-3">{i.nombre}{i.fuente && <span className="block text-[11px] text-marca-500">↳ {i.fuente}</span>}</td><td className="pr-3 text-marca-500">{i.formula ?? 'por definir'}</td><td className="pr-3 text-marca-500">{i.meta ?? 'por definir'}</td><td className="text-marca-500">{i.frecuencia ?? 'por definir'}</td></tr>
        ))}</tbody>
      </table>
    </div>
  )
}

const TEXTO_CAMPO = (v: unknown): string => {
  if (v == null) return ''
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : [x.nombre, x.formula, x.meta, x.frecuencia].filter(Boolean).join(' · ') || JSON.stringify(x))).join('\n')
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k}: ${TEXTO_CAMPO(x)}`).join('\n')
  return String(v)
}

/** Qué cambia la propuesta frente a la vigente: cada campo distinto, con lo quitado y lo agregado. La vigente no se borra. */
function CambiosCaracterizacion({ antes, despues, vAntes, vDespues }: { antes: Ficha; despues: Ficha; vAntes: number | null; vDespues: number }) {
  const claves = ['estado_hoy', 'dueno', ...CAMPOS_CARACTERIZACION.map((c) => c.clave), 'brechas']
  const titulo = (k: string) => CAMPOS_CARACTERIZACION.find((c) => c.clave === k)?.titulo ?? ({ estado_hoy: 'Cómo se hace hoy', dueno: 'Dueño del proceso', brechas: 'Brechas' } as Record<string, string>)[k] ?? k
  const cambios = claves.map((k) => ({ k, a: TEXTO_CAMPO(antes[k]), d: TEXTO_CAMPO(despues[k]) })).filter((x) => x.a !== x.d)
  return (
    <div className="mt-2 grid gap-2" data-cambios-caracterizacion>
      <div className="rounded-xl bg-[#e8f0fa] px-4 py-2.5 text-[13px] text-[#2c5d9c]">
        Comparando {vAntes ? <b>v{vAntes} (vigente)</b> : 'la caracterización vacía'} → <b>v{vDespues} (propuesta)</b>. {cambios.length} campo(s) cambian.
      </div>
      {cambios.map((c) => (
        <div key={c.k} className="overflow-hidden rounded-xl border border-[var(--borde)]">
          <div className="bg-marca-50 px-3 py-2 text-[12.5px] font-semibold">{titulo(c.k)}</div>
          <p className="whitespace-pre-wrap px-3 py-2.5 text-[13px] leading-relaxed">
            {diferencias(c.a, c.d).map((t, j) => t.t === 'igual' ? <span key={j}>{t.x}</span> : t.t === 'quitado' ? <del key={j} className="rounded bg-acento-50 px-0.5 text-acento-700">{t.x}</del> : <ins key={j} className="rounded bg-[#e6f4ec] px-0.5 text-[#1f7a4d] no-underline">{t.x}</ins>)}
          </p>
        </div>
      ))}
    </div>
  )
}

type PasoFlujo = { orden: number; nombre: string; decision: string; comentario: string | null; decidido_en: string | null }

/** Las aprobaciones de las versiones de la caracterización. */
async function AprobacionesProceso({ ids, flujos }: { ids: string[]; flujos: string[] }) {
  const supabase = await createClient()
  // Las versiones del flujo del proceso pasan por la misma ruta: sus solicitudes salen aquí también.
  const { data: vf } = flujos.length ? await supabase.schema('sgc').from('flujo_version').select('id').in('flujo_id', flujos) : { data: [] }
  const objetos = [...ids, ...(vf ?? []).map((v) => v.id)]
  const { data } = objetos.length
    ? await supabase.schema('flujo').from('solicitud').select('id, titulo, estado, creado_en, paso(orden, nombre, decision, comentario, decidido_en)').in('tipo_objeto', ['proceso', 'flujo_version']).in('objeto_id', objetos).order('creado_en', { ascending: false })
    : { data: [] }
  if (!data?.length) return <p className="p-5 text-sm text-marca-500">Sin aprobaciones todavía. Cada versión de la caracterización que se envía queda registrada aquí con sus firmas.</p>
  const ESTADO: Record<string, string> = { en_curso: 'En curso', aprobada: 'Aprobada', rechazada: 'Rechazada', devuelta: 'Devuelta', cancelada: 'Cancelada' }
  return (
    <div className="grid gap-3 p-5">
      {data.map((s) => (
        <div key={s.id} className="grid gap-2 rounded-xl border border-[var(--borde)] p-4 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{s.titulo}</b><Chip tono={s.estado === 'aprobada' ? 'ok' : s.estado === 'en_curso' ? 'sugerido' : 'sin'}>{ESTADO[s.estado] ?? s.estado}</Chip></div>
          <ol className="grid gap-1">
            {[...((s as unknown as { paso: PasoFlujo[] }).paso ?? [])].sort((a, b) => a.orden - b.orden).map((x) => (
              <li key={x.orden}>{x.orden} · {x.nombre} <span className="text-marca-500">· {x.decision}{x.decidido_en ? ` el ${x.decidido_en.slice(0, 10).split('-').reverse().join('/')}` : ''}</span>{x.comentario ? <span className="text-marca-500"> «{x.comentario}»</span> : null}</li>
            ))}
          </ol>
          {s.estado === 'en_curso' && <Link className="underline" href="/sistema/bandeja">Se decide en la Bandeja de quien aprueba</Link>}
        </div>
      ))}
    </div>
  )
}

/** La ficha de siempre: queda solo para mover, renombrar o crear subprocesos (Herramientas, quien edita). */
async function FichaCompleta({ sesion, ref_ }: { sesion: Awaited<ReturnType<typeof requerirPermiso>>; ref_: string }) {
  const ficha = await fichaProceso(sesion, ref_)
  if (!ficha) notFound()
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-PRO"
        titulo="Procesos"
        migas={[{ etiqueta: 'Mapa', href: '/sistema/nucleo/procesos' }, { etiqueta: ficha.titulo, href: `/sistema/nucleo/procesos/${ref_}` }, { etiqueta: 'Ficha completa' }]}
        pestanas={PESTANAS['NUC-PRO']}
        acciones={<Link href={`/sistema/nucleo/procesos/${ref_}`} className={BOTON_CABECERA}>← Volver al proceso</Link>}
      />
      <div className="mx-auto max-w-5xl overflow-hidden rounded-xl border border-[var(--borde)] bg-white">
        <FichaObjeto ficha={ficha} variante="pagina" />
      </div>
    </>
  )
}
