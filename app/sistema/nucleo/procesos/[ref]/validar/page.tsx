import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requerirPermiso } from '@/lib/auth'
import { leerMapa } from '@/lib/plataforma/procesos-vivos'
import { createClient } from '@/lib/supabase/server'
import { SECCIONES_VALIDACION, leerLoQueEsta, leerPreguntas, renglonesSeccion } from '@/lib/validacion/datos'
import { BOTON_CABECERA, CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { ValidacionGuiada, type SesionAbierta } from '@/components/sistema/procesos/validar-cliente'

export const metadata: Metadata = { title: 'Validar con el dueño · Procesos' }

/**
 * Validación del to-be con el dueño del proceso, presencial y grabada (4-dic-2026). Se lee lo que está, sección por
 * sección, y se conversa cómo debe quedar. El audio crudo queda en Storage; lo que salga de la sesión se aprueba
 * después en un solo paso («Aprobar cambios»).
 */
export default async function ValidarPage({ params }: PageProps<'/sistema/nucleo/procesos/[ref]/validar'>) {
  const [sesion, { ref }] = await Promise.all([requerirPermiso('sistema:procesos', 'editar'), params])
  const supabase = await createClient()
  const [mapa, loQueEsta, preguntas, { data: abiertas }, { data: cap }] = await Promise.all([
    leerMapa(supabase),
    leerLoQueEsta(supabase, ref),
    leerPreguntas(supabase, ref),
    supabase.schema('sgc').from('validacion_sesion')
      .select('id, iniciada_en, estado, participantes, validacion_parte!validacion_parte_sesion_id_fkey(count), validacion_marca(seccion, estado)')
      .eq('proceso_ref', ref).eq('creado_por', sesion.userId).in('estado', ['grabando', 'guardando']).order('iniciada_en', { ascending: false }),
    supabase.schema('ia').from('capacidad').select('nivel_actual, encendida').eq('codigo', 'NUC-PRO-IA-04').maybeSingle(),
  ])
  const p = mapa.porRef.get(ref)
  if (!p) notFound()

  const secciones = SECCIONES_VALIDACION.map((s) => ({ ...s, renglones: renglonesSeccion(loQueEsta.ficha, s.clave, loQueEsta.flujo) }))
  const iaDisponible = !!cap?.encendida && cap.nivel_actual !== 'N0'
  const iaMotivo = iaDisponible ? null : 'La IA que propone las preguntas (NUC-PRO-IA-04) todavía está apagada: se enciende desde Gobierno de la IA. Mientras tanto se usan las preguntas base y las que escribas a mano.'
  const lista: SesionAbierta[] = (abiertas ?? []).map((a) => ({
    id: a.id,
    iniciada_en: a.iniciada_en,
    iniciada_texto: new Date(a.iniciada_en).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Caracas' }),
    estado: a.estado,
    participantes: a.participantes as SesionAbierta['participantes'],
    partes: (a.validacion_parte as unknown as { count: number }[])?.[0]?.count ?? 0,
    marcas: (a.validacion_marca ?? []) as SesionAbierta['marcas'],
  }))

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-PRO"
        titulo="Procesos"
        migas={[{ etiqueta: 'Mapa', href: '/sistema/nucleo/procesos' }, { etiqueta: `${p.codigo} ${p.nombre}`, href: `/sistema/nucleo/procesos/${ref}` }, { etiqueta: 'Validar con el dueño' }]}
        acciones={<Link href={`/sistema/nucleo/procesos/${ref}?p=validaciones`} className={BOTON_CABECERA}>Sesiones grabadas</Link>}
      />
      <section className="grid gap-4 rounded-2xl border border-[var(--borde)] bg-white p-5 shadow-[var(--sombra-tarjeta)]">
        <div className="grid gap-1">
          <span className="font-mono text-[11px] uppercase tracking-wider text-marca-500">Validación del to-be · {p.codigo}{loQueEsta.version ? ` · se lee la caracterización v${loQueEsta.version}${loQueEsta.estado === 'vigente' ? ' (vigente)' : loQueEsta.estado === 'borrador' || loQueEsta.estado === 'en_revision' ? ' (propuesta)' : ''}` : ' · sin caracterización escrita'}{loQueEsta.flujoNumero ? ` y el flujo v${loQueEsta.flujoNumero}` : ''}</span>
          <h1 className="text-xl font-bold">{p.nombre}</h1>
          <p className="max-w-[80ch] text-[13.5px] text-marca-600">
            Se lee lo que está escrito, sección por sección, y se conversa con el dueño cómo debe quedar. Marca cada sección mientras avanzan: la marca guarda el minuto de la grabación para volver a oírlo. La grabación completa es el insumo para ajustar el proceso.
          </p>
        </div>
        <ValidacionGuiada
          refProceso={ref}
          titulo={`${p.codigo} ${p.nombre}`}
          dueno={p.dueno}
          secciones={secciones}
          preguntasIniciales={preguntas}
          abiertas={lista}
          iaDisponible={iaDisponible}
          iaMotivo={iaMotivo}
        />
      </section>
    </>
  )
}
