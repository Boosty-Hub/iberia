import 'server-only'
import { puede, type Sesion } from '@/lib/auth'
import { FAMILIAS_OFICIO, type FamiliaOficio } from '@/lib/adiestramiento'
import { NIVELES_EMPLEADO } from '@/lib/canal'
import { legible } from '@/lib/certificado'
import { cruzarPadron } from '@/lib/padron-cuentas'
import {
  acunarEnlacesDe,
  enlazarCuentaPropuesta,
  marcarEnlacesMandadosDe,
  mandarEnlacesDe,
  matricularFichas,
  resolverCorreccionPadron,
} from '@/lib/padron-acciones'
import type { AccionFicha, DatoFicha, ResultadoAccionFicha, SeccionFicha, TonoFicha } from '@/lib/plataforma/ficha-tipos'
import type { EntradaAccionFicha } from '@/lib/plataforma/fichas/acciones'
import { fechaHora, fechaLarga, numero } from '@/lib/plataforma/formato'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { nombrePersona, proponer } from '@/lib/plataforma/cambios'
import { comoSeLee } from '@/lib/telefono'
import { estaLista, type Conexion } from '@/lib/whatsapp'

/**
 * Las pestañas del padrón en la ficha de la persona (desde el 29-nov-2026, Organización y personas): **Formación** (su
 * matrícula, lección por lección, y su certificado; antes vivía también en Formación › Avance por persona), **Accesos**
 * (lo que era «Padrón y accesos»: su cuenta, si entra al Portal planta, su enlace personal, sus entradas y sus «No soy
 * yo») y **Datos de Capital Humano 🔒** (la pestaña «Padrón» de antes: lo que dice Capital Humano, editable por
 * propuesta, y el egreso). Solo existen para quien tiene `modulo:empleados` · editar —las vistas que leen solo le
 * responden al equipo—: sin el permiso, la pestaña no se esconde, no llega. Quien administra cuentas
 * (`modulo:usuarios`) ve además el rol y el estado de la cuenta y los cambia aquí: Usuarios ya no lista a la gente de
 * Iberia.
 *
 * Del enlace sale el estado, nunca el token, su huella ni el mensaje que lo
 * lleva en claro.
 */

type Cliente = Awaited<ReturnType<typeof createClient>>

export function veePadron(sesion: Sesion): boolean {
  return puede(sesion, 'modulo:empleados', 'editar')
}

const ESTADO_CURSO: Record<string, { etiqueta: string; tono: TonoFicha }> = {
  pendiente: { etiqueta: 'Sin empezar', tono: 'azul' },
  en_curso: { etiqueta: 'En curso', tono: 'ambar' },
  completado: { etiqueta: 'Terminó', tono: 'verde' },
}

export type SeccionesPadron = { resumen: DatoFicha[]; formacion: SeccionFicha; accesos: SeccionFicha; ch: SeccionFicha }

