/**
 * Los datos de JD Edwards que trae XSALE (`/dashboard/jde`): el catálogo de
 * módulos y tablas, y la regla de los filtros.
 *
 * Los datos salen de las 34 orquestaciones del ejecutable de XSALE
 * (`50_PROD_API_Autentificacion_Basica_IBERIA_TODOS_API.exe`), que pide cada
 * tabla al AIS de JD por `/jderest/v3/orchestrator/…`. Aquí no se guarda ni un
 * dato: solo qué tabla es cada cosa, cuál es su clave y con qué se relaciona.
 * Leerlos es de `lib/jde-datos.ts`, que corre en el servidor.
 *
 * ⚠️ **La clave de varias tablas es compuesta**, y no la que parece: en cobranza
 * `colCode` se repite (4.587 de 9.171) y solo es único con `docCode`; en la
 * planificación, `pdtCode` con `rotCode`; en el catálogo por cliente, `ccuCode`
 * se repite y la clave es catálogo + cliente. Se comprobó contra la extracción
 * del 11 de noviembre de 2026.
 *
 * Este archivo no importa nada del servidor.
 */

export type Valor = string | number
export type Fila = Record<string, Valor>

export type Relacion = {
  /** El campo de esta tabla. */
  campo: string
  /** El slug de la tabla a la que apunta. */
  tabla: string
  /** El campo de la otra tabla; si se omite, el mismo nombre. */
  destino?: string
}

export type TablaJde = {
  slug: string
  modulo: string
  nombre: string
  descripcion: string
  /** El nombre del archivo de la extracción, sin `NN_ORCH_List`. */
  origen: string
  /** La tabla de JD Edwards. */
  tablaJde: string
  orquestacion: string
  clave: string[]
  /** El campo que se lee como nombre del registro, para mostrarlo en las relaciones. */
  nombreCampo?: string
  relaciones?: Relacion[]
  /** Los campos que se filtran por valor. */
  filtros?: string[]
  /** Los campos de fecha que se filtran por rango. */
  fechas?: string[]
  /** Los campos numéricos que se suman y se filtran por rango. */
  montos?: string[]
}

export type ModuloJde = { clave: string; nombre: string; descripcion: string }

export const MODULOS_JDE: ModuloJde[] = [
  {
    clave: 'fuerza-venta',
    nombre: 'Fuerza de venta',
    descripcion: 'Quién vende y dónde: vendedores, territorios y rutas.',
  },
  {
    clave: 'producto',
    nombre: 'Producto e inventario',
    descripcion: 'El maestro de productos, su clasificación, sus unidades y la existencia por almacén.',
  },
  {
    clave: 'precios',
    nombre: 'Precios, impuestos y descuentos',
    descripcion: 'La lista de precios, el impuesto de cada producto, la tasa de cambio y los descuentos comerciales.',
  },
  {
    clave: 'catalogos',
    nombre: 'Catálogos',
    descripcion: 'Qué familias de producto se ofrecen en cada ruta y a cada cliente.',
  },
  {
    clave: 'clientes',
    nombre: 'Clientes',
    descripcion: 'El maestro de clientes, su tipo, su zona, su ruta y su lista de precio.',
  },
  {
    clave: 'cobranza',
    nombre: 'Cobranza',
    descripcion: 'Los documentos por cobrar y lo que hace falta para registrar un pago: bancos, cuentas, métodos y condiciones.',
  },
  {
    clave: 'planificacion',
    nombre: 'Planificación de ventas',
    descripcion: 'El presupuesto del mes por ruta, producto y familia, contra lo vendido.',
  },
]

