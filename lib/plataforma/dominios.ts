/**
 * El mapa de la plataforma: 12 dominios en el riel, sus módulos (que salen de
 * `control.modulo`: **el plan es dato**) y las pestañas de cada módulo.
 *
 * Sin `'use client'` ni `'use server'`: lo usan el riel (navegador) y las
 * páginas (servidor). Un módulo nuevo en la base aparece solo, en el dominio que
 * diga su campo `dominio`; aquí solo se declara lo que es interfaz: el icono, el
 * orden de los dominios y las pestañas de los módulos que ya tienen pantallas.
 */

export type EstadoModulo = 'operando' | 'en_construccion' | 'planificado' | 'pausado'

export type ModuloPlan = {
  codigo: string
  nombre: string
  dominio: string
  fase: string | null
  estado: EstadoModulo
  ruta: string | null
  recurso: string | null
  descripcion: string | null
  orden: number
  /** Lo que exige `recurso` para salir en el menú (por defecto, ver). */
  accion?: 'ver' | 'crear' | 'editar'
}

export type ClaveDominio =
  | 'inicio'
  | 'direccion'
  | 'comercial'
  | 'finanzas'
  | 'abastecimiento'
  | 'logistica'
  | 'planta'
  | 'organizacion'
  | 'procesos'
  | 'sst'
  | 'programa'
  | 'datos'
  | 'administracion'

export type Dominio = { clave: ClaveDominio; nombre: string; corto: string; separadoAntes?: boolean }

/** El orden del riel. «Datos» y «Administración» van aparte, abajo de una línea. */
export const DOMINIOS: Dominio[] = [
  { clave: 'inicio', nombre: 'Mi día', corto: 'Mi día' },
  { clave: 'direccion', nombre: 'Dirección', corto: 'Dirección' },
  { clave: 'comercial', nombre: 'Comercial', corto: 'Comercial' },
  { clave: 'finanzas', nombre: 'Finanzas', corto: 'Finanzas' },
  { clave: 'abastecimiento', nombre: 'Abastecimiento', corto: 'Abastec.' },
  { clave: 'logistica', nombre: 'Logística', corto: 'Logística' },
  { clave: 'planta', nombre: 'Planta', corto: 'Planta' },
  // Organización y personas (29-nov-2026, encargo del dueño): la estructura y la gente en un solo módulo (NUC-ORG), con
  // Formación al lado. «Procesos» queda solo, y «Seguridad y salud» nace planificado.
  { clave: 'organizacion', nombre: 'Organización y personas', corto: 'Organización' },
  { clave: 'procesos', nombre: 'Procesos', corto: 'Procesos' },
  { clave: 'sst', nombre: 'Seguridad y salud', corto: 'Seg. y salud' },
  { clave: 'programa', nombre: 'Programa', corto: 'Programa' },
  { clave: 'datos', nombre: 'Datos', corto: 'Datos', separadoAntes: true },
  { clave: 'administracion', nombre: 'Administración', corto: 'Admin.' },
]

/** El campo `dominio` de la base → el dominio del riel. */
const POR_DOMINIO: Record<string, ClaveDominio> = {
  'Dirección': 'direccion',
  'Comercial': 'comercial',
  'Finanzas': 'finanzas',
  'Abastecimiento': 'abastecimiento',
  'Logística de salida': 'logistica',
  'Operaciones de planta': 'planta',
  'Calidad e inocuidad': 'planta',
  'Organización y personas': 'organizacion',
  'Procesos': 'procesos',
  'Seguridad y salud': 'sst',
  'Programa': 'programa',
  'Datos y espejo de JD': 'datos',
  'Gestión y soporte': 'administracion',
  'Administración': 'administracion',
  // Los nombres de antes de la migración `organizacion_y_personas_menu` (por si una base todavía no la tiene).
  'Personas y seguridad': 'sst',
  'Núcleo transversal': 'procesos',
}

/**
 * Los que no siguen a su campo `dominio`: los de administrar la plataforma y los de la gente. Repite lo que dice la base
 * desde la migración `organizacion_y_personas_menu`, para que el menú no dependa de que esté aplicada.
 */
const POR_CODIGO: Record<string, ClaveDominio> = {
  'NUC-IDN': 'administracion',
  'NUC-FLU': 'administracion',
  'NUC-CFG': 'administracion',
  'NUC-AUD': 'administracion',
  'NUC-GIA': 'administracion',
  'NUC-IA': 'administracion',
  'NUC-NOT': 'administracion',
  'NUC-CAN': 'administracion',
  'ADM-JDE': 'administracion',
  'NUC-ORG': 'organizacion',
  'NUC-FOR': 'organizacion',
  'PER-TAL': 'organizacion',
  'PER-ADM': 'organizacion',
}

/**
 * Módulos del plan que se funden en otro como pestañas «Planificado» (29-nov-2026): Talento y Administración de
 * personal viven en Organización y personas, sobre la misma lista de gente. No salen en la columna como módulos.
 */