export async function seccionesPadron(supabase: Cliente, sesion: Sesion, id: string): Promise<SeccionesPadron | null> {
  if (!veePadron(sesion)) return null
  const [{ data: p }, { data: accesos }, { data: correcciones }, { data: conexion }, cruces, { data: areas }, { data: ultima }, { data: egreso }, cuenta] = await Promise.all([
    supabase.from('padron_estado').select('*').eq('id', id).maybeSingle(),
    // Columnas elegidas a mano: ni la huella ni `mensaje`, que lleva el enlace en claro.
    supabase.from('accesos_estado').select('id, motivo, canal, enviado_en, expira_en, usado_en, ultimo_uso, usos, created_at, vigente').eq('empleado_id', id).order('created_at', { ascending: false }).range(0, 19),
    supabase.from('correcciones_padron').select('id, nombre, area, nombre_padron, cargo_padron, area_padron, created_at, resuelta_en').eq('empleado_id', id).order('created_at', { ascending: false }).range(0, 19),
    supabase.from('ajustes_whatsapp').select('activo, id_numero, plantilla, token').eq('id', true).maybeSingle(),
    cruzarPadron(supabase),
    supabase.from('areas').select('id, nombre').order('nombre').range(0, 299),
    supabase.rpc('versiones_empleado', { p_id: id }).limit(1),
    supabase.from('empleados').select('fecha_egreso').eq('id', id).maybeSingle(),
    datosDeCuenta(supabase, sesion, id),
  ])
  if (!p) return null
  const ingreso = (ultima ?? [])[0]?.fecha_ingreso ?? null
  // Cada dato del padrón se corrige por propuesta (`org.editar_persona`): entra cuando otra persona aprueba el lote, y la
  // versión anterior queda en «Versiones».
  const ed = (campo: string, control: 'texto' | 'opciones' | 'fecha', valor: string, opciones?: { valor: string; etiqueta: string }[], ayuda?: string) =>
    p.activo ? { editar: { accion: `padron.editar.${campo}`, control, valor, opciones, conFecha: true, ayuda: ayuda ?? 'Se propone y entra cuando se aprueba el lote; la versión anterior queda en «Versiones».' } } : {}
  const opc = (r: Record<string, string>) => Object.entries(r).map(([valor, etiqueta]) => ({ valor, etiqueta }))
  const whatsapp = estaLista(conexion as Conexion | null) && Boolean(conexion?.activo)
  const duplicada = cruces.duplicadas.get(id) ?? null
  const propuesta = !p.cuenta_email ? (cruces.propuestas.get(id) ?? null) : null
  const activa = Boolean(p.activo)
  const marcable = activa && !duplicada
  const familia = (p.familia_oficio ?? 'generico') as FamiliaOficio
  const pendientes = (correcciones ?? []).filter((c) => !c.resuelta_en)

  // ── Padrón ─────────────────────────────────────────────────────────────────
  const padron: SeccionFicha = {
    clave: 'ch',
    etiqueta: 'Datos de Capital Humano',
    candado: true,
    bloques: [
      ...(duplicada
        ? [{ tipo: 'texto' as const, tono: 'ambar' as const, texto: `Ficha de muestra repetida: la de Capital Humano es «${duplicada.nombre}», ficha ${duplicada.ficha}. No se matricula ni se le acuña enlace: se usa aquella.` }]
        : []),
      {
        tipo: 'datos',
        titulo: 'Lo que dice el padrón de Capital Humano',
        filas: [
          { etiqueta: 'Nombre', valor: p.nombre_completo ?? '—', ...ed('nombre_completo', 'texto', p.nombre_completo ?? '') },
          { etiqueta: 'Ficha', valor: p.ficha ?? 'Cargada a mano (sin número)', mono: Boolean(p.ficha), ...ed('ficha', 'texto', p.ficha ?? '') },
          { etiqueta: 'Cédula', valor: p.cedula ?? 'No la trae el listado', ...ed('cedula', 'texto', p.cedula ?? '', undefined, 'Con sus números (V12345678). No queda en el lote que ve quien aprueba.') },
          { etiqueta: 'Cargo', valor: p.cargo ? legible(p.cargo) : '—', ...ed('cargo', 'texto', p.cargo ?? '', undefined, 'Como lo escribe Capital Humano. La plaza que ocupa se cambia en Organización.') },
          {
            etiqueta: 'Área',
            valor: p.area_nombre ?? 'Sin área asignada',
            ...ed('area_id', 'opciones', p.area_id ?? '', [{ valor: '', etiqueta: 'Sin área' }, ...(areas ?? []).map((a) => ({ valor: a.id, etiqueta: a.nombre }))]),
          },
          { etiqueta: 'Nivel', valor: (NIVELES_EMPLEADO as Record<string, string>)[p.nivel ?? ''] ?? p.nivel ?? '—', ...ed('nivel', 'opciones', p.nivel ?? '', opc(NIVELES_EMPLEADO)) },
          { etiqueta: 'Oficio (para el curso)', valor: FAMILIAS_OFICIO[familia] ?? familia, ...ed('familia_oficio', 'opciones', familia, opc(FAMILIAS_OFICIO)) },
          {
            etiqueta: 'Nómina',
            valor: p.tipo_nomina === 'diaria' ? 'Diaria' : p.tipo_nomina === 'mensual' ? 'Mensual' : '—',
            ...ed('tipo_nomina', 'opciones', p.tipo_nomina ?? 'mensual', [
              { valor: 'mensual', etiqueta: 'Mensual' },
              { valor: 'diaria', etiqueta: 'Diaria' },
            ]),
          },
          {
            etiqueta: 'Sede',
            valor: p.sede ?? '—',
            ...ed('sede', 'opciones', p.sede ?? '', [
              { valor: '', etiqueta: 'Sin sede' },
              { valor: 'caracas', etiqueta: 'Caracas' },
              { valor: 'cagua', etiqueta: 'Cagua' },
              { valor: 'campo', etiqueta: 'Campo' },
            ]),
          },
          { etiqueta: 'Teléfono', valor: comoSeLee(p.telefono) ?? p.telefono ?? 'Falta: sin número no hay por dónde mandarle el enlace', ...ed('telefono', 'texto', p.telefono ?? '') },
          { etiqueta: 'Correo', valor: p.email ?? '—', ...ed('email', 'texto', p.email ?? '') },
          { etiqueta: 'Ingreso', valor: ingreso ? fechaLarga(ingreso) : '—', ...ed('fecha_ingreso', 'fecha', ingreso ?? '') },
          { etiqueta: 'Estado', valor: activa ? (egreso?.fecha_egreso ? `Activa · egresa el ${fechaLarga(egreso.fecha_egreso)}` : 'Activa') : egreso?.fecha_egreso ? `Egresó el ${fechaLarga(egreso.fecha_egreso)}` : 'Inactiva' },
        ],
      },
      ...(activa && !egreso?.fecha_egreso
        ? [
            {
              tipo: 'acciones' as const,
              acciones: [
                {
                  accion: 'padron.egreso',
                  etiqueta: 'Dar egreso',
                  tono: 'peligro' as const,
                  motivo: 'obligatorio' as const,
                  rotuloMotivo: 'Motivo del egreso (solo lo ve quien trabaja el padrón)',
                  conFecha: true,
                  rotuloFecha: 'Deja de trabajar desde',
                  confirmar: 'Desde esa fecha deja de ocupar sus plazas (quedan en su trayectoria) y queda inactiva: sin enlace ni directorio. Entra cuando otra persona apruebe el lote.',
                },
              ],
            },
          ]
        : []),
      {
        tipo: 'texto' as const,
        texto: 'Los datos del padrón se corrigen aquí por propuesta: entran cuando otra persona aprueba el lote, con la fecha que se elija, y la versión anterior queda en «Versiones».',
      },
      {
        tipo: 'pasos',
        titulo: 'Correcciones de «No soy yo»',
        pasos: (correcciones ?? []).map((c, i) => ({
          orden: (correcciones ?? []).length - i,
          nombre: `Escribió: ${[c.nombre, c.area].filter(Boolean).join(' · ')}`,
          quien: `En el padrón: ${[c.nombre_padron, c.cargo_padron, c.area_padron].filter(Boolean).join(' · ')}`,
          estado: c.resuelta_en ? 'Pasada a Capital Humano' : 'Por pasar',
          tono: (c.resuelta_en ? 'neutro' : 'ambar') as TonoFicha,
          en: c.created_at,
          acciones: c.resuelta_en ? [] : [{ accion: 'padron.correccion', param: c.id, etiqueta: 'Ya se le pasó', confirmar: 'Sale de la lista. El padrón no cambia aquí: lo corrige Capital Humano y vuelve con importar:padron.' }],
        })),
      },
    ],
  }
  // Las correcciones de «No soy yo» se ven en Accesos (donde la maqueta las pone), no con los datos.
  const bloqueCorrecciones = padron.bloques.pop()

  // ── Accesos ────────────────────────────────────────────────────────────────
  const vivo = (accesos ?? []).find((a) => a.vigente)
  const sinMandar = (accesos ?? []).some((a) => a.vigente && !a.enviado_en && a.motivo === 'curso')
  const cuentaTexto = p.cuenta_email
    ? p.cuenta_email.endsWith('@iberia.local')
      ? 'La de su enlace (nació al acuñarlo)'
      : `Con su correo: ${p.cuenta_email}`
    : propuesta
      ? `Sin enlazar. Ya tiene una cuenta que coincide: ${propuesta.email}`
      : 'Sin cuenta: acuñar el enlace se la crea'
  const accionesAcceso: AccionFicha[] = [
    ...(marcable && propuesta
      ? [{ accion: 'padron.enlazar', etiqueta: `Enlazar con ${propuesta.email}`, tono: 'principal' as const, confirmar: `La ficha queda enlazada a la cuenta ${propuesta.email}: esa persona verá su canal y su curso con ella. Confírmalo solo si es la misma persona.` }]
      : []),
    ...(marcable && !propuesta && !vivo && p.cedula ? [{ accion: 'padron.acunar', etiqueta: 'Acuñar su enlace', tono: 'principal' as const, confirmar: 'El enlace es su credencial: vale 120 días y entra sin clave. Se guarda solo su huella.' }] : []),
    ...(marcable && sinMandar
      ? whatsapp
        ? [{ accion: 'padron.mandar', etiqueta: 'Mandárselo por WhatsApp', confirmar: '¿Mandarle ahora su enlace por WhatsApp?' }]
        : [{ accion: 'padron.marcar', etiqueta: 'Ya se lo mandé a mano' }]
      : []),
  ]
  const estadoEnlace = vivo ? (!vivo.enviado_en ? 'Acuñado, sin mandar' : (vivo.usos ?? 0) === 0 ? 'Mandado · no ha entrado' : 'Ya entró') : (accesos ?? []).length ? 'Caducado' : 'Sin acuñar'
  const accesosSeccion: SeccionFicha = {
    clave: 'accesos',
    etiqueta: 'Accesos',
    n: pendientes.length || undefined,
    bloques: [
      {
        tipo: 'texto',
        tono: 'morado',
        texto: 'Esto era «Padrón y accesos»: una sola lista de personas (Organización y personas › Personas) y, por persona, aquí, su cuenta, si entra al Portal planta y su enlace.',
      },
      {
        tipo: 'datos',
        titulo: 'Su cuenta',
        filas: [
          { etiqueta: 'Cuenta', valor: cuentaTexto },
          ...(cuenta?.filas ?? []),
          { etiqueta: 'Puede entrar al Portal planta', valor: cuenta?.portal ?? (p.cuenta_email ? 'Según el rol de su cuenta' : 'No: sin cuenta (acuñar el enlace se la crea, con el rol Personal de planta)') },
          { etiqueta: '«No soy yo»', valor: (correcciones ?? []).length ? `${numero((correcciones ?? []).length)} (${numero(pendientes.length)} por pasar a Capital Humano)` : 'Ninguno' },
        ],
      },
      ...(cuenta?.acciones.length ? [{ tipo: 'acciones' as const, titulo: 'La cuenta', acciones: cuenta.acciones }] : []),
      ...((correcciones ?? []).length && bloqueCorrecciones ? [bloqueCorrecciones] : []),
      {
        tipo: 'cifras',
        titulo: 'Su enlace personal',
        cifras: vivo
          ? [
              { etiqueta: 'Estado', valor: !vivo.enviado_en ? 'Acuñado, sin mandar' : (vivo.usos ?? 0) === 0 ? 'Mandado · no ha entrado' : 'Ya entró', tono: !vivo.enviado_en ? 'azul' : (vivo.usos ?? 0) === 0 ? 'rojo' : 'verde' },
              { etiqueta: 'Entradas', valor: numero(vivo.usos ?? 0), detalle: vivo.ultimo_uso ? `la última, ${fechaHora(vivo.ultimo_uso)}` : null },
              { etiqueta: 'Mandado', valor: vivo.enviado_en ? fechaLarga(diaCaracas(vivo.enviado_en)) : '—', detalle: vivo.enviado_en ? (vivo.canal === 'manual' ? 'a mano' : 'por WhatsApp') : null },
              { etiqueta: 'Caduca', valor: fechaLarga(diaCaracas(vivo.expira_en)), detalle: '120 días desde que se acuñó' },
            ]
          : [{ etiqueta: 'Estado', valor: (accesos ?? []).length ? 'Caducado' : 'Sin acuñar', tono: (accesos ?? []).length ? 'ambar' : 'neutro', detalle: !p.cedula ? 'sin cédula no se acuña' : null }],
        sello: 'El enlace es la credencial: aquí se ve su estado, nunca el enlace (ni su huella).',
      },
      ...(accionesAcceso.length ? [{ tipo: 'acciones' as const, acciones: accionesAcceso }] : []),
      ...((accesos ?? []).length > 1
        ? [
            {
              tipo: 'pasos' as const,
              titulo: 'Enlaces acuñados',
              pasos: (accesos ?? []).map((a, i) => ({
                orden: (accesos ?? []).length - i,
                nombre: `Acuñado el ${fechaLarga(diaCaracas(a.created_at))}`,
                quien: `${numero(a.usos ?? 0)} entrada${a.usos === 1 ? '' : 's'} · caduca el ${fechaLarga(diaCaracas(a.expira_en))}`,
                estado: a.vigente ? 'Vigente' : 'Caducado',
                tono: (a.vigente ? 'verde' : 'neutro') as TonoFicha,
              })),
            },
          ]
        : []),
    ],
  }

  // ── Formación ──────────────────────────────────────────────────────────────
  let formacion: SeccionFicha
  if (!p.matricula_id) {
    formacion = {
      clave: 'formacion',
      etiqueta: 'Formación',
      bloques: [
        { tipo: 'texto', texto: 'Sin matrícula en el curso de Ajito.' },
        ...(marcable ? [{ tipo: 'acciones' as const, acciones: [{ accion: 'padron.matricular', etiqueta: 'Matricularla', tono: 'principal' as const }] }] : []),
      ],
    }
  } else {
    const [{ data: avances }, { data: lecciones }, { data: certificado }] = await Promise.all([
      supabase.from('avances').select('leccion_id, estado, completada_en, iniciada_en').eq('matricula_id', p.matricula_id).range(0, 49),
      supabase.from('lecciones').select('id, numero, titulo, activa').order('numero').range(0, 49),
      supabase.from('certificados').select('codigo, emitido_en, entregado_en').eq('matricula_id', p.matricula_id).maybeSingle(),
    ])
    const deLeccion = new Map((avances ?? []).map((a) => [a.leccion_id, a]))
    const estado = ESTADO_CURSO[p.estado_matricula ?? 'pendiente'] ?? ESTADO_CURSO.pendiente
    formacion = {
      clave: 'formacion',
      etiqueta: 'Formación',
      n: Number(p.lecciones_hechas ?? 0),
      bloques: [
        {
          tipo: 'cifras',
          cifras: [
            { etiqueta: 'Curso', valor: estado.etiqueta, tono: estado.tono },
            { etiqueta: 'Lecciones', valor: `${numero(Number(p.lecciones_hechas ?? 0))} de ${numero((lecciones ?? []).filter((l) => l.activa).length)}` },
            { etiqueta: 'Último toque', valor: p.ultimo_toque ? fechaLarga(diaCaracas(p.ultimo_toque)) : 'Nunca' },
            { etiqueta: 'Certificado', valor: certificado?.codigo ?? '—', detalle: certificado ? (certificado.entregado_en ? `entregado el ${fechaLarga(diaCaracas(certificado.entregado_en))}` : 'por entregar en mano') : null },
          ],
        },
        {
          tipo: 'pasos',
          titulo: 'Lección por lección',
          pasos: (lecciones ?? [])
            .filter((l) => l.activa)
            .map((l) => {
              const a = deLeccion.get(l.id)
              return {
                orden: l.numero,
                nombre: l.titulo,
                estado: !a ? 'Sin empezar' : a.estado === 'completada' ? 'Terminada' : 'Empezada',
                tono: (!a ? 'neutro' : a.estado === 'completada' ? 'verde' : 'ambar') as TonoFicha,
                en: a?.completada_en ?? a?.iniciada_en ?? null,
              }
            }),
        },
        { tipo: 'texto', texto: 'Lo que respondió a Ajito no sale aquí: lo leen su autor y el equipo de Boosty, nadie de su trabajo.' },
      ],
    }
  }

  const curso = p.matricula_id ? (ESTADO_CURSO[p.estado_matricula ?? 'pendiente'] ?? ESTADO_CURSO.pendiente).etiqueta : 'Sin matrícula'
  const resumen: DatoFicha[] = [
    { etiqueta: 'Cuenta', valor: p.cuenta_email ? (p.cuenta_email.endsWith('@iberia.local') ? 'La de su enlace' : 'Con su correo') : propuesta ? 'Por enlazar (ya tiene una que coincide)' : 'Sin cuenta' },
    { etiqueta: 'Portal planta', valor: `${estadoEnlace}${vivo ? ` · ${numero(vivo.usos ?? 0)} entrada${vivo.usos === 1 ? '' : 's'}` : ''}` },
    { etiqueta: 'Formación', valor: p.matricula_id ? `Curso de Ajito · ${curso.toLowerCase()} · ${numero(Number(p.lecciones_hechas ?? 0))} de 9 lecciones` : 'Sin matrícula' },
  ]
  return { resumen, formacion, accesos: accesosSeccion, ch: padron }
}