export const TABLAS_JDE: TablaJde[] = [
  // ---------------------------------------------------------------- Fuerza de venta
  {
    slug: 'vendedores',
    modulo: 'fuerza-venta',
    nombre: 'Vendedores',
    descripcion: 'Quienes entran a XSALE. «Ve todas las rutas» marca a los supervisores.',
    origen: 'LoginVendedores',
    tablaJde: 'F5942160',
    orquestacion: 'ORC_2410020001CUST',
    clave: ['lgnCode'],
    nombreCampo: 'lgnName',
    filtros: ['lgnForAllLogins'],
  },
  {
    slug: 'territorios',
    modulo: 'fuerza-venta',
    nombre: 'Territorios',
    descripcion: 'Cada territorio y su supervisor.',
    origen: 'Territory',
    tablaJde: 'F5942161',
    orquestacion: 'ORC_2410280001CUST',
    clave: ['tryCode'],
    nombreCampo: 'tryName',
    relaciones: [{ campo: 'lgnCode', tabla: 'vendedores' }],
    filtros: ['lgnCode'],
  },
  {
    slug: 'rutas',
    modulo: 'fuerza-venta',
    nombre: 'Rutas',
    descripcion: 'Cada ruta con su vendedor y su territorio.',
    origen: 'Route',
    tablaJde: 'F5942162',
    orquestacion: 'ORC_2410280002CUST',
    clave: ['rotCode'],
    nombreCampo: 'rotName',
    relaciones: [
      { campo: 'lgnCode', tabla: 'vendedores' },
      { campo: 'tryCode', tabla: 'territorios' },
    ],
    filtros: ['tryCode', 'lgnCode'],
  },
  // ---------------------------------------------------------------- Producto e inventario
  {
    slug: 'marcas',
    modulo: 'producto',
    nombre: 'Marcas',
    descripcion: 'El primer nivel de la clasificación (Clase 1).',
    origen: 'Class1',
    tablaJde: 'F594104',
    orquestacion: 'ORC_2410280003CUST',
    clave: ['cl1Code'],
    nombreCampo: 'cl1Name',
  },
  {
    slug: 'familias',
    modulo: 'producto',
    nombre: 'Familias',
    descripcion: 'El segundo nivel (Clase 2): cada familia pertenece a una marca.',
    origen: 'Class2',
    tablaJde: 'F594102',
    orquestacion: 'ORC_2410280004CUST',
    clave: ['cl2Code'],
    nombreCampo: 'cl2Name',
    relaciones: [{ campo: 'cl1Code', tabla: 'marcas' }],
    filtros: ['cl1Code'],
  },
  {
    slug: 'categorias',
    modulo: 'producto',
    nombre: 'Categorías',
    descripcion: 'El tercer nivel (Clase 3).',
    origen: 'Class3',
    tablaJde: 'F594103',
    orquestacion: 'ORC_2410280005CUST',
    clave: ['cl3Code'],
    nombreCampo: 'cl3Name',
  },
  {
    slug: 'unidades',
    modulo: 'producto',
    nombre: 'Unidades',
    descripcion: 'Las unidades de medida de venta.',
    origen: 'Unit',
    tablaJde: 'F594110',
    orquestacion: 'ORC_2410280006CUST',
    clave: ['untCode'],
    nombreCampo: 'untName',
  },
  {
    slug: 'productos',
    modulo: 'producto',
    nombre: 'Productos',
    descripcion: 'El maestro de productos que se venden por XSALE.',
    origen: 'Product',
    tablaJde: 'F594111',
    orquestacion: 'ORC_2410280007CUST',
    clave: ['proCode'],
    nombreCampo: 'proName',
    relaciones: [
      { campo: 'untCode', tabla: 'unidades' },
      { campo: 'cl2Code', tabla: 'familias' },
      { campo: 'cl3Code', tabla: 'categorias' },
    ],
    filtros: ['cl3Code', 'cl2Code', 'untCode', 'proTaxFree'],
  },
  {
    slug: 'producto-unidades',
    modulo: 'producto',
    nombre: 'Conversión de unidades',
    descripcion: 'Cuántas unidades base trae cada presentación del producto.',
    origen: 'ProductUnit',
    tablaJde: 'F594112',
    orquestacion: 'ORC_2410290001CUST',
    clave: ['proCode', 'untCode'],
    relaciones: [
      { campo: 'proCode', tabla: 'productos' },
      { campo: 'untCode', tabla: 'unidades' },
    ],
    filtros: ['untCode', 'pruDivideBy'],
  },
  {
    slug: 'almacenes',
    modulo: 'producto',
    nombre: 'Almacenes',
    descripcion: 'Las áreas de almacenamiento.',
    origen: 'Area',
    tablaJde: 'F59439',
    orquestacion: 'ORCH_ListArea',
    clave: ['areCode'],
    nombreCampo: 'areName',
  },
  {
    slug: 'existencias',
    modulo: 'producto',
    nombre: 'Existencias',
    descripcion: 'La cantidad disponible de cada producto por almacén.',
    origen: 'AreaProduct',
    tablaJde: 'F59440',
    orquestacion: 'ORCH_ListAreaProduct',
    clave: ['areCode', 'proCode'],
    relaciones: [
      { campo: 'areCode', tabla: 'almacenes' },
      { campo: 'proCode', tabla: 'productos' },
      { campo: 'untCode', tabla: 'unidades' },
    ],
    filtros: ['areCode', 'untCode'],
    montos: ['aptQuantity'],
  },
  // ---------------------------------------------------------------- Precios
  {
    slug: 'listas-precio',
    modulo: 'precios',
    nombre: 'Listas de precio',
    descripcion: 'Las listas de precio vigentes.',
    origen: 'Price',
    tablaJde: 'F5942113',
    orquestacion: 'ORC_2411090002CUST',
    clave: ['prcCode'],
    nombreCampo: 'prcName',
  },
  {
    slug: 'precios',
    modulo: 'precios',
    nombre: 'Precios por producto',
    descripcion: 'El precio de cada producto en cada lista, con la fecha desde la que rige.',
    origen: 'ProductPrice',
    tablaJde: 'F594113',
    orquestacion: 'ORC_2410290002CUST',
    clave: ['prcCode', 'proCode', 'untCode'],
    relaciones: [
      { campo: 'prcCode', tabla: 'listas-precio' },
      { campo: 'proCode', tabla: 'productos' },
      { campo: 'untCode', tabla: 'unidades' },
    ],
    filtros: ['prcCode', 'untCode'],
    fechas: ['pprDate1'],
    montos: ['pprPrice1Date1'],
  },
  {
    slug: 'impuestos',
    modulo: 'precios',
    nombre: 'Impuestos',
    descripcion: 'Los impuestos que se aplican (IVA).',
    origen: 'Tax',
    tablaJde: 'F594114',
    orquestacion: 'ORC_2410290003CUST',
    clave: ['taxCode'],
    nombreCampo: 'taxName',
  },
  {
    slug: 'regimenes',
    modulo: 'precios',
    nombre: 'Regímenes de impuesto',
    descripcion: 'El régimen que lleva cada cliente.',
    origen: 'Taxation',
    tablaJde: 'F594115',
    orquestacion: 'ORC_2410290004CUST',
    clave: ['txnCode'],
    nombreCampo: 'txnName',
  },
  {
    slug: 'impuestos-producto',
    modulo: 'precios',
    nombre: 'Impuesto por producto',
    descripcion: 'El porcentaje de impuesto de cada producto según el régimen.',
    origen: 'TaxationTax',
    tablaJde: 'F594116',
    orquestacion: 'ORC_2410290005CUST',
    clave: ['ttxCode'],
    relaciones: [
      { campo: 'txnCode', tabla: 'regimenes' },
      { campo: 'taxCode', tabla: 'impuestos' },
      { campo: 'proCode', tabla: 'productos' },
      { campo: 'untCode', tabla: 'unidades' },
    ],
    filtros: ['txnCode', 'taxCode', 'untCode', 'ttxPercentDate1'],
    fechas: ['ttxDate1'],
  },
  {
    slug: 'tasa-cambio',
    modulo: 'precios',
    nombre: 'Tasa de cambio',
    descripcion: 'La tasa del día entre monedas.',
    origen: 'ExchangeRate',
    tablaJde: 'F59445',
    orquestacion: 'ORCH_ListExchangeRate',
    clave: ['exrCurrencyCodeFrom', 'exrCurrencyCodeTo', 'exrEffectiveDate'],
    fechas: ['exrEffectiveDate'],
    montos: ['exrRate'],
  },
  {
    slug: 'descuentos',
    modulo: 'precios',
    nombre: 'Descuentos',
    descripcion: 'Los tipos de descuento comercial.',
    origen: 'Discount',
    tablaJde: 'F59442',
    orquestacion: 'ORCH_ListDiscount',
    clave: ['disCode'],
    nombreCampo: 'disName',
  },
  {
    slug: 'descuento-detalle',
    modulo: 'precios',
    nombre: 'Descuentos por cliente',
    descripcion: 'A qué cliente, tipo o zona aplica cada descuento y en qué fechas.',
    origen: 'DiscountDetail',
    tablaJde: 'F59443',
    orquestacion: 'ORCH_ListDiscountDetail',
    clave: ['didCode'],
    nombreCampo: 'didName',
    relaciones: [
      { campo: 'disCode', tabla: 'descuentos' },
      { campo: 'cusCode', tabla: 'clientes' },
      { campo: 'tp1Code', tabla: 'tipos-cliente' },
      { campo: 'tp2Code', tabla: 'zonas' },
    ],
    filtros: ['disCode', 'cusCode'],
    fechas: ['didSince', 'didUntil'],
  },
  {
    slug: 'descuento-productos',
    modulo: 'precios',
    nombre: 'Descuentos por producto',
    descripcion: 'Sobre qué productos o clasificación aplica cada descuento, y sus topes.',
    origen: 'DiscountDetailProduct',
    tablaJde: 'F59444',
    orquestacion: 'ORCH_ListDiscountDetailProduct',
    clave: ['dlpCode'],
    relaciones: [
      { campo: 'disCode', tabla: 'descuentos' },
      { campo: 'didCode', tabla: 'descuento-detalle' },
      { campo: 'proCode', tabla: 'productos' },
      { campo: 'cl1Code', tabla: 'marcas' },
      { campo: 'cl2Code', tabla: 'familias' },
      { campo: 'cl3Code', tabla: 'categorias' },
      { campo: 'untCode', tabla: 'unidades' },
    ],
    filtros: ['disCode', 'cl1Code'],
  },
  // ---------------------------------------------------------------- Catálogos
  {
    slug: 'catalogos',
    modulo: 'catalogos',
    nombre: 'Catálogos',
    descripcion: 'Los catálogos de venta y su vigencia.',
    origen: 'Catalog',
    tablaJde: 'F594117',
    orquestacion: 'ORC_2410290006CUST',
    clave: ['catCode'],
    nombreCampo: 'catName',
    fechas: ['catSince', 'catUntil'],
  },
  {
    slug: 'catalogo-familias',
    modulo: 'catalogos',
    nombre: 'Familias por catálogo',
    descripcion: 'Qué familias entran en cada catálogo. El catálogo es por familia, no por producto.',
    origen: 'CatalogDetail',
    tablaJde: 'F594118',
    orquestacion: 'ORC_2410290007CUST',
    clave: ['catCode', 'cl2Code'],
    relaciones: [
      { campo: 'catCode', tabla: 'catalogos' },
      { campo: 'cl2Code', tabla: 'familias' },
    ],
    filtros: ['catCode'],
  },
  {
    slug: 'catalogo-rutas',
    modulo: 'catalogos',
    nombre: 'Catálogos por ruta',
    descripcion: 'Qué catálogos ofrece cada ruta.',
    origen: 'CatalogRoute',
    tablaJde: 'F594119',
    orquestacion: 'ORC_2410290008CUST',
    clave: ['rotCode', 'catCode'],
    relaciones: [
      { campo: 'rotCode', tabla: 'rutas' },
      { campo: 'catCode', tabla: 'catalogos' },
    ],
    filtros: ['catCode', 'rotCode'],
  },
  {
    slug: 'catalogo-clientes',
    modulo: 'catalogos',
    nombre: 'Catálogos por cliente',
    descripcion: 'Los clientes con un catálogo propio. `Código` se repite: la clave es catálogo + cliente.',
    origen: 'CatalogCustomer',
    tablaJde: 'F594121',
    orquestacion: 'ORCH_ListCatalogCustomer',
    clave: ['catCode', 'cusCode'],
    relaciones: [
      { campo: 'catCode', tabla: 'catalogos' },
      { campo: 'rotCode', tabla: 'rutas' },
      { campo: 'cusCode', tabla: 'clientes' },
    ],
    filtros: ['catCode', 'rotCode'],
  },
  // ---------------------------------------------------------------- Clientes
  {
    slug: 'tipos-cliente',
    modulo: 'clientes',
    nombre: 'Tipos de cliente',
    descripcion: 'La clasificación del cliente (Tipo 1).',
    origen: 'Type1',
    tablaJde: 'F59435',
    orquestacion: 'ORCH_ListType1',
    clave: ['tp1Code'],
    nombreCampo: 'tp1Name',
  },
  {
    slug: 'zonas',
    modulo: 'clientes',
    nombre: 'Zonas',
    descripcion: 'La ciudad o zona del cliente (Tipo 2).',
    origen: 'Type2',
    tablaJde: 'F59436',
    orquestacion: 'ORCH_ListType2',
    clave: ['tp2Code'],
    nombreCampo: 'tp2Name',
  },
  {
    slug: 'clientes',
    modulo: 'clientes',
    nombre: 'Clientes',
    descripcion: 'El maestro de clientes con su tipo, zona, condición y forma de pago.',
    origen: 'Customer',
    tablaJde: 'F59437',
    orquestacion: 'ORCH_ListCustomer',
    clave: ['cusCode'],
    nombreCampo: 'cusName',
    relaciones: [
      { campo: 'tp1Code', tabla: 'tipos-cliente' },
      { campo: 'tp2Code', tabla: 'zonas' },
      { campo: 'metCode1', tabla: 'metodos-pago', destino: 'metCode' },
      { campo: 'txnCode', tabla: 'regimenes' },
      { campo: 'conCode', tabla: 'condiciones' },
    ],
    filtros: ['tp1Code', 'tp2Code', 'conCode', 'txnCode', 'metCode1', 'cusTaxFree', 'cusBlockedForSale', 'cusPurchaseOrderRequired'],
  },
  {
    slug: 'cliente-ruta',
    modulo: 'clientes',
    nombre: 'Ruta y lista por cliente',
    descripcion: 'La ruta que atiende a cada cliente y la lista de precio que le toca.',
    origen: 'CustomerPrice',
    tablaJde: 'F59438',
    orquestacion: 'ORCH_ListCustomerPrice',
    clave: ['cusCode'],
    relaciones: [
      { campo: 'rotCode', tabla: 'rutas' },
      { campo: 'cusCode', tabla: 'clientes' },
      { campo: 'prcCode', tabla: 'listas-precio' },
    ],
    filtros: ['rotCode', 'prcCode'],
  },
  // ---------------------------------------------------------------- Cobranza
  {
    slug: 'cobranza',
    modulo: 'cobranza',
    nombre: 'Documentos por cobrar',
    descripcion: 'Facturas (RI) y retenciones (RT) con su saldo. La clave es documento + tipo.',
    origen: 'Collection',
    tablaJde: 'F59434',
    orquestacion: 'ORCH_ListCollection',
    clave: ['colCode', 'docCode'],
    relaciones: [
      { campo: 'rotCode', tabla: 'rutas' },
      { campo: 'cusCode', tabla: 'clientes' },
    ],
    filtros: ['docCode', 'rotCode', 'cusCode', 'colAlternateCurrency', 'colWithholdingCalculated'],
    fechas: ['colDate', 'colDueDate'],
    montos: ['colAmount', 'colBalance', 'colOriginalBalance', 'colWithholdingAmount'],
  },
  {
    slug: 'condiciones',
    modulo: 'cobranza',
    nombre: 'Condiciones de pago',
    descripcion: 'Contado o crédito, y a cuántos días.',
    origen: 'Condition',
    tablaJde: 'F594231',
    orquestacion: 'ORC_2411090003CUST',
    clave: ['conCode'],
    nombreCampo: 'conName',
    filtros: ['conPaymentOnDelivery', 'conDays1'],
  },
  {
    slug: 'metodos-pago',
    modulo: 'cobranza',
    nombre: 'Métodos de pago',
    descripcion: 'Cómo se puede pagar y qué datos pide cada método.',
    origen: 'Method',
    tablaJde: 'F59433',
    orquestacion: 'ORC_2411090005CUST',
    clave: ['metCode'],
    nombreCampo: 'metName',
  },
  {
    slug: 'bancos',
    modulo: 'cobranza',
    nombre: 'Bancos',
    descripcion: 'Los bancos emisores.',
    origen: 'Issuer',
    tablaJde: 'F59430',
    orquestacion: 'ORC_2411090001CUST',
    clave: ['issCode'],
    nombreCampo: 'issName',
  },
  {
    slug: 'cuentas',
    modulo: 'cobranza',
    nombre: 'Cuentas bancarias',
    descripcion: 'Las cuentas donde se deposita, con su banco.',
    origen: 'Account',
    tablaJde: 'F59432',
    orquestacion: 'ORC_2411090004CUST',
    clave: ['accCode'],
    relaciones: [{ campo: 'issCode', tabla: 'bancos' }],
    filtros: ['issCode'],
  },
  // ---------------------------------------------------------------- Planificación
  {
    slug: 'planificacion',
    modulo: 'planificacion',
    nombre: 'Planificación del mes',
    descripcion: 'Árbol de presupuesto por ruta: cada nodo enlaza un producto o una familia, con lo vendido contra lo presupuestado.',
    origen: 'PlanningDetail',
    tablaJde: 'F59441',
    orquestacion: 'ORCH_ListPlanningDetail',
    clave: ['pdtCode', 'rotCode'],
    nombreCampo: 'pdtName',
    relaciones: [
      { campo: 'rotCode', tabla: 'rutas' },
      { campo: 'untCode', tabla: 'unidades' },
    ],
    filtros: ['rotCode', 'pdtLinkTable', 'year_forecast', 'month_forecast'],
    montos: ['pdtPeriodToDateSalesUnits', 'pdtPeriodBudgetSalesUnits'],
  },
]

