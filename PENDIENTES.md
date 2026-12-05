# Qué falta

Todo lo que está sin cerrar, en un solo sitio.

**Ordenado por los siete entregables que el contrato compromete**, no por quién lo pidió
ni por qué tan avanzado está. Esa es la única lista contra la que nos van a medir: la
tabla de la página 7 de la Propuesta Técnica y Económica, recogida en la **cláusula 5**
del contrato **CONT-2026-08-0002**. Los dos documentos están en el módulo de archivos.

> **Cómo leer esto.** Cada entregable tiene una fecha de vencimiento real, contada desde
> la firma del **6 de agosto de 2026**. Lo que no aparezca aquí abajo no lo estamos
> entregando — por bueno que sea.

**Revisado el 9 de octubre: día 64 de 153.** Se pasaron la reunión con Alberto del 29 de
septiembre, las del 2 y el 8 de octubre y la jornada del 7 en Cagua. **La entrega y cierre de la
Fase 1 es el miércoles 21 de octubre, y ya está agendada.**

*El 23 de octubre (día 78) solo se sumó lo que bloquea desde ese día y la app de iPhone, en el
entregable 2. El resto no se ha vuelto a revisar desde el 9, y lo que salió el 21 está por pasarse.*

*El 6 de noviembre (día 92) solo se actualizó lo de la app y lo de Netlify.*

| | Entregable | Vence | Cómo va |
|---|---|---|---|
| 1 | Plan de comunicación y comunicado oficial | **6 sep** | 🟡 **El comunicado salió**; falta el plan con fecha y el vocero |
| 2 | App de comunicación interna (v1) **desplegada** | 30 sep | 🟡 **Desplegada el 25 de septiembre** en `iberiavenezuela.netlify.app`, con el resto del panel. Falta la revisión con mercadeo y limpiar las fichas de muestra antes de dar cuentas · **La app de iPhone** (PEN-14661): avisos, enlaces, y reportar y bloquear en producción; la compilación 3 fue devuelta por Apple el 5 de noviembre con preguntas y falta responderlas: ver «La app en las tiendas» |
| 3 | Las tres formaciones y el chat de Claude andando | 31 oct | 🟡 **Dos dictadas**: la directiva el 26 de agosto y los gerentes el 23 de septiembre. **La de líderes no se pudo dictar el 7 de octubre** por la VPN de Cagua: hay que reprogramarla |
| 4 | Entrevistas y levantamiento (informes por área) | 7 nov | 🟡 **36 de ~25**: con Alberto (29 sep) y Flaviano y Gustavo (7 oct), las tres sin transcripción cargada · ENT-029 sin hacer · 394 hallazgos, 42 desarrollados · **0 informes por área** |
| 5 | Inventario de sistemas, datos, equipos y conectividad | 14 nov | 🟠 Sale de las entrevistas y ya está saliendo |
| 6 | Programa de formación de planta **diseñado** | 30 nov | ✅ Hecho, y muy por encima |
| 7 | **Documento de Arquitectura de IA** + plan fases 2–4 | **6 dic** · se entrega el **21 oct** | 🟠 **11 secciones, completo en borrador**, hallazgos primero · 🔴 solo 2 hallazgos validados · la reunión de entrega con los directores está agendada |

---

## 🟠 El mapa de JD Edwards y el espejo (desde el 3 de diciembre de 2026)

✅ **Mapa armado y módulo Administración › Mapa de JD Edwards** (rama `jde/mapa-base`, en GitHub desde el 3-dic, sin pasar a `main`), leyendo el catálogo del AS400 en solo
lectura. Cómo funciona, en `AGENTS.md` («El mapa de JD Edwards»). Desde el 3-dic también las orquestaciones del Orchestrator
(pestaña Orquestaciones: cómo entra y sale cada dato entre la app de ventas y JD), leídas sin ejecutar ninguna. Lo que dice el mapa de la base de Iberia (permisos,
diario, tablas sin descripción) está en el propio módulo, no aquí: el repositorio es público.

| Qué | De quién | Estado |
|---|---|---|
| 🔴 **Un usuario del AS400 propio del conector, de solo consulta garantizada por el servidor** (`*USE` sobre las bibliotecas de datos y nada más), y cambiar la clave del usuario que se usó para el mapa | Iberia (Tecnología) vía Gabriel | 🔴 Pedir: el detalle, en Mapa de JD Edwards › Para el espejo |
| Permiso para leer el diario (journal) y sus receptores, y cuántos días de receptores se guardan | Iberia (Tecnología) vía Gabriel | Pendiente |
| Lectura del catálogo de objetos de JD (`OL920.F9860`) para el usuario de Db2 | Iberia (Tecnología) vía Gabriel | ✅ Ya no hace falta para el mapa: la descripción se lee por el AIS (`extraer-descripciones.mjs`, 3-dic) |
| Qué hacen los disparadores que ya existen sobre tablas de JD (los lista el módulo), antes de sumar otra lectura | Iberia (Tecnología) | Pendiente |
| Llevar el mapa a Supabase para que el módulo se vea en línea | Martha (3-dic) | ✅ Bucket privado `jde-mapa`; se actualiza con `subir-mapa.mjs` cada vez que se vuelva a extraer |
| Confirmar las dependencias «por clave» de las tablas que va a leer el espejo, y describir las propias de Iberia sin descripción | Equipo Boosty con Iberia | Pendiente |
| 🔴 **Un usuario de servicio propio para el Orchestrator (AIS)**, con solo los permisos de las orquestaciones que use la plataforma, HTTPS en el AIS y cambiar la clave del usuario que se usó para leerlo | Iberia (Tecnología) vía Gabriel | 🔴 Pedir |
| Confirmar en el Orchestrator Studio las columnas «probables» de las pantallas propias (Mapa de JD Edwards › Orquestaciones) | Equipo Boosty con Iberia | Pendiente |
| Un entorno de pruebas de JD para ensayar orquestaciones nuevas antes de producción | Iberia (Tecnología) vía Gabriel | Pendiente |
| Rebasar `jde-visor` (commit `34d2cc4`) sobre `main` y subirla; `jde/mapa-base` ya está en GitHub (3-dic) | Equipo Boosty | Pendiente |

---

## 🟠 Comercial · F0 «Cimientos de datos» (desde el 5 de diciembre de 2026)

✅ **Modelo, permisos, pantallas y datos de demostración en PRUEBAS** (rama `comercial/f0`, sin pasar a `main` ni a producción):
cómo funciona, en `AGENTS.md` («Comercial»). `probar-comercial.mjs`: 28/28. **El espejo de JD y las orquestaciones van al final**
(Gabriel, 5-dic): se construye todo antes con demostración o con la extracción de XSale.

