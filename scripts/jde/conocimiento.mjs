/**
 * Lo que se sabe de JD Edwards EnterpriseOne 9.2 y no está en la base de Iberia: para qué sirve cada sistema
 * (módulo), qué guarda cada tabla estándar y las relaciones clásicas, explicadas en español.
 *
 * Es conocimiento público del producto (la documentación de Oracle), no datos de Iberia: por eso vive en el
 * repositorio. Lo que es de Iberia —qué tablas tienen datos, cuántas filas, sus tablas propias— sale de la
 * extracción y queda fuera del repositorio. Lo usa `armar-mapa.mjs`.
 *
 * ⚠️ La descripción oficial de cada tabla está en OL920.F9860, y el usuario de solo lectura no tiene permiso sobre
 * ella (*EXCLUDE): lo que no esté aquí sale «sin descripción de JD» hasta que se dé ese permiso.
 */

/** Sistemas (código de producto, 98/SY): nombre corto en español y para qué sirve. `area` agrupa en el mapa. */
export const SISTEMAS = {
  '00': { nombre: 'Fundación', area: 'Base del sistema', para: 'Lo que comparten todos los módulos: compañías, unidades de negocio, códigos definidos por el usuario (UDC), numeración, calendarios, monedas y tasas, lotes e impuestos.' },
  '01': { nombre: 'Libro de direcciones', area: 'Maestros', para: 'Toda persona o empresa con la que Iberia trata —clientes, proveedores, empleados, transportistas—, con un número único (AN8), sus direcciones, teléfonos, correos y contactos.' },
  '03': { nombre: 'Cuentas por cobrar', area: 'Finanzas', para: 'Versión anterior de cuentas por cobrar; en 9.2 casi todo vive en 03B.' },
  '03B': { nombre: 'Cuentas por cobrar', area: 'Finanzas', para: 'Facturas a clientes, cobros (recibos) y su aplicación, crédito y cobranza, y la historia de saldos por cliente.' },
  '04': { nombre: 'Cuentas por pagar', area: 'Finanzas', para: 'Proveedores, comprobantes (facturas de proveedor) y pagos.' },
  '05': { nombre: 'Tiempo y asistencia', area: 'Personas 🔒', para: 'Registro de horas y asistencia que alimenta la nómina.' },
  '06': { nombre: 'Nómina y empleados', area: 'Personas 🔒', para: 'Maestro de empleados y datos de nómina. Es perímetro sensible.' },
  '07': { nombre: 'Nómina', area: 'Personas 🔒', para: 'Cálculo y procesos de nómina. Es perímetro sensible.' },
  '08': { nombre: 'Recursos humanos', area: 'Personas 🔒', para: 'Puestos, historia laboral, beneficios y datos de recursos humanos. Es perímetro sensible.' },
  '09': { nombre: 'Contabilidad general', area: 'Finanzas', para: 'Plan de cuentas, asientos contables (el libro mayor) y saldos por cuenta y período. Todo lo que tiene consecuencia contable termina aquí.' },
  '10': { nombre: 'Consolidación financiera', area: 'Finanzas', para: 'Consolidación de compañías.' },
  '11': { nombre: 'Multimoneda', area: 'Finanzas', para: 'Manejo de monedas y diferencias de cambio.' },
  '12': { nombre: 'Activos fijos', area: 'Finanzas', para: 'Activos, su ubicación, saldos y depreciación.' },
  '13': { nombre: 'Mantenimiento de equipos', area: 'Planta', para: 'Equipos de planta, su estado y su mantenimiento.' },
  '14': { nombre: 'Modelos de planificación', area: 'Finanzas', para: 'Presupuestos y modelos financieros.' },
  '15': { nombre: 'Administración de inmuebles', area: 'Finanzas', para: 'Arrendamientos e inmuebles.' },
  '16': { nombre: 'Asignación de costos', area: 'Finanzas', para: 'Distribución de costos entre unidades.' },
  '18': { nombre: 'Seguridad e informes', area: 'Base del sistema', para: 'Funciones auxiliares de seguridad e informes.' },
  '30': { nombre: 'Datos de producto', area: 'Planta', para: 'Listas de materiales (fórmulas), rutas de fabricación, centros de trabajo y costos de fabricación.' },
  '31': { nombre: 'Control de planta', area: 'Planta', para: 'Órdenes de fabricación: materiales que consumen, operaciones, horas y costos de producción.' },
  '31B': { nombre: 'Bodega (vinos)', area: 'Planta', para: 'Gestión de bodega para industria de bebidas.' },
  '32': { nombre: 'Configurador', area: 'Planta', para: 'Productos configurables.' },
  '33': { nombre: 'Planificación de capacidad', area: 'Planta', para: 'Capacidad de los centros de trabajo.' },
  '34': { nombre: 'Planificación de requerimientos (MRP)', area: 'Planta', para: 'Pronósticos, plan maestro, mensajes de MRP y de dónde sale cada demanda.' },
  '37': { nombre: 'Calidad', area: 'Planta', para: 'Pruebas, especificaciones y resultados de calidad.' },
  '38': { nombre: 'Acuerdos', area: 'Abastecimiento', para: 'Acuerdos y contratos con terceros.' },
  '40': { nombre: 'Base de distribución', area: 'Comercial y abastecimiento', para: 'Reglas comunes de ventas, compras e inventario: tipos de orden y de línea, reglas de actividad, áreas de impuesto y precios avanzados.' },
  '41': { nombre: 'Inventario', area: 'Abastecimiento', para: 'Artículos, su ficha por planta, existencias por ubicación y lote, costos, precios base y el kárdex de cada movimiento.' },
  '42': { nombre: 'Ventas', area: 'Comercial', para: 'Pedidos de venta (cabecera y líneas), su historia, retenciones de crédito y la facturación.' },
  '43': { nombre: 'Compras', area: 'Abastecimiento', para: 'Órdenes de compra, recepciones y la relación proveedor–artículo.' },
  '44': { nombre: 'Contratos', area: 'Finanzas', para: 'Facturación y contratos de servicio.' },
  '45': { nombre: 'Precios avanzados', area: 'Comercial', para: 'Reglas de precio y ajustes.' },
  '46': { nombre: 'Almacén', area: 'Logística', para: 'Ubicaciones y movimientos dentro del almacén.' },
  '47': { nombre: 'Intercambio electrónico (EDI)', area: 'Integración', para: 'Documentos que entran y salen por EDI.' },
  '48': { nombre: 'Órdenes de trabajo', area: 'Planta', para: 'Órdenes de trabajo genéricas (mantenimiento, servicios).' },
  '49': { nombre: 'Transporte', area: 'Logística', para: 'Envíos, cargas, rutas, transportistas y el seguimiento del despacho.' },
  '51': { nombre: 'Costos de proyectos', area: 'Finanzas', para: 'Costos por trabajo o proyecto.' },
  '55': { nombre: 'Propio de Iberia (55)', area: 'Propio de Iberia', para: 'Reservado para desarrollos a la medida de Iberia.' },
  '56': { nombre: 'Propio de Iberia (56)', area: 'Propio de Iberia', para: 'Reservado para desarrollos a la medida.' },
  '57': { nombre: 'Propio de Iberia (57)', area: 'Propio de Iberia', para: 'Reservado para desarrollos a la medida.' },
  '58': { nombre: 'Propio de Iberia (58)', area: 'Propio de Iberia', para: 'Reservado para desarrollos a la medida.' },
  '59': { nombre: 'Propio de Iberia (59)', area: 'Propio de Iberia', para: 'Reservado para desarrollos a la medida.' },
  '74': { nombre: 'Localización Europa', area: 'Localizaciones', para: 'Funciones legales de países europeos.' },
  '75A': { nombre: 'Localización Asia', area: 'Localizaciones', para: 'Funciones legales de países asiáticos.' },
  '76': { nombre: 'Localización Latinoamérica', area: 'Localizaciones', para: 'Requisitos legales y fiscales de Latinoamérica.' },
  '76V': { nombre: 'Localización Venezuela', area: 'Localizaciones', para: 'Requisitos fiscales venezolanos: libros de compras y ventas, retenciones de IVA e ISLR, numeración fiscal.' },
  '76C': { nombre: 'Localización Colombia', area: 'Localizaciones', para: 'Requisitos fiscales de Colombia.' },
  '77': { nombre: 'Localización Canadá', area: 'Localizaciones', para: 'Requisitos legales de Canadá.' },
  '80': { nombre: 'Informes', area: 'Base del sistema', para: 'Definición de informes.' },
  '83': { nombre: 'Informes gerenciales', area: 'Finanzas', para: 'Informes financieros configurables (FASTR).' },
  '90': { nombre: 'Herramientas técnicas', area: 'Técnico de JD', para: 'Tablas del propio JD Edwards: tareas, menús, procesos. No son datos del negocio.' },
  '91': { nombre: 'Herramientas técnicas', area: 'Técnico de JD', para: 'Tablas del propio JD Edwards. No son datos del negocio.' },
  '92': { nombre: 'Diccionario de datos', area: 'Técnico de JD', para: 'Definición de cada campo de JD (nombre, tipo, largo, reglas).' },
  '95': { nombre: 'Herramientas técnicas', area: 'Técnico de JD', para: 'Tablas del propio JD Edwards. No son datos del negocio.' },
  '98': { nombre: 'Herramientas técnicas', area: 'Técnico de JD', para: 'Configuración técnica de JD Edwards (entornos, objetos, seguridad). No son datos del negocio.' },
  '99': { nombre: 'Herramientas técnicas', area: 'Técnico de JD', para: 'Tablas del propio JD Edwards.' },
}

