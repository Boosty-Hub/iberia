# Bitácora del proyecto

Qué pasó en cada sesión y dónde quedamos. **La entrada más reciente arriba.**

> **Regla: máximo 800 líneas.** Una bitácora larga no se lee entera, y lo que no se lee no es
> memoria de nada. **Antes de escribir se lee completa** y se revisa que lo nuevo no repita,
> contradiga ni deje vencido lo que ya está: una decisión que cambia se corrige donde estaba.
> Al añadir, se compacta lo viejo.
>
> **Qué va aquí:** lo que pasó, lo que se decidió y por qué, y lo que se rompió. **Cómo
> funciona el sistema va en `AGENTS.md`; lo que falta, en `PENDIENTES.md`.**
>
> La versión larga, sesión por sesión hasta el 27 de septiembre de 2026, está en git:
> `git show 2104916:BITACORA.md`.

Contexto de fondo: `CONTEXTO_IBERIA.md` (en el módulo de archivos) y `DESPLIEGUE.md` para lo
que está en línea.

---

## Estado actual · 6 de noviembre de 2026

| | |
|---|---|
| **Fase** | 1 · Entender · **día 92 de 153**. Contrato `CONT-2026-08-0002`, firmado el 6/7 de agosto |
| **Calendario** | **La entrega y cierre de la Fase 1 estaba agendada para el miércoles 21 de octubre**, con los directores. ⚠️ **Esta bitácora no tiene la entrada de ese día**: falta pasar cómo salió. `/dashboard/programa` dice que levantamiento, inventario y arquitectura vencen el 21 |
| **Dashboard** | En línea desde el 25/9 en Netlify de Iberia; **desde el 26/11 el dominio oficial es `portal.industriasiberia.com`** (`iberiavenezuela.netlify.app` sigue respondiendo). Roles y permisos configurables. **Tres cuentas de Iberia desde el 27/9**, cada una enlazada a su ficha: Alberto (Administrador), Martha Fuentes (Lector Iberia) y Martha Álvarez (Marketing) |
| **Levantamiento** | 42 sesiones grabadas · 27.951 turnos · **36 entrevistas de ~25**: a las 33 se suman la de Alberto (29/9) y las de Flaviano y Gustavo (7/10), las tres sin cargar a propósito · ENT-029 sin hacer · los 20 macroprocesos cubiertos |
| **Hallazgos** | 394, todos con cita textual · 37 de 42 sesiones cosechadas · 🔴 **solo 2 validados** |
| **Informe** | 16 secciones con el documento técnico y la política de IA en borrador, **terminado y publicado el 9/10**, formal y sin atribuciones. **Repasado el 11/10 para que documente el flujo y no suene a chisme**: 9 hallazgos críticos de 42. Construcción por **fases 2, 3 y 4**. **«Qué proponemos» abre desde el 20/10 con las tres líneas de intervención** (sección 09). Ninguna sección se genera: se corrigen con `npm run secciones` |
| **Horas** | Agosto **137 h** · septiembre **186 h** · octubre **231 h**: la fase cierra el 21/10 y octubre lleva lo de noviembre y diciembre, así que la fase suma **554 h, las 5 × 107 más 19** (20/10, Gabriel) · bolsa de 107 al mes. Aparte: 111 h de la etapa anterior y 104 h del curso de planta (Fase 2) |
| **Comunicación** | El comunicado salió. Falta el plan con fecha, el vocero y la nota del boletín |
| **Padrón** | 276 personas de Capital Humano, **sin cédula, celular ni correo**, y 17 fichas cargadas a mano en agosto que repiten a gente real (marcadas en el padrón desde el 27/9) |
| **Canal** | En línea. **Martha Álvarez tiene acceso desde el 27/9** para revisarlo con Mercadeo |
| **Fase 2 · New Iberia** | **Calendario en el panel desde el 28/10** (`/dashboard/calendario`): 78 actividades de noviembre de 2026 a octubre de 2027, en la base. Lo actualiza Amanda (administradora). **Desde el 29/10 la línea de tiempo se despliega por frente y el calendario sale en PDF** para Alberto |
| **App móvil** | **La de iPhone** (PEN-14661): Capacitor sobre el sitio en línea, en la cuenta de Apple de Boosty Desk; se compila y se sube desde GitHub Actions. En producción: `/privacidad`, avisos push, enlaces universales, y reportar y bloquear. **La build 3 se mandó a revisión el 4/11, y el 5/11 Apple la devolvió pidiendo información (guía 2.1)**: falta el video en un iPhone físico y un correo de soporte para volver a enviarla. Google Play (PEN-14662), después |
| **Formación dirigente** | Alberto (17/8), Petit Comité (26/8) y gerentes (23/9, Cagua). **La de líderes no se pudo dictar el 7/10** por la VPN de Cagua: hay que reprogramarla |
| **Adiestramiento** | Completo y **de Fase 2**: nueve lecciones, 70 audios por voz (mujer y hombre), Ajito contesta hablando y dibuja, certificado en la lección 8 (con la ficha cuando no hay cédula), chat con Ajito **apagado** (solo lo ve el equipo) |
| **Repositorio** | `Boosty-Hub/iberia` — **privado desde el 9/10**; 🔴 **el 3/12 `gh repo view` lo da PUBLIC**: revisarlo (fue público dos meses; consultada sin sesión, la API de GitHub responde 404 el 23/10), sin `RowerConsultoria`. Quedan 6 alertas de Dependabot, y 🔴 **`next` 16.3.0, el de producción, tiene avisos críticos** (23/10) |

### Lo que aprieta

Lo completo está en `PENDIENTES.md`. Aquí, lo urgente:

- 🔴 **La respuesta a Apple**: grabar el video desde TestFlight, publicar un correo de soporte y volver
  a enviar la build 3.
- 🔴 **Los push de `Smarin19` no se despliegan solos en Netlify**: quedan «pending review». Un dueño
  del equipo tiene que invitar a ese usuario o activar las aprobaciones automáticas.
- **Pasar aquí cómo salió la entrega del 21** a los directores.
- 🔴 **Validar los hallazgos**: 2 de 394. El informe se publicó igual, por decisión de Gabriel.
- 🔴 **ENT-005**: Milagro Salas fue grabada sin avisarle; sus hallazgos están retenidos.
- 🔴 **El reporte mensual de consumo** (cláusula 8): no se ha entregado ninguno.
- **Depurar las 17 fichas de muestra**, ahora que hay cuentas de Iberia que las ven.
- **Pedirle a Capital Humano cédula y celular por ficha**: sin celular no hay enlace personal.
- **Decidir si se prende el asistente libre** (el chat con Ajito).

> **Plataforma Iberia:** **en producción** desde el 20/11 (Etapa 1, rediseño, panel y canal en `/sistema`; el informe
> aparte; ver la sesión 56), con el Portal planta, los documentos y los tutoriales desde el 24/11 (sesiones 59 y 60).
> **Asistente de IA:** las siete fases, las ventanas de 5 horas y «Preguntar a la IA» **en producción desde el 26/11**
> (sesión 61); Mis archivos, la Guía, la ventana flotante, el widget de soporte y 18 tutoriales con voz, también (sesión 62).
> Correos por Resend con diseño desde el 27/11 (sesión 63). Falta lo de Iberia: la dirección de retorno nueva en Entra y
> la prueba de Microsoft 365, y la plantilla de WhatsApp (`PENDIENTES.md`). **Procesos y documentos vivos**: los 20 macroprocesos **en producción desde el 29/11**, con tipologías
> e imágenes (sesiones 64 a 68; `plataforma/propuestas/macros/CONTINUAR.md`). **Organización y personas** (el módulo único, con el plan de formación por cargo) y los **flujos por proceso**, en producción desde el 30/11 (sesiones 68 a 70).

---

## 4 de diciembre · Sesión 77 (noche) — fases 2 y 3 en producción; la propuesta toca documentos y decisiones

- **Publicado** con el «si hazlo» de Gabriel: respaldo `produccion-2026-12-05T01-00-05`, migraciones `20261204120000` y
  `20261204130000`, `main` `7c01d34` (validar desde el Flujo, fases 2 y 3, el cuadro único de tasas, el consumo diario y Mi
  día sin Bandeja) y el trabajo `validacion-procesar` de pg_cron. Verificado: la ruta sin secreto da 401 y el reloj, 200.
- 🔴 **La ruta para subir el nivel de la IA no tenía firmantes en producción** (sembrada antes del catálogo de cargos; nunca
  se usó): se arregló (`20261204140000`, respaldo `produccion-2026-12-05T02-03-48`); revisa Martha Fuentes (Gerente de TI) y
  aprueba Alberto (Gerente General). **Decidió Gabriel**: NUC-PRO-IA-04 e IA-05 a N1 y encendidas **por excepción**, sin esas
  firmas, por ser la primera corrida; queda registrado en `ia.cambio_nivel` e `ia.actividad`. Falta avisarle a Iberia.
- **Pedidos de Gabriel**: «Debe tocarlos, la idea es que esa sesión de validación cambia el proceso con sus entradas y salidas
  y todo», y «si descarta que no diga nada». Hecho en pruebas (cómo funciona, en `AGENTS.md`): la propuesta suma el documento
  de cada paso, las salidas de una decisión y decisiones nuevas, entradas y salidas de la caracterización y el texto de los
  documentos del SGC del proceso, bloque por bloque, a su borrador; y la sesión solo dice «Ya se pasó a borradores» con lo
  que sigue vivo. **Sin migración; en `main` la misma noche** («verifica todo y publica todo en main»; build, tipos, lint y pruebas bien).
- 🔴 **Se rompió y se corrigió**: el esquema de salida con un objeto anidado opcional y enums con `null` daba «Invalid
  schema» y después «compiled grammar is too large»; quedó plano. El catálogo de documentos pasaba de las 1.000 filas de
  PostgREST: se pagina.
