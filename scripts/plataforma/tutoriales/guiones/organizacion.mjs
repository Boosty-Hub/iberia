// Tutoriales de «Organización y personas» (NUC-ORG): una pestaña, un capítulo. Se graban contra PRUEBAS.
// Regrabados el 30-nov-2026 con el módulo único (Personas es la lista única, la ficha del cargo, Plazas y dotación,
// Escenarios y cambios y el plan de formación por cargo), con la voz de Sebastián.
import { abrirFicha, bloque, boton, cerrarFicha, cierre, escenaTabla, fila, pestanaFicha, primeraFila } from './comun.mjs'

export const modulo = 'NUC-ORG'
export const conVoz = true
const K = 'ORGANIZACIÓN Y PERSONAS · TUTORIAL'
const B = '/sistema/nucleo/organizacion'

export const capitulos = [
  {
    id: 'resumen',
    titulo: 'Resumen de la organización',
    descripcion: 'La estructura y la gente de un vistazo: la dotación, lo que falta y lo que pide atención.',
    ruta: `${B}/resumen`,
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Resumen', 'La estructura y la gente de Iberia de un vistazo')
      await a.quitarPortada()
      await a.sub('El Resumen muestra, a la fecha que elijas, la dotación: lo aprobado, lo ocupado, las vacantes y lo que está por encima.')
      await a.resaltar(bloque(page, 'Dotación aprobada'), 2000)
      await a.resaltar(bloque(page, 'Por encima'), 1600)
      await a.sub('La segunda fila dice lo que falta: personas sin plaza, cargos sin descripción, procesos sin dueño y vínculos por confirmar.', 600)
      await a.resaltar(page.locator('[data-resumen-cifras]'), 3000)
      await a.sub('Cada cifra dice de dónde sale, y un clic te lleva a su tabla ya filtrada.', 600)
      await a.sub('Debajo, la dotación de cada dirección contra el plan, y a la derecha lo que pide atención.', 600)
      await a.resaltar(bloque(page, /^Dotación por dirección/, false), 2600)
      await a.resaltar(bloque(page, 'Lo que pide atención'), 2600)
      await a.sub('Más abajo, cómo van las descripciones de cargo y los dueños de proceso.', 600)
      await a.resaltar(bloque(page, 'Descripciones de cargo'), 2200)
      await a.resaltar(bloque(page, 'Procesos con dueño'), 2200)
      await a.arriba()
      await a.sub('Con «Datos al», en la barra de arriba, ves la organización como estaba en cualquier fecha.', 600)
      await a.resaltar(page.locator('input[type=date]:visible').first(), 2400)
      await cierre(a, 'Así pasas del resumen al detalle sin buscar nada a mano.')
    },
  },
  {
    id: 'organigrama',
    titulo: 'El organigrama',
    descripcion: 'La estructura en un lienzo: desplegar, buscar, abrir la ficha y verlo en pantalla completa.',
    ruta: B,
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await page.locator('.react-flow__node').first().waitFor({ timeout: 20000 })
      await a.portada(K, 'El organigrama', 'La estructura de Iberia en un lienzo que se despliega')
      await a.quitarPortada()
      await a.sub('El organigrama dibuja unidades y plazas. Cada caja dice cuánta gente tiene contra su dotación aprobada.')
      await a.resaltar(page.locator('.react-flow__node').filter({ hasText: 'Junta Directiva' }), 2400)
      await a.sub('El color del borde lo dice de un vistazo: en dotación, con vacantes o por encima. La leyenda está arriba.', 600)
      await a.resaltar(page.locator('.lz-leyenda').first(), 2400)
      await a.sub('Un clic en una caja la despliega o la pliega.', 600)
      await a.clic(page.locator('.react-flow__node').filter({ hasText: 'Dirección de Finanzas' }).first(), 2200)
      await a.sub('Para ir directo a una unidad, búscala: el lienzo la enfoca.', 600)
      await a.escribir(page.getByPlaceholder('Buscar y enfocar…'), 'Compras', 1200)
      await a.clic(page.locator('#lz-resultados [role=option]').first(), 2000)
      await a.sub('Doble clic, o «Ficha ›», abre su ficha al lado, sin perder el dibujo.', 600)
      await a.clic(page.locator('.react-flow__node.selected, .react-flow__node').filter({ hasText: 'Gerencia de Compras' }).first(), 1800, { doble: true })
      await a.pausa(1200)
      await pestanaFicha(page, a, /Dotación/, 'En la ficha están su dotación, sus plazas, de quién depende y su historia.')
      await cerrarFicha(page, a)
      await a.sub('«Pantalla completa» deja solo el lienzo, para ver todo mejor. Esc o el mismo botón para salir.', 600)
      await a.clic(boton(page, /Pantalla completa/), 2400)
      await a.clic(boton(page, /Desplegar todo/), 2600)
      await a.clic(boton(page, /Salir de pantalla completa/), 1500)
      await a.sub('Con «Color» cambias lo que se mira; también puedes bajar el dibujo en PNG o el PDF de la rama elegida.', 600)
      await a.resaltar(page.locator('.lz-herramientas select').first(), 1800)
      await a.resaltar(boton(page, /PDF del subárbol/), 1800)
      await a.sub('Arriba eliges el lienzo o el esquema, la fecha, y la realidad o un escenario para ensayar cambios.', 600)
      await a.resaltar(page.getByRole('button', { name: 'Esquema' }).first(), 1600)
      await cierre(a, 'El organigrama siempre sale de las plazas vigentes: lo que cambies en una ficha se ve aquí.')
    },
  },
  {
    id: 'plazas',
    titulo: 'Plazas y dotación',
    descripcion: 'Cada puesto aprobado con su dotación y sus titulares, el árbol de dependencias y el plan.',
    ruta: `${B}/plazas`,
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Plazas y dotación', 'Cada puesto aprobado, con quién lo ocupa')
      await a.quitarPortada()
      await a.sub('Plazas es la tabla de cada puesto vigente: unidad, cargo, dotación aprobada, ocupadas, vacantes y lo que sobra.')
      await a.resaltar(page.locator('table').first(), 2200)
      await escenaTabla(page, a, { buscar: 'Compras', corto: true })
      await a.sub('La dotación y la nómina se editan en la misma celda. Mira: le subo la dotación a esta plaza.', 600)
      const col = await page.locator('thead th').evaluateAll((ths) => ths.findIndex((t) => /Dotación/.test(t.textContent || '')))
      const celda = page.locator('tbody tr').first().locator('td').nth(col)
      const antes = Number(((await celda.textContent()) || '1').replace(/\D/g, '') || '1')
      await a.clic(celda.locator('button').first(), 600)
      await a.escribir(celda.locator('input').first(), String(antes + 1), 300)
      await a.tecla('Enter', 1800)
      await a.sub('No entra de una vez: queda en «Mis cambios», tu borrador. La celda sigue mostrando lo vigente hasta que se apruebe.', 600)
      await a.resaltar(page.getByRole('link', { name: /Mis cambios/ }).first(), 2600)
      await abrirFicha(page, a, fila(page, 'Gerente de Compras'), 'Una fila abre la ficha de la plaza: quién la ocupa, de quién depende y en qué procesos interviene.')
      await pestanaFicha(page, a, /Ocupantes/, '«Ocupantes» dice quién la tiene y desde cuándo.')
      await pestanaFicha(page, a, /Procesos/, '«Procesos» dice de cuáles es dueña y en cuáles aprueba, revisa o ejecuta.')
      await cerrarFicha(page, a)
      await a.sub('Arriba cambias de vista: el árbol cuelga cada plaza de la plaza a la que reporta.', 600)
      await a.clic(page.getByRole('link', { name: 'Árbol de dependencias' }).first(), 2800)
      await a.sub('Y el plan de dotación compara lo aprobado contra el plan del año.', 600)
      await a.resaltar(page.getByRole('link', { name: 'Plan de dotación' }).first(), 2000)
      await cierre(a, 'Desde aquí se ve y se corrige la estructura puesto por puesto.')
    },
  },
  {
    id: 'personas',
    titulo: 'Personas',
    descripcion: 'La única lista de la gente de Iberia: su plaza, su cuenta, el Portal planta y su formación.',
    ruta: `${B}/personas`,
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Personas', 'Toda la gente de Iberia en una sola lista')
      await a.quitarPortada()
      await a.sub('Personas es la única lista de la gente de Iberia: en plaza, sin plaza o por encima de la dotación.')
      await a.sub('Cada fila dice su cargo, su unidad, si tiene cuenta, si entró al Portal planta y cómo va en su formación.', 600)
      await a.resaltar(page.locator('table').first(), 2400)
      await a.sub('Arriba, los filtros rápidos con su cuenta. Un clic y la lista queda filtrada.', 600)
      await a.clic(page.getByRole('link', { name: /^Sin plaza/ }).first(), 2600)
      await a.clic(page.getByRole('link', { name: /^Todas/ }).first(), 1600)
      await escenaTabla(page, a, { buscar: 'Analista', textoBuscar: 'Busca por nombre, ficha, cargo o unidad.', corto: true })
      await a.sub('«≠ padrón» marca cuando el padrón de Capital Humano escribe otro cargo que el de su plaza.', 600)
      await a.resaltar(page.locator('thead th').filter({ hasText: '≠ padrón' }).first(), 2400)
      await abrirFicha(page, a, primeraFila(page), 'Una fila abre la ficha de la persona.')
      await pestanaFicha(page, a, /Cargo y plaza/, '«Cargo y plaza»: su plaza, a quién reporta y su trayectoria. Moverla a otra plaza se propone.')
      await pestanaFicha(page, a, /^Procesos/, '«Procesos»: en qué procesos interviene por su cargo y su plaza.')
      await pestanaFicha(page, a, /^Formación/, '«Formación»: lo que pide su cargo y su avance en el curso.')
      await pestanaFicha(page, a, /^Accesos/, '«Accesos»: su cuenta, su enlace al Portal planta y cuántas veces entró.')
      await cerrarFicha(page, a)
      await a.sub('Los datos de Capital Humano —cédula, teléfono, correo— solo los ve quien trabaja el padrón, en su pestaña con candado.', 3400)
      await cierre(a, 'Padrón y accesos ya no es otra pantalla: todo está aquí y en la ficha de cada persona.')
    },
  },
  {
    id: 'cargos',
    titulo: 'Cargos',
    descripcion: 'El catálogo de cargos y la ficha de cada uno: su descripción, sus plazas, sus procesos y su formación.',
    ruta: `${B}/cargos`,
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Cargos', 'El catálogo de cargos y la ficha de cada uno')
      await a.quitarPortada()
      await a.sub('Cargos es el catálogo: familia, nivel y sinónimos, que son los otros nombres con que aparece el cargo.')
      await a.resaltar(page.locator('thead th').filter({ hasText: 'Sinónimos' }).first(), 2200)
      await escenaTabla(page, a, { buscar: 'Empacador', corto: true })
      await a.escribir(page.getByRole('textbox', { name: 'Buscar en la tabla' }).first(), 'Empacador', 1400)
      await abrirFicha(page, a, fila(page, 'Empacador'), 'Una fila abre la ficha del cargo.')
      await pestanaFicha(page, a, /^Descripción/, 'La descripción del cargo es un documento vivo: se edita por secciones, con versiones y aprobación.')
      await pestanaFicha(page, a, /^Plazas y ocupantes/, '«Plazas y ocupantes»: dónde está el cargo en la estructura y quién lo ocupa.')
      await pestanaFicha(page, a, /^Procesos/, '«Procesos»: qué hace el cargo en cada proceso, con la cita del documento que lo dice.')
      await pestanaFicha(page, a, /^Formación/, '«Formación»: lo que pide el cargo, del plan de formación por cargo.')
      await pestanaFicha(page, a, /^Versiones/, '«Versiones»: cómo se llamó y cómo cambió el cargo, con su fecha.')
      await cerrarFicha(page, a)
      await a.sub('Lo que el levantamiento sugirió y falta confirmar está en «Por confirmar»: se decide en lote y se propone.', 600)
      await a.clic(page.getByRole('link', { name: 'Por confirmar' }).first(), 3000)
      await a.sub('Cada vínculo trae su cita; lo marcas, lo confirmas o lo descartas, y va a «Mis cambios» para que otra persona lo apruebe.', 3400)
      await cierre(a, 'Un catálogo limpio hace que plazas, nómina, procesos y organigrama hablen del mismo cargo.')
    },
  },
  {
    id: 'dotacion',
    titulo: 'Dotación',
    descripcion: 'La dotación contra el plan del año, por dirección y por unidad y cargo, y las versiones del plan.',
    ruta: `${B}/dotacion`,
    recurso: 'sistema:dotacion',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Dotación', 'Lo aprobado, lo ocupado y el plan del año')
      await a.quitarPortada()
      await a.sub('Dotación compara lo aprobado y lo ocupado contra el plan del año. Sin costos: esos están en Costos 🔒.')
      await a.resaltar(bloque(page, 'Plan 2026'), 2400)
      await a.sub('Debajo, el plan contra lo real por dirección. Una fila filtra la tabla de abajo por esa dirección.', 600)
      await a.resaltar(bloque(page, 'Plan contra real, por dirección'), 3000)
      await a.sub('El plan se guarda en versiones: una versión aprobada no se toca, y el cambio es una versión nueva.', 600)
      await a.resaltar(bloque(page, /Plan de dotación \d{4}: versiones/, false), 3000)
      await a.sub('Para proponer cambios, se abre una versión en borrador con una nota de qué cambia y por qué, y va a aprobación.', 600)
      await a.resaltar(boton(page, /Abrir versión en borrador/), 2400)
      await a.sub('Y la tabla, por unidad y cargo: aprobada, ocupada, vacantes y lo que sobra, con sus filtros y su CSV.', 600)
      await a.resaltar(page.locator('table').last(), 2600)
      await cierre(a, 'Dotación es la base para pedir personal: una requisición se mide contra esto.')
    },
  },
  {
    id: 'costos',
    titulo: 'Costos 🔒',
    descripcion: 'El costo de referencia de la dotación, solo para quien tiene el perímetro de nómina.',
    ruta: `${B}/costos`,
    recurso: 'sistema:costos',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Costos 🔒', 'El costo de referencia de la dotación')
      await a.quitarPortada()
      await a.sub('Costos es perímetro de nómina: lo ve solo quien tiene ese permiso, y la IA no entra aquí.')
      await a.sub('Es el costo de referencia del cargo multiplicado por la dotación, no el salario de nadie.', 600)
      await a.resaltar(bloque(page, 'Costo mensual de la dotación'), 3000)
      await a.sub('Las cifras van en bolívares con la tasa BCV del día; cambias a dólares con Bs/USD en la barra de arriba.', 600)
      await a.resaltar(bloque(page, 'Tasa BCV usada'), 2400)
      await a.sub('Cuatro vistas: por unidad, el costo de referencia de cada cargo, sus componentes y los parámetros.', 600)
      await a.clic(boton(page, 'Costo de referencia por cargo'), 2200)
      await a.clic(boton(page, 'Componentes'), 2200)
      await a.clic(boton(page, 'Parámetros'), 2200)
      await a.clic(boton(page, 'Por unidad'), 1500)
      await a.sub('Cambiar un costo, un componente o un parámetro también pasa por aprobación: queda en «Mis cambios» hasta que lo firman.', 3400)
      await cierre(a, 'Un cargo sin costo de referencia sale contado aparte, para completarlo.')
    },
  },
  {
    id: 'requisiciones',
    titulo: 'Requisiciones de personal',
    descripcion: 'Pedir personal y seguir la requisición por su ruta de aprobación.',
    ruta: `${B}/requisiciones`,
    recurso: 'sistema:requisiciones',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Requisiciones de personal', 'Pedir personal y seguirlo paso a paso')
      await a.quitarPortada()
      await a.sub('Aquí están todas las requisiciones: el paso en que van, quién la tiene y cuántos días lleva ahí.')
      await a.resaltar(bloque(page, 'En aprobación'), 2000)
      await a.resaltar(bloque(page, 'Más de 5 días en un paso'), 2200)
      await a.sub('«Solo las mías» deja las que pediste tú.', 600)
      await a.resaltar(boton(page, 'Solo las mías'), 1800)
      await a.sub('Para pedir personal, «+ Nueva requisición»: el cargo, la unidad, cuántas personas y el motivo.', 600)
      await a.clic(boton(page, /Nueva requisición/), 2400)
      await a.sub('Se guarda como borrador: antes de enviarla ves cómo cambia la dotación de la unidad y la ruta de firmas que va a recorrer.', 600)
      await a.resaltar(page.getByText('Justificación', { exact: false }).first(), 2600)
      await a.clic(page.getByRole('navigation', { name: 'Pestañas del módulo' }).getByRole('link', { name: 'Requisiciones' }), 2200)
      await abrirFicha(page, a, fila(page, 'En selección'), 'Una fila abre la requisición: su impacto en la dotación y su ruta de aprobación, firma por firma.')
      await a.pausa(1500)
      await cerrarFicha(page, a)
      await cierre(a, 'Cada firma queda registrada con quién y cuándo; nada se aprueba fuera de la ruta.')
    },
  },
  {
    id: 'escenarios',
    titulo: 'Escenarios y cambios',
    descripcion: 'Ensayar la estructura sin tocar la de hoy y seguir tus cambios hasta que se aprueban.',
    ruta: '/sistema/nucleo/escenarios',
    recurso: 'sistema:escenarios',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Escenarios y cambios', 'Ensayar la estructura sin tocar la de hoy')
      await a.quitarPortada()
      await a.sub('Un escenario es una copia de la estructura para diseñar cómo debería ser, sin tocar la realidad.')
      await a.sub('Cada uno dice sus altas, cierres y cambios contra la realidad, y si choca con algo que cambió después.', 600)
      await a.resaltar(bloque(page, 'Escenarios de estructura'), 2800)
      await a.sub('«+ Nuevo escenario» arranca uno desde hoy. Lo diseña quien edita la estructura y lo aprueba otra persona.', 600)
      await a.resaltar(boton(page, /Nuevo escenario/), 2200)
      await a.sub('Debajo, tus cambios: lo que propusiste en cualquier pantalla queda en tu borrador hasta que lo envías.', 600)
      await a.resaltar(page.locator('h2', { hasText: 'Mis cambios' }).first().locator("xpath=ancestor::*[self::section or contains(@class,'rounded-xl')][1]"), 2800)
      await a.sub('Al enviarlo eliges desde qué fecha rige; cuando otra persona lo aprueba, entra a la realidad y lo anterior queda en el historial.', 3600)
      await cierre(a, 'Así se discute una reestructuración con números, antes de hacerla.')
    },
  },
  {
    id: 'conciliacion',
    titulo: 'Conciliación de la estructura',
    descripcion: 'Lo que la carga no pudo decidir sola: se resuelve diciendo qué se corrigió.',
    ruta: '/sistema/nucleo/conciliacion',
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Conciliación', 'Lo que la carga no pudo decidir sola')
      await a.quitarPortada()
      await a.sub('Al cargar la estructura, lo que no cuadraba quedó aquí: contradicciones entre fuentes, faltantes e inferencias.')
      await a.resaltar(bloque(page, 'Contradicciones'), 2200)
      await a.resaltar(bloque(page, 'Inferencias por confirmar'), 2000)
      await a.sub('Cada punto dice qué hay que decidir, y espera a Capital Humano o a Calidad.', 600)
      await escenaTabla(page, a, { buscar: 'dotación', textoBuscar: 'Busca un tema o una unidad.', corto: true })
      await abrirFicha(page, a, primeraFila(page), 'Una fila abre el punto. Se resuelve diciendo qué se corrigió, o se descarta con su motivo; todo queda registrado.')
      await a.pausa(1500)
      await cerrarFicha(page, a)
      await cierre(a, '«Más de 30 días abiertos» avisa lo que se está quedando sin atender.')
    },
  },
  {
    id: 'historial',
    titulo: 'Historial de la estructura',
    descripcion: 'Quién cambió qué y cuándo: nada se borra.',
    ruta: `${B}/historial`,
    recurso: 'sistema:auditoria',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Historial', 'Quién cambió qué y cuándo')
      await a.quitarPortada()
      await a.sub('El historial registra cada cambio en la estructura, el plan, las requisiciones y los escenarios.')
      await a.sub('Nada se borra: un cambio cierra la versión anterior y abre otra. Aquí ves cuándo, quién, qué y sobre qué objeto.', 600)
      await a.resaltar(page.locator('table').first(), 2800)
      await escenaTabla(page, a, { buscar: 'Requisición', textoBuscar: 'Filtra por objeto, persona o tipo de cambio.', corto: true })
      await a.sub('La columna «Cambio» dice qué pasó: el estado de antes y el de después, o lo que se dio de alta.', 600)
      await a.resaltar(page.locator('thead th').filter({ hasText: 'Cambio' }).first(), 2600)
      await a.arriba()
      await a.sub('Arriba, «Comparar fechas»: elige dos fechas y ves qué cambió entre una y otra, y la dotación de cada mes.', 600)
      await a.resaltar(boton(page, 'Comparar'), 2600)
      await cierre(a, 'Lo del perímetro de nómina aparece con su candado 🔒, solo para quien tiene el permiso.')
    },
  },
  {
    id: 'plan-formacion',
    titulo: 'Plan de formación por cargo',
    descripcion: 'Qué formación pide cada cargo, obligatoria o recomendada, con su fuente.',
    ruta: '/sistema/nucleo/formacion/plan',
    recurso: 'sistema:estructura',
    async guion(page, a, { marcarInicio }) {
      marcarInicio()
      await a.portada(K, 'Plan por cargo', 'Qué formación pide cada cargo')
      await a.quitarPortada()
      await a.sub('El plan por cargo dice qué formación pide cada cargo. Una columna por formación del catálogo y una fila por cargo.')
      await a.resaltar(page.locator('thead').first(), 2400)
      await a.sub('El punto lleno es obligatoria, el vacío recomendada y la raya, no aplica. Pasa el cursor por una marca y ves su fuente.', 600)
      await a.resaltar(page.locator('tbody tr').first(), 2400)
      await a.sub('Lo punteado es una sugerencia: sale de lo que dice la descripción del cargo y espera a que alguien decida.', 600)
      await a.clic(page.getByRole('link', { name: /Con sugerencias por decidir/ }).first(), 600)
      await page.waitForURL(/ver=sugerencias/, { timeout: 20000 })
      await page.waitForLoadState('networkidle')
      await a.pausa(1200)
      await a.sub('«Decidir» abre el plan del cargo: eliges cada formación y lo propones.', 600)
      await a.clic(page.getByRole('button', { name: 'Decidir', exact: true }).first(), 2600)
      await a.sub('No entra de una vez: va a «Mis cambios» y rige cuando otra persona lo aprueba. Lo anterior queda en la historia del cargo.', 3400)
      await a.tecla('Escape', 900)
      await a.sub('Abajo está el catálogo de formaciones, cada una con el documento del SGC que la regula.', 600)
      await a.resaltar(bloque(page, 'El catálogo de formaciones'), 2800)
      await a.arriba()
      await a.sub('Una formación nueva también se propone, con «+ Nueva formación».', 600)
      await a.resaltar(boton(page, /Nueva formación/), 2200)
      await cierre(a, 'El cumplimiento de cada persona sale en su ficha, en la pestaña Formación.')
    },
  },
]