/** Cómo se lee cada campo. Los nombres de JD van debajo, en pequeño. */
export const ETIQUETAS: Record<string, string> = {
  lgnCode: 'Vendedor',
  lgnName: 'Nombre',
  lgnForAllLogins: 'Ve todas las rutas',
  tryCode: 'Territorio',
  tryName: 'Nombre',
  rotCode: 'Ruta',
  rotName: 'Nombre',
  cl1Code: 'Marca',
  cl1Name: 'Nombre',
  cl2Code: 'Familia',
  cl2Name: 'Nombre',
  cl3Code: 'Categoría',
  cl3Name: 'Nombre',
  untCode: 'Unidad',
  untName: 'Nombre',
  untNick: 'Abreviatura',
  proCode: 'Producto',
  proName: 'Nombre',
  proShortName: 'Nombre corto',
  proTaxFree: 'Exento de impuesto',
  proWeight: 'Peso',
  pruMultiplyBy: 'Multiplica por',
  pruDivideBy: 'Divide entre',
  prcCode: 'Lista de precio',
  prcName: 'Nombre',
  pprDate1: 'Rige desde',
  pprPrice1Date1: 'Precio',
  taxCode: 'Impuesto',
  taxName: 'Nombre',
  taxOrder: 'Orden',
  txnCode: 'Régimen',
  txnName: 'Nombre',
  ttxCode: 'Código',
  ttxDate1: 'Rige desde',
  ttxPercentDate1: 'Porcentaje',
  catCode: 'Catálogo',
  catName: 'Nombre',
  catSince: 'Desde',
  catUntil: 'Hasta',
  ccuCode: 'Código',
  issCode: 'Banco',
  issName: 'Nombre',
  issNickName: 'Abreviatura',
  conCode: 'Condición de pago',
  conName: 'Nombre',
  conPaymentOnDelivery: 'Contra entrega',
  conDays1: 'Días de crédito',
  accCode: 'Cuenta',
  metCode: 'Método de pago',
  metCode1: 'Método de pago',
  metName: 'Nombre',
  metNumberRequired: 'Pide número',
  metDateRequired: 'Pide fecha',
  metAccountRequired: 'Pide cuenta',
  metWithholding: 'Admite retención',
  metWithholdingDefault: 'Retención por defecto',
  colCode: 'Documento',
  docCode: 'Tipo',
  cusCode: 'Cliente',
  colReference1: 'Referencia',
  colReference2: 'Referencia 2',
  colDate: 'Fecha',
  colDueDate: 'Vence',
  colAmount: 'Monto',
  colBalance: 'Saldo',
  colOriginalBalance: 'Saldo original',
  colAlternateCurrency: 'Moneda alterna',
  colWithholdingAmount: 'Retención',
  colWithholdingCalculated: 'Retención calculada',
  colOnlyInPaymentAlternateCurrency: 'Solo en moneda alterna',
  tp1Code: 'Tipo de cliente',
  tp1Name: 'Nombre',
  tp2Code: 'Zona',
  tp2Name: 'Nombre',
  cusName: 'Nombre',
  cusBusinessName: 'Razón social',
  cusStreet1: 'Dirección',
  cusStreet2: 'Dirección 2',
  cusTaxFree: 'Exento de impuesto',
  cusBlockedForSale: 'Bloqueado para venta',
  cusLatitude: 'Latitud',
  cusLongitude: 'Longitud',
  cusDeliveryExtraDays: 'Días extra de entrega',
  cusDeliveryDateMaxForwardDays: 'Días máx. de entrega',
  cusPurchaseOrderRequired: 'Pide orden de compra',
  areCode: 'Almacén',
  areName: 'Nombre',
  aptQuantity: 'Existencia',
  pdtCode: 'Nodo',
  pdtName: 'Nombre',
  pdtParent: 'Nodo padre',
  pdtLinkCode: 'Código enlazado',
  pdtLinkTable: 'Enlaza con',
  pdtCodeSum1: 'Suma en',
  pdtPeriodToDateSalesUnits: 'Vendido',
  pdtPeriodBudgetSalesUnits: 'Presupuesto',
  year_forecast: 'Año',
  month_forecast: 'Mes',
  exrCurrencyCodeFrom: 'De',
  exrCurrencyCodeTo: 'A',
  exrEffectiveDate: 'Fecha',
  exrRate: 'Tasa',
  disCode: 'Descuento',
  disName: 'Nombre',
  didCode: 'Detalle',
  didName: 'Nombre',
  didOrder: 'Orden',
  didSince: 'Desde',
  didUntil: 'Hasta',
  dlpCode: 'Código',
  dlpRequired: 'Obligatorio',
  dlpDiscount: 'Aplica descuento',
  dlpDiscountPercentage: 'Descuento en %',
  dlpRequiredQuantity: 'Pide cantidad',
  dlpGlobalDiscountAmount: 'Descuento global',
}
for (let n = 1; n <= 5; n++) {
  ETIQUETAS[`dlpQuantity${n}`] = `Cantidad ${n}`
  ETIQUETAS[`dlpMinDiscount${n}`] = `Desc. mínimo ${n}`
  ETIQUETAS[`dlpMaxDiscount${n}`] = `Desc. máximo ${n}`
}