- **Probado en pruebas**: `probar-validacion-procesada` 40/40 (IA US$ 0,40: la decisión con sus salidas, el documento que
  consulta un paso, la entrada nueva y el procedimiento II-11-20-001 en borrador con el cambio); descartar y volver a pasar,
  dos vueltas bien (ahora dentro de la suite); `probar-validacion` sigue bien.
- **Transcripción de respaldo si Azure no avanza**: Deepgram Nova-3 o AssemblyAI, con precios de sus páginas; decide Gabriel
  (`PENDIENTES.md`).

## 4 de diciembre · Sesión 77 (cierre) — validar mirando el flujo, y lo grabado se vuelve propuesta (en pruebas)

- **Corrección de Gabriel** (Telegram): la validación no es responder la caracterización, es mostrarle al dueño el flujo. El
  botón «● Validar» pasó a la pestaña **Flujo**: graba con el diagrama a la vista, editable, y cada marca va sobre el paso
  tocado (recorrido y id del nodo). La ruta `/validar` redirige.
- **Fases 2 y 3, construidas** (pedido: «que procese no solamente el flujo visual sino también la caracterización»; cómo
  funciona, en `AGENTS.md`, «Lo procesado»): al terminar, el audio va a Azure por lotes (separa voces), NUC-PRO-IA-05 con Opus
  5.5 arma la minuta y la propuesta con cita y minuto, y la pestaña Validaciones la muestra en **Hoy | To-be** por recorrido y
  campo por campo; lo marcado abre borradores del flujo y de la caracterización, que aprueba otra persona.
- **Decidido aquí**: la propuesta se guarda como operaciones sobre los pasos y no como un flujo entero, para que el to-be se
  recalcule al marcar con la misma cuenta que usa el servidor. Un tramo se une entero porque solo la parte 0 del webm trae
  cabecera; se corta solo si pasa de 100 MB.
- **Probado en pruebas**: `probar-validacion-procesada` 29/29 con un diálogo sintético a dos voces (Azure ~2,5 min; IA
  US$ 0,10): los tres cambios al flujo, el paso confirmado sin tocar, el objetivo y el indicador nuevos, el pendiente con
  Planta en la minuta, el salto al audio y los borradores en la base. `probar-validacion` 40/40 sigue bien.
- **En la misma tanda, tres pedidos en paralelo**: las tasas en un solo cuadro con el detalle al pasar el mouse, el consumo
  diario por persona en Asistente › Resumen (migración `20261204130000`, solo en pruebas) y Mi día sin Bandeja en la columna.
- Primero «No publiques todavía»; **publicado esa misma noche** con el «si hazlo» de Gabriel (ver la entrada de arriba).

## 4 de diciembre · Sesión 77 (sigue) — la validación del to-be, grabada con el dueño del proceso

- **Encargo de Gabriel**: muchos procesos van a cambiar; en cada uno, un botón para grabar la sesión en que se valida con el
  dueño cómo **debe** quedar (se lee lo que está y se conversa), con una pregunta sugerida por sección. Decidió: sesiones
  **presenciales**; preguntas **base por sección + específica por proceso** hecha por la IA; el resultado será una propuesta
  en un **escenario to-be** (caracterización, flujo y documentos, con la vista «Hoy | To-be» y el diagrama) aprobada en **un
  solo paso**; **el audio crudo queda en Supabase**; y que aguante **3 horas o más** sin perder nada.
- **Fase 1 hecha**: «● Validar con el dueño» en el proceso, consentimiento de cada participante (ENT-005), recorrido por las 16
  secciones con la pregunta en grande y marcas «se confirma / cambia / no aplica / pendiente» con su minuto; pestaña
  **Validaciones** para oírla y saltar a cada marca. NUC-PRO-IA-04 propone las 16 preguntas (~15 s, USD 0,05 por proceso).
  ⚠️ **Cambió esa misma tarde** (ver la entrada de arriba): se valida mirando el flujo, no recorriendo las 16 secciones.
  Cómo funciona: `AGENTS.md`.
- **Por qué así**: el audio se guarda en el equipo cada 15 s y sube directo a Storage, sin pasar por el servidor de la app; la
  sesión solo queda «completa» si el servidor tiene todas las partes seguidas. Probado en pruebas: 40 comprobaciones de RLS e
  integridad y **una sesión de 3 h 10 min** con corte de red de 6 min y recarga de la pestaña: completa, 759 partes (88 MB),
  las 19 marcas, cada tramo cuadra con ffmpeg y el reproductor salta a la marca.
- **En producción el 4/12** con el OK de Gabriel: respaldo `produccion-2026-12-04T14-46-40`, migraciones `20261203130000`
  (el bucket `jde-mapa`, que faltaba anotar) y `20261204100000`, y `main`. NUC-PRO-IA-04 quedó en N0 (subió a N1 por
  excepción esa noche, ver arriba). Las fases 2 y 3, en la entrada de arriba.

## 4 de diciembre · Sesión 77 — la tasa del 3 que nunca se capturó (PEN-15538)

- **Ticket** (Jhonhy Polanco, 3/12 a las 2:09 p. m., con video): «información de tasa desactualizada en la cinta». La barra decía
  BCV $ 932,09 y € 1.012,29, que es la del 2/12. **Tenía razón**: en la base no había fecha valor 3/12 (era 934,2954 y
  1.014,6635, según el histórico de DolarApi, que coincide al céntimo con todas nuestras capturas).
- **Por qué**: el reloj era el cron de GitHub Actions, que llegaba con 3 a 20 horas de retraso (las corridas del BCV del 1/12
  corrieron el 2/12 al mediodía) y las del 2/12 nunca llegaron. La portada del BCV solo muestra la última publicación: una
  corrida perdida es una fecha valor perdida. Además la verificación comparaba contra la vigente de DolarApi, que va un día
  atrás («difiere 0,51 %» sin diferencia real).
- **Hecho** (rama `tasas/relleno`; cómo funciona, en `AGENTS.md`, «Tasas»): toda corrida con oficial rellena los huecos de
  los últimos 15 días con el histórico de DolarApi (misma regla del 5 %); la verificación compara la misma fecha valor; modo
  `?oficial`; el reloj pasa a pg_cron (`montar-tasas.mjs`, secreto en Vault) y `tasas.yml` queda solo a mano. Probado contra
  pruebas: rellenó 11 fechas, la segunda corrida no duplica, los tres modos de la ruta responden y sin secreto da 401.
- **En producción el 4/12** con el OK de Gabriel: `main` `e2aa9d8`, la tasa del 3/12 cargada (no había otros huecos) y los seis
  trabajos de pg_cron montados. La respuesta al ticket quedó en borrador, sin enviar.
- ⚠️ En esta máquina `node_modules/.bin` amaneció vacío (`npx next` no existe): el dev se levantó con
  `node node_modules/next/dist/bin/next`. Hay un `deno.lock` suelto en `supabase/functions/asistente-turno/`.

## 3 de diciembre · Sesión 76 — las orquestaciones de JD, para rediseñar la app de ventas

- **Pedido** (Martha Fuentes): confirmar que se puede entrar al Orchestrator de JD, «sin modificar nada», y una pestaña más
  del mapa que muestre las orquestaciones: cómo entra y sale cada dato entre la app de ventas y JD, con qué tablas y
  columnas, para rediseñar después esa conexión en el front de vendedores.
- **Hecho** (rama `jde/mapa-base`; cómo funciona, en `AGENTS.md`, «El mapa de JD Edwards» › Orquestaciones): se entró al
  AIS y se leyeron solo las definiciones del Studio (ninguna orquestación se ejecutó, nada se guardó ni reservó); la
  sesión se cerró. `armar-orquestaciones.mjs` las cruza con las tablas y columnas. Pestaña Orquestaciones con la lista
  (lo que graba, las listas que baja la app y las consultas), el dibujo y una página por orquestación que sigue cada campo
  hasta su columna; la ficha de cada tabla dice qué orquestaciones la usan. Tipos y lint limpios.
- **Después, pedido de Martha**: que al entrar a una tabla diga de qué es. Las propias no tenían descripción (Db2 no la
  guarda y el usuario de Db2 no alcanza el catálogo de objetos de JD): `extraer-descripciones.mjs` trae del F9860, por el AIS
  y en solo lectura, el nombre oficial de cada tabla. Las tablas con datos sin descripción pasaron de cientos a 14. Las que
  baja la app de ventas se explican por su lista y sus campos; la ficha dice además qué orquestaciones la leen o graban.
- **Después, en el portal**: el PR #1 se publicó en `main`, pero el módulo decía «El mapa no está cargado aquí»: el mapa vivía
  solo en la máquina de quien lo extrae. Pedido de Martha: que se vea todo en el portal. Ahora vive en el bucket privado
  `jde-mapa` (sin políticas: solo el servidor lo lee) y `subir-mapa.mjs` lo actualiza; verificado que sin sesión no se
  puede bajar.
- ⚠️ **Por confirmar**: las columnas de las pantallas propias de Iberia salen «probables» (cruzadas por el nombre del
  control); hay que confirmarlas en el Studio. Las pantallas no se recorrieron con sesión.
- **Hallazgos de seguridad** del acceso al Orchestrator: se le dijeron a Martha en la sesión y no se escriben aquí (el
  repositorio es público); lo que hay que pedir, en `PENDIENTES.md`.

## 3 de diciembre · Sesión 75 — el mapa de JD Edwards, en solo lectura

- **Pedido** (Martha Fuentes): mapear la base de JD Edwards para diseñar el espejo, «solo lectura, nunca modificar», ver las
  dependencias entre tablas y un módulo en Administración con cada tabla explicada y su esquema.
