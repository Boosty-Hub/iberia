import type { FuenteTabla } from '@/lib/plataforma/tabla-servidor'

/**
 * Las tablas de Comercial (F0, 5-dic-2026): clientes, puntos de venta con su ubicación, estructura de venta, rutas,
 * catálogo de productos y visitas. Leen las vistas `comercial.v_*` con `security_invoker`: la RLS decide con quien mira
 * (Comercial ve el país; el asesor, su territorio).
 */

const DIA: Record<string, string> = { '1': 'Lunes', '2': 'Martes', '3': 'Miércoles', '4': 'Jueves', '5': 'Viernes', '6': 'Sábado', '7': 'Domingo' }
const FRECUENCIA = { semanal: 'Semanal', quincenal: 'Quincenal', mensual: 'Mensual', televenta: 'Televenta' }
const MODALIDAD = { maletin: 'Maletín (preventa)', distribuidor: 'Distribuidores', entrega_directa: 'Entrega directa' }
const GEO = { verificada: 'Verificada', propuesta: 'Propuesta', revisar: 'Revisar', sin_ubicar: 'Sin ubicar' }
const GEO_TONO = { verificada: 'verde', propuesta: 'azul', revisar: 'ambar', sin_ubicar: 'rojo' } as const
const ORIGEN = { jde: 'JD Edwards', plataforma: 'Plataforma', demo: 'Demostración', xsale: 'XSale' }

export const TABLA_COM_CLIENTES: FuenteTabla = {
  id: 'com-clientes',
  titulo: 'Clientes',
  modulo: 'COM-CLI',
  recurso: 'sistema:comercial',
  ruta: '/sistema/comercial/clientes',
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'nombre', dir: 'asc' },
  columnas: [
    { clave: 'an8', etiqueta: 'N.º JD', tipo: 'codigo', ayuda: 'Número de dirección del cliente en JD Edwards (AN8)' },
    { clave: 'nombre', etiqueta: 'Cliente', ancho: 240 },
    { clave: 'rif', etiqueta: 'RIF', tipo: 'codigo', oculta: true },
    { clave: 'canal', etiqueta: 'Canal', filtrable: true, agrupable: true, etiquetaDe: 'canal_nombre', ayuda: 'K-01 · lo decide Comercial, no viene de JD' },
    { clave: 'clase', etiqueta: 'Clase', filtrable: true, agrupable: true, ayuda: 'K-24 · define la frecuencia de visita' },
    { clave: 'condicion_pago', etiqueta: 'Condición', filtrable: true, etiquetas: { contado: 'Contado', credito: 'Crédito' } },
    { clave: 'plazo_dias', etiqueta: 'Plazo (días)', tipo: 'entero' },
    { clave: 'zonas', etiqueta: 'Zona', filtrable: true, agrupable: true },
    { clave: 'puntos', etiqueta: 'Puntos de venta', tipo: 'entero', total: true },
    {
      clave: 'ubicacion',
      etiqueta: 'Ubicación',
      tipo: 'insignia',
      filtrable: true,
      etiquetas: { completa: 'Completa', parcial: 'Parcial', sin_ubicar: 'Sin ubicar', sin_puntos: 'Sin puntos de venta' },
      tonos: { completa: 'verde', parcial: 'ambar', sin_ubicar: 'rojo', sin_puntos: 'neutro' },
    },
    { clave: 'contactos', etiqueta: 'Contactos', tipo: 'entero' },
    { clave: 'contactos_portal', etiqueta: 'Con portal', tipo: 'entero', oculta: true, ayuda: 'Contactos con acceso al portal de clientes (F4)' },
    { clave: 'ciudad', etiqueta: 'Ciudad', filtrable: true, oculta: true },
    { clave: 'lista_precio', etiqueta: 'Lista de precios', oculta: true },
    { clave: 'origen', etiqueta: 'Origen', filtrable: true, etiquetas: ORIGEN, oculta: true },
  ],
  consulta: (supabase, _ctx, select, opciones) => supabase.schema('comercial').from('v_clientes').select(select, opciones),
}

