import 'server-only'
import { FAMILIAS_OFICIO } from '@/lib/adiestramiento'
import { CUENTA_PADRON, CURSO_PADRON, ENLACE_PADRON, ESTRUCTURA_PERSONA, ORIGEN_PADRON, leerDirectorio, leerPadron } from '@/lib/plataforma/padron'
import type { Columna } from '@/lib/plataforma/tabla'
import type { FuenteTabla } from '@/lib/plataforma/tabla-servidor'

/**
 * Organización y personas › Personas: **la única lista de personas de la plataforma** (29-nov-2026, fase 2). Reemplaza a
 * «Padrón y accesos», a Organización › Personas (solo quienes ocupaban plazas) y a Formación › Avance por persona.
 * Todas las del padrón —en plaza, sin plaza, sobre la dotación— con su cargo, su unidad, su cuenta, su Portal planta y
 * su formación. La fila abre la ficha de la persona.
 *
 * Son dos fuentes para la misma pantalla, según la casilla de quien mira (las casillas no cambiaron):
 *
 * - `padron` (\`modulo:empleados\` · editar, Capital Humano): todo, con las acciones en lote. Su vista solo le responde
 *   al equipo. El asistente de IA no la consulta (\`FUERA\` en lib/asistente/fuentes.ts).
 * - `personas` (\`sistema:estructura\`): el directorio con la estructura; nada de cuenta, enlace ni matrícula.
 */

const RUTA = '/sistema/nucleo/organizacion/personas'
const familias = Object.fromEntries(Object.entries(FAMILIAS_OFICIO)) as Record<string, string>

/** Las columnas de la estructura: las mismas en las dos fuentes. */
const ESTRUCTURA: Columna[] = [
  {
    clave: 'cargo',
    etiqueta: 'Cargo',
    agrupable: true,
    ancho: 190,
    ayuda: 'El de su plaza; sin plaza, el que escribe el padrón de Capital Humano',
  },
  {
    clave: 'cargo_distinto',
    etiqueta: '≠ padrón',
    tipo: 'insignia',
    filtrable: true,
    etiquetas: { si: '≠ padrón' },
    tonos: { si: 'ambar' },
    ayuda: 'El padrón de Capital Humano escribe otro cargo que el de su plaza (contando los sinónimos del catálogo). Manda la plaza; se concilia',
  },
  { clave: 'unidad', etiqueta: 'Unidad', agrupable: true, filtrable: true, ancho: 180, ayuda: 'La de su plaza; sin plaza, el área del padrón' },
  { clave: 'direccion', etiqueta: 'Dirección', filtrable: true, agrupable: true, oculta: true },
  {
    clave: 'estructura',
    etiqueta: 'En la estructura',
    tipo: 'insignia',
    filtrable: true,
    agrupable: true,
    etiquetas: ESTRUCTURA_PERSONA,
    tonos: { en_plaza: 'verde', sobre_dotacion: 'rojo', sin_plaza: 'ambar', inactiva: 'neutro' },
    ayuda: '«Sobre la dotación»: ocupa la plaza por encima de lo aprobado. «Sin plaza»: activa en el padrón sin ocupar ninguna',
  },
  { clave: 'ocupacion', etiqueta: 'Ocupación', tipo: 'insignia', filtrable: true, etiquetaDe: 'ocupacion_nombre', oculta: true, tonos: { titular: 'verde', interino: 'azul', encargado: 'azul', pasante: 'neutro', aprendiz_inces: 'neutro' } },
  { clave: 'desde', etiqueta: 'En la plaza desde', tipo: 'fecha', oculta: true },
  {
    clave: 'certeza',
    etiqueta: 'Certeza',
    tipo: 'insignia',
    filtrable: true,
    oculta: true,
    etiquetas: { exacta: 'Exacta', por_nombre_de_cargo: 'Por nombre del cargo', manual: 'Registrada a mano' },
    tonos: { exacta: 'verde', por_nombre_de_cargo: 'ambar', manual: 'azul' },
    ayuda: '«Por nombre del cargo»: la carga casó a la persona con la plaza por el texto del cargo; conviene confirmarlo',
  },
  { clave: 'cargo_padron', etiqueta: 'Cargo en el padrón', oculta: true },
  { clave: 'area', etiqueta: 'Área del padrón', filtrable: true, agrupable: true, oculta: true },
  { clave: 'plaza', etiqueta: 'Plaza', oculta: true, ancho: 200 },
  { clave: 'ver_plaza', etiqueta: 'Su plaza', tipo: 'acciones', ordenable: false, oculta: true, acciones: [{ clave: 'plaza', etiqueta: 'Ver plaza', titulo: 'Abre la ficha de su plaza', abre: 'plaza:{plaza_ref}' }] },
]

const ORIGEN: Columna = {
  clave: 'origen',
  etiqueta: 'Origen',
  tipo: 'insignia',
  filtrable: true,
  agrupable: true,
  etiquetas: ORIGEN_PADRON,
  tonos: { capital_humano: 'neutro', a_mano: 'azul', muestra_repetida: 'ambar' },
  oculta: true,
  ayuda: '«Cargada a mano»: sin ficha de Capital Humano. «Muestra repetida»: repite a una de Capital Humano; no se matricula ni se le acuña enlace: se usa la otra',
}