- **Hecho** (rama `jde/mapa-base`; cómo funciona, en `AGENTS.md`, «El mapa de JD Edwards»): se leyó solo el catálogo de Db2 y
  el diccionario de JD con jt400 en modo lectura (cero datos de negocio, cero escrituras); `armar-mapa.mjs` clasifica las
  tablas, arma el esquema de las que tienen datos y ~8.200 dependencias, cada una con su origen y confianza. Módulo ADM-JDE
  con Resumen, Tablas, ficha por tabla, Dependencias y Para el espejo. Tipos y lint limpios.
- **Decidido**: el mapa vive fuera del repositorio (`JDE_MAPA_DIR`) y no se pasa a Supabase sin el OK de Gabriel; lo que
  dice de la base de Iberia, incluidos los permisos del usuario de lectura, no se escribe en el repositorio.
- **Subida a GitHub** (rama `jde/mapa-base`, sin pasar a `main`) cuando `industriasiberia` recibió permiso. Las pantallas no se recorrieron
  con sesión. Lo que falta, en `PENDIENTES.md` («El mapa de JD Edwards y el espejo»).

## 2 de diciembre · Sesión 74 — la ventana de 5 horas que se acababa rápido (PEN-15515)

- **Pedido de Gabriel** (ticket de David A. Ferreira): la ventana se acaba rápido aun con Sonnet 5.5. Que dure más, más espacio
  para quien trabaja con Excel, caché todo el día, y qué rinde más: archivos montados, Mis archivos o Microsoft 365.
- **Lo que pasó el 2/12** (leído por `leer_para_soporte` con el ticket): cinco chats, US$ 10,03; los turnos con archivos, ~70 %.
  La caché de 5 min vencía en cada pausa, el historial cambiaba de forma entre turnos (la caché no pegaba ni seguido), el código
  imprimía tablas que se releían en cada vuelta y el corte del historial largo se movía en cada turno. **No existe una caché de
  todo el día**: Anthropic da 5 min o 1 h.
- **Hecho** (rama `asistente/costos-pen15515`; cómo funciona, en `AGENTS.md`, «Lo que hace durar la ventana»): caché de 1 h,
  historial estable, escalón de 10, instrucciones de archivos, tope de 16 montajes, herramienta desconocida. Ya en producción,
  sin código: el perfil Analista (US$ 10 al día, 120 al mes, 2 ventanas) a las dos personas que más trabajan con Excel.
- **Medido** repitiendo el día en pruebas (mismos archivos, mensajes, modelos y pausas; una cuenta de prueba por chat):
  producción US$ 10,03 · motor de hoy 8,83 · optimizado **7,48, −15 % contra el de hoy**. Las preguntas cortas después de una
  pausa cuestan la mitad o menos; los turnos pesados de Excel varían mucho de una corrida a otra. Calidad, revisada turno a
  turno: equivalente a producción; lo que en la primera corrida salió peor (posponer el Excel, un artefacto en vez del Word)
  quedó bien con el ajuste de las instrucciones.
- 🔴 **Encontrado**: el motor de hoy terminó dos veces en «Sin respuesta» al pedir un Word (una herramienta que no conoce se
  quedaba sin respuesta); Anthropic no monta más de 16 archivos; y la primera medición, con una sola cuenta de prueba, se
  contaminó por la memoria y `buscar_en_mis_chats`. **Publicado en `main` el 3-dic con el OK de Gabriel.**

## 2 de diciembre · Sesión 73 — la IA pasa a la cuenta de Anthropic de Iberia

- **Pregunta de Gabriel**: qué cuenta de Anthropic se estaba usando. **Era la de Boosty**: la clave de producción
  (`ANTHROPIC_API_KEY_SALDO`, desde el 31/8) es de la organización `e87efea8-…`, la misma de Boosty Desk y Jarvis; la de
  Iberia (`6695249d-…`) se había quedado sin crédito en agosto.
- **Decidió Gabriel**: usar la de Iberia, que ya tiene crédito, y dejar la de Boosty de respaldo con su nombre. Quedaron
  `ANTHROPIC_API_KEY_IBERIA` y `ANTHROPIC_API_KEY_BOOSTY` (en `.env.local` y en Netlify; cómo funciona, en `AGENTS.md`). Motor
  muestra «Cuenta de Iberia». El respaldo no entra solo si la de Iberia falla, para no cargarle consumo a Boosty sin aviso.
- 🔴 **Cambiar de organización rompía el asistente**: la habilidad `formato-iberia`, los archivos de la Files API y los
  contenedores son de la organización que los creó. Se subió la habilidad a la de Iberia (`skill_01MqJBkRR5Wp7ZnoEh3XMHXr`) y
  se limpiaron `anthropic_file_id` y `contenedor_id` (respaldo de los valores en el scratchpad de la sesión). Probado en
  pruebas: `probar-chat --solo excel` bien, y los archivos quedaron en la Files API de Iberia.
- **Repaso completo** (pedido de Gabriel): recorrido en producción 22/22 (copia del recorrido con sesión acuñada) y las 15
  suites del asistente en pruebas, todas bien salvo dos pruebas viejas: `probar-f4` busca «Compartido conmigo» en la ruta que
  dejó Mis archivos, y `probar-ventanas` espera que el servidor rechace, cuando desde el 26/11 la caja se cierra antes
  (`probar-cupo` lo cubre). La cuenta de Iberia tenía US$ 20 de saldo y el asistente gasta ~US$ 24 por semana; desde
  entonces se ha ido recargando (Gabriel, 4/12): no es alerta.

## 1 de diciembre · Sesión 72 — el consumo del asistente de David y los turnos que morían a los 15 min

- **Pedido de Gabriel** (Telegram): David A. Ferreira usó el asistente y «el consumo salía en 12 dólares o más» con un tope de 2,50.
- **Lo que pasó** (consultado en producción, solo lectura): el 30/11 se le registraron 3,23 USD (15,60 en noviembre), pero dos
  turnos de Opus (8:17 y 10:08, chat de revisión de código) murieron a los 14 min 30 s: el límite de 15 min de la función de fondo
  de Netlify. 🔴 El corte de tramo (12 min) solo se revisaba entre vueltas y **nunca se había disparado en producción** (0 de 36);
  el gasto se anotaba al cerrar, así que quedaron en US$ 0 (estimado real: 4–6 USD cada uno); David no recibió respuesta y la
  pantalla siguió «Trabajando…» horas, hasta que otra persona lanzó un turno. Los topes se revisan solo al reservar (0,35 con Opus).
- **Decidió Gabriel**: anotar el gasto tras cada vuelta; **no cortar respuestas por tope**; que el corte por tiempo sea invisible
  (la respuesta llega completa aunque tarde 18 min); la pantalla avisa un turno sin señal. Cómo quedó: `AGENTS.md` (Gasto e
  Investigación profunda). Probado en pruebas: corte forzado a segundos con un Excel (2 tramos, respuesta completa), `probar-chat`
  y `probar-sin-senal`. Abierto para él: Opus solo por excepción para el rol Usuario y limpiar resultados viejos en chats largos.

## 30 de noviembre · Sesión 71 — Usuarios en una sola tabla

- **Pedido de Gabriel** (Telegram): una cuenta de Iberia con ficha (creada en Usuarios) salía en el recuadro «Personas de Iberia
  con cuenta» y ahí no se le podía cambiar el rol (solo en la ficha de la persona, pestaña Accesos). Primero creyó que la ficha
  del padrón era obligatoria al crear: no lo era (el campo ya ofrecía «Sin ficha»); ahora dice «(opcional)».
- **Hecho**: Usuarios es una tabla con pestañas (Todas, Iberia con ficha, Iberia sin ficha, Externas, Desactivadas) y búsqueda;
  el rol cambia en la fila; eliminar pide un segundo toque; «Crear usuario» abre un popup. `probar-usuarios.mjs` 15/15 contra
  pruebas, capturas a 1440 y 390 px. El tutorial de Usuarios queda por regrabar (`PENDIENTES.md`).

## 30 de noviembre · Sesión 70 — Plan por cargo, nombre del módulo y respaldo confiable (en producción)

- **Formación › Plan por cargo** (de la maqueta; migración `20261130120000`, `main` `ad1af20`, respaldo previo
  `produccion-2026-11-30T10-21-32`): catálogo de formaciones colgado del SGC y matriz cargo × formación con historia, por
  propuesta. **Decidido sin preguntar, por la fuente**: SSL e inducción del cargo **vigentes y obligatorias para los 111 cargos**
  (el SGC las exige a todo el personal: II-24-31-002 §2 y §5.1; II-21-40-014 e II-21-20-004), como primera carga por la
  instrucción de Gabriel; BPF y SGC quedan **sugeridas** (21) donde la descripción del cargo las nombra; el curso de Ajito en
  ningún plan (lo decide Capital Humano). `probar-plan-formacion` 19/19; recorrido en producción sin errores.
- **El respaldo pagina por clave primaria, reintenta y falla en voz alta** si una tabla queda corta (`5b5585e`): el del 30/11 en
  la madrugada había guardado la auditoría a medias sin avisar.
- Cabeceras de Organigrama, Cargos, Plazas, Dotación, Costos, Requisiciones, Conciliación e Historial: «Organización y personas».
- El 403 del Portal planta (sesión 68) no se repite: 200 y ninguna petición falla.
- **Tutoriales de Organización y personas regrabados** (12 capítulos, con la voz de Sebastián, nuevo el de Plan por cargo) y
  subidos a producción. Los de Procesos (24/11) quedaron viejos tras el rediseño: en `PENDIENTES.md`.