export const FUNDIDOS: Record<string, string> = { 'PER-TAL': 'NUC-ORG', 'PER-ADM': 'NUC-ORG' }

/** Si un dominio nuevo aparece en la base sin estar arriba, decide el prefijo. */
const POR_PREFIJO: Record<string, ClaveDominio> = {
  DIR: 'direccion',
  COM: 'comercial',
  FIN: 'finanzas',
  ABA: 'abastecimiento',
  LOG: 'logistica',
  OPE: 'planta',
  CAL: 'planta',
  PER: 'sst',
  NUC: 'procesos',
  PRG: 'programa',
  DAT: 'datos',
  GES: 'administracion',
}

export function dominioDe(m: Pick<ModuloPlan, 'codigo' | 'dominio'>): ClaveDominio {
  return POR_CODIGO[m.codigo] ?? POR_DOMINIO[m.dominio] ?? POR_PREFIJO[m.codigo.slice(0, 3)] ?? 'organizacion'
}

/** El subgrupo dentro de la columna, cuando un dominio junta dos de la base. */
export function grupoDe(m: Pick<ModuloPlan, 'codigo' | 'dominio'>): string {
  if (POR_CODIGO[m.codigo] === 'administracion') return 'Plataforma'
  // NUC-ORG y NUC-FOR van juntos (en una base sin la migración, cada uno traería su dominio viejo).
  if (POR_CODIGO[m.codigo] === 'organizacion') return 'Organización y personas'
  return m.dominio
}

/**
 * «Mi día» no es un módulo del plan: es la portada de cada quien. Va con una
 * entrada propia para que el riel lo trate igual que a los demás.
 * La Bandeja dejó de ser una entrada aparte en la columna (4-dic-2026, Gabriel): es una pestaña de Mi día
 * (`PESTANAS['MI-DIA']`), y por ella `/sistema/bandeja` sigue marcando Mi día en el riel y en la columna.
 */
export const MODULOS_MI_DIA: ModuloPlan[] = [
  { codigo: 'MI-DIA', nombre: 'Mi día', dominio: 'Mi día', fase: null, estado: 'operando', ruta: '/sistema', recurso: null, descripcion: null, orden: -2 },
]

/**
 * Módulos que reúnen pantallas con casillas distintas: salen en el menú si la
 * sesión tiene su `recurso` **o** alguna de estas (ver). PRG-PLN junta Consumos
 * (`modulo:programa`) y el Calendario (`modulo:calendario`); PRG-LEV, las
 * entrevistas y el expediente (`modulo:archivos`). La raíz de cada uno manda a
 * la primera pestaña que la sesión puede abrir.
 */
export const RECURSOS_ALTERNOS: Record<string, string[]> = {
  'COM-CLI': ['sistema:comercial-config'],
  'PRG-PLN': ['modulo:calendario'],
  'PRG-LEV': ['modulo:archivos'],
  // La Biblioteca: el programa, el calendario, el expediente o alguna sección del informe («informe:*»).
  'PRG-BIB': ['modulo:calendario', 'modulo:archivos', 'informe:*'],
}

/**
 * El asistente de IA de cada quien (plan del 26-nov-2026): va en Mi día, porque
 * es personal y se usa todos los días. Sale con `sistema:asistente` · ver. Su
 * administración es NUC-IA, en Administración.
 */
export const MODULO_ASISTENTE: ModuloPlan = {
  codigo: 'MI-ASI',
  nombre: 'Asistente de IA',
  dominio: 'Mi día',
  fase: null,
  estado: 'operando',
  ruta: '/sistema/asistente',
  recurso: 'sistema:asistente',
  descripcion: 'Tu chat de IA dentro de la plataforma: conversa, analiza Excel, genera documentos y tableros.',
  orden: 0,
}

/**
 * Mis archivos (26-nov-2026, pedido de Gabriel): las carpetas de cada quien, personales y compartidas, como un
 * SharePoint chico. Va en Mi día, junto al asistente, que las cita con «/». Sale con `sistema:archivos` · ver.
 */
export const MODULO_ARCHIVOS: ModuloPlan = {
  codigo: 'MI-ARC',
  nombre: 'Mis archivos',
  dominio: 'Mi día',
  fase: null,
  estado: 'operando',
  ruta: '/sistema/archivos',
  recurso: 'sistema:archivos',
  descripcion: 'Tus carpetas y archivos, y lo que otros te compartieron. El asistente los usa con «/».',
  orden: 1,
}

/**
 * El mapa de la base de JD Edwards (3-dic-2026): qué tablas hay, qué guardan, su esquema y de qué depende cada una,
 * leído del catálogo del AS400 en solo lectura. Insumo para diseñar el espejo. Sale con `sistema:jde-mapa` · ver.
 */