/**
 * La cuenta de la persona para quien administra cuentas (`modulo:usuarios`): su correo, su rol, si está activa y si
 * su rol entra al Portal planta, con los botones para cambiarlos. Los perfiles solo los lee el nivel administrador
 * (RLS de `profiles`): para cualquier otro, null.
 */
async function datosDeCuenta(supabase: Cliente, sesion: Sesion, id: string): Promise<{ filas: DatoFicha[]; acciones: AccionFicha[]; portal: string | null } | null> {
  if (!puede(sesion, 'modulo:usuarios')) return null
  const { data: e } = await supabase.from('empleados').select('perfil_id').eq('id', id).maybeSingle()
  if (!e?.perfil_id) return null
  const [{ data: perfil }, { data: roles }] = await Promise.all([
    supabase.from('profiles').select('id, email, activo, rol_id, roles(nombre, nivel)').eq('id', e.perfil_id).maybeSingle(),
    supabase.from('roles').select('id, nombre, nivel').order('sistema', { ascending: false }).order('nombre').range(0, 99),
  ])
  if (!perfil) return null
  const rol = perfil.roles as { nombre: string; nivel: string } | null
  const { data: canal } = perfil.rol_id
    ? await supabase.from('rol_permisos').select('ver').eq('rol_id', perfil.rol_id).eq('recurso', 'modulo:canal').maybeSingle()
    : { data: null }
  const portal = rol?.nivel === 'admin' || canal?.ver ? 'Sí, por su rol' : 'No: su rol no tiene el Portal planta'
  const edita = puede(sesion, 'modulo:usuarios', 'editar') && perfil.id !== sesion.userId
  const NIVEL: Record<string, string> = { admin: 'Administración', consultor: 'Consultoría', lector: 'Lectura' }
  return {
    portal,
    filas: [
      {
        etiqueta: 'Rol',
        valor: rol?.nombre ?? '—',
        ...(edita
          ? {
              editar: {
                accion: 'cuenta.rol',
                control: 'opciones' as const,
                valor: perfil.rol_id ?? '',
                opciones: (roles ?? []).map((r) => ({ valor: r.id, etiqueta: `${r.nombre} · ${NIVEL[r.nivel] ?? r.nivel}` })),
                ayuda: 'Lo que cada rol puede ver y hacer se decide en Administración › Roles y permisos.',
              },
            }
          : {}),
      },
      { etiqueta: 'Estado de la cuenta', valor: perfil.activo ? 'Activa' : 'Desactivada: no entra' },
    ],
    acciones: edita
      ? [
          perfil.activo
            ? { accion: 'cuenta.activo', etiqueta: 'Desactivar la cuenta', tono: 'peligro' as const, confirmar: 'Deja de entrar a la plataforma y al Portal planta; la cuenta y su rastro se conservan.' }
            : { accion: 'cuenta.activo', etiqueta: 'Reactivar la cuenta' },
          { accion: 'cuenta.desenlazar', etiqueta: 'Quitar el enlace con esta ficha', confirmar: 'La cuenta deja de colgar de esta ficha (para corregir un enlace equivocado). La ficha y su curso se quedan.' },
        ]
      : [],
  }
}