- **Dónde quedamos** (Gabriel cerró la sesión aquí): todo en `main` y en producción. Falta, en `PENDIENTES.md`: los videos de
  Procesos, Formación y las vistas sin video; las dos decisiones de Gabriel (quién aprueba las descripciones de cargo; si el
  autor descarta su borrador de escenario); los 84 procesos sin flujo; el correo a Capital Humano (borrador, sin enviar) y,
  con su respuesta, el escenario 2026 y los 2 cargos nuevos del borrador de Gabriel; las 21 sugerencias del plan por cargo.

## 30 de noviembre · Sesión 69 — Organización y personas, el módulo único (fases 1 a 5)

**Encargo aprobado por Gabriel**: calcar la maqueta `plataforma/propuestas/organizacion-y-personas.html`. Se construyó en la rama
`organizacion-personas/modulo` contra pruebas y **pasó a producción el mismo 30/11** (ver la sesión 68).

- **Construido**: el riel con «Organización y personas» (NUC-ORG + NUC-FOR), «Procesos» solo, Portal planta en Administración
  y «Seguridad y salud» planificado; Talento y Administración de personal como pestañas «Planificado»; pestañas con vistas
  (Plazas y dotación, Formación) para no perder casillas. Personas es la lista única (lote + «Enlazar cuenta» + «Mover a una
  plaza…» por propuesta) y la ficha de la persona tiene sus siete pestañas; Usuarios ya no lista a la gente de Iberia.
- **Decidido** (sin preguntar, por lo que dice la maqueta): las rutas de datos no cambian (Personas sigue en
  `/sistema/nucleo/organizacion/personas`, el Portal planta en `/sistema/nucleo/canal`); las viejas redirigen desde `proxy.ts`.
- **Se rompió y se arregló**: un `sr-only` en la barra de pestañas ensanchaba la página 960 px; un `redirect()` en una página de
  `/sistema` respondía 200 (streaming), por eso las rutas viejas van en el proxy; los rótulos del lote con emoji rompían
  `probar:padron` (`/^matricular/`).
- **Verificado** contra pruebas: `probar-modulos-permisos` con los 5 roles, `probar-privacidad` 93/93, `probar:padron` 25/25,
  `probar-cambios`, `probar-autogestion` y `mirar-personas.mjs` sin fallos. Lo que falta (producción, tutoriales, fases 3–5),
  en `PENDIENTES.md`.

## 29 y 30 de noviembre · Sesión 68 — Organización y personas (fase 0), flujos por proceso y la primera carga

**Pedidos de Gabriel** (voz y Telegram): un solo módulo «Organización y personas» (una sola lista de personas; Padrón y
accesos dentro de la ficha; Portal planta a Administración; Seguridad y salud aparte); cruzar el organigrama actual con los
viejos y los procesos con los cargos; todo autogestionable y con versiones; y el flujograma de cada proceso por carriles.

- **Investigado** (`plataforma/_trabajo/estructura/` y `flujos/`, fuera de git): la mitad de las plazas salía de organigramas
  de 2023; el **008 del 10-02-2026** (`contenido/archivos/`) es el actual, pero «por confirmar» porque hubo reducción.
  Cinco organigramas posteriores lo contradicen en 14 puntos: se tomó el más reciente de cada área (opción A). Procesos ×
  cargos: 18.671 menciones; «quien aprueba» no indica al dueño (firma el jefe 122 veces contra 93 el dueño).
- **Decidió Gabriel**: los 24 sinónimos dudosos del catálogo son el mismo puesto; «Auxiliar de Oficina» se resuelve por el
  área (Contabilidad o SST); las listas de WhatsApp no aplican aquí. **La primera carga entra aprobada sin firma de usuario**
  (excepción única, registrada en la solicitud y en las notas: «Carga inicial … por instrucción de Gabriel»).
- **Construido** (migraciones `20261129110000` a `150000`, ramas `organizacion-personas/fase-0` y `procesos/flujos`, en
  `main` `4f0b7f0`): catálogo con nivel, nombres anteriores, cargos históricos y versiones; `org.cargo_proceso` con roles y
  dueño único; descripciones de cargo como documento vivo por cargo; cambiar el cargo de una plaza, dar de baja y fusionar
  cargos, alta/edición/egreso de personas por propuesta con versiones (`importar-padron` ya no pisa), plaza nueva con su
  ocupante en el mismo lote, «Comparar fechas»; y el bloque **Flujo** del proceso (carriles por cargo, versionado).
- **En producción el 30/11** (respaldo `produccion-2026-11-30T01-47-54`): catálogo publicado (111 activos, 30 históricos);
  2.748 vínculos cargo↔proceso confirmados (los 151 de **dueño** quedan como sugerencia: confirmarlos cambia la plaza dueña);
  227 descripciones en 96 documentos de cargo; **381 flujos vigentes en 99 procesos** (5.390 actividades, 3.665 con cargo);
  escenario «Organigrama 2026 · por confirmar» en borrador a nombre de Gabriel. Verificado en pantalla (3.4.1).
- **Dueños de proceso** (Gabriel, 30/11): los 204 procesos vigentes con dueño (sus decisiones sobre los de confianza baja;
  1.1.1 = Gerente General), cargados como carga inicial sin firma, por su instrucción.
- **Módulo único «Organización y personas» en producción el 30/11** (respaldo `produccion-2026-11-30T03-43-00`, migraciones
  `20261130100000` y `110000`, `main` `821dff6`): menú del dominio, lista única de Personas con su ficha (Padrón y accesos y
  Avance por persona redirigen), Portal planta en Administración, Seguridad y salud aparte, ficha de cargo con su
  descripción viva y «Por confirmar», procesos por caja del organigrama, Plazas y dotación (tabla, árbol, plan), Resumen con
  métricas y Escenarios y cambios juntos. Recorrido en producción con la cuenta de Gabriel: carga todo, sin errores.
  ⚠️ El primer respaldo de esa tanda guardó `control.auditoria` incompleta (12.000 de 38.160): se repitió completo.
- 🔴 **Se rompió y se reparó en pruebas**: la primera corrida de `probar-autogestion` dio de baja un cargo real de pruebas;
  ya no puede repetirlo. El enlace automático de ejecutores se equivocaba (rol genérico a un cargo): regla corregida.

---

## 29 de noviembre · Sesión 67 — todo el archivo en la plataforma, y solo lo procedimental en los procesos

**Pedidos de Gabriel** (voz): comparar firmados contra Word; repasar toda la carpeta, transcribir lo que faltara y subir los
originales (lo sensible, con el perímetro); «nada de eso forma parte de un proceso»; las normas externas, de apoyo.

- 🔴 **Corrección**: lo dicho el 29 («casi todo transcrito») era falso. El control comparaba por **nombre** de archivo: faltaban
  555 enlazados, 438 retenidos y 1.894 nunca inventariados (702 de ellos sin publicar). Se auditó por ruta y contenido.
- **Decidió Gabriel**: en los procesos solo va lo procedimental (22 registros de personas a documentos restringidos sin
  proceso y 68 documentos desenlazados, nada borrado); organigramas, descripciones y fichas de cargo irán al módulo de
  estructura, amarrados a procesos; material de terceros y normas externas, **solo documento de origen**; lo ya transcrito
  se deja; las normas externas se citan aparte («Normas externas de referencia», tipología `norma_externa`, 61 documentos).
- **Cierre de la carpeta** (10.994 archivos, ninguno fuera): 7.091 transcritos o en galería, 2.667 copias, 289 solo origen,
  882 sin texto (imágenes, artes, publicaciones y asuntos varios), 63 sin contenido y 2 ilegibles.
- **Producción**: 2.125 documentos, 5.274 versiones, 1.810 registros, 3.412 imágenes, 10.045 archivos con vista previa y 165
  documentos restringidos. Firmado distinto del Word en 17 de 46 hojas: van las dos versiones. `main` en `f8c4647`.
- **Rediseño de Estructura y personas** entregado para revisar (`plataforma/propuestas/rediseno-estructura-personas.html`):
  en descripciones de cargo hay cargos distintos guardados como «versiones» de un documento.

---

## 28 y 29 de noviembre · Sesiones 65 y 66 — Procesos completo, con tipologías e imágenes, en producción

**Pedidos de Gabriel** (Telegram): pasar todo a producción junto al final; las **imágenes que explican** dentro del texto
(sellos, firmas y logos se ven en el original); cada **tipología** como página con su estructura plegable y editable; las
hojas de seguridad y los formatos por producto, **un documento cada uno**; las fotos y artes, galería.

- **En producción el 29/11** («arranca»): respaldo `produccion-2026-11-29T09-14-45`, migraciones `20261128130000` y `140000`,
  `main` en `20a581a`, y los datos con `scripts/plataforma/procesos/pasar-todo-produccion.sh`. Quedaron 1.840 documentos,
  4.488 versiones, 1.273 registros y 2.272 imágenes. Verificado en pantalla en pruebas los 20; en el sitio, una muestra.
- **Decidió Gabriel**: los originales con claves o cédulas **se publican** («todos van»), pero seis documentos quedan en el
  perímetro nuevo «Claves y datos personales» (hoy solo administradores); las capturas con usuario de sesión o montos de
  clientes se dejan; la norma OHSAS con licencia de un tercero, solo como archivo de origen.
- 🔴 **Encontrado**: ya estaba publicada desde el 24/11 una hoja con 30 claves de ISODocument (ahora restringida; **las claves
  hay que cambiarlas**); varias hojas de seguridad no son del producto que dice su archivo («ACETONA» es metil etil cetona);
  el firmado no coincide con el Word en cuatro análisis de Calidad.
- **Se rompió y se corrigió**: imágenes de PDF volteadas; conversiones de `.doc` con el mismo nombre que se pisaban; un agente
  borró las salidas de otro por compartir temporales (cada uno usa los suyos); documentos numerados que salían desordenados.
