import type { Metadata } from 'next'
import Link from 'next/link'
import { puede, requerirPermiso, requerirSesion } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fechaCorta, numero } from '@/lib/plataforma/formato'
import { plazasParaAsignar } from '@/lib/plataforma/cambios'
import { leerDirectorio, leerPadron, type FilaPadron } from '@/lib/plataforma/padron'
import { veePadron } from '@/lib/plataforma/fichas/padron'
import { leerContexto } from '@/lib/plataforma/servidor'
import { TABLA_PADRON, TABLA_PERSONAS } from '@/lib/plataforma/tablas-personas'
import type { LoteTabla } from '@/lib/plataforma/tabla'
import { estaLista, type Conexion } from '@/lib/whatsapp'
import { BOTON_CABECERA, CabeceraModulo } from '@/components/sistema/ui/cabecera-modulo'
import { TablaServidor } from '@/components/sistema/ui/tabla-servidor'
import { BotonNuevaPersona } from '@/components/sistema/organizacion/boton-nueva-persona'
import { cn } from '@/lib/utils'
import { acunar, enlazarCuentas, mandarPorWhatsapp, marcarMandados, matricular, moverAPlaza, yaSeLePaso } from './acciones'

const ESTADO = 'inline-flex h-7 items-center rounded-full bg-[#eef0f3] px-2.5 text-[11.5px] font-semibold text-marca-600'

export const metadata: Metadata = { title: 'Personas · Organización y personas' }

type Atajo = { etiqueta: string; filtros: [string, string][]; cuenta: (f: FilaPadron) => boolean; tono?: string; padron?: boolean }

/** Los filtros rápidos de la maqueta (con su cuenta sobre todas las filas). Los de `padron` solo con el padrón. */
const ATAJOS: Atajo[] = [
  { etiqueta: 'Activas', filtros: [['f.activo', 'si']], cuenta: (f) => f.activo === 'si' },
  { etiqueta: 'En plaza', filtros: [['f.estructura', 'en_plaza'], ['f.estructura', 'sobre_dotacion']], cuenta: (f) => f.estructura === 'en_plaza' || f.estructura === 'sobre_dotacion' },
  { etiqueta: 'Sin plaza', filtros: [['f.estructura', 'sin_plaza']], cuenta: (f) => f.estructura === 'sin_plaza', tono: '#b7791f' },
  { etiqueta: 'Sobre la dotación', filtros: [['f.estructura', 'sobre_dotacion']], cuenta: (f) => f.estructura === 'sobre_dotacion', tono: '#d4332c' },
  { etiqueta: 'Cargo distinto al del padrón', filtros: [['f.cargo_distinto', 'si']], cuenta: (f) => f.cargo_distinto === 'si' },
  { etiqueta: 'Sin ficha de Capital Humano', filtros: [['f.origen', 'a_mano'], ['f.origen', 'muestra_repetida']], cuenta: (f) => f.origen !== 'capital_humano' },
  { etiqueta: 'Con cuenta', filtros: [['f.cuenta', 'enlace'], ['f.cuenta', 'correo']], cuenta: (f) => f.cuenta === 'enlace' || f.cuenta === 'correo', padron: true },
  { etiqueta: 'Cuenta por enlazar', filtros: [['f.cuenta', 'por_enlazar']], cuenta: (f) => f.cuenta === 'por_enlazar', tono: '#b7791f', padron: true },
  { etiqueta: 'Sin teléfono', filtros: [['f.con_telefono', 'no']], cuenta: (f) => f.activo === 'si' && f.con_telefono === 'no', padron: true },
  { etiqueta: 'Matriculadas', filtros: [['f.curso', 'pendiente'], ['f.curso', 'en_curso'], ['f.curso', 'completado']], cuenta: (f) => f.curso !== 'sin_matricula', padron: true },
  { etiqueta: 'Mandado, no ha entrado', filtros: [['f.enlace', 'sin_entrar']], cuenta: (f) => f.enlace === 'sin_entrar', padron: true },
  { etiqueta: 'Entraron al Portal planta', filtros: [['f.enlace', 'entro']], cuenta: (f) => f.enlace === 'entro', tono: '#1f8a5b', padron: true },
]

/**
 * Organización y personas › Personas (29-nov-2026, fase 2): **la única lista de personas de la plataforma**. Todas las
 * del padrón —en plaza, sin plaza, sobre la dotación— con su cargo, su unidad, su cuenta, su Portal planta y su
 * formación; la fila abre la ficha (Resumen · Cargo y plaza · Procesos · Formación · Accesos · Datos de Capital
 * Humano 🔒 · Historial). Reemplaza a «Padrón y accesos», a la vieja Organización › Personas y a Formación › Avance
 * por persona.
 *
 * Las casillas son las de siempre: con `modulo:empleados` · editar (Capital Humano) se ve todo y se trabaja en lote
 * —matricular, acuñar y mandar el enlace, marcar mandado, enlazar cuenta—; con `sistema:estructura`, el directorio
 * con la estructura, sin nada del padrón. Mover a otra plaza **propone** (estructura · editar). **El enlace es la
 * credencial**: aquí se ve su estado, nunca el token ni su huella.
 */