/** Los campos que JD manda como «0»/«1» y que se leen como sí o no. */
export const BANDERAS = new Set([
  'lgnForAllLogins',
  'proTaxFree',
  'metNumberRequired',
  'metDateRequired',
  'metAccountRequired',
  'metWithholding',
  'metWithholdingDefault',
  'conPaymentOnDelivery',
  'colAlternateCurrency',
  'colWithholdingCalculated',
  'colOnlyInPaymentAlternateCurrency',
  'cusTaxFree',
  'cusBlockedForSale',
  'cusPurchaseOrderRequired',
  'dlpRequired',
  'dlpDiscount',
  'dlpDiscountPercentage',
  'dlpRequiredQuantity',
])

export const etiqueta = (campo: string) => ETIQUETAS[campo] ?? campo
export const tablaPorSlug = (slug: string) => TABLAS_JDE.find((t) => t.slug === slug)
export const moduloDe = (t: TablaJde) => MODULOS_JDE.find((m) => m.clave === t.modulo)!

/**
 * Deja una fila como se compara y se muestra: texto sin los espacios con los que
 * JD rellena los códigos (`'        21'`), fechas `AAAA/MM/DD` en ISO, y números
 * solo en los montos. Un código numérico —el cliente `28948`— se queda texto: con
 * separador de miles se leería «28.948», y `cusCode` llega como número en una
 * tabla y como texto en otra.
 */