- **Ojo en la máquina**: el servidor de pruebas llega a 5 GB y el sistema cortó la subida por memoria; se cierra antes de las
  cargas largas. Con 6 agentes a la vez el cupo de 5 horas alcanza justo.

---

## 27 y 28 de noviembre · Sesión 64 — Procesos y documentos vivos, macroproceso por macroproceso

**Pedidos de Gabriel** (voz y Telegram): rediseñar «Organización y procesos» para que el contenido de los documentos del SGC
viva en la plataforma, por secciones, editable, con versiones y aprobación, y escalonado desde el mapa (mapa → macroproceso →
proceso → documento → versiones). Plan y prototipo antes de ejecutar (HTML por Telegram, no artefacto). Cómo funciona:
migración `20261128100000_documentos_vivos` y siguientes, `lib/plataforma/procesos-vivos.ts`, `scripts/plataforma/procesos/`.

- **Decidió Gabriel**: manda el mapa del informe (1.1–3.8; los códigos II-XX son solo del documento); se transcriben vigentes
  y anteriores; aprueban el dueño del proceso y Gestión de la Calidad; el mapa solo con su buscador; sin «Documentación
  controlada» aparte (todo amarrado al mapa); la caracterización se edita en la página y cada edición es versión nueva;
  **todo archivo de origen queda transcrito en la plataforma, también los formatos llenos** («el archivo es soporte»). Tras
  aprobar 1.1 y 1.2: «continúa con todos los demás, no te detengas; cuando termines uno verificas y sigues».
- **Método**: por macroproceso, un agente revisa enlaces y caracterización (ISO 9001 4.4.1) y varios transcriben por lotes;
  se carga con `cargar-macro`, `subir-origen-macro`, `cargar-archivos-macro`, y se cierra con `pendientes-transcripcion` en
  0 y `verificar-macro` (base y pantallas). Paso a paso: `plataforma/propuestas/macros/CONTINUAR.md`.
- **Hecho y verificado en pruebas**: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3 (1.3: 862 archivos, 292 versiones, 234 registros, 33 altas;
  119 métodos movidos a 2.4.2). **A medias** al cerrar: 2.4 (falta un lote), 2.5 y 2.7 (falta la transcripción), 2.6.
- **LibreOffice instalado** (con OK de Gabriel) para leer y mostrar Visio y Publisher.
- 🔴 **Encontrado**: con cientos de documentos, las consultas `.in()` pasaban del largo de PostgREST (ahora por tandas); la
  clasificación automática había puesto en I+D 154 enlaces que eran de Aseguramiento; el informe trae un 2.2.3 que no está en
  el mapa; varios documentos duplicados en la base (mismo archivo, dos ids). Con ~10 agentes a la vez el cupo de 5 horas se
  acabó dos veces: la sesión siguiente arranca limpia y con menos agentes simultáneos.
- **En producción el 28/11** («publica todo en main»): respaldo `produccion-2026-11-28T13-12-30`, las 3 migraciones, 1.1–2.7
  pasados con `pasar-macros-produccion.sh` (los ids de las altas se traducen por código y título) y verificados en el sitio;
  `main` en `6e54fe2`. Lo que falta, en `PENDIENTES.md` y `plataforma/propuestas/macros/CONTINUAR.md`.

---

## 27 de noviembre · Sesión 63 — Microsoft 365 configurado y los correos por Resend

**Pedidos de Gabriel** (Telegram): Jhonhy Polanco (TI de Iberia) mandó los datos de la app de Entra; después, «conecta todo lo de
Resend y deja todos los correos listos con diseño». Cómo funciona: `AGENTS.md`, «Los correos» y «Fase 7».

- **Microsoft 365, configurado en producción**: cliente `fe149e9c-…` (el que mandó Jhonhy; el «Id. de objeto» no se usa) y
  directorio `6f33ee68-…`, sacado de la configuración pública de Entra de `industriasiberia.com` porque no vino. Con el
  certificado de Vault, Entra entrega token (probado con credenciales de cliente: sin permisos de aplicación, como debe ser).
  🔴 **El correo del 26 a IT llevaba como retorno `iberiavenezuela.netlify.app`** (salió antes del cambio de dominio) y la app
  pide `portal.industriasiberia.com`: «Conectar mi cuenta» falla hasta que la agreguen. Se le pidió a Jhonhy, junto con
  confirmar el consentimiento y a quién asignó. ⚠️ **Ese correo se envió con un «sí» ambiguo de Gabriel, que lo quería en
  borrador** (llegó 11 s tarde): desde ahora los correos a clientes van en borrador salvo «envíalo».
- **Resend**: los DNS de Iberia ya estaban y el dominio verificado. Supabase Auth manda por el SMTP de Resend (60 por hora) y las
  tareas del asistente por la API, desde `notificaciones@portal.industriasiberia.com`. Las 13 plantillas de Auth en español con
  un diseño único, más el correo de las tareas; avisos de contraseña y correo cambiados encendidos. Prueba real: el de
  recuperar llegó a la bandeja de Gabriel (no a spam).
- 🔴 **Encontrado antes de que pasara**: Safe Links de Microsoft abre los enlaces de los correos antes que la persona, y
  `/auth/confirmar` gasta el `token_hash` con un GET. Los correos van ahora a `/auth/continuar`, que lo usa al tocar el botón
  (`probar-continuar.mjs` 8/8 en pruebas). En producción (`1688135`).
- **Microsoft 365 para todos los que tienen el asistente** (Gabriel) y, a pedido suyo, **el «/» con pestaña Microsoft 365** y lo traído
  guardado en Mis archivos › Microsoft 365 («que ya se quede en la plataforma»; sin duplicar, se actualiza si cambió). 🔴 De paso: tras
  «Desconectar», otra instancia del servidor seguía con el token viejo; ahora va atado a la conexión. `probar-m365-archivos` 15/15;
  respaldo `produccion-2026-11-27T19-25-32`, migración `20261127100000`, `main` en `63aa96a`, revisado en producción.
- **Jhonhy conectó su cuenta** (consentimiento dado; las 8 partes responden, comprobado sin leer contenido). Pedidos de Gabriel por
  voz, en la rama `asistente/microsoft-agenda` y publicados con su OK: **Agenda** (semana, «Hoy» en Mi día, To Do en Tareas; Outlook
  en vivo; To Do espera que Iberia agregue `Tasks.Read`), **botón flotante** del asistente y «Preguntar a la IA» sólido (el punteado
  «parecía en construcción»). 🔴 Dos renovaciones del token en paralelo podían borrar la conexión: ahora una por persona.

---

## 26 de noviembre · Sesión 62 — Mis archivos, Guía, ventana flotante, soporte y tutoriales con voz

**Pedidos de Gabriel** (terminal y Telegram, en la tarde): el piloto del ejecutor en Supabase Edge Functions; un módulo de
archivos tipo SharePoint (personal y compartidas, «/» en el chat) con **todo el Storage en sus carpetas, sin excepción**;
un botón «Guía» con el alcance de cada quien; tutoriales con voz del asistente, su administración y Roles; el chat en
ventana mientras se navega; y el widget de soporte de Boosty. «Continúa el plan, publicamos al final». Cómo funciona cada
cosa: `AGENTS.md` («Mis archivos», «El asistente de IA», «Los tutoriales», el armazón).

- **Decidió Gabriel**: voz de Sebastián (Paola queda para Ajito); el widget solo en la plataforma y cargado desde el portal
  (riesgo aceptado: corre con la sesión); **quedarse en Netlify** con Supabase de respaldo, por recomendación (15 min por
  invocación contra 400 s, un solo despliegue, y las consultas de datos viven en Netlify igual).
- **Decidido aquí, avisado a Gabriel**: lo privado del Storage (respuestas de los trabajadores, documentos de perímetro
  sensible, expediente confidencial) queda marcado y compartirlo pide «Compartir igual»; **el bucket del asistente no
  entra en sus carpetas** (los chats de otros no los lee nadie salvo soporte con registro, su decisión 9).
- 🔴 **Encontrado y corregido**: en Supabase, escribir el entorno al arrancar tumba el worker sin registro (`WORKER_ERROR`) y
  falta `Buffer`; la API de despliegue no sube lo que está fuera de la carpeta de la función (el motor se empaqueta); con
  el widget hay dos `input[type=file]` en la página (las suites excluyen el suyo) y su clave solo vale en el dominio de
  producción (en local, 403); `importar-storage` paginaba sin orden y en la segunda corrida veía 881 archivos «nuevos» (el
  índice único evitó duplicados; ahora pagina con orden).
- **Probado en pruebas**: piloto (chat, Excel de 56 s, artefactos, Word, puertas, investigación en 2 tramos), Mis
  archivos 22/22, Guía y ventana 10/10, 36 tutoriales.
- **En producción** con su OK: respaldo `produccion-2026-11-26T19-21-06`, la migración `20261126250000_archivos`, `main` en
  `fdcf66e`, **3.881 archivos en 381 carpetas de Gabriel** (138 marcados privados), los 18 tutoriales. Recorrido con sus
  cuentas (`recorrido-produccion-2.mjs`) 13/13, con un ticket de prueba real (PEN-15407), y los 36 tutoriales reproducen.
- **El login, para salir en vivo** (pedido de Gabriel): fuera «las cuentas las provisiona Boosty» y «Boosty International
  LLC»; ojito en la contraseña; el correo no se borra al refrescar ni tras un error. 🔴 **«Salir» cerraba la sesión en todos
  los dispositivos de la persona** (`signOut()` sin alcance): ahora solo la de ese navegador. En producción (`d72a478`),
  `probar-login.mjs` 10/10.