/**
 * Accesos para quien administra cuentas sin trabajar el padrón: solo la cuenta (sin enlace ni matrícula, que viven en
 * vistas del equipo).
 */
export async function accesosSinPadron(supabase: Cliente, sesion: Sesion, e: { id: string; perfil_id: string | null }): Promise<SeccionFicha[]> {
  const cuenta = await datosDeCuenta(supabase, sesion, e.id)
  if (!cuenta) return []
  return [
    {
      clave: 'accesos',
      etiqueta: 'Accesos',
      bloques: [
        { tipo: 'datos', titulo: 'Su cuenta', filas: [...cuenta.filas, { etiqueta: 'Puede entrar al Portal planta', valor: cuenta.portal ?? '—' }] },
        ...(cuenta.acciones.length ? [{ tipo: 'acciones' as const, acciones: cuenta.acciones }] : []),
        { tipo: 'texto', texto: 'El enlace personal, las entradas y la matrícula los ve quien trabaja el padrón (Capital Humano).' },
      ],
    },
  ]
}

/** Las acciones `cuenta.*` de la ficha de la persona (rol, activar, desenlazar): las de Administración › Usuarios. */
export async function manejarCuenta(sesion: Sesion, id: string, accion: string, e: EntradaAccionFicha): Promise<ResultadoAccionFicha> {
  if (!puede(sesion, 'modulo:usuarios', 'editar')) return { error: 'Tu rol no administra cuentas.' }
  const supabase = await createClient()
  const { data: emp } = await supabase.from('empleados').select('perfil_id').eq('id', id).maybeSingle()
  const perfil = emp?.perfil_id
  if (!perfil) return { error: 'Esta persona no tiene una cuenta enlazada.' }
  if (perfil === sesion.userId) return { error: 'Tu propia cuenta se cambia desde otra cuenta administradora.' }
  if (accion === 'cuenta.rol') {
    const { data: rol } = await supabase.from('roles').select('id, nombre').eq('id', e.valor ?? '').maybeSingle()
    if (!rol) return { error: 'Elige un rol que exista.' }
    const { error } = await supabase.from('profiles').update({ rol_id: rol.id }).eq('id', perfil)
    if (error) return { error: 'No se pudo cambiar el rol.' }
    revalidatePath('/sistema/administracion/usuarios')
    return { ok: `Rol cambiado a ${rol.nombre}.` }
  }
  if (accion === 'cuenta.activo') {
    const { data: actual } = await supabase.from('profiles').select('activo').eq('id', perfil).maybeSingle()
    if (!actual) return { error: 'No se encontró la cuenta.' }
    const { error } = await supabase.from('profiles').update({ activo: !actual.activo }).eq('id', perfil)
    if (error) return { error: 'No se pudo cambiar el estado de la cuenta.' }
    revalidatePath('/sistema/administracion/usuarios')
    return { ok: actual.activo ? 'Cuenta desactivada.' : 'Cuenta reactivada.' }
  }
  if (accion === 'cuenta.desenlazar') {
    // Como «Quitar» en Usuarios: con la clave de servicio, porque el trigger de columnas de `empleados` no deja cambiar
    // la cuenta desde una sesión.
    const { error } = await createAdminClient().from('empleados').update({ perfil_id: null }).eq('id', id)
    if (error) return { error: 'No se pudo quitar el enlace.' }
    revalidatePath('/sistema/administracion/usuarios')
    revalidatePath('/sistema/nucleo/organizacion/personas')
    return { ok: 'La cuenta ya no cuelga de esta ficha.' }
  }
  return { error: 'Acción no válida.' }
}