export const TABLA_COM_PUNTOS: FuenteTabla = {
  id: 'com-puntos',
  titulo: 'Puntos de venta y su ubicación',
  modulo: 'COM-CLI',
  recurso: 'sistema:comercial',
  ruta: '/sistema/comercial/clientes/ubicacion',
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'geo_estado', dir: 'desc' },
  columnas: [
    { clave: 'nombre', etiqueta: 'Punto de venta', ancho: 220 },
    { clave: 'cliente', etiqueta: 'Cliente', ancho: 200, oculta: true },
    { clave: 'direccion', etiqueta: 'Dirección', ancho: 240, envolver: true },
    { clave: 'zona', etiqueta: 'Zona', filtrable: true, agrupable: true },
    { clave: 'geo_estado', etiqueta: 'Ubicación', tipo: 'insignia', filtrable: true, agrupable: true, etiquetas: GEO, tonos: GEO_TONO, ayuda: 'Solo «Verificada» cuenta para la meta de F0 (95 %)' },
    { clave: 'geo_fuente', etiqueta: 'Fuente', filtrable: true, etiquetas: { geocodificador: 'Geocodificador', ia: 'IA', asesor: 'Asesor', gps_visita: 'GPS de la visita', manual: 'Manual' } },
    { clave: 'geo_confianza', etiqueta: 'Confianza', tipo: 'porcentaje', oculta: true },
    { clave: 'lat', etiqueta: 'Latitud', tipo: 'decimal', oculta: true },
    { clave: 'lng', etiqueta: 'Longitud', tipo: 'decimal', oculta: true },
    { clave: 'ciudad', etiqueta: 'Ciudad', filtrable: true, oculta: true },
    { clave: 'origen', etiqueta: 'Origen', filtrable: true, etiquetas: ORIGEN, oculta: true },
  ],
  consulta: (supabase, _ctx, select, opciones) => supabase.schema('comercial').from('v_puntos_venta').select(select, opciones),
}

export const TABLA_COM_ESTRUCTURA: FuenteTabla = {
  id: 'com-estructura',
  titulo: 'Estructura de venta',
  enMemoria: true,
  modulo: 'COM-CLI',
  recurso: 'sistema:comercial',
  ruta: '/sistema/comercial/clientes/estructura',
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'codigo', dir: 'asc' },
  tamano: 100,
  columnas: [
    { clave: 'codigo', etiqueta: 'Código', tipo: 'codigo' },
    { clave: 'nombre', etiqueta: 'Nombre', ancho: 220 },
    { clave: 'tipo', etiqueta: 'Nivel', tipo: 'insignia', filtrable: true, agrupable: true, etiquetas: { region: 'Región', distrito: 'Distrito', zona: 'Zona' }, tonos: { region: 'morado', distrito: 'azul', zona: 'neutro' } },
    { clave: 'modalidad', etiqueta: 'Modalidad', filtrable: true, agrupable: true, etiquetas: MODALIDAD, ayuda: 'K-02 · cómo se atiende la zona' },
    { clave: 'distrito', etiqueta: 'Distrito', filtrable: true, agrupable: true },
    { clave: 'region', etiqueta: 'Región', filtrable: true, agrupable: true, oculta: true },
    { clave: 'responsable', etiqueta: 'Atiende', ancho: 200, ayuda: 'El asesor de la zona, el gerente de territorio del distrito o el gerente de la región, hoy' },
    { clave: 'puntos', etiqueta: 'Puntos de venta en ruta', tipo: 'entero' },
    { clave: 'desde', etiqueta: 'Vigente desde', tipo: 'fecha', oculta: true },
  ],
  consulta: (supabase, _ctx, select, opciones) => supabase.schema('comercial').from('v_estructura').select(select, opciones).eq('vigente', true),
}

export const TABLA_COM_RUTAS: FuenteTabla = {
  id: 'com-rutas',
  titulo: 'Rutas de visita',
  modulo: 'COM-CLI',
  recurso: 'sistema:comercial',
  ruta: '/sistema/comercial/clientes/rutas',
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'zona', dir: 'asc' },
  tamano: 100,
  columnas: [
    { clave: 'zona', etiqueta: 'Zona', filtrable: true, agrupable: true },
    { clave: 'modalidad', etiqueta: 'Modalidad', filtrable: true, etiquetas: MODALIDAD, oculta: true },
    { clave: 'dia_semana', etiqueta: 'Día', filtrable: true, agrupable: true, etiquetas: DIA },
    { clave: 'orden', etiqueta: 'Orden', tipo: 'entero' },
    { clave: 'punto_venta', etiqueta: 'Punto de venta', ancho: 220 },
    { clave: 'cliente', etiqueta: 'Cliente', ancho: 200, oculta: true },
    { clave: 'clase', etiqueta: 'Clase', filtrable: true },
    { clave: 'frecuencia', etiqueta: 'Frecuencia', filtrable: true, agrupable: true, etiquetas: FRECUENCIA },
    { clave: 'semana_ciclo', etiqueta: 'Semana del ciclo', tipo: 'entero', ayuda: 'Quincenal: semana 1 o 2 · Mensual: semana 1 a 4' },
    { clave: 'geo_estado', etiqueta: 'Ubicación', tipo: 'insignia', filtrable: true, etiquetas: GEO, tonos: GEO_TONO },
  ],
  consulta: (supabase, _ctx, select, opciones) => supabase.schema('comercial').from('v_rutas').select(select, opciones),
}