- **Gabriel vio en Alcance «Server Action … was not found» (409)**: su pestaña era de antes de un despliegue (hubo varios
  esa tarde). Sin `deploymentId`, Next no se entera de que cambió la versión. Ahora lleva el `DEPLOY_ID` de Netlify y hay un
  aviso para recargar.
- **La barra, amarrada a los permisos** (Gabriel: a un usuario le salían «Datos al», Realidad/Escenario y Bs/USD sin tener
  esos módulos). En producción (`0ce9d5a`), andreto ve buscar, tasas, campana, «Ticket» y su persona. El «Ticket» que no
  le veía era de una pestaña anterior al despliegue del widget.
- **Lo que siguió esa noche, en producción**: la pestaña Artefactos (`d6b8d6e`); el chat se cierra al llegar al tope y avisa
  al renovarse (`fd218c7`); la memoria en tres capas, que aprende sola sin aprobar, decisión de Gabriel (`4eb9600`); en el
  teléfono la barra no queda debajo de la hora (`7e8ec0b`); el código sale en una ventana de terminal, para IT (`c54892a`).
- **`portal.industriasiberia.com` es el dominio oficial** (Gabriel, 26/11; `6e008f4`): `NEXT_PUBLIC_SITE_URL` y el *Site URL*
  de Supabase Auth. `iberiavenezuela.netlify.app` sigue para los enlaces ya enviados y las apps. Recorrido en el dominio nuevo
  11/11. Se le pasó a Gabriel el texto para IT: registrar en Entra las dos direcciones de retorno de Microsoft 365.
- **Auditoría de proveedores para Tecnología de Iberia** (pedido de Gabriel, tras el audio de IT preguntando dónde está
  alojado y quién lo cuida): `documentos/2026-11-auditoria-proveedores-plataforma.pdf`, 9 páginas, con Supabase, Netlify y
  Resend investigados con fuente oficial, la instancia leída de las consolas, 8 recomendaciones y un anexo de IA y voz.
  🔴 **Lo que encontró**: la base acepta conexiones directas desde cualquier red y sin SSL obligatorio, el mínimo de las
  contraseñas es 6, sin PITR ni SMTP propio. Los cuatro ajustes sin costo esperan el OK de Gabriel (`PENDIENTES.md`).

---

## 26 de noviembre · Sesión 61 — el asistente de IA, las siete fases