const diaCaracas = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso)) : null

/** Las acciones `padron.*` de la ficha de la persona. Cada una pide su permiso otra vez. */
const CAMPO_EDITABLE: Record<string, string> = {
  nombre_completo: 'nombre',
  ficha: 'ficha',
  cedula: 'cédula',
  cargo: 'cargo del padrón',
  area_id: 'área',
  nivel: 'nivel',
  familia_oficio: 'oficio',
  tipo_nomina: 'nómina',
  sede: 'sede',
  telefono: 'teléfono',
  email: 'correo',
  fecha_ingreso: 'fecha de ingreso',
}
// Lo que no se escribe en la descripción del lote (la lee quien aprueba): se dice que cambia, no el valor.
const SENSIBLE = new Set(['cedula', 'telefono', 'email', 'fecha_ingreso', 'tipo_nomina'])

export async function manejarPadron(sesion: Sesion, id: string, accion: string, e: EntradaAccionFicha): Promise<ResultadoAccionFicha> {
  if (!veePadron(sesion)) return { error: 'Tu rol no trabaja el padrón.' }
  if (accion.startsWith('padron.editar.')) {
    const campo = accion.slice('padron.editar.'.length)
    if (!CAMPO_EDITABLE[campo]) return { error: 'Ese dato del padrón no se edita aquí.' }
    const supabase = await createClient()
    const valor = (e.valor ?? '').trim()
    const nombre = await nombrePersona(supabase, id)
    return proponer(
      supabase,
      'editar_persona',
      { p_id: id },
      `${nombre}: ${CAMPO_EDITABLE[campo]} ${SENSIBLE.has(campo) ? '(dato del padrón, actualizado)' : `→ ${valor || '—'}`}`,
      { parche: { [campo]: valor }, objeto: 'persona', ref: id }
    )
  }
  if (accion === 'padron.egreso') {
    const motivo = (e.motivo ?? '').trim()
    if (motivo.length < 3) return { error: 'Escribe el motivo del egreso.' }
    const supabase = await createClient()
    const fecha = e.fecha ?? ''
    return proponer(
      supabase,
      'egreso_persona',
      { p_id: id, p_motivo: motivo, ...(fecha ? { p_fecha: fecha } : {}) },
      `Egreso de ${await nombrePersona(supabase, id)}${fecha ? ` desde el ${fechaLarga(fecha)} (o la fecha del lote, si es después)` : ''}: termina sus ocupaciones y queda inactiva`,
      { objeto: 'persona', ref: id }
    )
  }
  switch (accion) {
    case 'padron.matricular':
      return matricularFichas([id])
    case 'padron.acunar':
      return acunarEnlacesDe([id])
    case 'padron.mandar':
      return mandarEnlacesDe([id])
    case 'padron.marcar':
      return marcarEnlacesMandadosDe([id])
    case 'padron.enlazar':
      return enlazarCuentaPropuesta(id)
    case 'padron.correccion': {
      if (!e.param) return { error: 'Falta la corrección.' }
      // La corrección tiene que ser de esta persona.
      const supabase = await createClient()
      const { data } = await supabase.from('correcciones_padron').select('id').eq('id', e.param).eq('empleado_id', id).maybeSingle()
      if (!data) return { error: 'Esa corrección no es de esta persona.' }
      return resolverCorreccionPadron(e.param)
    }
  }
  return { error: 'Acción no válida.' }
}