export default async function PersonasPage({ searchParams }: PageProps<'/sistema/nucleo/organizacion/personas'>) {
  const [base, sp] = await Promise.all([requerirSesion(), searchParams])
  const padron = veePadron(base)
  // Sin ninguna de las dos casillas, la puerta de siempre (manda a Mi día con el aviso).
  const sesion = padron || puede(base, 'sistema:estructura') ? base : await requerirPermiso('sistema:estructura')
  const ctx = await leerContexto(sp)
  const supabase = await createClient()
  const mueve = puede(sesion, 'sistema:estructura', 'editar')
  const [filas, { data: conexion }, { data: correcciones }, plazas] = await Promise.all([
    padron ? leerPadron(ctx.al) : leerDirectorio(ctx.al),
    padron ? supabase.from('ajustes_whatsapp').select('activo, id_numero, plantilla, token').eq('id', true).maybeSingle() : Promise.resolve({ data: null }),
    padron
      ? supabase.from('correcciones_padron').select('id, empleado_id, nombre, area, nombre_padron, cargo_padron, area_padron, created_at').is('resuelta_en', null).order('created_at').range(0, 199)
      : Promise.resolve({ data: [] as { id: string; empleado_id: string; nombre: string | null; area: string | null; nombre_padron: string | null; cargo_padron: string | null; area_padron: string | null; created_at: string }[] }),
    padron && mueve ? plazasParaAsignar(supabase, sesion.userId) : Promise.resolve([]),
  ])
  // Solo se pregunta si está lista; el token no sale de aquí.
  const whatsapp = estaLista(conexion as Conexion | null) && Boolean(conexion?.activo)

  // Los filtros rápidos: el que calza con la URL va marcado.
  const enUrl = Object.entries(sp)
    .filter(([k]) => k.startsWith('f.'))
    .flatMap(([k, v]) => (Array.isArray(v) ? v : [v ?? '']).map((x) => `${k}=${x}`))
    .sort()
    .join('&')
  const atajos = ATAJOS.filter((a) => padron || !a.padron).map((a) => {
    const q = new URLSearchParams(a.filtros)
    return { ...a, href: `?${q}`, n: filas.filter(a.cuenta).length, activo: a.filtros.map(([k, v]) => `${k}=${v}`).sort().join('&') === enUrl }
  })

  const lote: LoteTabla | undefined = padron
    ? {
        nombre: 'nombre',
        bloqueo: 'bloqueo',
        acciones: [
          { clave: 'matricular', etiqueta: '🎓 Matricular', principal: true, aplica: 'puede_matricular', ejecutar: matricular },
          { clave: 'acunar', etiqueta: '🔑 Acuñar enlace', aplica: 'puede_acunar', ejecutar: acunar },
          whatsapp
            ? { clave: 'mandar', etiqueta: '✉ Mandar por WhatsApp', aplica: 'puede_mandar', ejecutar: mandarPorWhatsapp, confirmar: 'Cada enlace es la credencial de esa persona. ¿Mandarlos ahora por WhatsApp?' }
            : { clave: 'mandar', etiqueta: '✉ Marcar mandados a mano', aplica: 'puede_mandar', ejecutar: marcarMandados },
          { clave: 'enlazar', etiqueta: 'Enlazar cuenta', aplica: 'por_enlazar', ejecutar: enlazarCuentas, confirmar: 'Cada ficha queda enlazada a la cuenta que coincide por el nombre: esa persona verá su Portal planta y su curso con ella. ¿Seguir?' },
          ...(mueve
            ? [
                {
                  clave: 'mover',
                  etiqueta: '⇄ Mover a una plaza… (propone)',
                  aplica: 'puede_mover',
                  propone: true,
                  pide: {
                    rotulo: 'Plaza de destino',
                    opciones: plazas,
                    conFecha: true,
                    boton: 'Proponer el movimiento',
                    nota: 'Va a tu borrador «Mis cambios» y entra cuando alguien con «Aprobar cambios» lo firme. Quien no tiene plaza entra como titular.',
                  },
                  ejecutar: moverAPlaza,
                },
              ]
            : []),
        ],
        avisos: [
          { columna: 'por_enlazar', texto: 'Con cuenta por enlazar: {n}. A esas no se les acuña enlace: se enlazan («Enlazar cuenta»).' },
          { columna: 'sin_cedula', texto: 'Sin cédula en el padrón: {n}. No se les acuña el enlace hasta que Capital Humano la mande (no se inventa una).' },
          { columna: 'sin_telefono', texto: 'Sin teléfono: {n}. Se pueden matricular y acuñar, pero no hay por dónde mandarles el enlace.', tono: 'rojo' },
        ],
      }
    : undefined

  return (
    <>
      <CabeceraModulo
        sesion={sesion}
        codigo="NUC-ORG"
        migas={[{ etiqueta: 'Personas' }]}
        cuentas={{ '/sistema/nucleo/organizacion/personas': filas.length }}
        acciones={
          <>
            {padron && (
              <span className={ESTADO} title="La conexión se configura en Formación › Recordatorios">
                {whatsapp ? 'WhatsApp encendido' : 'WhatsApp sin conectar: se manda a mano'}
              </span>
            )}
            {puede(sesion, 'modulo:recordatorios', 'editar') && (
              <Link href="/sistema/nucleo/formacion/recordatorios" className={BOTON_CABECERA}>
                El empujón
              </Link>
            )}
            <BotonNuevaPersona sesion={sesion} />
          </>
        }
        descripcion={
          padron ? (
            <>
              Las personas de Industrias Iberia, en <strong className="font-semibold text-marca-700">un solo lugar</strong>: su plaza, su cargo, su cuenta, si entra al Portal planta y cómo va en el curso.
              La fila abre la ficha; marca filas para matricular, acuñar o mandar el enlace en lote. <strong className="font-semibold text-marca-700">El enlace es la credencial</strong>: no se comparte.
              Los datos personales los lleva Capital Humano 🔒.
            </>
          ) : (
            'Las personas de Industrias Iberia con su plaza, su cargo y su unidad. La fila abre la ficha. La cuenta, el Portal planta, la formación y los datos personales los ve quien trabaja el padrón (Capital Humano).'
          )
        }
      />

      <nav aria-label="Filtros rápidos" className="mb-3 flex flex-wrap gap-1.5">
        <Link
          href="?"
          aria-current={!enUrl ? 'true' : undefined}
          className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs', !enUrl ? 'border-[#2b2a28] bg-[#2b2a28] text-white' : 'border-[var(--borde)] bg-white text-marca-700 hover:bg-marca-50')}
        >
          Todas <b className="font-semibold tabular-nums">{numero(filas.length)}</b>
        </Link>
        {atajos.map((a) => (
          <Link
            key={a.etiqueta}
            href={a.href}
            aria-current={a.activo ? 'true' : undefined}
            className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs', a.activo ? 'border-[#2b2a28] bg-[#2b2a28] text-white' : 'border-[var(--borde)] bg-white text-marca-700 hover:bg-marca-50')}
          >
            {a.tono && <span className="h-2 w-2 rounded-full" style={{ background: a.tono }} aria-hidden />}
            {a.etiqueta}
            <b className={cn('font-semibold tabular-nums', !a.activo && 'text-marca-900')}>{numero(a.n)}</b>
          </Link>
        ))}
      </nav>

      {(correcciones ?? []).length > 0 && (
        <section className="mb-3 rounded-xl border border-[#ead9b8] bg-[#fffaf0] px-3.5 py-3" data-correcciones-padron aria-labelledby="titulo-correcciones">
          <h2 id="titulo-correcciones" className="text-[13px] font-semibold text-marca-900">
            Para Capital Humano · {numero(correcciones!.length)} {correcciones!.length === 1 ? 'ficha corregida' : 'fichas corregidas'}
          </h2>
          <p className="mt-0.5 text-xs text-marca-600">
            Dijeron «No soy yo» en la lección 0 y escribieron cómo se llaman. El padrón no cambia solo: se le pasa a Capital Humano y, cuando lo corrija, vuelve con <code>importar:padron</code>.
          </p>
          <ul className="mt-2 divide-y divide-[#ead9b8]">
            {correcciones!.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2">
                <div className="min-w-56 flex-1 text-xs">
                  <p className="text-marca-600">
                    En el padrón: <span className="text-marca-800">{[c.nombre_padron, c.cargo_padron, c.area_padron].filter(Boolean).join(' · ')}</span>
                  </p>
                  <p className="text-marca-600">
                    Escribió: <strong className="text-marca-900">{[c.nombre, c.area].filter(Boolean).join(' · ')}</strong>
                  </p>
                </div>
                <span className="text-[11px] text-marca-500 tabular-nums">{fechaCorta(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date(c.created_at)))}</span>
                <Link href={`?ficha=persona:${c.empleado_id}`} scroll={false} className={BOTON_CABECERA}>
                  Ver ficha
                </Link>
                <form action={yaSeLePaso}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" className={BOTON_CABECERA}>
                    Ya se le pasó
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TablaServidor
        fuente={padron ? TABLA_PADRON : TABLA_PERSONAS}
        sp={sp}
        sesion={sesion}
        ctx={ctx}
        lote={lote}
        vacio="Nadie con estos filtros. Prueba a quitarlos, o revisa que el padrón esté cargado."
      />
      <p className="mt-3 text-[11.5px] text-marca-500">
        Esta es la única lista de personas de la plataforma: Formación, el Portal planta y Usuarios enlazan aquí con su filtro; ninguno tiene la suya.
      </p>
    </>
  )
}