| Qué | De quién | Estado |
|---|---|---|
| 🔴 **La carpeta de la extracción de XSale del 11-nov** (`json/` y los `.txt`, la `JDE_DATOS_DIR` del PR #2): no está en GitHub, ni en las bases, ni en los buckets | Martha vía Gabriel | 🔴 Pedir. Con ella: `cargar-xsale.mjs --dir <carpeta>` en modo revisar y cerrar el mapeo (día de visita, dirección, coordenadas) |
| Explicarle a Gabriel la autoventa (zonas 230–239) y decidir si es una cuarta modalidad | Equipo Boosty → Gabriel | Pendiente |
| Las agencias de trade (quiénes son y qué registran) | Gabriel | Las pasa más adelante |
| De qué marca cuelga cada línea de XSale (en las semillas, las 12 líneas cuelgan de Iberia) | Iberia (Comercial / Trade) | Por confirmar |
| Contenido real de K-21 (portafolio por canal y clase, metas de anaquel) y K-22 (competencia) | Iberia (Trade) | Pendiente: hoy son de demostración |
| Geocodificar los puntos de venta para llegar al 95 % verificado (Mapbox, de pago) | Equipo Boosty, con OK del costo | Pendiente |
| Pasar la estructura de venta y las asignaciones al pipeline de cambios con aprobación (hoy se escriben directo, solo en pruebas) | Equipo Boosty | 🔴 Antes de producción |
| Producción: las dos migraciones y exponer el esquema `comercial` (`pasar-a-produccion.mjs` ya lo incluye) | Equipo Boosty, con OK de Gabriel | Pendiente |
| Las descripciones de `control.modulo` en PRUEBAS tienen tildes dañadas (mojibake, previo a F0) | Equipo Boosty | Pendiente |

---

## 🟠 Procesos y documentos vivos (rediseño, desde el 28 de noviembre de 2026)

✅ **Los 20 macroprocesos en producción desde el 29-nov**, con tipologías, imágenes, hojas de seguridad y formatos por
producto separados y galerías (bitácora, sesiones 65 a 67). El 29-nov se completó la carpeta entera: solo lo procedimental en los procesos y las normas
externas aparte. Plan y revisión en `plataforma/propuestas/` (fuera de git).

| Qué | De quién | Estado |
|---|---|---|
| **Estructura y personas**: revisar el rediseño (`rediseno-estructura-personas.html`) y decidir si el vínculo organigrama–proceso es por caja o por área; mientras, organigramas y descripciones de cargo siguen en sus procesos | Gabriel | 🟠 En pruebas va **por cargo** (la caja se resuelve al leer; el dueño, por plaza): ver «Organización y personas · Fase 0» |
| Separar los cargos distintos guardados como «versiones» de un documento (en Compras, 6 versiones son 5 cargos) antes de aprobar nada | Equipo Boosty | 🟠 Las descripciones de cargo, hechas en pruebas (`separar-descripciones.mjs`); falta producción |
| Guías y publicaciones de terceros transcritas antes de la regla «solo origen»: ¿se les quita el texto? (las normas externas se quedan, ya decidido) | Gabriel | Pendiente |
| 12 archivos sin subir por tamaño y 188 sin vista previa (quedan con su editable) | Equipo Boosty | Pendiente |
| 🔴 **Cambiar las claves de ISODocument** (30 personas): la hoja estuvo publicada desde el 24-nov; hoy solo la ven los administradores. Lo mismo con las claves visibles en los originales de usuarios y dominio de TI | Iberia (TI) vía Gabriel | 🔴 |
| 🔴 **Hojas de seguridad que no son del producto que dice el archivo**: «ACETONA» (QMax) es metil etil cetona; «éter dietílico» es éter de petróleo; «tolueno merck» es Eusolex 2292; «alcohol amílico» es isoamílico; dos medios de cultivo cruzados. Pedir las correctas | Iberia (SSL) vía Gabriel | 🔴 |
| Calidad: confirmar cuál manda, el firmado o el Word, en salsa rica, salsa soya, mostaza y Tomatemix | Iberia vía Gabriel | 🟠 |
| Pedir archivos: ISO 14001:2015 y la presentación del 5.º foro (con contraseña), COVENIN 1472 y 1642 (dañadas), página 7 de la COVENIN 2520, y en PDF los mapas Visio de Compras, Diseño y Desarrollo, y Metrología | Iberia vía Gabriel | 🟠 |
| Dar «Documentos de perímetro» en Roles a quien deba ver los 6 documentos restringidos | Gabriel | Pendiente |
| Verificar en el sitio los macroprocesos que solo se revisaron en pruebas; `verificar-macro.mjs` marca un proceso por macro porque cuenta antes de que pinte la página: corregir la prueba | Equipo Boosty | Pendiente |
| 24 documentos con `S/C-` o sin código que el actualizador no encontró en producción (`S/C-2.6-01`, `S/C-3.8-01`): comprobar sus imágenes | Equipo Boosty | Pendiente |
| Resolver a mano los choques entre revisiones (II-63-40-002, e3f89a8b, enlaces sobrantes de 3.8, las dos altas de II-11-20-001) — en `CONTINUAR.md` | Equipo Boosty | Pendiente |
| Las claves de nombres de contacto y choferes en el maestro de clientes de 2.8 (II-53-40-007): ¿se quedan? | Gabriel | Pendiente |
| Las 6 preguntas de 1.1 a la Gerencia General (dueño de misión y política, versión 2024 perdida, plan estratégico, Junta Directiva, ISO 9001, dueño de 1.1.4) | Iberia vía Gabriel | 🟠 |
| Las 12 preguntas del plan por macroproceso (Asesor Jurídico, Olympia, POP, Archivo Central, metrología, repuestos, crédito, maquila, código 81, códigos 21/22, codificación nueva) | Iberia vía Gabriel | 🟠 |
| Aprobar la lista de macroprocesos propuesta (5 procesos nuevos, 6 que se mueven, 3 duplicados, retiro de II-14) y aplicarla al mapa | Gabriel | 🟠 «Como ya tenemos los 20 macroprocesos» (28-nov); los cambios de procesos se aplican al llegar a cada macroproceso |
| Probar de punta a punta la firma del flujo «Documento del SGC» (dueño → Calidad) con dos cuentas y la publicación de la versión | Equipo Boosty | Pendiente: `probar-documentos-vivos.mjs` llega hasta la solicitud |
| Atar «Gestión de la Calidad» a un cargo (hoy: casilla «Aprobar cambios») y «Dueño del proceso» a la plaza dueña (hoy: jefe de la unidad dueña) | Equipo Boosty con Iberia | Pendiente |

### La validación grabada del to-be (4-dic-2026)

Fase 1 en producción desde el 4-dic-2026 (AGENTS.md, «La validación grabada del to-be»). El mismo día, a pedido de Gabriel, la validación pasó a la pestaña Flujo («● Validar», mirando el diagrama, marcas por paso).

| Qué | De quién | Estado |
|---|---|---|
| ~~Publicar la fase 1~~: migración en producción y `main` el 4-dic-2026. Falta una grabación corta en el sitio con una cuenta real | Equipo Boosty | 🟠 |
| ~~Subir **NUC-PRO-IA-04** de N0 a N1 en producción~~ ✅ 4-dic-2026, por excepción (ver la fila de IA-05) | Equipo Boosty | ✅ |
| Revisar las 16 preguntas guía (ahora opcionales: la sesión se hace sobre el flujo) con el líder de procesos de Iberia | Iberia vía Gabriel | Pendiente |
| ~~**Fases 2 y 3** construidas en PRUEBAS~~ (4-dic-2026, sin publicar por orden de Gabriel): transcripción con Azure por lotes, minuta y propuesta de NUC-PRO-IA-05, «Hoy \| To-be» por recorrido y por campo, y la creación de borradores. Migración `20261204120000_validacion_procesada.sql` (solo en pruebas) | Equipo Boosty | ✅ pruebas |
| ~~**Publicar las fases 2 y 3**~~ ✅ 4-dic-2026 con el OK de Gabriel: respaldo, migraciones `20261204120000` y `20261204130000`, `main` 7c01d34, el entorno de Netlify (ya estaba) y el trabajo `validacion-procesar` de pg_cron cada 5 min | Equipo Boosty | ✅ |
| ~~Subir **NUC-PRO-IA-05** de N0 a N1 en producción~~ ✅ 4-dic-2026, con IA-04, **por excepción** por instrucción de Gabriel (primera corrida), sin la doble firma: la ruta `nivel_ia` no tenía firmantes y se arregló el mismo día (revisa Martha Fuentes, Gerente de TI; aprueba Alberto, Gerente General). Registrado en `ia.cambio_nivel` | Equipo Boosty | ✅ |
| **Avisar a Iberia de la excepción** (IA-04 e IA-05 subieron sin sus firmas) y juntar la evidencia para subir a N2: propuestas revisadas contra el audio en las primeras sesiones, sin nada inventado. N2 va por la ruta | Gabriel; Equipo Boosty | Pendiente |
| ~~La propuesta no tocaba documentos ni decisiones~~ ✅ 4-dic-2026 en pruebas: documentos de cada paso, salidas y decisiones nuevas, entradas y salidas de la caracterización y el texto de los documentos del SGC del proceso (bloque por bloque, a su borrador). Y si se descarta lo creado, la sesión no dice nada y se puede volver a pasar. En `main` el 4-dic-2026 con el OK de Gabriel (sin migración) | Equipo Boosty | ✅ |
| **Transcripción de respaldo si Azure no avanza**: Deepgram Nova-3 (US$ 0,0043/min, separa hablantes sin costo extra) o AssemblyAI (US$ 0,21/h + 0,02/h por hablantes), precios de sus páginas al 4-dic-2026. Pide cuenta a nombre de Iberia y que acepten que el audio salga a otro proveedor; probar antes que tomen el webm por URL firmada. **OpenAI** (Gabriel lo preguntó el 4-dic): el único modelo que separa hablantes, `gpt-4o-transcribe-diarize`, se apaga el 26-feb-2027; `gpt-transcribe` no dice separarlos ni da tiempos por segmento, y cada archivo va hasta 25 MB | Gabriel decide | Pendiente |
| Un tramo continuo de más de ~3 h (más de 90 MB) se corta en el borde de un Cluster; el ajuste de tiempos de ese pedazo no se ha probado con audio real | Equipo Boosty | Pendiente |
| El costo de Azure por lotes (por hora de audio, en el recurso de Iberia; la tarifa está por verificar en el portal de Azure) no se registra en ninguna parte; el de la IA sí (`ia.actividad`) | Equipo Boosty | Pendiente |
| Probar en un iPad o iPhone (Safari graba en mp4; la prueba de 3 h fue en Chrome) | Equipo Boosty | Pendiente |

---

## 🟠 Organización y personas · Fase 0 (desde el 29 de noviembre de 2026)

✅ **En PRUEBAS, rama `organizacion-personas/fase-0` (sin push)**: `org.cargo_proceso` con RLS y escritura solo por propuesta, el dueño
único que cuadra con `dueno_plaza_ref`, el catálogo con nivel, nombres anteriores y cargos históricos, y la descripción de cada cargo
como documento vivo. Cargado en pruebas: catálogo aprobado (110 ajustes, 1 cargo nuevo, 30 históricos), 2.709 vínculos sugeridos +
72 dueños confirmados, 227 versiones de descripciones en 96 documentos. `probar-cargo-proceso.mjs` 32/32. Cómo funciona, en
`AGENTS.md`; los informes de cada carga, en `plataforma/_trabajo/estructura/informes/`.

| Qué | De quién | Estado |
|---|---|---|
| **OK para producción** y pasarlo en orden: las 3 migraciones (`20261129110000`–`130000`) → `proponer-catalogo.mjs --destino produccion --confirmo --como <correo> --enviar` y que otra persona apruebe el lote → `cargar-cargo-proceso.mjs --destino produccion --confirmo` → `separar-descripciones.mjs --destino produccion --confirmo` → regenerar `lib/database.types.ts` | Gabriel; Equipo Boosty | Pendiente |
| Antes de aprobar el lote del catálogo en producción, revisar los sinónimos que trae (p. ej. «Gerente de Gestión de la Calidad» → Gerente de Calidad y Desarrollo) y los 11 nombres anteriores: al aprobarse, el cargador enlaza con ellos. Quedaron fuera 8 (de una palabra, o «Auxiliar de Oficina», que es de dos cargos) | Iberia (Capital Humano) vía Gabriel | Pendiente |
| Las 22 acciones del catálogo que no son de catálogo: fusiones (Comprador, Analista de Almacén de Repuestos, Coordinador de Servicios Generales), plazas por crear, dependencias y dotación por corregir, Director/Sub Director, plantilla propia o de terceros | Iberia (Capital Humano) vía Gabriel | Pendiente · lista en `informes/catalogo-*.md` |
| 127 nombres de cargo sin enlazar: ¿cargo nuevo, sinónimo o nombre viejo? Los que más pesan: Gerente de Aseguramiento de la Calidad (333 menciones), Director de Calidad y Logística (127), Representante de la Dirección, Mecánico. Aprobado el sinónimo, el cargador los enlaza al volver a correrlo | Iberia (Capital Humano) vía Gabriel | Pendiente · `informes/cargo-proceso-sin-resolver-*.csv` |
| Cargos históricos con menciones en procesos (Jefe de Distribución 128, Asistente de Comercialización 76, Vigilante, Analista de Tesorería…): no reciben vínculos; decidir qué cargo hace hoy ese trabajo (`reemplazado_por`) | Iberia (Capital Humano) vía Gabriel | Pendiente |
| Revisar los dueños: 151 sugeridos (132 propuestas, 78 de confianza baja, una por una), 15 procesos con más de un candidato (Tesorería, Reclutamiento, Recepción de insumos, SGC…) y 19 dueños actuales que las firmas contradicen (2.4.2 Laboratorio) | Iberia vía Gabriel | Pendiente · en el informe |
| 561 menciones de 82 documentos de perímetro o con datos sensibles no entraron (su cita no se expone): ¿se cargan sin cita? | Gabriel | Pendiente |
| **La pantalla**: en las fichas de cargo, plaza y proceso, «Qué hace en los procesos» con las funciones de lectura, confirmar en lote / descartar / crear (proponen), la descripción del cargo (`org.descripcion_de_cargo`) y su tutorial. Una cifra en pantalla es una `ui.m_*` | Equipo Boosty | Pendiente |
| Los vínculos en un escenario de diseño: la columna `escenario_id` existe, pero comparar y publicar escenario no los mueven todavía | Equipo Boosty | Pendiente |
| Un proceso que se retira deja sus vínculos abiertos: cerrarlos al retirar | Equipo Boosty | Pendiente |
| Descripciones: 66 transcripciones por validar (se envían por «Documento del SGC»: dueño de 3.6.11 y Calidad; ¿debería firmar también el jefe del cargo?) y 36 cargos con plaza sin ninguna descripción (Director de Operaciones, Gerente de Distribución, casi todos los de 2024-2026) | Iberia (Capital Humano) vía Gabriel | Pendiente |
| La familia funcional del catálogo propuesto (hoy `familia` repite el nivel) no se cargó: decidir si es columna nueva | Gabriel | Pendiente |

### Organización autogestionable (29-nov-2026, misma rama, solo PRUEBAS)

✅ Migración `20261129140000_organizacion_autogestionable.sql` en pruebas: cambiar el cargo de una plaza, cargos con versiones
(baja a histórico y fusión), alta/edición/egreso de personas con `empleado_version`, referencia provisional en el lote y
«Comparar fechas» + dotación por mes en Organización › Historial. `probar-autogestion.mjs` 42/42; `probar-cambios` 14/14,
`probar-escenarios` y `probar-cargo-proceso` sin fallos. Cómo funciona, en `AGENTS.md` («Organización autogestionable»).

| Qué | De quién | Estado |
|---|---|---|
| **OK para producción**: la migración `20261129140000` (después de las tres de la Fase 0) y regenerar `lib/database.types.ts`. Siembra la versión 1 de cada cargo y de cada persona «desde la carga inicial» | Gabriel; Equipo Boosty | Pendiente |
| `importar-padron.mjs` ya no escribe: se probó solo la sintaxis y el «Di qué hacer»; en pruebas no está el `.xlsx` del listado (`referencia/listado-de-personal-activo-julio-2026.xlsx` en el bucket `archivos`). Correr `--revisar` contra pruebas cuando se suba allá, y en producción `--revisar` primero (solo lee) | Equipo Boosty | Pendiente |
| El egreso apaga la ficha (sin enlace ni directorio) pero no la **cuenta** (`profiles.activo`) ni la sesión abierta en su teléfono: decidir si el egreso también desactiva la cuenta | Gabriel | Pendiente |
| Egresos con fecha futura: `org.aplicar_egresos()` los apaga el día que toca, programado con pg_cron **solo si la extensión existe** (en pruebas no está). En producción, revisar que quedó el trabajo `aplicar-egresos` o montarlo | Equipo Boosty | Pendiente |
| Reingreso: una persona con egreso no se reactiva desde la plataforma (el alta de alguien que ya estuvo choca con su ficha o cédula). Falta `reingreso_persona` | Equipo Boosty | Pendiente |
| Un lote con fecha futura: plazas, unidades y ocupaciones rigen desde esa fecha, pero el catálogo de cargos y la ficha de la persona muestran el cambio desde que se aprueba (la fecha vive en `cargo_version` / `empleado_version`). Si molesta, aplicar lo programado con un reloj | Gabriel | Para decidir |
| La pantalla del lote (`/sistema/nucleo/escenarios/cambios/[id]`, antes `/sistema/cambios/[id]`) no muestra los datos sensibles de un alta o edición de persona a quien aprueba con la casilla del padrón: `org.sensibles_del_lote` ya existe | Equipo Boosty | Pendiente |
| Fusionar desde la ficha no pide motivo (el campo de opciones no lo trae) y la baja no ofrece «reemplazado por»; las dos funciones lo aceptan | Equipo Boosty | Pendiente |
| ~~Regrabar los tutoriales de Organización que cambian~~ | Equipo Boosty | ✅ 30-nov: los 12 capítulos de Organización y personas regrabados con voz y subidos a producción (incluye Personas, Cargos y su ficha, Plazas y dotación, Escenarios y cambios y Plan por cargo) |
| **Videos que faltan** (método: `scripts/plataforma/tutoriales/`, guion por módulo, build del 3007 contra pruebas, voz de Sebastián, mirar la hoja de contacto antes de subir; ver AGENTS.md › «Los tutoriales»). ⚠️ «Ver tutorial» solo busca videos por las rutas de las **pestañas** del módulo (`tutorialesDe` en `cabecera-modulo.tsx`). **Procesos** (NUC-PRO) tiene hoy una sola pestaña, «Mapa»: (1) el video del mapa (`/sistema/nucleo/procesos`, 24-nov) muestra el lienzo viejo; regrabarlo con las tarjetas por grupo, la búsqueda, la página del macroproceso (`/m/<código>`) y la del proceso (Caracterización · **Flujo** · Documentos · Indicadores · Versiones · Aprobaciones, y «Quién interviene»); (2) los otros 6 (resumen, catálogo, cruce, escenarios, validación, historial) siguen en `ui.tutorial` pero ya no salen en ningún botón: o se cuelgan de «Herramientas del SGC» o se retiran. **Formación**: Curso de Ajito, Avance por área, Certificados y Recordatorios no tienen video. **Sin video también**: Cargos › Por confirmar, Plazas › Árbol de dependencias, Escenarios › Mis cambios, Documentos (NUC-DOC), Portal planta (NUC-CAN) y la ficha de la persona por pestaña | Equipo Boosty | Pendiente |
| Regrabar el tutorial de **Usuarios** (NUC-IDN): la pantalla pasó a una tabla con pestañas y el alta a un popup (30-nov); el guion `usuarios-roles.mjs` resalta el formulario «Provisionar acceso» en la página y hay que abrirlo con «Crear usuario» | Equipo Boosty | Pendiente |
| El módulo unificado de Organización y personas | Equipo Boosty | ✅ Fases 1 a 5 en pruebas (ver abajo); falta la 6 (producción) |

### El módulo único · fases 1 y 2 (30-nov-2026, rama `organizacion-personas/modulo`, solo PRUEBAS, sin push)

✅ Menú: dominio «Organización y personas» (NUC-ORG + NUC-FOR, con Talento y Administración de personal como pestañas
«Planificado»), «Procesos» solo, Portal planta en Administración y «Seguridad y salud» planificado (migración
`20261130100000_organizacion_y_personas_menu.sql`). Personas es la lista única y la ficha de la persona tiene sus pestañas;
Padrón y accesos, Organización › Personas vieja y Avance por persona desaparecen (redirigen). `probar-modulos-permisos` sin
fallos con los 5 roles, `probar-privacidad` 93/93, `probar:padron` 25/25 (contra pruebas), `probar-cambios` y
`probar-autogestion` sin fallos, `mirar-personas.mjs` sin fallos. Cómo quedó, en `AGENTS.md` («Organización y personas · el
módulo único»).

| Qué | De quién | Estado |
|---|---|---|
| **OK para producción**: la migración `20261130100000` (solo cambia `control.modulo`: dominio, nombre y orden) y el despliegue. Avisar a quien entraba por «Personas» que ahora es «Organización y personas › Personas», y a Capital Humano que el padrón es esa lista | Gabriel; Equipo Boosty | Pendiente |
| Regrabar los tutoriales que cambian: Personas (otra pantalla), «Plazas» → «Plazas y dotación» (Dotación es su vista), «Escenarios» → «Escenarios y cambios», y grabar los de Formación (ahora pestaña del módulo) | Equipo Boosty | Pendiente |
| ~~**Fase 3** · Cargos y descripciones~~ | Equipo Boosty | ✅ 30-nov en pruebas: ficha de cargo con Descripción (documento vivo, «Crear descripción»), Plazas y ocupantes, Procesos por rol con su evidencia, Formación, Versiones e Historial; Cargos › Por confirmar (vínculos y carriles, en lote, por propuesta) |
| ~~**Fase 4** · Organigrama, dotación y procesos por caja~~ | Equipo Boosty | ✅ 30-nov en pruebas: la caja muestra quién la ocupa y sus procesos (`?caja=` la enfoca), «Quién interviene» en el proceso, Plazas y dotación = Tabla · Árbol de dependencias · Plan, Resumen con 8 cifras del registro |
| ~~**Fase 5** · Escenarios y cambios~~ | Equipo Boosty | ✅ 30-nov en pruebas: una pestaña con escenarios (lista, cambios, choques) y «Mis cambios» (las rutas viejas redirigen); quien edita la estructura diseña escenarios (`org.puede_disenar`) |
| **Fase 6 · Producción**: respaldo, migración `20261130110000_organizacion_y_personas_fases_3_a_5.sql` (y la `20261130100000`), despliegue, tutoriales regrabados (Cargos y su ficha, Plazas y dotación, Resumen, Escenarios y cambios) y recorrido con las cuentas reales | Gabriel (OK); Equipo Boosty | Pendiente |
| Escenarios que incluyan descripciones de cargo y enlaces cargo ↔ proceso (hoy el escenario de diseño cubre unidades y plazas; los vínculos y las descripciones van por «Mis cambios» y por la ruta de documentos) | Equipo Boosty | Pendiente |
| Quien diseña escenarios con «Estructura · editar» y sin «Escenarios» no puede descartar su borrador (descartar sigue pidiendo «Escenarios · eliminar»): ¿lo descarta su autor? | Gabriel | Para decidir |
| La descripción de cargo se aprueba por la ruta «Documento del SGC» (dueño del 3.6.11 y Gestión de la Calidad); el plan decía «dueño de la unidad y Capital Humano». Si se quiere esa ruta, es otra ruta de flujo por tipología | Gabriel | Para decidir |
| Dueños sugeridos de un cargo con varias plazas: la bandeja los propone y la simulación falla («di cuál es la dueña»); falta elegir la plaza desde la bandeja o la ficha del cargo | Equipo Boosty | Pendiente |
| Carriles «sin cargo» (223 en pruebas): se les elige el cargo en el flujo del proceso; la bandeja solo confirma o descarta los que traen un cargo sugerido. Las propuestas de flujo que no pasan la validación estricta quedan en el borrador de quien confirma | Equipo Boosty | Pendiente |
| El organigrama no tiene la capa «Color: procesos de los que es dueña» de la maqueta (necesita la cuenta por caja en `org.lienzo`) ni la columna «Descripción · Procesos» en la tabla de Cargos (`ui.cargos`) | Equipo Boosty | Pendiente |
| ~~Formación › «Plan por cargo»~~ | Equipo Boosty | ✅ 30-nov: matriz por cargo con historia, por propuesta; SSL e inducción del cargo vigentes para todos (primera carga) y 21 sugerencias de BPF/SGC por decidir (ver AGENTS.md) |
| Plan por cargo: fusionar o dar de baja un cargo no pasa su plan al que queda; `ajustar_formacion` (renombrar, desactivar, cambiar el documento) no tiene pantalla; una formación nueva no se usa en el mismo lote en que se crea | Equipo Boosty | Pendiente |
| Plan por cargo: ¿el curso de Ajito es obligatorio para algún cargo? Hoy no está en el plan de ninguno; decidirlo Capital Humano. Y el cumplimiento de las inducciones (constancias) no se registra en la plataforma | Gabriel; Capital Humano | Para decidir |
| «Datos de Capital Humano 🔒»: la maqueta pide «Ver (queda registrado)» —lectura registrada— y una casilla propia; hoy es la misma puerta de siempre (`modulo:empleados` · editar) sin registro de la lectura | Gabriel | Para decidir |
| La lista y los cruces no cuadran con la cola de Conciliación (cargo distinto, sin plaza, cargadas a mano): decidir si la conciliación se alimenta de esta lista | Gabriel | Para decidir |
| Las 54 personas del Programa siguen en su tabla: casarlas con su ficha del padrón (decisión pendiente de la maqueta) | Gabriel | Para decidir |
| La cuenta en la ficha (rol, desactivar, quitar el enlace) solo la ve el nivel administrador: la RLS de `profiles` no deja leer perfiles ajenos a otro rol con `modulo:usuarios` | Equipo Boosty | Para revisar si hace falta |

### El flujo del proceso (29-nov-2026, rama `procesos/flujos` sobre la Fase 0, solo PRUEBAS)

✅ Migración `20261129150000_flujo_proceso.sql` en pruebas: `sgc.flujo` / `flujo_version` (propuesta → borrador → en revisión →
vigente → reemplazada) con la misma ruta de «Aprobar cambios», pestaña **Flujo** en la página del proceso (diagrama de carriles,
lista en el teléfono, detalle, «Ver el original» y edición) y `cargar-flujos.mjs`. Cargados en pruebas, como **propuesta**: 55
procesos, 304 recorridos, 5.295 nodos; 1.170 carriles → 609 del catálogo, 204 por confirmar (38 sugeridos, 166 sin cargo), 171
genéricos, 32 externos, 154 equipos. `probar-flujos.mjs` 25/25; `mirar-flujos.mjs` sin fallos. Cómo funciona, en `AGENTS.md`.

✅ **29-nov (2.ª vuelta)**: regla de empate del ejecutor corregida (sinónimo débil, rol genérico, otra dirección + sin
evidencia): **54 de los 614 enlaces por empate** pasaron a «por confirmar» con su texto original y la razón (3.4.1:
«Representantes de Ventas» ya no cae en Asesor Comercial Multicanal); recargados como versión nueva, nada pisado. Y de los
**67 procesos con flujo parcial**, la IA armó **45 propuestas** combinando fuentes (`armar_parciales.py`, «Armado por IA a
partir de …» en la pestaña): 44 cargadas en pruebas (2.2.3 está retirado en pruebas; en producción sí existe), 75 recorridos,
672 actividades, **125 sin ejecutor en ninguna fuente** (otras 190 con el cargo escrito fuera del catálogo o dudoso). **22 van a
entrevista** con el dueño (abajo).

| Qué | De quién | Estado |
|---|---|---|
| **OK para producción**, después de la Fase 0 (el cargador resuelve contra el catálogo aprobado): la migración `20261129150000` → `cargar-flujos.mjs --destino produccion --confirmo` → regenerar `lib/database.types.ts` | Gabriel; Equipo Boosty | Pendiente |
| Validar las propuestas con cada dueño: hoy ninguna es vigente. 160 nodos traen «por confirmar» (ramas de decisiones leídas del texto, observaciones con «?» del original) | Dueños de proceso vía Gabriel | Pendiente |
| Los carriles por confirmar (204 de la primera carga; 351 con los 54 dudosos y los parciales; **305** tras la decisión del 30-nov): máquinas y cargos que no están en el catálogo (Pre-almacenista, Inspector de Protección de Planta, Analista de Tesorería, Cajera, Vigilante, Jefe de Distribución…). Lo que Capital Humano apruebe como sinónimo o nombre anterior entra al volver a correr el cargador (solo toca flujos sin trabajo de una persona) | Iberia (Capital Humano) vía Gabriel | Pendiente · `plataforma/_trabajo/flujos/informe-carga-pruebas.json` |
| Fuentes raras que conviene revisar antes de validar: 3.7.1 sale de II-24-22-001-R (etapas de producción, 69 carriles: no parece Seguridad Industrial); 1.1.3 no se cargó (su tabla es una plantilla vacía); 1.3.3 sale de pasos (su único Visio es del ISODocument de 2012) | Equipo Boosty; Gabriel | Pendiente |
| Conciliar las fuentes dobles: 2.9.12 quedó con el Visio de apertura y tiene además 16 pasos en II-42-20-001; 3.1.4 tiene sus 34 pasos y su Visio pasó a 3.1.2.1 (la nota de cada propuesta lo dice) | Dueños vía Gabriel | Pendiente |
| «Ver el original»: 8 de los 20 Visio empatan por huella con su archivo; los demás abren la página del documento (pestaña de origen). 945 documentos citados sin código o fuera del SGC y 50 saltos a otro proceso sin enlazar | Equipo Boosty | Pendiente |
| Lo que el modelo propone y falta: `org.cargo_proceso` «ejecuta» sugerido desde las actividades vigentes; «qué actividades ejecuta» en la ficha del cargo y «dónde se usa» en la del documento (las proyecciones `sgc.flujo_actividad` / `flujo_documento` ya existen); el resumen en «Actividades (secuencia)» de la caracterización; comparar versiones del flujo (diff) para quien aprueba; insertar una decisión y arrastrar en el diagrama | Equipo Boosty | Siguiente fase |
| Los 62 procesos sin fuente: entrevista con el dueño o dibujarlos en la plataforma («Dibujar el flujo») | Equipo Boosty; dueños | Siguiente fase |
| **Entrevista con el dueño (22 de los 67 parciales, sin material para un flujo creíble)**: 1.1.1, 1.1.2, 1.2.1, 1.3.6, 2.1.1, 2.1.3, 2.1.4, 2.1.7, 2.2.5, 2.2.6, 2.6.5, 2.9.15, 3.1.7, 3.1.10, 3.2.2, 3.6.3, 3.6.4, 3.6.7, 3.6.11, 3.7.1.10, 3.7.12, 3.8.4. Qué se encontró y qué falta, por proceso: `plataforma/_trabajo/flujos/parciales/entrevistas.json` | Dueños vía Gabriel | Pendiente |
| Validar las 45 propuestas armadas por IA: cada una trae en su nota lo que hay que conciliar. Lo más grueso: recorridos repetidos con el proceso dueño del documento (1.3.4 ↔ 1.3.1, 2.1.2 ↔ 2.9.3, 2.2.3 ↔ 2.2.4, 2.2.8 ↔ 2.2.1, II-66 ↔ 1.3.3, 2.1.5 ↔ 2.6.2/3.7.1; II-44-20-005, II-53-20-001, II-42-20-002 e II-61-20-001 repartidos por tramos); fuentes viejas u obsoletas (3.7.1.9 sale del flujograma de un borrador de 2011, transcrito de la imagen; 3.7.1.3 de II-41-20-005 obsoleto; 2.3.4 describe el SITME de 2011; 2.4.x de II-32-20-002 de 2003; 3.4.3 de un borrador sin aprobar); ejecutores que son unidades o comités, no cargos | Dueños vía Gabriel | Pendiente |
| Datos del SGC que salieron armando los parciales: II-22-20-001 tiene título de nómina y el texto de entrega de producción diaria; II-53-31-002 «instrucción eliminada» con texto de borrador; II-62-20-001 clasificado como formato y es el procedimiento del área; II-64-40-006 con dos títulos; sin texto transcrito II-93-20-001, II-93-22-001, II-66-22-001, II-32-31-001, II-32-20-006, S/C-3.2-G08; II-24-40-032 vs II-24-40-029 (cronograma de inspecciones) | Equipo Boosty | Pendiente |
| ~~Los enlaces dudosos por sinónimo~~ ✅ **30-nov (decisión de Gabriel)**: los 24 sinónimos dudosos confirmados como el mismo puesto salvo «Auxiliar de Oficina» (por área). En pruebas: lote de 26 `ajustar_cargo` aprobado por otra cuenta (nota con la decisión y la fecha; Analista de Comunicaciones queda reemplazado por Coordinador de Comunicaciones); **46 carriles** pasan de «por confirmar» a «del catálogo» (26 «Analista de Recursos Humanos», 17 «Representante(s) de Ventas», 3 «Auxiliar de Oficina» en 3.1.4 y II-66) en 50 versiones propuestas nuevas, y **6 vínculos** cargo ↔ proceso nuevos (Auxiliar de Contabilidad en 2.2.5, 3.1.4, 3.1.5 e II-66; Jefe de Desarrollo Organizacional por «Coord. de Capt. y Desarrollo» en 2.8.2 y 3.8.2) más 2 con evidencia nueva. Las descripciones «Auxiliar de oficina» ya estaban en su cargo (Contabilidad → Auxiliar de Contabilidad; las dos de SSL → Auxiliar SST): la regla lo confirma | — | Hecho en pruebas |
| Siguen por confirmar después de la decisión: **13 carriles «Gerente de Distrito»** → Gerente de Territorio Comercial (no estaba en la lista de los 24: sinónimo débil); **6 carriles** de sinónimos ya confirmados que caen en un proceso de otra dirección sin documento que nombre el cargo (Gerente de Gestión de la Calidad ×2, Gerente de Operaciones ×2, Jefe de Servicios al Personal, Analista de Sistema) + COORD. DE DISTRIBUCIÓN; y «Auxiliar de Oficina» fuera de Finanzas/SST: 1.3.3 y 3.2.6 (Coordinación del SGC), 3.8.4 (Servicios Generales) en los vínculos (7 menciones) y 1.3.3 en los flujos, más «Auxiliar de Oficina o Custodio del Registro» en II-66 (sugerido Auxiliar de Contabilidad: nombra a dos). En 3.7.1 el vínculo SST no entró porque II-24-22-001-R no está en pruebas (en producción sí debería) | Iberia (Capital Humano) vía Gabriel | Pendiente · `informe-carga-pruebas.json` (`dudosos`, `textos`) |
| Llevar la decisión a producción, en orden: `proponer-catalogo.mjs --destino produccion --confirmo --como <correo> --enviar` (y que otra persona apruebe) → `cargar-cargo-proceso.mjs --destino produccion --confirmo` → `cargar-flujos.mjs --destino produccion --confirmo` (sin migración; `sinonimos-dudosos.csv` y `catalogo-propuesto.csv` corregidos viven fuera de git, en `plataforma/_trabajo/estructura/`) | Gabriel; Equipo Boosty | Pendiente |
| «Auxiliar» a secas quedó como Auxiliar de Recursos Humanos **solo en Capital Humano** (regla por área), no como sinónimo global: hoy no hay carriles ni vínculos con ese texto, pero en cualquier otra área quedaría por confirmar. Confirmar que así está bien | Gabriel | Para decidir |
| Llevar a producción la regla nueva y los parciales: en el mismo paso de la carga de producción (`cargar-flujos.mjs --destino produccion --confirmo` lee `flujos-armados.json` y `flujos-parciales.json`); sin migración nueva | Gabriel; Equipo Boosty | Pendiente |
| Tutorial de la pestaña Flujo (se graba cuando se apruebe el diseño en producción) | Equipo Boosty | Pendiente |

---

## 🔴 Lo que bloquea desde el 23 de octubre

| Qué | De quién | Por qué bloquea |
|---|---|---|
| 🔴 **Subir `next` de 16.3.0 a 16.4.3.** `npm audit` marca avisos críticos en la versión que está en producción: ejecución remota de código sin sesión en la optimización de imágenes, en `ImageResponse` de `next/og` —el que dibuja el certificado—, en `use cache` y en servidores sobre Windows, más SSRF y envenenamiento de caché. Es una versión menor, no un salto de mayor. **Va en su propio cambio**, no mezclado con la app, y con la verificación visual completa | Equipo Boosty · Santiago | Es producción, y lo peor no pide sesión |
| ~~**`gh auth login` en la máquina de Santiago**~~ ✅ **Hecho el 23 de octubre**: Santiago inició sesión, y con eso salieron el push de `e9090f7` y los seis secretos (filas 1 a 3 de «La app en las tiendas», hechas) | — | |
| ~~**Netlify no publicó `e9090f7`**~~ ✅ `/privacidad` está en línea (200, comprobado el 6 de noviembre) | — | |
| 🔴 **Invitar a `Smarin19` al equipo de Netlify o activar las aprobaciones automáticas.** Sus push quedan «pending review» porque ese usuario de GitHub no es miembro del equipo. Mientras tanto, los builds se lanzan por la API (`POST /sites/{id}/builds`, rama `main`) | Un dueño del equipo de Netlify · lo gestiona Santiago | Un push de ese usuario no llega solo a producción |

---

## 🔴 El camino al 21 de octubre

- 🔴 **El proyecto de Supabase se pausó** (19 de octubre; Gabriel lo reactivó ese mismo día):
  la organización «Iberia Org» está en plan **gratuito**, que pausa tras días sin actividad, y
  pausado nadie entra. **Gabriel**: decidir si pasa a Pro para que no se vuelva a pausar antes
  del 21.
- ~~**Recuperar la contraseña**: plantilla en español y SMTP propio~~ ✅ 27/11: SMTP de Resend,
  60 por hora, y las plantillas de Auth en español con enlace por `token_hash` a `/auth/continuar`
  (`AGENTS.md`, «Los correos»). Probado con un correo real a Gabriel.

*Armado el 9 de octubre revisando la base, y trabajado ese mismo día: **el informe quedó
terminado y publicado**. Lo de abajo junta lo que está repartido en el resto del archivo; el
detalle de cada cosa sigue en su sección.*

**El informe** · ✅ hecho el 9 de octubre, con Gabriel punto por punto

| Qué | Cómo quedó |
|---|---|
| ~~Corregir las fechas~~ | ✅ Inicio y la Ruta dicen 21 de octubre; «Lo que se aprueba en diciembre» pasó a «Lo que se aprueba con este documento» |
| ~~Inicio, mapa y fichas sin taller~~ | ✅ **Ya no se genera ninguna sección**: las once se corrigen en la base con `npm run secciones` (bajar, editar, subir). El taller de Jesús ya no hace falta |
| ~~La cifra de entrevistas~~ | ✅ Cuentan sin documentarse: 45 sesiones, 37 entrevistas de proceso, 28 en Cagua y 16 en Caracas. «Personas escuchadas» quedó en «más de 50», y «Áreas con sesión propia» sigue en 28 sin recontar |
| ~~Lo que salió el 29~~ | ✅ En las fichas: el peso de cada canal en la venta, la política de crédito que no está escrita, Tesote y la facturación digital. Y en la arquitectura, la multimoneda |
| ~~El 15% de merma y la regla de rotar proveedores~~ | ✅ **Ninguna de las dos sale de las entrevistas** —se buscó en las 42 sesiones— y ninguna estaba en el informe. Lo que hay: un 1% de merma de etiquetas en producción y un 10% de seguridad que Planificación suma a los productos de mucha merma. Contabilidad llegó a dispensar las tres cotizaciones con proveedores conocidos, que es lo contrario de rotar |
| ~~Profundidad a la Fase 2~~ | ✅ «La Fase 2, por dentro», en la arquitectura: para cada módulo, qué lee de JD, qué postea por el Orchestrator, la cola de posteo, el cuadre, la IA y los cinco documentos que deja |
| ~~Rotular las fases~~ | ✅ Fases, no olas: Compras, Comercial y Finanzas son la Fase 2; Distribución y Personas, la 3; Calidad, Planta y Mantenimiento, la 4. También en los dibujos |
| ~~El filtro de Alberto~~ | ✅ H-32, la ficha de producción, la de Calidad y el punto 4 del circuito cuentan el problema de sistema y de tiempos, sin insinuar nada de las personas |
| ~~La prosa, formal y sin «quién lo dijo»~~ | ✅ Las once secciones, sin atribuciones. El título de H-23 dejó de decir la edad de una persona |
| ~~Publicar~~ | ✅ Publicadas las once. Las ven el nivel administrador (Alberto) y el equipo de Boosty; Lector Iberia y Marketing no tienen secciones marcadas |

**El documento técnico y la política** · ✅ escritos y publicados el 9 de octubre: cinco secciones nuevas en «Qué proponemos» —la plataforma con su triángulo, seguridad y operación, la IA dentro del sistema, las fichas técnicas de los nueve módulos y la política de adopción de IA en borrador—. El espejo vive en la nube. Lo que dejaron abierto:

| Qué | De quién |
|---|---|
| **Leer las cinco secciones nuevas**: las redactaron cuatro agentes con un brief común y se revisaron por muestreo, no línea por línea | Gabriel |
| **Las cifras de diseño son propuestas nuestras**, no datos de Iberia: rotación de claves a 90 y 180 días, volver en 4 horas, 14 días de recuperación, alertas a 5 y 15 minutos, el centenar de casos para medir cada capacidad de IA, y la convención `IB_<módulo>_<operación>` para las orquestaciones | Gabriel con Tecnología |
| **Lo que Tecnología tiene que confirmar**: si el doble factor ya está activo en Microsoft 365, si la planta tiene un segundo enlace a internet, que exista el ambiente de pruebas de JD, los objetos de JD que se nombran, y dónde va la copia externa de los respaldos | Gerencia de TI |
| **Lo que decide Finanzas y Comercial**: de qué fuente sale la tasa paralela, y qué se queda en EXA y qué pasa al módulo Comercial | Dirección de Finanzas · Dirección de Comercialización |
| **La política tiene nueve puntos marcados *por decidir*** para la Gerencia, Capital Humano y la asesoría legal: cómo entra a los contratos con terceros, los plazos de respuesta, quién integra el comité, la retención del registro, el teléfono propio, entre otros | Gerencia General · Capital Humano · asesoría legal |
| **Cuentas para los directores** con el rol «Dirección Iberia», que ya lee las dieciséis secciones y nada más del panel | Gabriel con Alberto |

Lo que queda del informe, para leerlo antes del 21:

| Qué | De quién |
|---|---|
| **Leer el informe entero una vez**, sobre todo «La Fase 2, por dentro», que es nueva, y los cambios de los revisores | Gabriel |
| **Los objetos de JD** que nombra la Fase 2 (F3002, F4311, P4310, P03B102, P43070…) son la referencia estándar de JD Edwards: Tecnología confirma cuáles usa Iberia | Gabriel con la Gerencia de TI |
| ~~Tres cosas delicadas que los revisores dejaron~~ ✅ **Resueltas en el repaso de tono del 11 de octubre**: H-30 ya no dice que la certificación ISO se haya comunicado como existente, y H-07 dice que el módulo se aprende en el puesto, sin inducción. La ficha 1.1 sigue diciendo «contabilidad paralela», por decisión de Gabriel | ✅ |
| ~~Los niveles~~ ✅ **Revisados el 11 de octubre** con la regla escrita: H-01, H-21, H-24, H-25 y H-30 pasaron a atención. Quedan 9 críticos de 42 | Gabriel |
| ~~Los perímetros sensibles y el inventario tecnológico~~ ✅ **Conciliados el 11 de octubre** (Gabriel): el inventario tecnológico deja de ser reservado y se nombra todo, y los perímetros son **cuatro** en todo el informe —investigaciones de Prevención y Control de Pérdidas, servicio médico, nómina y fórmulas—, con un solo camino para abrirlos: lo pide el dueño, lo evalúa Tecnología y lo aprueba el comité. Los datos personales y las credenciales siguen restringidos en la política, sin ser perímetros | ✅ |
| **La ficha 1.2 dice que el presupuesto de venta se carga al ERP, y la 2.1 y H-03 dicen que no.** Encontrado en el repaso de tono; es un dato, hay que confirmarlo | Gabriel |
| ~~«Nuestra gente» en la política~~ ✅ **Cambiado el 11 de octubre** (Gabriel), con el criterio de Carlos Quintana (`CONTEXTO_IBERIA.md`, 13.3): «todos los que trabajamos en Iberia», «nuestra privacidad», «todos nosotros». La sección 10 se llama ahora «Registro de uso y nuestra privacidad» | ✅ |
| **Si los directores van a leer el informe**, darles cuenta con un rol que tenga las secciones marcadas | Gabriel con Alberto |

**La sesión del 21**

| Qué | De quién |
|---|---|
| **La presentación**: circuito, trombos, alivios y plan de trabajo de la Fase 2. La abre Alberto; el señor Carlos introduce la confianza; quedan claros los papeles de Martha Fuentes y de Milagro | Gabriel con el señor Carlos |
| **Las dos vías del Proyecto New**, con alcance, tiempo y costo, a Alberto un par de días antes. Antes, el Gantt de Milagro | Gabriel · Milagro manda el Gantt |
| **El componente económico de la Fase 2.** Y cómo empalma con lo que queda del contrato: la Fase 1 cierra el 21, pero el plazo mínimo y el fee corren hasta el 6 de enero, y la Fase 2 arrancaría a fines de octubre. **Hay que dejarlo por escrito**, junto con qué es «el período en curso» para el aviso de renovación | Gabriel con Alberto |
| **La aprobación del documento** (cláusula 7): que la sesión termine con una aprobación que conste, no solo con el visto bueno de la sala | Gabriel |
| ~~Dónde vive el espejo~~ ✅ **En la nube** (Gabriel, 9 de octubre): dentro de la planta solo va el conector, que solo abre conexiones hacia afuera. Queda **la conversación con TI**: la máquina del conector, la cuenta de solo lectura, el AIS y las reglas de salida (en «La plataforma») | Gabriel prepara a TI |

**El cierre de los otros entregables**

| # | Qué falta | De quién |
|---|---|---|
| 1 | **Plan de comunicación**: el plan con fecha y el vocero (vencido el 6 de septiembre), la nota del boletín y el dato duro del comunicado | Fuguet · Alberto |
| 2 | **App**: la revisión con Mercadeo (vencida el 30 de septiembre), depurar las 17 fichas de muestra, el dominio definitivo y dejar por escrito lo de las encuestas de pulso | Gabriel · Martha Álvarez |
| 3 | **Formación de líderes**, reprogramada antes del 31 de octubre y con la conexión de Cagua probada antes | Gabriel · Martha Fuentes |
| 4 | **Levantamiento**: decir por escrito que el informe por área va en las fichas de proceso, y decidir qué pasa con ENT-029 (programada desde septiembre) | Gabriel |
| 6 | **Formación de planta**: entregarla como diseño. Vence el 30 de noviembre, pero se puede mostrar el 21 | Gabriel |

**Lo administrativo**

| Qué | De quién |
|---|---|
| 🔴 **El reporte mensual de consumo** (cláusula 8): no se ha entregado ninguno. Faltan agosto y septiembre, y octubre al cerrar | Gabriel |
| **Revisar las horas de septiembre** (125 h estimadas) y **cargar las de octubre** que faltan: el informe y la preparación de la entrega | Gabriel dice · Boosty carga |
| **ENT-005**: sigue sin resolver y sus 38 hallazgos, fuera. Milagro ya trabaja con el proyecto | Gabriel |

---

## ⚠️ Por qué el calendario se adelantó un mes

**El aviso de no renovación vence antes que el entregable que sirve para decidir.**

El plazo mínimo son 5 meses desde la firma: se cumple alrededor del **6 de enero de
2027**. El aviso de no renovación es de **30 días** (cláusula 8), así que Iberia tiene
que decidir si sigue **alrededor del 6 de diciembre**. Y la propuesta calendariza el
Documento de Arquitectura para el **Mes 5**, es decir, un mes *después*.

Tal como estaba, le pedíamos a Iberia que decidiera a ciegas o que se saltara su propio
plazo.

**Decidido: nada se entrega después del 6 de diciembre.** Todas las fechas de arriba se
corrieron para que el comité apruebe con el documento en la mano. Eso adelanta un mes
todo lo que lo alimenta —las 16 entrevistas que faltan, sus informes y el inventario— y
no deja holgura que gastar. El calendario vive en `lib/programa.ts` y se ve en
`/dashboard/programa`.

*Detalle fino: la cláusula 8 no define qué es «el período en curso» para el aviso de
renovación. Conviene fijarlo por escrito antes de diciembre, no durante.*

---

## 1 · Plan de comunicación y comunicado oficial · **vence 6 de septiembre**

Lo de Boosty **está entregado**: el 31 de julio salieron a la Gerencia General los
`Insumos para el comunicado` y el `Mapa narrativo por fases`, y Alberto acusó recibo
—«ya lo comparto con la gente de comunicaciones»—. El correo está en archivos.
**El plan lo redacta Fuguet Comunicación y Cambio**, no nosotros.

✅ **El comunicado salió.** Consta en `SES-006`, la reunión de comunicaciones del 27 de
agosto: «tomando en cuenta que ya salió el comunicado (…) queremos ahora que salga algo
dentro del boletín». Ese era el 🔴 más viejo de esta lista y ya no lo es.

🆕 **Y salió una propuesta de gobierno de esa reunión**: un **comité de comunicaciones a
tres patas** —Iberia, Fuguet y Boosty— para acompasar lo que se cuenta con lo que va
saliendo. Carlos Quintana lo planteó, Amado Fuguet lo respaldó y quedó como acuerdo de la
reunión. **Alberto y Martha Fuentes no estaban en la llamada**, así que falta que lo
aprueben. De paso resuelve la cadencia de gobierno que pide la cláusula 10 y que sigue sin
estar acordada.

| Qué falta | De quién |
|---|---|
| **Confirmar el comunicado: qué día salió, por qué vía y a quién llegó.** Lo sabemos por una frase de tercero en una llamada; no hay copia en el expediente ni acuse. Sin eso no se puede dar por entregado en el reporte | Gabriel con Martha E. Álvarez |
| **La nota del boletín.** Marcela Ojeda la estaba redactando el 27 y quería sacarla «mañana… el lunes». Fuguet la escribe, pero **Alberto y Martha Fuentes la aprueban** y ese día no estaban | Fuguet · aprueban Alberto y Martha Fuentes |
| **Aprobar el comité de comunicaciones** y fijarle cadencia. Es la vía más corta para cerrar también lo de la cláusula 10 | Alberto García-Ramos |
| **Fecha de publicación del plan de comunicación**, aunque sea tentativa. Sin fecha no es un plan | Fuguet |
| **Quién es el vocero del proyecto.** La propuesta lo pide dentro de este entregable y no consta que se haya designado | Alberto García-Ramos |
| **Corregir «Bootsy» → «Boosty Digital»** en el comunicado y en lo que salga de la convocatoria. Se pidió el 31 de julio y no hay acuse — y ahora el comunicado ya salió, así que hay que revisar cómo salió | Iberia |
| **Confirmar que Ajito es el personaje aprobado.** La propuesta describe «un frasco de salsa con paticas», nombre tentativo *Ibérico*, bautizado por la organización en un concurso. Lo que existe es Ajito, de la agencia. O el concurso se hace, o se retira de la narrativa | Alberto / Martha E. Álvarez |
| ⚠️ **Y hay que decidirlo pronto, porque Fuguet ya lo da por nombre.** En `SES-006` Carlos Quintana dice «entendemos que ese va a ser el nombre (…) cuando nos reunimos con ellos allá en Cagua, ese fue el nombre que utilizaron todo el tiempo». Y avisa de algo que conviene oír: «eso en la planta se va a transformar en *carajito* más rápido; todo va a ser pregúntale al carajito» | Alberto / Martha E. Álvarez |

---

## 2 · App de comunicación interna desplegada · **vence 30 de septiembre**

Construida y funcionando en local, con RLS verificada: feed, gente, mensajes, grupos,
avisos, perfil y consola de publicación con segmentación. Anunciada a la Gerencia General
el 12 de agosto —«el primer entregable que se puede tocar»—.

| Qué falta | De quién | Por qué bloquea |
|---|---|---|
| **Refijar la revisión con mercadeo y Fuguet.** Se acordó el jueves 20 a las 11 AM en remoto y se cayó porque ese día eran las entrevistas en Cagua. **El hilo cerró sin fecha nueva** | Gabriel lo pide, Alberto lo agenda | Es el paso que Gabriel puso por delante de conectar datos reales y salir al aire. Sin él, el entregable no avanza |
| ⚠️ **Dejar por escrito que las encuestas de pulso las hace Iberia.** Están nombradas como componente de la v1 en la página 8 de la propuesta, y el contrato la incorpora por referencia. Si no las construimos nosotros, hay que decirlo en el acta de la revisión con mercadeo | Gabriel, en la revisión | No bloquea nada hoy. Bloquea en diciembre, cuando alguien lea la propuesta al lado del entregable |
| **En qué cuenta y plataforma vive**, y **con qué dominio** | **Boosty** | El dominio va dentro de los enlaces personales: cambiarlo después obliga a volver a acuñarlos. Detalle completo en `DESPLIEGUE.md` |
| **Métricas de alcance** en el panel de administración. Es componente de la v1; hay marcas de lectura, falta el tablero | **Boosty** | |
| **Quién modera y quién responde los comentarios** | Iberia | Un comentario crítico sin respuesta hace más daño que el comentario |
| **Criterio de privacidad sobre los registros de uso** | Martha Fuentes / Milagro Salas | |
| **Integración con el directorio de personal existente** | Gustavo Carballo | |
| 🔴 **El padrón está cargado, pero sin teléfonos.** Las **276 personas** ya están en `/dashboard/empleados` con su ficha, cargo, departamento, nivel y familia de oficio. Pero el archivo **no trae cédula, ni celular, ni correo, ni sede**: sin celular no hay enlace personal y sin cédula no hay correo interno derivado. Hace falta un segundo archivo con **ficha + cédula + celular** | Gustavo Carballo | Bloquea el enlace personal y el empujón, que son de Fase 2 |
| **Depurar las 17 fichas de muestra.** Son las que se sembraron en agosto para poder ver el canal, y ahora **duplican a gente real** —«Alberto García-Ramos» aparece dos veces— y llevan cédulas inventadas tipo `PADRON-002`. No las borré: de ellas cuelgan las 5 publicaciones del feed y 6 matrículas de prueba, y el canal todavía no se ha revisado con mercadeo. **Hay que limpiarlas antes de dar la primera cuenta del canal.** *(El sitio se desplegó el 25 de septiembre. ⚠️ **Desde el 27 ya hay tres cuentas de Iberia** —Alberto, Martha Fuentes y Martha Álvarez—, así que ya las ven. Y confunden al enlazar: «Martha E. Álvarez» de muestra y «Martha Elena Alvarez Trejo», ficha 5034, son la misma persona. Desde el 27 el padrón las marca como repetidas y no deja matricularlas. ⚠️ Al depurarlas, **pasar antes lo que traen y la de Capital Humano no**: la cédula de Alberto, V-6912626, ya se pasó a la 4774 el 27 —la de muestra volvió a `PADRON-001`—, y las publicaciones del feed siguen a nombre de las de muestra)* | **Boosty** | |
| ~~**Decidir qué ve un rol de lectura en Adiestramiento.**~~ ✅ **Hecho el 27 de septiembre**: con la casilla de Adiestramiento se lee el tablero —cuentas por área y por oficio, sin nombres ni respuestas—, con la de Certificados, los certificados, y con las lecciones en el rol se recorre el curso | — | |
| **Lector Iberia no tiene ninguna sección del informe marcada**, y `probar:permisos` falla dos veces porque espera que lea el mapa y la portada. Si fue a propósito, se ajusta la prueba; si no, se vuelven a marcar en Roles y permisos. *(El 29 Gabriel le dijo a Alberto que Martha Fuentes «solo ve consumo», así que todo apunta a que fue a propósito: confirmarlo y ajustar la prueba)* | **Gabriel** | |
| ~~**Enlazar las cuentas de Alberto, Martha Fuentes y Martha Álvarez con su ficha**~~ ✅ **Hecho el 27 de septiembre**: Alberto con la 4774, Martha Fuentes con la 4837 y Martha Álvarez con la 5034 | — | |
| **Confirmar la sede de cada quien.** El archivo no la trae. Por centro de costo se intuye ~163 en planta y ~69 en administración, pero hay **35 en territorios de venta** repartidos por todo el país que no son ni Caracas ni Cagua | Gustavo Carballo | |
| **Avatares de planta** — operadora de envasado, montacarguista, técnico, despachador. Los 18 que mandaron son de oficina | Martha E. Álvarez y la agencia | |

### La app en las tiendas · PEN-14661 (Apple) y PEN-14662 (Google Play)

**Armada el 23 de octubre para iPhone**, en la cuenta de Apple de Boosty Desk: la cáscara de
Capacitor, el flujo «App de iOS» de GitHub Actions y `/privacidad`. **La compilación 3 se mandó a
revisión el 4 de noviembre, y el 5 Apple la devolvió pidiendo información (guía 2.1).** Cómo
funciona, en `AGENTS.md` («La app de Iberia»).

**Lo que sigue para publicarla, en orden:**

| | Qué falta | De quién | Por qué bloquea |
|---|---|---|---|
| A | 🔴 **Grabar el video en un iPhone físico**, desde TestFlight con la compilación 3, y subirlo: el login y cómo se reporta contenido y se bloquea a una persona. Con la respuesta van el propósito, cómo acceder, los servicios externos y las diferencias regionales. Ojo con la 2.3.3: las capturas del login no valen | Santiago | Es lo que Apple pidió |
| B | 🔴 **Un correo de contacto de soporte en la página pública.** Apple exige contacto publicado en apps con contenido de usuarios. Pendiente | Santiago | Sin él, el nuevo envío queda expuesto a otro rechazo |
| C | **Volver a enviar a revisión** | Santiago | Depende de A y B |
| D | **Pedir la distribución no listada** (<https://developer.apple.com/contact/request/unlisted-app/>), por la guía 3.2. Decidido: va después de C, porque Apple exige que la app ya esté enviada | Santiago | |
| E | **Publicar a mano** cuando Apple apruebe | Santiago | |
| F | **Borrar las dos cuentas de ejemplo** (fichas `REVISION-APPLE` y `REVISION-APPLE-2`) cuando Apple apruebe: salen en el directorio real. Las credenciales están en la carpeta de secretos, fuera del repositorio | Santiago | |
| G | **Probar un push real de punta a punta** (fila 4e) | Santiago | |
| H | **Los comentarios no tienen menú de reportar**, porque todavía no se muestran. Cuando se muestren, tienen que llevarlo | Santiago | |

**La historia de la segunda parte**, la que pasa la guía 4.2 de Apple (un sitio envuelto en una app
se rechaza), son las filas 4 a 6:

| | Qué falta | De quién | Por qué bloquea |
|---|---|---|---|
| 1 | ~~**Revisar el cambio y hacer el commit**~~ ✅ `e9090f7`, el 23 de octubre | — | |
| 2 | ~~**Cargar los seis secretos en `Boosty-Hub/iberia`**~~ ✅ La compilación 1 se firmó y se subió con ellos | — | |
| 3 | ~~**Correr «App de iOS»**~~ ✅ La compilación 1 está en App Store Connect | — | |
| — | ~~**El número de compilación automático**~~ ✅ **Hecho el 23 de octubre**: el flujo usa el número de la corrida (`github.run_number`), así que no hay que subirlo a mano. «Re-run» lo repite: para volver a subir, una corrida nueva | — | |
| 4 | ~~**Notificaciones nativas**~~ ✅ **En código el 23 de octubre**: el token de cada teléfono en `dispositivos`, el aviso de un mensaje nuevo y el de un recordatorio de Ajito por APNs, y el toque abre la conversación o la lección. La clave de APNs se probó contra Apple: 400 `BadDeviceToken`, que es el resultado bueno | — | |
| 4a | ~~**Aplicar la migración `20261103120000_dispositivos.sql`**~~ ✅ Aplicada | — | |
| 4b | ~~**Cargar en Netlify las variables `APNS_*`**~~ ✅ Cargadas | — | |
| 4c | ~~**Commit y push de los avisos y los enlaces**~~ ✅ `7a83549`, desplegado; el archivo de asociación de Apple responde en línea | — | |
| 4d | ~~**Compilar con Associated Domains**~~ ✅ Los entitlements llevan `applinks`, y la compilación 3 ya se mandó a revisión | — | |
| 4e | **Probarlo en un iPhone de verdad** (TestFlight): que pida el permiso al entrar al canal, que llegue el aviso de un mensaje y al tocarlo abra la conversación, que un recordatorio marcado a mano llegue y abra la lección, y que el enlace personal de WhatsApp abra la app con la sesión. Y cerrar sesión: el teléfono deja de recibir los avisos de esa cuenta | Santiago | Nada de esto se pudo probar sin teléfono ni base |
| 5 | ~~**Universal Links para `/entrar`**~~ ✅ **En código el 23 de octubre**: `/.well-known/apple-app-site-association` declara `/entrar/*` y `/canal/*`, y el enlace personal abre la app con la sesión adentro. En producción | — | |
| 6 | ~~**Una cuenta de demostración para la revisión de Apple**~~ ✅ Dos cuentas de ejemplo en producción; se borran al aprobar (fila F) | — | |
| 6a | ~~**Reportar contenido y bloquear personas**~~ ✅ `a273da4`, `f04f10c` y `17d75f3`, migración aplicada, `probar:bloqueos` con sus 68 comprobaciones y `/dashboard/reportes` | — | |
| 6b | **Diferido: los tokens que expone `dispositivos_de_conversacion`.** Leerlos solo del lado del servidor, con la clave de servicio | Santiago | |
| 6c | **Diferido: al cerrar sesión, la cookie se borra aunque falle el borrado de la fila**: la fila quedaría viva sin la cookie que permite borrarla | Santiago | |
| 7 | **Revisar `/privacidad`, que es un borrador.** Dice que las respuestas del curso las leen «el equipo de Boosty Digital y la persona que lo administra por Iberia», porque la cuenta de Alberto es de nivel Administrador y la base le deja leer todas las respuestas a ese nivel. `AGENTS.md` dice «solo su autor y los editores de Boosty», y hoy eso no es exacto: **decidir si se queda esa redacción o se le baja el nivel a la cuenta de Alberto**. Y la retención y el contacto —«pídeselo a Capital Humano», sin correo— no están verificados | Santiago y Gabriel | Apple revisa la política antes de aprobar la app |
| 8 | ~~**La ficha en App Store Connect**~~ ✅ Llenada por la API, con capturas nuevas y notas para la revisión | — | |
| 9 | ~~**Abierta o no listada**~~ ✅ **No listada**, pedida después de volver a enviar (fila D) | — | |
| 10 | **Google Play (PEN-14662)**: ~~la app de Android~~ ✅ **armada el 12 de noviembre** (`android/`, flujo «App de Android», `assetlinks.json`, clave de subida en la carpeta de secretos; ver «La app de Android» en `AGENTS.md`). Compila en local: `.aab` firmado y `.apk` de depuración. Falta lo de abajo, 10a a 10f | Santiago | |
| 10a | **Revisar el cambio y hacer el commit** | Santiago | Sin él no hay `assetlinks.json` en línea ni flujo |
| 10b | **Cargar los cuatro secretos `ANDROID_*` en `Boosty-Hub/iberia`** (el mapa está en el `README.txt` de la carpeta de secretos) y **correr «App de Android»** | Santiago | Sin ellos el flujo falla en la firma |
| 10c | **Crear la app en Play Console** («Industrias Iberia», paquete `com.industriasiberia.canal`), con Play App Signing, y subir el `.aab` a prueba interna. Ficha, política de privacidad (`/privacidad`), clasificación de contenido, seguridad de los datos y acceso para la revisión (las cuentas de ejemplo) | Santiago | Google no publica sin la ficha completa |
| 10d | **Agregar la huella SHA-256 de Play App Signing** a `HUELLAS` en `app/.well-known/assetlinks.json/route.ts` y desplegar. Sale de Play Console después de la primera subida | Santiago | Sin ella, los enlaces del sitio abren Chrome y no la app |
| 10e | **Probarla en un teléfono Android de verdad**: que las barras no tapen nada (con modo oscuro también), el botón de atrás, el arranque, el login sin salir a Chrome, y el enlace personal de WhatsApp abriendo la app con la sesión | Santiago | Nada de eso se pudo probar sin teléfono |
| 10f | **Avisos al teléfono en Android**: piden Firebase (FCM) y que `lib/notificaciones.ts` mande también a Android. Diferido | Santiago | |

---

## 3 · Las tres formaciones y el chat de Claude · **vence 31 de octubre**

**El «chat organizacional» de la propuesta no es software que haya que construir.** Son
las **licencias de Claude Team a nombre de Iberia** más las **tres formaciones
presenciales** para que la gente las use. Es un entregable de adopción, no de desarrollo.

Las tres, en orden:

| | Para quién | Cuándo |
|---|---|---|
| 1 | **La directiva** — Sesión IA Petit Comité, sala de reuniones en Caracas | ✅ **dictada el miércoles 26 de agosto** · `FOR-002` |
| 2 | **Los gerentes** — en Cagua, con Ruth y Humberto de apoyo | ✅ **dictada el miércoles 23 de septiembre**, de 7:00 a 16:00 con el traslado · `FOR-003`, sin grabación cargada |
| 3 | **Los líderes que decidan los gerentes** | **No se pudo dictar el miércoles 7 de octubre**: la VPN de Cagua no dejó entrar. Fueron Gabriel, Amanda, Melanieth y Carolina, de 7:00 a 14:00, y se cuenta. **Falta la fecha nueva**, y que la conexión esté resuelta antes (ver abajo) |

Aparte, y fuera de agenda: la **formación uno a uno con Alberto García-Ramos** del lunes
17 de agosto, en su oficina. Se pidió hora y media y quedaron grabadas **3 h 05 min**.
Va contra la bolsa de horas y ya está cargada en `/dashboard/programa`.

### La primera, dictada · qué salió de la sala

**Cuatro horas grabadas** —`FOR-002`, 2.723 turnos— y cada participante salió con su
cuenta y trabajando sobre un archivo suyo: listas de precio y venta, proyecciones y
analítica, márgenes por SKU, el esquema variable de comisiones, e ingresos en bolívares y
dólares contra nómina diaria. **Eso es el arranque de los «artefactos por área»** que
promete la propuesta y que no existían.

⚠️ **Pero 48 de los 240 minutos se fueron en que la gente lograra entrar.** La clase
empieza en el minuto 48; antes de eso son cuentas, contraseñas de administrador,
descargas y VPN. Con seis personas se absorbe; con la cohorte de gerentes, no.

| Qué falta | De quién |
|---|---|
| 🔴 **Cerrar el acceso antes de la segunda formación**, y no en la sala. En la primera: Alberto entró un día y al siguiente no; *«algunos sí pudieron entrar con la VPN de Iberia»* y a los demás hubo que **instalarles un Proton VPN en el momento**. Eso no escala a una cohorte de gerentes. Hace falta una vía probada, la misma para todos, ensayada en una máquina limpia el día antes | Martha Fuentes · lo empuja Gabriel |
| 🔴 **Aclarar el estado de las licencias de Claude Team.** Hay licencia corporativa andando —Gabriel lo dice en la sala: *«el pago de la cuenta y lo que tú manejas está a nombre de Iberia»*—, pero también consta que al arrancar faltaban asientos por pagar: *«me falta pagar las otras»*. Falta saber **quién las contrató, cuántos asientos son, si la tarjeta de Dora ya pasó** y cuántas hacen falta para las dos cohortes que vienen. La cláusula 8 es clara: las contrata y paga el cliente | **Boosty** aclara · **Iberia** contrata |
| **El padrón de las tres capas altas**: quién entra en cada una de las tres formaciones. La tercera ni siquiera tiene criterio todavía —«los que decidan los gerentes»— | Martha Fuentes con los gerentes |
| **Fecha de la segunda y la tercera.** Sin ellas, el entregable de octubre no cierra. Y ahora hay argumento para pedirla: la primera funcionó | Martha Fuentes · lo empuja Gabriel |
| **Empaquetar los artefactos por área** de lo que cada quien montó el 26. Salieron vivos en la sesión; hay que dejarlos como material reutilizable para las dos cohortes que faltan | **Boosty** |
| ⚠️ **Resolver el acceso desde la planta.** Salió en la entrevista al Gerente de Planta: hace falta VPN y ya pasó una vez que el tráfico saliera por Países Bajos y se quedaran sin comunicación. Distinto del punto de arriba: eso es Caracas y esto es el piso de Cagua | Martha Fuentes |
| ⚠️ **Qué se le dice a quien ya usa IA en cuentas personales.** Hay al menos tres casos identificados en las entrevistas —Gemini y NotebookLM, desde la casa— y ninguno malintencionado. Todo el material es de Iberia bajo NDA | Milagro Salas / Martha Fuentes |

> **Por qué esto es lo más urgente después del comunicado.** Es lo único de toda la Fase 1
> que pone IA funcionando en las manos de alguien. Es la respuesta directa a lo que Alberto
> mismo levantó: que pasen cinco o seis meses y la conclusión sea «yo no he visto nada».

---

## 4 · Entrevistas y levantamiento · **vence 7 de noviembre**

**19 de ~25 hechas.** Dos rodajes en Cagua, los dos en dos pistas:

- **Ronda 1 · 20 de agosto** — nueve: cinco Gabriel, cuatro Ruth Velázquez.
- **Ronda 2 · 27 de agosto** — diez: cuatro Jesús Planas (el dinero y la gente) y seis
  Ruth Velázquez (la planta por debajo). **11 h 22 min grabadas en una jornada.**

Con las sesiones previas, las dos formaciones y la reunión de comunicaciones, la base
tiene **27 sesiones y 20.011 turnos**. Los **236 hallazgos propuestos** siguen siendo solo
de la ronda 1: **los de la ronda 2 están sin cosechar**, y son 6.605 turnos de las áreas
que la ronda 1 no tocó.

### 🔴 Primero esto: la grabación de ENT-005

**Milagro Salas fue grabada sin avisarle y pidió expresamente que se borrara.** Al cerrar
la entrevista preguntó cómo se había documentado, se enteró de que estaba grabada y dijo
«bórrala, sí, por favor». La consultora reconoció en el momento que fue la única persona a
la que no se le informó.

Hoy esa grabación está transcrita en la base y sus **38 hallazgos están retenidos** en
`contenido/hallazgos/tanda-3-ent005-en-espera.json`, sin cargar. Nada de esa entrevista
puede citarse en ningún entregable hasta que se resuelva.

| Qué hay que hacer | De quién |
|---|---|
| **Hablar con Milagro Salas** y acordar qué se hace: borrar y volver a levantar con su consentimiento, o que autorice por escrito lo que ya está | Gabriel |
| **Decidir si se borra la transcripción de la base.** Es una decisión suya, no del repositorio | Gabriel |
| **Poner el aviso de grabación al inicio del guion** de las ~16 que faltan, y que quede dicho en el audio | Gabriel y Ruth |
| **Decidir si se quitan del mapa los dos procesos que solo ella sostiene.** Siguen como fila —nombre y área, sin observación— porque que un proceso exista es un hecho de la empresa, no algo que ella contara, y quitarlos falsearía el inventario de 142. Si el criterio debe ser más estricto, salen. Y la observación de «Gestión de Quejas y Reclamos» identifica a la Gerente de Calidad por su cargo | Gabriel |

### Qué falta, medido contra el mapa de macroprocesos

Jesús levantó el **mapa v7: 14 macroprocesos y 47 procesos N1**, en tres niveles. Medido
contra ese mapa, lo que queda se lee de un vistazo:

| | Macroproceso | N1 | Ronda 1 · 20 ago | Ronda 2 · 27 ago |
|---|---|---|---|---|
| **E1** | Dirección y Gobierno Corporativo | 3 | — | — 🔴 **falta** |
| **E2** | Planificación Comercial y Desarrollo de Negocio | 3 | — | — 🔴 **falta** |
| E3 | Gestión de Calidad y Desarrollo de Productos | 3 | 🟡 Maury Armas | ✅ **cerrado** · Paola Mansilla |
| O1 | Gestión de Compras y Abastecimiento | 2 | ✅ Katty Peña | ✅ Josgleisy Ascanio · José Acevedo |
| O2 | Aseguramiento de la Calidad | 3 | ✅ Andreína Castro | ✅ Merquidia Coss |
| O3 | Almacenamiento de Materia Prima | 2 | ✅ Rafael Acosta | |
| O4 | Producción / Manufactura | 4 | ✅ Manuel de Macedo · Carlos Martínez | ✅ Beatriz Vieira |
| O5 | Almacenamiento y Distribución de PT | 3 | ✅ Uslar Valor | |
| **O6** | Comercialización y Ventas | 4 | — | — 🔴 **falta** |
| S1 | **Gestión Financiera** | **7** | — | 🟡 Dora Luciche · Ana Karina Vargas · María Criselia Briceño · Edgardo Quevedo · Jorge Rodríguez · **falta Crédito y Cobranza** |
| **S2** | Gestión de Tecnología de la Información | 3 | — | — 🔴 **falta** |
| S3 | Gestión de Capital Humano | 4 | — | ✅ Luz Marina Sanz · Liseth Yánez |
| S4 | Seguridad, Salud y Prevención de Pérdidas | 3 | — | ✅ **cerrado** · Juan Pablo Yépez · Mary Carmen Torres |
| S5 | Mantenimiento e Ingeniería | 3 | 🟡 Luis Cáceres y Jesús Acosta | ✅ **cerrado** · Pedro Méndez |

**10 de 14 macroprocesos tocados; 33 de los 47 procesos N1.** Sin tocar quedan los 13 N1
de E1, E2, O6 y S2, más Crédito y Cobranza dentro de S1.

**Y las cuatro que faltan son exactamente Caracas.** La ronda 1 recorrió la cadena física
y remitía siempre a las mismas puertas —Crédito y Cobranza libera tarde, Contabilidad
tranca el cierre, Comercial no corrige el pronóstico, Sistemas sabe si el ERP reserva—. La
ronda 2 abrió tres de esas cuatro puertas. Lo que queda es **la cabeza y la venta**:
Dirección, Planificación Comercial, Comercialización y Ventas, y Tecnología de la
Información. Cabe en una jornada y media en Caracas.

*De paso, el mapa calza con el contrato: 14 macroprocesos a una o dos sesiones cada uno son
las ~25 entrevistas que compromete la cláusula 5. No es casualidad y conviene decirlo.*

### La ronda 2 · hecha el 27 de agosto

Diez sesiones en una jornada, dos pistas simultáneas. **Salió casi tal como se propuso a
Martha**, con dos cambios:

- **Yelitza Pérez, de Crédito y Cobranza, no vino.** Jesús lo deja dicho al cerrar
  Contabilidad: «como no está Yaylitza, no tengo la presión…». Era **la puerta que más veces
  nombra la ronda 1** —la liberación que comprime el despacho—. ✅ *Se entrevistó el 10 de
  septiembre (`ENT-023`).*
- La fila de **S4** se dio en dos sesiones en vez de una, así que la cuenta cerró en diez.

| Pista | Código | Quién | Duración |
|---|---|---|---|
| **A ·** Jesús Planas | `ENT-010` | **Dora Luciche** · Dirección de Finanzas | 86 min |
| | `ENT-011` | **Ana Karina Vargas** (Gerente de Contabilidad) + **María Criselia Briceño** (Jefa de Costos) | 85 min |
| | `ENT-012` | **Edgardo Quevedo** (Tesorería) + **Jorge Rodríguez** (Impuestos y CxP) | 77 min |
| | `ENT-013` | **Luz Marina Sanz** (RRHH) + **Liseth Yánez** (Administración de Personal) | 62 min |
| **B ·** Ruth Velázquez | `ENT-014` | **Beatriz Vieira** · Analista de Operaciones | 38 min |
| | `ENT-015` | **Josgleisy Ascanio** + **José Acevedo** · Compras | 83 min |
| | `ENT-016` | **Juan Pablo Yépez** · Prevención y Control de Pérdidas | 63 min |
| | `ENT-017` | **Mary Carmen Torres** · Seguridad y Salud en el Trabajo | 36 min |
| | `ENT-018` | **Paola Mansilla** (Sistema de Gestión) + **Merquidia Coss** (Laboratorio) | 83 min |
| | `ENT-019` | **Pedro Méndez** · Servicios Generales | 38 min |

**Las guías nuevas midieron bien**: seis de las diez cayeron entre 62 y 86 minutos contra
los 60 planificados, y ninguna se quedó a medias. Las cuatro cortas —38, 36, 38 y 63— son
áreas de proceso más chico, no sesiones truncas.

### Lo que queda del levantamiento · Caracas y Crédito y Cobranza

| | Quién | Qué cierra |
|---|---|---|
| 1 | 🔴 **Alberto García-Ramos** · Gerencia General | **E1 · Dirección y Gobierno**. Su sesión del 17 de agosto (`FOR-001`) fue formación, no entrevista |
| 2 | ✅ ~~Antonio Sorrentino~~ · Dirección de Comercialización | **E2** · `ENT-025`, 11 sep |
| 3 | ✅ ~~Arianna González y Martha E. Álvarez~~ | **O6** · `ENT-033` y `ENT-031`, 15 sep |
| 4 | ✅ ~~Martha Fuentes~~ · Tecnología de la Información | **S2** e inventario de sistemas · `ENT-020`, 10 sep, con `ENT-021` y `ENT-022` de su equipo |
| 5 | ✅ ~~Yelitza Pérez~~ · Crédito y Cobranza | Lo que faltaba de **S1** · `ENT-023`, 10 sep |

*(Actualizado el 24 de septiembre: la tabla seguía dando por pendientes cuatro sesiones
hechas entre el 10 y el 15.)* **La reunión del 29 de septiembre hizo de entrevista de Alberto**
—Gabriel se lo dijo así en la sala— y **se da por hecha con esa transcripción, que no se carga**
(decisión de Gabriel del 9 de octubre). **Flaviano Tucci y Gustavo Carballo** los entrevistó el
señor Carlos en Cagua el 7 de octubre, y **quedan privadas**. Queda `ENT-029` —el Coordinador de
Distribuidores—, programada y sin hacer. El levantamiento vence el 7 de noviembre y
alimenta el Documento de Arquitectura, que vence el 6 de diciembre.

⚠️ **Y hay dos personas de la lista original que conviene no perder de vista**: Vasco De
Freitas, que el padrón registra como **Director Gerente** (ficha 5001) y que en `ENT-013`
Jesús describe como «el director general, el accionista mayoritario», y **Flaviano Tucci**,
Director de Operaciones. Ninguno de los dos está en ninguna ronda todavía.

⚠️ **Nombrar siempre a quién se le pregunta** cuando la sesión junta a dos personas de
rangos distintos. En la ronda 2 pasó cuatro veces y funcionó —en `ENT-011` y `ENT-012` los
dos hablaron parejo—, pero en `ENT-013` la gerente aportó cuatro veces más palabras que la
jefa. Si el de más rango contesta por el otro, rescatar con «perfecto; y tú, que lo ves
desde adentro, ¿coincide?».

### Las guías · ✅ rehechas

Están en `documentos/guias/`, se generan con `npm run generar:guias`. Siete secciones con su
minuto asignado que suman 60, solo las preguntas —sin explicación al lado, que es guía de
entrevistador y no manual—, y cuatro secciones marcadas «No se salta» que son justo los
cuatro huecos de la ronda 1. Adaptadas: fuera lo multi-país, el e-commerce y la casa matriz
de marca representada; dentro las maquilas, el cumplimiento sanitario venezolano y el turno
único. El generador **avisa si alguna pregunta se puede contestar con sí o con no**.

Lo que se podó y por qué queda registrado abajo, por si alguien vuelve a las originales:

| Qué | Por qué |
|---|---|
| **Quitar todo lo multi-país** — distribución del equipo por país, coordinación entre países, business partners, la sonda del «cliente panameño», reportería regional consolidada | Iberia es una planta en Cagua |
| **Quitar los canales digitales** — e-commerce, marketplaces, POS de retail, sell-in/sell-out, Black Friday, clasificación de RMA, chatbot de atención | No existen |
| **Quitar «casa matriz de marca representada»** y la distinción entre marca representada y marca propia | Iberia es marca propia. Y la relación análoga va al revés: **Iberia es la casa matriz de sus maquiladores**, y eso la guía no lo contempla |
| **Corregir el voseo** — «¿en qué te apoyás?», «¿qué le decís de entrada?» | Es rioplatense y choca con el registro del proyecto |
| **Añadir cumplimiento sanitario y ambiental venezolano** — permiso sanitario anual, sustancias controladas con representante nominal y cuaderno físico, aguas residuales trimestrales, INSAI | Salió en dos entrevistas y la guía solo tiene una línea genérica |
| **Añadir la interfaz con maquiladores** como proceso con entidad propia | Iberia les surte materiales y les destaca una inspectora. Es una cadena completa fuera de planta sin casilla |
| **Añadir sobretiempo y doble turno** como variable transversal | Tiene circuito administrativo propio con RRHH y solo salió por accidente |
| **Recalibrar la duración** | La guía estima 90–150 min; la más larga de la ronda 1 fue de 61 y la entrevistada pidió cerrar dos veces. O se parte en dos sesiones por macroproceso, o se recorta a lo que cabe en 60 minutos con prioridades explícitas |
| 🔴 **Hacer obligatorio el consentimiento de grabación** del bloque A.1, con la frase de qué se hace con el audio y quién lo oye | Solo una de las cuatro de la ronda 1 lo pidió, y la que no lo pidió terminó con la entrevistada pidiendo que se borrara |

⚠️ **Y una pregunta de alcance que conviene cerrar con Jesús antes de agendar.** Las guías
dicen «Fase 2» y apuntan a construir **manuales de proceso** —alimentan secciones 4.x.1,
4.x.2, 5.1 y 5.2 de un manual—. Nuestro entregable contratado es el **Documento de
Arquitectura de IA** más los informes de levantamiento por área. Son dos productos
distintos del mismo insumo, y el manual de macroprocesos no está en la propuesta de Iberia.

### El resto

| Qué falta | De quién |
|---|---|
| 🔴 **Cosechar los hallazgos de la ronda 2.** Son 6.605 turnos de las áreas que la ronda 1 no tocó —el dinero, la gente, las compras por dentro, el laboratorio, la seguridad y los servicios generales— y **no hay ni un hallazgo cargado de ellas**. El informe está construido sobre 236 observaciones que son todas de la cadena física | **Boosty** |
| 🔴 **Agendar lo que falta**: la entrevista de Alberto (E1) y hacer `ENT-029`. *Las cuatro de Caracas y Crédito y Cobranza se hicieron entre el 10 y el 15 de septiembre* | Martha Fuentes agenda · Gabriel, Jesús y Ruth ejecutan |
| ✅ ~~Agendar la ronda 2~~ **Hecha el 27 de agosto**, diez sesiones en una jornada | |
| 🟡 **El consentimiento de grabación.** En la ronda 1 se pidió en 1 de 8. En la ronda 2 la pista B ya abre diciendo «el proceso es todo confidencial, esto es solamente para nosotros» —`ENT-018`— y en `ENT-017` la entrevistada misma lo confirma. **Falta que quede en las diez y con la frase completa**: qué se graba, para qué y quién lo oye | Gabriel, Jesús y Ruth |
| 🔴 **Cero documentos pedidos en 8 entrevistas.** Hay nueve artefactos nombrados y no recogidos —el Excel de explosión de Rafael, el maestro de fórmulas de Maury, el listado de 430 equipos, el tabulador de fletes, el plano del almacén—. Se pueden recuperar con un correo esta semana | Gabriel y Ruth |
| **La pregunta de continuidad no se hizo ni una vez**: «¿qué haces si JD se cae 24 horas?». Y el incidente de febrero lo trajeron tres personas solas y nadie lo abrió | Gabriel y Ruth |
| **La bola de nieve tampoco**: «¿con quién más hablamos?» — distinta de «¿a quién entrenamos?», que sí se preguntó | Gabriel y Ruth |
| **Imprimir la lista de procesos N1 antes de cada sesión.** Es lo que la guía pedía en su primera línea y no se hizo ninguna vez; va en el anexo de las guías nuevas | Quien prepare la sesión |
| La evaluación completa de la ronda 1 está en `documentos/2026-08-evaluacion-entrevistas-ronda-1.md` | |
| 🔴 **El informe de levantamiento por área.** El contrato lo pide por partida doble —cláusula 5 y tabla de la propuesta—. El formato ya está propuesto y sale de los hallazgos validados; falta acordarlo y sacar los primeros | **Boosty** |
| **Leer los 42 hallazgos redactados** en el informe y validar los crudos que los sostienen. *(Desde el 25 de septiembre el panel ya no tiene pantalla de hallazgos: se valida en sesión, sobre el expediente, y se carga con script)* | Gabriel y Ruth |
| ~~¿Las citas van con nombre o con cargo?~~ **Con nombre**, decidido | ✅ |
| **Identificar 9 hablantes.** De la ronda 1: `ENT-001·speaker 3`, `ENT-002·speaker 2`, `ENT-008·speaker 1`, `ENT-009·speaker 3`, y los de SES-002 y SES-005. De la ronda 2: `ENT-010·speaker 3` y `ENT-016·speaker 3` —la misma persona en las dos, quien llevaba la agenda del día; dice «mi jefa Dora»—. Y **`FOR-002·speakers 5, 6 y 7`, que son de la directiva**: entre ellos están Antonio Sorrentino y Gustavo Carballo, pero la diarización de cuatro horas con siete voces no permite cerrarlo desde el texto | Gabriel reconoce las voces |
| **El apellido de Jesús**, Gerente de Mantenimiento. En `ENT-004` solo se le nombra por el nombre de pila; en `ENT-015`, Compras lo llama «el gerente de mantenimiento, Jesús» y dice que **entró hace dos meses y bajó las hojas de emergencia un 40%** | Ruth |
| ⚠️ **Revisar los minutos 5–6 de ENT-004 antes de citarlos.** Rafael Acosta se coló por un cambio de agenda y la diarización lo metió dentro de la etiqueta de Jesús | Ruth |
| ⚠️ **Y el primer turno de `ENT-017`** es de la conductora aunque la diarización lo cuelgue de la entrevistada. Cuidado si se cita el arranque | Ruth |
| **Confirmar las dos fechas de rodaje**, que las dos se dedujeron y no vienen en el archivo de Fireflies: el **20 de agosto** por el correo del 17, y el **27 de agosto** por tres cosas que coinciden —el documento a Martha proponía ese jueves, Fireflies dejó una copia rotulada `Aug-27-11-48-AM` idéntica a `ENT-016`, y en `SES-006` de ese mismo día se dice «hoy fue la tercera ronda de entrevistas»— | Gabriel |
| **Familiarización operativa**: cómo entra un pedido, cómo se planifica, se produce, se despacha y se cobra. Con la ronda 2 la cadena ya llega hasta el cobro, salvo la liberación de crédito | **Boosty** |
| ⚠️ **Limpiar el campo «entrevistador» de `SES-001` a `SES-005`.** Quedó con la etiqueta cruda de Fireflies —«speaker 1», «speaker 4»— del importador de la interfaz, y eso se pinta en el panel. Tampoco tienen duración | **Boosty** |

---

## 5 · Inventario de sistemas, datos, equipos y conectividad · **vence 14 de noviembre**

**No se sale a buscarlo: sale de las entrevistas, y ya está saliendo.** Cada sistema que
alguien nombra se guarda como un hallazgo de tipo `sistema`, con la cita de quien lo usa
al lado. El inventario es la cosecha de esos hallazgos, no un levantamiento aparte.

De las nueve primeras entrevistas ya salieron, entre otros: **JD Edwards** sobre IBM
Power, **XL** (la toma de pedidos de la fuerza de venta, el único enlace automático que
apareció), **StarQuality** —las especificaciones de producto terminado, hoy
deshabilitado y sin enlace con el ERP—, **Power BI**, **SharePoint**, y una veintena de
Excel con nombre propio que en esta empresa funcionan como sistemas: la Biblia, la
explosión de materiales, la sábana de compras, el maestro de fórmulas.

**La ronda 2 trajo el lado administrativo, y está sin cosechar**: el sistema documental de
todas las áreas sobre SharePoint, el control de acceso y las casetas de vigilancia, los
portales fiscales, la reportería de flujo de caja que se arma fuera del ERP, y la
reportería de producción que se lleva a mano porque JD no tiene dónde cargar la línea.
Cada uno de esos es un hallazgo de tipo `sistema` que todavía no existe en la base.

| Qué falta | De quién |
|---|---|
| **La entrevista con Tecnología de la Información.** Es la que cierra el inventario: hasta que Martha Fuentes no cuente qué hay debajo, lo que tenemos es el sistema visto por quien lo usa, no por quien lo mantiene | Martha Fuentes · lo agenda Gabriel |
| **Armar el inventario con los hallazgos `sistema`** y darle una vista. Alimenta las secciones «Sistemas, datos y conectividad» y el anexo del informe | **Boosty** |
| **Equipos y conectividad por área.** Ya se sabe que no hay señal en el piso, que el salón Toronjil tiene wifi con 8 computadoras, que los supervisores de Distribución no tienen computadora y que el almacén no tiene escáner. Falta el resto | **Boosty** con Martha Fuentes |
| **La decisión de stack**, que depende de este inventario y hoy está en el aire | **Boosty** |

---

## 6 · Programa de formación de planta diseñado · **vence 30 de noviembre** · ✅

**Hecho, y muy por encima de lo que pide el contrato.** La cláusula 5 solo pide que quede
*diseñado*; el despliegue y su facturación de **USD 60 por persona** son de la **Fase 2**.

Lo que existe: el guion de las nueve lecciones, 70 audios grabados, 10 fichas de bolsillo,
el certificado, el padrón con enlace personal por WhatsApp, los recordatorios y Ajito
contestando los ejercicios.

**Es un avance para mostrar, no para abrir.** Lo que sigue faltando para desplegarlo es
todo de Fase 2 y no bloquea nada de la Fase 1:

- ~~Saldo en la cuenta de Anthropic para que Ajito conteste~~ ✅ **Resuelto el 31 de agosto.**
  La clave con saldo entró como `ANTHROPIC_API_KEY_SALDO` y `probar:ajito` devolvió las ocho
  devoluciones dentro de las reglas. Es la primera vez que se lee una.
- Cuenta de WhatsApp Business y plantilla aprobada — Martha Fuentes
- Lista completa de nombres y cargos, que cierra las familias de oficio
- Aprobación de la lista de confidencialidad de la lección 7 — Milagro Salas
- Decidir la retención de las fotos, antes de regrabar la lección 0 — Milagro Salas
- Las 11 fotos autorizadas del audio 5 de la lección 3, tomadas en Cagua con permiso de Calidad
- Probar la transcripción con audio real de planta, con ruido y acento de verdad
- Que los recordatorios lleven el enlace personal y no el general
- ~~«Guardarlo» y «mandárselo a alguien» bajo el certificado~~ ✅ **Hecho el 27 de
  septiembre**: el certificado sale en la lección 8 con sus datos, se guarda, se manda por
  el compartir del teléfono y se publica en el canal, sin la cédula
- **Decidir si se prende el asistente libre** (`asistente_libre_activo`, en el panel de
  Adiestramiento). La conversación con Ajito está hecha y probada; apagado, solo la ve el
  equipo. Prenderlo cambia cómo se despide la lección 8 y lo que cuesta el curso: hasta 40
  mensajes al día por persona con el modelo grande — Gabriel
- ~~«No soy yo» en la lección 0~~ ✅ **Hecho el 26 de septiembre**: recoge nombre y área, deja el
  aviso en el padrón del panel y la lección sigue
- ~~Ajito dibuja de verdad (lección 4)~~ ✅ **Hecho el 27 de septiembre**, con
  `gpt-image-2.5-flare` y los dos textos de «no va» aprobados por Gabriel
- ~~«Publicarlo en el canal» no publicaba nada~~ ✅ **Hecho el 27 de septiembre**: lo publica en
  «Nuestra gente» como «Este es el escudo que construí con Ajito»
- ~~El apodo de la lección 0 no se guarda~~ ✅ **Hecho el 27 de septiembre**: se saca de lo que
  la persona contestó y las consignas lo dicen desde la siguiente

---

## 7 · Documento de Arquitectura de IA · **vence 6 de diciembre**

**12 secciones escritas y ninguna publicada.** *(Corregido el 24 de septiembre: aquí decía
«13 secciones, todas en blanco», que era el estado del 16.)* La parte de arquitectura se
rehízo el 24 con Gabriel: **los circuitos del negocio, la arquitectura del sistema Iberia —JD
como registro y un espejo delante— y la ruta de construcción por olas.** Esas tres se
escriben en Supabase; el resto lo genera `informe:estructura` desde los talleres de Jesús.

🔴 **Y lo que hoy le falta al documento no es estructura: es la mitad administrativa de la
empresa.** Los 28 hallazgos redactados salen todos de la cadena física, porque son los
únicos que había cuando se redactaron. La ronda 2 levantó el dinero, la gente, las compras
por dentro, el laboratorio, la seguridad y los servicios generales —6.605 turnos— y **eso
no está cosechado**. Un Documento de Arquitectura que hable de producción y despacho y
calle sobre finanzas y capital humano no se sostiene delante del comité.

Es el único entregable en firme de la Fase 1, y la **cláusula 7** lo convierte en
condición para pasar a la siguiente: *«aprobación del Documento de Arquitectura de IA por
el comité antes de continuar con las fases siguientes»*.

| Qué falta | De quién |
|---|---|
| ~~Cerrar la estructura~~ **Rehecha el 16 de septiembre: 13 secciones en blanco.** Sin anexos; lo que era anexo se volvió sección, pegado al argumento que sostiene. El informe por área lo absorbe «Las fichas de proceso» | ✅ |
| ~~Escribir las trece~~ **Escritas: son 12** desde que el armazón se comprimió el 18 de septiembre | ✅ |
| ~~Decidir dónde vive «qué aprueba el comité»~~ **En «La ruta de construcción»**, bajo «Lo que se aprueba en diciembre»: cinco cosas y no más | ✅ |
| 🔴 **Jesús: hacer `git pull` antes de volver a correr `informe:estructura`.** El generador cambió dos veces. El 24 salió «Dónde no va la IA». **El 25 el informe se reordenó** —hallazgos primero, después cómo funciona hoy y al final la propuesta— y **cinco secciones dejaron de generarse**: hallazgos, sistemas y estado del dato, inventario, riesgo y trabas, que se reescribieron en tarjetas con nivel de criticidad y se escriben en Supabase. Sus talleres ya no las alimentan. **No renumerar los hallazgos de su taller**: las fichas los enlazan como H-01 a H-42 y así quedaron en la sección. En sus talleres quedan por corregir los `{cap:donde-no-va-la-ia}` de riesgo y trabas —ahora inofensivos, porque esas dos ya no se generan— y el cierre de oportunidades, que dice que la sábana de compras «es parametrizar el ERP». **Ese mismo día salió también «Las oportunidades»**, reordenada por ola y por módulo del sistema Iberia: su taller tampoco la alimenta ya. **Y el panel perdió el editor del informe y el módulo de hallazgos**: el informe se escribe en las sesiones. **Y de la reunión del equipo, en su taller** —que no está en esta máquina—: el título de H-18 pasó a «La explosión de materiales depende de una sola persona, aun de vacaciones» (en `hallazgos-destacados.json`, o el enlace de la ficha se rompe); en `fichas-prosa.json`, «la procesa desde su casa» pasa a «la corre aun estando de vacaciones»; y en el inventario, la gestión de la transformación y adopción tecnológica pasa a `PROPUESTO`. El generador ya escribe «no documentado» y abre las fichas diciendo de dónde salen | **Jesús** · Gabriel le avisa |
| **Leer y ajustar la prosa de las secciones reescritas** antes de publicar: 02 hallazgos, 05 a 08 (sistemas, inventario, riesgo y trabas), 09 oportunidades, 10 arquitectura y 11 ruta. En las oportunidades, mirar sobre todo **dónde cayó cada una**: 25 en un módulo, 4 fuera del sistema Iberia —ninguna de IA— con el módulo más cercano nombrado, y la etiqueta de dato de cada tarjeta. Las correcciones se hacen en sesión, no en el panel. Las seis del 25 las reescribieron agentes sobre el texto que había, sin inventar datos; los respaldos están en `contenido/informe-v2/` y en `Insumos/Respaldo_Informe_2026-09-25` | Gabriel y Jesús |
| **Revisar los niveles de criticidad.** Hay 14 hallazgos en crítico, 24 en atención y 4 en funciona, y en las otras secciones cada tarjeta lleva el suyo. Decisiones de criterio para mirar: JD Edwards va en verde aunque su configuración a medias sea el problema central; los cinco sistemas perdidos, en rojo; H-08 —los 16 días— en ámbar y H-09 —la firma que falta— en rojo. Un nivel se cambia editando la etiqueta de la tarjeta; el del anillo, en el taller de circuitos | Gabriel y Jesús |
| **Contrastar la arquitectura con la Gerencia de Tecnología antes del comité**: el usuario de solo lectura en DB2, qué operaciones expone el Orchestrator y con qué usuario de servicio, qué tablas necesitan tiempo real. Si Tecnología no la hace suya, el paso 0 no arranca | Gabriel con la Gerencia de TI |
| ~~Decidir dónde vive el espejo~~ ✅ **En la nube, decidido el 9 de octubre** por Gabriel. Lo que Tecnología prepara para el paso 0 está al final de «La plataforma» | ✅ |
| ~~Cosechar la ronda 2~~ **Hecho el 16 de septiembre: 394 hallazgos, 37 de 42 sesiones.** Quedan fuera ENT-005 (sin consentimiento), ENT-029 (sin hacer) y las dos formaciones más la reunión con la agencia, que no contienen hallazgos de proceso | ✅ |
| 🔴 **Validar los hallazgos con Iberia.** De los 394, **solo 2 están validados**, y validar lo hace quien estuvo en la entrevista, no nosotros. *(Hasta el 9 de octubre esto bloqueaba publicar; ese día Gabriel decidió publicar el informe igual, para la entrega del 21. La validación sigue siendo lo primero de «Lo que queda por cerrar» en la Ruta.)* ⚠️ **Desde el 25 de septiembre no hay pantalla para marcarlo**: se lleva el expediente a la mesa y el resultado se carga en sesión | **Iberia**, con Gabriel |
| ⚠️ **Identificar a los hablantes de `SES-002`** (siete sin nombre) y parte de `SES-005`. De ahí salen hallazgos de gobierno cuya cita es literal pero que no se pueden atribuir por nombre. Quien estuvo en la sala los reconoce de una | Gabriel o Martha |
| ~~Nada publicado~~ ✅ **Publicadas las once el 9 de octubre**, por decisión de Gabriel. Se publica y se corrige en sesión, con `npm run secciones` | ✅ |
| **Fijar la fecha del comité de aprobación** — primera semana de diciembre, por lo del aviso de renovación | Gabriel con Alberto |
| ⚠️ **Decidir si el entregable lleva partida de horas propia.** Hoy marca **cero** en `/dashboard/programa` con 28 secciones escritas: al revisar el registro con Gabriel, esas horas no fueron a `arquitectura`. Es honesto —no hay ninguna cargada ahí— pero el entregable principal aparece en blanco para el cliente, y en diciembre alguien va a preguntar cuántas horas costó el documento que sostiene la Fase 2 | Gabriel decide · **Boosty** carga |

### De la reunión del equipo del 25 de septiembre

La reunión con Alberto es el **martes 29, de 11:00 a 13:00**, en la oficina de Gabriel y no en la
de Alberto; antes, café con el señor Carlos a las 10:30. Muestra tres dibujos —el circuito, el
mismo circuito visto desde los sistemas, y los alivios de la Fase 2—, y hace de entrevista de
Alberto. *(Lo que la reunión habló de personas del cliente no va aquí: este archivo vive en git,
y el repositorio fue público hasta el 9 de octubre.)*

| Qué falta | De quién | Cuándo |
|---|---|---|
| ~~Numeración 9 y 10 del circuito, «se factura», el área de cada estación, «No documentado» y «Propuesto», de dónde salen las fichas, H-18, el trombo 4, el hallazgo de la operación no escrita~~ ✅ Hecho el 25, en la base y en el generador | ✅ | |
| **Decidir cómo se rotulan las fases**: la ola 1 es la Fase 2; ¿la ola 2 es la Fase 3 y la ola 3 la Fase 4? Hoy el informe dice «Ola 3 · Fase 3» y deja la ola 2 sin fase | Gabriel | Antes del martes |
| ~~Preparar la respuesta a la objeción de seguridad~~ ✅ **Salió el 29 y se respondió**: Alberto preguntó si entrar a JD tumba el espejo; la respuesta fue la nube, los respaldos diarios y que el espejo permite, más adelante, salir de JD. Lo que queda es la misma conversación con Tecnología (ver abajo) | ✅ | |
| **El estimado de la Fase 2**, con la documentación y la capacitación de quien use los módulos adentro. **No salió el 29**: Alberto preguntó «¿qué viene?» y la respuesta fue terminar el informe y después TI y el espejo, sin cifra | Gabriel | Antes de la entrega |
| **Detallar la arquitectura de la ola 1**: sistema, conexión, API y documentación de cada módulo | Gabriel | Antes de la entrega |
| ~~El peso de cuentas clave frente a bodegas en la facturación~~ ✅ **Lo dijo Alberto el 29**: cuentas clave, 25–30% de la venta; independientes y cadenas regionales, ~30%; distribuidores, ~30%. Falta pasarlo al informe | Boosty pasa el dato | |
| ~~La política de cobranza por la fuerza de venta~~ **Se preguntó el 29: no hay política escrita** entre Finanzas y Comercial. La única regla dicha es que **a las cuentas clave Crédito no les para el pedido**; lo demás lo arbitra Alberto caso por caso, y él mismo dijo que esa política debería existir. Va al informe como hallazgo, no como dato que falta | Boosty | |
| **Pedir el Excel de la explosión** (Almacén de Materia Prima) **y la sábana de compras** (Compras) | Boosty | Pronto |
| ~~Acordar con Alberto el formato de la entrega a la directiva~~ ✅ **Acordado el 29**: ver «De la reunión con Alberto», abajo | ✅ | |
| ~~Pasar el calendario del programa a la entrega del 21 de octubre~~ ✅ **Hecho el 9 de octubre**: levantamiento, inventario y arquitectura vencen el 21 (`VENCE` y los hitos de la base); la formación sigue al 31 y la planta al 30 de noviembre. Lo de `VENCE` y el texto de la página se ven en producción cuando se despliegue | ✅ | |
| ~~Las entrevistas de Flaviano y de Gustavo Carballo~~ ✅ **Hechas el 7 de octubre en Cagua** por el señor Carlos. Quedan privadas | ✅ | |
| **La tercera formación**, la de los líderes: los gerentes mandan la lista | Gabriel | En ~semana y media |
| **El reporte de consumo de horas**, que ya pidieron desde Iberia y es de la cláusula 8 (ver «Lo transversal») | Gabriel | Ya |
| **Quién administra la organización de Claude Team** y cómo se piden los accesos | Gabriel | Pronto |
| ~~El proveedor de integración bancaria~~ ✅ **Alberto confirmó el 29 que ya firmó con Tesote.** Gabriel le había recomendado a Dora usar solo su tablero por ahora y no conectarlo a JD: la conciliación va en el espejo. Falta el nombre exacto del proveedor y si tiene API | Boosty | Antes de detallar Finanzas |
| **El portal de sell-out con incentivo** para los distribuidores, que salió como alivio de Comercial: validarlo con el área | Gabriel | Para la propuesta de Fase 2 |

### De la reunión con Alberto del 29 de septiembre

Fueron casi tres horas en la oficina de Gabriel, con el señor Carlos. Se recorrieron el panel, el
circuito con sus trombos, la vista de sistemas y el espejo con sus olas. **Alberto dio por bueno
el circuito y el orden de la ola 1** —Compras, Comercial y Finanzas: «está bien pensado esas tres
áreas»—, con Distribución pegada detrás, y cerró con «me tranquiliza». *(Lo que se habló de
personas del cliente no va aquí: este archivo vive en git.)*

**Lo que quedó acordado para la entrega:**

- **Una jornada con los directores** —y Martha Fuentes—, encerrados en Caracas, como la del
  Petit Comité. Alberto convoca cuando Gabriel le diga que el informe está listo.
- **La abre Alberto**, asumiendo la responsabilidad: «se trata de arreglar, no de reclamar».
  Después, el señor Carlos introduce el tema de la confianza y del control que no controla.
- **Se presenta el circuito y sus trombos y se va directo a los alivios.** Cada trombo se cuenta
  como ayuda a la gente que lo sufre —las facturas que se despegan a mano, conciliar banco por
  banco—, sin señalar a nadie.
- **Lo que deja a un área mal parada se queda fuera de esa sala**: Alberto nombró dos casos, y
  están en la transcripción. Revisar las tarjetas del informe con ese criterio antes de la
  jornada.

| Qué falta | De quién | Cuándo |
|---|---|---|
| **Terminar el informe**: dar profundidad a la arquitectura de la ola 1 y terminar los macroprocesos | Gabriel y Jesús | **Antes del 21 de octubre** |
| **Armar la presentación para los directores** con el criterio de arriba: circuito, trombos, alivios. No es el informe entero. Alberto ya les mostró capturas del sistema y los trombos el 30 de septiembre, sin entrar en detalle | Gabriel con el señor Carlos | **21 de octubre** |
| ~~Decidir si la transcripción del 29 entra a la base~~ ✅ **No entra** (Gabriel, 9 de octubre): la entrevista de Alberto se da por hecha con ella, sin cargarla | ✅ | |
| **Verificar el 15% de merma** que alguien dijo en una entrevista. Alberto lo pidió explícitamente: dijo que el sistema no le deja ver la merma real | Boosty, sobre el expediente | Antes de la entrega |
| **Verificar de dónde sale la regla de no comprarle seguido al mismo proveedor**, la que Contabilidad aplica al cotejar las órdenes. Alberto no la reconoce («tenemos proveedores que tenemos 40 años comprándole») | Boosty, sobre el expediente | Antes de la entrega |
| **Qué se hace con las transcripciones en el panel.** Gabriel le dijo a Alberto que son suyas y que él decide: dejarlas solo para él, documentarlas o borrarlas. Y le ofreció **un chat sobre ellas** («dime qué está pasando en Compras») para la entrega | Alberto decide · Gabriel construye el chat si se sigue | En la entrega |
| **La conversación con la Gerencia de TI sobre el espejo**: dónde va el servidor, la nube, los respaldos, la VPN y qué pasa si JD se cae. En la Fase 2 TI va a estar dedicada a conectar JD, y hay una **brecha de formación técnica** que cubrir antes | Gabriel con el señor Carlos | Antes del comité |
| **Quién coordina la Fase 2 por Iberia.** *(Cambió el 2 de octubre.)* El 29 Gabriel había propuesto a Ana, de Contabilidad. El 2 de octubre **Alberto dejó a Martha Fuentes como coordinadora del proyecto**, con la gobernanza de datos, la infraestructura y el ERP, y **a Milagro Salas con los procesos** (ver abajo). Lo que queda es **un perfil de apoyo a la coordinación**, que Gabriel busca entre la gente que conoció en las formaciones. Ana sigue como candidata para el gobierno de IA | Gabriel propone · Alberto decide | Antes de arrancar la Fase 2 |
| **Teléfonos de trabajo en la recepción de materia prima y en todo Distribución**: equipos corporativos con todo bloqueado menos el sistema Iberia. Es condición de los alivios: la recepción con foto, las devoluciones y las fotos del despacho | Iberia decide | Para la propuesta de Fase 2 |
| **Decidir si sin liberación de Calidad el almacén no despacha a la línea.** Alberto dijo que en teoría no debería, pero teme volverlo burocrático; con el espejo, el bloqueo se configura en horas. Es política, no sistema | Alberto | Para la ola 1 |
| **Los alivios piden multimoneda**: bolívares y dólares con la brecha del día, y el flujo de caja a 13 semanas. Viene un esquema bimonetario por la dolarización | Gabriel, al detallar Finanzas | |
| **Facturación digital**: Alberto ya firmó un contrato. Saber con quién y qué cubre, porque alivia el trombo de las facturas desglosadas a mano y toca Distribución | Boosty pregunta | Antes de detallar Distribución |
| **La formación de líderes**: se intentó el 7 de octubre y no se pudo dictar por la VPN de Cagua. **Reprogramarla**, con la conexión probada antes —es el mismo problema de la primera formación— | Gabriel · la conexión, Martha Fuentes | Antes del 31 de octubre |
| **«La transferencia de la cuenta»**: Alberto la sacó al final y quedó para otra conversación en línea. No se dijo cuál cuenta; probablemente la organización de Claude Team | Gabriel | |
| **La clave temporal de Alberto se dijo en voz alta y quedó en la grabación.** Comprobar que la cambió | Gabriel | Ya |
| **Lo que Alberto armó con Claude**: su cuadro de indicadores por área —ventas, producción, flujo de caja, impuestos, nómina—, alimentado con lo que le llega por correo. Es un artefacto por área, y la pregunta que dejó abierta —que se alimente solo a medida que llegan los correos del cierre— es un caso para la Fase 2 | Gabriel | |

### De las reuniones del 2 y el 8 de octubre · el «Proyecto New»

**El 2 de octubre** Gabriel y **Josué Bonilla** se reunieron con Alberto en Caracas. Josué es
consultor organizacional, socio de Glocal e Instapago; estuvo en la sesión de lanzamiento. **El 8
de octubre** fue en línea, con Alberto y **Milagro Salas**. De las dos salió un proyecto nuevo
que se suma al programa, todavía sin propuesta: el **«Proyecto New» · Modelo organizativo:
procesos y estructura**. El nombre lo puso Alberto.

- **Qué es.** Terminar el levantamiento de procesos —Gabriel calcula que el de la arquitectura ya
  recorrió un 30–35%—, documentar el cómo se hace hoy y el cómo debería hacerse, y sacar de ahí la
  estructura organizativa y los cargos.
- **Cómo.** Con la metodología de Josué: una **base de conocimiento** de la que el manual de
  procesos, la estructura y los cargos salen como reportes. Los dueños de proceso la actualizan
  con IA, y un comité valida los cambios.
- **Quién lo lleva por Iberia.** Milagro Salas, Gerente de Calidad y Desarrollo, como líder de
  procesos. Alberto la va a presentar así el 21.
- **La prioridad de Alberto sigue siendo el alivio.** Los trombos van primero, porque quiere la
  empresa lista para arrancar 2027. Los procesos van en paralelo y **no pueden volverse una camisa
  de fuerza**: tiene que haber excepciones y niveles de autoridad claros para cambiar un proceso.
- **Lo que trae Milagro.** Un sistema de gestión de calidad levantado hacia 2013 bajo ISO 9000,
  que nunca se actualizó ni se certificó, rescatado en SharePoint. Con Claude ya actualizó más de
  200 especificaciones de materia prima contra COVENIN y Fondonorma, con su lista maestra y su
  gestión de cambio. También tiene un plan propio por trimestres.

| Qué falta | De quién | Cuándo |
|---|---|---|
| **Que Milagro le mande a Gabriel su Gantt** del plan que armó al entrar | Milagro Salas | Ya |
| **Armar las dos vías del Proyecto New** contra ese Gantt y el levantamiento: una **parcial** (la cadena de valor —calidad, producción, compras— con los procesos de la ola 1) y una **completa** (cadena de valor y staff, con la construcción). Cada una con **alcance, tiempo y costo**: Alberto decide con eso si sigue. Josué prefería empezar por un piloto en el área de Milagro; Gabriel lo descartó porque obliga a montar el equipo dos veces | Gabriel con Josué y el señor Carlos | **Un par de días antes del 21** |
| **El componente económico de la Fase 2 y del Proyecto New.** Gabriel lo dijo el 2: la Fase 1 terminó antes de lo económico. Pensó en una cuota especial para la entrada | Gabriel | Con las dos vías |
| **La reunión del 21 de octubre**, en Caracas y fuera de la oficina, con los cuatro directores que le reportan a Alberto, Martha Fuentes y Milagro Salas. Ahí se presentan el sistema, los trombos y las tres áreas por donde se entra, y sale el plan de trabajo de la Fase 2. Alberto quiere repartir las dos vías a los directores | Gabriel presenta · Alberto convoca | **21 de octubre** |
| **Que el 21 quede claro qué hace cada una**: Martha Fuentes, la coordinación, la gobernanza de datos, la infraestructura y el ERP; Milagro, los procesos. El Proyecto New se presenta como algo nuevo que entra al programa, no como algo que se le quita a nadie | Alberto, con Gabriel | 21 de octubre |
| **El gobierno de IA**: quiénes lo forman adentro —Milagro y Ana son candidatas— y si hace falta una cabeza de afuera. Mientras tanto, el equipo de proyecto hace sus veces | Gabriel propone | Para la Fase 2 |
| **Dora pidió un entrenamiento individual con Gabriel**, con urgencia | Gabriel | Ya |
| ~~Las horas de Josué~~ ✅ **A la bolsa**, como consultor senior (Gabriel, 9 de octubre): 2 h el 2 y 2 h el 8 | ✅ | |
| ⚠️ **ENT-005, otra vez.** Milagro ya trabaja codo a codo con el proyecto, y su entrevista sigue grabada sin su consentimiento, con 38 hallazgos retenidos (ver arriba). Es el momento natural para hablarlo con ella | Gabriel | Antes del 21 |

> ⚠️ **Lo que más va a costar defender.** De los 236 hallazgos, buena parte no se arregla
> con IA: se arregla parametrizando JD Edwards, dando un permiso o capturando un dato que
> hoy nadie captura. Si el documento vende todo eso como inteligencia artificial, el
> primero que lo lea con cuidado nos lo tumba. Por eso «La arquitectura de IA» separa,
> módulo por módulo, lo que es IA de lo que no —21 de 51 capacidades—: no es un gesto de
> honestidad, es lo que sostiene el resto del documento. *(Hasta el 24 de septiembre eso lo
> hacía la sección «Dónde no va la IA», que salió del armazón.)*

---

## Plataforma Iberia · Etapa 1 — procesos, estructura, dotación (desde el 20 de noviembre)

Rama `plataforma/etapa-1`, Supabase de pruebas `wsqhsjbwkjlqrdxnyadq`. El plan está en
`plataforma/plan/D-etapa-1-procesos-estructura.md`, fuera de git.

> **Desde el 20/11 lo que falta de la plataforma —con su dueño, lo que destraba y su plazo— vive en la hoja de ruta**
> (`/sistema/programa/hoja-de-ruta`). Al cerrar algo, se marca allá. Esta tabla queda para lo técnico interno del equipo.

| Qué | De quién | Nota |
|---|---|---|
| ~~OK de Gabriel para producción~~ ✅ **En producción desde el 20/11** (respaldo previo, 28 migraciones, cargas, tasas programadas con GitHub Actions, `next` 16.4.6). Siguen en pie **Supabase en Pro** (G-06) y **enlazar las cuentas de los aprobadores** (Gerente General, directores, RRHH) a sus fichas | Gabriel | |
| Rediseño · R6 (endurecer), lo que queda:<br>• `ia.registrar_llamada` a identidad de servidor (lo atiende la revisión de seguridad de R6);<br>• Ctrl K: 1,2 s desde Caracas contra el build de producción (180 ms de pausa + ~0,5 s de la acción, casi todo red a us-east-1); medir otra vez ya en Netlify, que está junto a la base;<br>• pellizco y arrastre en un **teléfono real** (en emulación táctil de Chromium pasan, `probar-r6`);<br>• React Flow (~87 KB) se baja también en el teléfono, que arranca en lista: separar el lienzo con `dynamic()`;<br>• al llevar a producción, la `211000` reescribe 85 políticas: correr todas las suites.<br>~~aviso a los aprobadores de `nivel_ia`~~ ✅ (`20261120220000`) · ~~accesibilidad~~ ✅ axe sin violaciones en 26 análisis · ~~PDF del subárbol~~ ✅ `/sistema/pdf/subarbol` · ~~cap. 04 y NUC-DOC-IA-02~~ ✅ · ~~guion de producción~~ ✅ `pasar-a-produccion.mjs` (simulacro por defecto) | Equipo Boosty | Anexo E §10 |
| ~~¿Quién ve el historial de cambios de un objeto?~~ ✅ **Decidido por Gabriel el 20/11**: quien ve el objeto; los montos de costos siguen restringidos | — | |
| ~~Hoja de ruta de la plataforma a producción~~ ✅ **En producción desde el 20/11** (respaldo previo, migración `20261121090000`, 12 fases · 19 hitos · 32 pendientes · 10 decisiones). **Decidido:** lo que falta de la plataforma se lleva en la hoja de ruta (`/sistema/programa/hoja-de-ruta`, tabla `control.pendiente_plataforma`); aquí solo queda lo técnico interno | — | |
| **Base de conocimiento operando al 18 de diciembre** (New Iberia) | Equipo Boosty | Los bloques 1 a 4 del Anexo D, ya en producción |
| Organigramas 2026 que faltan: Gerencia General, Operaciones, Distribución, Oficina Caracas y Capital Humano | Capital Humano | Hoy van los de 2023, marcados |
| Tipo de nómina, sede, dirección y centro de costo por ficha | Capital Humano | El importador del padrón los perdió (confidencial y ventas quedaron como «mensual»; el 94 % sin sede) |
| Costo de referencia por cargo, la convención colectiva vigente y la confirmación de los componentes de costo | Capital Humano · Finanzas | Sin eso, la sección de costos no muestra cifras. No se inventó ninguna |
| Los 74 puntos de conciliación | Capital Humano · Calidad | `/sistema/nucleo/conciliacion` |
| Sentido de los códigos 21/22 y los códigos XX de los siete procesos nuevos | Calidad (Iberia) | Pendientes de Iberia en NUC-PRO |
| Publicar dos escenarios sobre la misma plaza con la misma fecha falla en vez de resolverse; «Ve costos» de una ruta no abre los costos a quien firma; la plaza sigue «en creación» después del ingreso; falta la doble aprobación al editar rutas; lo programado a futuro entra al abrir una pantalla, no con un proceso programado | Equipo Boosty | Huecos conocidos de la etapa |
| `renombrar_hablante` existe en producción sin migración | Equipo Boosty | Crear la migración que la describa |
| El *artifact* del capítulo 03 publicado por error | Gabriel | ¿Se borra? |
| ~~Privacidad antes de los enlaces a planta~~ ✅ En producción desde el 20/11 (`234000` y `235000`) | — | |
| ¿Cómo se mandan los enlaces personales (WhatsApp de la empresa o en persona)? Hoy no hay de dónde copiarlos para el envío a mano, porque son una credencial | Gabriel | |
| ~~Toda edición como escenario con aprobación~~ ✅ **En producción el 24/11** (sesión 60). Queda: dar la casilla «Aprobar cambios» a otros roles cuando Gabriel lo diga (hoy, solo administradores) | Gabriel | |
| Sanear los 45 documentos con datos sensibles para subir sus 196 archivos; los originales y los 35 de Visio/Publisher/InfoPath, con Pro (`cargar-documentos.mjs --originales`) | Calidad · Equipo Boosty | Sesión 60 |
| Espejo: en la reunión del 11/11 se pidió IP fija y un webhook del lado de JD (conexiones de entrada), contra la regla de que el conector solo sale; y en ENT-002 se le dijo a la dirección que el espejo iría en Amazon, y el informe recomienda Supabase | Gabriel | Cerrar el discurso antes del paso 0 |

---

## Asistente de IA · fases 1 a 7 (desde el 26 de noviembre)

**En producción desde el 26 de noviembre** (`main` en `3a0ce15`), con las ventanas de 5 horas y «Preguntar a la IA». El plan y las decisiones, en Claude Docs
(<https://claude.ai/artifact/LBR5GVKVkj2E8TTXGyba3U>); cómo funciona, en `AGENTS.md`, «El asistente de IA».

| Qué | De quién | Nota |
|---|---|---|
| ~~**Paso a producción**~~ ✅ 26/11: respaldo, migraciones `20261126*`, esquema expuesto, Storage a 100 MB, `ASISTENTE_SECRETO` y `ASISTENTE_EJECUTOR=netlify` en Netlify. El Excel largo corrió en la función de fondo (47 s) después de arreglar el `proxy.ts`, que la mandaba a `/login` | — | |
| Dar la casilla «Asistente de IA» (Roles) a los roles de los ~20 usuarios administrativos, y sus topes en Administración › Asistente de IA | Gabriel / administración | De fábrica solo la tiene el rol Consultor (y el nivel administrador). ⚠️ El asistente consulta solo las pantallas que el rol ya ve: «Usuario Iberia» (26/11) solo tiene Mi día, Tasas y Panel, así que no le da cifras de la plataforma aunque se le encienda el alcance |
| `OPENAI_API_KEY` está dos veces en `.env.local`: dejar una | Equipo Boosty | |
| **Consumo diario por persona** (4-dic-2026, en PRUEBAS, sin publicar): migración `20261204130000_asistente_consumo_diario.sql` a producción y push, con el OK de Gabriel. Hasta entonces, en producción el popup diría «No se pudo leer el consumo diario» | Equipo Boosty · Gabriel | |
| 🔴 **PEN-15515, la ventana de 5 horas**: la rama `asistente/costos-pen15515` (−15 % medido contra el motor de hoy, calidad equivalente; `BITACORA.md`, sesión 74) está en `main` y en producción desde el 3-dic. Falta: ver en producción una semana el gasto por turno y si David y María llegan al final del día. **Fase 2, aprobada por Gabriel el 3-dic** (plan: <https://claude.ai/artifact/XiqF5s5JBfSBUrmsKJsdTE>; presupuesto de pruebas ~US$ 100 en la cuenta de Iberia): Etapa 0 medir (registro por vuelta, costo por `usage.iterations`, medidor en `scripts/asistente/repetir-dia/`) **hecha en la rama `asistente/fase2-etapa0`**, falta el OK para producción y la medición por vuelta del 2-dic; segundo día de referencia: el 3-dic, el primero con la Fase 1. Siguen: 1 ficha del archivo al subirlo (con 3 filas de ejemplo, aprobado), 2 compactar el turno largo (beta `compact-2026-01-12`; prueba de humo primero), 3 esfuerzo «Automático» de fábrica por mensaje (beta `mid-conversation-output-config-2026-07-01`, aprobado), 4 topes a Microsoft 365 y `consultar_tabla`, 5 arreglos menores: 🔴 **`openai.ts` ejecuta una herramienta desconocida como `procesar_archivo`** (lanza y cobra una sub-corrida de Anthropic con argumentos que no son; `local.ts` sí responde con error) y `segundos_contenedor` nunca se escribe | Equipo Boosty · Gabriel | |
| ~~**Pasar la IA a la cuenta de Anthropic de Iberia**~~ ✅ 2/12 (decisión de Gabriel): se usa `ANTHROPIC_API_KEY_IBERIA`, y la de Boosty quedó de respaldo como `ANTHROPIC_API_KEY_BOOSTY` (`AGENTS.md`, «La clave sale de…»). Falta: la función `asistente-turno` de **pruebas** (Supabase) sigue con los secretos viejos (`ANTHROPIC_API_KEY_SALDO`) y el `motor.js` empaquetado antes del cambio; se corrige solo con el próximo `desplegar-edge.mjs`. Nombrar las claves en la consola de Anthropic igual que en el entorno («Iberia» y «Boosty API») | Equipo Boosty · Gabriel (consola) | Producción no usa esa función |
| 🔴 **Saldo de la cuenta de Anthropic de Iberia**: US$ 20 el 2/12, y el asistente gasta ~US$ 24 por semana (US$ 6–7 los días de más uso). Recargar y activar la recarga automática (Settings › Billing de la organización «Iberia»); sin saldo, el asistente y Ajito dejan de contestar | Gabriel / Iberia | |
| Clave de admin de Anthropic para los reportes de consumo y costo: primero convertir la cuenta individual «Iberia» en organización (`platform.claude.com/settings/organization`) y después crear la clave en `settings/admin-keys` | Gabriel | Va en `.env.local`, nunca en Netlify |
| Poner al día dos pruebas viejas: `probar-f4` (buscar «Compartido conmigo» en `/sistema/archivos/compartido`) y `probar-ventanas` (con la ventana llena, la caja se cierra antes de enviar) | Equipo Boosty | No son fallas del asistente |
| Fotos HEIC del iPhone: no se convierten en el navegador todavía; se aceptan JPG, PNG, WebP y GIF | Equipo Boosty | Plan, fase 1 |
| La habilidad propia `formato-iberia` (plantillas de Word, Excel y PowerPoint con la marca, subidas a la API de habilidades): hoy la marca va por instrucciones (colores y DM Sans) | Equipo Boosty | Plan, fase 1 |
| **Microsoft 365 (fase 7)**: la app de Iberia ya está registrada y configurada en producción (27/11: cliente y directorio en Administración › Microsoft 365; Entra acepta el certificado). Las dos direcciones de retorno (`portal.industriasiberia.com` y `iberiavenezuela.netlify.app`) están registradas (comprobado el 27/11 con `prompt=none`: Entra redirige a las dos y no a una inventada). Las cuatro fuentes `m365:*` están encendidas para todos los roles con el asistente (administrador, consultor y Usuario Iberia; decisión de Gabriel, 27/11): ⚠️ un rol nuevo con el asistente no las trae solo, hay que marcarlas en Alcance. «Conectar mi cuenta» probado en producción hasta la página de Microsoft. La pestaña Microsoft 365 del «/» y la carpeta Mis archivos › Microsoft 365 están en producción (27/11, probadas con el simulador): falta verlas con una cuenta real. **Jhonhy conectó su cuenta el 27/11** (consentimiento de administrador dado; correo, calendario, OneDrive, búsqueda en SharePoint, chats y equipos de Teams responden, comprobado sin leer contenido); falta que use la pestaña «/» y que Iberia asigne en Entra a los demás usuarios del asistente. **Para To Do en la Agenda (27/11)**: Jhonhy agrega `Tasks.Read` (Microsoft Graph, delegado) y da el consentimiento de administrador; sin eso, la Agenda muestra Outlook y avisa que falta. ⚠️ Iberia concedió también `Channel.ReadBasic.All`, que `microsoft_teams` (equipos y canales) necesita y `PERMISOS_MICROSOFT` no pide: agregarlo a la lista para no depender de eso Falta la primera conexión real (Jhonhy, con el paso a paso que se le dio a Gabriel), confirmar el «Grant admin consent» y que en Entra estén asignados todos los usuarios del asistente (con «Assignment required» el que no esté asignado recibe AADSTS50105). Después: encender las cuatro fuentes `m365:*` por rol en Alcance y probar con un usuario asignado (resumir el correo de un día) y uno no asignado | TI de Iberia (Jhonhy) → equipo Boosty | Plan, fase 7 |
| ~~Subdominio y remitente de Resend (P7)~~ ✅ 27/11: dominio `portal.industriasiberia.com` verificado, remitente `notificaciones@` en las tareas y SMTP de Supabase Auth por Resend, con las plantillas en español (`AGENTS.md`, «Los correos») | — | |
| **Motor local (fase 6)**: el adaptador, la matriz de capacidades y el panel están construidos y probados contra un endpoint compatible (26/11). Falta el **estudio** —qué modelo abierto, qué equipo, cuánto cuesta operarlo con el uso real de las fases 1 a 5, y la ruta de red (túnel cifrado y autenticado hasta el servidor de Iberia, o el ejecutor del motor local dentro de su red)— y, para el modo todo adentro, un entorno de código propio (contenedor aislado con Python, sin red) y la prueba de tráfico de que nada sale | Equipo Boosty · TI de Iberia | Fase 6. Hoy no hay cifras que poner sin inventarlas |
| Plantilla de WhatsApp para los resultados de las tareas (parámetros: nombre, tarea, enlace), aprobada por Meta en la cuenta de Iberia, y su nombre en Motor › «Plantilla de WhatsApp». Usa la conexión de `ajustes_whatsapp`, que sigue en trámite | Gabriel · Martha Fuentes | Fase 5 |
| ~~Montar el reloj~~ ✅ 26/11 (pg_cron en producción, 200). Falta **la primera investigación profunda en producción**, que es la prueba de que el turno sigue en otra invocación de la función de fondo (en local, 3 tramos de 20 s) | Equipo Boosty | Fase 5 |
| ~~Red team antes de abrir la fase 2~~ ✅ 26/11, en pruebas: ningún caso pasó (`probar-datos.mjs --solo redteam`). En producción (26/11) ya están indexados los documentos y subida la habilidad. Falta **encender las fuentes y el alcance por rol** en Administración › Asistente de IA › Alcance (todo nace apagado) | Equipo Boosty · administración | |
| ~~**Piloto del ejecutor en Supabase Edge Functions**~~ ✅ 26/11 en pruebas (`asistente-turno`, tramos de 4 min): chat, Excel, artefactos, Word, puertas e investigación en 2 tramos. **Recomendado y en curso: seguir en Netlify** (15 min por invocación, un solo despliegue); Supabase queda de respaldo con `ASISTENTE_EJECUTOR=supabase`. Si se adopta: pasar las consultas de datos (`/api/asistente/fuente`) a la función y desplegarla en producción con `desplegar-edge.mjs --destino produccion --confirmo` | Equipo Boosty · Gabriel | |
| ~~**Módulo de archivos tipo SharePoint**~~ ✅ 26/11 (MI-ARC; ver `AGENTS.md`, «Mis archivos»): carpetas personales y compartidas por cada usuario, y «/» en el chat para citarlas (decidido: personal + compartidas). **Y todo el Storage de hoy en las carpetas de gmontiel, sin excepción** (Gabriel, 26/11), con el árbol que ya traía: se referencia, no se copia; lo ve solo él o a quien él lo comparta, y compartir lo privado (respuestas de los trabajadores, documentos con perímetro) pide confirmación expresa. Plan en Claude Docs, puntos 2 y 5 | Equipo Boosty | Después del piloto |
| ~~**Botón «Guía» en el asistente**~~ ✅ 26/11: popup con lo que la persona puede hacer, punto a punto, con su alcance real (fuentes, topes y ventana, modelos, compartir, tareas, Microsoft 365), leído de su política y su alcance | Equipo Boosty | Plan, punto 6 |
| ~~**Tutoriales con voz**~~ ✅ 26/11, 18 capítulos (Sebastián, Azure es-VE, decisión de Gabriel): el asistente, su administración y Roles y usuarios (cómo habilitarlo). Se graban al final, sobre las pantallas terminadas | Equipo Boosty | Plan, punto 7 |
| ~~**El chat en ventana flotante**~~ ✅ 26/11: que sigue abierta al navegar y le dice al asistente en qué pantalla está la persona | Equipo Boosty | Plan, punto 8 |
| 🔴 **Endurecer lo que vio la auditoría de proveedores** (`documentos/2026-11-auditoria-proveedores-plataforma.pdf`, 26/11), sin costo: exigir SSL y restringir por red la conexión directa a la base de producción (hoy 0.0.0.0/0), exigir la verificación en dos pasos en las consolas de Supabase y Netlify, y subir el mínimo de las contraseñas de 6 a 10. Con costo, a decidir: PITR (~USD 100/mes), respaldo aparte del Storage y el plan Team de Supabase (USD 599/mes) si la auditoría pide sus informes SOC 2 | Gabriel (OK) → equipo Boosty | Recomendaciones 1 a 6 del documento |
| ~~**Widget de soporte de Boosty**~~ ✅ 26/11 («Ticket») en la barra de `/sistema`, antes de la campana y del avatar, con nombre y correo de la sesión; solo en la plataforma, cargado desde `portal.boosty.digital` (riesgo aceptado por Gabriel: corre con la sesión) | Equipo Boosty | Plan, punto 9 |

---

## El dashboard — lo que hay que arreglar

- ~~`/dashboard/hallazgos` da un error de hidratación~~ ✅ **Ya no aparece** (24 de
  septiembre): `capturar` sale limpio en producción y en desarrollo.
- ~~Paginar el listado de hallazgos~~ **Ya no hace falta**: la pantalla se eliminó el 25 de
  septiembre. Lo que sigue en pie es el tope de 1.000 en los scripts que leen `hallazgos`
  —el expediente, la cosecha—, que tienen que paginar con `.range()`.
- **La búsqueda dentro de las transcripciones se corta en 1.000 coincidencias.** Pide los
  turnos que contienen el término para sacar de qué sesiones son; con una palabra muy común
  puede dejar sesiones fuera del resultado. Se arregla preguntando sesión por sesión.
- **Cinco suites siguen pidiendo contraseña** —`probar:acceso`, `probar:paginas`,
  `probar:canal`, `capturar:canal` y `probar:importacion`— y por eso no corrieron en la
  verificación del 24. `capturar` y las del curso ya acuñan la sesión con la clave de
  servicio; estas cinco tienen que hacer lo mismo, o seguirán saltándose.
- *Velocidad, cuando haya despliegue:* cada página valida la sesión dos veces —el proxy y
  `requerirSesion`— y el índice del curso encadena ocho consultas una detrás de otra.
  *(Desde el 25 de septiembre `obtenerSesion` va con `cache()`, así que layout y página ya
  no la piden dos veces; falta el proxy y paralelizar el curso.)* Con el
  servidor en la región de Supabase (ver `DESPLIEGUE.md`) pesa mucho menos, así que va
  después de desplegar y de medir allá. *(Desplegado el 25 de septiembre, con las funciones
  en `us-east-1`: falta medir en producción.)*

---

## Lo transversal — obligaciones que no cuelgan de un entregable

| Qué | De quién | Cuándo |
|---|---|---|
| 🔴 **Revisar el registro de horas y corregirlo.** Ya está cargado y itemizado en `/dashboard/programa`: **38 partidas**, cada una con la base de su número. Revisadas con Gabriel el 31 de agosto: el mes 1 cierra en **137 h contra 107**. Lo que falta es la última pasada antes del corte, que es en seis días | Gabriel | **Primer corte: 6 de septiembre** |
| 🔴 **Revisar las 24 partidas de septiembre.** Cargadas el 25 con la base de cada una y el peso en Jesús Planas, como pidió Gabriel: **119 h**, procesos +51 sobre su cuota. Solo las 9 h por persona del entrenamiento del 23 salen de un dato; el resto son estimaciones, como las de agosto antes de su revisión. **Si se corrigen desde el panel, pasar la corrección a `scripts/sembrar-horas.mjs`**: el script ya no escribe si la base tiene partidas que él no conoce | Gabriel | Antes del reporte de septiembre |
| **Octubre, a medio cargar.** Entraron el 9: las 35 h del 7 de octubre en Cagua —la formación de líderes que no se pudo dictar (Gabriel, Amanda, Melanieth Aponte y Carolina Ortiz, que son personal de apoyo y van como consultoras de procesos) y las entrevistas del señor Carlos—, y en la bolsa, por decisión de Gabriel, las reuniones con Alberto: la del 29 de septiembre (3 h Gabriel, 3 h el señor Carlos) y las del 2 y el 8 de octubre (2 h Gabriel y 2 h Josué Bonilla cada una, Josué como consultor senior). Octubre va en 43 h. **Falta** el trabajo del informe y de la entrega, y al cerrar el mes, su línea en `LO_QUE_TRAJO_EL_MES` | Gabriel dice · Boosty carga | Al cerrar octubre |
| 🔴 **Redactar el reporte mensual de consumo**, que es obligación de la cláusula 8 y nunca se ha entregado uno. **`/dashboard/programa` ya está escrito para que lo lea Iberia** —qué horas, quién las dedicó y cómo va el calendario—, así que el reporte se apoya en la página en vez de repetirla: lo que aporta es la lectura, no la tabla | **Boosty** | **6 de septiembre** |
| ~~**Dar de alta a Iberia en el dashboard**~~ ✅ **Hecho el 27 de septiembre**: Alberto (Administrador), Martha Fuentes (Lector Iberia) y Martha Álvarez (Marketing), cada una enlazada a su ficha. Las que sigan las decide Alberto | — | |
| **Revisar con Gabriel la matriz de «Lector Iberia»**, que ya tiene una cuenta (Martha Fuentes). *(Ver también, arriba, que no tiene ninguna sección del informe marcada.)* *(El 25 de septiembre ya estaba ajustada desde el panel: no ve entrevistas, archivos ni hallazgos. Queda confirmar que así se da.)* Hoy reproduce lo que el nivel lector veía antes del 25 de septiembre: panel, entrevistas, archivos, el programa, el adiestramiento, el canal y las once secciones (solo las publicadas). *(Hallazgos y el editor del informe salieron del panel el 25; el mapa se ve ahora con la casilla de su sección.)* Es mucho más que el informe y el programa: conviene decidir si la dirección de Iberia ve las transcripciones y los hallazgos crudos | Gabriel decide · **Boosty** marca en `/dashboard/roles` | Antes del alta de Iberia |
| ~~La barra lateral le ofrece al lector páginas que no puede abrir~~ ✅ **Resuelto el 25 de septiembre**: cada destino sale solo si el rol puede abrirlo | ✅ | |
| ⚠️ **El certificado con lecciones apagadas.** Si a un rol se le apagan lecciones en la matriz, el índice del curso ofrece el certificado al terminar las que ve, pero el certificado solo se emite con las nueve completadas. Los cuatro roles de fábrica ven las nueve, así que hoy no pasa; si alguien arma un rol con menos, hay que decidir qué certifica | **Boosty** | Si se arma un rol así |
| ~~¿El dashboard del levantamiento consume bolsa?~~ **Sí**, decidido. Sus 40 h quedan dentro | ✅ |
| **Cadencia de las reuniones de seguimiento y gobierno.** La cláusula 10 nos obliga a asistir «a las acordadas» y a entregar «la reportería pactada». No consta que estén acordadas — pero el **comité de comunicaciones** propuesto el 27 de agosto es la vía más corta para cerrarlo: ya tiene las tres patas y solo le falta cadencia | Gabriel con Alberto | |
| **Designación del liderazgo interno del proyecto** (cláusula 7). Martha Fuentes fue nombrada «coordinadora»; hay que verificar si eso lo cierra o si falta la figura transversal | Alberto García-Ramos | |
| **Responsable interno de comunicación** (cláusula 10) | Alberto García-Ramos | |
| ~~Reactivar la suscripción de Azure~~ ✅ **Hecho el 26 de septiembre**: pasó a pago por uso y la clave de siempre volvió a servir. Ya están la voz de hombre (70 audios), las devoluciones habladas y la transcripción, también en producción. Queda opcional **regenerar la clave**, que quedó visible en una captura | Gabriel, si decide regenerarla | |
| 🔴 **Elegir el dominio definitivo antes de mandar el primer enlace personal.** Hoy es `iberiavenezuela.netlify.app`, y los ~200 enlaces llevan el dominio dentro: cambiarlo después obliga a acuñarlos y mandarlos otra vez. Al cambiarlo: `NEXT_PUBLIC_SITE_URL` en Netlify, *Site URL* y *Redirect URLs* en Supabase, y desplegar. *(El 29 Gabriel le habló a Alberto de un «Portal Iberia Venezuela» con los activos de Iberia; el nombre no está cerrado)* ⚠️ **Y desde el 23 de octubre la app de iPhone lo lleva compilado**: cambiarlo es, además, publicar otra versión de la app | Gabriel con Iberia | Antes del primer envío |
| **Probar `/entrar` de punta a punta en producción** con una persona de prueba y un teléfono de verdad: acuñar su enlace en el padrón, abrirlo y entrar sin clave. Es la puerta de las 200 personas | **Boosty** | Antes del primer envío |
| ⚠️ **Que `handle_new_user` deje de fiarse de los metadatos del alta.** Hoy toma el rol de `raw_user_meta_data`, que en un registro lo pone quien se registra. Con el registro cerrado —desde el 25 de septiembre— no hay por dónde, pero si alguien lo reabre vuelve la escalada. Lo sólido es pasar el rol a `app_metadata`, que solo escribe la clave de servicio, en las tres altas del código y en el trigger | **Boosty** | |
| **La cuenta de Netlify deja el login de equipo como valor de fábrica.** Un sitio nuevo en esa cuenta nace cerrado a quien no sea miembro. Es buen valor por defecto; se deja dicho para que un 401 en un sitio nuevo no se busque en el código | — | |
| **Apagar los JWT legacy en Supabase.** El código no los usa; falta apagarlos en el panel. Antes, comprobar que nada fuera de este repositorio los use | **Boosty** | |
| **Registrar los certificados en Capital Humano** cuando llegue la Fase 2 | Gustavo Carballo | |
| ~~Cerrar el repositorio~~ ✅ **Privado desde el 9 de octubre.** Fue público del 11 de agosto al 9 de octubre, con material bajo NDA en la historia. El primer intento falló: el plan Team tiene 6 asientos, los 6 ocupados, y un repositorio privado le exige asiento a cada colaborador externo | ✅ | |
| ~~`RowerConsultoria` tenía permiso de escritura~~ ✅ **Se le quitó el acceso el 9 de octubre**, por decisión de Gabriel: era el colaborador externo que no dejaba cerrar el repositorio. Si resulta ser de alguien del equipo, se le invita otra vez —y necesita asiento— | ✅ | |
| ~~Confirmar que Netlify sigue desplegando~~ ✅ **Sí**: el push del 9 de octubre salió en producción con el repositorio ya privado. ⚠️ *Los push de `Smarin19` no se despliegan solos: ver «Lo que bloquea desde el 23 de octubre», arriba* | ✅ | |
| **Seis alertas de Dependabot** abiertas (4 críticas, 2 altas) en las dependencias, comprobadas el 27 de septiembre. Actualizar con la verificación visual completa después: puede romper el render. *(El 23 de octubre `npm audit` dio avisos críticos en `next` 16.3.0: ver «Lo que bloquea desde el 23 de octubre», arriba)* | **Boosty** | Después de la reunión del 29 |

### El mes 1 cierra en 137 horas contra una bolsa de 107

*Revisado con Gabriel el 31 de agosto: las estimaciones de desarrollo estaban infladas y las
horas de Carlos Quintana y de dirección se ajustaron a lo que de verdad se dedicó.*

| Perfil | Consumido | Cuota | |
|---|---|---|---|
| Consultores de procesos | **70 h** | 36 h | +34 |
| Desarrolladores de IA | 36 h | 45 h | −9 |
| Director de proyecto | 27 h | 20 h | +7 |
| Consultor senior | 4 h | 6 h | −2 |
| **Total** | **137 h** | **107 h** | **+30** |

Fuera de esa cuenta quedan **111 h de la etapa anterior** —el comité del 9 de julio, la
memoria, la propuesta, el deck de la sesión de lanzamiento y la negociación del contrato, ya
cobradas dentro de los USD 4.700— y **104 h del curso de planta**, que se factura por
licenciamiento en la Fase 2 y por eso no descuenta.

**Lo que esto dice:**

1. ✅ **La mezcla es la que promete la propuesta.** Ahí dice que «en la Fase 1 pesan los
   consultores y la estrategia; en las fases 2 y 3 pesan los desarrolladores». Con el
   registro revisado, el único perfil por encima de su cuota es **consultores de procesos
   (+34)** —los dos rodajes de entrevistas— y **desarrollo cerró por debajo (−9)**. Es
   exactamente el reparto que corresponde a esta fase, y conviene decirlo en el reporte.
2. **El exceso son 30 horas sobre 107, no un desborde.** La cláusula 8 administra las horas
   como promedio dentro de la fase: para cerrar los cinco meses dentro de la bolsa, los
   cuatro que quedan tienen que promediar **99,5 h al mes**. Es holgura, no alarma —pero es
   holgura que ya no está.
3. ⚠️ **Y hay que vigilar noviembre.** El levantamiento, los informes por área y el Documento
   de Arquitectura caen todos en el último tramo, y son de consultoría y redacción. Si un mes
   se va por encima, va a ser ese.

### Del contrato, para vigilar

- **Dos fechas de firma**: el cuerpo dice 6 de agosto, el sello electrónico dice 7. Como
  el plazo mínimo se cuenta «desde la firma», conviene fijar internamente cuál rige.
- **La cláusula 5 dice «código fuente propiedad de EL CLIENTE» sin condición**, y la 11
  condiciona la transferencia al pago de los cinco meses. La 11 es la específica y manda,
  pero la 5 le da munición a quien quiera discutirlo.
- **No hay derogatoria expresa de `CONT-2026-07-0005`.** Si existe un ejemplar firmado del
  anterior, conviene un acta que lo deje sin efecto.
- **La inversión publicitaria fuera del fee** no quedó aclarada en ninguna cláusula.

---

## Lo que ya está resuelto y no hay que volver a preguntar

- ~~¿Quién firma por Boosty?~~ **Gabriel Andrés Montiel Toro**, y comparece y firma la
  misma persona. `CONT-2026-08-0002`, firmado el 7 de agosto de 2026.
- ~~¿Chocan el aviso de ajuste de fee y el de no renovación?~~ **No.** 45 días contra 30,
  y el ajuste solo aplica a renovaciones posteriores a las cuatro fases.
- ~~¿Quedaron las 107 horas y el licenciamiento de USD 60 en el contrato?~~ **Sí**, los dos,
  en la cláusula 8.
- ~~¿El curso de planta se abre en Fase 1?~~ **No.** Es un avance para mostrar; el
  despliegue y su facturación son Fase 2.
- ~~¿Quién redacta el plan de comunicación?~~ **Fuguet.** Lo de Boosty era pasar los
  insumos, y se pasaron el 31 de julio.
- ~~¿Se pueden tomar fotos en la línea?~~ **No.** La restricción es al teléfono en las
  líneas de producción; en el salón y el comedor se usa.
- ~~¿Qué voz?~~ **`es-VE-PaolaNeural` de Azure, a +12%** — que son las mismas 192 palabras
  por minuto de siempre, medidas ahora sobre el audio y no sobre el texto.
- ~~¿Qué modelo?~~ **Claude Opus 5, por la API.** Las licencias de asiento no sirven para
  el curso — pero **sí** son lo que hace falta para el chat organizacional, que es otra cosa.
- ~~¿Usamos claves legacy de Supabase?~~ **No.** `probar:supabase` falla si alguien mete una.
- ~~¿Salió el comunicado oficial?~~ **Sí**, y consta en `SES-006` del 27 de agosto. Falta el
  dato duro —día, vía y acuse— pero deja de ser el pendiente que bloqueaba el entregable 1.
- ~~¿Se hizo la ronda 2?~~ **Sí**, el 27 de agosto: diez sesiones en una jornada, dos
  pistas. Van 19 entrevistas de ~25.
- ~~¿Se dictó la primera formación?~~ **Sí**, el 26 de agosto en Caracas: cuatro horas y
  cada participante salió con su cuenta y trabajando sobre un archivo suyo.
- ~~¿Quién condujo cada pista de la ronda 2?~~ **Jesús Planas** la A y **Ruth Velázquez** la
  B. Está en el mapa de hablantes de `scripts/importar-transcripciones.mjs`, con la
  evidencia al lado.