export function normalizarFila(cruda: Record<string, unknown>, montos: Set<string>): Fila {
  const fila: Fila = {}
  for (const [campo, v] of Object.entries(cruda)) {
    if (montos.has(campo) && typeof v === 'number') {
      fila[campo] = v
      continue
    }
    if (montos.has(campo) && typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) {
      fila[campo] = Number(v)
      continue
    }
    const texto = v == null ? '' : String(v).trim()
    fila[campo] = /^\d{4}\/\d{2}\/\d{2}$/.test(texto) ? texto.replaceAll('/', '-') : texto
  }
  return fila
}

export const claveDe = (fila: Fila, campos: string[]) => campos.map((c) => String(fila[c] ?? '')).join(' · ')

/** Para buscar sin que importen tildes ni mayúsculas. */
export const plano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

/** Lo que pide la URL. Todo vive en la URL para que un filtro se pueda compartir. */
export type Consulta = {
  q: string
  valores: Record<string, string>
  desde: Record<string, string>
  hasta: Record<string, string>
  min: Record<string, number>
  max: Record<string, number>
  rotas: boolean
  orden: string
  dir: 'asc' | 'desc'
  pagina: number
}

export const POR_PAGINA = 50

export function leerConsulta(tabla: TablaJde, p: Record<string, string | string[] | undefined>): Consulta {
  const uno = (k: string) => {
    const v = p[k]
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? ''
  }
  const c: Consulta = {
    q: uno('q'),
    valores: {},
    desde: {},
    hasta: {},
    min: {},
    max: {},
    rotas: uno('rotas') === '1',
    orden: uno('orden'),
    dir: uno('dir') === 'desc' ? 'desc' : 'asc',
    pagina: Math.max(1, Number.parseInt(uno('pagina'), 10) || 1),
  }
  // Por valor se puede filtrar cualquier campo —así llegan los enlaces de una
  // relación—, no solo los que salen en el formulario.
  for (const [k] of Object.entries(p)) {
    if (k.startsWith('f_') && uno(k)) c.valores[k.slice(2)] = uno(k)
  }
  for (const campo of tabla.fechas ?? []) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(uno(`${campo}_desde`))) c.desde[campo] = uno(`${campo}_desde`)
    if (/^\d{4}-\d{2}-\d{2}$/.test(uno(`${campo}_hasta`))) c.hasta[campo] = uno(`${campo}_hasta`)
  }
  for (const campo of tabla.montos ?? []) {
    const mn = uno(`${campo}_min`)
    const mx = uno(`${campo}_max`)
    if (mn !== '' && Number.isFinite(Number(mn))) c.min[campo] = Number(mn)
    if (mx !== '' && Number.isFinite(Number(mx))) c.max[campo] = Number(mx)
  }
  return c
}

