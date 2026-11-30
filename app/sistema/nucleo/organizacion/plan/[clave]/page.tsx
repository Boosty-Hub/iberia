import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requerirSesion } from '@/lib/auth'
import { PLANIFICADAS_ORG } from '@/lib/plataforma/dominios'
import { modulosDelPlan } from '@/lib/plataforma/servidor'
import { CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'

export async function generateMetadata({ params }: PageProps<'/sistema/nucleo/organizacion/plan/[clave]'>): Promise<Metadata> {
  const { clave } = await params
  const p = PLANIFICADAS_ORG.find((x) => x.clave === clave)
  return { title: p ? `${p.etiqueta.replace(' 🔒', '')} · Planificado` : 'Planificado' }
}

/**
 * Una pestaña «Planificado» de Organización y personas (29-nov-2026): lo que va a hacer, sobre la misma lista de
 * personas, las plazas y los cargos de este módulo. Talento (PER-TAL) y Administración de personal (PER-ADM) se
 * funden aquí en vez de tener su propio módulo. Como la página de un módulo del plan, la abre cualquiera con sesión
 * (es el plan, no el dato); en el menú solo sale a quien lee la hoja de ruta.
 */
export default async function PlanOrganizacionPage({ params }: PageProps<'/sistema/nucleo/organizacion/plan/[clave]'>) {
  const [sesion, { clave }] = await Promise.all([requerirSesion(), params])
  const p = PLANIFICADAS_ORG.find((x) => x.clave === clave)
  if (!p) notFound()
  const modulo = (await modulosDelPlan()).find((m) => m.codigo === p.modulo)
  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        migas={[{ etiqueta: p.etiqueta.replace(' 🔒', '') }]}
        descripcion={
          <>
            <strong className="font-semibold text-marca-700">Planificado.</strong> Talento y Administración de personal se funden aquí, sobre la misma lista de personas.
          </>
        }
      />
      <section className="max-w-3xl rounded-xl border border-dashed border-[#d5d8dd] bg-white p-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef0f3] px-2 py-0.5 text-[11px] font-semibold text-marca-600">
          <span className="h-1.5 w-1.5 rounded-full bg-[#c4c9d0]" aria-hidden />
          Planificado
        </span>
        <h2 className="mt-2 text-[17px] font-bold text-marca-900">{p.etiqueta}</h2>
        <p className="mt-1 text-[13px] text-marca-600">{p.texto}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-marca-700">
          {p.incluye.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="mt-4 rounded-lg bg-[#f6f7f9] px-3 py-2 text-[12.5px] text-marca-600">
          Usa las personas de{' '}
          <Link href="/sistema/nucleo/organizacion/personas" className="font-semibold text-acento-700 hover:underline">
            Personas
          </Link>
          , las plazas y los cargos de este mismo módulo: no tendrá otra lista de gente.
        </p>
        {modulo && (
          <p className="mt-3 text-[11.5px] text-marca-400">
            Del plan: <span className="font-mono">{modulo.codigo}</span> {modulo.nombre}
            {modulo.fase ? ` · ${modulo.fase}` : ''}. {modulo.descripcion}
          </p>
        )}
      </section>
    </>
  )
}