/** Sistemas cuyos datos son perímetro sensible (nómina y personas): el mapa los marca 🔒. */
export const SENSIBLES = new Set(['05', '06', '07', '08'])

/**
 * Tablas estándar: qué guarda cada una, en español. Solo las que se saben con certeza;
 * `clave` marca las que el espejo casi seguro necesita (los maestros y los movimientos centrales).
 */
export const TABLAS = {
  // 00 · Fundación
  F0002: { d: 'Numeración siguiente por sistema (de dónde sale el próximo número de documento).' },
  F00021: { d: 'Numeración siguiente por compañía y año fiscal.' },
  F00022: { d: 'Numeración única (identificadores internos únicos por tabla).' },
  F0004: { d: 'Tipos de códigos definidos por el usuario (UDC): la lista de listas.', clave: true },
  F0004D: { d: 'Descripciones traducidas de los tipos de UDC (idioma).' },
  F0005: { d: 'Valores de los códigos definidos por el usuario (UDC): tipos de documento, estados, categorías, etc.', clave: true },
  F0005D: { d: 'Descripciones traducidas de los valores UDC (idioma).' },
  F0006: { d: 'Unidades de negocio (centros de costo, plantas, almacenes, sucursales). Clave: MCU.', clave: true },
  F0007: { d: 'Calendario de días laborables.' },
  F0008: { d: 'Patrones de fechas fiscales (períodos contables).' },
  F0009: { d: 'Constantes generales del sistema.' },
  F0010: { d: 'Compañías y sus constantes (moneda, período actual). Clave: CO.', clave: true },
  F0011: { d: 'Control de lotes: cada lote de transacciones (contables, de inventario, de cobros) con su estado.' },
  F0012: { d: 'Instrucciones de contabilidad automática (AAI): qué cuenta usa cada transacción.' },
  F0013: { d: 'Códigos de moneda.' },
  F0014: { d: 'Condiciones de pago.' },
  F0015: { d: 'Tasas de cambio por moneda y fecha.', clave: true },
  F00165: { d: 'Objetos multimedia: notas, textos y adjuntos colgados de cualquier registro.' },
  F00166: { d: 'Códigos de categoría de los objetos multimedia.' },
  F0018: { d: 'Detalle de impuestos de cada transacción.' },
  F0022: { d: 'Reglas de impuesto por compañía.' },
  F0025: { d: 'Tipos de libro contable (AA real, BA presupuesto, CA moneda extranjera…).' },
  F0030: { d: 'Cuentas bancarias y datos de tránsito.' },
  F0041Z1: { d: 'Control de transacciones de interoperabilidad (lo que entra y sale por las tablas Z).' },
  F00092: { d: 'Datos suplementarios.' },
  F0082: { d: 'Menús de JD Edwards (técnico).' },
  F00821: { d: 'Opciones de los menús (técnico).' },
  F0083: { d: 'Textos de los menús (técnico).' },
  F0084: { d: 'Rutas de menú (técnico).' },
  // 01 · Libro de direcciones
  F0101: { d: 'Maestro del libro de direcciones: cada cliente, proveedor, empleado o empresa con su número (AN8), nombre, RIF y tipo.', clave: true },
  F0101Z2: { d: 'Interfaz (Z) del libro de direcciones: lo que entra o sale por integración.' },
  F0111: { d: 'Quién es quién: las personas de contacto de cada dirección.' },
  F01111: { d: 'Correos y direcciones electrónicas (versión anterior).' },
  F0115: { d: 'Teléfonos de cada dirección.' },
  F01151: { d: 'Correos electrónicos y direcciones web de cada dirección.' },
  F0116: { d: 'Direcciones físicas, con fecha de vigencia.', clave: true },
  F0150: { d: 'Estructura de organización del libro de direcciones (padre–hijo: matriz y sucursales, cadenas).' },
  // 03B · Cuentas por cobrar
  F0301: { d: 'Maestro de clientes (versión anterior; en 9.2 lo reemplaza F03012).' },
  F03012: { d: 'Maestro de clientes por línea de negocio: crédito, condiciones de pago, cobrador, impuestos.', clave: true },
  F03012Z1: { d: 'Interfaz (Z) del maestro de clientes.' },
  F03B11: { d: 'Libro de cuentas por cobrar: cada factura o nota al cliente, con su saldo abierto.', clave: true },
  F03B112: { d: 'Revisiones de facturas.' },
  F03B13: { d: 'Cobros: cabecera de cada recibo.', clave: true },
  F03B14: { d: 'Detalle de cobros: cómo se aplicó cada recibo a cada factura.', clave: true },
  F03B16: { d: 'Historia estadística de cuentas por cobrar por cliente y período.' },
  F03B16S: { d: 'Resumen estadístico de cuentas por cobrar.' },
  F03B21: { d: 'Historia de avisos de cobranza.' },
  // 04 · Cuentas por pagar
  F0401: { d: 'Maestro de proveedores: condiciones de pago, banco, retenciones.', clave: true },
  F0411: { d: 'Libro de cuentas por pagar: cada comprobante (factura de proveedor) con su saldo.', clave: true },
  F0413: { d: 'Pagos a proveedores: cabecera.', clave: true },
  F0414: { d: 'Detalle de pagos: qué comprobante cubrió cada pago.', clave: true },
  // 06/08 · Personas 🔒
  F060116: { d: 'Maestro de empleados (nómina). Perímetro sensible 🔒.' },
  F060117: { d: 'Datos adicionales del empleado (nómina). Perímetro sensible 🔒.' },
  F060118: { d: 'Datos adicionales del empleado (nómina). Perímetro sensible 🔒.' },
  F060120: { d: 'Datos adicionales del empleado (nómina). Perímetro sensible 🔒.' },
  F08001: { d: 'Puestos (información del puesto de trabajo).' },
  F08042: { d: 'Historia de datos del empleado. Perímetro sensible 🔒.' },
  // 09 · Contabilidad general
  F0901: { d: 'Plan de cuentas: cada cuenta contable (unidad de negocio + objeto + auxiliar). Clave: AID.', clave: true },
  F0902: { d: 'Saldos por cuenta, año fiscal y tipo de libro (los 12 períodos en columnas).', clave: true },
  F0907: { d: 'Formato del plan de cuentas.' },
  F0911: { d: 'Libro mayor: cada línea de asiento contable.', clave: true },
  F0911T: { d: 'Extensión (tag) del libro mayor.' },
  // 12 · Activos fijos
  F1201: { d: 'Maestro de activos fijos.' },
  F1202: { d: 'Saldos de activos fijos (costo y depreciación por período).' },
  F1204: { d: 'Ubicación de los activos.' },
  F1307: { d: 'Historia del estado de los equipos.' },
  // 30/31 · Fabricación
  F30006: { d: 'Centros de trabajo (líneas y estaciones de planta).', clave: true },
  F30008: { d: 'Tarifas de los centros de trabajo (costo de mano de obra y máquina).' },
  F3002: { d: 'Listas de materiales: los componentes (fórmula) de cada producto. Perímetro sensible (fórmulas) 🔒.', clave: true },
  F3003: { d: 'Rutas de fabricación: las operaciones de cada producto en cada centro de trabajo.', clave: true },
  F30026: { d: 'Componentes del costo de cada artículo (materia prima, mano de obra, gastos).' },
  F3009: { d: 'Constantes de fabricación.' },
  F3011: { d: 'Cambios a las listas de materiales.' },
  F3102: { d: 'Costos de producción por orden.' },
  F3111: { d: 'Lista de partes de cada orden de fabricación (lo que consume).', clave: true },
  F3112: { d: 'Ruta de cada orden de fabricación (operaciones y horas).', clave: true },
  F31122: { d: 'Transacciones de horas de cada orden de fabricación.' },
  // 34 · MRP
  F3411: { d: 'Mensajes de MRP (sugerencias de compra y fabricación).' },
  F3413: { d: 'Demanda que origina cada requerimiento de MRP (pegging).' },
  F3460: { d: 'Pronósticos de demanda.' },
  // 37 · Calidad
  F3701: { d: 'Definición de pruebas de calidad.' },
  F3711: { d: 'Resultados de las pruebas de calidad.' },
  // 40 · Base de distribución
  F4006: { d: 'Direcciones de entrega propias de una orden (cuando difieren del maestro).' },
  F4008: { d: 'Áreas de impuesto y sus tasas.' },
  F4009: { d: 'Constantes de distribución y fabricación por planta.' },
  F40203: { d: 'Reglas de actividad de las órdenes: los estados por los que pasa una línea (siguiente y último estado).', clave: true },
  F40205: { d: 'Tipos de línea de las órdenes.' },
  F4070: { d: 'Programas de ajustes de precio (precios avanzados).' },
  F4071: { d: 'Definición de cada ajuste de precio.' },
  F4072: { d: 'Detalle de ajustes de precio (precio por cliente, artículo y cantidad).', clave: true },
  F4074: { d: 'Historia de ajustes de precio aplicados a cada línea de pedido.' },
  F4092: { d: 'Definición de códigos de grupo de precios.' },
  F4094: { d: 'Grupos de artículo y cliente para precios.' },
  F4095: { d: 'Instrucciones de contabilidad automática de distribución (cuentas por tipo de orden y artículo).' },
  // 41 · Inventario
  F4100: { d: 'Ubicaciones de almacén.' },
  F41001: { d: 'Constantes de inventario por planta.' },
  F41002: { d: 'Conversiones de unidad de medida por artículo.', clave: true },
  F41003: { d: 'Conversiones de unidad de medida estándar.' },
  F4101: { d: 'Maestro de artículos: cada producto, materia prima o empaque. Clave: ITM (número corto).', clave: true },
  F4102: { d: 'Artículo por planta: datos del artículo en cada sucursal o almacén (planificación, costeo).', clave: true },
  F41021: { d: 'Existencias por ubicación y lote: disponible, comprometido, en orden.', clave: true },
  F4104: { d: 'Referencias cruzadas de artículos (código del cliente o proveedor, código de barras).' },
  F4105: { d: 'Costos de los artículos por planta y método de costeo.', clave: true },
  F4106: { d: 'Precios base de los artículos.', clave: true },
  F4108: { d: 'Maestro de lotes (vencimiento, estado).', clave: true },
  F4111: { d: 'Kárdex: cada movimiento de inventario (entradas, salidas, ajustes, transferencias).', clave: true },
  F4115: { d: 'Historia de inventario por artículo y período.' },
  F4140: { d: 'Conteos cíclicos: cabecera.' },
  F4141: { d: 'Conteos cíclicos: detalle por artículo y ubicación.' },
  F4160: { d: 'Inventario por etiquetas.' },
  // 42 · Ventas
  F4201: { d: 'Pedidos de venta: cabecera (cliente, fechas, condiciones). Clave: DOCO + DCTO + KCOO.', clave: true },
  F42019: { d: 'Historia de cabeceras de pedidos de venta (pedidos cerrados que se pasaron a historia).' },
  F4209: { d: 'Órdenes retenidas (por crédito, margen u otra regla) y quién las liberó.' },
  F4211: { d: 'Pedidos de venta: detalle (cada línea con artículo, cantidad, precio y estado). Pedidos abiertos.', clave: true },
  F42119: { d: 'Historia del detalle de pedidos de venta (líneas cerradas que se pasaron a historia).', clave: true },
  F4215: { d: 'Cabecera de envíos.' },
  F42199: { d: 'Bitácora (ledger) del detalle de pedidos: cada cambio de estado de cada línea.' },
  F4229: { d: 'Historia de ventas para análisis.' },
  F42565: { d: 'Impresión de facturas de venta.' },
  // 43 · Compras
  F4301: { d: 'Órdenes de compra: cabecera.', clave: true },
  F43090: { d: 'Relación proveedor–artículo (quién vende qué).' },
  F4311: { d: 'Órdenes de compra: detalle (cada línea).', clave: true },
  F43121: { d: 'Recepciones de compras (lo que llegó contra cada orden y su factura).', clave: true },
  F43199: { d: 'Bitácora (ledger) del detalle de órdenes de compra.' },
  // 48 · Órdenes de trabajo
  F4801: { d: 'Maestro de órdenes de trabajo (también la cabecera de las órdenes de fabricación).', clave: true },
  F4802: { d: 'Instrucciones de las órdenes de trabajo.' },
  // 49 · Transporte
  F4941: { d: 'Envíos: cabecera.' },
  F4942: { d: 'Envíos: detalle (qué líneas de pedido van en cada envío).' },
  F4960: { d: 'Cargas: cabecera.' },
  F4961: { d: 'Tramos de las cargas.' },
  F49211: { d: 'Extensión (tag) de transporte del detalle de pedidos de venta.' },
  F49219: { d: 'Extensión (tag) de transporte de la historia del detalle de pedidos.' },
  F49299: { d: 'Extensión (tag) de transporte de la bitácora del detalle de pedidos.' },
  // 90+ · Técnico
  F9000: { d: 'Tareas del explorador de soluciones (técnico).' },
  F9001: { d: 'Relaciones entre tareas (técnico).' },
  F90012: { d: 'Historia de uso de tareas (técnico).' },
  F980060: { d: 'Registro técnico de JD Edwards.' },
}