/** ¿Hay algún filtro puesto? El orden y la página no cuentan. */
export const hayFiltros = (c: Consulta) =>
  Boolean(
    c.q ||
      c.rotas ||
      Object.keys(c.valores).length ||
      Object.keys(c.desde).length ||
      Object.keys(c.hasta).length ||
      Object.keys(c.min).length ||
      Object.keys(c.max).length
  )

/** La consulta como parámetros de URL, para armar enlaces que conserven los filtros. */
export function aParametros(c: Consulta): Record<string, string> {
  const p: Record<string, string> = {}
  if (c.q) p.q = c.q
  for (const [k, v] of Object.entries(c.valores)) p[`f_${k}`] = v
  for (const [k, v] of Object.entries(c.desde)) p[`${k}_desde`] = v
  for (const [k, v] of Object.entries(c.hasta)) p[`${k}_hasta`] = v
  for (const [k, v] of Object.entries(c.min)) p[`${k}_min`] = String(v)
  for (const [k, v] of Object.entries(c.max)) p[`${k}_max`] = String(v)
  if (c.rotas) p.rotas = '1'
  if (c.orden) {
    p.orden = c.orden
    p.dir = c.dir
  }
  if (c.pagina > 1) p.pagina = String(c.pagina)
  return p
}

export function urlCon(base: string, p: Record<string, string>): string {
  const qs = new URLSearchParams(p).toString()
  return qs ? `${base}?${qs}` : base
}