export const MODULO_MAPA_JDE: ModuloPlan = {
  codigo: 'ADM-JDE',
  nombre: 'Mapa de JD Edwards',
  dominio: 'Administración',
  fase: null,
  estado: 'en_construccion',
  ruta: '/sistema/administracion/jde',
  recurso: 'sistema:jde-mapa',
  descripcion: 'Las tablas de JD Edwards, qué guarda cada una, su esquema y sus dependencias. Solo lectura.',
  orden: 90,
}

/** Los módulos que declara la interfaz y no la base: se suman a los del plan. */
// «Padrón y accesos» (PER-PAD) fue un módulo de interfaz hasta el 29-nov-2026: lo reemplazaron Organización y personas ›
// Personas (la lista única) y la ficha de la persona (Accesos, Datos de Capital Humano 🔒).
export const MODULOS_INTERFAZ: ModuloPlan[] = [...MODULOS_MI_DIA, MODULO_ASISTENTE, MODULO_ARCHIVOS, MODULO_MAPA_JDE]

export const ESTADO_MODULO: Record<EstadoModulo, { etiqueta: string; color: string }> = {
  operando: { etiqueta: 'Operando', color: '#1f8a5b' },
  en_construccion: { etiqueta: 'En construcción', color: '#b7791f' },
  planificado: { etiqueta: 'Planificado', color: '#c4c9d0' },
  pausado: { etiqueta: 'En pausa', color: '#8d8785' },
}

/** Pestaña de un módulo: una ruta de verdad. `recurso` = lo que exige su página. */
export type Pestana = {
  etiqueta: string
  href: string
  recurso?: string
  accion?: 'ver' | 'crear' | 'editar'
  /** Otra casilla que también abre la pestaña (la lista de Personas: la estructura o el padrón). */
  alternos?: { recurso: string; accion?: 'ver' | 'crear' | 'editar' }[]
  /** Planificada: va al final, separada y en gris (29-nov-2026: Talento y Administración de personal). */
  plan?: boolean
  /**
   * Las vistas de la pestaña, cada una con su ruta y su casilla (Plazas y dotación, Formación). La pestaña sale si
   * alguna se puede abrir y lleva a la primera que se pueda; dentro, una barra segmentada pasa de una a otra.
   */
  sub?: Pestana[]
  /** El nombre de la propia pestaña en esa barra («Plazas», «Curso de Ajito»). */
  etiquetaSub?: string
}

/**
 * Las pestañas de los módulos que ya tienen pantallas. La anatomía común
 * (Resumen · Explorar · Ficha · Lienzo · Bandeja · Configuración · Historial · IA)
 * se va llenando por bloques; aquí solo va lo que existe.
 */
/**
 * Las pestañas planificadas de Organización y personas (Talento y Administración de personal). El texto de cada una lo
 * pinta `/sistema/nucleo/organizacion/plan/[clave]`.
 */
export const PLANIFICADAS_ORG: { clave: string; etiqueta: string; modulo: 'PER-TAL' | 'PER-ADM'; texto: string; incluye: string[] }[] = [
  {
    clave: 'ingreso',
    etiqueta: 'Ingreso e inducción',
    modulo: 'PER-TAL',
    texto:
      'Del sí de la requisición al primer día: selección, documentos, firma, inducción (incluida la de Seguridad y salud) y alta en la plaza. Al terminar, la persona aparece en Personas ya ocupando su plaza; no se crea en otro lado.',
    incluye: ['Candidatos y selección por requisición', 'Lista de ingreso con documentos (los personales, en el perímetro de Capital Humano 🔒)', 'Inducción por cargo, según el plan de formación', 'Alta en la plaza: propone el movimiento'],
  },
  {
    clave: 'desempeno',
    etiqueta: 'Desempeño y competencias',
    modulo: 'PER-TAL',
    texto: 'Evaluaciones por ciclo y competencias por cargo, que salen de la descripción del cargo (sección Competencias).',
    incluye: ['Ciclos de evaluación y responsables', 'Competencias heredadas del cargo', 'Resultado en la ficha de la persona (pestaña nueva)'],
  },
  {
    clave: 'solicitudes',
    etiqueta: 'Solicitudes y asistencia',
    modulo: 'PER-ADM',
    texto: 'Vacaciones, permisos, constancias y asistencia. La persona las pide desde el Portal planta; aquí se aprueban.',
    incluye: ['Solicitudes desde el Portal planta', 'Aprobación por el jefe de la plaza «reporta a»', 'Asistencia por turno (si se conecta el reloj)'],
  },
  {
    clave: 'egreso',
    etiqueta: 'Egreso',
    modulo: 'PER-TAL',
    texto: 'Salida ordenada: fecha, motivo, entrega, cierre de la cuenta y del enlace personal, y la plaza queda vacante.',
    incluye: ['Motivo y fecha (hoy ya se propone desde la ficha: «Dar egreso»)', 'Cierra cuenta, acceso al Portal planta y enlace en el mismo paso', 'La plaza queda vacante (o se cierra por escenario)'],
  },
  {
    clave: 'nomina',
    etiqueta: 'Nómina 🔒',
    modulo: 'PER-ADM',
    texto: 'Perímetro: sin IA, solo con la casilla de nómina y con cada lectura registrada. Vive en JD Edwards; aquí solo se espeja lo necesario.',
    incluye: ['Espejo de conceptos y períodos (DAT-CNX)', 'Costo por plaza hacia Costos 🔒', 'Sin datos personales fuera del perímetro'],
  },
]