export const TABLA_PADRON: FuenteTabla = {
  id: 'padron',
  titulo: 'Personas',
  enMemoria: true,
  modulo: 'NUC-ORG',
  recurso: 'modulo:empleados',
  accion: 'editar',
  ruta: RUTA,
  claveFila: 'id',
  ficha: { tipo: 'persona', columna: 'id' },
  busqueda: 'busqueda',
  orden: { columna: 'nombre', dir: 'asc' },
  columnas: [
    { clave: 'nombre', etiqueta: 'Persona', ancho: 200 },
    { clave: 'ficha', etiqueta: 'Ficha', tipo: 'codigo', ayuda: 'Número de ficha de Capital Humano; sin número, se cargó a mano' },
    ORIGEN,
    ...ESTRUCTURA,
    {
      clave: 'cuenta',
      etiqueta: 'Cuenta',
      tipo: 'insignia',
      filtrable: true,
      agrupable: true,
      etiquetas: CUENTA_PADRON,
      tonos: { enlace: 'verde', correo: 'verde', por_enlazar: 'ambar', sin_cuenta: 'neutro' },
      ayuda: '«Por enlazar»: ya tiene una cuenta (la de su correo) que coincide por el nombre; se enlaza en vez de acuñarle otra',
    },
    { clave: 'cuenta_email', etiqueta: 'Correo de la cuenta', oculta: true },
    {
      clave: 'enlace',
      etiqueta: 'Portal planta',
      tipo: 'insignia',
      filtrable: true,
      agrupable: true,
      etiquetas: ENLACE_PADRON,
      tonos: { sin_acunar: 'neutro', acunado: 'azul', sin_entrar: 'rojo', entro: 'verde', caducado: 'ambar' },
      ayuda: 'Su enlace personal al Portal planta. «Mandado · no ha entrado» es el dato que más dice: significa que no le llegó, no que no quiera',
    },
    { clave: 'entradas', etiqueta: 'Entradas', tipo: 'entero', oculta: true, ayuda: 'Veces que entró con su enlace' },
    {
      clave: 'curso',
      etiqueta: 'Formación',
      tipo: 'insignia',
      filtrable: true,
      agrupable: true,
      etiquetas: CURSO_PADRON,
      tonos: { sin_matricula: 'neutro', pendiente: 'azul', en_curso: 'ambar', completado: 'verde' },
      ayuda: 'El curso de Ajito. El avance lección por lección está en su ficha, pestaña Formación',
    },
    { clave: 'lecciones_hechas', etiqueta: 'Lecciones', tipo: 'entero', ayuda: 'Completadas, de 9' },
    { clave: 'nivel', etiqueta: 'Nivel', filtrable: true, agrupable: true, oculta: true },
    { clave: 'familia', etiqueta: 'Oficio', filtrable: true, agrupable: true, etiquetaDe: 'familia_nombre', etiquetas: familias, oculta: true },
    { clave: 'telefono', etiqueta: 'Teléfono', oculta: true, ayuda: 'Sin número no hay por dónde mandarle el enlace' },
    { clave: 'con_telefono', etiqueta: 'Con teléfono', filtrable: true, etiquetas: { si: 'Sí', no: 'Falta' }, oculta: true },
    { clave: 'mandado_el', etiqueta: 'Enlace mandado el', tipo: 'fecha', oculta: true },
    { clave: 'caduca_el', etiqueta: 'Enlace caduca el', tipo: 'fecha', oculta: true, ayuda: 'El enlace vale 120 días desde que se acuña' },
    { clave: 'correcciones', etiqueta: '«No soy yo»', tipo: 'entero', total: true, oculta: true, ayuda: '«No soy yo» en la lección 0, sin pasar todavía a Capital Humano' },
    { clave: 'con_correccion', etiqueta: 'Con corrección', filtrable: true, etiquetas: { si: 'Sí', no: 'No' }, oculta: true },
    { clave: 'activo', etiqueta: 'Activa', filtrable: true, etiquetas: { si: 'Activa', no: 'Inactiva' }, oculta: true },
  ],
  leer: (_supabase, ctx) => leerPadron(ctx.al),
  // No se usa (la fuente se arma en `leer`), pero describe de dónde sale.
  consulta: (supabase, _ctx, select, o) => supabase.from('padron_estado').select(select, o?.count ? { count: o.count } : undefined),
}

export const TABLA_PERSONAS: FuenteTabla = {
  id: 'personas',
  titulo: 'Personas',
  enMemoria: true,
  modulo: 'NUC-ORG',
  recurso: 'sistema:estructura',
  ruta: RUTA,
  claveFila: 'id',
  ficha: { tipo: 'persona', columna: 'id' },
  busqueda: 'busqueda',
  orden: { columna: 'nombre', dir: 'asc' },
  columnas: [
    { clave: 'nombre', etiqueta: 'Persona', ancho: 200 },
    { clave: 'ficha', etiqueta: 'Ficha', tipo: 'codigo', ayuda: 'Número de ficha de Capital Humano' },
    ORIGEN,
    ...ESTRUCTURA.map((c) => (['ocupacion', 'desde', 'certeza', 'direccion'].includes(c.clave) ? { ...c, oculta: false } : c)),
  ],
  leer: (supabase, ctx) => leerDirectorio(ctx.al, supabase),
  consulta: (supabase, _ctx, select, o) => supabase.from('empleados').select(select, o?.count ? { count: o.count } : undefined),
}