/**
 * Filtra y ordena. `rotas(fila)` dice qué relaciones de la fila apuntan a un
 * registro que no vino en la extracción.
 */
export function filtrar(filas: Fila[], c: Consulta, rotas: (f: Fila) => string[]): Fila[] {
  const buscada = plano(c.q)
  const salida = filas.filter((f) => {
    for (const [campo, v] of Object.entries(c.valores)) if (String(f[campo] ?? '') !== v) return false
    for (const [campo, v] of Object.entries(c.desde)) if (!f[campo] || String(f[campo]) < v) return false
    for (const [campo, v] of Object.entries(c.hasta)) if (!f[campo] || String(f[campo]) > v) return false
    for (const [campo, v] of Object.entries(c.min)) if (!(Number(f[campo]) >= v)) return false
    for (const [campo, v] of Object.entries(c.max)) if (!(Number(f[campo]) <= v)) return false
    if (c.rotas && rotas(f).length === 0) return false
    if (buscada && !Object.values(f).some((v) => plano(String(v)).includes(buscada))) return false
    return true
  })
  if (c.orden) {
    const signo = c.dir === 'desc' ? -1 : 1
    salida.sort((a, b) => {
      const x = a[c.orden]
      const y = b[c.orden]
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * signo
      return String(x ?? '').localeCompare(String(y ?? ''), 'es', { numeric: true }) * signo
    })
  }
  return salida
}