export const PESTANAS: Record<string, Pestana[]> = {
  'MI-DIA': [
    { etiqueta: 'Mi día', href: '/sistema' },
    { etiqueta: 'Bandeja', href: '/sistema/bandeja' },
    { etiqueta: 'Tareas', href: '/sistema/tareas' },
    { etiqueta: 'Agenda', href: '/sistema/agenda' },
    { etiqueta: 'Notificaciones', href: '/sistema/notificaciones' },
  ],
  // Organización y personas (29-nov-2026, maqueta `plataforma/propuestas/organizacion-y-personas.html`): un solo módulo
  // para la estructura y la gente. Las casillas son las de siempre; Personas se abre con la estructura o con el padrón.
  'NUC-ORG': [
    { etiqueta: 'Resumen', href: '/sistema/nucleo/organizacion/resumen', recurso: 'sistema:estructura' },
    { etiqueta: 'Organigrama', href: '/sistema/nucleo/organizacion', recurso: 'sistema:estructura' },
    {
      etiqueta: 'Personas',
      href: '/sistema/nucleo/organizacion/personas',
      recurso: 'sistema:estructura',
      alternos: [{ recurso: 'modulo:empleados', accion: 'editar' }],
    },
    // Cargos (fase 3, 30-nov-2026): el catálogo con su ficha (descripción, plazas, procesos…) y la bandeja «Por confirmar»
    // (vínculos cargo ↔ proceso y carriles de flujo sugeridos).
    {
      etiqueta: 'Cargos',
      etiquetaSub: 'Catálogo',
      href: '/sistema/nucleo/organizacion/cargos',
      recurso: 'sistema:estructura',
      sub: [{ etiqueta: 'Por confirmar', href: '/sistema/nucleo/organizacion/cargos/por-confirmar', recurso: 'sistema:estructura' }],
    },
    // Plazas y dotación (fase 4): una pestaña con la tabla, el árbol de «reporta a» y el plan de dotación.
    {
      etiqueta: 'Plazas y dotación',
      etiquetaSub: 'Tabla',
      href: '/sistema/nucleo/organizacion/plazas',
      recurso: 'sistema:estructura',
      sub: [
        { etiqueta: 'Árbol de dependencias', href: '/sistema/nucleo/organizacion/plazas/arbol', recurso: 'sistema:estructura' },
        { etiqueta: 'Plan de dotación', href: '/sistema/nucleo/organizacion/dotacion', recurso: 'sistema:dotacion' },
      ],
    },
    { etiqueta: 'Costos 🔒', href: '/sistema/nucleo/organizacion/costos', recurso: 'sistema:costos' },
    { etiqueta: 'Requisiciones', href: '/sistema/nucleo/organizacion/requisiciones', recurso: 'sistema:requisiciones', accion: 'crear' },
    // Escenarios y cambios (fase 5): los escenarios de diseño (los crea también quien edita la estructura) y el borrador
    // «Mis cambios» de quien propone (lo que era /sistema/cambios). Aprueba quien tiene «Aprobar cambios», nunca el autor.
    {
      etiqueta: 'Escenarios y cambios',
      etiquetaSub: 'Escenarios',
      href: '/sistema/nucleo/escenarios',
      recurso: 'sistema:escenarios',
      alternos: [{ recurso: 'sistema:estructura', accion: 'editar' }],
      sub: [
        {
          etiqueta: 'Mis cambios',
          href: '/sistema/nucleo/escenarios/mis-cambios',
          recurso: 'sistema:estructura',
          accion: 'editar',
          alternos: [
            { recurso: 'sistema:escenarios', accion: 'ver' },
            { recurso: 'modulo:empleados', accion: 'editar' },
            { recurso: 'sistema:costos', accion: 'editar' },
            { recurso: 'sistema:dotacion', accion: 'editar' },
            { recurso: 'sistema:procesos', accion: 'editar' },
            { recurso: 'sistema:cambios', accion: 'editar' },
          ],
        },
      ],
    },
    {
      etiqueta: 'Formación',
      etiquetaSub: 'Curso de Ajito',
      href: '/sistema/nucleo/formacion',
      recurso: 'modulo:adiestramiento',
      sub: [
        { etiqueta: 'Avance por área', href: '/sistema/nucleo/formacion/avance', recurso: 'modulo:adiestramiento' },
        { etiqueta: 'Certificados', href: '/sistema/nucleo/formacion/certificados', recurso: 'modulo:certificados' },
        { etiqueta: 'Recordatorios', href: '/sistema/nucleo/formacion/recordatorios', recurso: 'modulo:recordatorios', accion: 'editar' },
        // Qué formación pide cada cargo (30-nov-2026): lo leen la estructura, el curso o Capital Humano.
        {
          etiqueta: 'Plan por cargo',
          href: '/sistema/nucleo/formacion/plan',
          recurso: 'sistema:estructura',
          alternos: [
            { recurso: 'modulo:adiestramiento', accion: 'ver' },
            { recurso: 'modulo:empleados', accion: 'editar' },
          ],
        },
      ],
    },
    { etiqueta: 'Conciliación', href: '/sistema/nucleo/conciliacion', recurso: 'sistema:estructura' },
    { etiqueta: 'Historial', href: '/sistema/nucleo/organizacion/historial', recurso: 'sistema:auditoria' },
    // Talento (PER-TAL) y Administración de personal (PER-ADM), fundidos aquí: el plan solo lo ve quien lee la hoja
    // de ruta (o el nivel administrador), como los módulos planificados del menú.
    ...PLANIFICADAS_ORG.map((p) => ({ etiqueta: p.etiqueta, href: `/sistema/nucleo/organizacion/plan/${p.clave}`, recurso: 'modulo:programa', plan: true })),
  ],
  // Desde el 28-nov-2026 (rediseño, Gabriel): todo se desprende del mapa; sin pestañas. Lo técnico vive en
  // Herramientas del SGC (`HERRAMIENTAS_SGC`), un botón discreto de la cabecera.
  'NUC-PRO': [{ etiqueta: 'Mapa', href: '/sistema/nucleo/procesos', recurso: 'sistema:procesos' }],
  'NUC-DOC': [
    { etiqueta: 'Resumen', href: '/sistema/nucleo/documentos/resumen', recurso: 'sistema:documentos' },
    { etiqueta: 'Biblioteca', href: '/sistema/nucleo/documentos', recurso: 'sistema:documentos' },
    { etiqueta: 'Por proceso', href: '/sistema/nucleo/documentos/por-proceso', recurso: 'sistema:documentos' },
    { etiqueta: 'Conciliación', href: '/sistema/nucleo/documentos/conciliacion', recurso: 'sistema:documentos' },
    { etiqueta: 'Historial', href: '/sistema/nucleo/documentos/historial', recurso: 'sistema:auditoria' },
  ],
  'NUC-IDN': [
    { etiqueta: 'Usuarios', href: '/sistema/administracion/usuarios', recurso: 'modulo:usuarios' },
    { etiqueta: 'Roles y permisos', href: '/sistema/administracion/roles', recurso: 'modulo:roles' },
    { etiqueta: 'Portadas de Mi día', href: '/sistema/administracion/portadas', recurso: 'modulo:roles', accion: 'editar' },
  ],
  // El curso de Ajito: sus pantallas son la pestaña «Formación» de Organización y personas. Estas pestañas son para la
  // columna de quien tiene Formación sin la estructura (allí NUC-FOR es el módulo activo).
  'NUC-FOR': [
    { etiqueta: 'Resumen', href: '/sistema/nucleo/formacion', recurso: 'modulo:adiestramiento' },
    { etiqueta: 'Avance', href: '/sistema/nucleo/formacion/avance', recurso: 'modulo:adiestramiento' },
    { etiqueta: 'Certificados', href: '/sistema/nucleo/formacion/certificados', recurso: 'modulo:certificados' },
    { etiqueta: 'Recordatorios', href: '/sistema/nucleo/formacion/recordatorios', recurso: 'modulo:recordatorios', accion: 'editar' },
    { etiqueta: 'Plan por cargo', href: '/sistema/nucleo/formacion/plan', recurso: 'modulo:adiestramiento' },
  ],
  // El canal (la app de la planta): su administración. Las cifras y listas son
  // cuentas; ningún camino de aquí lee el texto de un mensaje privado.
  'NUC-CAN': [
    { etiqueta: 'Resumen', href: '/sistema/nucleo/canal', recurso: 'modulo:reportes' },
    { etiqueta: 'Publicaciones', href: '/sistema/nucleo/canal/publicaciones', recurso: 'modulo:reportes' },
    { etiqueta: 'Grupos', href: '/sistema/nucleo/canal/grupos', recurso: 'modulo:reportes' },
    { etiqueta: 'Comentarios', href: '/sistema/nucleo/canal/comentarios', recurso: 'modulo:reportes' },
    { etiqueta: 'Moderación', href: '/sistema/nucleo/canal/moderacion', recurso: 'modulo:reportes' },
    { etiqueta: 'Uso', href: '/sistema/nucleo/canal/uso', recurso: 'modulo:reportes' },
    { etiqueta: 'Secciones', href: '/sistema/nucleo/canal/secciones', recurso: 'modulo:reportes' },
  ],
  // El programa (PRG): lo que era el panel viejo, con las casillas de siempre.
  'PRG-PLN': [
    // La hoja de ruta de la plataforma: el plan como dato (fases, hitos, lo que falta y los 65 módulos).
    { etiqueta: 'Hoja de ruta', href: '/sistema/programa/hoja-de-ruta', recurso: 'modulo:programa' },
    { etiqueta: 'Módulos', href: '/sistema/programa/hoja-de-ruta/modulos', recurso: 'modulo:programa' },
    { etiqueta: 'Resumen', href: '/sistema/programa', recurso: 'modulo:programa' },
    { etiqueta: 'Consumos', href: '/sistema/programa/consumos', recurso: 'modulo:programa' },
    { etiqueta: 'Línea de tiempo', href: '/sistema/programa/linea', recurso: 'modulo:programa' },
    { etiqueta: 'Calendario', href: '/sistema/programa/calendario', recurso: 'modulo:calendario' },
    { etiqueta: 'IA', href: '/sistema/programa/ia' },
  ],
  'PRG-LEV': [
    { etiqueta: 'Resumen', href: '/sistema/programa/levantamiento', recurso: 'modulo:entrevistas' },
    { etiqueta: 'Entrevistas', href: '/sistema/programa/levantamiento/entrevistas', recurso: 'modulo:entrevistas' },
    { etiqueta: 'Archivos', href: '/sistema/programa/levantamiento/archivos', recurso: 'modulo:archivos' },
    { etiqueta: 'IA', href: '/sistema/programa/levantamiento/ia' },
  ],
  'DAT-SEM': [{ etiqueta: 'Métricas', href: '/sistema/datos/metricas', recurso: 'sistema:inicio' }],
  'FIN-TAS': [{ etiqueta: 'Tasas', href: '/sistema/finanzas/tasas', recurso: 'sistema:tasas' }],
  // Comercial · F0 (5-dic-2026): maestros, estructura de venta, rutas y catálogo. La configuración también los abre.
  'COM-CLI': [
    { etiqueta: 'Clientes', href: '/sistema/comercial/clientes', recurso: 'sistema:comercial', alternos: [{ recurso: 'sistema:comercial-config' }] },
    { etiqueta: 'Ubicación', href: '/sistema/comercial/clientes/ubicacion', recurso: 'sistema:comercial', alternos: [{ recurso: 'sistema:comercial-config' }] },
    { etiqueta: 'Estructura de venta', href: '/sistema/comercial/clientes/estructura', recurso: 'sistema:comercial', alternos: [{ recurso: 'sistema:comercial-config' }] },
    { etiqueta: 'Rutas', href: '/sistema/comercial/clientes/rutas', recurso: 'sistema:comercial', alternos: [{ recurso: 'sistema:comercial-config' }] },
    { etiqueta: 'Catálogo', href: '/sistema/comercial/clientes/catalogo', recurso: 'sistema:comercial', alternos: [{ recurso: 'sistema:comercial-config' }] },
  ],
  'COM-VEN': [{ etiqueta: 'Visitas', href: '/sistema/comercial/fuerza-de-venta', recurso: 'sistema:comercial' }],
  'MI-ARC': [
    { etiqueta: 'Mis carpetas', href: '/sistema/archivos', recurso: 'sistema:archivos' },
    { etiqueta: 'Compartido conmigo', href: '/sistema/archivos/compartido', recurso: 'sistema:archivos' },
  ],
  // Asistente de IA (26-nov-2026)
  'MI-ASI': [
    { etiqueta: 'Chats', href: '/sistema/asistente', recurso: 'sistema:asistente' },
    { etiqueta: 'Artefactos', href: '/sistema/asistente/artefactos', recurso: 'sistema:asistente' },
    { etiqueta: 'Proyectos', href: '/sistema/asistente/proyectos', recurso: 'sistema:asistente' },
    { etiqueta: 'Tareas', href: '/sistema/asistente/tareas', recurso: 'sistema:asistente' },
    { etiqueta: 'Atajos', href: '/sistema/asistente/atajos', recurso: 'sistema:asistente' },
    { etiqueta: 'Mi memoria', href: '/sistema/asistente/memoria', recurso: 'sistema:asistente' },
    { etiqueta: 'Archivos de chats', href: '/sistema/asistente/archivos', recurso: 'sistema:asistente' },
    { etiqueta: 'Conexiones', href: '/sistema/asistente/conexiones', recurso: 'sistema:asistente' },
  ],
  'NUC-IA': [
    { etiqueta: 'Resumen', href: '/sistema/administracion/asistente', recurso: 'sistema:asistente-admin' },
    { etiqueta: 'Motor y modelos', href: '/sistema/administracion/asistente/motor', recurso: 'sistema:asistente-admin' },
    { etiqueta: 'Usuarios y roles', href: '/sistema/administracion/asistente/usuarios', recurso: 'sistema:asistente-admin' },
    { etiqueta: 'Alcance', href: '/sistema/administracion/asistente/alcance', recurso: 'sistema:asistente-admin' },
    { etiqueta: 'Microsoft 365', href: '/sistema/administracion/asistente/microsoft', recurso: 'sistema:asistente-admin' },
    { etiqueta: 'Instrucciones', href: '/sistema/administracion/asistente/instrucciones', recurso: 'sistema:asistente-admin' },
    { etiqueta: 'Adopción', href: '/sistema/administracion/asistente/adopcion', recurso: 'sistema:asistente-admin' },
  ],
  // Mapa de JD Edwards (3-dic-2026): el catálogo del AS400 leído en solo lectura.
  'ADM-JDE': [
    { etiqueta: 'Resumen', href: '/sistema/administracion/jde', recurso: 'sistema:jde-mapa' },
    { etiqueta: 'Tablas', href: '/sistema/administracion/jde/tablas', recurso: 'sistema:jde-mapa' },
    { etiqueta: 'Dependencias', href: '/sistema/administracion/jde/dependencias', recurso: 'sistema:jde-mapa' },
    { etiqueta: 'Orquestaciones', href: '/sistema/administracion/jde/orquestaciones', recurso: 'sistema:jde-mapa' },
    { etiqueta: 'Para el espejo', href: '/sistema/administracion/jde/espejo', recurso: 'sistema:jde-mapa' },
  ],
  // R4 · IA visible
  'NUC-GIA': [
    { etiqueta: 'Capacidades', href: '/sistema/administracion/ia', recurso: 'sistema:ia' },
    { etiqueta: 'Actividad de la IA', href: '/sistema/administracion/ia/actividad', recurso: 'sistema:ia-actividad' },
  ],
}