export const TABLA_COM_ARTICULOS: FuenteTabla = {
  id: 'com-articulos',
  titulo: 'Catálogo de productos',
  modulo: 'COM-CLI',
  recurso: 'sistema:comercial',
  ruta: '/sistema/comercial/clientes/catalogo',
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'litm', dir: 'asc' },
  columnas: [
    { clave: 'litm', etiqueta: 'Código', tipo: 'codigo' },
    { clave: 'nombre', etiqueta: 'Producto', ancho: 260 },
    { clave: 'marca', etiqueta: 'Marca', filtrable: true, agrupable: true },
    { clave: 'linea', etiqueta: 'Línea', filtrable: true, agrupable: true },
    { clave: 'presentacion', etiqueta: 'Presentación' },
    { clave: 'unidad_venta', etiqueta: 'Unidad de venta', filtrable: true, etiquetas: { CJ: 'Caja' } },
    { clave: 'unidad_inventario', etiqueta: 'Unidad de inventario', filtrable: true, etiquetas: { DO: 'Docena' } },
    { clave: 'factor_venta', etiqueta: 'Docenas por caja', tipo: 'decimal' },
    { clave: 'ean', etiqueta: 'EAN', tipo: 'codigo', oculta: true },
    { clave: 'origen', etiqueta: 'Origen', filtrable: true, etiquetas: ORIGEN },
  ],
  consulta: (supabase, _ctx, select, opciones) => supabase.schema('comercial').from('v_articulos').select(select, opciones),
}

export const TABLA_COM_VISITAS: FuenteTabla = {
  id: 'com-visitas',
  titulo: 'Visitas',
  modulo: 'COM-VEN',
  recurso: 'sistema:comercial',
  ruta: '/sistema/comercial/fuerza-de-venta',
  claveFila: 'id',
  busqueda: 'busqueda',
  orden: { columna: 'fecha', dir: 'desc' },
  columnas: [
    { clave: 'fecha', etiqueta: 'Fecha', tipo: 'fecha' },
    { clave: 'asesor', etiqueta: 'Asesor', filtrable: true, agrupable: true, ancho: 180 },
    { clave: 'zona', etiqueta: 'Zona', filtrable: true, agrupable: true },
    { clave: 'punto_venta', etiqueta: 'Punto de venta', ancho: 220 },
    { clave: 'resultado', etiqueta: 'Resultado', tipo: 'insignia', filtrable: true, etiquetas: { visitado: 'Visitado', no_visitado: 'No visitado' }, tonos: { visitado: 'verde', no_visitado: 'ambar' } },
    { clave: 'motivo', etiqueta: 'Motivo', filtrable: true },
    { clave: 'minutos', etiqueta: 'Minutos', tipo: 'entero' },
    { clave: 'en_frecuencia', etiqueta: 'En frecuencia', tipo: 'insignia', filtrable: true, etiquetas: { true: 'Sí', false: 'Fuera de frecuencia' }, tonos: { true: 'neutro', false: 'ambar' } },
    { clave: 'tienda_perfecta', etiqueta: 'Tienda perfecta', tipo: 'decimal', ayuda: 'Índice de 0 a 100 con los pesos vigentes' },
    { clave: 'share_propio', etiqueta: 'Share of shelf', tipo: 'porcentaje', oculta: true },
    { clave: 'indice_precio', etiqueta: 'Índice de precio', tipo: 'decimal', oculta: true, ayuda: 'Propio ÷ competidor × 100 (más de 100 = más caro)' },
    { clave: 'distancia_m', etiqueta: 'Distancia (m)', tipo: 'entero', oculta: true },
  ],
  consulta: (supabase, _ctx, select, opciones) => supabase.schema('comercial').from('v_visitas').select(select, opciones),
}

export const FUENTES_COMERCIAL: Record<string, FuenteTabla> = {
  [TABLA_COM_CLIENTES.id]: TABLA_COM_CLIENTES,
  [TABLA_COM_PUNTOS.id]: TABLA_COM_PUNTOS,
  [TABLA_COM_ESTRUCTURA.id]: TABLA_COM_ESTRUCTURA,
  [TABLA_COM_RUTAS.id]: TABLA_COM_RUTAS,
  [TABLA_COM_ARTICULOS.id]: TABLA_COM_ARTICULOS,
  [TABLA_COM_VISITAS.id]: TABLA_COM_VISITAS,
}