/**
 * Relaciones clásicas de JD Edwards, con su explicación. La inferencia por clave las encuentra casi todas; aquí se les
 * pone el «por qué». `de` referencia a `a` por las columnas dadas (los ítems del diccionario, sin el prefijo).
 */
export const RELACIONES = [
  { de: 'F4211', a: 'F4201', por: [['DOCO', 'DOCO'], ['DCTO', 'DCTO'], ['KCOO', 'KCOO']], d: 'Cada línea pertenece a la cabecera de su pedido.' },
  { de: 'F42119', a: 'F42019', por: [['DOCO', 'DOCO'], ['DCTO', 'DCTO'], ['KCOO', 'KCOO']], d: 'La línea histórica pertenece a la cabecera histórica.' },
  { de: 'F4211', a: 'F0101', por: [['AN8', 'AN8']], d: 'El cliente al que se vende («vendido a»).' },
  { de: 'F4211', a: 'F0101', por: [['SHAN', 'AN8']], d: 'A dónde se envía («enviar a»).' },
  { de: 'F4201', a: 'F0101', por: [['AN8', 'AN8']], d: 'El cliente del pedido.' },
  { de: 'F4201', a: 'F0101', por: [['SHAN', 'AN8']], d: 'La dirección de envío del pedido.' },
  { de: 'F4211', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo vendido.' },
  { de: 'F4211', a: 'F0006', por: [['MCU', 'MCU']], d: 'La planta o sucursal que despacha.' },
  { de: 'F4211', a: 'F03B11', por: [['DOC', 'DOC'], ['DCT', 'DCT'], ['KCO', 'KCO']], d: 'La factura que generó la línea (cuando ya se facturó).' },
  { de: 'F03B11', a: 'F0101', por: [['AN8', 'AN8']], d: 'El cliente de la factura.' },
  { de: 'F03B11', a: 'F0010', por: [['CO', 'CO']], d: 'La compañía de la factura.' },
  { de: 'F03B14', a: 'F03B13', por: [['PYID', 'PYID']], d: 'Cada aplicación pertenece a su recibo.' },
  { de: 'F03B14', a: 'F03B11', por: [['DOC', 'DOC'], ['DCT', 'DCT'], ['KCO', 'KCO'], ['SFX', 'SFX']], d: 'La factura que paga cada aplicación del recibo.' },
  { de: 'F03B13', a: 'F0101', por: [['AN8', 'AN8']], d: 'El cliente que paga.' },
  { de: 'F03012', a: 'F0101', por: [['AN8', 'AN8']], d: 'Los datos de cliente cuelgan de su dirección.' },
  { de: 'F0401', a: 'F0101', por: [['AN8', 'AN8']], d: 'Los datos de proveedor cuelgan de su dirección.' },
  { de: 'F0411', a: 'F0101', por: [['AN8', 'AN8']], d: 'El proveedor del comprobante.' },
  { de: 'F0414', a: 'F0413', por: [['PYID', 'PYID']], d: 'Cada detalle pertenece a su pago.' },
  { de: 'F0414', a: 'F0411', por: [['DOC', 'DOC'], ['DCT', 'DCT'], ['KCO', 'KCO'], ['SFX', 'SFX']], d: 'El comprobante que cubre cada línea del pago.' },
  { de: 'F0911', a: 'F0901', por: [['AID', 'AID']], d: 'La cuenta contable de cada línea del asiento.' },
  { de: 'F0902', a: 'F0901', por: [['AID', 'AID']], d: 'La cuenta de cada saldo.' },
  { de: 'F0901', a: 'F0006', por: [['MCU', 'MCU']], d: 'La unidad de negocio de la cuenta.' },
  { de: 'F0006', a: 'F0010', por: [['CO', 'CO']], d: 'La compañía dueña de la unidad de negocio.' },
  { de: 'F4102', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo en cada planta.' },
  { de: 'F41021', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo de cada existencia.' },
  { de: 'F41021', a: 'F4102', por: [['ITM', 'ITM'], ['MCU', 'MCU']], d: 'La ficha del artículo en esa planta.' },
  { de: 'F41021', a: 'F4108', por: [['ITM', 'ITM'], ['MCU', 'MCU'], ['LOTN', 'LOTN']], d: 'El lote de la existencia.' },
  { de: 'F4111', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo que se movió.' },
  { de: 'F4105', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo costeado.' },
  { de: 'F4106', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo con precio base.' },
  { de: 'F3002', a: 'F4101', por: [['KIT', 'ITM']], d: 'El producto padre de la lista de materiales.' },
  { de: 'F3002', a: 'F4101', por: [['ITM', 'ITM']], d: 'El componente de la lista de materiales.' },
  { de: 'F3003', a: 'F30006', por: [['MCU', 'MCU']], d: 'El centro de trabajo de cada operación.' },
  { de: 'F3111', a: 'F4801', por: [['DOCO', 'DOCO']], d: 'La orden de fabricación que consume la parte.' },
  { de: 'F3112', a: 'F4801', por: [['DOCO', 'DOCO']], d: 'La orden de fabricación de la operación.' },
  { de: 'F4801', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo que se fabrica.' },
  { de: 'F4311', a: 'F4301', por: [['DOCO', 'DOCO'], ['DCTO', 'DCTO'], ['KCOO', 'KCOO']], d: 'Cada línea pertenece a su orden de compra.' },
  { de: 'F4301', a: 'F0101', por: [['AN8', 'AN8']], d: 'El proveedor de la orden.' },
  { de: 'F4311', a: 'F4101', por: [['ITM', 'ITM']], d: 'El artículo comprado.' },
  { de: 'F43121', a: 'F4311', por: [['DOCO', 'DOCO'], ['DCTO', 'DCTO'], ['KCOO', 'KCOO'], ['LNID', 'LNID']], d: 'La línea de compra que se recibió.' },
  { de: 'F4942', a: 'F4941', por: [['SHPN', 'SHPN']], d: 'Cada línea pertenece a su envío.' },
]

/** Ítems que apuntan a otro ítem maestro (además de los que se llaman igual). */
export const ALIAS = {
  SHAN: 'AN8', PA8: 'AN8', CARS: 'AN8', ANBY: 'AN8', ANCR: 'AN8', PYR: 'AN8', AN8J: 'AN8', AN8V: 'AN8', SLSM: 'AN8',
  MMCU: 'MCU', EMCU: 'MCU', MCUZ: 'MCU',
  KCOO: 'CO', KCO: 'CO',
  KIT: 'ITM',
}

/** Ítems demasiado genéricos para inferir relaciones por ellos solos. */
export const GENERICOS = new Set([
  'UKID', 'LNID', 'LINE', 'SEQ', 'SEQN', 'EDUS', 'EDBT', 'EDTN', 'EDLN', 'EDSP', 'EDTY', 'EDSQ', 'EDCT', 'EDFT', 'EDDT', 'EDER', 'EDDL',
  'TYTN', 'DRIN', 'PNID', 'USER', 'PID', 'JOBN', 'UPMJ', 'UPMT', 'TDAY', 'TORG', 'ENTJ', 'LNGP', 'SY', 'RT', 'KY', 'DL01', 'DL02',
  'URCD', 'URDT', 'URAT', 'URAB', 'URRF', 'MKEY', 'APPL', 'VERS', 'ACTN', 'ICU', 'ICUT',
])

/**
 * Aplicaciones estándar de JD que suelen usar las orquestaciones (form requests) y en qué tablas graban.
 * Conocimiento del producto (`controles`: qué columna llena cada control de la pantalla); las propias (P55…–P59…) se
 * deducen por su número en `armar-orquestaciones.mjs`.
 */
export const APLICACIONES = {
  P4210: {
    d: 'Entrada de órdenes de venta',
    escribe: ['F4201', 'F4211'],
    // W4210A (detalle de la orden): ID de control → tabla.ítem. Las pantallas estándar de JD los mantienen entre versiones.
    controles: {
      W4210A: { 800: 'F4201.AN8', 802: 'F4201.SHAN', 697: 'F4201.VR01', 89: 'F4211.LITM', 53: 'F4211.UORG', 52: 'F4211.UOM', 28: 'F4201.DOCO', 30: 'F4201.DCTO', 518: 'F4201.KCOO' },
      W4210E: { 13: 'F4211.DCTO', '1[46]': 'F4211.DCTO', '1[257]': 'F4211.DRQJ' },
    },
  },
  P42101: { d: 'Entrada de órdenes de venta (nueva)', escribe: ['F4201', 'F4211'] },
  P03B102: { d: 'Entrada de recibos estándar', escribe: ['F03B13', 'F03B14'] },
  P03B11: { d: 'Facturas estándar (cuentas por cobrar)', escribe: ['F03B11'] },
  P0411: { d: 'Comprobantes de cuentas por pagar', escribe: ['F0411'] },
  P4310: { d: 'Entrada de órdenes de compra', escribe: ['F4301', 'F4311'] },
  P4312: { d: 'Recepciones de órdenes de compra', escribe: ['F43121'] },
  P01012: { d: 'Libro de direcciones', escribe: ['F0101'] },
  P03013: { d: 'Maestro de clientes', escribe: ['F03012'] },
  P4101: { d: 'Maestro de artículos', escribe: ['F4101'] },
  P4112: { d: 'Emisiones de inventario', escribe: ['F4111'] },
  P4113: { d: 'Transferencias de inventario', escribe: ['F4111'] },
}