/** La anatomía común, para la página de un módulo planificado. */
export const ANATOMIA: { etiqueta: string; para: string }[] = [
  { etiqueta: 'Resumen', para: 'Indicadores con su fuente y su tendencia' },
  { etiqueta: 'Explorar', para: 'La tabla: filtros, agrupar, totales y vistas' },
  { etiqueta: 'Ficha', para: 'El objeto, en el panel lateral o a página completa' },
  { etiqueta: 'Bandeja', para: 'Lo que te toca decidir en este módulo' },
  { etiqueta: 'Configuración', para: 'Lo editable sin código' },
  { etiqueta: 'Historial', para: 'Quién cambió qué y cuándo' },
  { etiqueta: 'IA', para: 'Capacidades, nivel, propuestas y su actividad' },
]

/** A dónde lleva un módulo: su ruta si ya tiene pantalla, si no su anatomía. */
export function hrefModulo(m: Pick<ModuloPlan, 'codigo' | 'ruta' | 'estado'>): string {
  return m.ruta && m.estado !== 'planificado' ? m.ruta : `/sistema/modulo/${m.codigo}`
}

/** ¿Sale de la plataforma (el panel, el canal, el informe)? */
export function esExterno(href: string): boolean {
  return !href.startsWith('/sistema')
}

