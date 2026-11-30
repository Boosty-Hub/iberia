import 'server-only'
import { FAMILIAS_OFICIO } from '@/lib/adiestramiento'
import type { FuenteTabla } from '@/lib/plataforma/tabla-servidor'
import { TABLA_PADRON } from '@/lib/plataforma/tablas-personas'

/**
 * Las fuentes de `TablaDatos` de Formación (la pestaña Formación de Organización y personas). Cada una lee con la
 * sesión de quien mira:
 *
 * - Avance por área y oficio: `ui.formacion_avance()`, cuentas sin nombres, con
 *   la puerta del tablero (el equipo o la casilla de Adiestramiento).
 * - Certificados: `ui.formacion_certificados()`, con la RLS de `certificados`.
 *
 * El avance por persona dejó de ser una tabla aparte el 29-nov-2026: es una columna y un filtro de Personas
 * (`TABLA_PADRON`, lib/plataforma/tablas-personas.ts) y la pestaña Formación de la ficha.
 */

const FORMACION = '/sistema/nucleo/formacion'
const opcCount = (o?: { count?: 'exact' }) => (o?.count ? { count: o.count } : undefined)
const familias = Object.fromEntries(Object.entries(FAMILIAS_OFICIO)) as Record<string, string>

export const TABLA_FORMACION_AVANCE: FuenteTabla = {
  id: 'formacion-avance',
  titulo: 'Avance por área y oficio',
  enMemoria: true,
  modulo: 'NUC-FOR',
  recurso: 'modulo:adiestramiento',
  ruta: `${FORMACION}/avance`,
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'matriculados', dir: 'desc' },
  columnas: [
    { clave: 'area', etiqueta: 'Área', filtrable: true, agrupable: true, ancho: 200 },
    { clave: 'familia', etiqueta: 'Oficio', filtrable: true, agrupable: true, etiquetas: familias, ayuda: 'Es como bifurcan los ejercicios; «General» recibe el ejercicio genérico' },
    { clave: 'matriculados', etiqueta: 'Matriculados', tipo: 'entero', total: true },
    { clave: 'sin_empezar', etiqueta: 'Sin empezar', tipo: 'entero', total: true },
    { clave: 'en_curso', etiqueta: 'En curso', tipo: 'entero', total: true },
    { clave: 'completados', etiqueta: 'Terminaron', tipo: 'entero', total: true },
    { clave: 'lecciones_promedio', etiqueta: 'Lecciones (promedio)', tipo: 'decimal', ayuda: 'Lecciones completadas por persona, en promedio' },
    { clave: 'avance', etiqueta: 'Avance', tipo: 'porcentaje', ayuda: 'Lecciones completadas sobre las que faltan para que todos terminen' },
  ],
  consulta: (supabase, _ctx, select, o) => supabase.schema('ui').rpc('formacion_avance', undefined, opcCount(o)).select(select),
}

export const TABLA_CERTIFICADOS: FuenteTabla = {
  id: 'formacion-certificados',
  titulo: 'Certificados',
  enMemoria: true,
  modulo: 'NUC-FOR',
  recurso: 'modulo:certificados',
  ruta: `${FORMACION}/certificados`,
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'emitido_en', dir: 'desc' },
  columnas: [
    { clave: 'codigo', etiqueta: 'Código', tipo: 'codigo', ayuda: 'Legible a propósito: Capital Humano lo teclea copiándolo del impreso' },
    { clave: 'nombre', etiqueta: 'Persona', ancho: 190 },
    { clave: 'ficha', etiqueta: 'Ficha', tipo: 'codigo' },
    { clave: 'cargo', etiqueta: 'Cargo', ancho: 160 },
    { clave: 'area', etiqueta: 'Área', filtrable: true, agrupable: true, ancho: 160 },
    { clave: 'emitido_en', etiqueta: 'Emitido', tipo: 'fechaHora' },
    {
      clave: 'entregado',
      etiqueta: 'Entregado en mano',
      tipo: 'insignia',
      filtrable: true,
      agrupable: true,
      etiquetas: { si: 'Entregado', no: 'Por entregar' },
      tonos: { si: 'verde', no: 'ambar' },
    },
    { clave: 'entregado_en', etiqueta: 'Entregado el', tipo: 'fechaHora', oculta: true },
  ],
  consulta: (supabase, _ctx, select, o) => supabase.schema('ui').rpc('formacion_certificados', undefined, opcCount(o)).select(select),
}

export const FUENTES_FORMACION: Record<string, FuenteTabla> = {
  [TABLA_FORMACION_AVANCE.id]: TABLA_FORMACION_AVANCE,
  [TABLA_CERTIFICADOS.id]: TABLA_CERTIFICADOS,
  [TABLA_PADRON.id]: TABLA_PADRON,
}