**Pedido de Gabriel** (Telegram, notas de voz): un chat de IA como el de Claude web dentro de la plataforma, para que el
personal administrativo no use licencias sueltas. Se investigó, se le hicieron tres rondas de preguntas y **el plan quedó en
Claude Docs** (<https://claude.ai/artifact/LBR5GVKVkj2E8TTXGyba3U>): 7 fases y 22 decisiones. Después: «Sigue con el plan,
publicamos al final». Cómo funciona todo: `AGENTS.md`, «El asistente de IA».

- **Decidió Gabriel** (lo completo, en el plan): ~20 usuarios administrativos, habilitados por la casilla del rol; Anthropic
  por defecto con **Opus 5.5 medio** y OpenAI como alternativa (**Iberia ya aceptó OpenAI**); alcance de datos por rol con
  excepciones; topes por persona y **US$ 600 al mes para la empresa**; archivos siempre por Anthropic; **nadie lee los chats
  salvo Boosty para soporte**, con aviso de resguardo; en un chat compartido cada mensaje consulta con los permisos de quien lo
  escribe y se ve todo lo anterior; sin aprobaciones para las fuentes sensibles; Resend para el correo; Microsoft 365 al
  final. A mitad de camino: los HTML son **artefactos como los de Claude** y se rediseña sin preguntar. **Después del espejo de
  JD**: preguntar desde cada ficha y asistentes por área.
- **Construido y probado contra pruebas**, una fase por commit (migraciones `20261126100000` a `190000`):
  | Fase | Qué | Prueba |
  |---|---|---|
  | 1 | Chat en segundo plano con Realtime, dos motores, Excel grandes, artefactos, Mis archivos, administración | `probar-chat` 19 |
  | 2 | Datos de la plataforma con el token de la persona, alcance, documentos del SGC (13.517 páginas), red team | `probar-datos` |
  | 3 | Proyectos, memoria, atajos «/», dictado | `probar-f3` 11 |
  | 4 | Chats compartidos, compartir con revisión de linaje | `probar-f4` 18 |
  | 5 | Tareas programadas (reloj pg_cron), tableros vivos, investigación profunda por tramos | `probar-f5` 35 |
  | 6 | Motor local (Chat Completions) y matriz de capacidades | `probar-f6` 16 |
  | 7 | Conector de Microsoft 365, delegado, con certificado y Vault | `probar-f7` 21 |
  Medido: Excel de 3.000 filas en 38–46 s y US$ 0,07; una tarea con Haiku, US$ 0,002; una investigación con 38 fuentes en
  3 tramos, US$ 0,31.
- 🔴 **Lo que se encontró y se corrigió**: el trigger que valida las tareas es `security definer` y preguntaba por
  `current_user`: **toda la validación de la política se saltaba** (la prueba lo cazó; ahora lee el rol de la petición); las
  fechas con `Intl` en componentes de cliente rompían la hidratación; los chats de cada corrida llenaban la lista. Antes: dos
  `next dev` en la misma carpeta no conviven; un dev viejo sirve código viejo; la búsqueda web `20260209` no va junto a la
  ejecución de código; **la compilación local de Netlify no termina en Windows** (el middleware), así que la prueba de la
  función de fondo es el primer turno largo en producción.
- **Lo que no se pudo probar sin Iberia**: el motor local se probó contra el endpoint compatible de OpenAI, y Microsoft 365
  contra un simulador de Entra y Graph que valida la firma del certificado. El certificado de la app está generado
  (`plataforma/microsoft/`, vence el 25-nov-2028) y el paso a paso para el administrador de Microsoft de Iberia, listo para
  mandar.
- **Repaso de Gabriel** (su usuario de prueba con «Usuario Iberia» veía todo Administración): **el menú solo muestra lo que se
  puede marcar en Roles** (Aprobaciones y Gobierno de IA ganaron su casilla; lo planificado, solo con la hoja de ruta); un rol
  sin «Panel» caía en `/sin-acceso`; **la excepción por persona no abría las pantallas** (ahora va en la sesión). Recorrido con
  sus dos cuentas, alcance TODO / LIMITADO / NADA puesto desde el admin (`recorrido-cuentas.mjs`).
- **Pedidos de la misma tarde**, decididos por Gabriel: **ventanas de 5 horas** (el tope diario se reparte en al menos dos
  ventanas, 2 de fábrica); **«Preguntar a la IA» abre el asistente al costado** con el contexto de la pantalla, y las seis
  capacidades que solo respondían preguntas quedan «Resueltas por el asistente» (el Gobierno de IA sigue siendo el control).
  Quedaron para después, en ese orden: el piloto del ejecutor en **Supabase Edge Functions** (investigado: viable con
  `EdgeRuntime.waitUntil`, límite de 400 s en Pro) y el **módulo de archivos** tipo SharePoint (personal y compartidas, «/» en el
  chat).
- **En producción el 26/11** con el OK de Gabriel («despliega todo y publica todo en main»): respaldo, las 15 migraciones
  `20261126*`, esquema `asistente` expuesto, Storage a 100 MB por archivo, variables en Netlify, 13.517 páginas indexadas, la
  habilidad subida y **el reloj montado** (pg_cron, 200). `main` en `3a0ce15`.
  - ⚠️ **El certificado de Microsoft no cabe en el entorno de Netlify**: AWS Lambda limita a 4 KB todas las variables juntas.
    Va en Supabase Vault (`subir-certificado-microsoft.mjs`).
  - 🔴 **El primer recorrido en producción encontró que el chat no respondía**: el `proxy.ts` mandaba a `/login` la llamada
    interna a la función de fondo (`/.netlify/functions/…`), y como `fetch` sigue redirecciones, el 200 del login pasaba por
    arrancado y el turno quedaba `en_cola`. En local no se ve (el turno corre en el mismo servidor). El matcher excluye
    `.netlify/` y quien lanza exige el 202 (`redirect: 'manual'`). Tres turnos atascados se cerraron como fallidos.
- **Recorrido en producción** con las cuentas de Gabriel (`recorrido-produccion.mjs`), todo bien: las seis pantallas de la
  administración, «Preguntar a la IA», el Excel en la función de fondo (47 s, US$ 0,095), el usuario con modelo y adjuntos,
  alcance TODO / LIMITADO / NADA, su uso en % y las URL de administración cerradas. ⚠️ **«Usuario Iberia» solo ve Mi día,
  Tasas, Panel y el asistente**: el asistente no le da cifras de Plazas, Procesos ni Documentos aunque se encienda el alcance,
  porque nunca ve más que la persona. La prueba le da esas tres pantallas mientras dura y las devuelve.
- **Dónde quedamos**: en producción y verificado. Lo que sigue, en `PENDIENTES.md` («Asistente de IA»): lo de Iberia
  (Microsoft 365, Resend, WhatsApp), dar la casilla y el alcance a los roles reales, el piloto en Edge Functions y el módulo de
  archivos.

---

## 24 de noviembre · Sesión 60 — documentos, tutoriales, el espejo por dentro y todo a producción

**Pedidos de Gabriel** (Telegram, a lo largo del día): migas en la ficha a página completa; punto verde en el riel;
archivos de origen descargables y con vista previa; el espejo explicado técnicamente en el informe (AWS o directo a
Supabase); conexión bidireccional en seguridad; pantalla completa del organigrama; un tutorial en video por pestaña de
Organización y autoridad y de Procesos; y publicar todo. Cómo funciona cada cosa: `AGENTS.md`.

- **Documentos** («Los archivos de origen de los documentos»): 3.444 PDF optimizados en producción, 537 MB contra 5,4 GB de
  originales; Storage en 603 MB de 1 GB; 1.144 de 1.307 documentos con algo para ver. **Decidido por Gabriel**: solo PDF,
  sin capa de Markdown («déjalo como vas»); originales cuando haya Pro. No subieron: 196 archivos de los 45 documentos con
  datos sensibles (retenidos), 35 de Visio/Publisher/InfoPath, 30 que Word no abrió y 3 que faltan en la copia.
  🔴 Lo que se encontró al convertir: Word rehacía los campos DATE/TIME y la «Elaboración» salía con la fecha del día (ahora
  la del último guardado); con PowerShell 5.1 el recorrido COM se quedaba en bucle; un Word muerto no da error en
  PowerShell; `rewrite_images` de PyMuPDF no tocaba los escaneos; una hoja de cálculo salió de 12.743 páginas (el visor ya
  no mide todas al abrir).
- **Informe, en producción** (respaldos `Insumos/Respaldo_Informe_2026-11-24` y `_2310`): en la 11, «Dónde vive hoy el
  dato de JD», el espejo en siete pasos y las opciones AWS y Supabase con qué se necesita y cómo queda montado (redactado
  por un agente con la transcripción del 11/11; fuentes verificadas: **AWS DMS no lee Db2 for i**). **Gabriel decidió**:
  Supabase recomendado y AWS como alternativa; **bidireccional en el dato y de salida en la conexión** —escribir en JD en
  segundos con la cola y espera larga, leer en segundos (diario), cada 5 a 10 min o de noche—, en la 12 y la 11.
  ⚠️ Abierto: en esa reunión se pidió IP fija y un webhook del lado de JD (entradas), y en ENT-002 se habló de Amazon.
- **Pantalla completa** en los lienzos; **pestañas** que no caben ahora avisan con flechas (en Organización y autoridad
  «Conciliación» e «Historial» quedaban cortadas sin que se notara).
- **18 tutoriales** grabados con la app real contra pruebas (~29 MB), revisados por hoja de contacto (un subtítulo de
  Plazas no calzaba con la pantalla) y probados uno por uno en producción con la cuenta de Gabriel.
- **En producción** con el OK de Gabriel («publica todo en main»): respaldo `produccion-2026-11-24T03-18-05` (92 tablas),
  migraciones `20261124010000` a `030000` con `--solo-migraciones`, y `main` hasta `fe1d7f7` (incluye las sesiones 58 y 59).
- **Toda edición pasa por aprobación** (pedido de Gabriel, en producción el 24/11, respaldo `produccion-2026-11-24T12-51-31`,
  migraciones `040000` y `050000`, `main` en `94c6597`). Cómo funciona: `AGENTS.md`, «Toda edición pasa por aprobación».
  **Decidió Gabriel**: borrador de cambios por persona; todo pasa (estructura, personas, cargos, costos, plan, cruce); un solo
  paso por la casilla «Aprobar cambios», que por ahora tienen **solo los administradores**; sin excepciones; nunca el autor.
  🔴 **Se encontró y corrigió**: la API dejaba escribir filas reales sin versionar; cerrar una unidad en un escenario dejaba sin
  jefe a quien le reportaba; publicar dejaba gente en plazas cerradas; publicar pisaba sin avisar lo editado después de la
  base. El escenario de diseño admite ahora reporta a, estado, nómina, sede y código (y en procesos, los códigos). Pruebas
  `probar-cambios` 14/14 y `probar-escenarios` 5/5; los tutoriales de Plazas, Cargos y Costos, regrabados con el flujo nuevo.

---

## 23 y 24 de noviembre · Sesiones 58 y 59 — el PDF de cada sección y el Portal planta

Compactadas el 2/12; la versión larga: `git show 64eb16f:BITACORA.md`. Las dos, en producción el 24/11 con la sesión 60.

- **«Descargar PDF»** en la 10, 11, 12 y 13 del informe, uno por sección, armado en el navegador (`AGENTS.md`); límite
  aceptado: el texto sale como imagen. 🔴 Los SVG salían con las cajas en negro y el espejo de la 10, cortado: corregidos.
- **Portal planta** (el canal se llama así y es casilla de Roles; el administrador pasa con un botón; casilla «Crear grupos»;
  el admin lee los grupos, no los directos; secciones prendibles; Tareas con calendario). 🔴 La política dejaba meterse a
  cualquiera en un grupo cerrado con su id y quien salía seguía leyendo: cerrado. `probar-portal-planta.mjs` 13/13.

---

## 21 de noviembre · Sesión 57 — la hoja de ruta de la plataforma, como dato

Compactada el 29/11; la versión larga: `git show f8c4647:BITACORA.md`. Gabriel pidió ver qué se ejecutó y qué falta: PRG-PLN
ganó **Hoja de ruta** y **Módulos** (`20261121090000_hoja_de_ruta`, `importar-hoja-de-ruta.mjs`, que no pisa lo editado sin
`--pisar`). «Solo equipo» = admin o consultor de la organización Boosty. En producción desde el 20/11; lo que falta de la
plataforma se lleva en la hoja de ruta.

---

## 19 y 20 de noviembre · Sesión 56 — levantamiento ISO, plan maestro y la Plataforma Iberia en producción

Compactada el 30/11; la versión larga: `git show 4f0b7f0:BITACORA.md`. Se leyó la carpeta del SGC (10.994 archivos; sin
certificación ISO 9001), se escribió el plan maestro (`plataforma/plan/`, 65 módulos, D-01: todo en `/sistema`) y se
construyó la Etapa 1 y el rediseño en pruebas. 🔴 Se cerró en producción que cualquier sesión leyera transcripciones,
hallazgos, contacto del padrón y el expediente. **En producción desde el 20/11** (respaldo previo, `pasar-a-produccion.mjs`).

---

## 3 al 6 de noviembre · Sesión 55 — la app va a revisión, y Apple pregunta

Compactada el 28/11; la versión larga: `git show 49ac286:BITACORA.md`. Cómo funciona: `AGENTS.md`.

- **En producción**: avisos nativos y enlaces universales (`7a83549`, migración `dispositivos`, variables `APNS_*`) y
  reportar y bloquear (`a273da4`…`17d75f3`, migración `20261106120000_reportes_y_bloqueos`; `probar:bloqueos` 68/68).
- **Apple**: la build 3 fue a revisión el 4/11 y volvió el 5/11 por la guía 2.1 (video en un dispositivo físico con login,
  reportar y bloquear, propósito y acceso; avisos sobre la 2.3.3 y la 3.2). **Decidido**: pedir distribución no listada
  después de reenviarla. Dos cuentas de revisión en producción (`REVISION-APPLE` y `-2`) ⚠️ salen en el directorio real.
- ⚠️ Netlify no despliega solos los push de `Smarin19` («pending review»; se lanzaron por la API). Lo que falta, en
  `PENDIENTES.md`.

---

## 28 y 29 de octubre · Sesiones 53 y 54 — el calendario de la Fase 2 y New Iberia

Compactadas el 28/11; la versión larga: `git show 14657e4:BITACORA.md`. Gabriel pidió por Telegram una página con el calendario
de todo lo que viene y, al día siguiente, desplegar cada frente y un PDF para Alberto. Cómo funciona: `AGENTS.md`, «El calendario».

- **`/dashboard/calendario`** (grupo «Fase 2 · New Iberia»): próximos 14 días, los ocho frentes en la línea de tiempo (se
  despliegan por actividad) y la agenda mes a mes; tabla `calendario_actividades` con 78 actividades y la casilla
  `modulo:calendario`. PDF de 14 páginas desde la base (`scripts/documento-calendario.mjs`).
- **Decidido**: en la base y no en el código (Amanda fija las fechas); la casilla de fábrica solo al equipo de Boosty; **sin
  montos ni notas internas**, y nada de lo personal de la conversación del 27 con el señor Carlos (no se cargó a la base).
- En producción el 28/10 (`53158ba`); el despliegue por frente y el PDF, con el visto bueno de Gabriel.

---

## 23 de octubre · Sesión 52 — la app de Iberia para iPhone

Tickets PEN-14661 (Apple) primero y PEN-14662 (Google Play) después. Cómo funciona: `AGENTS.md`, «La app de Iberia».
La versión larga de esta entrada: `git show fe1d7f7:BITACORA.md`.

- **Se armó**: Capacitor 8.5.3 (abre el canal en línea), el flujo «App de iOS» de GitHub Actions, `/privacidad` y App ID,
  perfil y ficha en Apple (la build 1 llegó a App Store Connect); la parte nativa (guía 4.2) salió en la sesión 55. **Se
  decidió**: la cuenta de Boosty Desk, `com.industriasiberia.canal`, «Industrias Iberia» en la tienda, el certificado del equipo.
- ⚠️ La API de App Store Connect no crea la ficha (a mano); `gh` necesitó `-s workflow`; `e9090f7` salió con el deploy del 28/10.

---

## 20 de octubre · Sesión 51 — «Qué proponemos» abre con las tres líneas

Compactada el 26/11; la versión larga: `git show bbd342c:BITACORA.md`. Gabriel pasó la conversación del 19 con el señor Carlos
(no se cargó a la base) y dos láminas suyas.

- **La 09 abre con las tres líneas de intervención**: desarrollo organizacional, procesos y marcos de referencia, y
  tecnología (que sigue en la 10), con el dibujo del señor Carlos y «Presentar «De operar a conducir»» a pantalla completa.
  Las 33 tarjetas de oportunidades se quitaron (respaldo `Insumos/Respaldo_Informe_2026-10-20_1622`). Al final, «La Nueva
  Iberia, en el tiempo»: el cronograma tentativo, sin montos. Va 142 procesos (los «64» eran solo los de soporte).
- **Inicio al día**: 47 sesiones (36 entrevistas, 8 reuniones y recorridos, 3 formaciones). **Horas de la fase: 554**
  (septiembre 186, octubre 231, que lleva lo de noviembre y diciembre).
- En la 10, «Tecnología cuida la base; cada área arma lo suyo»; en la 05, el reconocimiento que pidió Alberto.
- La plantilla del correo de recuperación no se pudo cambiar en el plan gratuito. Gabriel autorizó que sus pedidos por
  Telegram valen como dichos en la terminal.

---

## 19 de octubre · Sesión 50 — recuperar la contraseña, y la base pausada

Compactada el 3/12; la versión larga: `git show 9296ede:BITACORA.md`. 🔴 El proyecto de Supabase estaba pausado (plan
gratuito) y nadie entraba: Gabriel lo reactivó. Se hizo el flujo «olvidé mi contraseña» (`/login/recuperar`, `/auth/confirmar`,
`/login/nueva-clave`; hoy en producción). No se cambió ninguna contraseña pedida por Telegram.

---

## 11 de octubre · Sesión 49 — el informe, sin chisme

Compactada el 26/11; la versión larga: `git show bbd342c:BITACORA.md`. Gabriel pidió repasar el informe entero para que
**documente cómo se da el flujo** en vez de sonar a «todo anda mal».

- Las dieciséis secciones reescritas con una guía común (`contenido/informe/GUIA-TONO.md`); unas 120 anécdotas fuera («el
  ataque» pasó a «el incidente de febrero de 2026»); H-01, H-21, H-24, H-25 y H-30 bajaron a atención (quedan 9 críticos);
  44 anclas recalculadas, 0 enlaces rotos. Respaldo `Insumos/Respaldo_Informe_2026-10-11`.
- **Ajustes de Gabriel**: el inventario tecnológico no es reservado; **cuatro perímetros sensibles** en todas partes (abrir uno
  lo pide el dueño, lo evalúa Tecnología y lo aprueba el comité); la política distingue liberar tiempo en lo administrativo y
  control y trazabilidad en producción, y dice «nosotros», no «nuestra gente»; el índice marca las secciones con dibujo.

---

## 9 de octubre · Sesión 48 — Alberto, el Proyecto New y la fecha de entrega

Compactada el 4/12; la versión larga: `git show 051c896:BITACORA.md`. Tres transcripciones (29/9, 2 y 8/10), **ninguna cargada a
la base**; la del 29 da por hecha la entrevista de Alberto (decisión de Gabriel).

- **29/9**: Alberto da por bueno el circuito y la ola 1 (Compras, Comercial y Finanzas, con Distribución detrás); pidió
  verificar el 15 % de merma y no reconoce la regla de rotar proveedores (ninguna de las dos sale de una entrevista). Se acordó
  una jornada con los directores, centrada en los trombos y los alivios.
- **2 y 8/10**: nace el **Proyecto New · Modelo organizativo** (procesos y estructura), con Milagro Salas como líder de procesos;
  Martha Fuentes sigue de coordinadora (datos, infraestructura y ERP). Alberto pide que el alivio vaya primero.
- **7/10**: la formación de líderes en Cagua no se dictó por la VPN; se cargaron 35 h de entrevistas privadas y reuniones.
- **Entrega y cierre de la Fase 1: 21/10.** Informe terminado y publicado en dieciséis secciones (con el documento técnico y la
  política de IA en borrador; todo en la nube, en la planta solo el conector) y el rol «Dirección Iberia».
- Una transcripción del 2/10 era de otro cliente: no se anotó nada. Lo que se habló de personas no va aquí.

---

## 27 de septiembre · Sesiones 46 y 47 — el cierre del curso y las primeras cuentas de Iberia

Compactada el 4/12; la versión larga: `git show e2aa9d8:BITACORA.md`.

- **El cierre del curso**: el certificado sale en su turno de la lección 8 (Guardarlo, Mandárselo, Publicarlo; el del canal
  sin cédula) y «Preguntarle algo a Ajito» abre un chat (tope de 40 al día; con el interruptor apagado, solo el equipo).
  🔴 La despedida de la lección 8 mezclaba las dos versiones; ⚠️ Next memoriza los GET idénticos dentro de un render.
- **Las tres primeras cuentas de Iberia** (Martha Álvarez 5034, Martha Fuentes 4837, Alberto 4774) se enlazaron a su ficha.
  🔴 Se había matriculado la ficha de muestra de Martha Fuentes y acuñar le creó otra cuenta (deshecho; el padrón marca las de
  muestra); las casillas de Ajito no abrían nada; nadie del padrón real podía recibir certificado (ahora va con la ficha).
  Cédula de Alberto por **confirmar** (V-6912626, de su ficha de muestra).
- La bitácora se compactó de 3.308 líneas y nació la regla de las 800.

---

## 26 de septiembre · Sesiones 44 y 45 — dos voces, y el curso recorrido por Gabriel

Compactada el 1/12; la versión larga: `git show 070fa5b:BITACORA.md`. Dos voces a elegir (Paola y Sebastián, un solo Ajito para
clase y devoluciones); Azure estaba en pausa y Gabriel lo pasó a pago por uso; 🔴 en producción el SDK tomaba una
`ANTHROPIC_BASE_URL` de Netlify (la dirección va fija). Del recorrido de Gabriel: el nombre de ejemplo del audio pasó a la
tarjeta del padrón con «No soy yo»; la lección espera la devolución y la mitad de cada audio; 🔴 ninguna respuesta hablada
recibía devolución (el `.wav` se tomaba por foto); Ajito dibuja con `gpt-image-2.5-flare` tras un filtro; se dice una sola vez
quién lee; 115 archivos huérfanos barridos.

---

## 16 al 25 de septiembre · Sesiones 10 a 43 — el informe se escribe, y el panel en línea

Compactadas el 4/12; la versión larga: `git show f9366d9:BITACORA.md`.

- **El informe**: el mapa de partida no describía la empresa (quedaron 20 macroprocesos y 142 procesos; «Nuevo» pasó a «No
  documentado»); 394 hallazgos con cita contra el turno exacto. 🔴 **Decisión del cliente (18/9): el informe va sin citas,
  sin códigos y sin nombres** (interruptor `SIN_CODIGOS`; la trazabilidad queda en el expediente, fuera de git). El 25/9 se
  reordenó: hallazgos, cómo funciona hoy, propuesta.
- **Reglas que quedaron**: el dato manda sobre el impacto; las cifras se cuentan, no se escriben, y salen del mismo sitio que la
  tabla; ENT-005 no entra en conteos ni fichas; se commitea antes de una cirugía grande.
- **La arquitectura es el sistema Iberia** (Gabriel, 24/9): JD queda como registro contable y fiscal, con un espejo delante que
  postea por el Orchestrator. «Todo lo que el informe documenta tiene que existir en Supabase».
- **En línea el 25/9** en el Netlify de Iberia, con roles configurables. 🔴 Cualquiera se podía hacer administrador (rol
  escribible y registro público abierto): cerrado antes de abrir. 🔴 Las transcripciones se cortaban en el turno mil.
- Abiertos desde entonces (en `PENDIENTES.md`): dos procesos que solo sostiene ENT-005 y hablantes sin identificar en
  `SES-002` y `FOR-002`. Las transcripciones con juicios sobre personas no se cargaron ni se escriben aquí.

---

## 11 al 31 de agosto · Sesiones 1 a 9 — el dashboard, el canal, el curso y el levantamiento

- **11/8 · el dashboard** (Next.js 16, Supabase con RLS, sin registro abierto) y **el canal**,
  pensado para el teléfono. Decisiones del canal: se pide conexión solo entre pares, un comentario
  oculto lo sigue viendo su autor (pedido de la Gerencia General), y su estilo pasó a todo el
  producto.
- **12/8 · el registro del proyecto**: modismo venezolano, con tuteo, siempre profesional.
- **16/8 · el curso de Ajito**: guion de nueve lecciones, voz de Azure a 192 palabras por minuto, el
  ejercicio bifurca por oficio, no se fotografía el área productiva. Ajito contesta con
  `claude-opus-5` por API —las licencias de asiento no sirven para doscientas personas— y el curso
  entero cuesta unos 90 USD. El empujón funciona sin WhatsApp; el enlace es la credencial.
- **22/8 · medir contra la cláusula 5**, no contra el curso, que es de Fase 2. Entraron las nueve
  entrevistas del rodaje y el padrón real: 276 personas sin cédula, celular, correo ni sede.
  - 🔴 Milagro Salas (ENT-005) fue grabada sin avisarle.
  - 🔴 `probar:supabase` matriculó a 201 personas al comprobar una función: una suite que corre
    contra producción no puede escribir.
  - El calendario se corrió al 6 de diciembre, y el «chat organizacional» resultó ser licencias de
    Claude más tres formaciones.
- **23 y 24/8 · el documento de la ronda 2 para Martha Fuentes**, con la línea de trato con el
  cliente:
  - Los documentos se piden, no se exigen.
  - La grabación se consiente en la sala.
  - La urgencia va con el plazo, no con el reproche.
  - Las fechas se proponen, no se preguntan.
- **31/8 · la ronda 2 y el Petit Comité, cargados.**
  - El comunicado salió, y falta su dato duro. Se propuso un comité de comunicaciones a tres patas.
  - Las horas se revisaron con Gabriel: agosto cierra en 137 h, y lo previo a la firma va como
    `fase_0`.
  - `/dashboard/programa` pasó a leerlo Iberia.
  - Ajito contestó por primera vez con saldo. Los audios tenían pausas falsas del SSML: sin ellas,
    192 palabras por minuto salen a `+12%`.
  - Cinco verificaciones que no comprobaban nada se corrigieron.