/**
 * El módulo activo para una ruta: la ruta o pestaña más larga que calce. Así
 * `/sistema/nucleo/escenarios/…` es de Organización aunque no viva debajo de ella.
 */
/** Rutas que cuentan como de un módulo sin ser su pestaña: los documentos se abren dentro de Procesos (28-nov-2026). */
const RUTAS_EXTRA: Record<string, string[]> = { 'NUC-PRO': ['/sistema/nucleo/documentos'] }

/** Si dos módulos reclaman la misma ruta, gana este: Formación es pestaña de Organización y personas y también NUC-FOR. */
const PREFERIDO_EN_EMPATE = 'NUC-ORG'

/** Las rutas de una pestaña: la suya y las de sus vistas. */
export const rutasDePestana = (p: Pestana): string[] => [p.href, ...(p.sub ?? []).map((s) => s.href)]

const calzaRuta = (ruta: string, h: string) => {
  const base = h.split('?')[0]
  return ruta === base || (base !== '/sistema' && ruta.startsWith(base + '/'))
}

export function moduloDeRuta(ruta: string, modulos: ModuloPlan[]): ModuloPlan | null {
  const candidatos: [string, ModuloPlan][] = []
  for (const m of modulos) {
    const propias = [hrefModulo(m), ...(PESTANAS[m.codigo] ?? []).flatMap(rutasDePestana), ...(RUTAS_EXTRA[m.codigo] ?? [])]
    for (const h of propias) if (h.startsWith('/sistema')) candidatos.push([h.split('?')[0], m])
  }
  const calza = candidatos
    .filter(([h]) => calzaRuta(ruta, h))
    .sort((a, b) => b[0].length - a[0].length || Number(b[1].codigo === PREFERIDO_EN_EMPATE) - Number(a[1].codigo === PREFERIDO_EN_EMPATE))[0]
  return calza?.[1] ?? null
}

/** La ruta más larga que calza entre las de las pestañas (y sus vistas): la vista activa. */
export function rutaActiva(ruta: string, pestanas: Pestana[]): string | null {
  let mejor: string | null = null
  for (const p of pestanas) for (const h of rutasDePestana(p)) if (calzaRuta(ruta, h) && (!mejor || h.length > mejor.length)) mejor = h
  return mejor
}

/** La pestaña activa de un módulo para una ruta (la más larga que calce, contando sus vistas). */
export function pestanaDeRuta(ruta: string, pestanas: Pestana[]): Pestana | null {
  const h = rutaActiva(ruta, pestanas)
  return h ? (pestanas.find((p) => rutasDePestana(p).includes(h)) ?? null) : null
}

/**
 * Las pestañas que una sesión puede abrir: cada una con su casilla (o una alterna), y la que tiene vistas sale si
 * alguna se puede abrir, apuntando a la primera; `sub` queda con las vistas abiertas (la propia primero, con
 * `etiquetaSub`) solo si son dos o más. Lo usan el armazón (la columna) y la cabecera del módulo.
 */
export function pestanasPermitidas(lista: Pestana[], permite: (recurso: string, accion: 'ver' | 'crear' | 'editar') => boolean): Pestana[] {
  const abre = (p: Pestana) =>
    !p.recurso ||
    permite(p.recurso, p.accion ?? 'ver') ||
    (p.accion === 'crear' && permite(p.recurso, 'ver')) ||
    (p.alternos ?? []).some((a) => permite(a.recurso, a.accion ?? 'ver'))
  const r: Pestana[] = []
  for (const p of lista) {
    const propia = abre(p)
    const subs = (p.sub ?? []).filter(abre)
    if (!propia && !subs.length) continue
    const vistas = [...(propia ? [{ etiqueta: p.etiquetaSub ?? p.etiqueta, href: p.href }] : []), ...subs.map((s) => ({ etiqueta: s.etiqueta, href: s.href }))]
    r.push({ ...p, href: vistas[0].href, sub: vistas.length > 1 ? vistas : undefined })
  }
  return r
}

/** Lo que antes eran pestañas de Procesos: herramientas de quien administra el SGC (rediseño del 28-nov-2026). */
export const HERRAMIENTAS_SGC: (Pestana & { descripcion: string })[] = [
  { etiqueta: 'Resumen', href: '/sistema/nucleo/procesos/resumen', recurso: 'sistema:procesos', descripcion: 'Cifras del mapa y de la documentación.' },
  { etiqueta: 'Catálogo', href: '/sistema/nucleo/procesos/catalogo', recurso: 'sistema:procesos', descripcion: 'Todos los procesos en una tabla, con filtros y exportación.' },
  { etiqueta: 'Lienzo del mapa', href: '/sistema/nucleo/procesos?vista=lienzo', recurso: 'sistema:procesos', descripcion: 'El mapa en cuatro niveles como diagrama, con fecha y escenarios.' },
  { etiqueta: 'Cruce SGC ↔ mapa', href: '/sistema/nucleo/procesos/cruce', recurso: 'sistema:procesos', descripcion: 'La correspondencia entre los códigos viejos del SGC (II-XX, 2012) y el mapa 1.1–3.8.' },
  { etiqueta: 'Escenarios', href: '/sistema/nucleo/procesos/escenarios', recurso: 'sistema:escenarios', descripcion: 'Cambios al mapa en simulación, antes de aplicarlos.' },
  { etiqueta: 'Validación', href: '/sistema/nucleo/procesos/validacion', recurso: 'sistema:procesos', descripcion: 'Procesos sin dueño, sin caracterización o con datos incompletos.' },
  { etiqueta: 'Historial', href: '/sistema/nucleo/procesos/historial', recurso: 'sistema:auditoria', descripcion: 'Quién cambió qué y cuándo en los procesos.' },
  { etiqueta: 'Inventario de documentos', href: '/sistema/nucleo/documentos', recurso: 'sistema:documentos', descripcion: 'Los documentos del SGC en una tabla, con sus metadatos, filtros y exportación.' },
  { etiqueta: 'Conciliación de documentos', href: '/sistema/nucleo/documentos/conciliacion', recurso: 'sistema:documentos', descripcion: 'Documentos sin estado claro, obsoletos, códigos reutilizados y datos sensibles por decidir.' },
  { etiqueta: 'Historial de documentos', href: '/sistema/nucleo/documentos/historial', recurso: 'sistema:auditoria', descripcion: 'Quién cambió qué y cuándo en el inventario de documentos.' },
]
