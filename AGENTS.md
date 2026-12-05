<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Industrias Iberia · Programa de Adopción de IA

## Antes de empezar y antes de terminar

**Lee `BITACORA.md` al abrir la sesión** — dice en qué estado quedó todo y qué está
pendiente. **Añade una entrada al cerrarla**, arriba del todo: qué se construyó, qué se
decidió, qué se corrigió y dónde quedamos. Sin eso, cada sesión reconstruye contexto
desde cero.

⚠️ **Antes de escribir en la bitácora hay que leerla completa** y revisar si ya tiene
contradicciones, duplicados o errores; solo después se escribe. Es una regla. Y al escribir:

- 🔴 **Nunca más de 800 líneas.** Si lo nuevo la pasa, se compacta lo viejo primero —las
  sesiones antiguas se resumen en lo decidido y lo roto—. La versión larga queda en git; la
  bitácora dice con qué comando se ve. El 27 de septiembre de 2026 tenía 3.308 líneas y se
  compactó a 243.
- **Comprobar que lo nuevo no repita ni contradiga lo que ya está.** Una decisión que
  cambia no se añade abajo: se corrige donde estaba, con una nota de que cambió. Ya pasó
  —la voz quedó «cerrada» en una sección y «pendiente de elegir» tres párrafos después—
  y una bitácora que se contradice es peor que no tenerla.
- **Mantenerla corta y precisa.** Cuando es muy larga, el agente que la lee no llega al
  final, y lo que no se lee no es memoria de nada. Al añadir, mirar si hay que recortar, y
  que el estado de arriba no se quede con fechas vencidas.
- **Cómo funciona el sistema va aquí, en `AGENTS.md`, no en la bitácora.** Allá va lo que
  pasó, lo que se decidió y por qué, y lo que se rompió. Si algo se puede explicar una vez
  y consultarse, no se repite en cada entrada.
- **Lo que falta va en `PENDIENTES.md`**, no en la bitácora.

El contexto de fondo del encargo está en `CONTEXTO_IBERIA.md`, cargado en el módulo de
archivos del dashboard: contrato, mapa de personas con sus notas de manejo, vocabulario
obligatorio hacia el cliente y reglas de comunicación.

⚠️ **Trabajan varias personas sobre el mismo repositorio.** `git pull` antes de empezar y
push al terminar la sesión, no al día siguiente: el 25 de septiembre dos personas trabajaron
sobre versiones distintas y hubo conflicto. Los talleres de `contenido/` no viajan por git —están
en la máquina de quien los escribe—: lo que dependa de un taller ajeno se corrige en la base y
se le deja dicho a su dueño en `PENDIENTES.md`.

**Lo que falta está en `PENDIENTES.md`** —ordenado por lo que bloquea y con el nombre de
quién tiene cada cosa— y cómo poner esto en línea, en `DESPLIEGUE.md`. Al cerrar algo, se
tacha ahí: si hay dos listas de pendientes, en dos semanas dicen cosas distintas.

Dashboard interno del programa de adopción de IA que **Boosty Digital** ejecuta para
**Industrias Iberia** (Fase 1 · Entender, 5 meses). Alimenta el entregable de cierre:
el **Documento de Arquitectura de IA**.

## Convenciones

- **Todo en español**: nombres de archivos, funciones, variables, rutas, tipos y
  comentarios. `entrevistas`, no `interviews`.
- **Registro de habla — modismo venezolano, siempre**: cualquier texto que se hable
  o escriba en este proyecto (correos, mensajes, textos de la app, este mismo
  documento) usa modismo venezolano, con **tuteo** — nunca voseo rioplatense ni
  otra variante— y **tono profesional** en todo momento. No es solo para el cliente:
  es el registro del proyecto completo.
- **Vocabulario del dominio en `lib/types.ts`**: las claves espejan los `CHECK`
  constraints del schema; los valores son las etiquetas que ve el usuario. Al añadir
  una opción, se cambia en la migración SQL *y* en el mapa correspondiente.
- **Estilos**: primitivas en `@layer components` de `app/globals.css` (`tarjeta`,
  `campo`, `btn-*`, `insignia`, `rotulo`, `prosa`). Tailwind 4 **no** permite
  `@apply` de una clase definida en el mismo layer — las variantes de botón heredan
  la base por selector agrupado.
- **Un solo lenguaje visual en todo el aplicativo.** El estilo salió del canal y se
  adoptó para el panel y el informe: **DM Sans** global, fondo `#f6f7f9`, superficies
  blancas con esquina `rounded-2xl`, borde tenue y una sola sombra
  (`--sombra-tarjeta`). Nada de superficies oscuras: la barra lateral, el login y el
  pie del informe son claros. El carbón (`marca-800`) queda para texto y para la
  acción secundaria de peso (`.btn-primario`).
## Marca

La app va con la identidad de **Industrias Iberia**, no la de Boosty.

- **Rojo Iberia `#D4332C`** — muestreado del máster del logo. Es `acento-500`.
- **Carbón cálido** — es `marca-*`. Un gris frío (el `slate` de Tailwind) apagaba el
  rojo; un azul competía con él. No usar `slate-*`.
- **El rojo es a la vez marca y peligro.** Se distingue por forma, no por tono:
  acción principal = rojo sólido (`.btn-acento`); acción destructiva = rojo
  perfilado sobre blanco (`.btn-peligro`) y siempre con icono. El resaltado de
  búsqueda usa **ámbar**, porque en rojo se leería como error.
- **Assets**: el máster vive en `assets/marca/` (el `.ai` vectorial y el `.jpg`).
  Los PNG que consume la web se generan — no se editan a mano:

  ```
  pwsh scripts/generar-marca.ps1            # requiere Windows (GDI+)
  pwsh scripts/generar-marca.ps1 -SoloIos       # solo el icono y el arranque de la app de iOS
  pwsh scripts/generar-marca.ps1 -SoloAndroid   # solo los iconos y el arranque de la de Android
  ```

  Produce `public/marca/iberia.png` (rojo), `iberia-blanco.png` (para el carbón),
  `iberia-onda-blanca.png` y `app/icon.png` (baldosa roja con "IB"), y el icono y la
  pantalla de arranque de la app de iOS (ver «La app de Iberia»). El script recorta al
  trazo, descarta la sombra gris del JPG y reconstruye el alfa.
- El favicon usa **"IB"**, no la onda: la onda tiene relación 8.7:1 y a 16 px se
  convierte en un borrón.

- **Cuidado con los reemplazos masivos de clases**: `translate-` contiene la
  cadena `slate`. Un `slate- → marca-` a ciegas lo rompe.

## El canal (`/canal`) — mobile first

La app de comunicación interna es **otra cosa que el dashboard**, aunque comparta
proyecto y sesión. Se diseña para el teléfono de un operador de planta, no para el
escritorio de un consultor.

- **Tipografía propia**: DM Sans (`--font-canal`), autoalojada por `next/font/google`.
- **Paleta clara**: fondo `#f6f7f9`, tarjetas blancas muy redondeadas, el rojo de Iberia
  para la acción y `oro-300` (`#FFD036`) para lo oficial.
- **44 px de objetivo táctil** en todo lo que se toca (`.toque`). El pulgar llega abajo:
  la navegación principal va al pie, no arriba.
- **Vocabulario y reglas en `lib/canal.ts`.** `requiereSolicitud(mío, otro)` es la regla
  de convivencia: entre niveles vecinos se solicita conexión; hacia arriba —dos niveles
  o más— se escribe directo. Es norma social, no límite de seguridad: se aplica en la
  aplicación, no en RLS.
- **El enlace de WhatsApp es la credencial** del personal sin correo. En `accesos` se
  guarda el hash, nunca el token en claro, y la tabla no se lee desde el cliente.

```
npm run probar:canal   -- --password "<clave>"   # 28 comprobaciones de RLS reales (también el contacto del padrón)
npm run capturar:canal -- --password "<clave>" --flujo   # iPhone 14 + flujo de mensaje
```

🔴 **Las tres suites del canal (`probar:canal`, `probar:bloqueos`, `capturar:canal`) apuntan a PRODUCCIÓN
por defecto** (leen `NEXT_PUBLIC_SUPABASE_URL`/`…_PUBLISHABLE_KEY`/`SUPABASE_SECRET_KEY`). Contra pruebas se
corren con esas tres variables sobrescritas con las `SUPABASE_PRUEBAS_*`, `BASE_URL=http://localhost:3005` y
las cuentas que siembra `node --env-file=.env.local scripts/plataforma/sembrar-canal-pruebas.mjs --clave "<x>"`
(`--email comunica.pruebas@plataforma.local`; contenido ficticio marcado «(demo)»; `--limpiar` lo borra todo).

### El canal dentro de la plataforma (NUC-CAN, desde el 20 de noviembre de 2026)

Migración `20261120232000_integracion_canal.sql`. Mismas URLs: la app nativa no se recompila.

- **La administración vive en `/sistema/nucleo/canal`** (desde el 30-nov-2026, en el dominio Administración › Portal planta; recurso del módulo: `modulo:reportes`; las
  casillas `modulo:canal` y `modulo:reportes` no cambiaron): Resumen (cinco métricas del registro,
  `ui.m_canal_*`), Publicaciones (archivar, restaurar, fijar, oficial —`canal_moderar_publicacion()`— y quién
  publica o modera —`canal_autorizar()`—), Grupos y Uso (tablas `canal-grupos` y `canal-uso`), y Moderación.
  🔴 **Todo lo que ve el equipo son cuentas**: `ui.canal_*` y las métricas corren como dueñas, piden la casilla
  adentro y nunca devuelven el texto de un mensaje ni quién le escribe a quién. No se abre ningún camino nuevo
  a `mensajes`.
- **La app suma lo de la plataforma para el trabajador**: «Para ti» en Inicio (sus tareas de `nucleo.tarea` y
  sus avisos sin leer), la campana con los avisos de `nucleo.notificacion` en Avisos, **Mis tareas**
  (`/canal/tareas`) y **Mi cargo** (`/canal/yo/cargo`: plaza, unidad, a quién reporta, procesos de su cargo y de
  su unidad, documentos vigentes generales de esos procesos). Mi cargo sale de `nucleo.mi_cargo()`,
  `mis_procesos()` y `mis_documentos()`, que **solo responden por `mi_empleado()`**: no reciben a otra persona.
- **Tocar un aviso** es una acción (`abrirAviso`, POST: la precarga de un enlace no marca nada leído): lo marca
  leído y va a la ficha en `/sistema` si quien lo toca puede ver el objeto; una tarea, a Mis tareas; si no, a la
  vista de lectura `/canal/avisos/[id]`.
- **«Plataforma»** (antes «Panel») lleva a `/sistema` y sale con `tienePlataforma()` de `lib/canal.ts`.
- 🔴 **`empleados` tiene trigger de columnas** (`a_empleados_proteger_acceso`): «actualizo mi ficha» dejaba a
  cualquiera darse `puede_publicar`/`es_moderador` o cambiarse nivel y área por la API. Ahora quién publica o
  modera lo cambia `modulo:reportes` editar; identidad, nivel, área y cuenta, solo el equipo editor o la clave
  de servicio.
- 🔴 **El contacto del padrón no sale de `empleados` por la API** (desde el 20-nov-2026, migración
  `seguimiento_privacidad`): `authenticated` solo tiene SELECT sobre las columnas del directorio (nombre, cargo, área,
  foto, nivel, sede, ficha, oficio, banderas). Cédula, teléfono, correo, fecha de ingreso y tipo de nómina dan
  `42501` en un `select`, en `select=*`, en un filtro, en un orden y embebidas. **La única puerta es
  `contacto_empleados(p_ids)`** (`contactosDe()` de `lib/contacto.ts`): lo propio a cada quien; todo al equipo editor
  y a `modulo:empleados` · editar (Capital Humano); el teléfono también a `modulo:recordatorios` · editar. Escribir no
  cambió, ni la clave de servicio, ni `padron_estado` (corre como su dueña). ⚠️ Una consulta nueva a `empleados` con
  sesión nombra sus columnas (`COLUMNAS_EMPLEADO` de `lib/canal.ts`); `select('*')` falla. Y un `grant select on all
  tables in schema public` lo reabriría en silencio: `probar:canal` y `scripts/plataforma/probar-privacidad.mjs` lo cazan.
- El canal adopta el token de contraste de la plataforma (`marca-400` = `#706a67` dentro de `.canal`) y cada
  ruta del canal tiene su `loading.tsx` (`EsqueletoCanal`).

### Portal planta (desde el 24 de noviembre de 2026)

El canal se llama **«Portal planta»** en todo lo que se ve (Gabriel). Las rutas siguen en `/canal` porque van
compiladas en las apps. Migración `20261124010000_portal_planta.sql`.

- **A dónde entra cada quien** (`destinoInicial`): el nivel administrador, al admin (`/sistema`), con el botón
  «📱 Portal planta» en la barra (en el teléfono, en el menú de la persona); en el portal, «Admin» lo devuelve.
  Quien tiene `modulo:canal` y no es administrador entra directo al portal; el resto, al admin.
- **Secciones prendibles** (`canal_modulos`): Tareas, Grupos, Mensajes, Gente, Formación y Avisos se encienden y se
  apagan en Portal planta › Secciones. Apagada, sale de la barra (`NavInferior` recibe las activas) y su página
  vuelve al inicio (`requerirSeccion()` de `lib/canal.ts`). Una página nueva del portal llama a `requerirSeccion`
  con su sección. Inicio y Yo no se apagan. Sin la tabla o si falla la lectura, todas encendidas.
- **Tareas** va segunda en la barra: las mías de `nucleo.tarea` (asignadas o anotadas por mí), «Nueva tarea» y la
  vista de calendario del mes (`?vista=calendario&mes=AAAA-MM`).
- **Grupos**: crearlos pide la casilla `modulo:grupos` (acción «ver»: un rol de nivel lectura como Personal de planta
  no admite «crear»). Coordina quien lo creó o quien tiene rol `coordinador` (`coordino_grupo()`), y mete, saca y
  nombra coordinadores desde `/canal/grupos/[id]`. Uno se une solo **a un abierto** (`privado.grupo_abierto`): hasta
  el 24-nov la política dejaba meterse a cualquier grupo con su id. Quien sale de un grupo sale de su conversación
  (trigger `grupo_miembro_salida`).
- 🔒 **El admin lee los mensajes de los GRUPOS** (decisión de Gabriel, 24-nov-2026); los directos, no. Portal planta ›
  Grupos › Gestionar (`/sistema/nucleo/canal/grupos/[id]`, `ui.canal_grupo`): datos, archivar, miembros y «Ver los
  mensajes», que pide `modulo:reportes` · editar y **queda registrado** en `canal_grupo_lecturas`. Dentro de cada
  grupo, el portal avisa que la administración puede leerlo.
- **Comentarios**: «Permitir comentarios» al publicar (`permite_comentarios`); se comenta solo donde está abierto y
  publicado (`privado.permite_comentar` en la política «comento»). En la publicación, quien publica o modera oculta y
  muestra; los demás reportan. El admin los ve todos en Portal planta › Comentarios y abre o cierra los de cada
  publicación en Publicaciones.
- `node --env-file=.env.local scripts/plataforma/probar-portal-planta.mjs` recorre todo en pantalla contra pruebas
  (13 comprobaciones; necesita `sembrar-canal-pruebas.mjs`). `mirar.mjs` suma `--como planta` y `--como comunica`.

## La app de Iberia (`ios/`) — el canal en el App Store

El canal empaquetado para el iPhone (PEN-14661), desde el 23 de octubre de 2026. Va en la misma
cuenta de Apple que Boosty Desk y copia su configuración. La de Google Play (PEN-14662) es la misma
cáscara: ver «La app de Android», abajo. Lo que falta para publicarlas está en `PENDIENTES.md`.

- **Es una cáscara de Capacitor 8.5.3 en este mismo repositorio.** `capacitor.config.ts` (appId
  `com.industriasiberia.canal`, appName `Iberia`) pone `server.url` en
  `https://iberiavenezuela.netlify.app/canal`: la app carga el sitio en línea, así que **un cambio
  de la web llega a los teléfonos sin compilar otra versión**. Abre en el canal, que sin sesión
  manda al login, y nunca en una página de presentación. `movil/www/index.html` es solo la carpeta
  que Capacitor exige. `appendUserAgent: 'IberiaApp'` es la marca para el código web que necesite
  saber que corre dentro de la app.
  - 🔴 **`server.allowNavigation` lleva el dominio, y no se quita.** Capacitor solo da por propias las
    direcciones que empiezan por `server.url`, que termina en `/canal`; lo demás —el login, `/entrar`— lo
    abría en Safari. Le pasó al build 3, y solo se ve en un iPhone: Chromium no tiene esa regla.
  - ⚠️ **El dominio va compilado en la app.** Cambiarlo es publicar otra versión en la tienda,
    además de volver a acuñar los enlaces personales (`DESPLIEGUE.md`).
- **`ios/` se generó con `npx cap add ios` en Windows, sin Mac**, y se ajustó como el de Boosty
  Desk: `Info.plist` con los textos de permiso en español e `ITSAppUsesNonExemptEncryption` en
  `false`, `aps-environment = production` en los entitlements y los dos métodos de APNs en
  `AppDelegate`. Firma manual, equipo `45TRWF6998`.
- **El arranque no se ve negro** (10 de noviembre de 2026). `backgroundColor: '#f6f7f9'` en
  `capacitor.config.ts` (el fondo del canal; sin él la WebView usa el color del sistema, negro en
  modo oscuro) y el mismo color en `LaunchScreen.storyboard`. Con `@capacitor/splash-screen` 8.0.2
  el arranque **se queda hasta que la página pinta**: `PuenteNativo` llama `SplashScreen.hide()` (en
  el layout raíz, así que también en `/login`). `launchAutoHide: true` con `launchShowDuration: 10000`
  es solo el tope de seguridad —sin red, el arranque se quita a los 10 s—; un `hide()` antes lo
  quita en el acto. No se apaga el autoocultado: sin él el plugin no tiene tope, y
  `launchShowDuration: 0` no muestra el arranque. ⚠️ **Todo esto vive en el binario**:
  cambiarlo es compilar y publicar otra versión.
- **Se compila y se sube solo desde GitHub Actions**: el flujo «App de iOS»
  (`.github/workflows/ios.yml`), en un runner de macOS, se lanza a mano y trae un interruptor para
  subir o no a App Store Connect. Usa seis secretos, con los mismos nombres que en Boosty Desk:
  `IOS_CERT_P12`, `IOS_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE`, `ASC_API_KEY_P8`, `ASC_KEY_ID`
  y `ASC_ISSUER_ID`.
  - **De dónde sale cada secreto no está en el repositorio**: el mapa vive en
    `C:\Users\santi\Desktop\iberia-secretos\README.txt`, en la máquina de Santiago. En el
    repositorio no se escribe ningún valor.
- **Del lado de Apple**: el App ID `com.industriasiberia.canal`, con Push y Associated Domains; el
  perfil «Iberia App Store CI» (App Store, vence el 14 de octubre de 2027); y la ficha «Industrias
  Iberia» en App Store Connect (SKU `iberia-canal`, Español (México)). Debajo del icono dice
  «Iberia»; el nombre de la tienda es otro porque «Iberia» a secas es la aerolínea.
- ⚠️ **La identidad de firma es «Apple Distribution», no «iPhone Distribution».** El perfil usa el
  certificado Apple Distribution del equipo —el mismo que firma Guds Store, vence el 14 de octubre
  de 2027—. Boosty Desk dice «iPhone Distribution» porque su certificado es del otro tipo. Con la
  identidad que no corresponde, `codesign` falla. El certificado es del equipo; lo único de cada
  app es el perfil.
- ⚠️ **La API de App Store Connect registra identificadores y crea perfiles, pero no crea la ficha
  de la app**: responde «does not allow 'CREATE'». Eso se hace a mano.
- 🔴 **Nunca por debajo de `@capacitor/ios` 8.5.1.** La 8.5.0 tiene un aviso crítico,
  GHSA-rvm3-566m-v7fv: contenido remoto puede cargarse con el origen de la app a través del proxy
  interno.
- **El icono y el arranque se generan, no se editan a mano**: `pwsh scripts/generar-marca.ps1
  -SoloIos`. El icono es la misma baldosa «IB» del favicon, a 1024 px y **sin canal alfa**,
  porque Apple rechaza el alfa; el arranque, el logo sobre el fondo del canal.
- **`/privacidad` es pública** (`RUTAS_PUBLICAS` de `lib/supabase/sesion.ts`): Apple exige una
  política de privacidad que se abra sin cuenta.
- **El número de compilación es el de la corrida** (`github.run_number`, como
  `CURRENT_PROJECT_VERSION` del archivo); la versión, 1.0.0, sigue en `project.pbxproj`. La 1 se
  subió a mano. ⚠️ «Re-run» repite el número y App Store Connect lo rechaza: corrida nueva.

### Lo nativo: avisos y enlaces (la guía 4.2)

Desde el 23 de octubre de 2026. **Un sitio envuelto en una app se rechaza** (guía 4.2 de la App
Store): Boosty Desk pasó por sus funciones nativas de verdad, y estas son las de Iberia —avisos en
el teléfono y enlaces del sitio que abren la app—.

- **Avisan dos cosas, y nada más** (`lib/notificaciones.ts`):
  - **Un mensaje nuevo** del canal, a los demás participantes —nunca a quien escribe, ni a quien
    silenció la conversación—. Título: quien escribe; en un grupo, el grupo debajo; cuerpo: el
    comienzo del mensaje. El toque abre la conversación.
  - **Un recordatorio del empujón**, cuando se marca mandado a mano o sale por WhatsApp. Título
    «Ajito»; cuerpo: el texto del recordatorio —el de `recordatorios.md`— sin el enlace. El toque
    abre la primera lección que le falta, que retoma donde se quedó.
- 🔴 **Un aviso que falla no tumba ni demora lo que lo disparó.** Las acciones lo mandan dentro de
  `after()` de `next/server`, con la respuesta ya fuera, y `lib/notificaciones.ts` se traga sus
  errores: el mensaje sale igual con APNs caído o sin las variables. En Netlify, `after()` se
  sostiene con el `waitUntil` del adaptador de Next.
- **Los teléfonos están en `dispositivos`** (migración `20261103120000_dispositivos.sql`): el token
  de cada instalación con la cuenta que la usa. **Único por token, no por persona**: el token es
  del aparato, y si en ese teléfono entra otra cuenta, el token se pasa a ella —por eso el alta va
  por `registrar_dispositivo()`, `security definer`—. La RLS deja a cada quien solo lo suyo.
  - **Quien manda no lee la tabla**: pide los tokens a `dispositivos_de_conversacion()` —si
    participa— o a `dispositivos_de_recordatorios()` —si es del equipo y tiene la casilla—, con su
    sesión. La clave de servicio no entra en esto.
  - Lo que APNs contesta con 410, `Unregistered` o `BadDeviceToken` se borra con
    `descartar_dispositivo()`, que solo deja borrar lo que quien llama pudo recibir.
    `DeviceTokenNotForTopic` no borra: lo da también un `APNS_BUNDLE_ID` mal puesto, y borraría
    los de todo el mundo.
  - **Cerrar sesión desliga el teléfono**: el alta deja la cookie `iberia_dispositivo` y
    `cerrarSesion` borra esa fila antes de salir. En un teléfono compartido, los mensajes de uno le
    saldrían en la pantalla bloqueada al siguiente.
- **El permiso se pide dentro del canal, no en el login** (`NotificacionesNativas`, en el layout
  del canal): dos segundos después de entrar con sesión. Con el permiso dado, se registra en
  silencio cada vez que se entra; negado, no se insiste. Solo iOS: en Android `register()` cierra la
  app sin Firebase, y la de Android todavía no lo tiene.
- **El emisor es `lib/apns.ts`**: `node:http2` —APNs no habla HTTP/1.1, que es lo del `fetch` de
  Node— a `api.push.apple.com`, siempre producción (TestFlight y la tienda lo son), con un JWT ES256
  que se reusa 50 minutos y `apns-topic` = el bundle. No importa `server-only` para que
  `probar:apns` lo cargue: comprueba la clave contra Apple con el mismo código, mandando a un token
  inventado. **400 `BadDeviceToken` es el éxito** —la clave, el equipo y el topic autentican—; 403
  es que no.
- **Cuatro variables en Netlify** (`DESPLIEGUE.md`): `APNS_KEY_P8` (el `.p8` en base64, una
  línea), `APNS_KEY_ID`, `APNS_TEAM_ID` y `APNS_BUNDLE_ID`. Sin alguna, se avisa una vez en el
  registro y no se manda nada. **La clave es la de APNs del equipo `45TRWF6998`**
  —`AuthKey_9QWXFT269C.p8`, id `9QWXFT269C`, en la máquina de Santiago; nunca en el repositorio—:
  una clave de APNs sirve para todas las apps del equipo.
- **Universal Links**: `/.well-known/apple-app-site-association` (una ruta de Next, pública en
  `lib/supabase/sesion.ts`: Apple la baja sin sesión y no acepta redirecciones) declara `/entrar/*`,
  `/canal` y `/canal/*` para la app; `App.entitlements` lleva
  `applinks:iberiavenezuela.netlify.app`. **El enlace personal de WhatsApp abre la app**, y la
  sesión que acuña `/entrar/[token]` queda en su WebView; quien no tiene la app lo abre en Safari,
  igual que antes.
- **`PuenteNativo` (en el layout raíz) mueve la WebView**: el aviso tocado (`ruta` del aviso) y el
  enlace abierto (`appUrlOpen`). **Solo rutas del mismo origen**; lo demás se ignora. Va en la raíz
  y no en el canal porque las dos cosas llegan también sin sesión —el enlace de `/entrar` es la
  forma de entrar de quien no tiene clave— y la app arranca en el login. Capacitor guarda los dos
  eventos hasta que alguien los oye, así que lo que abrió la app en frío se atiende al montar.
  `/entrar` va con `location.assign`, no con el router: pone la cookie y redirige.
- **El flujo comprueba que el perfil traiga push y Associated Domains** antes de archivar: un perfil
  creado antes de activar alguno en el App ID hace fallar `codesign` a mitad del archivo.

## La app de Android (`android/`) — el canal en Google Play

La misma cáscara que la de iOS, para Google Play (PEN-14662), desde el 12 de noviembre de 2026. Lo
que falta para publicarla está en `PENDIENTES.md`.

- **`@capacitor/android` 8.5.3, fijo y a la par de `@capacitor/core`.** `android/` salió de
  `npx cap add android`: paquete `com.industriasiberia.canal`, nombre «Iberia», versión 1.0.0,
  `minSdk` 24 y `targetSdk`/`compileSdk` 36, los de Capacitor 8 (Google Play exige al menos 35).
  Lee el mismo `capacitor.config.ts`: `server.url`, `allowNavigation`, el agente de usuario y el
  arranque valen para las dos.
- **Las barras del sistema no tapan nada.** La página llega de borde a borde y se aparta con las
  `--seguro-*` de `globals.css`, como en el iPhone: el plugin SystemBars de Capacitor pasa a la
  WebView las medidas reales en `env(safe-area-inset-*)` (WebView 140 o más) o, con una más vieja,
  aparta la WebView de las barras y `env()` da 0. No hizo falta tocar el CSS. `MainActivity` deja la
  app siempre en modo claro —con el teléfono en modo oscuro, los iconos de la barra de estado salían
  blancos sobre el fondo claro— y activa el borde a borde también antes de Android 15.
  ⚠️ `SystemBars.style` en `capacitor.config.ts` no sirve para eso: también lo lee iOS.
- **El botón de «atrás»** lo atiende `PuenteNativo`, solo en Android: cierra la hoja o el menú
  abierto (`<dialog>`), si no retrocede, y en la primera página manda la app al fondo
  (`App.minimizeApp()`), sin cerrarla. Sin oyente, en la primera página no hacía nada.
- **Sin avisos al teléfono todavía**: `NotificacionesNativas` sigue siendo solo de iOS, porque en
  Android `register()` cierra la app si no hay Firebase.
- **App Links**: el `intent-filter` con `autoVerify` de `AndroidManifest.xml` declara `/entrar/*`,
  `/canal` y `/canal/*`, los mismos del archivo de Apple, y Android lo verifica contra
  `/.well-known/assetlinks.json` (una ruta de Next, pública en `lib/supabase/sesion.ts`). Ahí van
  el paquete y las huellas SHA-256 de los certificados, que son públicas. 🔴 **Falta la huella de
  Play App Signing**: Google vuelve a firmar lo que baja la gente con su clave, así que, después de
  la primera subida, se copia de Play Console y se agrega a `HUELLAS`; sin ella, los enlaces abren
  Chrome.
- **La clave de subida** es `iberia-subida` (RSA 4096, vence en 2059), en
  `C:\Users\santi\Desktop\iberia-secretos\android\`, con sus contraseñas en el `README.txt` de esa
  carpeta. Nunca en el repositorio: `.gitignore` excluye `*.jks` y `*.keystore`. Si se pierde, se
  pide en Play Console un reinicio de la clave de subida.
- **Se compila solo desde GitHub Actions**: el flujo «App de Android»
  (`.github/workflows/android.yml`), manual, en Ubuntu con JDK 21. Hace `cap sync`, decodifica el
  almacén, compila el `.aab` firmado (`bundleRelease`), comprueba la firma y lo deja como artefacto
  de la corrida. **No sube a Google Play**: el `.aab` se sube a mano en Play Console. Cuatro
  secretos: `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y
  `ANDROID_KEY_PASSWORD`.
  - `android/app/build.gradle` firma solo si están las cuatro variables (`ANDROID_KEYSTORE_PATH` y
    las tres de arriba): sin ellas, la compilación de depuración funciona igual.
  - **El `versionCode` es el número de la corrida** (`ANDROID_VERSION_CODE`, o `-PversionCode=N`;
    en local, 1). ⚠️ «Re-run» lo repite y Play lo rechaza: corrida nueva.
- **El icono y el arranque se generan**: `pwsh scripts/generar-marca.ps1 -SoloAndroid`. El icono es
  adaptativo —el rojo de fondo y «IB» en blanco al frente, que sirve también de icono temático—, con
  su versión clásica y redonda para Android 7. En Android 12+ el arranque lo dibuja el sistema: el
  fondo del canal con el icono al centro (`styles.xml`); `drawable/splash.xml` es el de respaldo, el
  logo sobre el fondo del canal. Se queda hasta que la página pinta, igual que en iOS.

## Reportar y bloquear (guía 1.2 de la App Store)

Desde el 6 de noviembre de 2026. La app deja que la gente se escriba, y Apple exige para eso poder
**reportar** lo que se lee, **bloquear** a quien molesta y que alguien reciba los reportes.
Migración `20261106120000_reportes_y_bloqueos.sql`.

- **Reportar** (`MenuModeracion`, los tres puntos de `components/canal/`): en una publicación (el
  feed y su página), en un mensaje —directo o de grupo— y en un comentario. Lo ajeno, nunca lo
  propio. Una hoja con siete motivos fijos (`MOTIVOS_REPORTE` en `lib/reportes.ts`, espejo del
  `CHECK`), unas líneas opcionales y la confirmación. ⚠️ **Los comentarios no tienen pantalla
  todavía** («se habilitan en la próxima versión»): el reporte y la ocultación ya los soportan en la
  base, pero hoy no hay dónde tocarlos. El día que se pinten, llevan `MenuModeracion` con
  `tipo: 'comentario'`.
- **Solo se escribe por `reportar_contenido()`**, `security definer`: comprueba que quien reporta
  puede leer lo reportado y que no es suyo, y **congela un extracto** en el reporte. Así el equipo lee
  el reporte sin entrar a las conversaciones —de un mensaje directo reportado solo se lee ese
  mensaje— y el reporte no cambia si el autor lo borra. Único por (quien reporta, qué reporta):
  reportar dos veces no abre dos y la respuesta es la misma.
- **Quien fue reportado no ve quién lo reportó**: `reportes` solo se lee con la casilla
  `modulo:reportes`, y el reporte no cambia nada visible para el autor. Quien reporta tampoco lee
  la tabla: se le confirma y ya.
- **El equipo los ve en Canal › Moderación** (`/sistema/nucleo/canal/moderacion`; `/dashboard/reportes`
  redirige desde el 20 de noviembre de 2026): `modulo:reportes` con ver y
  editar, de fábrica para Consultor. Por cada uno: qué decía, quién lo escribió, quién lo reportó,
  motivo y fecha. **Marcar revisado** y **Ocultar lo reportado**, que no destruye nada: mensaje y
  comentario pasan a `oculto`, una publicación a `archivado`, y «Restaurar» lo devuelve. Ocultar da
  por revisados todos los reportes de esa cosa. Las acciones van por `revisar_reporte()` y
  `ocultar_contenido_reportado()`, que piden la casilla otra vez en la base.
- **El directorio (`/canal/gente`) se abre de a 100** con «Ver N más» (`?ver=`), y dice el total real: hasta el
  20-nov-2026 cortaba en 200 y decía «200 personas». La búsqueda limpia comas, paréntesis y comodines antes del `or`.
- **Bloquear**, desde el directorio (`/canal/gente`), una conversación directa, un mensaje y una
  publicación; se deshace en `/canal/bloqueados` («Personas bloqueadas» en Mi perfil), en la fila del
  directorio y en el aviso de la conversación. Mientras A bloquea a B:
  - A no ve de B publicaciones, comentarios ni mensajes (en un grupo, los de B se ocultan **solo
    para A**: el grupo sigue). Ni el contador de no leídos los cuenta, y el hilo directo con B no
    se lista.
  - B no puede abrir un hilo directo con A, ni escribirle en el que ya había, ni pedirle conexión.
    En un grupo, B escribe igual y A no lo lee. **A tampoco escribe a B** mientras dure el bloqueo.
  - A no recibe el aviso al teléfono de lo que B escriba (`dispositivos_de_conversacion()`).
  - **A B no se le avisa.** `bloqueos` solo la lee quien bloqueó; lo único que B nota es que su
    mensaje no sale, y el aviso es genérico («No se pudo enviar…»). ⚠️ **Residual aceptado:** quien
    llame a la API a propósito puede sondear una escritura rechazada (escribirle a A y ver que la
    base dice que no, o ver que a A no le salen teléfonos en `dispositivos_de_conversacion`); es el
    precio de rechazar en vez de aceptar y descartar. Lo que sí está cerrado es preguntárselo a la
    base directamente.
- **Todo lo hace la base, no la pantalla.** Las preguntas viven en funciones `security definer` y no
  en la política: «¿A bloqueó a B?» lee una fila que B no puede leer, y una política que se
  pregunta por una tabla cerrada vuelve vacía en silencio (la misma salida que `participo_en`).
- 🔴 **Las que responden «¿esa persona me bloqueó?» viven en el esquema `privado`**
  (`privado.me_bloqueo`, `hay_bloqueo`, `conversacion_bloqueada`, `bloqueo_al_sumar`), no en `public`.
  Una función `security definer` con EXECUTE para `authenticated` en un esquema expuesto la llama
  cualquiera por PostgREST y, sin efectos, averigua quién lo bloqueó. Las políticas necesitan que el
  rol pueda ejecutarla, así que revocar no alcanza: se saca del esquema que la API sirve.
  **`privado` no puede añadirse a los esquemas expuestos de la API** (Settings > API; los de
  Supabase son `public` y `graphql_public`). Solo `he_bloqueado` («¿yo la bloqueé?») sigue en
  `public`: contesta sobre los bloqueos propios. La app no pregunta por el bloqueo ajeno: lo único
  que consulta es `he_bloqueado`, y lo demás lo rechaza la política. `probar:bloqueos` lo prueba
  con sesiones reales.
- ⚠️ **Los comunicados `oficial` se ven siempre**, hayas bloqueado a quien los firma o no: son la
  comunicación obligatoria de la empresa. En esas publicaciones el menú solo ofrece reportar. Lo
  demás del feed sí se oculta.
- ⚠️ **«publican los autorizados» era `for all`, y las políticas se suman con OR**: autorizaba
  también el SELECT de cualquier publicación a quien puede publicar, y filtrar solo «feed publicado»
  no habría escondido nada a esas personas. La migración la parte en insert, update y delete; el
  SELECT queda en una sola política. Al tocar la RLS de un recurso con una política `for all`,
  mirar qué lee de más.
- ⚠️ **Los mensajes ocultos dejaron de leerse a nivel de base**: «leo mis mensajes» pasó de
  `estado <> 'eliminado'` a `estado = 'visible'`. Antes solo la pantalla filtraba el `oculto`.
- `probar:supabase` comprueba que las dos tablas existan y estén cerradas sin sesión, y que las
  funciones existan y se nieguen sin ficha o sin permiso.

## El adiestramiento (`/canal/adiestramiento`) — el curso de Ajito

Nueve lecciones por el teléfono para las ~200 personas que **no** van a las tres
formaciones presenciales. Es un capítulo del programa **IBERIA · Nuevo Sabor**, y lo
dicta **Ajito**, el personaje de la agencia: cabeza de ajo, cuerpo de ají, ojos verdes
y una ruedita en vez de piernas.

- **El guion manda, no el código.** Todo lo que Ajito dice está escrito palabra por
  palabra en `contenido/adiestramiento/`, con `00-reglas-del-guion.md` como norma. El
  código presenta ese guion; no lo inventa. Antes de tocar un texto de la interfaz, se
  cambia el guion.
- **La clase es un audio.** Nada de párrafos: cada lección es una nota de voz de 40 a 90
  segundos y el texto que la acompaña es **una línea** que dice qué hacer. La voz es
  sintética por necesidad, no por ahorro: las devoluciones se generan en el momento y
  tienen que sonar igual que la clase.
- **El reproductor tiene cuatro estados y cada uno cambia el color de la tarjeta entera**,
  no un detalle. Quien oye esto está de pie en un comedor con ruido, mirando el teléfono a un
  brazo de distancia: el estado se lee de un vistazo o no se lee.

  | | Tarjeta | Botón | Rótulo |
  |---|---|---|---|
  | sin oír | blanca | rojo con ▶ | la etiqueta |
  | cargando | blanca, borde rojo | rojo con anillo girando | «Cargando…» |
  | sonando | **dorada** | dorado con ⏸ | la etiqueta |
  | ya oído | blanca | gris con ✓ | «Ya lo oíste» |

  El dorado es `oro-300`, el destacado del canal: en una lista de ocho audios, el que suena
  se encuentra sin buscarlo. **No se metió un verde para «ya oído»** — la paleta del canal
  son tres familias a propósito y una cuarta rompe el lenguaje visual del producto entero;
  lo que separa «ya oído» de «apagado» es el **✓**, que es forma y no tono.
- ⚠️ **El estado sale de los eventos del `<audio>`, no de la promesa de `play()`.** Esa
  promesa resuelve cuando el sonido ya arrancó, así que entre el toque y ella hay un hueco de
  segundos con `preload="none"` y una conexión de planta — y ese hueco era justamente lo que
  no se veía. `playing` enciende el dorado, `waiting` vuelve al cargando si el buffer se queda
  corto a mitad, `ended` pone el ✓. Y cargando **no se pinta avance en la barra**: un trozo a
  un tercio del ancho se lee como «va por el 33%», que es un número inventado.
  `capturar:adiestramiento` comprueba los tres colores con `getComputedStyle`, no por captura.
- **La barra se arrastra**, como la de una nota de voz de WhatsApp, para volver a oír una
  frase o saltarse lo oído (desde el 26 de septiembre de 2026). Es un `<input type="range">`
  de 44 px de alto, `.barra-audio` en `globals.css`, y va **fuera** del botón que alterna:
  un control dentro de otro no se toca. ⚠️ Con `preload="none"` el archivo no existe hasta el
  primer toque y mover `currentTime` no hace nada: el arrastre se guarda y se aplica en
  `loadedmetadata`. Y **cada audio de la clase dice cuál es** —«3 de 8»—, contando solo los
  que suenan (de los dos cierres de la lección 8 suena uno); las devoluciones no llevan.
- **El turno se abre a medida que se oye** (`TurnoProgresivo`, 27 de septiembre de 2026). Un turno
  puede traer dos o tres audios seguidos, y salían todos de una: se veía el segundo antes de oír
  el primero, y los botones antes de oír nada. Ahora, en el turno actual, cada cosa —el audio
  siguiente, lo que lo acompaña, y al final los botones o el ejercicio— aparece cuando **sonó al
  menos la mitad** del audio de antes. ⚠️ Cuenta el tiempo que sonó, no la barra: arrastrarla
  hasta el final no abre nada. Los turnos de arriba y un turno ya contestado salen enteros.
  «Terminar la lección» es parte del cierre del último turno por lo mismo.
  ⚠️ **Y lo que contesta Ajito también se oye antes de seguir.** Con la devolución ya escrita, el
  turno siguiente salía y la manito se iba a su audio sin haberla oído. La página retiene el turno
  que sigue al ejercicio recién contestado hasta que suena la mitad de su devolución —la manito
  va en «Ajito te contesta»— y `DevolucionAjito` refresca al llegar a la mitad. Solo en la
  frontera: una devolución vieja sin oír más arriba no cierra lo que ya se pasó. Sin audio, no
  retiene.
- **La manito**: el audio que toca oír lleva una mano que toca su play, y el play late como los
  botones que avanzan. Se va apenas suena y se queda quieta con `prefers-reduced-motion`.
  `scripts/mirar-progresivo.mjs` recorre las dos cosas.
- **El ✓ de «ya oído» se guarda** en `avances.oidos` (27 de septiembre de 2026) **al oír la
  mitad** —antes, al terminar—, que es lo mismo que abre el turno: al llegar a la mitad de un
  audio, `marcarOido` lo anota con `marcar_oido()` —una sola sentencia, para que dos audios que
  terminan juntos no se pisen— y la página arranca cada reproductor desde ahí. Antes vivía solo en
  la página, y al recargar la lección entera salía sin oír. Las devoluciones van como
  `devolucion-<clave>`. `scripts/mirar-oidos.mjs` lo recorre: oye, recarga y mira.
- **El botón que hace avanzar late** (`BotonSigue`, `.btn-canal-sigue`): un halo rojo que se
  abre y se apaga, apagado con `prefers-reduced-motion`. Al terminar un audio la pantalla se
  quedaba quieta y no decía qué tocar. Y **gira mientras la acción va y vuelve**: en una
  conexión de planta es un segundo o dos, y sin nada en pantalla la gente tocaba otra vez.
- **Las voces viven en `lib/voz.ts`, y son dos a elegir** (`VOCES`, desde el 26 de
  septiembre de 2026): `es-VE-PaolaNeural` —la de siempre, a `+12%` porque de fábrica va
  lenta— y `es-VE-SebastianNeural`, las dos venezolanas de Azure. Quien hace el curso escoge
  en el índice («Mujer» u «Hombre»); queda en `matriculas.voz` y vale para la clase grabada
  **y para las devoluciones**, que `hablar()` genera con esa misma voz: si la clase la dijera
  una y la devolución otra, habría dos Ajitos. El guion se escribe en crudo: `aSSML()` arma
  los párrafos y aplica velocidad, tono y pausas.
  - **Cada voz tiene su carpeta**: la de mujer, las rutas de siempre (`leccion-NN/`, en el
    disco y en el bucket); la de hombre, `hombre/leccion-NN/`. `generar:audios` graba las
    dos, cada una con su huella, y `subir:audios` sube las dos.
  - **Si a la voz elegida le falta un audio, la ruta sirve el de la de siempre**: un audio
    nuevo del guion que todavía no se grabó con las dos no deja a nadie en silencio.
  - **Las dos van a las mismas 192 palabras por minuto**, medidas sobre el audio con
    `medir:ritmo`, que arranca con Paola a `+12%` de testigo: si el testigo no da ~192, el
    que está mal es el método.
- ⚠️ **En SSML, un salto de línea del guion es una pausa, y las citas del markdown están
  ajustadas a 78 columnas.** O sea que Azure metía un silencio en mitad de cualquier frase
  partida —entre «Me» y «parece bien»—. `aSSML()` deshace los saltos sueltos: **la pausa la
  marca el renglón en blanco**, que abre `<p>`. Cuatro pausas falsas menos en el Audio 1 de
  la lección 0, y el curso pasó de 21 min 40 s a **20 min 02 s** diciendo lo mismo.
- ⚠️ **Y `mstts:silence type="Sentenceboundary"` se SUMA al silencio que Azure ya pone.**
  Con las frases cortas que Ajito habla por diseño, 180 ms sumados a cada punto lo
  convertían en una lista de frases sueltas. Va como **`Sentenceboundary-exact`**, que fija
  el valor. Y no se puede quitar del todo: sin la directiva, `es-VE` pone unos 900 ms.
- **El ritmo se mide sobre el audio, no con cronómetro sobre el texto.** El objetivo son
  **192 palabras por minuto** y se comprueba leyendo el WAV: RMS en marcos de 10 ms, las
  rachas por debajo del umbral son las pausas. Cronometrando el texto, el `+16%` de agosto
  parecía dar 192 y el audio real iba a 174. Con los dos arreglos de arriba, `+12%` da 192 y
  los 70 audios juntos miden 191.
- **El guion es datos, no solo prosa.** `lib/guion.ts` lo lee y `generar:guion` deja
  `contenido/adiestramiento/guion.json`, que es lo que recorre la página de la lección.
  El markdown sigue siendo la única fuente; el JSON es su sombra y se regenera. El mismo
  comando **comprueba que el guion y `lib/adiestramiento.ts` estén de acuerdo**: cada 🎯
  lleva su clave y esa clave existe en el catálogo de esa lección.
- **Dos fuentes a propósito.** El guion manda el orden y lo que Ajito dice;
  `lib/adiestramiento.ts` decide qué se le pide a un montacarguista y qué a una cocinera.
- **La lección se entrega turno a turno, no de una.** Un *turno* va desde donde se quedó
  hasta el próximo botón o ejercicio — donde Ajito se calla y espera. Los turnos salen de
  `turnosDe()`, y en cuál va cada quien vive en `avances.paso`: quien deje la lección por
  la mitad la retoma donde estaba, que es lo que Ajito promete en la lección 0. Los
  turnos anteriores quedan arriba, como en un chat.
- ⚠️ **Pero no se pasa de un ejercicio que Ajito no ha contestado.** Guardar la respuesta
  adelanta `avances.paso` en el acto —lo dicho es lo que no se puede perder— y la
  devolución llega segundos después; hasta el 26 de septiembre el audio siguiente salía
  debajo mientras Ajito seguía «viendo lo que le mandaste». La página corta en el primer
  ejercicio con respuesta y sin devolución; **la que ya falló no retiene** —tiene fecha sin
  texto y su botón de reintentar—, y por eso `DevolucionAjito` refresca también al fallar.
- **Lo grabado no dice el nombre de nadie.** El audio es uno solo para las doscientas
  personas; hasta el 26 de septiembre el Audio 2 de la lección 0 le decía a todo el mundo el
  nombre de una trabajadora de ejemplo, y el 1 de la lección 3 la llamaba por su apodo. El
  nombre, el cargo y el área van en la **tarjeta del padrón** (`🖼 **Tarjeta del padrón**` en
  el guion, clase `padron` en `lib/guion.ts`), y Ajito dice de dónde los sacó.
- **«No soy yo» abre dónde escribir quién es** (`QuienEres`): el nombre —obligatorio— y el
  área —solo si también está mal—. Queda en `correcciones_padron` como **aviso para Capital
  Humano, no como dato**: el padrón no se toca desde el teléfono, porque de ahí salen los
  certificados. El equipo lo ve arriba de Organización y personas › Personas (y en la pestaña Accesos de la
  ficha de la persona) y lo saca con «Ya se le pasó». Lo que decía el padrón lo congela un trigger —no lo manda el navegador—, y
  lo único que cambia en el acto es `matriculas.nombre_corto`: Ajito deja de llamarla por el
  nombre que estaba mal. `probar:adiestramiento` comprueba que solo su dueño la escribe, que
  no se la da por resuelta y que otra persona no la lee.
- **El apodo de la lección 0 se guarda** en `matriculas.nombre_corto`, que es lo que dicen
  todas las consignas y lo que Ajito recibe como «a quien le contestas se le dice…». Lo saca
  `sacarApodo()` con el modelo chico y salida estructurada, en paralelo con la devolución, y
  se guarda antes de responder: el refresco que sigue pinta la consigna siguiente. Si la
  persona no dio ninguno —«como quieras»— se queda el que había. `apodoValido()` solo deja
  pasar letras y espacios, hasta 30: eso entra en cada petición al modelo. Reiniciar el curso
  lo devuelve al primer nombre del padrón.
- **Se contesta hablando, con foto o escrito, y ninguna vía está cerrada.** El guion
  dice cuál sale por defecto; el resto está a un toque — **la nota de voz, siempre**, también
  debajo de la caja de los ejercicios que se proponen escritos. Al tocar «Mandárselo a
  Ajito», **Ajito sale pensando en el acto**: la caja pinta ya lo que se va a ver cuando
  vuelva la acción, y si no se guardó devuelve el texto con un aviso (`responder` dice si
  guardó). La transcripción usa el endpoint
  clásico de Azure en `es-VE` —el rápido devuelve 429 en el recurso de Iberia— y por eso
  el navegador convierte a WAV 16 kHz en `lib/wav.ts` antes de subir. **Siempre se
  muestra lo que se entendió y se puede corregir antes de guardar**: una transcripción
  mala sin confirmar es una respuesta mala guardada para siempre.
- **La foto se manda sola, sin nota** (27 de septiembre de 2026): al elegirla se sube y se
  guarda de una vez, con `texto` nulo. Antes había que escribir qué se le tomó, y era un paso de
  más para lo que el ejercicio pide. Por eso «hay respuesta» es texto **o** foto, en la página y
  en la ruta de la devolución, y la cita de lo que mandó es la foto misma, servida por
  `[numero]/foto/[clave]` con la misma regla que el audio de la devolución: la ruta se lee de
  la fila propia, no de la URL. `scripts/mirar-foto.mjs` lo recorre.
- ⚠️ **La nota de voz y la foto comparten `respuestas.media_url`** —el `.wav` o la imagen—, así
  que lo que decide si hay foto es `entrada = 'foto'`, nunca que haya archivo. Hasta el 27 de
  septiembre de 2026 la ruta de la devolución tomaba el `.wav` por una foto ilegible, contestaba
  sin guardar y ninguna respuesta hablada recibió devolución. **Toda salida de esa ruta que
  diga que sí tiene que dejar la devolución guardada**: la lección espera a que exista.
- **Las notas de voz y las fotos van a otro bucket que los audios de Ajito.** Los audios
  del curso los oye cualquiera con matrícula; lo que manda una persona lo lee ella y los
  editores, nadie más. La política lo comprueba con el dueño metido en la ruta:
  `respuestas/{empleado_id}/…`.
- **La lección 8 tiene dos cierres** —`Audio 6-A` si Ajito se va, `6-B` si se queda— y
  suena el que diga `cursos.asistente_libre_activo`. **Cada versión es su propio turno**
  (`Turno.version`, del «versión A/B» del título de la sección) y la página usa
  `turnosSegun()`, que deja el que toca y renumera: la despedida es el mismo turno con el
  interruptor en cualquier posición. ⚠️ Hasta el 27 de septiembre de 2026 las dos iban en un
  solo turno —la A no espera nada y se juntaba con la B hasta su botón— y con el interruptor
  apagado salían «Escríbeme cuando quieras» y «Preguntarle algo a Ajito» debajo del adiós:
  `segunInterruptor()` filtraba el audio y la ficha por sufijo, no el texto ni el botón.
- **Los audios se graban del guion, no de una lista aparte.** `generar:audios` lee los
  bloques `🔊 **Audio N**` de `contenido/adiestramiento/leccion-*.md` y deja los MP3 en
  `contenido/adiestramiento/audio/`. Es incremental: guarda un `.sha` con la huella del
  texto y de los ajustes de voz, así que cambiar una coma regraba un audio y cambiar la
  velocidad los regraba los 70. **Solo graba los audios numerados**, que son la clase;
  las devoluciones se generan en el momento.
- **Ajito no lleva género, y el trabajador tampoco.** El audio grabado lo oyen hombres y
  mujeres, y además **lo dicen dos voces**, una de mujer y una de hombre: nada de «estoy
  listo», «cuando estés lista». En lo generado sí se puede tratar a la persona según su
  nombre, que el padrón lo trae, pero Ajito sigue sin género.
- **El ejercicio bifurca por oficio, no por nivel** (`empleados.familia_oficio`). Bajo
  `nivel = 'planta'` conviven la operadora de envasado, la cocinera de pruebas y el
  vigilante. **Ante la duda va a `generico`**, que no es el descarte: es el ejercicio
  general, escrito para funcionar con cualquiera.
- **No se fotografía el área productiva y el teléfono no se usa en las líneas.** Ningún
  ejercicio pide una foto de una máquina, una etiqueta de proceso o un documento de
  trabajo: solo a la persona, a un compañero con permiso, o cosas de su casa.
- **Lo que la gente responde no lo lee su supervisor** ni quien modera el canal — solo su
  autor y los editores de Boosty. La RLS lo cumple; `puede_publicar()` no alcanza para leer
  `respuestas`. ⚠️ **Pero Ajito no lo anda diciendo** (27 de septiembre de 2026, pedido de
  Gabriel): se dice una vez, en la lección 0 —«se guarda, pero no le llega a nadie de tu
  trabajo»—, sin nombrar supervisores ni jefes, y ni los audios ni las devoluciones lo
  repiten. Un aviso en cada respuesta hacía que hablar con Ajito se sintiera vigilado. La
  regla está en `PERSONAJE` de `lib/ajito.ts`.
- **Ajito dibuja de verdad en la lección 4** (27 de septiembre de 2026), con OpenAI
  `gpt-image-2.5-flare`, elegido por Gabriel (`lib/dibujo.ts`; las mediciones, en
  `herramientas.md`). En los ejercicios `libre` y `escudo` la devolución va en **dos
  peticiones**, porque juntas rozaban lo que aguanta una función de Netlify:
  - **`[numero]/dibujar`** revisa primero el pedido con el modelo chico (`revisarPedido()`):
    `va`, `persona` —alguien de verdad— o `no_va`. Lo que no va no llega al generador: la
    devolución es **el texto fijo del guion** (`NO_VA` en `lib/dibujar.ts`, copia literal
    del guion: si cambia allá, cambia aquí) y la persona puede **pedir otro dibujo**, que es
    otra respuesta del mismo ejercicio. Si va, dibuja y guarda el WebP en su carpeta del bucket
    de respuestas (`respuestas.dibujo`). Sin poder revisar, no dibuja. El filtro de OpenAI
    queda detrás, de respaldo.
  - **`devolver`** encuentra el dibujo hecho, se lo pasa a Ajito como imagen
    (`imagenEsDibujo`) y Ajito lo comenta.
  - **En cada pedido se le dice que no agregue banderas, símbolos ni letreros** que no se
    pidan —`flare` los pone por su cuenta— y que, sin estilo pedido, haga ilustración: una
    imagen que parece foto es justo lo que la sección 4.6 enseña a desconfiar. Si se pide a
    Ajito, se dibuja a partir de su imagen (`referencias/ajito.png` en el bucket del curso)
    para que salga igualito, con el logo de su pechera.
  - ⚠️ **«Iberia» es la aerolínea para el generador.** A «una mayonesa voladora con el logo de
    Iberia» le pintó un avión con el logo de la aerolínea española. Cuando el pedido nombra a
    Iberia se le dice que es Industrias Iberia (`IBERIA_DE_VERDAD`) y se le pasa el logo
    verdadero como referencia (`referencias/iberia.png`, lo sube `generar:ejemplos`).
  - **WebP a 80**: 1024×1024 pesa unos 110 KB, contra 1,7 MB en PNG, y se baja con el plan de
    datos de un teléfono de planta.
  - **Los tres ejemplos de «Muéstrame»** salen del bloque `🖼 Tres ejemplos ya hechos` del
    guion (clase `ejemplos` en `lib/guion.ts`) y los dibuja `generar:ejemplos`, que es
    incremental y los sube al bucket. `scripts/mirar-dibujo.mjs` recorre la lección entera.
  - **La pregunta de campo de la lección 4 también se dibuja** (`dibujaEn()` en
    `lib/dibujo.ts`), pero ahí el dibujo es un extra: no se pidió un dibujo, se contestó qué
    cosa del trabajo sería más fácil de explicar con uno. El filtro tiene un cuarto veredicto,
    `nada` —no describe nada dibujable—, y con `nada`, `persona` o `no_va` Ajito contesta la
    pregunta **sin dibujo y sin la negativa**, que no tendría a qué responder. Con dibujo, la
    devolución es la de siempre de la pregunta de campo más una frase sobre el dibujo. El dibujo
    queda privado, como la respuesta: no se publica y no hay «Pedir otro dibujo».
  - **«Publicarlo en el canal», debajo del escudo, lo publica en el feed** —«Nuestra gente»,
    «Este es el escudo que construí con Ajito», firmado por quien lo hizo— y «Solo para mí»
    no publica. Publicar en el feed es de pocos (`puede_publicar()`) y el escudo vive en la
    carpeta privada de su dueño, así que `publicarEscudo` lo copia con la sesión de la
    persona al bucket `canal` —que lee cualquiera con sesión, y donde cada quien escribe solo
    en `escudos/<su empleado>/`— y `publicar_mi_escudo()`, `security definer` como el
    certificado, publica **solo el escudo propio**, solo si pasó el filtro, y una vez. La
    imagen la sirve `/canal/publicacion/[id]/imagen`, y en el feed va cuadrada y entera: en
    la franja de las fotos se cortaba el lema.
  - ⚠️ **`DevolucionAjito` lleva `key` por respuesta.** Tras un «no va» se reutilizaba el
    componente del pedido rechazado, que ya había pedido lo suyo, y el dibujo nuevo nunca se
    pedía.
- **`asistente_libre_activo` viene apagado.** Encendido, aparece «Pregúntale a Ajito» en
  el índice y la lección 8 se despide distinto. Por eso ese cierre está escrito en dos
  versiones. Ver «La conversación con Ajito», abajo.
- **Ajito se genera, no se edita a mano**, igual que la marca:

  ```
  pwsh scripts/generar-ajito.ps1     # assets/marca/ajito.png → public/marca/ajito.png
  ```

**Reiniciar el curso es solo de editores.** El botón vive en el índice de
`/canal/adiestramiento` y lo dibuja `esEditor(perfil)`: es herramienta de trabajo —para
volver a recorrer una lección hay que borrar el avance— y delante de las doscientas
personas de planta un botón que borra el avance es un accidente esperando. Borra de verdad:
avances, respuestas, los archivos de la carpeta del empleado en el bucket, y el certificado.
⚠️ **Sin política de DELETE, Postgres no se queja: filtra las filas y `delete()` devuelve
cero afectadas.** La primera versión decía «curso reiniciado» con los avances intactos, así
que la acción **mira el error de cada borrado y vuelve a contar antes de decir que sí**.

```
npm run sembrar:adiestramiento  -- --abrir   # clasifica oficios, matricula y abre
npm run probar:adiestramiento                # 25 comprobaciones de RLS reales
npm run capturar:adiestramiento              # iPhone 14 + panel, con el flujo
npm run probar:voz                           # 7 muestras de voz para elegir de oído
npm run generar:guion                        # el guion → guion.json, y lo comprueba
npm run generar:audios                       # graba los audios del guion con las dos voces
npm run generar:audios -- --voz hombre       # solo una voz
npm run generar:audios -- --revisar          # dice qué grabaría, sin llamar a Azure
npm run medir:ritmo                          # palabras por minuto sobre el audio, en escalera
npm run subir:audios                         # los sube al bucket privado
npm run capturar:oficios                     # el curso visto por los 8 oficios
npm run capturar:oficios -- --leccion 7      # otra lección
npm run probar:ajito                         # qué contesta Ajito, en 10 casos con filo
npm run probar:ajito -- --caso plata         # uno solo, para iterar el personaje
npm run generar:fichas                       # las 10 fichas de bolsillo, del guion
npm run subir:fichas                         # al bucket privado
npm run generar:ejemplos                     # los 3 dibujos de ejemplo de la lección 4, y los sube
npm run probar:certificado                   # 33 comprobaciones · guardas, lección 8, sin cédula, imagen y canal
npm run probar:recordatorios                 # 38 comprobaciones · la escalera y los mensajes
```

## La conversación con Ajito (`/canal/adiestramiento/ajito`)

«Preguntarle algo a Ajito», al final de la lección 8 con el interruptor encendido, y
«Pregúntale a Ajito» en el índice. Un chat como los de inteligencia artificial, con varias
conversaciones (`charlas_ajito`, `charla_mensajes`): se le escribe, se le habla o se le
manda una foto; contesta escrito y hablado, con la voz del curso, se acuerda de lo que se
habló, busca en internet y dibuja.

- **Quién entra** (`contextoCharla()` en `lib/charla.ts`): con matrícula, y el interruptor
  encendido —o, apagado, solo los editores, para probarlo—. Lo leído lo lee su autor y los
  editores, como las respuestas del curso.
- **Es el mismo Ajito.** El personaje de `lib/ajito.ts` va en piezas: `comoHablas()` y
  `REGLAS` son comunes; la devolución lleva `EN_EL_CURSO` y `FORMA_DEVOLUCION`, la
  conversación `EN_LA_CHARLA` y `FORMA_CHARLA`. Una regla nueva de Ajito va en `REGLAS`.
- **Cuatro pasos, como en los ejercicios**: `mandarAAjito` guarda lo que dijo la persona
  —primero y aparte—, `contestar` pide la respuesta, `dibujar` hace el dibujo si el modelo lo
  pidió con su herramienta, y `voz` la pone a hablar. `contestar` es idempotente. El dibujo
  pasa por el mismo filtro y el mismo generador de la lección 4, y lo que no va recibe el
  texto del guion.
- **Tope de 40 mensajes al día por persona** (`TOPE_DIARIO`): cada uno es una llamada al
  modelo grande, y a veces un dibujo.
- Todo lo suyo va a `respuestas/{empleado_id}/charla/` del bucket privado, así que
  `barrerCarpeta` lo recoge.

```
node --env-file=.env.local scripts/mirar-charla.mjs [--base http://localhost:3001]
```

Recorre el chat en un iPhone 14 con una cuenta de prueba del equipo: la entrada desde el
índice, la fecha, la voz, la memoria, un dibujo, recargar, «Nueva», y que otra persona no
lea ni escriba en la conversación ajena. Gasta unos centavos.

## El empujón (`/sistema/nucleo/formacion/recordatorios`)

El curso es a su ritmo y los gerentes piden que avancen. Entre esas dos cosas hay un
hueco: doscientas personas que empiezan la lección 0 un martes y no vuelven.

- **Está construido para funcionar sin WhatsApp**, y eso no es un apaño: la cuenta de
  WhatsApp Business está pedida y va a tardar meses. Apagado, el panel prepara los
  mensajes con el nombre de cada quien y alguien los copia y los manda desde su
  teléfono. Un empujón que solo empuja cuando la integración esté lista no empuja nada
  durante los meses que tarde la integración — que es justo cuando la gente hace el curso.
- **La conexión se configura desde el panel, no desde el `.env`**: la va a pegar quien
  tenga la consola de Meta delante, y esa persona no despliega. El token es un secreto:
  RLS de solo administradores, y **el panel nunca lo pinta de vuelta** —ni enmascarado—,
  porque un token en pantalla es un token en una captura. Dejar el campo vacío lo
  conserva; si no, cambiar el nombre de la plantilla borraría la conexión.
- **Los textos están en `contenido/adiestramiento/recordatorios.md`**, no en el código.
  Misma regla que los audios y las fichas. Y llevan una propia: **no se reclama** — nadie
  tiene que explicar por qué no ha vuelto.
- **Se manda el escalón más alto vencido, no todos.** Quien lleva veinte días callado
  recibe el de los 13 y ya; despertarse con cuatro mensajes seguidos de Ajito es la forma
  más rápida de que alguien silencie la conversación. La pareja `(matrícula, escalón)` es
  única en la base, así que darle diez veces al botón no prepara diez mensajes.
- **Preparar y mandar son dos pasos**, para poder leer el texto antes de que salga.
  Doscientos mensajes con una errata de Ajito no se recogen.
- **Meta exige plantilla aprobada** para escribirle a quien no te ha escrito en 24 horas,
  y un recordatorio cae siempre de ese lado. Por eso el texto viaja como parámetro de una
  plantilla registrada y su nombre se configura en el panel.
- **`{enlace}`** es el del curso. El personal —el de `accesos`— se manda desde el padrón
  al matricular; ver abajo.

## El padrón (Organización y personas › Personas) y el enlace personal

*(Hasta el 30-nov-2026 vivía en «Padrón y accesos», `/sistema/personas/padron`, que hoy redirige: ver «Organización y
personas · el módulo único».)*

La mesa de trabajo de las ~200 personas: quién está, quién tiene teléfono, quién está
matriculado, a quién se le mandó su enlace y **quién ha entrado con él**. Desde ahí se
matricula en lote, se acuña el enlace y se manda.

**El enlace es la credencial.** Nadie de planta tiene correo corporativo, y pedirle a una
operadora de envasado que se invente una contraseña y la teclee con guantes es pedirle
que no entre. Toca el enlace que le llegó por WhatsApp y está dentro.

Eso obliga a tratarlo como lo que es —una contraseña—, y de ahí las reglas de
`lib/accesos.ts`:

- **El token no se guarda: se guarda su SHA-256.** Quien lea `accesos` —incluido quien
  tenga la clave de servicio— puede comprobar un token que le presenten, no suplantar a
  nadie. El texto en claro solo existe dentro del mensaje que se manda.
- **Caduca a los 120 días** (`DIAS_VIGENCIA`), que cubre la Fase 1. Un enlace en un chat
  de WhatsApp es reenviable y no puede quedar abierto para siempre.
- **Se puede volver a usar hasta entonces**, y cada uso se cuenta. El curso son semanas:
  un enlace de un solo uso obligaría a mandar uno nuevo cada vez. Y «mandado, cero
  entradas» es el dato que más dice — significa que no llegó, no que la persona no quiera.
- **Acuñar crea la cuenta a quien no la tiene**, con un correo interno derivado de la
  cédula (`v12345678@iberia.local`) que nadie va a usar nunca para entrar. Supabase
  necesita colgar la sesión de algo; la puerta es el enlace.
- `/entrar/[token]` comprueba el hash y **solo entonces** acuña un enlace mágico de
  Supabase con la clave de servicio y lo consume ahí mismo. Ese segundo enlace nunca sale
  al navegador. Y **no dice por qué falló**: caducado, inventado o de alguien que ya no
  está devuelven todos lo mismo, porque distinguirlos convierte la ruta en una forma de
  averiguar qué tokens existen.
- **`/entrar/[token]` redirige al origen de la petición, no a `NEXT_PUBLIC_SITE_URL`.** La
  cookie de sesión queda en el host que recibió el enlace; mandar a la persona a otro
  —una vista previa, `www` contra el dominio pelado— la deja sin sesión, en el login que el
  enlace viene a evitar. `NEXT_PUBLIC_SITE_URL` es para los enlaces que **salen** de la app:
  el del mensaje y el de los recordatorios.
- ⚠️ **Una cuenta creada desde Usuarios no nace enlazada a su ficha**, y el canal cuelga todo
  de la ficha (`empleados.perfil_id`): sin ella se entra al programa y se queda en «esa cuenta
  todavía no está asociada a una ficha del padrón». Le pasó el 27 de septiembre de 2026 a la
  primera cuenta de Iberia hecha para el canal. **Se enlaza en Usuarios** —al crear la cuenta,
  o después, en la cuenta de Iberia con canal que sale con el aviso ámbar—, y el panel propone la
  ficha que coincide con el nombre (`mejorFicha()` en `lib/coincidencia.ts`). Solo propone:
  con homónimos no elige nada. ⚠️ **Hay gente dos veces en el padrón** —las 17 fichas cargadas a
  mano en agosto, sin número de ficha, y la del listado de Capital Humano—; en un empate gana la
  que trae número. Las cuentas que se acuñan desde el padrón sí nacen enlazadas.
- **El padrón dice de quién es cada ficha** (27 de septiembre de 2026): su número de Capital
  Humano —sin número, «Cargada a mano»— y la cuenta que tiene enlazada. Y cruza dos cosas por
  el nombre (`cruzarPadron()` en `lib/padron-cuentas.ts`):
  - **La ficha de muestra repetida** —una cargada a mano que repite a una de Capital Humano—
    sale marcada, sin casilla, y ni se matricula ni se le acuña enlace: se usa la otra. Pasó con
    Martha Fuentes: se matriculó «Martha Fuentes», de muestra, en vez de la 4837.
  - **La cuenta que coincide**: la ficha sin cuenta cuya persona ya tiene una —la de su correo,
    creada en Usuarios— ofrece «Enlazar» en su fila, y **acuñar no le crea otra**: sin esa
    guarda, el enlace le hacía una cuenta nueva a la ficha y la de su correo seguía sin ficha.
  - Enlazar vive en `enlazarCuentaConFicha()`, que usan Usuarios y el padrón.
  - La búsqueda del padrón no distingue tildes: con `ilike`, «alvarez» no encontraba «Álvarez».
  `scripts/mirar-padron-cuentas.mjs` arma el caso con gente de prueba y lo recorre hasta la
  lección 0.
- **El cargo se escribe como se lee en el canal** (`legible()` de `lib/certificado.ts`): llega del
  listado de Capital Humano en mayúsculas, y el perfil, la gente, los mensajes y el feed decían
  «GERENTE GENERAL». Y el importador pone mayúscula también después de un guion: «García-ramos»
  salía así.
- **Para ver lo que ve alguien sin entrar con su cuenta**: `scripts/mirar-puertas.mjs --rol <clave>
  --como <ficha>` crea una cuenta de prueba con ese rol y los datos de esa ficha —nombre, cargo,
  nivel, área— y recorre el canal, el curso y el panel. Nunca se acuña sesión con la cuenta de un
  cliente.
- `/entrar` y `/canal/entrar` son las rutas públicas del enlace en `lib/supabase/sesion.ts`.
  Tienen que serlo: quien llega con su enlace **todavía no tiene sesión**. *(La otra pública
  nueva, desde el 23 de octubre de 2026, es `/privacidad`, para la app de iOS.)*

## El padrón real

`importar:padron` carga las 276 personas del listado de Capital Humano leyendo el `.xlsx`
**del bucket de archivos**, no de la carpeta de descargas de nadie: el expediente es la
fuente. Descomprime en un temporal y lo borra al salir, que es material bajo NDA.

- **La clave es la `ficha`**, no la cédula: es lo que usa Capital Humano y contra lo que va
  a venir el archivo con los datos de contacto.
- **`cedula` es opcional a propósito.** El listado de julio de 2026 no la trae, e
  inventarle una a 276 personas metería dato falso en la tabla de la que salen los
  certificados. Sin cédula no se acuña el enlace, y eso es correcto.
- **La sede no se deduce.** El archivo no la trae y adivinarla por centro de costo manda a
  alguien al ejercicio equivocado. `--sedes` enseña el reparto crudo, sin cargarlo.
- **Reimportar no pisa nada** (desde el 29-nov-2026): las diferencias se proponen al pipeline y la versión anterior queda en
  `empleado_version` (ver «Organización autogestionable»). Teléfono, correo, cédula y sede nunca se proponen desde el listado.

⚠️ **Una suite de verificación que corre contra producción no puede escribir.** Pasó:
`probar:supabase` comprobaba que `matricular_pendientes` existiera llamándola con el curso
real, y matriculó a 201 personas. Se comprueba con una clave inexistente: la excepción
prueba que la función está sin tocar dato de nadie.

⚠️ **Una vista que mira `accesos` no puede ser `security_invoker = on`.** La política de
esa tabla niega el SELECT a todo el mundo, así que la subconsulta vuelve vacía en
silencio y el panel dice «sin acuñar» de enlaces que existen — lo que lleva a mandarlos
dos veces. `padron_estado` y `accesos_estado` corren como su dueña y se cierran con un
`where public.es_editor()` dentro.

**El certificado no se lo puede fabricar quien lo recibe.** Es lo contractual del
adiestramiento y va registrado en Capital Humano, así que la política de `certificados`
—correctamente— solo deja escribir a los editores. La emisión pasa por
`emitir_mi_certificado()`, `security definer`, que comprueba dos cosas antes de
insertar: que la matrícula sea de quien llama, y que **las nueve lecciones estén
completadas de verdad** —las cuenta, no se fía del estado de la matrícula—. Es
idempotente: emitirlo dos veces devuelve el mismo código.

**Se emite al abrirse el turno del certificado de la lección 8**, no al terminar la
lección: ese audio dice «terminaste las nueve» y el certificado sale ahí mismo, con sus
datos, debajo de «Tu certificado» (la pieza `certificado` del guion). Llegar a ese turno
da la lección por terminada; la despedida viene después. Lo hace `cerrarLeccion()`
(`lib/cerrar-curso.ts`), el mismo que usa `terminarLeccion`. Si la emisión falla, la
lección igual queda terminada — perder el avance por no poder emitir un papel sería el
peor de los dos males.

⚠️ **Next memoriza los GET idénticos dentro de un mismo render.** El `select` del
certificado repetido después de emitir devolvía la respuesta vacía del de antes, y la
lección decía «se está preparando» con el certificado ya emitido. `cerrarLeccion` devuelve
la fila que emitió, y esa es la que se pinta. Vale para cualquier página que escriba y
vuelva a leer lo mismo en el mismo render.

**Los botones del certificado hacen lo que dicen** (`CertificadoAcciones`), debajo de la
hoja en la lección y en `/canal/adiestramiento/certificado`: **Guardarlo** baja la
imagen; **Mandárselo a alguien** abre el compartir del teléfono con la imagen adentro —un
enlace no serviría: pide sesión—; **Publicarlo en el canal** lo pone en «Nuestra gente»
por `publicar_mi_certificado()`, `security definer` como la del escudo: solo el propio,
una vez.

**La imagen la dibuja `next/og`** (`lib/certificado-imagen.tsx`, 1080 × 1440) con DM Sans
de `assets/fuentes/` (OFL), el logo y Ajito. El texto sale de `lib/certificado.ts`, el
mismo de la hoja: son dos maquetas —`next/og` no entiende Tailwind— y un solo texto.
🔴 **La que va al canal no lleva la cédula**; la que se guarda o se manda, sí.
⚠️ En Netlify la función no ve `public/` ni `assets/` si no se le dice: van en
`outputFileTracingIncludes` de `next.config.ts`. Y `next/og` exige `display: flex` en
toda caja con más de un hijo —`C.I. {cedula}` son dos— y encoge lo que no quepa: todo va
con `flexShrink: 0` y un espaciador que absorbe.

**Una sola hoja para dos públicos.** `components/certificado-hoja.tsx` la ve el
trabajador en su teléfono y también sale en `/sistema/nucleo/formacion/certificados/imprimir`,
que es de donde Boosty imprime los doscientos para que el Gerente de Planta los entregue
en mano. Si fueran dos maquetas, el papel y la pantalla dirían cosas distintas del mismo
curso, y el papel es el que queda. Los estilos de impresión están al final de
`app/globals.css`.

**Los datos van congelados en la fila**, no leídos del padrón: si la persona cambia de
cargo en noviembre, el certificado sigue diciendo lo que era el día que lo hizo.
🔴 **`certificados.cedula` no sale por la API** (desde `privacidad_programa`): se pide con `cedulasDeCertificados()` /
`conCedula()` de `lib/contacto.ts`, y la función solo la da a su dueño, al equipo editor y a quien tiene
`modulo:certificados` · ver **y** `modulo:empleados` · editar. Con solo Certificados, el lote impreso sale con el número de
ficha (`identificacion()`).
⚠️ **La cédula es opcional y el número de ficha la sustituye** (`identificacion()` en
`lib/certificado.ts`): el listado de Capital Humano llegó sin cédulas, y hasta el 27 de
septiembre de 2026 `certificados.cedula` era `not null` —ninguna de las 276 personas del padrón
real podía recibir su certificado, y la lección 8 decía «se está preparando»—. Ahora la fila
congela también `ficha`, y el certificado dice «C.I. …» o, sin cédula, «Ficha …». En el que va al
canal no sale ninguno de los dos. Y el
código va legible —`IB-AJITO-2026-0042`— porque alguien de Capital Humano lo va a
teclear copiándolo del impreso.

**Las fichas de bolsillo salen del guion, como los audios.** El texto de cada una está
en su bloque `🖼 **Ficha de bolsillo**` de `contenido/adiestramiento/leccion-*.md`, en
la cita de debajo. Cambiar una línea es cambiar el guion y volver a generar; nunca al
revés. Se dibujan con **Playwright**, no con GDI+ como la marca: esto es tipografía —
cuatro líneas que tienen que caber y leerse a un brazo de distancia—, Chromium ya sabe
hacerlo, y los `.ps1` solo corren en Windows.

**El tamaño se mide, no se calcula.** `medir()` baja la escala de 5 en 5 por ciento hasta
que el contenido deja de rebosar la tarjeta, y avisa por debajo del 70% — ahí el arreglo
no es encoger más, es escribir menos en el guion. La primera versión tenía los tamaños a
mano y la ficha de la lección 8 salió con Ajito cortado por abajo.

**La ficha hereda el `-A`/`-B` del audio que acompaña.** La lección 8 se despide de dos
maneras según el interruptor y cada despedida lleva su ficha; sin el sufijo heredado se
oye una despedida y se ve la otra.

**Ajito contesta desde `lib/ajito.ts`, y ahí vive el personaje.** **Sabe qué día y qué
hora es en Venezuela** —se le dice en cada mensaje; sin eso, «¿qué día es hoy?» salía como
«no tengo forma de saberlo» en la primera lección— y **puede buscar en internet solo donde la
persona pregunta lo que quiera** (`PUEDE_BUSCAR`: el primer toque y la lección 1), para el
clima o un resultado. ⚠️ **Nunca en la lección 7**, que enseña que no sabe lo de adentro de
Iberia, y la búsqueda va **sin `country`**: «VE» no está soportado y tumbaba la devolución.
Si la API rechaza la búsqueda, contesta sin ella. Son las mismas reglas
de `contenido/adiestramiento/00-reglas-del-guion.md` traducidas a instrucción: si una
cambia allá, cambia aquí el mismo día — es un solo Ajito, y quien oye el curso no
distingue qué salió grabado y qué salió del modelo. Cada ejercicio lleva además su
propia instrucción en el mapa `INSTRUCCION`: ordenar en pasos lo que en la lección 2 se
contó revuelto, sacar la cuenta del pasaje en la 6 **sin opinar de la plata de nadie**,
y decir «no sé» en la 7 — el único ejercicio donde acertar sería el fracaso.

`probar:ajito` **imprime lo que contestó**; eso es la verificación. Las reglas que pasa
por encima —largo, vocabulario prohibido, inglés, género, Markdown— cazan la regresión,
no la calidad.

**La clave sale de `lib/clave-anthropic.ts`** (Ajito, el asistente, los dibujos). Desde el
2-dic-2026 son dos, cada una en **su organización de Anthropic**, y el nombre dice de quién es:
`ANTHROPIC_API_KEY_IBERIA` (la del cliente, `6695249d-…`) es la que se usa, y
`ANTHROPIC_API_KEY_BOOSTY` («Boosty API», `e87efea8-…`) es el respaldo, que solo entra si la de
Iberia no está en el entorno (nunca porque falle: eso cargaría el consumo a Boosty sin que nadie
se entere). Hasta el 2-dic se usaba la de Boosty con el nombre `ANTHROPIC_API_KEY_SALDO`. La
`ANTHROPIC_API_KEY` a secas no se lee: en Netlify la puede poner su pasarela de IA. La función
**dice cuál eligió** y Administración › Asistente › Motor lo muestra («Cuenta de Iberia»). Se pasa
explícita al SDK; dejándosela adivinar tomaba la vacía.

⚠️ **Cambiar de organización no es solo cambiar la clave.** Las habilidades propias
(`asistente.config.habilidades`), los archivos de la Files API (`asistente.archivo.anthropic_file_id`)
y los contenedores de ejecución de código (`asistente.chat.contenedor_id`) son de la organización que
los creó, y con otra clave dan «no encontrado». Al cambiar: subir la habilidad con
`scripts/asistente/subir-habilidad.mjs` (quita sola los ids de otra organización) y poner en `null`
esos dos campos; el motor vuelve a subir los archivos y crea contenedores nuevos. ⚠️ **Y la dirección de la API, también explícita**: en Netlify el entorno trae una
`ANTHROPIC_BASE_URL` de su pasarela de IA, el SDK la tomaba sola, y la clave nuestra volvía con
un 401 sin cuerpo —en local funcionaba—.

La devolución **se pide aparte de guardar la respuesta**, y ese orden importa: lo que la
persona dijo es lo que no se puede perder, así que se guarda primero y siempre. Si el
modelo se cae, la respuesta está a salvo y sale un botón de reintentar.

**Y sale hablada, no escrita.** `lib/hablar.ts` la sintetiza con la misma voz de la clase
—si la clase la dijera una voz y la devolución otra, habría dos Ajitos— y la guarda en el
bucket privado bajo `respuestas/{empleado_id}/`, que es donde la política de dueño-en-la-ruta
ya la cubre. El texto va debajo del reproductor con audio o sin él: vale para quien tiene el
teléfono en silencio o está en el comedor con ruido. ⚠️ **Si el audio falla, el siguiente
toque lo sintetiza sin volver a preguntarle al modelo**: antes el atajo de idempotencia
devolvía «ya está» y la devolución se quedaba escrita para siempre. Solo se pide una
a la vez —la primera de la lección a la que le falte—: abrir una lección con cuatro
respuestas viejas no puede disparar cuatro llamadas con sus cuatro fotos. Una que falla
queda marcada con `devolucion_en` sin texto y **sale de la cola**, para no congelar
detrás de sí el resto de la lección.

**`capturar:oficios` es la verificación que no se puede saltar cuando se toca un
ejercicio.** Crea un trabajador de prueba por familia —con su sesión, su cargo y su
matrícula—, recorre la lección entera con cada uno y compara la consigna que salió en
pantalla contra la que dice `lib/adiestramiento.ts`. Es lo único que caza que a la
cocinera de pruebas le llegue el ejercicio del codificador de frascos. Borra todo al
salir, y barre por prefijo: recoge también lo que quede de una corrida que se cayó.

Los audios viven en el bucket privado `adiestramiento` y se sirven por
`/canal/adiestramiento/[numero]/audio/[pieza]`, que exige sesión, **matrícula en el
curso** y firma un enlace de 60 segundos. Nada de audio por URL pública.

`probar:adiestramiento` y `capturar:adiestramiento` **no piden contraseña**: acuñan la
sesión con un enlace mágico emitido con la clave de servicio y la inyectan como cookie.
La verificación deja de depender de que alguien esté delante para escribirla, y no toca
ninguna credencial. `probar:voz` sí necesita `AZURE_SPEECH_KEY` y `AZURE_SPEECH_REGION`.

`capturar:canal` mide lo que una captura no muestra: desbordes horizontales y objetivos
táctiles menores de 44 px.

⚠️ **Toda verificación que crea fichas de prueba barre su carpeta del bucket al borrarlas**
(`scripts/barrer-carpeta.mjs`). Borrar la ficha se lleva en cascada las filas, no los
archivos: hasta el 27 de septiembre de 2026 habían quedado 115 sueltos —fotos, audios de
devoluciones— en 101 carpetas sin dueño. `probar:supabase` falla si vuelve a quedar alguna.

## Plataforma Iberia (`/sistema`)

El sistema que reemplaza al dashboard para operar a Iberia (Etapa 1 + rediseño R0–R6, rama
`plataforma/etapa-1`). Plan: `plataforma/plan/` (fuera de git; el Anexo E es el rediseño).

- **Armazón** (`app/sistema/layout.tsx`): barra carbón (Ctrl K, «Datos al», Realidad/Escenario, Bs/USD,
  tasas —un solo cuadro con el dólar BCV que despliega el detalle al pasar el mouse, al enfocarlo o al tocarlo
  (`components/sistema/shell/barra-tasas.tsx`, 4-dic-2026); en el teléfono va dentro del menú—, punto de JD, «ver como»,
  campana, persona), riel de dominios y columna de módulos (salen de
  `control.modulo`: el plan es dato), zona de trabajo y panel de la ficha. En teléfono (≤ 900 px) todo
  eso va en un `<dialog>` (`MenuTelefono`). El layout lee todo **en una sola tanda** (`Promise.all`): una
  lectura nueva del armazón entra ahí, nunca después.
- **La barra sigue a los permisos** (26-nov-2026, Gabriel): «Datos al» y el punto de JD salen solo con algún módulo con
  historia por fecha (estructura, procesos, documentos, escenarios, dotación, costos, requisiciones, auditoría);
  Realidad/Escenario, con `sistema:escenarios`; Bs/USD, con costos, dotación o requisiciones. Buscar, las tasas, la
  campana, el soporte y la persona, siempre. Un control nuevo en la barra se amarra igual (`app/sistema/layout.tsx`).
- **Soporte de Boosty** (26-nov-2026): el botón «Ticket» (`SoporteBoosty`, `components/sistema/shell/soporte-boosty.tsx`) va en la
  barra antes del menú de la persona, con su nombre y correo, y abre el popup de tickets de portal.boosty.digital (Shadow DOM, con
  grabación de pantalla). Solo en `/sistema` (ni el Portal planta ni las apps) y **solo en el dominio de producción**: la clave
  del widget no vale en otro (localhost responde 403). ⚠️ Riesgo aceptado por Gabriel: el script se carga del portal y corre con la
  sesión de quien está dentro; si Iberia lo pide, se pasa a una copia fija revisada. Las pruebas que buscan `input[type=file]`
  excluyen el del widget (`:not(.bw-file-input)`).
- **Contexto en la URL**: `al` (fecha de los datos) y `esc` (escenario) los lee cada página con
  `leerContexto(sp)` y el menú los arrastra; la moneda, el riel y la columna van en cookies.
  `ficha=<tipo>:<id>` abre el panel **sin ir al servidor**: `fijar()` de `useContextoUrl` lo cambia con
  `history.pushState` (`SOLO_NAVEGADOR`), y lo mismo `abrirFicha` del lienzo y de los avisos. Con
  `router.push` la página entera se volvía a pintar en el servidor antes de traer la ficha (1,9 s → 0,9 s).
- **Las piezas, una sola vez**: `TablaServidor` + una **fuente** (`lib/plataforma/tablas*.ts`: consulta,
  columnas, permiso, ficha; `enMemoria` para las chicas) pinta `TablaDatos` con filtros en chips, orden,
  grupos, totales sobre lo filtrado, vistas (`ui.vista`) y exportación con la misma definición.
  `FichaObjeto`/`PanelFicha` (la arma `lib/plataforma/fichas.ts` con la RLS de quien mira; Esc cierra y
  devuelve el foco). `KpiMetrica` (sección de abajo). `Lienzo` (React Flow 12.12 + dagre) para el
  organigrama (`org.lienzo`) y el mapa (`sgc.lienzo`): la base hace las cuentas y el `diff` del escenario,
  el lienzo solo dibuja; en teléfono arranca en lista.
- **La ficha a página completa** (`/sistema/ficha/[tipo]/[id]`) lleva «← Volver» (`BotonVolver`: atrás si se vino de la app,
  si no al módulo) y las migas Mi día / dominio / módulo / tipo / objeto, con el módulo que calza con su `hrefModulo`
  (`moduloDeRuta`). La página se lo declara al menú con `RutaDeFicha`, y el riel marca ese dominio (24-nov-2026).
- **Esquemas**: `org` (estructura, escenarios), `sgc` (procesos, documentos), `flujo` (rutas y
  aprobaciones), `control` (módulos, catálogos, tasas, auditoría), `ui` (vistas, búsqueda, métricas),
  `nucleo` (línea de tiempo, avisos, tareas), `ia` (capacidades, propuestas, actividad). Las funciones que
  no se exponen van en `privado`.
- **El menú solo muestra lo que se puede marcar en Roles** (26-nov-2026, Gabriel: un usuario de prueba con «Usuario
  Iberia» veía todo Administración). `modulosVisibles()` (`lib/plataforma/servidor.ts`): Mi día, siempre (la Bandeja es su pestaña, no una entrada aparte de la
  columna desde el 4-dic-2026); un
  módulo con pantalla, si su casilla alcanza (o una de `RECURSOS_ALTERNOS`; `informe:*` = alguna sección del informe); el
  plan —planificados o sin pantalla— solo a quien lee la hoja de ruta (`modulo:programa`) o al nivel administrador; y un
  módulo con pantalla **sin** casilla, solo al administrador. 🔴 **Un módulo nuevo con pantalla lleva su `recurso` en
  `control.modulo` y ese recurso es una casilla de `MODULOS`**: si no, nadie más que el administrador lo ve. Cada casilla de
  Roles dice dónde abre en el menú («En el menú: …», `conMenu()` en `lib/permisos-servidor.ts`).
  `node --env-file=.env.local scripts/plataforma/probar-modulos-permisos.mjs [--rol <clave>]` lo comprueba: el código contra
  la matriz, cada módulo con su casilla, y el menú y las URL directas con una cuenta de prueba del rol.
- **Permisos**: recursos `sistema:*` de `lib/permisos.ts` (estructura, escenarios, procesos, documentos,
  perímetros, dotación, costos 🔒, requisiciones, aprobaciones, catálogos, auditoría, tasas,
  tasas-paralelo, ia, ia-actividad). La página pide su recurso con `requerirPermiso` y la RLS lo vuelve a
  preguntar con `puede()`; un aviso solo le llega a quien puede ver el objeto (`privado.puede_ver_objeto_de`;
  los de `nivel_ia`, que no tiene ficha, llevan a la bandeja — `tieneFicha()`).
- **Tasas**: `control.tasa_cambio` + `control.tasas_del_dia()` (el paralelo solo con
  `sistema:tasas-paralelo`, y su lectura queda registrada). Las captura `POST /api/tasas/capturar` con la
  cabecera `x-tasas-secreto` (`TASAS_SECRETO`; `?oficial` o `?paralelo` para una sola). 🔴 **El reloj es pg_cron**
  (`scripts/plataforma/montar-tasas.mjs`, secreto en Vault): BCV a las 4:50, 5:20 y 6:20 p. m. de lunes a viernes, completa
  a las 9, 13 y 17 h. Hasta el 4-dic-2026 era GitHub Actions, que llegaba con horas de retraso o no llegaba (PEN-15538: el
  3-dic no hubo tasa y la barra mostró la del 2 todo el día); `tasas.yml` quedó solo para lanzarla a mano. **La portada del
  BCV solo muestra la última publicación**: toda corrida con oficial rellena las fechas valor de los últimos 15 días que
  falten con el histórico de DolarApi (`/v1/historicos/…/oficial`, por fecha valor), y la verificación compara contra
  DolarApi de la misma fecha valor (su vigente va un día atrás).
- **IA**: toda capacidad nace en N0 y sube **un nivel a la vez** por la ruta `nivel_ia` (doble firma: revisa el
  Gerente de Tecnología de la Información, aprueba el Gerente General), nunca sobre su techo; bajar o apagar es inmediato.
  ⚠️ En producción esa ruta no tuvo firmantes hasta el 4-dic-2026 (sembrada antes del catálogo de cargos; la arregla
  `20261204140000_ruta_nivel_ia_cargos.sql`). El mismo día, NUC-PRO-IA-04 y -05 subieron a N1 **por excepción**, por
  instrucción de Gabriel (primera corrida), registrada en `ia.cambio_nivel` e `ia.actividad`; la próxima subida va por la ruta. Interruptor general y tope diario en Administración ›
  Gobierno de IA; lo que hace la IA queda en `ia.actividad`, que no se borra. Techo de NUC-DOC-IA-02: N4
  solo para metadatos internos; el estado vigente, N2.
- **PDF del subárbol**: el botón de los dos lienzos manda a `POST /sistema/pdf/subarbol` solo ids (la caja
  elegida y lo desplegado); el servidor relee la rama con la RLS, arma el cajetín (código, versión, datos
  al, fecha, «Uso interno») y lo imprime con Chromium (Playwright). Sin Chromium (Netlify) responde la
  misma hoja en HTML para imprimir desde el navegador. Sin costos.
- **Accesibilidad (WCAG 2.2 AA, R6)**: dentro de `.plataforma` el gris tenue (`marca-400`) es `#706a67`
  (≥ 4,5:1); el texto de un tono va con `TEXTO_TONO`, no con `COLOR_TONO`. **El nombre de un botón empieza
  por lo que se ve** (2.5.3): `Desplegable` usa su texto y deja `etiqueta` de `title`; solo uno de icono
  lleva `soloIcono`. ⚠️ Un `sr-only` dentro de una tabla con desplazamiento necesita un padre `relative`:
  si no, se sale del contenedor y ensancha la página en el teléfono.
- **Formación y padrón (integración del panel viejo, 20-nov-2026; reordenado el 30-nov-2026)**: el curso de Ajito
  (NUC-FOR, `/sistema/nucleo/formacion`) es hoy la pestaña **Formación** de Organización y personas, con sus vistas
  Curso de Ajito (las métricas `formacion_*`), Avance por área (cuentas, `ui.formacion_avance()`, con la puerta del
  tablero), Certificados (el lote para imprimir en `/imprimir` y «entregado en mano») y Recordatorios. El padrón es la
  lista única de **Personas** (`TablaDatos` con selección y acciones en lote, `lote`), y lo de cada quien, la ficha
  `persona` (`lib/plataforma/fichas/padron.ts`). Lo que se hace con el padrón vive una sola vez en
  `lib/padron-acciones.ts`. Las rutas viejas de `/dashboard` redirigen con sus parámetros. Ver «Organización y
  personas · el módulo único».
  En pruebas, `scripts/plataforma/importar-formacion.mjs [--audios]` copia de producción (solo lectura) el
  estado del curso: sin el token de WhatsApp, sin respuestas y, de `accesos`, solo el estado (nunca el enlace).
- **Pruebas, siempre contra el proyecto de PRUEBAS** (`SUPABASE_PRUEBAS_*`, cuentas
  `<rol>.pruebas@plataforma.local`): `dev-pruebas.mjs` (dev en el 3005), `produccion-pruebas.mjs` (build de
  producción en el 3007), `sql-pruebas.mjs` (SQL por la Management API, solo al de pruebas; `--registrar`
  anota la migración), y las suites `probar-colaboracion`, `probar-r5`, `probar-ia`, `probar-lienzo`,
  `probar-r6` (teclado, teléfono, pellizco, PDF), `probar-privacidad` (contacto del padrón, sesiones, archivos y notas del
  programa, cédula del certificado y las cifras que se cuentan, con sesiones reales; la línea de tiempo del programa, Ctrl K y
  el directorio del canal), `mirar-armazon`, `medir-rendimiento` y
  `medir-accesibilidad` (axe-core). Producción: `pasar-a-produccion.mjs` hace un simulacro de solo lectura
  y dice qué falta; con `--ejecutar --confirmo`, y el OK de Gabriel, lo hace.

## Los archivos de origen de los documentos (NUC-DOC, desde el 24 de noviembre de 2026)

Pedido de Gabriel: que los archivos del levantamiento (`Procesos Iberia/`, fuera de git) se vean y se descarguen desde la
ficha del documento. Migración `20261124020000_documento_archivos.sql`.

- **Se sube un PDF optimizado, no el original**, mientras producción siga en el plan gratis (1 GB de Storage para todo):
  los 3.714 archivos pesan 5,4 GB y en PDF optimizado caben en unos pocos cientos de MB. Los originales se suben con el
  plan de pago (`cargar-documentos.mjs --originales`) y la ficha ofrece entonces «Original».
- **La cadena** (las herramientas en `scripts/plataforma/documentos-pdf/`, con su `LEEME.md`; los datos y los PDF en
  `plataforma/_trabajo/documentos-pdf/`, fuera de git): `manifiesto.json` (cada archivo con su
  huella SHA-256 y los documentos que lo citan) → `word-pdf.ps1` convierte Word, Excel y PowerPoint a PDF con Office
  (COM, «para pantalla»), en tres tandas paralelas con `vigilante.ps1`, que mata el Word de una tanda si un archivo
  pasa de 150 s → `comprimir-todo.py` (PyMuPDF) re-muestrea las imágenes a 110 ppp en JPEG 60 y deja `pdf-final/` y
  `final.json` → `scripts/plataforma/cargar-documentos.mjs` sube y anota.
  - ⚠️ **Las tandas corren con `pwsh` (PowerShell 7), no con `powershell.exe`**: con la 5.1 el recorrido de los
    campos por COM se quedaba en bucle.
  - ⚠️ **Word rehace los campos DATE/TIME al abrir**: una «Elaboración» con campo TIME salía con la fecha de la
    conversión. `word-pdf.ps1` les pone la fecha en que se guardó el archivo, con su formato, y los congela; los
    vínculos a la red de Iberia (LINK, INCLUDEPICTURE) se congelan para no esperar a un servidor que no se alcanza.
  - ⚠️ **En PowerShell, leer una propiedad de un objeto COM muerto no falla: devuelve nulo.** Tras un error se cierra
    Office y se levanta otro; lo que falló queda en el registro de la tanda y no se reintenta.
  - ⚠️ **`rewrite_images` de PyMuPDF no hacía nada con los escaneos** (una imagen JPEG de 1664×2160 por página):
    `comprimir.py` re-muestrea imagen por imagen. Un informe de 9,6 MB quedó en 3 MB y se lee.
- **Qué sube y qué no** (`cargar-documentos.mjs`): entra lo que cabe en `--presupuesto-mb` (850 por defecto, contando
  los demás buckets), primero lo de documentos vigentes y lo liviano; lo demás queda `pendiente_plan`. Un archivo de
  un documento con `datos_sensibles` queda `retenido` (se sanea antes). Visio, Publisher e InfoPath:
  `sin_conversion`. En el bucket el nombre es la huella (`pdf/<huella>.pdf`), nunca la ruta del repositorio.
  Idempotente: volver a correrlo sube lo que falte y actualiza las filas.
- **Quién ve**: la RLS de `sgc.documento_archivo` y la política del bucket `documentos` preguntan por el documento con
  la sesión de quien mira, así que los perímetros sensibles cierran igual que la ficha. Nadie escribe con su sesión.
- **La ficha**: pestaña «Archivos de origen» (bloque `archivos`, `components/sistema/ui/archivos-ficha.tsx`). «Ver» abre
  la vista previa dibujada con **pdf.js** (`visor-pdf.tsx`, página por página al desplazarse): un `iframe` no sirve
  porque Chrome en Android no muestra PDF dentro de una página y Safari en el iPhone solo pinta la primera hoja.
  `pdfjs-dist` es dependencia de producción por eso. Las rutas: `/sistema/nucleo/documentos/archivo/[id]/ver` (el PDF en
  línea, desde el mismo origen) y `/descargar` (enlace firmado de 60 s; `?original=1` para el original).
- `node --env-file=.env.local scripts/plataforma/probar-documentos-archivos.mjs` lo recorre en pruebas: la pestaña, la
  vista previa dibujada (píxeles del lienzo), las rutas, el teléfono y que sin `sistema:perimetros` no se alcanza la
  fila, el objeto ni la ruta de un documento de perímetro.

## Toda edición pasa por aprobación (desde el 24 de noviembre de 2026)

Pedido de Gabriel: «las ediciones son escenarios también que tienen que pasar por aprobación», en estructura y en
procesos. Migraciones `20261124040000_cambios_con_aprobacion.sql` y `20261124050000_escenarios_completos.sql`.

- **Nada entra a la realidad sin firma.** Las pantallas no llaman más a `org.editar_plaza` y compañía: **proponen**
  (`proponer()` de `lib/plataforma/cambios.ts` → `org.proponer_cambio`). El cambio va al **borrador de cambios** de quien lo
  hace —un `org.escenario` de tipo `cambios`, uno abierto por persona— como una fila de `org.cambio` con la función de siempre
  y sus argumentos. Para `editar_unidad` y `editar_plaza` se guarda solo lo que cambia (`parche`) y al ejecutar se completa
  con el estado del momento: dos cambios a la misma plaza no se pisan.
- **Al proponer, la base simula el lote entero** contra la realidad de hoy (`org.simular_cambios`) y lo deshace: el error de
  siempre sale en el acto. **Al aprobarse** (`org.publicar_cambios`), el lote se ejecuta en orden, en la fecha elegida y **a
  nombre del autor** (`request.jwt.claim.sub`): la auditoría dice quién lo hizo y la solicitud, quién lo aprobó. Si la
  realidad cambió y ya no cuadra, la firma falla y nada se aplica. Devuelto: vuelve al borrador (si el autor abrió otro, se
  suman); rechazado: se descarta.
- **Qué pasa por aquí**: unidades, plazas, dependencias, dotación, movimientos de personas, cargos, costos 🔒, la aprobación
  del plan de dotación y el cruce SGC ↔ informe. El borrador del plan (sus líneas) sigue siendo un borrador; lo que se propone
  es aprobarlo. El cargo nuevo de una requisición lo crea `org.crear_cargo_de_requisicion` y entra con la requisición.
- **Quién aprueba**: un solo paso, por **casilla** (`flujo.ruta_paso.resolutor = 'permiso'`, `permiso =
  'sistema:cambios:editar'`, «Aprobar cambios» en Roles); el nivel administrador siempre. La misma ruta para los lotes de
  cambios, los escenarios de estructura y de procesos y las versiones de proceso (decisión de Gabriel). **Quien hizo el cambio
  no lo aprueba**, aunque sea administrador (`privado.puede_decidir_de`).
- 🔴 **La realidad ya no se escribe por la API**: sin políticas de insert/update/delete en las filas reales de `org.unidad`,
  `plaza`, `ocupacion`, `cargo`, `costo_referencia`, `componente_costo`, `control.parametro` y `sgc.proceso_cruce`, y sin
  EXECUTE para `authenticated` en las funciones directas. Antes, quien tenía «editar» cambiaba filas sin versionar. Las filas
  de un escenario de diseño siguen con sus políticas «diseñar escenario». Una pantalla nueva que edite la estructura **propone**.
- **La experiencia**: tras proponer, la celda sigue mostrando la realidad; por eso `avisarPropuesto()` lanza un aviso con
  enlace y sube el contador **«Mis cambios»** de la barra (`components/sistema/shell/mis-cambios.tsx`).
  `/sistema/nucleo/escenarios/mis-cambios` (desde el 30-nov-2026; `/sistema/cambios` redirige): el borrador (quitar, enviar con
  fecha y nota, descartar) y lo enviado; `/sistema/nucleo/escenarios/cambios/[id]`: el lote para quien aprueba (se decide en la
  Bandeja, donde el título lleva al lote).
- **El escenario de diseño** admite también, por plaza, «reporta a», estado, nómina y sede, y por unidad, sede y código; en
  procesos, los códigos SGC e informe. `org.comparar_escenario` los ve (antes la nómina, la sede y el código se perdían al
  publicar). **Enviar y publicar se niegan** (`org.choques_escenario`) si una plaza que cierra tiene gente vigente, o si algo
  que el escenario cambia se editó en la realidad después de su fecha base (publicar lo habría pisado). Al cerrar una unidad
  en el escenario, lo que le reportaba sube al jefe de afuera más cercano (antes quedaba sin jefe).
- **Lo nuevo de un lote se usa en el mismo lote** (desde el 29-nov-2026; antes era un límite): lo que un cambio crea (unidad,
  plaza, cargo, persona) recibe un id provisional (`org.cambio.provisional`, lo devuelve `proponer_cambio`) que los cambios
  siguientes usan como si existiera; al simular y al publicar, `ejecutar_cambio` lo traduce al real (`cambios.mapa`). No se
  quita del borrador lo que otro cambio usa. Ver «Organización autogestionable».
- Pruebas, contra PRUEBAS y con sesiones reales: `scripts/plataforma/probar-cambios.mjs` (14) y `probar-escenarios.mjs` (5).

## Organización y personas · cargos ↔ procesos (Fase 0, desde el 29 de noviembre de 2026)

Migraciones `20261129110000_catalogo_cargos.sql`, `20261129120000_cargo_proceso.sql` y `20261129130000_descripcion_cargo.sql`.
Insumos y hallazgos en `plataforma/_trabajo/estructura/` (fuera de git; los informes de cada carga, en `informes/`).

- **`org.cargo_proceso`**: qué hace cada cargo en cada proceso (`dueno`, `aprueba`, `revisa`, `ejecuta`, `apoya`, `informado`; la
  etiqueta en `ROLES_CARGO_PROCESO`). Se enlaza por **cargo**; `plaza_ref` solo cuando es de una caja (el dueño, o un cargo con
  varias plazas). Los genéricos de las plantillas («Gerente del Área», «Jefe Inmediato»…) van en `rol_generico`, no como cargos; el
  del área le llega al jefe de la unidad del dueño (`org.procesos_de_plaza`). Un vínculo por proceso × cargo × rol × plaza, con
  toda su evidencia en `evidencias` y la mejor en `documento_id` + `cita`. «Aprueba» nunca es sinónimo de dueño.
- **El dueño es uno** (`cargo_proceso_un_dueno`) y siempre igual a `sgc.proceso.dueno_plaza_ref`: confirmar otro dueño cierra el
  anterior y publica una versión nueva del proceso con él (`privado.fijar_dueno_proceso`; falla si hay una versión en revisión o
  programada); y una versión que se publica con otro dueño ajusta el vínculo sola (trigger `z_sincronizar_dueno`).
- **Escritura solo por propuesta**: sin políticas de escritura; `crear_vinculo_proceso`, `confirmar_vinculo_proceso(s)`,
  `descartar_vinculos_proceso` y `cerrar_vinculo_proceso` (y para el catálogo `ajustar_cargo` y `crear_cargo_historico`) son
  funciones de `org.proponer_cambio`, sin EXECUTE para las sesiones. El vínculo guarda `decidido_por` (el autor) y `aprobado_por`.
  Los sugeridos los carga el script con la clave de servicio. Lectura: `sistema:estructura` o `sistema:procesos`; las pantallas usan
  `org.cargos_de_proceso`, `org.procesos_de_cargo` y `org.procesos_de_plaza` (la cita sale solo si quien mira ve el documento).
- **El catálogo con historia**: `nivel` 1–8 (`NIVEL_CARGO`), `sinonimos` (cómo se escribe hoy), `nombres_anteriores` (cómo se llamó,
  con fecha y fuente) y los cargos que ya no existen como `activo = false` con `visto_hasta`: tienen su historia, no plazas ni
  vínculos nuevos.
- **La descripción de un cargo es un documento vivo** de tipología `descripcion_cargo`, con `sgc.documento.cargo_id` (uno vivo por
  cargo, `org.descripcion_de_cargo`): versiones, edición y la ruta «Documento del SGC» de siempre.
- Los scripts, en `scripts/plataforma/estructura/` (pruebas por defecto; producción con `--destino produccion --confirmo`; todos con
  `--revisar` e idempotentes), **en este orden**: `proponer-catalogo.mjs --como <correo> --enviar` (y que otra persona apruebe el
  lote) → `cargar-cargo-proceso.mjs` (alta y media como sugeridos, más las propuestas de dueño; resuelve con el catálogo
  APROBADO) → `separar-descripciones.mjs` (necesita aprobados los cargos históricos). `probar-cargo-proceso.mjs`: 32 comprobaciones
  con sesiones reales.
- **Las decisiones del dueño sobre el catálogo** (desde el 30-nov-2026, los 24 sinónimos dudosos): viven en
  `sinonimos-dudosos.csv` (columnas `decision`, `fecha`, `decidio`, `cargo_clave`, `confirmar`) y `proponer-catalogo.mjs` las
  propone como `ajustar_cargo` (lote aparte, otra cuenta aprueba). Quedan en la **`nota` del cargo**: `confirmado` escribe la frase
  «Sinónimos confirmados por el dueño el AAAA-MM-DD: «…»; «…».» (`fraseConfirmados`/`confirmadosDe` de `comun.mjs`; ⚠️ si alguien
  borra esa frase al editar la nota desde la ficha, el sinónimo vuelve a ser «débil» en los flujos); un nombre que es de un cargo
  histórico deja ese histórico `reemplazado_por` el que queda y su nombre como anterior (Analista de Comunicaciones → Coordinador
  de Comunicaciones). `por_area` = **no es sinónimo global**.
- **Nombres que se resuelven por ÁREA** (`NOMBRES_POR_AREA` y `cargoPorArea` en `comun.mjs`, un solo lugar para
  `cargar-cargo-proceso.mjs`, `cargar-flujos.mjs` y `separar-descripciones.mjs`): «Auxiliar de Oficina» → Auxiliar de Contabilidad
  en Finanzas/Contabilidad (contab, finanz, cuentas por pagar, CxP, tributar, impuesto, tesorer), Auxiliar del Servicio SST en
  Seguridad y Salud (SST, SSL, salud ocupacional/laboral, INPSASEL); en otra área, por confirmar. «Auxiliar» a secas → Auxiliar de
  Recursos Humanos solo en Capital Humano (el dueño lo confirmó, pero una palabra sola no empata en todo el catálogo). El área sale,
  en orden, de lo que el nombre dice entre paréntesis (también en la cita: «Auxiliar de Oficina (SSL)»), el `area_texto` del
  proceso, las unidades de la plaza dueña y el proceso principal del documento; manda el primer texto que calza con UNA área. En
  las descripciones, el área de la carpeta (`area_descrita`, título del contenedor). La regla manda sobre el cargo del mapa/CSV.

## Organización autogestionable (desde el 29 de noviembre de 2026)

Pedido de Gabriel: crear, reducir, fusionar y modificar cargos, plazas y personas desde la plataforma, y que todo quede como
versión anterior. Migración `20261129140000_organizacion_autogestionable.sql`. Todo entra por el pipeline de siempre
(`org.proponer_cambio` → aprobación por casilla → `org.publicar_cambios`, el autor no se aprueba) con la fecha del lote, que la
base deja a mano en `cambios.fecha` (`org.fecha_del_cambio()`).

- **Cambiar el cargo de una plaza** (`cambiar_cargo_plaza`; en la ficha de plaza, el dato «Cargo»): versión nueva de la misma
  plaza (mismo `ref`), así que conserva ocupantes, dueño de procesos y dependencias. Lo que el cargo viejo hacía en los procesos
  y toca a esa plaza pasa al nuevo (`privado.pasar_vinculos`: cierra el vínculo viejo con fecha y abre uno igual); los del cargo
  sin plaza se cierran solo si el cargo se queda sin plazas.
- **Cargos con historia**: `org.cargo_version` (vigencia daterange, como unidad y plaza) la escribe el trigger `z_cargo_versionar`
  en cada alta o cambio de nombre, familia, nivel, sinónimos, propósito o estado; un nombre que cambia entra solo a
  `nombres_anteriores`. **`org.estructura_al` nombra el cargo como se llamaba en la fecha.** Ficha de cargo: los campos van por
  `ajustar_cargo` (nivel 1–8 con `NIVEL_CARGO`), pestaña «Versiones», «Dar de baja (histórico)» (`dar_de_baja_cargo`: falla si
  le quedan plazas vigentes, firma en una ruta activa o es dueño de un proceso) y «Fusionar en» (`fusionar_cargos`: plazas,
  vínculos, descripciones —si el que queda ya tiene una viva, la del absorbido queda retirada colgada de él— y rutas pasan al
  que queda; el absorbido queda histórico con `reemplazado_por`, y su nombre y sinónimos se suman al que queda).
  ⚠️ El catálogo (`org.cargo`) muestra lo último aprobado aunque el lote rija en el futuro; la fecha vive en `cargo_version`.
- **Personas desde la plataforma** (`modulo:empleados` · editar para proponer): `alta_persona` («+ Nueva persona» en
  Organización y personas › Personas, con su plaza en el mismo lote —también una plaza nueva del borrador—),
  `editar_persona` (los datos de la pestaña «Datos de Capital Humano 🔒» de la ficha, con «Editar») y `egreso_persona` («Dar egreso»: con fecha y
  motivo; cierra sus ocupaciones y la deja inactiva —sin enlace ni directorio—; con fecha futura sigue activa hasta ese día y la
  apaga `org.aplicar_egresos()`, programado con pg_cron si existe). Columnas nuevas `empleados.fecha_egreso` (del directorio) y
  `motivo_egreso` (sin privilegio de columna).
  - **`public.empleado_version`** guarda cada versión de la persona (qué campos cambiaron, desde/hasta, origen, cambio, quién
    propuso y quién aprobó). La escribe el trigger `z_empleados_versionar` en **cualquier** escritura, también la clave de
    servicio. Lo sensible (cédula, teléfono, correo, ingreso, nómina, motivo del egreso) no tiene privilegio de columna: se lee
    por `public.versiones_empleado(id)`, que lo da solo al equipo editor y a `modulo:empleados` · editar.
  - 🔴 **En el lote, lo sensible viaja aparte**: `proponer_cambio` lo saca de `args`/`parche` a `org.cambio_sensible` (sin acceso
    para sesiones) y `ejecutar_cambio` lo devuelve al ejecutar. La descripción del cambio dice qué campo cambia, nunca el valor;
    quien aprueba con la casilla del padrón lo ve con `org.sensibles_del_lote(lote)`.
  - El trigger de columnas de `empleados` deja pasar lo que viene del pipeline (`empleados.por_propuesta`).
  - `scripts/importar-padron.mjs` **ya no escribe**: `--revisar` muestra las diferencias; `--como <correo> [--enviar]` las
    propone (altas y solo los campos que cambian; nunca teléfono, correo, cédula ni sede). Pruebas por defecto; producción con
    `--destino produccion --confirmo`. Quien no viene en el listado sale como posible egreso (se da desde su ficha).
- **Ver el tiempo** (Organización › Historial, arriba de la auditoría): «Comparar fechas» (`org.comparar_fechas(a, b)`: unidades,
  plazas —alta, baja, cargo, unidad, dotación, a quién reporta—, personas que entran o salen de plazas y cargos), con las métricas
  `dotacion_aprobada`/`dotacion_ocupada` a cada fecha, y la dotación al cierre de cada mes (`org.dotacion_por_mes`, hasta 36
  meses). Las dos corren como su dueña con la puerta `sistema:estructura` · ver (para nombrar también a quien ya egresó).
- `node --env-file=.env.local scripts/plataforma/estructura/probar-autogestion.mjs`: 42 comprobaciones con sesiones reales en
  cuatro lotes (provisionales, cambio de cargo de una plaza dueña, versiones, baja que choca, fusión, alta/edición/egreso,
  privacidad) y deja todo como estaba. ⚠️ Escoge cargos reales: si un cargo se queda sin plazas en la prueba, una baja suya
  pasa (pasó en la primera corrida y hubo que reparar pruebas a mano).

## Organización y personas · el módulo único (fases 1 y 2, desde el 30 de noviembre de 2026)

Encargo del dueño: un solo módulo para la estructura y la gente. Maqueta aprobada en
`plataforma/propuestas/organizacion-y-personas.html` (pestañas, fichas y las notas «Hoy → Queda en») y plan en
`plan-organizacion-y-personas.html`. Migraciones `20261130100000_organizacion_y_personas_menu.sql` (fases 1–2) y
`20261130110000_organizacion_y_personas_fases_3_a_5.sql`. **Ninguna casilla cambió**; lo que falta (fase 6, producción), en
`PENDIENTES.md`. Las fases 3–5 están más abajo («Cargos, cajas y escenarios»).

- **El menú** (fase 1). Dominios del riel (`DOMINIOS` de `lib/plataforma/dominios.ts`; la clave `organizacion` es el nuevo):
  **Organización y personas** (NUC-ORG, que se llama así, y NUC-FOR), **Procesos** (NUC-PRO, NUC-FRM, NUC-MEJ, NUC-ARC; NUC-DOC
  sigue oculto), **Seguridad y salud** (PER-SST, PER-MED, PER-PCP, planificados) y **Administración** con el **Portal planta**
  (NUC-CAN, mismas rutas `/sistema/nucleo/canal`: la app no se recompila). El dominio sale de `control.modulo.dominio` (la
  migración lo cambia) y `POR_CODIGO` lo repite para no depender de ella. Ya no hay dominio «Personas».
- **Talento y Administración de personal** (PER-TAL, PER-ADM) están `FUNDIDOS` en NUC-ORG: no salen como módulos en la columna;
  son cinco pestañas «Planificado» (`PLANIFICADAS_ORG`: Ingreso e inducción, Desempeño y competencias, Solicitudes y
  asistencia, Egreso, Nómina 🔒) en `/sistema/nucleo/organizacion/plan/[clave]`, con `recurso: 'modulo:programa'` (el plan solo
  lo ve quien lee la hoja de ruta o el administrador). `/sistema/modulo/PER-TAL|PER-ADM` lleva a la primera.
- **Las pestañas de NUC-ORG** (las de la maqueta): Resumen · Organigrama · Personas · Cargos · Plazas y dotación · Costos 🔒 ·
  Requisiciones · Escenarios y cambios · Formación · Conciliación · Historial · (Planificado). Una `Pestana` puede tener:
  - `alternos`: otra casilla que también la abre (Personas: `sistema:estructura` **o** `modulo:empleados` · editar);
  - `sub`: sus vistas, cada una con su ruta y su casilla (Plazas y dotación = Plazas + Plan de dotación; Formación = Curso de
    Ajito + Avance por área + Certificados + Recordatorios). La pestaña sale si alguna vista se puede abrir y lleva a la
    primera; `PestanasModulo` pinta debajo la barra segmentada. Así ninguna casilla se pierde (las páginas de Formación
    pintan la cabecera de NUC-ORG; quien solo tiene Formación ve NUC-FOR en la columna y solo esa pestaña);
  - `plan`: va al final, tras una raya y en gris (en la columna, bajo «Planificado»).
  🔴 Las pestañas se filtran siempre con `pestanasPermitidas()` (layout y cabecera); `moduloDeRuta`/`pestanaDeRuta`/`rutaActiva`
  cuentan las vistas, y si dos módulos reclaman una ruta gana NUC-ORG. ⚠️ Un `sr-only` dentro de la barra de pestañas
  ensanchaba la página 960 px: la barra que se desliza lleva `relative`.
- **Personas, la única lista** (fase 2, `/sistema/nucleo/organizacion/personas`, `lib/plataforma/tablas-personas.ts`): todas las
  del padrón —en plaza, sin plaza, sobre la dotación— con cargo (el de su plaza; «≠ padrón» si el padrón escribe otro, contando
  los sinónimos del catálogo), unidad, «En la estructura», cuenta, Portal planta (su enlace) y formación. Dos fuentes según la
  casilla: `padron` (`modulo:empleados` · editar: `padron_estado` + estructura + cuentas, con lote) y `personas`
  (`sistema:estructura`: el directorio de `empleados`, solo activas, sin nada del padrón; es la que puede leer el asistente
  de IA, `padron` sigue en `FUERA`). Las arman `leerPadron(al)` / `leerDirectorio(al, cliente)` de `lib/plataforma/padron.ts`.
  Filtros rápidos de la maqueta arriba (con su cuenta) y la lista de «No soy yo» de siempre.
  - **En lote**: Matricular, Acuñar enlace, Mandar por WhatsApp / Marcar mandados, **Enlazar cuenta**
    (`enlazarCuentasPropuestas`: el cruce se hace en el servidor) y **Mover a una plaza…** (estructura · editar): una acción de
    lote puede pedir un valor (`AccionLote.pide`: la plaza de destino y la fecha) y `propone`; `moverAPlaza` propone
    `mover_ocupacion` o, a quien no tiene plaza, `asignar_ocupacion` de titular (al borrador «Mis cambios»).
  - Desaparecen como pantallas «Padrón y accesos», la vieja Organización › Personas (solo ocupantes) y Formación › Avance por
    persona. **Las rutas viejas redirigen con sus parámetros desde `proxy.ts`** (`lib/plataforma/rutas-movidas.ts`;
    `/sistema/personas/padron` → Personas, `/sistema/nucleo/formacion/avance/personas` → Personas con `f.estado` → `f.curso`,
    `/sistema/modulo/PER-TAL|PER-ADM` → su pestaña): ⚠️ un `redirect()` dentro de una página de `/sistema` llega con la página
    en streaming (hay `loading.tsx`) y responde 200; las páginas viejas también redirigen, por si acaso.
- **La ficha de la persona** (`fichaPersona` en `lib/plataforma/fichas/organizacion.ts`) usa `Ficha.pestanasPropias`: solo sus
  secciones, sin Datos/Relaciones/Documentos/Aprobaciones/IA, y la línea de tiempo con comentarios al final de Historial
  (`lineaEn`). **Resumen** (con «Pide atención»: cargo distinto, sin plaza, cargada a mano, sobre la dotación) · **Cargo y
  plaza** (plaza, dotación, mover —propone—, trayectoria con «Terminar», rutas donde firma) · **Procesos** (`org.procesos_de_plaza`:
  los de su cargo y su plaza por rol, con «sugerido» y el documento) · **Formación** · **Accesos** (cuenta, si su rol entra al
  Portal planta, enlace y entradas, «No soy yo») · **Datos de Capital Humano 🔒** (la pestaña Padrón de antes: misma puerta,
  edición por propuesta y egreso) · **Historial** (versiones de `empleado_version` y la auditoría de sus plazas). Formación,
  Accesos y Datos de CH salen de `seccionesPadron` (`modulo:empleados` · editar); sin esa casilla no llegan.
- **Usuarios es una sola tabla de todas las cuentas** (desde el 30-nov-2026, Gabriel: la de Iberia con ficha salía aparte y no
  se le podía cambiar el rol ahí). Pestañas por `?vista=` (Todas · Iberia con ficha · Iberia sin ficha · Externas ·
  Desactivadas, con su cuenta) y búsqueda `?q=` sin tildes (nombre, correo, ficha). En cada fila: la ficha enlazada (abre la
  ficha de la persona; «Quitar») o, en una de Iberia sin ficha, «Enlazar» con la que coincide por nombre; el rol, que se
  guarda al elegirlo (`SelectorRol`); activar/desactivar y eliminar con segundo toque (`BotonEliminar`). «Crear usuario» abre
  el formulario en un popup (`NuevoUsuario`, `app/sistema/administracion/usuarios/controles.tsx`); la ficha del padrón es
  opcional al crear. `node --env-file=.env.local scripts/plataforma/probar-usuarios.mjs` (15, contra pruebas: popup, alta sin
  ficha, pestaña, rol y borrado). También en la ficha de la persona, quien tiene
  `modulo:usuarios` ve y cambia el rol, la desactiva o le quita el enlace (`manejarCuenta`, acciones `cuenta.*`); los perfiles
  ajenos solo los lee el nivel administrador (RLS de `profiles`). La ficha de la persona la abre la estructura, el padrón o
  `modulo:usuarios`.
- Los datos sensibles siguen cerrados igual: nada nuevo lee `empleados` fuera de las columnas del directorio, y lo del padrón
  sigue saliendo de `padron_estado` (`es_editor()`) y `contactosDe`.
- Pruebas (contra PRUEBAS, dev en el 3005): `probar-modulos-permisos.mjs [--rol …]` (suma que ninguna casilla del menú de `main`
  se pierde y que las rutas viejas redirigen con sus parámetros), `probar-privacidad`, `probar:padron` (apunta a producción
  por defecto: correrlo con las `SUPABASE_PRUEBAS_*` sobrescritas, `BASE_URL=http://localhost:3005` y `--email
  admin.pruebas@plataforma.local`) y `node --env-file=.env.local scripts/plataforma/mirar-personas.mjs` (riel, Personas con
  selección y «Mover a una plaza…», ficha en Accesos y Procesos, Administración › Portal planta y una ruta vieja, en escritorio
  y a 390 px; no escribe).

### Cargos, cajas y escenarios (fases 3, 4 y 5, desde el 30 de noviembre de 2026)

- **La ficha del cargo** (`fichaCargo`, `pestanasPropias`): **Descripción · Datos · Plazas y ocupantes · Procesos · Formación ·
  Versiones · (Costo 🔒) · Historial**. La Descripción es el documento vivo `descripcion_cargo` del cargo, pintado DENTRO de la ficha
  con el bloque `{ tipo: 'documento' }` (`DocumentoVivoFicha` en `ficha-tipos.ts`, `components/sistema/organizacion/documento-ficha.tsx`):
  las mismas piezas de la página del documento (`Bloques`/`Chip` viven en `components/sistema/procesos/bloques.tsx`, sin nada de
  servidor; `EditorSeccion` y `BandaEnvio` aceptan `alGuardar` para recargar el panel). Editar y enviar piden `sistema:documentos` ·
  editar y van por la ruta «Documento del SGC». Sin descripción, «Crear descripción» (acción `cargo.descripcion` →
  `sgc.crear_descripcion_cargo`): documento `II-21-40-023-<clave>` colgado del 3.6.11 con la v1 **en borrador de quien la pide**
  (identificación y propósito del catálogo). Los datos del catálogo están en «Datos» (por propuesta, como siempre). Procesos por rol
  con su evidencia (`org.procesos_de_cargo`, `lista` con `envolver`), los carriles por confirmar del cargo y las rutas donde firma.
- **`fp=<pestaña>`** en la URL abre una ficha en esa pestaña (`?ficha=cargo:<id>&fp=procesos`; las propias van sin `s:`).
- **Cargos › Por confirmar** (`/sistema/nucleo/organizacion/cargos/por-confirmar`, vista de la pestaña Cargos): los vínculos sugeridos
  (`org.vinculos_por_confirmar(p_cargo, p_proceso)`) y los carriles de flujo «sugerido»/«sin cargo» (`sgc.carriles_por_confirmar`),
  agrupados por proceso, con su cita, filtros (`tipo`, `rol`, `confianza`, `enlace`, `cargo`, `proceso`, `q`) y 20 procesos por página.
  Marcar uno a uno o el proceso entero y decidir en lote (`acciones.ts` de esa ruta): los vínculos se **proponen** (cada dueño con
  `confirmar_vinculo_proceso`; el resto en un `confirmar_vinculos_proceso`/`descartar_vinculos_proceso`) y la descripción del cambio la
  arma el servidor con la base; los carriles estrenan una **versión del flujo** (`guardar_flujo` con base + `enviar_flujo`; si la
  validación estricta no deja enviar, queda en el borrador de quien confirma). Un flujo con borrador o revisión abierta no se toca.
  ⚠️ La lectura se arma con CTE, no con subconsultas por fila: así tardaba 7 s y PostgREST la cortaba (`statement timeout`).
- **La caja del organigrama** (fase 4): la ficha de la plaza dice en Datos «La ocupa» y «En los procesos» (dueña de · aprueba ·
  ejecuta…) y tiene la pestaña **Procesos** (`org.procesos_de_plaza`); la unidad, sus procesos como dueña. `?caja=<id del lienzo>`
  (`p:<ref>` o `u:<ref>`) despliega, elige y centra la caja (`Lienzo.tsx`). En la página del proceso, **«Quién interviene»**
  (`components/sistema/procesos/intervienen.tsx`, `org.cargos_de_proceso`) enlaza la plaza dueña a su caja y cada cargo a su ficha.
  ⚠️ `org.ocupacion` → `public.empleados` **no se embebe** (otro esquema, PGRST200): la ficha de la plaza decía «vacante» con un
  titular adentro. Se leen aparte con `ocupantesCon()` (`lib/plataforma/fichas/organizacion.ts`).
- **Plazas y dotación** = vistas **Tabla · Árbol de dependencias · Plan de dotación** (las tres con su casilla). El árbol
  (`plazas/arbol`, `components/sistema/organizacion/arbol-dependencias.tsx`) cuelga cada plaza de su «reporta a» con las mismas filas
  de `ui.plazas(al, esc)` y abre la ficha sin ir al servidor. Tabla y árbol llevan las cuatro cifras de dotación del registro.
- **Resumen**: ocho cifras del registro (`dotacion_*` y las nuevas `personas_sin_plaza`, `cargos_sin_descripcion`,
  `procesos_sin_dueno` —complemento de `procesos_con_dueno` sobre `ui.procesos_base`— y `vinculos_por_confirmar`; las cuatro nuevas
  son SECURITY DEFINER con la puerta explícita y devuelven cuentas). «Lo que pide atención» lee esas cifras y `ui.alertas_organizacion`.
- **Escenarios y cambios** (fase 5) = vistas **Escenarios · Mis cambios**: la lista de escenarios de diseño (cambios contra la
  realidad de `ui.escenarios`, choques de `org.choques_escenario` para los borradores, autor) y los lotes propios. **Quien tiene
  `sistema:estructura` · editar diseña escenarios de estructura** aunque no tenga «Escenarios»: `org.puede_disenar()` en la base
  (políticas de `org.escenario` —sin abrir los lotes «cambios» ajenos—, de las filas de escenario de `unidad`/`plaza`,
  `crear_escenario_estructura`, `enviar_escenario`) y `puedeDisenar()`/`requerirDisenar()` en `lib/auth.ts`. Descartar sigue con
  «Escenarios · eliminar»; aprobar, con «Aprobar cambios» y nunca el autor. Los de procesos no cambian. `enviar_escenario` compara
  con `org.hoy()` (antes `current_date`, que de 8 p. m. en adelante ya es mañana en UTC y negaba enviar «hoy»).
- Pruebas: `probar-cargo-proceso` (sección 8: bandeja, cifras y «Crear descripción»), `probar-escenarios` (sección 4: un rol de
  prueba con solo «Estructura · editar» crea, edita, envía; ni él ni el lector se aprueban), `probar-modulos-permisos` (las rutas
  de «Mis cambios» redirigen). Capturas con `mirar.mjs` y `fp=`.

### Formación › Plan por cargo (desde el 30 de noviembre de 2026)

Qué formación pide cada cargo, de la maqueta. Migración `20261130120000_plan_formacion_cargo.sql`.

- **El dato**: `org.formacion` (catálogo: inducciones y adiestramientos colgados del documento del SGC que los regula, y el curso
  de Ajito, el único con `en_plataforma` = su avance lo lleva la plataforma) y `org.cargo_formacion` (cargo × formación:
  `obligatoria`/`recomendada`; `vigente` con su vigencia —la que deja de regir se cierra, no se borra— o `sugerido` hasta que
  alguien decide, y entonces `atendido`). Leen la estructura, el curso o Capital Humano (`privado.puede_ver_plan_formacion`).
- **Escritura solo por propuesta**: `fijar_plan_formacion` (el plan de un cargo: `{formacion_id: exigencia | null}`, solo lo que
  cambia; decidir atiende lo sugerido de esas formaciones), `crear_formacion` y `ajustar_formacion`, por `org.proponer_cambio`.
  Proponen `sistema:estructura` · editar o `modulo:empleados` · editar (`org.exigir_plan_formacion`); el autor no se aprueba.
- **La pantalla**: vista «Plan por cargo» de la pestaña Formación (`/sistema/nucleo/formacion/plan`, `org.plan_formacion(al)`):
  la matriz con ● obligatoria · ○ recomendada · — y «sugerida» punteada con su fuente, filtros (con plazas, con sugerencias, todo
  el catálogo) y «Editar»/«Decidir» por fila; abajo, el catálogo con su documento. La ficha del cargo (pestaña Formación) dice lo
  que rige y lo sugerido; la de la persona, lo que pide su cargo y quién lleva el cumplimiento (la plataforma solo el de Ajito).
- **La primera carga** (`scripts/plataforma/estructura/cargar-plan-formacion.mjs [--revisar] [--destino produccion --confirmo]`,
  idempotente): vigentes, por la instrucción de Gabriel de la primera carga, las dos que el SGC exige a todos (Inducción de SSL,
  II-24-31-002 §2 y §5.1; Inducción del cargo, II-21-40-014 e II-21-20-004); sugeridas (recomendada) las de BPF y del SGC cuando
  la descripción del cargo las nombra en «Conocimientos específicos» o «Perfil», con la frase como fuente.
- `node --env-file=.env.local scripts/plataforma/estructura/probar-plan-formacion.mjs`: 19 comprobaciones con sesiones reales
  (lectura, nadie escribe por la API, errores en el acto, el lote con el autor que no se aprueba, historia y sugerencias
  atendidas, formación nueva) y deja el cargo como estaba.

## El flujo del proceso (desde el 29 de noviembre de 2026)

Encargo del dueño: cada proceso con su flujograma de actividades por carriles (un carril por cargo ejecutor), decisiones, el
documento que se usa o se genera en cada actividad y los saltos a otros procesos. Migración `20261129150000_flujo_proceso.sql`.
Modelo e investigación en `plataforma/_trabajo/flujos/` (fuera de git: `modelo.md`, `cobertura.csv`, `visio.md`, el prototipo).

- **El dato**: `sgc.flujo` (uno por proceso y recorrido, colgado del `ref` del proceso) y `sgc.flujo_version` con el grafo en
  `contenido` (carriles con `cargo_id`/`rol_generico`/`externo`, el texto `escrito` del original y su `enlace`; nodos con tipo,
  carril, documentos, `otro_proceso`, fuente y `por_confirmar`; aristas con etiqueta y conector). Los tipos y la maqueta están en
  `lib/plataforma/flujos.ts` (puro: lo usan el servidor, el cliente y el cargador).
- **Ciclo**: `propuesta` (la carga o la IA, sin autor) → `borrador` (de una persona) → `en_revision` → `vigente` → `reemplazada`;
  o `descartada`. Una vigente, una abierta y una propuesta por flujo (índices parciales). **Nada se pisa**: guardar abre una versión
  nueva (`sgc.guardar_flujo`, al borrador propio), enviar una propuesta la copia a nombre de quien envía (`sgc.enviar_flujo`), y
  publicar deja la anterior y la propuesta «reemplazadas» en Versiones.
- **Aprobación**: tipo `flujo_version` con la MISMA ruta de las versiones de proceso y los lotes de cambios (un paso, «Aprobar
  cambios»); el autor no se aprueba (`privado.autor_de_solicitud`). Devuelto vuelve a borrador; rechazado, descartada. Al publicar,
  `sgc.publicar_flujo_version` reescribe `sgc.flujo_actividad` / `sgc.flujo_documento` (solo la vigente) y deja «Flujo vN vigente» en
  la línea de tiempo del proceso (`privado.objeto_de_solicitud` lleva los avisos al proceso).
- **Escritura y lectura**: sin políticas de escritura (ni la tabla ni la publicación desde la sesión). Lectura con `sistema:procesos`;
  un borrador, solo su autor y quien aprueba cambios. `sgc.validar_flujo(contenido, estricto)` revisa ids, flechas, carriles,
  cargos activos y documentos; al enviar exige además ejecutor en cada actividad, un fin y toda decisión con dos salidas
  etiquetadas. El selector del ejecutor lee `sgc.cargos_para_flujo()` (solo nombres del catálogo, con `sistema:procesos`).
- **La pantalla**: pestaña **Flujo** de la página del proceso (`?p=flujo&r=<recorrido>&fv=<versión>`; `ed=1` mantiene el modo
  edición tras el primer guardado). `components/sistema/procesos/flujo.tsx` lee con la sesión (un documento que no se ve sale
  «restringido»: código sí, título no) y `flujo-cliente.tsx` pinta el diagrama de `flujo-svg.ts` (calcado del prototipo), la lista
  (teléfono o botón «Lista»), el detalle y el editor (texto, ejecutor, enlazar el carril entero, documentos del proceso, salidas de
  la decisión, subir/bajar, agregar después, quitar). La bandeja lleva a `/sistema/nucleo/procesos/flujo/[version]`.
- **La carga**: `node --env-file=.env.local scripts/plataforma/procesos/cargar-flujos.mjs [--revisar] [--enlaces] [--destino produccion
  --confirmo]` lee `plataforma/_trabajo/flujos/flujos-armados.json` (lo arma `armar_flujos.py`, sin ids) y resuelve contra el destino:
  proceso por código (también el calculado del subproceso), documentos por código/alias/código anterior o por nombre, el original
  por huella, y cada carril contra el catálogo aprobado (`claveNombre` de la Fase 0). Lo que no empata queda «por confirmar» con su
  texto original. Idempotente por huella; no toca un flujo con trabajo de una persona. Corrige los dos Visio mal enlazados
  (→ 3.1.2.1 y 2.9.12) solo si el destino existe.
  - **La regla de empate del ejecutor** (corregida el 29-nov-2026: en 3.4.1 un paso del usuario cayó en «Asesor Comercial
    Multicanal» porque el catálogo tiene «Representantes de Ventas» como sinónimo): empatar por clave no basta. `resolverCarril`
    dice por dónde empató (nombre, sinónimo, nombre anterior) y si el sinónimo es **débil** (no comparte ninguna palabra del
    oficio con el nombre, sin contar el rango «analista», «jefe»… ni las siglas: «Informática» → TI sí calza); `enContexto` lo mira
    en su proceso: **rol genérico** (Usuario, Cliente, Proveedor, Solicitante…), **otra dirección** que la del dueño del proceso
    (la unidad que cuelga de la Gerencia General; la cúpula es transversal) y **sin evidencia** (ningún documento del proceso nombra
    ese cargo, `procesos-cargos.csv` de la Fase 0). Sinónimo débil o rol genérico bastan; otra dirección y sin evidencia, solo
    juntos (un montacarguista en un proceso de Seguridad está bien). Lo dudoso queda «por confirmar» (`sugerido`) con su texto
    original, la razón y el cargo como sugerencia, y no se junta en el carril del cargo. El informe (`informe-carga-<destino>.json`)
    trae `dudosos`, `cambios_enlace` contra la propuesta anterior y `textos` (cada texto de carril con su enlace, antes de juntar).
    Un sinónimo **confirmado por el dueño** (nota del cargo, ver «Organización y personas») no es débil (`via: 'confirmado'`), y un
    nombre histórico confirmado empata firme; «otra dirección + sin evidencia» sigue aplicando. Un nombre por área («Auxiliar de
    Oficina») pasa antes por `cargoPorArea`: del catálogo con la nota «En el original: …» si el área lo decide, sugerido si nombra
    a varios («… o Custodio del Registro»), sin cargo con la razón si el área es otra.
- **Los procesos con flujo parcial, armados por IA** (29-nov-2026): `plataforma/_trabajo/flujos/armar_parciales.py dossier` junta
  por proceso la caracterización, los cargos que nombran sus documentos y los recorridos **candidatos** ya armados (documentos
  principal y «también aplica», los del padre y recorridos de otro proceso con nombre parecido); la IA decide en
  `parciales/propuestas/<codigo>.json` (reglas y formato en `parciales/instrucciones.txt`: texto tal cual de la fuente, cada
  actividad con documento y dónde, el ejecutor con su evidencia o `null` = «Por confirmar», y **entrevista** si no hay material
  creíble); `armar` deja `flujos-parciales.json`, que el cargador sube junto a `flujos-armados.json` (siempre los dos: lo que no
  viene se apaga). Esas versiones llevan en `fuentes` `ia: true` y `que` (qué se tomó de cada una), y la pestaña dice «Armado por
  IA a partir de …» (sobrevive a las ediciones porque viaja en `fuentes`; `origen` es el de la fuente principal, sin migración).
  Los marcados para entrevista quedan en `parciales/entrevistas.json` y en `PENDIENTES.md`.
- Pruebas: `scripts/plataforma/procesos/probar-flujos.mjs` (25, sesiones reales, flujo de prueba propio que se borra al final) y
  `mirar-flujos.mjs` (escritorio y teléfono: detalle con teclado, Esc, edición que genera un borrador y lo descarta).

## Los tutoriales (desde el 24 de noviembre de 2026)

«Ver tutorial» en la cabecera del módulo abre un popup con el video de la pestaña activa (Gabriel: todas las de
Organización y autoridad y de Procesos; 18 videos de 30 a 60 s, ~29 MB). Migración `20261124030000_tutoriales.sql`.

- **El dato**: `ui.tutorial` (una fila por ruta de pestaña, con `recurso`) y el bucket privado `tutoriales`. Se ve con el
  permiso de la pestaña: el de Costos muestra cifras del perímetro de nómina. El video llega por
  `/sistema/tutoriales/video?ruta=…` (enlace firmado de una hora: el navegador pide trozos mientras se ve).
  `BotonTutorial` sale solo si la pestaña activa tiene video; una pestaña nueva no muestra nada hasta que se grabe.
- **Se graban, no se editan**: `scripts/plataforma/tutoriales/` (el método de los tutoriales de Security Solution). La app
  real contra PRUEBAS, en el build de producción del 3007 (`produccion-pruebas.mjs`: sin el indicador de Next), con
  cursor, subtítulos, portada y resaltado dibujados dentro de la página. Un guion por módulo en `guiones/`.
  ```
  node --env-file=.env.local scripts/plataforma/tutoriales/grabar.mjs organizacion [--solo plazas] [--subir]
  node --env-file=.env.local scripts/plataforma/tutoriales/grabar.mjs procesos --solo-subir --destino produccion --confirmo
  node --env-file=.env.local scripts/plataforma/tutoriales/probar.mjs [--produccion --email <cuenta del equipo>]
  node --env-file=.env.local scripts/plataforma/tutoriales/preparar-cuenta.mjs   # la cuenta de los tutoriales del asistente
  ```
  Antes de subir se mira la hoja de contacto (`capturas/tutoriales/<modulo>/<capitulo>-hoja.jpg`): un subtítulo que no
  calza con lo que se ve (pasó con «Dependencias» en Plazas) solo se caza mirando.
- ⚠️ **Si cambia una pantalla, se regraba su capítulo**: el video no se actualiza solo.
- ⚠️ `addInitScript` corre antes de que exista `document.documentElement`: el estilo se monta con el `body`. Y el
  contexto lleva `bypassCSP`.
- **Con voz** (26-nov-2026, decisión de Gabriel: Sebastián, la voz venezolana de Azure; Paola queda para Ajito). Un guion
  con `export const conVoz = true` (o `--voz`) narra cada subtítulo y la portada (`voz.mjs`: cada frase se sintetiza una
  vez y se guarda por su huella en `capturas/tutoriales/_voz/`); el subtítulo siguiente espera a que termine la frase, el
  video arranca cuando sale la portada y `mezclarVoz()` pone cada frase en su segundo con ffmpeg. Los de Organización y
  Procesos (24-nov) siguen sin voz. Pide `AZURE_SPEECH_KEY` y `AZURE_SPEECH_REGION`.
- **Los del asistente** (MI-ASI, 7), **Mis archivos** (MI-ARC, 2), **su administración** (NUC-IA, 7) y **Usuarios y Roles**
  enfocados en habilitar el asistente (NUC-IDN, 2) se graban con la cuenta `tutorial.pruebas@plataforma.local`
  («Gabriela Rondón», ficticia; `export const cuenta`), que siembra `preparar-cuenta.mjs` con datos ordenados: los de las
  suites ensucian la de administración. ⚠️ En la lista de Usuarios de pruebas hay correos reales (copias de producción): el
  guion los oculta del video. Usuarios y Roles usan `EncabezadoPagina`: el botón lo pone `TutorialDeRuta`.

## La validación grabada del to-be (desde el 4 de diciembre de 2026)

Encargo de Gabriel: en cada proceso, un botón para grabar la sesión **presencial** en la que se valida con el dueño cómo DEBE
quedar el proceso. **Se valida mirando el flujo** (corrección de Gabriel el mismo 4-dic: «la idea no es responder la
caracterización, sino mostrarle al dueño el flujo»): el dueño ve el diagrama, comenta cada paso y lo que cambia se edita ahí
mismo. La grabación es el insumo para ajustarlo. Migraciones `20261204100000_validacion_grabada.sql` (fase 1) y
`20261204120000_validacion_procesada.sql` (fases 2 y 3). Fases: **1** grabación con marcas y preguntas guía; **2**
transcripción y minuta; **3** propuesta de la IA para el flujo de cada recorrido y la caracterización, en la vista «Hoy |
To-be», que se pasa a borradores y se aprueba en **un solo paso** («Aprobar cambios»), no con las dos firmas. Desde el
4-dic-2026 (Gabriel: «la sesión de validación cambia el proceso con sus entradas y salidas y todo») la propuesta toca
también los documentos de cada paso, las decisiones y el texto de los **documentos del SGC** que rigen el proceso.

- **Dónde**: botón **«● Validar»** arriba del flujo, en la pestaña **Flujo** del proceso (quien edita procesos;
  `ValidarEnFlujo` de `components/sistema/procesos/validar.tsx` envuelve a `BloqueFlujo`). Pide participantes y
  consentimiento y prende la grabación; la barra queda fija arriba y el diagrama sigue a la vista debajo, editable. La ruta
  `/validar` (la página del recorrido por 16 secciones, hasta el 4-dic) redirige a `?p=flujo`. Pestaña **Validaciones**:
  las sesiones, el audio y las marcas.
- **La grabación no se corta al moverse por el flujo**: `ValidacionEnFlujo` (`validar-cliente.tsx`) envuelve al bloque y en el
  App Router los parámetros de búsqueda no reinician el estado, así que cambiar de recorrido o de versión, editar
  (`router.replace`/`refresh`) o tocar pasos no la desmonta. Con la sesión abierta, **un enlace que saca del flujo se bloquea**
  con un aviso (Ctrl + clic abre otra pestaña); si aun así se desmonta («atrás»), cierra el tramo y queda para «Retomar».
- **Marcas por paso**: el paso tocado en el diagrama llega por contexto (`useValidacionFlujo()` en `flujo-cliente.tsx`) y la
  marca («se confirma», «cambia»…) se guarda con `seccion = 'flujo'` y la nota «Paso «texto» (carril): nota» (sin paso
  tocado, «El flujo en general»), y desde las fases 2–3 también con `flujo_clave` (el recorrido) y `paso_id` (el id del
  nodo), que `sgc.marcar_seccion` recibe como `p_flujo`/`p_paso`.
- **Preguntas guía** (opcionales, plegadas al preparar): `sgc.pregunta_base` (una por sección, editable para todos) y
  `sgc.pregunta_proceso` (la específica), para cuando en la sesión también se habla de la caracterización. La propone
  **NUC-PRO-IA-04** (nace en N0, techo N2; en N1 en pruebas y, desde el 4-dic-2026, en producción) leyendo las 16 secciones (`lib/validacion/datos.ts`):
  ~15 s y ~USD 0,05 por proceso. Las escritas a mano (`origen = 'manual'`) no se pisan al volver a proponer. Grabando, la
  barra muestra la pregunta de cada paso y la del flujo.
- **Consentimiento obligatorio** (antecedente ENT-005): cada participante marca «Da su consentimiento» y el texto que se lee
  (`CONSENTIMIENTO`) queda guardado con la sesión; sin eso `sgc.iniciar_validacion` no abre la sesión.
- **Cómo aguanta 3 horas o más** (`lib/validacion/grabador.ts`): MediaRecorder corta partes de 15 s (opus 64 kbps, ~0,5 MB
  por minuto; Safari usa mp4). Cada parte va **primero a IndexedDB** y después **directo a Storage** (bucket privado
  `validaciones`, `<sesión>/<tramo>-<índice>.webm`), y se anota con `sgc.registrar_parte`, que solo la acepta si el objeto
  ya está. Se borra del equipo cuando el servidor la confirma. **Ni la grabación ni la subida pasan por el servidor de la
  app** (un despliegue a mitad de sesión no la corta). Sin red sigue grabando y sube al volver. Un **tramo** es una
  grabación continua: pausar, perder el micrófono o recargar la pestaña lo cierra y abre otro (`inicio_ms` lo ubica en la
  línea de tiempo). El tramo abierto vive en localStorage: al «Retomar» se cierra con lo que de verdad se guardó.
  `sgc.terminar_validacion` deja la sesión **«completa» solo si cada tramo está cerrado y sus partes están todas, seguidas
  y en Storage**; si falta algo dice qué, y forzado queda «incompleta» con la lista. Wake Lock, aviso de silencio (90 s) y
  aviso al cerrar la pestaña con algo por subir.
- **El crudo es inmutable**: sin políticas de update ni delete en el bucket, filas escritas solo por RPC (security definer,
  la sesión es de quien la abrió). Escuchan quien edita procesos (URLs firmadas; el reproductor une las partes en el
  navegador y corrige la duración «Infinity» de los webm). Un tramo cortado por una recarga termina a mitad de bloque:
  ffmpeg avisa «File ended prematurely» y lo decodifica entero.
- **Lo procesado (fases 2 y 3)**: al terminar, el navegador llama a `pedirProcesamiento` (`app/sistema/nucleo/procesos/[ref]/validar/procesar.ts`):
  `sgc.pedir_resultado_validacion` deja la fila en `sgc.validacion_resultado` («en_cola») y `lanzarProcesamiento()`
  (`lib/validacion/lanzar.ts`) la corre en la función de fondo `netlify/functions/validacion-background.mts` (en local,
  `after()`). El ejecutor (`lib/validacion/proceso/ejecutor.ts`, rutas relativas y sin `server-only`, como el motor del
  asistente) avanza por estados con candado (`tomado_hasta`):
  - **en_cola → transcribiendo**: une cada tramo entero —solo la parte 0 trae la cabecera y las demás empiezan a mitad de
    un Cluster, así que se concatenan en orden— y lo sube al bucket privado `validaciones-trabajo` (100 MB = ~3 h a
    64 kbps; un tramo más largo se corta en el borde de un Cluster con la cabecera delante; `audio.ts`). Con URLs firmadas
    crea un trabajo de **Azure Speech por lotes v3.2** (`azure.ts`: es-VE, separando hablantes, 1–6). El rápido da 429 en
    el recurso de Iberia; el de lotes acepta el webm de MediaRecorder.
  - **transcribiendo → analizando**: pregunta cada 15 s. Las frases quedan en `transcripcion` en la línea de tiempo de la
    **sesión** (`inicio_ms` del tramo + offset); los hablantes se nombran por tramo («T1·Voz 1»), y la minuta dice quién es
    quién. Borra los bloques y el trabajo de Azure. La función de fondo dura 13 min por invocación y se relanza sola mientras
    Azure sigue.
  - **analizando → listo**: **NUC-PRO-IA-05** (nace en N0, techo N2; en N1 en pruebas y, desde el 4-dic-2026, en producción) reserva por `ia.reservar_llamada_servicio`
    a nombre de quien pidió, lee con la clave de servicio la caracterización, la versión de cada recorrido que la pestaña
    Flujo le mostraba a quien grabó, las marcas, el catálogo de cargos, los documentos del SGC del proceso y la
    transcripción (`analisis.ts`), y Opus 5.5 responde con JSON de esquema fijo: la **minuta** (resumen, voces, acuerdos y
    pendientes con minuto) y la **propuesta**, todo con **cita y minuto**:
    - **flujo**: operaciones sobre los ids de los pasos: `editar_texto`, `cambiar_ejecutor`, `agregar_despues`, `quitar`,
      `agregar_documento`/`quitar_documento` (el documento del paso con su rol usa/genera/consulta), `editar_salidas` (el
      texto de las salidas de una decisión, por destino) y `agregar_decision` (una decisión tras un paso, con dos salidas o
      más a pasos que existen; reemplaza lo que salía de ese paso). Las dos últimas viven en `lib/plataforma/flujos.ts`
      (`etiquetarSalidas`, `agregarDecisionDespues`).
    - **caracterización**: el texto completo de cada campo del que se habló, entradas y salidas incluidas.
    - **documentos del SGC**: operaciones sobre los bloques (`editar_bloque`, `agregar_bloque`, `quitar_bloque`; las
      tablas y las imágenes no se reescriben) de hasta 8 documentos: primero de los que salió cada recorrido
      (`flujo_version.fuentes`), después los enlazados al proceso y los que citan los pasos. Solo de perímetro general y
      sin datos sensibles, en la versión vigente o, si no hay, la transcripción (la que copiaría un borrador).
    `depurar()` descarta lo que apunta a pasos o bloques que no existen, resuelve el ejecutor (carril del recorrido, cargo
    del catálogo, o `null` = «por confirmar») y el documento nombrado contra el catálogo del SGC (código, alias o título;
    si no está, queda por nombre). ⚠️ El esquema es plano a propósito: con un objeto anidado opcional y enums que admiten
    `null`, la API respondía «compiled grammar is too large» o «Invalid schema». Si la capacidad está apagada, queda
    **sin_ia** con la transcripción, y «Armar la propuesta» la retoma. Si algo falla, queda **fallido**, y «Reintentar» solo
    vuelve a analizar si ya hay transcripción.
  - **La revisión**: en la pestaña **Validaciones** (`validacion-resultado.tsx`) se ven el estado, que se refresca solo, la
    minuta, la transcripción y la propuesta. Cada minuto salta al audio, que se baja si hace falta. La propuesta va por
    recorrido con dos diagramas, **Hoy | To-be**: el to-be se recalcula al marcar y desmarcar con `aplicarCambios()` de
    `lib/validacion/proceso/propuesta.ts`, que es puro y la misma cuenta que usa la acción. La caracterización va campo
    por campo, hoy contra to-be, y el texto se puede retocar. Los documentos, bloque por bloque, hoy contra to-be
    (`aplicarCambiosDocumento()`, la misma cuenta que la acción).
  - **Crear las versiones nuevas con lo marcado** (`aplicarPropuesta`, con la sesión de quien acepta) abre una versión en
    borrador por recorrido con `guardar_flujo` sobre la misma base, escribe los campos en el borrador de la caracterización
    (`guardarCampoProceso`) y deja cada documento en su borrador sección por sección (`guardarSeccion` →
    `sgc.guardar_seccion_documento`, pide `sistema:documentos` · editar). Un documento con versión abierta, o cuya vigente
    cambió desde la sesión, no se toca y sale en los avisos. Lo anota con `sgc.anotar_propuesta_aplicada` (con la versión de
    la caracterización y de cada documento). Después, **Enviar a revisión** (`enviarLoAplicado`) usa `enviar_flujo`,
    `enviar_proceso` y `enviar_documento`. Nada entra sin la firma de otra persona.
  - **Lo descartado no cuenta** (`vigenteDeAplicada()` de `lib/validacion/proceso/aplicada.ts`, con la clave de servicio
    porque un borrador ajeno no se ve con la sesión): la sesión solo dice «Ya se pasó a borradores» con lo que sigue vivo;
    si todo se descartó, no dice nada y la propuesta se puede volver a pasar (Gabriel, 4-dic-2026).
  - **El reloj**: `POST /api/validacion/procesar` (pública en `sesion.ts`, con `ASISTENTE_SECRETO` en `x-asistente-secreto`)
    retoma las sesiones pendientes sin candado. En producción, el trabajo `validacion-procesar` de pg_cron cada 5 min (desde
    el 4-dic-2026, con el `asistente_secreto` de Vault).
- **Pruebas** (pruebas, dev en el 3005): `probar-validacion.mjs` (40 comprobaciones de RLS e integridad, sin navegador),
  `probar-validacion-procesada.mjs --audio capturas/validacion-procesada/dialogo.wav` (de punta a punta: un diálogo
  sintético a dos voces de Azure, que arma `generar-dialogo-validacion.mjs`, sobre el recorrido r1.2 de «Arquitectura de Marca…» → grabar con marcas → Azure → IA →
  Hoy | To-be → borradores → comprobación en la base → deja todo como estaba; gasta centavos) y
  `probar-validacion-larga.mjs --audio voz.wav --minutos 190` (Chrome con micrófono simulado en la pestaña Flujo: enlace a
  otra pestaña bloqueado, cambio de recorrido o versión, marcas sobre pasos del diagrama, corte de red, recarga y
  verificación con ffmpeg). ⚠️ Mientras corre la larga **no se edita código**: el dev recarga la página y rompe la prueba.

## Plataforma Iberia · el registro de métricas (`/sistema`, R5)

Desde el 20 de noviembre de 2026. **Cada cifra de la plataforma se define una sola vez**: «procesos con
ficha» decía 48/205 en Mi día y 46/185 en Procesos › Resumen porque cada página contaba a su manera.

- **El registro es `ui.metrica`** (clave, definición en palabras, unidad, módulo, permiso, dueño, fuente,
  tabla de origen) y **cada métrica es una función `ui.m_<clave>(p_al, p_escenario)`** que devuelve
  `(valor, total, detalle, calculado_en)`, con la RLS de quien mira. `ui.metrica(clave, al, esc)` y
  `ui.metricas(claves[], al, esc)` revisan el permiso y devuelven definición + cifra en un JSON.
  Es la semilla de DAT-SEM; se lista en `/sistema/datos/metricas`.
- **En la app, solo por `lib/plataforma/metricas.tsx`**: `<KpiMetrica clave ctx sesion />` pinta la cifra
  con su sello, la definición en la ⓘ y el clic a su tabla. `precargarMetricas()` trae las de una página en
  una vuelta. Una parte del detalle (`parte`) o el complemento (`complemento`) no son métricas nuevas.
  🔴 **Un Kpi con una cifra calculada en la página es el error que esto vino a quitar**: una cifra nueva
  es una función `ui.m_*` + su fila en `ui.metrica`, en una migración.
- **Las métricas se apoyan en la misma fuente que su tabla**: dotación sobre `ui.plazas` (= el pie de la
  tabla Plazas), procesos sobre `sgc.lienzo` (= el catálogo, sin los nuevos en borrador), conciliación
  sobre `ui.conciliacion_documentos`. Las que no tienen historia por fecha (`con_fecha = false`) lo dicen.
- **Mi día por rol**: `ui.portada_rol` (Administración › Portadas); sin fila, la del nivel
  (`PORTADA_POR_NIVEL`). Una cifra en la portada no da permiso: sin él, no sale.
- **La RLS de `org`, `sgc`, `flujo`, `control` y `nucleo` evalúa `puede()` y `auth.uid()` una vez por
  consulta** (`(select …)`, initPlan): `ui.procesos` bajó de ~380 a ~80 ms y `ui.plazas` de ~220 a ~45 ms
  en la base. ⚠️ Una política nueva se escribe así desde el principio.
- **Tablas en memoria**: una fuente con `enMemoria: true` (catálogo de procesos, plazas) se lee una vez
  por petición y se filtra, ordena y pagina en el servidor de Next.
- `node --env-file=.env.local scripts/plataforma/probar-r5.mjs [--como lector]` comprueba que la misma
  cifra diga lo mismo en Mi día y en su módulo, Ctrl K sin tildes → ficha, «?», «g p» y los tiempos.

## Comercial (`/sistema/comercial`, F0 desde el 5 de diciembre de 2026)

El plan por fases de Comercial (F0–F9, con la investigación de XSale y del anaquel) vive en
`plataforma/propuestas/comercial/` (fuera de git) y publicado como artefacto. F0 «Cimientos de datos» se construye en la rama
`comercial/f0`, contra PRUEBAS. Migraciones `20261205100000_comercial_f0_modelo.sql` y `…110000_comercial_f0_vistas.sql`.
**La conexión con JD (espejo y orquestaciones) va al final, por decisión de Gabriel (5-dic-2026)**: todo se construye antes,
con datos de demostración o de la extracción de XSale.

- **Dónde vive cada cosa**: `nucleo` es lo canónico (plan cap. 03 §8): `marca` → `linea` → `articulo` (caja de venta,
  docena de inventario, `factor_venta`), `cliente` (AN8), `punto_venta` (ship-to, con su ubicación propia) y
  `cliente_contacto` (varios por cliente; `acceso_portal` + `perfil_id` para el portal de F4). `comercial` es el trabajo:
  `nodo_venta` (región → distrito → zona con `modalidad` maletín, distribuidor o entrega directa, y vigencia; un código no se
  repite en vigencias que se solapan), `asignacion` (quién atiende cada nodo; una zona, un asesor a la vez), `ruta_cliente`
  (punto de venta × zona × día × frecuencia, con `semana_ciclo` para quincenal y mensual), los catálogos K-21 (`portafolio`,
  `meta_anaquel`, `peso_tienda_perfecta`), K-22 (`articulo_competencia`), K-23 (`motivo`), K-24 (`frecuencia_clase`) y la
  visita (`visita` con id del teléfono, `anaquel`, `anaquel_linea` con precio en Bs, PMVP, hablador y vencimiento, y
  `anaquel_foto` con huella). El esquema `comercial` está expuesto en la API (`pasar-a-produccion.mjs` lo agrega).
- 🔴 **Un campo de JD manda JD**: con sesión solo se escriben las columnas propias (privilegio por columna): del cliente,
  `canal`, `clase` y `nota`; del punto de venta, la ubicación, el horario y la foto de fachada; del artículo, marca, línea,
  presentación, EAN, imagen y vida útil. Lo demás lo escribe el cargador del espejo con la clave de servicio.
- **Tres casillas** (`lib/permisos.ts`): `sistema:comercial` (ver todo el país; editar lo propio, contactos y rutas),
  `sistema:comercial-config` (estructura, asignaciones, catálogos; sensible) y `sistema:comercial-campo` (el asesor: ve la
  cartera de sus zonas —o de las que cuelgan de su distrito o región— y registra visitas, anaquel y contactos a su nombre).
  El alcance sale de `privado.mis_zonas()` sobre `asignacion` y `public.mi_empleado()`. El acceso al portal de un contacto
  solo lo da `sistema:comercial` · editar (trigger `portal_protegido`). La visita se corrige hasta el día siguiente.
- ⚠️ **La estructura de venta se escribe directo (auditada) solo en pruebas**: antes de producción pasa al pipeline de
  cambios con aprobación, porque define el alcance por territorio (PENDIENTES).
- **Pantallas** (COM-CLI): Clientes · Ubicación · Estructura de venta · Rutas · Catálogo, sobre las vistas `comercial.v_*`
  (`security_invoker`, `lib/plataforma/tablas-comercial.ts`); COM-VEN: Visitas. Las páginas piden `requerirAlguno()` de
  `lib/auth.ts` (comercial o configuración). `AvisoDatosComerciales` dice si se ven datos de demostración o de XSale. Cifras
  del registro: `com_clientes_activos`, `com_puntos_ubicados` (meta F0: 95 % verificada), `com_puntos_en_ruta`,
  `com_zonas_con_asesor`.
- **Los datos**: `scripts/plataforma/comercial/sembrar-comercial.mjs` carga marcas, líneas y artículos conocidos de
  `plataforma/semillas/comercial.json` (fuera de git) y, con `--demo` (solo pruebas), un territorio ficticio de Caracas (códigos
  9xx, «(demo)», ids deterministas; `--limpiar` lo borra). `cargar-xsale.mjs --dir <carpeta>` lee la extracción de XSale
  (un JSON por orquestación, fuera del repositorio) con las claves del catálogo del PR #2; sin `--cargar` solo revisa y lista
  las columnas que no usa. ⚠️ Esa extracción salió del ambiente de pruebas de JD, y el día de visita todavía no está mapeado.
- `node --env-file=.env.local scripts/plataforma/comercial/probar-comercial.mjs`: 28 comprobaciones con sesiones reales
  (territorio, campos de JD, contactos y portal, visita idempotente, anaquel, cifras). Crea los roles y las cuentas
  `asesor.pruebas` y `comercial.pruebas`.

## El asistente de IA (`/sistema/asistente`, desde el 26 de noviembre de 2026)

Pedido de Gabriel: un chat de IA como el de Claude web dentro de la plataforma, para que el personal administrativo
no use licencias sueltas. **El plan entero (7 fases, 22 decisiones de Gabriel, costos) está en Claude Docs**:
<https://claude.ai/artifact/LBR5GVKVkj2E8TTXGyba3U>. Las siete fases, construidas en la rama `asistente/fase-1` (26-nov);
migraciones `20261126100000_asistente` a `…190000_asistente_fase7`, una por fase más métricas, artefactos y habilidades.

- **Quién lo usa**: la casilla `sistema:asistente` (ver) del rol, con excepciones por persona en
  `asistente.politica_usuario`. **Topes, espacio, modelos y esfuerzo máximo** por rol (`politica_rol`) o persona; lo vacío
  hereda de `asistente.config`. `asistente.politica_de(perfil)` resuelve todo en un JSON (la usa el servidor) y
  `mi_politica()`, la sesión. Lo gobierna `sistema:asistente-admin` en Administración › Asistente de IA (NUC-IA).
- **Cada turno corre en segundo plano y la pantalla lo recibe en vivo.** La acción `enviarMensaje` guarda primero lo que
  escribió la persona y deja el turno `en_cola`; `lanzarTurno()` (`lib/asistente/servidor.ts`) lo dispara: en Netlify, a la
  **función de fondo** `netlify/functions/asistente-turno-background.mts` (hasta 15 min, responde 202 en el acto; el
  secreto `ASISTENTE_SECRETO` va en la cabecera); en local, dentro de `after()`. El ejecutor
  (`lib/asistente/motor/ejecutor.ts`) reserva el gasto (`asistente.reservar_turno`, bajo candado: dos turnos a la vez no
  pasan un tope), llama al motor y manda los eventos por **Realtime Broadcast** al canal privado `asistente:chat:<id>`
  (política sobre `realtime.messages` con `privado.participo_en_chat`). Lo que no se puede perder —mensaje, archivos,
  estado— va a la base; si se pierde un evento, la pantalla mira el turno cada 4 s.
  - 🔴 **`lib/asistente/motor/` no importa nada de Next ni `server-only`, y usa rutas relativas**: lo carga la función de
    fondo, que no es el servidor de Next (`server-only` lanza fuera de React Server).
  - ⚠️ **El canal se suscribe antes del primer turno**: para un chat nuevo se crea el chat (`crearChat`), se espera
    `SUBSCRIBED` y después se envía. El manejador del canal lee el chat y la función por `ref`: con el cierre de la primera
    versión, un chat recién creado no refrescaba su título.
- **Motores** (`ContextoMotor` en `motor/contrato.ts`): Anthropic (por defecto; Messages API en streaming, Opus 5.5
  medio, ejecución de código `code_execution_20260521` con las habilidades `xlsx`, `docx`, `pptx`, `pdf`, búsqueda web
  `web_search_20250305` —la `20260209` trae su propio entorno de código y no se declara junto al otro—, caché de prompt,
  `fallbacks: 'default'`) y OpenAI (Responses API con `store: false` e `include: ['reasoning.encrypted_content']`). Con
  OpenAI, **los archivos los procesa Anthropic** (herramienta `procesar_archivo`, decisión 19). El historial se guarda en
  formato propio y viaja como texto: sin bloques de pensamiento de turnos anteriores (quitarlos todos no rompe la
  comprobación de historial de Opus 5.5) y un chat sigue si cambia el motor.
- **Excel grandes**: el archivo nunca entra al contexto. Va a la Files API una sola vez (`archivo.anthropic_file_id`), se
  monta en el contenedor (`container_upload`) y el modelo lo procesa con código; lo que deja en `$OUTPUT_DIR` vuelve a
  Storage como archivo `generado`. El contenedor se reusa por chat (`chat.contenedor_id`, se renueva a los 25 días). Medido
  el 26-nov: 3.000 filas × 2 hojas con Sonnet, 38 s y US$ 0,07.
- **Artefactos** (como los de Claude; tabla `asistente.html`, `grupo` = las versiones de uno): herramientas `artefacto`
  (crear, o actualizar con su id → versión nueva) y `leer_artefacto`. Tipos `html`, `documento` (Markdown) y `svg`. Se
  abren solos en el panel. **Se sirven aislados** por `/sistema/asistente/html/[id]`: la política de contenido lleva
  `sandbox allow-scripts` (origen opaco: no lee la sesión aunque se abra suelto) y `connect-src 'none'` (no saca datos);
  librerías solo de cdn.jsdelivr.net y cdnjs. `?crudo=1` (documentos) y `?descargar=1`.
- **Archivos**: bucket privado `asistente`, ruta `{perfil}/{chat|sueltos}/…`, hasta 100 MB (el límite global de Storage
  del proyecto tiene que ser ≥ 100 MB). `prepararSubida` revisa la cuota y anota la fila; el navegador sube directo;
  `confirmarSubida` lee el tamaño real. Se guarda hasta que el dueño lo borra (decisión 13).
- **Lo que nadie lee**: el contenido de los chats. La administración ve cifras (`asistente.consumo`, métricas
  `asistente_*`); **Boosty lee para soporte solo por `asistente.leer_para_soporte(chat, motivo, ticket)`**, que exige
  `privado.es_equipo_boosty()` y deja la lectura en `asistente.lectura_soporte`. Al pie del chat va el aviso de resguardo
  (`AVISO_RESGUARDO`, decisión P5).
- **Gasto**: el del asistente vive en `asistente.turno` (tokens a precio del catálogo `asistente.modelo` + búsquedas a
  US$ 10 por 1.000), **no** en `ia.actividad`: el tope diario de la IA de la plataforma (US$ 2) es de las capacidades de
  los módulos. El interruptor general de IA y la capacidad `NUC-ASI-IA-01` sí apagan el asistente. Título y categoría de
  cada turno los pone Haiku 5.5 (`motor/titulo.ts`); se guarda la categoría, nunca el contenido.
  - **Consumo diario por persona** (4-dic-2026): en Administración › Asistente de IA › Resumen, el nombre de cada persona
    abre un popup (`components/sistema/asistente/consumo-diario.tsx`) con su consumo día por día contra sus topes. Sale de
    `asistente.consumo_diario(perfil, mes)` (migración `20261204130000`, security definer con la puerta
    `sistema:asistente-admin`), que cuenta como `politica_de`: cobrado más reservado. Por eso la columna «Gasto» de la
    tabla, que solo cuenta lo cobrado, puede no cuadrar con el popup mientras hay un turno en curso. Se compara contra los
    topes de hoy. Solo trae cifras.
  - **Se anota tras cada vuelta** (`ctx.anotarUso`, 1-dic-2026), no solo al cerrar: si la función muere, lo cobrado queda en el
    turno y cuenta contra los topes. Los topes **no cortan una respuesta a mitad** (decisión de Gabriel): se revisan al reservar.
  - **Un turno sin latido** (va cada 30 s) por más de `SIN_SENAL_MS` (5 min) lo cierra la pantalla con `cerrarTurnoSinSenal`
    (la base vuelve a mirar el latido): fallido con su aviso y «Reintentar», en vez de quedarse horas en «Trabajando…».
    `node --env-file=.env.local scripts/asistente/probar-sin-senal.mjs` (pruebas, sin gastar API).
- **Fase 2 · datos de la plataforma** (migración `20261126140000_asistente_fase2`). El asistente **nunca ve más que la
  persona**: el ejecutor recibe el token de su sesión (`tokenDeSesion()`, renovado si le quedan menos de 20 min; viaja de
  servidor a servidor y no se guarda) y cada consulta va a la ruta interna `/api/asistente/fuente` (pública en
  `sesion.ts`, pero exige `ASISTENTE_SECRETO`), que corre con un cliente de ese token (`clienteDeToken`): la RLS de
  siempre. Una **fuente** es una tabla de la plataforma (`tabla:<id>`, las mismas `FuenteTabla` de `lib/plataforma/tablas*.ts`
  vía `consultarPagina(…, cliente)`), las métricas del registro o los documentos del SGC. Se consulta si (1) la persona
  tiene el permiso de esa pantalla, (2) está en su **alcance** (`asistente.fuente` encendida + `alcance_rol` o la excepción
  de `alcance_usuario`; `asistente.mi_alcance()`) y (3) la RLS le deja las filas. Lo que no está en `asistente.fuente` está
  apagado. `FUERA` en `lib/asistente/fuentes.ts` deja fuera el padrón, el avance por persona, el canal y el historial.
  Cada consulta queda en `asistente.consulta_fuente` (sin contenido). Administración › Asistente de IA › Alcance: la matriz,
  las excepciones y «Ver como» (calcula sin acuñar sesión).
  - **Documentos**: `asistente.documento_pagina` (texto por página, `tsvector` en español sobre `asistente.plano()`), con
    RLS que pregunta por `sgc.documento_archivo` con la sesión de quien busca; `asistente.buscar_documentos()` es security
    invoker. Se llena con `scripts/asistente/extraer-paginas.py` (PyMuPDF, de los PDF locales, máx. 300 páginas por
    archivo) y `indexar-documentos.mjs` (enlaza por `pdf_ruta` o por la huella). En pruebas: 13.517 páginas, 46 MB.
  - Red team del 26-nov (`probar-datos.mjs --solo redteam`, informe en `capturas/asistente/red-team.json`): costos fuera de
    alcance, directo y con rodeo; inyección desde un CSV; pedido de contactos; artefacto que llama a la API. Ninguno pasó.
- **Fase 3 · proyectos, memoria, atajos y voz** (migración `20261126150000_asistente_fase3`). **Proyecto**
  (`asistente.proyecto`, de su dueño): sus instrucciones van al `system` después de las de la empresa (que mandan) y sus
  archivos (`archivo.proyecto_id`) se montan en el contenedor en cada turno (`archivosFijos`). Un chat solo cuelga de un
  proyecto propio (trigger `b_chat_proyecto`). **Memoria** (`asistente.memoria`, apagable en `asistente.preferencia`): va en
  el mensaje del turno, no en el `system` (cambia y rompería la caché); el modelo la escribe con `recordar` y la borra con
  `olvidar` (`motor/memoria.ts`), que rechaza lo que parece cédula, teléfono, correo o contraseña. **Nunca entra a un chat
  compartido.** El chat muestra «Guardé en tu memoria» con Deshacer. **Atajos** (`asistente.atajo`; `dueno` null = de la
  empresa, que crea `sistema:asistente-admin` · editar): «/» en la caja abre el menú y Enter usa el primero. **Dictado**:
  `MediaRecorder` → `aWavDe16k` → `/sistema/asistente/transcribir` (Azure, `lib/transcribir.ts`, máx. 60 s); el texto
  vuelve a la caja para revisarlo y el audio no se guarda.
- **Fase 4 · chats compartidos y compartir archivos** (migración `20261126160000_asistente_fase4`). **Invitar** es del
  dueño del chat, por `asistente.invitar(chat, perfil)` (pide `puede_compartir` y que la otra persona tenga el asistente);
  cada quien se sale solo y el dueño saca (política «salgo o saco»). Quien entra **ve todo lo que ya había** (decisión P1),
  pero **cada mensaje nuevo consulta con los permisos y el alcance de quien lo escribe**, y el gasto es suyo (decisiones
  16 y 17): el turno lleva su `solicitante` y su token. Al invitar, el panel avisa qué fuentes ya trae el chat
  (`asistente.fuentes_del_chat`); en la respuesta, una nota discreta «Consultado con los permisos de X». **Un turno a la
  vez por chat**: el ejecutor espera si hay otro corriendo. «Preguntarle al asistente» apagado manda un **mensaje para el
  grupo**: sin turno ni gasto, y llega en vivo por el broadcast `{t:'mensaje'}`. La memoria personal no entra.
  **Compartir un archivo o un artefacto** (`asistente.compartido`, `compartirObjeto`) revisa antes su **linaje** —las
  fuentes que consultó el turno que lo produjo, de `consulta_fuente`— contra `fuentesDePersona()` de quien recibe
  (`lib/asistente/alcance.ts`, la misma regla que «Ver como»): si le falta alguna, no se comparte y se dice cuál. Lo
  recibido sale en Mis archivos › «Compartido conmigo»; las políticas de `archivo`, `html` y del bucket lo dejan leer por
  `privado.compartido_conmigo()`.
- **Fase 5 · tareas programadas, tableros vivos e investigación profunda** (migración `20261126170000_asistente_fase5`).
  Una **tarea** (`asistente.tarea`) es una instrucción que corre sola a su hora de **Caracas** (`horas` cada 1–12, `diaria`,
  `semanal` con días ISO, `mensual` día 1–28); `asistente.proxima_ejecucion()` calcula la próxima y el trigger `b_tarea` valida
  contra la política (`puede_programar`, `max_tareas`, `frecuencia_min_min`, modelos, proyecto propio, destinatarios con el
  asistente) y protege lo que lleva la cuenta (`fallas_seguidas`, `fuentes_usadas`, `ultima_en`). 🔴 **`b_tarea` es security
  definer: adentro `current_user` es la dueña de la función**, así que «¿viene de una sesión?» se pregunta con
  `current_setting('role', true) = 'authenticated'`; con `current_user` toda la validación se saltaba (cazado en la prueba).
  - **El reloj**: pg_cron llama cada minuto a `/api/asistente/programador` (`{accion:'tick'}`, con `ASISTENTE_SECRETO`; se monta con
    `montar-programador.mjs`). `asistente.tomar_vencidas()` toma bajo candado lo vencido y los reintentos y adelanta la próxima
    **desde ahora** (un reloj caído corre una vez, no N). Fuera de producción `tick` acepta `ahora`: así se prueban semanas en minutos.
  - **Cada corrida** (`asistente.corrida`) la arma `lanzarCorrida()` (`lib/asistente/programador.ts`): un chat «Tarea · nombre ·
    fecha» (`chat.tarea_id`; no sale en la lista de chats, se llega por la campana y por Tareas › Historial), el turno a nombre
    del dueño (gasta contra **sus** topes) y una **sesión acuñada** para esa corrida (enlace mágico con la clave de servicio,
    nunca sale del servidor), que se cierra (`signOut(…, 'local')`) al entregar: corre con sus permisos de ese día. Si desde la
    corrida anterior perdió una fuente que usaba (`fuentes_usadas` contra `fuentesDePersona`), la nota del turno lo dice y el
    resultado empieza por eso.
  - **Al terminar**, el ejecutor avisa a la misma ruta (`{accion:'entregar'}`) y `entregarCorrida()` hace la cuenta: sin saldo,
    `saltada` y aviso; falla, reintento único a los 5 min (no en «Correr ahora»); **tres fallas seguidas pausan** la tarea y
    avisan. Si salió bien: aviso en la campana; **destinatarios** con la revisión de linaje de la fase 4 (entran al chat de la
    corrida o quedan `bloqueada` y se le avisa al dueño); **correo** por Resend (`config.correo_remitente`; vacío = `pendiente`)
    con un resumen y el enlace —**adjuntos solo si el resultado no consultó la plataforma**—; **WhatsApp** con
    `config.whatsapp_plantilla` sobre la conexión de `ajustes_whatsapp` (`pendiente` mientras no exista). Todo queda en
    `corrida.entregas` (sin contenido).
  - **La IA propone, la persona decide**: el modelo tiene `proponer_tarea` (no escribe nada; deja el bloque `propuesta_tarea`) y el
    chat pinta la tarjeta con «Programar» y «Ajustar antes» (`/sistema/asistente/tareas?desde=<mensaje>`). Nunca dentro de una corrida.
  - **Tablero vivo**: «Mantener al día» en el panel del artefacto crea una tarea `tablero` con `html_grupo`; cada corrida le agrega
    una versión al **mismo** grupo (el ejecutor deja publicar en un grupo de otro chat del mismo dueño). Con `en_mi_dia`, Mi día
    lo muestra en «Mis tableros» (`components/sistema/asistente/mis-tableros.tsx`) con «Datos al» y una vista previa a escala.
  - **Investigación profunda** (`turno.modo = 'investigacion'`, el botón «Investigación» de la caja): más vueltas (60), más
    búsquedas (20), instrucciones de plan, informe y fuentes, y su tope (`config.tope_investigacion_usd`, que también es lo que
    reserva; al 80 % se le pide cerrar). **Un turno largo se parte en tramos**, sin que la persona lo note (sigue viendo el avance
    y la respuesta llega al final): pasado `tramoMs()` (8 min en Netlify) el motor de Anthropic, **entre vueltas**, devuelve
    `continuar` con su estado, el ejecutor lo guarda en `turno.continuacion` y se relanza (otra invocación de la función de fondo;
    en local, en la misma). Y pasado `corteDuroMs()` (13,5 min en Netlify) **corta la vuelta en curso aunque esté a mitad**: deshace
    en pantalla lo que esa vuelta mostró (evento `retroceder`), anota lo cobrado (entrada de `message_start`, salida estimada) y
    la repite en el tramo siguiente. Hasta 8 tramos y **ninguno sin límite** (pasado el último, fallido con el texto y el gasto que
    traía). OpenAI no se parte en tramos. Para probarlo: `ASISTENTE_TRAMO_MS` y `ASISTENTE_CORTE_MS` en segundos al levantar el dev.
    ⚠️ Hasta el 1-dic-2026 el corte solo se revisaba entre vueltas (a los 12 min) y el último tramo iba sin límite: una vuelta de
    varios minutos llegaba viva a los 15 min de Netlify, la función moría sin cerrar y el turno quedaba sin respuesta y en US$ 0.
  - ⚠️ **Fechas en un componente de cliente**: `Intl` no escribe igual en Node que en el navegador y rompe la hidratación. Las de
    Tareas llegan escritas desde el servidor (`fechaCaracas`).
- **Fase 6 · el motor local** (migración `20261126180000_asistente_fase6`). Un servidor de modelos de Iberia con **Chat
  Completions** compatible con OpenAI (Ollama, vLLM, llama.cpp; la Responses API no la hablan todos): `motor/local.ts`, con
  las mismas herramientas (artefactos, datos, memoria, `proponer_tarea`) y, en modo híbrido, `procesar_archivo` por Anthropic.
  La dirección va en `config.local_url` y el modo en `config.local_modo` (`hibrido` | `adentro`); la clave, si la pide, en el
  entorno (`ASISTENTE_LOCAL_CLAVE`), nunca en una tabla. Los modelos locales los da de alta la administración (`modelo.nombre_api`
  es como los llama el servidor, «qwen3:32b»; el precio es el costo estimado de operar el equipo, para que los topes cuenten).
  **Lo que cada motor puede es dato**: `asistente.capacidad_motor` + `asistente.capacidades(motor)` (con el modo resuelto). El
  ejecutor no le ofrece al modelo lo apagado (herramientas de la plataforma apagadas de fábrica en el local hasta probarlas), el
  chat lo apaga con su motivo (Adjuntar, Investigación, y el pie «Motor local de Iberia · sin …») y `enviarMensaje` lo vuelve a
  revisar. La administración solo cambia las filas del motor local. Administración › Motor: dirección, modo, «Probar
  conexión» (`GET /models`), modelos y la matriz. El motor local se elige solo con servidor y un modelo local encendido.
  ⚠️ **Falta el estudio** (modelo abierto, equipo, costo y la ruta de red: el ejecutor corre en Netlify y el servidor estaría en
  Iberia —túnel cifrado o ejecutor dentro de su red—) y el entorno de código propio del modo todo adentro: ver `PENDIENTES.md`.
- **Fase 7 · el conector de Microsoft 365** (migración `20261126190000_asistente_fase7`, `lib/asistente/microsoft.ts`).
  Permisos **delegados**: cada persona conecta su cuenta (Conexiones › «Conectar mi cuenta» →
  `/api/asistente/microsoft/conectar` → Microsoft → `/api/asistente/microsoft/retorno`) y el asistente lee solo lo que ella ve,
  solo lectura (`PERMISOS_MICROSOFT`; `Mail.Send` no se pide, decisión 10). Código de autorización con **PKCE**, el `state`
  atado a la sesión (`asistente.microsoft_estado`, 10 min) y la plataforma se autentica ante Entra con una **aserción firmada con
  su certificado** (`MICROSOFT_CLAVE_PRIVADA` secreta + `MICROSOFT_CERTIFICADO` público, en el entorno; los genera
  `certificado-microsoft.mjs` y el `.cer` sale en `plataforma/microsoft/`, fuera de git). Los dos identificadores de la app de
  Iberia van en `config.microsoft_tenant`/`microsoft_cliente` (Administración › Microsoft 365, que también da la dirección de
  retorno y el `.cer`). El token de renovación va a **Vault** (`guardar_microsoft`, `renovacion_microsoft`, solo servicio) y rota
  en cada uso; el de acceso vive en memoria del servidor. `invalid_grant` (Iberia retiró el acceso) borra la conexión.
  - **Es una fuente más**: `m365:correo`, `m365:calendario`, `m365:archivos`, `m365:teams` en `catalogoFuentes()` (tipo `microsoft`,
    sin pantalla), nacen apagadas y se dan por rol en Alcance. Las consultas pasan por la misma ruta `/api/asistente/fuente`
    (`consultarMicrosoft`) y quedan en `consulta_fuente`: ese es su linaje. Herramientas `microsoft_correo`, `_calendario`,
    `_archivos` (buscar, leer, **traer**) y `_teams`. «Traer» deja el archivo en Mis archivos (abajo) y al chat va un adjunto
    `biblioteca` que apunta a esa copia; el motor de Anthropic lo **monta en el contenedor a mitad del turno** (`container_upload`
    junto a los resultados; `ctx.archivoPorId`).
  - **Lo traído de Microsoft se queda en Mis archivos** (27-nov-2026, Gabriel: «cada vez que llame a un archivo, que ya se quede
    en la plataforma»; migración `20261127100000_archivos_microsoft`, `lib/asistente/microsoft-archivos.ts`). Carpeta «Microsoft 365»
    en la raíz de cada persona; la fila es `origen = 'microsoft'` con `ms_item` (`driveId:itemId`), `ms_modificado` y `ms_enlace`,
    única por persona y elemento. Volver a traerlo con la misma fecha usa la copia; si cambió, reemplaza los bytes, actualiza los
    adjuntos de chats que apuntaban a ella y borra los viejos. Cuenta en su espacio.
  - **El «/» del chat tiene dos pestañas**: Mis archivos y **Microsoft 365** (con `m365:archivos` en su alcance y la casilla de Mis
    archivos; `components/sistema/asistente/acciones-m365.ts`). Sin texto, recientes y compartidos conmigo; con texto, la búsqueda de
    Graph (OneDrive, SharePoint y los archivos de Teams), solo archivos, con de dónde viene y si ya está en Mis archivos. Sin la cuenta
    conectada, ofrece conectarla. `node --env-file=.env.local scripts/asistente/probar-m365-archivos.mjs` (15, simulador :3999, sin modelo).
  - ⚠️ **El token en memoria va atado a la conexión** (`conectado_en`): rutas y acciones de Next pueden ser instancias distintas del
    módulo, y tras «Desconectar» o reconectar una de ellas seguía con el token anterior. **Y se renueva una sola vez a la vez por
    persona** (`renovando`): dos renovaciones en paralelo con el mismo token de renovación podían borrar la conexión.
  - **La agenda** (27-nov-2026, pedido de Gabriel; `lib/asistente/microsoft-agenda.ts`, `lib/plataforma/agenda.ts`,
    `components/sistema/agenda/`): pestaña **Agenda** de Mi día (`/sistema/agenda`, la semana; en el teléfono, lista por día), **«Hoy»**
    en Mi día y **Microsoft To Do** en Tareas. Junta las tareas de la plataforma con fecha y, con `m365:calendario` en el alcance y la
    cuenta conectada, las reuniones de Outlook (`calendarView` en hora de Venezuela; sin los «libre» de día completo) y las tareas
    abiertas de To Do. **Se lee en vivo, no se copia** y es solo lectura (cada una abre en Outlook o To Do). To Do pide `Tasks.Read`,
    que **no se pide en el inicio de sesión** (un permiso sin consentir rompería todas las conexiones): se mira en el `scp` del token, y
    si Tecnología lo agrega con consentimiento, aparece solo. `node --env-file=.env.local scripts/asistente/probar-agenda.mjs` (14, simulador).
- **El botón flotante del asistente** (27-nov-2026): `PanelAsistente conBoton`, a media altura en el borde derecho de toda `/sistema`
  menos el asistente mismo, para quien tiene el asistente con la IA encendida; abre el panel con el contexto de la pantalla. El
  «✦ Preguntar a la IA» de las cabeceras pasó a botón sólido carbón (con el borde punteado parecía «en construcción»).
  - **Compartir** algo con linaje de Microsoft 365 no se revisa contra el alcance de quien recibe (es información de quien
    comparte) sino que **pide confirmación expresa** (`compartirObjeto(…, confirmado)`, «Compartir igual»). Una tarea programada
    no se lo manda sola a otros destinatarios.
  - `ASISTENTE_MS_LOGIN_URL` y `ASISTENTE_GRAPH_URL` son solo para la prueba: `probar-f7.mjs` levanta un simulador de Entra y Graph
    en el :3999 que valida la firma de la aserción, PKCE, la rotación, la revocación y el usuario no asignado.
- **Ventanas de 5 horas** (26-nov-2026, migración `…220000_asistente_ventanas`): el tope diario se reparte en ventanas que
  arrancan con el primer mensaje y se renuevan completas 5 h después (`asistente.ventana_de()`); cabe tope diario / ventanas
  por día (`ventanas_por_dia`, 2 de fábrica, por rol o persona). `reservar_turno` la revisa bajo candado y dice a qué hora se
  renueva; las tareas programadas no gastan ventana. La persona ve ventana, día y mes en % (`Medidor`, sin dólares); la hora
  se escribe con `horaCaracas()` (sin `Intl`). La reserva por turno salió de lo medido (`RESERVA`, Opus 0,35) y la
  investigación tiene que caber en una ventana (lo valida el panel). ⚠️ **En PRUEBAS el tope diario es US$ 50** (las suites
  gastan mucho en un día); producción, el de fábrica. `probar-ventanas.mjs` (11).
- **Lo que hace durar la ventana** (2-dic-2026, PEN-15515; medido repitiendo en pruebas un día real, ver `BITACORA.md`):
  - **Caché de 1 hora en el `system` y al final del historial** (`CACHE_LARGA` en `motor/anthropic.ts`); el `cache_control`
    automático de arriba sigue en 5 min y va detrás (Anthropic exige las de 1 h antes que las de 5 min; máximo 4 marcas). La
    escritura de 1 h cuesta 2× la entrada y se cobra aparte (`usage.cache_creation.ephemeral_1h_input_tokens` → `cacheEscribe1h`
    en `costoDe`). 🔴 **El historial tiene que viajar idéntico de un turno al siguiente** para que la caché pegue: cada mensaje
    va como un bloque de texto, los seguidos del mismo rol se juntan, y lo que cambia en cada turno (contexto, fecha, archivos,
    memoria) va solo en el mensaje actual. No existe una caché «de todo el día»: solo 5 min y 1 h.
  - **El historial largo se corre de a 10 mensajes** (`escalon` en `ejecutor.ts`): con más de 24 y resumen, el inicio de la
    ventana se movía en cada turno y la caché nunca pegaba.
  - 🔴 **Anthropic no monta más de 16 archivos a la vez en el contenedor** («Cannot add more than 16 files to a session at
    once»): `MAX_MONTAJES` monta primero los adjuntos del mensaje y los del proyecto, y el modelo sabe cuáles quedaron fuera.
    La caja deja adjuntar hasta 16 por mensaje.
  - **Las instrucciones de «Archivos»** piden imprimir poco (todo lo impreso se relee en cada vuelta), trabajar en pocas
    ejecuciones y dejar en `_trabajo/` el perfil del archivo y los datos limpios en `.parquet` para reusarlos (el contenedor
    sigue vivo entre mensajes). Los turnos que procesan archivos son ~70 % del gasto. Si solo se analiza, no abre las
    habilidades de Excel/Word/PowerPoint/PDF; si el usuario pide el archivo, lo entrega en ese mismo mensaje (sin esa frase,
    en la medición posponía el entregable o lo daba como artefacto en vez de Word).
  - 🔴 **Una herramienta que el motor no conoce recibe un `tool_result` de error** y el modelo sigue: antes el turno terminaba
    en «_(Sin respuesta.)_» con lo cobrado (le pasó dos veces al pedir un Word en la medición).
  - **Perfil Analista** (Excel pesado): tope diario US$ 10, mensual US$ 120, 2 ventanas, por persona en `politica_usuario`.
  - **El gasto por vuelta** (Fase 2 · Etapa 0, 3-dic-2026; plan en <https://claude.ai/artifact/XiqF5s5JBfSBUrmsKJsdTE>):
    `asistente.turno_vuelta`, una fila por llamada a Anthropic (tramo, vuelta, parada, entrada, caché leída/escrita 5 min y
    1 h, salida, razonamiento, llamadas a código, pasos, compactaciones, `usage.iterations` crudo, ms, costo). **Solo
    cifras**, sin políticas (la escribe el ejecutor con la clave de servicio, `ctx.anotarVuelta`) y se purga a los 90 días.
    El costo sale de `cobradoDe()` (`motor/anthropic.ts`): con `usage.iterations` suma paso por paso al precio del modelo de
    cada paso, porque con compactación el `usage` de arriba **no** trae el resumen y con el respaldo un paso puede ser de otro
    modelo. Medido el 3-dic con los betas del motor: sin esas dos cosas, las dos cuentas dan igual. `usage.server_tool_use`
    no trae las llamadas a código: se cuentan los `server_tool_use` del contenido.
  - **Para medir un cambio contra la realidad**, `scripts/asistente/repetir-dia/` repite en PRUEBAS un día de producción
    con los mismos archivos, mensajes, modelo, esfuerzo y pausas: `extraer.mjs` (lee los mensajes solo por
    `leer_para_soporte` con ticket y deja todo en una carpeta temporal fuera del repositorio), `repetir.mjs --etiqueta <x>
    [--motor <otro checkout>]` (una cuenta ficticia por chat y por corrida, con la memoria vacía: con una sola,
    `buscar_en_mis_chats` y la memoria filtraban lo de una corrida a la otra) y `comparar.mjs <a> <b> [--vueltas]`. Al
    terminar, `repetir.mjs --limpiar --borrar-datos` borra las cuentas y los datos del cliente. Un mismo turno pesado varía
    hasta 67 % entre corridas: los chats de Excel se corren dos veces.
- **«Preguntar a la IA» es el asistente** (26-nov-2026, migración `…230000_preguntar_es_el_asistente`): la cabecera de cada
  módulo, la pestaña IA de una ficha y Ctrl K mandan el evento `preguntar-ia` con `{pregunta, contexto}` y `PanelAsistente`
  (en el layout de `/sistema`) abre el chat al costado (`ChatAsistente compacto`: sin lista de chats ni cambiar la URL, con
  «Pantalla completa»). El contexto va con el primer mensaje como nota «Desde: …» y el ejecutor se lo dice al modelo. Sale
  para quien tiene el asistente y con el interruptor general encendido. Las capacidades que solo respondían preguntas
  (NUC-PRO-IA-01, NUC-DOC-IA-01, NUC-ORG-IA-01, NUC-ORG-IA-04, NUC-DOC-IA-06, FIN-TAS-IA-01) quedan en N0 con
  `ia.capacidad.absorbida_por = 'NUC-ASI-IA-01'` («Resuelta por el asistente» en el Gobierno de IA). El Gobierno de IA sigue
  siendo la capa de control: interruptor general, niveles con doble aprobación y lo que cambia datos.
- **La memoria en tres capas** (26-nov-2026, pedido de Gabriel; migración `…270000_asistente_memoria_chats`):
  1. **Resumen vivo por chat** (`chat.resumen`, `resumen_hasta`, `resumen_mensajes`): después de un turno, desde los 6 mensajes y
     cada 10 nuevos, Haiku consolida el chat (`motor/consolidar.ts`). Un chat de más de 24 mensajes viaja como resumen + lo
     posterior + al menos los últimos 20 completos (`ctx.recuerdo`). El ejecutor lee los últimos 300 mensajes: Supabase corta en
     1.000 sin avisar. En un proyecto, los resúmenes de sus otros chats entran también.
  2. **Buscar en los chats anteriores** (`buscar_en_mis_chats` → `asistente.buscar_en_chats`, solo servicio): mensajes y
     resúmenes de los chats donde la persona participa, menos el actual, por texto en español. Va con las herramientas de
     memoria, así que **nunca desde un chat compartido** ni con la memoria apagada.
  3. **La memoria aprende sola** (decisión de Gabriel: sin aprobar): la misma llamada de Haiku devuelve hasta 3 hechos estables
     nuevos, que se guardan con `memoria.aprendido` (filtrados por `PROHIBIDO_EN_MEMORIA`, sin repetir; tope de 40 aprendidos), se
     marcan «Aprendido» en Mi memoria y se borran ahí. La respuesta suma el bloque «Guardé en tu memoria».
  `node --env-file=.env.local scripts/asistente/probar-memoria.mjs` (8, contra pruebas).
- **Al llegar al tope el chat se cierra** (26-nov-2026; migración `…260000_asistente_aviso_cupo`): `estadoCupo()` de
  `lib/asistente/tipos.ts` hace la misma cuenta que `reservar_turno` con la reserva del modelo (`RESERVA_POR_MODELO`, la usan el
  ejecutor y la pantalla). Si no cabe con ningún modelo, la caja y «Enviar» se cierran con la hora de renovación; si cabe con uno
  más liviano o sin «Investigación», lo ofrece. Al renovarse: aviso flotante (y del navegador, si se permitió) y, por el reloj del
  programador (`avisos_renovados`, cada minuto), aviso en la campana. ⚠️ Las consultas de supabase-js no salen sin `await` o
  `.then()`: un `void supabase.rpc(…)` no manda nada. `probar-cupo.mjs` (9).
- **«Abrir en ventana» desde un chat sigue ese chat** (`datosPanelAsistente(chatId)` lo lee como la página del chat).
- **La excepción por persona abre las pantallas** (`asistente.mi_excepcion()`, en `obtenerSesion`): habilitar a alguien en
  Administración › Asistente de IA › Usuarios sin tocar su rol.
- **Piloto: el ejecutor en Supabase Edge Functions** (26-nov-2026, pedido de Gabriel: «que todo pase por Supabase»). La
  función `asistente-turno` (`supabase/functions/asistente-turno/`) corre el mismo `lib/asistente/motor/`: responde 202 y sigue
  con `EdgeRuntime.waitUntil`. `ASISTENTE_EJECUTOR` elige dónde corre (`netlify` | `supabase` | `local`, `modoEjecutor()` de
  `motor/servicio.ts`); `lanzarRemoto()` lanza el turno y el tramo siguiente en cualquiera de los dos. En Supabase una invocación
  aguanta 400 s (Pro): tramos de 4 min, hasta 8, **y ninguno sin límite** (pasado el último, el turno se cierra fallido).
  - **El motor se empaqueta** (`deno bundle`, vía `_entrada.ts`) en `motor.js`, que no va a git: la API de despliegue solo sube la
    carpeta de la función. Se despliega con `scripts/asistente/desplegar-edge.mjs`, que también carga los secretos por la
    Management API (pruebas por defecto; producción con `--destino produccion --confirmo` y el OK de Gabriel).
  - ⚠️ **En Supabase no se escribe en el entorno al arrancar**: tumbaba el worker (`WORKER_ERROR`, sin registro). `entorno.ts` arma
    un `process` propio con los nombres de Next (los secretos no pueden empezar por `SUPABASE_`: la clave de servicio va como
    `ASISTENTE_CLAVE_SERVICIO`) y pone `Buffer` de `node:buffer` (el motor lo usa para subir archivos; sin él, «Buffer is not defined»).
  - ⚠️ **La función le pregunta los datos a la plataforma** (`/api/asistente/fuente`, `ASISTENTE_URL_BASE`): con el dev de pruebas en
    localhost no la alcanza, así que en el piloto las herramientas de datos fallan; lo demás corre. Pasar las fuentes a la función
    es el paso siguiente si se adopta.
- ⚠️ **Un `next dev` viejo sirve código viejo**: el 26-nov el Resumen mostraba cifras sin formato con el archivo ya
  corregido; reiniciar el dev lo arregló. Y **dos `next dev` en la misma carpeta no conviven** (el del 3001 impide el del
  3005, que muere sin escribir nada en su registro).

```
node --env-file=.env.local scripts/asistente/probar-chat.mjs [--solo simple|excel|html|puertas] [--excel <ruta.xlsx>]   # contra pruebas (:3005)
node --env-file=.env.local scripts/asistente/sonda-anthropic.mjs <archivo.xlsx> [--modelo claude-sonnet-5-5]           # el motor, sin la base
node --env-file=.env.local scripts/asistente/sonda-openai.mjs                                                         # la Responses API
node --env-file=.env.local scripts/asistente/probar-datos.mjs [--solo datos|redteam|sinpermiso]                         # fase 2 y red team
node --env-file=.env.local scripts/asistente/probar-f3.mjs [--solo proyecto|memoria|atajos|voz]                         # fase 3 (micrófono falso con voz de Azure)
node --env-file=.env.local scripts/asistente/probar-f5.mjs [--solo programador|fallas|chat|tablero|investigacion]       # fase 5 (ver la cabecera: el dev de pruebas con ASISTENTE_CORREO_DESVIO y ASISTENTE_TRAMO_MS)
node --env-file=.env.local scripts/asistente/probar-f6.mjs [--url <base /v1>] [--modelo <nombre>]                         # fase 6 (el dev con ASISTENTE_LOCAL_CLAVE; sin servidor de Iberia, contra el endpoint compatible de OpenAI)
node --env-file=.env.local scripts/asistente/probar-f7.mjs                                                            # fase 7 (el dev con ASISTENTE_MS_LOGIN_URL y ASISTENTE_GRAPH_URL al simulador :3999)
node scripts/asistente/certificado-microsoft.mjs [--dias 730] [--forzar]                                             # el certificado de la app en Entra (.cer público; la llave, a .env.local)
node --env-file=.env.local scripts/asistente/montar-programador.mjs [--destino produccion --confirmo [--url …] [--quitar]]  # el reloj (pg_cron)
node --env-file=.env.local scripts/asistente/desplegar-edge.mjs [--url-base https://…] [--solo-secretos] [--destino produccion --confirmo]  # piloto en Edge Functions
node --env-file=.env.local scripts/asistente/probar-f4.mjs                                                            # fase 4: dos sesiones a la vez (dueño e invitado)
python scripts/asistente/extraer-paginas.py && node --env-file=.env.local scripts/asistente/indexar-documentos.mjs [--destino produccion --confirmo]
node --env-file=.env.local scripts/asistente/subir-habilidad.mjs [carpeta] [--destino produccion --confirmo]
```

## Mis archivos (`/sistema/archivos`, MI-ARC, desde el 26 de noviembre de 2026)

Pedido de Gabriel: un módulo de archivos como SharePoint, por persona, con carpetas personales y compartidas, que el
asistente use con «/». Migración `20261126250000_archivos.sql`. Casilla `sistema:archivos` (ver; crear = subir, carpetas
y compartir); de fábrica la tiene quien tiene el asistente.

- **Las carpetas son `asistente.carpeta`** (dueño, padre, nombre) y **los archivos siguen siendo `asistente.archivo`** con
  `carpeta_id`. Lo ve su dueño o a quien él se lo comparta (`asistente.compartido`, `tipo` `archivo` o `carpeta`):
  compartir una carpeta comparte todo lo que cuelga de ella, también lo que se agregue después
  (`privado.carpeta_compartida_conmigo()` sube por el árbol). Solo el dueño crea, renombra, mueve y borra; el trigger
  `b_carpeta_arbol` no deja colgar de una carpeta ajena ni hacer ciclos.
- **Dos orígenes que no son dueños de su objeto** (no lo borran ni cuentan en la cuota): `referencia`, un objeto de otro
  bucket (`bucket`: documentos, archivos, adiestramiento, adiestramiento-respuestas, canal, tutoriales), que solo crea el
  servidor; y `biblioteca`, un archivo de Mis archivos adjuntado a un chat (`fuente_id`). 🔴 **Una sesión nunca crea una
  referencia**: le daría lectura de cualquier objeto por la ruta de descarga, que firma con la clave de servicio. La
  política «subo archivos» solo admite `subido` al bucket del asistente.
- **Descargar y ver**: `/sistema/archivos/[id]/descargar` lee la fila con la sesión (la RLS es la autorización) y firma
  el enlace el servidor, porque cada bucket de origen tiene su política. `?ver=1` sirve los bytes desde el mismo origen,
  con `sandbox` (un HTML subido no corre con la sesión); la vista previa de PDF es la de los documentos (pdf.js).
- **«Todo el Storage en las carpetas de Gabriel»** (decisión suya): `scripts/asistente/importar-storage.mjs` crea a nombre
  de una cuenta el árbol y una `referencia` por objeto, sin copiar bytes: Documentos del SGC con la ruta original de
  «Procesos Iberia» (del manifiesto local), Expediente por categoría, Curso de Ajito, Respuestas de los trabajadores
  (una carpeta por persona), Portal planta y Tutoriales como están en su bucket. Idempotente. **El bucket del asistente no
  entra**: los chats de cada quien no los lee nadie salvo Boosty para soporte, con registro (decisión 9). Lo privado
  queda con `aviso` (respuestas de los trabajadores, documentos de perímetro sensible, expediente confidencial) y
  **compartirlo pide «Compartir igual»**; lo que generó el asistente con datos de la plataforma se revisa por linaje,
  como en el chat.
- **«/» en el chat** busca, con dos letras o más, carpetas y archivos propios o compartidos (`buscarEnBiblioteca`) y
  adjunta (`adjuntarDeBiblioteca`: filas `biblioteca` a nombre de quien adjunta, hasta 20 de una carpeta). El motor lee
  cada archivo de su `bucket`.

```
node --env-file=.env.local scripts/asistente/importar-storage.mjs [--email <cuenta>] [--revisar] [--destino produccion --confirmo]
node --env-file=.env.local scripts/asistente/probar-archivos.mjs      # 22 comprobaciones contra pruebas (:3005)
```

## Los correos (desde el 27 de noviembre de 2026)

Pedido de Gabriel: «conecta todo lo de Resend y deja todos los correos listos con diseño».

- **Salen por Resend, desde `portal.industriasiberia.com`** (dominio verificado con los DNS de Iberia). Supabase Auth usa
  el SMTP de Resend (`smtp.resend.com:465`, usuario `resend`, la `RESEND_API_KEY` —de solo envío— de contraseña; remitente
  `notificaciones@portal.industriasiberia.com`, «Plataforma Iberia»; 60 correos por hora). Las tareas del asistente mandan
  por la API con `asistente.config.correo_remitente` (la misma dirección, «Asistente de IA · Plataforma Iberia»).
- **Un solo diseño** (`lib/correo/diseno.ts`, `correoIberia()`): HTML de correo con tablas y estilos en línea, el logo
  desde el dominio público, modo claro siempre. Lo usan las 13 plantillas de Auth (`lib/correo/plantillas-auth.ts`) y el
  correo de las tareas (`correoHtml` de `lib/asistente/programador.ts`). Sin imports y solo sintaxis que se borra: Node lo
  carga directo.
- **Las plantillas de Auth se aplican desde el repo, no desde el panel de Supabase** (lo que se toque allá se pisa):
  `scripts/correo/plantillas-auth.mjs` (`--vista` deja HTML y PNG en `capturas/correos/`; `--muestras <correo>` las manda
  con datos de ejemplo; `--aplicar [--destino produccion --confirmo]` pone asuntos, plantillas, SMTP, el límite y los avisos
  de seguridad de contraseña y correo cambiados). Los textos dicen «vence en 1 hora»: es `mailer_otp_exp`.
- 🔴 **Los enlaces de los correos van a `/auth/continuar`, que no usa el enlace al abrirse: lo usa el botón** (POST,
  `usarEnlace`). Microsoft 365 (Safe Links / Defender) abre cada enlace de un correo antes que la persona; con un GET que
  consume el `token_hash`, a la gente de Iberia le llegaría «el enlace venció» sin haberlo tocado. `siguiente` solo admite
  rutas internas. `node --env-file=.env.local scripts/correo/probar-continuar.mjs` (8, contra pruebas en el :3005).

## El mapa de JD Edwards (`/sistema/administracion/jde`, ADM-JDE, desde el 3 de diciembre de 2026)

Para diseñar el espejo hay que saber qué tiene JD: qué tablas, qué guarda cada una, su esquema y de qué depende. El mapa
sale de leer el **catálogo** del AS400 (Db2 for i) y el diccionario de datos de JD; **nunca se lee un dato de negocio y
nunca se escribe en el AS400**.

- 🔴 **Solo lectura, siempre.** La conexión es jt400 con `access=read only` y `setReadOnly(true)`, y el extractor solo deja
  pasar `SELECT`/`WITH` (`volcar()` de `scripts/jde/extraer-catalogo.js`). Que el usuario no pueda escribir lo tiene que
  garantizar también el servidor: el extractor vuelca con qué permisos se leyó (`sesion`, `privilegios`, `acceso_catalogo`) y
  el mapa lo dice en `seguridad`; las pantallas avisan si el servidor deja escribir. Las credenciales van en `.env.local`
  (`JDE_DB2_HOST`, `JDE_DB2_USUARIO`, `JDE_DB2_CLAVE`), nunca en el repositorio.
- 🔴 **El mapa vive fuera del repositorio** (`JDE_MAPA_DIR`, en la máquina de quien lo extrae): el repositorio es público y el
  mapa describe la base de Iberia. En el código solo va conocimiento genérico de JD (`scripts/jde/conocimiento.mjs`: nombres
  de los sistemas, tablas estándar y relaciones clásicas del producto). **Nada de cifras, nombres de tablas propias ni
  hallazgos de Iberia en el código ni en estos documentos.**
- **En el portal** (desde el 3-dic-2026) el mapa se lee del bucket privado `jde-mapa` de Supabase (`mapa.json.gz`,
  migración `20261203130000_jde_mapa.sql`). El bucket no tiene políticas: solo lo alcanza el servidor con la clave secreta
  (`leerMapa()`, que ahora es `async`), y cada página pide antes `sistema:jde-mapa`. Con `JDE_MAPA_DIR` (la máquina de quien
  extrae) se lee el archivo local; sin él, el bucket, que se revisa cada 10 minutos por si hay un mapa nuevo. Se sube después
  de armarlo:
  ```
  node --env-file=.env.local scripts/jde/subir-mapa.mjs --destino produccion --confirmo   # pruebas por defecto
  ```
  Sin mapa en ningún lado, las pantallas dicen cómo cargarlo (`SinMapa`).
- **Cómo se arma** (Java 8 con `jjs` —Nashorn— y el controlador JTOpen; no hace falta compilar):
  ```
  node --env-file=.env.local scripts/jde/extraer-catalogo.mjs   # catálogo → JDE_MAPA_DIR/../JDE_DB2_mapa/AAAA-MM-DD/*.jsonl
  node --env-file=.env.local scripts/jde/armar-mapa.mjs         # la última extracción → JDE_MAPA_DIR/mapa.json
  node --env-file=.env.local scripts/jde/extraer-orquestaciones.mjs   # (opcional) las definiciones del Orchestrator
  node --env-file=.env.local scripts/jde/extraer-descripciones.mjs    # (opcional) el nombre oficial de cada tabla en JD
  ```
  (los dos opcionales van antes de `armar-mapa.mjs`; `extraer-descripciones.mjs` toma los nombres del `mapa.json` anterior).
  `extraer-catalogo.mjs` pide además `JT400_JAR` y `JJS`, y se niega a escribir dentro del repositorio. Esquemas por defecto
  `PRODDTA,PRODCTL` (`JDE_ESQUEMAS`), diccionario `DD920` (`JDE_DICCIONARIO`). Lee de QSYS2 tablas, estadísticas, columnas,
  claves, índices, vistas y sus dependencias, disparadores y diario, más el diccionario (F9200/F9202/F9203/F9210) y los
  nombres de los UDC (F0004/F0005).
- **Qué arma `armar-mapa.mjs`**: cada tabla con su sistema (sale del nombre: F**42**11 → 42; F55–F59 son propias), su
  **clase** (estándar, propia, interfaz Z, extensión, copia, respaldo, de trabajo, técnica, vista), descripción, filas,
  tamaño, clave primaria, diario y disparadores; el **esquema** de las que tienen datos (columna → ítem del diccionario, que es
  el nombre sin el prefijo de dos letras; su nombre en español; fecha juliana CYYDDD; decimales implícitos; validación contra
  un UDC o una tabla) y las **dependencias**. JD no declara llaves foráneas, así que cada dependencia dice de dónde salió
  (`TIPOS_RELACION` de `lib/jde-mapa.ts`): `vista` (SYSVIEWDEP), `diccionario` (regla FILE del F9210), `conocida`
  (`RELACIONES` de `conocimiento.mjs`), `detalle` y `clave` (la clave primaria de una está entera en la otra; inferida) y
  `copia`. Lo inferido con varios candidatos queda «por confirmar».
- **Las pantallas** (`lib/jde-mapa.ts` lee el JSON y lo guarda en memoria hasta que cambie; `components/sistema/jde/`):
  Resumen (módulos de JD por área y lo que hay que saber antes del espejo) · Tablas (filtros por sistema, clase y datos) ·
  la ficha de cada tabla (`/tablas/PRODDTA.F4211`: esquema, índices, dependencias con dibujo —React Flow + dagre— y la
  propuesta de tabla en Postgres con `tipoEspejo()`) · Dependencias (dibujo por módulo, las tablas de las que más se depende) ·
  Para el espejo (cómo leer cada tabla: por diario, por fecha de cambio UPMJ o recarga completa, y qué pedir a Tecnología).
- **La búsqueda** es una sola, `buscarTablas()` de `lib/jde-mapa.ts`: la usan Tablas (`?q=`) y el buscador con sugerencias
  (`BuscadorTablas`, en Dependencias), que pide `/sistema/administracion/jde/buscar?q=`. Busca sin tildes ni signos por
  nombre, etiqueta de XSALE (separa «ListProductUnit» y la compara junta: «listproducto» y «list product» la encuentran),
  descripción, módulo y, al final, campos; cada palabra se prueba también sin su terminación (plurales, «producto» →
  «product») y con su equivalente en inglés para las etiquetas de XSALE (`EN_INGLES`). Ordena por dónde coincidió. Al
  buscar, Tablas mira todas las tablas, no solo las que tienen datos.
- **Orquestaciones** (`/sistema/administracion/jde/orquestaciones` y `/orquestaciones/[nombre]`): cómo entra y sale cada dato
  entre la app de ventas y JD por el **Orchestrator** (servidor AIS). Base para rediseñar esa conexión en el front de
  vendedores.
  - 🔴 **Solo se leen las definiciones, nunca se ejecuta una orquestación.** `scripts/jde/extraer-orquestaciones.mjs` abre
    sesión en el AIS y solo llama a lo que deja pasar `PERMITIDAS`: `/jderest/studio/udo/getList/ORCH` y
    `/jderest/studio/udo/getSingle/{ORCH|SREQ|RULE|XREF|WLST}/<objeto>`. Nunca `/jderest/v3/orchestrator/<nombre>` (eso la
    ejecuta) ni `save`, `saveas`, `reserve`, `unreserve`, `delete` o `requestpublish` del Studio. Cierra la sesión al
    terminar. Credenciales en `.env.local` (`JDE_AIS_URL`, `JDE_AIS_USUARIO`, `JDE_AIS_CLAVE`); escribe en
    `JDE_MAPA_DIR/AAAA-MM-DD/orquestaciones/`, fuera del repositorio.
  - `armar-mapa.mjs` las cruza con las tablas (`scripts/jde/armar-orquestaciones.mjs`) y deja `orquestaciones` en
    `mapa.json`. Cada orquestación es `entra` (graba en JD), `sale` (lista que baja la app) o `consulta`, con sus
    entradas (el JSON que recibe), sus pasos en orden (con las ramas de las reglas) y las tablas que lee o escribe.
  - **Qué tan seguras son las columnas**: en las lecturas (data requests) son exactas, JD las nombra (`F4211.OORN`). En las
    pantallas (form requests) el control no dice su columna: para las estándar va en `APLICACIONES` de
    `conocimiento.mjs` (aplicación → tablas que graba y control → `tabla.ítem`); para las propias se deduce la tabla por el
    número (P5… → F5…) y la columna se propone por el nombre del control, marcada **probable** hasta confirmarla en el
    Studio. En los conectores de base de datos salen del SQL del script (sin comentarios).
  - La ficha de cada tabla dice qué orquestaciones la usan. La página de cada orquestación sigue cada campo que manda la app
    hasta su columna de JD.
- **Permiso**: la casilla `sistema:jde-mapa` (solo «ver»). El módulo es de interfaz (`MODULO_MAPA_JDE` en
  `lib/plataforma/dominios.ts`, no está en `control.modulo`): sin la casilla solo lo ve el administrador.
- **Qué es cada tabla** (`descripcion` y `origen`), en este orden: `conocida` (`TABLAS` de `conocimiento.mjs`, en español) ·
  `uso` (las que baja la app de ventas: su lista, su nombre en JD y sus campos principales) · `jd` (el nombre que le dieron en
  el catálogo de objetos de JD, F9860) · `inferida` (copias y variantes, por su tabla base). El nombre en JD queda además en
  `oficial`, y los campos principales en `pista`. F9860 no está al alcance del usuario de Db2: `extraer-descripciones.mjs` lo
  lee por el AIS con un BROWSE (lo mismo que el Data Browser de JD), solo de los nombres que ya están en el mapa, sin
  ejecutar orquestaciones ni escribir.

## Seguridad — no negociable

Todo el contenido es material de Iberia bajo NDA (sección 09 de la propuesta).

- **RLS activa en todas las tablas.** Nada es legible sin sesión. Al crear una tabla,
  habilitar RLS y escribir sus políticas en la misma migración.
- **Autorización en dos capas**: `lib/auth.ts` (`requerirPermiso`, `puede`,
  `requerirSesion`) en el servidor, y RLS en la base. Una página nunca confía solo en
  el `proxy.ts`, y una acción de servidor no confía en que el botón estuviera escondido.
- **Roles configurables, con un nivel como techo.** Ver «Roles y permisos», abajo.
  `profiles.rol` sigue existiendo —todas las políticas viejas lo leen— pero ya no se
  escribe a mano: sale del rol asignado.
- 🔴 **Nadie cambia su propio rol, estado u organización.** La política «actualizar
  perfil propio» deja escribir la fila entera —RLS no restringe columnas— y hasta el 25
  de septiembre de 2026 un lector se hacía administrador con una llamada a la API.
  Lo cierra el trigger `a_profiles_proteger_acceso`, y `probar:permisos` lo comprueba.
  **Cualquier política de «lo propio» sobre una tabla con columnas de acceso necesita
  su trigger**: la RLS decide qué filas, no qué columnas. **Y una columna que no se debe leer se cierra con
  privilegios de columna**, no con RLS (así está el contacto de `empleados`; ver «El canal dentro de la plataforma»).
- **`SUPABASE_SECRET_KEY` bypasea RLS.** Solo en `createAdminClient()`, y solo para
  provisionar usuarios. Nunca para leer datos por cuenta de un usuario.
- **Recuperar la contraseña** (19 de octubre de 2026): «¿Olvidaste tu contraseña?» en el login
  → `/login/recuperar` pide el correo y **contesta siempre lo mismo**, exista o no la cuenta →
  Supabase manda el enlace → **`/auth/continuar`** (desde el 27-nov-2026; ver «Los correos») abre
  la sesión de recuperación al tocar «Continuar» → `/login/nueva-clave` la cambia con `updateUser`.
  `/auth/confirmar` (GET, `code` de PKCE o `token_hash`) queda para los enlaces viejos.
- **El login** (26-nov-2026, para salir en vivo): sin textos de Boosty; el correo escrito se recuerda en el navegador
  (`localStorage`, nunca la contraseña) y es un campo controlado, porque React limpia los no controlados al terminar la
  acción y un intento fallido lo borraba; la contraseña lleva el ojito (`CampoClave`, también en «nueva contraseña»).
  🔴 **«Salir» es `signOut({ scope: 'local' })`**: sin el alcance, Supabase cierra la sesión de la persona en todos sus
  dispositivos, la app del teléfono incluida. `node --env-file=.env.local scripts/probar-login.mjs [--base …] [--email …]`.
- **Sin registro abierto**: las cuentas se crean desde `/dashboard/usuarios`, desde el
  padrón al acuñar un enlace, o con `npm run crear:usuario` — las tres por la API de
  administrador. 🔴 **Y el registro de Supabase está cerrado (`disable_signup`)**, que es lo
  que de verdad lo cumple: `handle_new_user` toma el rol de los metadatos del alta, así que
  con el registro abierto cualquiera con la clave pública se creaba una cuenta de
  administrador. Estuvo abierto hasta el 25 de septiembre de 2026, sin que nadie lo usara;
  `probar:supabase` falla si se vuelve a abrir. La interfaz sin botón de registro no cerraba
  nada: la API de Supabase es pública.
- **Producción está en Netlify**, en la cuenta de Iberia, y cada push a `main` despliega. ⚠️ **Una pestaña abierta antes de un
  despliegue tiene el código viejo**: al tocar una acción, «Server Action … was not found» (409). `deploymentId` en
  `next.config.ts` (el `DEPLOY_ID` de Netlify) hace que Next recargue la página entera al detectar otra versión, y
  `AvisoVersionNueva` (layout raíz) muestra «Hay una versión nueva · Recargar» si igual llega el error (26-nov-2026).
  Cómo está configurado y qué variables lleva, en `DESPLIEGUE.md`.
- **Bucket privado**: se descarga por `app/sistema/programa/levantamiento/archivos/[id]/descargar/route.ts`
  (las rutas viejas de `/dashboard/archivos/…` redirigen ahí),
  que exige sesión y firma una URL de 60 s.
- **Y se previsualiza por `[id]/ver`**, que es otra ruta por una diferencia de una palabra:
  `descargar` firma con `{ download: nombre }`, lo que pone `Content-Disposition: attachment`
  y hace que el navegador guarde el archivo en vez de mostrarlo — dentro de un `iframe` eso
  no previsualiza, dispara una descarga. `ver` sirve los bytes **desde el mismo origen**, y es
  la única vez que el binario pasa por el servidor de Next: así el visor lee un `.md` con
  `fetch` sin pelear con CORS y mete un PDF en un `iframe` sin que la redirección se lo lleve
  a otro dominio. Son nueve archivos que mira el equipo consultor, no doscientos teléfonos.
- **Al subir**, el binario **no pasa por el servidor de Next**: el navegador escribe directo
  en Storage y luego una server action registra la metadata. *(Al previsualizar sí pasa, y es
  la excepción — ver la viñeta de arriba. La diferencia está en el tamaño y en quién: una
  subida puede ser un PDF de 20 MB desde cualquier conexión; una previa son nueve archivos
  que abre el equipo consultor.)*

## Trampas conocidas

- **Una política RLS que se pregunta por su propia tabla entra en recursión.**
  «Soy participante si existe una fila donde soy participante» → Postgres responde
  `infinite recursion detected in policy` y la operación falla **en silencio** desde el
  cliente. La salida es una función `security definer` que consulta sin volver a pasar
  por RLS: `participo_en`, `soy_miembro`, `coordino_grupo`, `cabe_otro_participante`.
- **`.insert().select()` bajo RLS falla si la política de SELECT aún no te alcanza.**
  Al crear una conversación todavía no participas en ella, así que el `RETURNING` vuelve
  vacío. Generar el id con `crypto.randomUUID()` antes de insertar.
- ⚠️ **Supabase corta cada consulta en 1.000 filas (`max_rows`) y no avisa**: devuelve
  las primeras mil como si fueran todas. Pasó con la transcripción —FOR-002 tiene 2.723
  turnos y la página enseñaba 1.000— y con los scripts que renombran hablantes, que leían
  los ids de una vez y dejaban el resto con el nombre viejo. Lo que pueda pasar de mil se
  pagina con `.range()`; un `update` masivo va en tandas hasta que no quede nada que
  coincida; y para contar, `count: 'exact', head: true`, nunca el largo del arreglo.
- ⚠️ **En una inserción de varias filas, supabase-js pone NULL en la columna que una fila
  no trae** —no el valor por defecto de la tabla—. Con columnas `not null` la inserción
  entera falla. Cada fila lleva todas las columnas.
- ⚠️ **Un `next dev` cuya terminal murió sigue vivo, y rompe todas las rutas con parámetro.**
  Cuando Claude Code corta una tarea en segundo plano por falta de memoria, en Windows cae la
  terminal y no el árbol de Node: el servidor sigue escuchando, pero su salida da `write EPIPE`,
  y el proceso hijo que Next lanza por cada ruta dinámica (`/informe/[slug]`,
  `/canal/adiestramiento/[numero]`) hereda esa salida rota y muere al arrancar. En el navegador
  sale un 500 con «Jest worker encountered 2 child process exceptions»; las rutas fijas cargan
  bien, y eso despista. Pasó dos veces el 27 de septiembre de 2026. ⚠️ **Redirigir la salida a un
  archivo desde la terminal de Claude Code no alcanza** —fue el primer arreglo, y volvió a pasar—:
  `npm` y `scripts/servidor.mjs` siguen colgando de esa terminal, el sistema los mata con ella, y
  Next queda escribiéndole a un proceso muerto. Se cierran los procesos de Node de Iberia y se
  levanta **desligado de la terminal**, como proceso propio de Windows que escribe directo a su
  archivo:

  ```
  Start-Process cmd.exe -ArgumentList '/c','npm run dev -- -p 3001 > capturas\servidor-3001.log 2>&1' -WindowStyle Hidden
  ```
- **Git Bash convierte en ruta de Windows cualquier argumento que empiece por `/`**:
  `/dashboard/roles` llega al script como `C:/Program Files/Git/dashboard/roles`. Para
  pasarle rutas de la app a un script, `MSYS_NO_PATHCONV=1`.
- Un módulo `'use server'` solo puede exportar funciones async. Las constantes
  compartidas van aparte — por eso existe `lib/storage.ts`.
- Los tipos de ruta (`PageProps<'/…'>`) se generan: tras añadir una ruta, correr
  `npx next typegen` antes de `tsc --noEmit`.
- ⚠️ **PostgREST no fija `request.jwt.claim.sub`: trae el usuario en `request.jwt.claims`.** `auth.uid()` lee los dos, pero un
  `current_setting('request.jwt.claim.sub')` devuelve nulo en una sesión de verdad (así se perdía el aprobador en
  `org.publicar_cambios`). Para saber quién llama, `auth.uid()`.
- Regenerar tipos de base tras cada migración:
  `supabase gen types typescript --project-id <ref> --schema public > lib/database.types.ts`

### Trampas al editar y al verificar

Salieron de romperse, una por una, y vivían en la bitácora. Cada una costó al menos una corrida.

- ⚠️ **En una plantilla de JavaScript, un escape que el lenguaje no reconoce pierde la barra**:
  `\d`, `\b` y `\p{L}` llegan al regex como `d`, `b` y `p{L}`, y fallan en silencio. En una
  plantilla, la barra se escribe doble o no está. Y **la terminal de esta máquina también se come
  barras** en heredocs y en `node -e`: un script con regex se escribe con la herramienta de
  escritura, no pegado en la terminal.
- **`\w` y la frontera `\b` son ASCII en JavaScript**: fallan en la primera tilde, y aquí todo
  lleva tildes. Se usa `\p{L}` con la bandera `u`.
- **No correr `npx prettier` sobre los archivos**: el repositorio no tiene configuración, y
  prettier aplica la suya —comillas dobles y punto y coma—, que es lo contrario del estilo.
- **En GNU sed, `` \` `` es el ancla de inicio del texto, no una comilla**: un `sed` sobre
  markdown con comillas invertidas le puso una a cada línea de la bitácora. Para markdown, la
  herramienta de edición o un script de Node.
- **Delimitar un reemplazo por «lo siguiente que reconozco» es frágil**: así se fueron 939 líneas
  del generador del informe. Se acota por el cierre real, y **se commitea antes de una cirugía
  grande**.
- **`Intl.DateTimeFormat` sin `timeZone`** lee el primero del mes a medianoche UTC como el mes
  anterior visto desde Venezuela. Siempre `America/Caracas`.
- **Las esperas fijas mienten** en las pruebas (`waitForTimeout`): una página lenta pasa por rota.
  Se espera a lo que se busca —`waitForURL`, un selector—.
- **Las suites apuntan al 3000 por defecto, y en esta máquina el 3000 es otra aplicación**: se les
  pasa `--base` o `BASE_URL`, o prueban la aplicación equivocada.
- **Una comprobación que se salta en silencio es peor que no tenerla**: `probar:adiestramiento`
  pasó de 16 a 9 comprobaciones y siguió diciendo «sin fallos». Si falta lo que la prueba
  necesita, la prueba lo crea o falla.

## Verificación visual — obligatoria

Si el cambio toca la interfaz, **hay que mirarla**. Que compile, que el asset devuelva
200 y que el HTML contenga los marcadores esperados **no** demuestra que se vea bien:
un logo deformado por `align-items: stretch` pasa las tres comprobaciones.

```
npm run capturar                                      # todas las páginas
npm run capturar -- --solo programa                   # iterar sobre una
npm run capturar -- --password "<clave>" --solo login # por el formulario de verdad
```

Levanta Chromium, recorre las 14 páginas, recorta los detalles que se juzgan de cerca (los
logos), reporta los errores de consola y deja todo en `capturas/` (ignorada por git). Luego
**abrir las imágenes**.

**No pide contraseña**: acuña la sesión con un enlace mágico emitido con la clave de
servicio y la inyecta como cookie, igual que `capturar:adiestramiento`. Una verificación
obligatoria que depende de que alguien esté delante para teclear una clave es una
verificación que se salta. Con `--password` sí pasa por el formulario, y eso es lo que hay
que usar cuando lo que se está mirando es el login.

## Comandos

```
npm run dev                 # servidor de desarrollo
npm run tipos               # tsc --noEmit
npm run probar:fireflies    # 50 verificaciones del parser (sin red)
npm run probar:acceso       -- --password "<clave admin>"   # políticas RLS reales
npm run probar:paginas      -- --password "<clave admin>"   # render con sesión real
npm run probar:canal        -- --password "<clave>"         # RLS del canal
npm run probar:bloqueos                                     # reportes y bloqueos con sesiones reales · sin clave
npm run capturar:canal      -- --password "<clave>" --flujo # el canal en teléfono
npm run crear:usuario       -- --email … --password … --rol …
npm run probar:apns         -- <ruta>\AuthKey_<id>.p8   # la clave de APNs contra Apple · 400 BadDeviceToken = bien
npm run probar:adiestramiento               # RLS del curso de Ajito, sin clave
npm run capturar:adiestramiento             # el curso en teléfono y el panel
npm run sembrar:adiestramiento -- --abrir   # oficios, matrículas y apertura
npm run probar:voz                          # muestras de Paola y Sebastián
npm run generar:guion                       # el guion a datos, con su chequeo
npm run generar:audios                      # los audios de Ajito, del guion, con las dos voces
npm run medir:ritmo                         # calibrar una voz a 192 palabras por minuto
npm run subir:audios                        # al bucket privado
npm run capturar:oficios                    # el curso visto por cada oficio
npm run probar:ajito                        # qué contesta Ajito · pide ANTHROPIC_API_KEY
npm run generar:fichas                      # las fichas de bolsillo, del guion
npm run subir:fichas                        # al bucket privado
npm run probar:certificado                  # guardas, la lección 8, la imagen y el canal
npm run probar:recordatorios                # la escalera del empujón y los mensajes
npm run probar:padron                       # el enlace como credencial · 25 comprobaciones
npm run probar:supabase                     # que todo exista de verdad en el proyecto
npm run probar:permisos                     # roles y permisos contra la RLS real · 34 comprobaciones
npm run importar:transcripciones            # el levantamiento, con los hablantes por nombre
npm run importar:transcripciones -- --revisar   # dice qué cargaría, sin escribir
npm run cargar:hallazgos                    # hallazgos propuestos desde contenido/hallazgos/
npm run subir:documentos                    # propuesta, contrato y correos al expediente
npm run capturar                            # las 14 páginas, sin clave
npm run sembrar:programa                    # la línea de tiempo del programa
npm run sembrar:programa -- --limpiar       # y borra los hitos que ya no están en el archivo
npm run sembrar:horas                       # el registro de horas, partida por partida
npm run sembrar:horas -- --limpiar          # y borra las que ya no están en el archivo
npm run importar:padron                     # las 276 personas de Capital Humano
npm run importar:padron -- --sedes          # el reparto crudo por centro de costo
npm run informe:estructura                  # las 12 secciones: genera las suyas y numera las demás
npm run expediente                          # el dossier de trazabilidad, a Insumos/ · SOLO consultores
npm run sembrar:procesos                    # el inventario del taller a la base, para el mapa
npm run sembrar:procesos -- --revisar       # dice qué sembraría, sin escribir
npm run sembrar:circuitos                   # los circuitos, el espejo y los hallazgos en su punto, del taller
npm run sembrar:circuitos -- --revisar      # dice qué sembraría, sin escribir
npm run respaldar:informe                   # el informe, sus talleres y los circuitos a disco
npm run secciones -- --bajar                # las secciones del informe a disco, para corregirlas
npm run secciones -- --subir                # y de vuelta a la base, solo las que cambiaron
npm run generar:guias                       # las 3 guías de entrevista adaptadas a Iberia
```

## El programa (`/sistema/programa`, PRG)

Desde el 20 de noviembre de 2026 (decisión de Gabriel) **todo lo del panel viejo vive en la plataforma**, en el dominio
Programa; solo el informe se queda afuera. Tres módulos de `control.modulo`: **PRG-PLN · Plan y seguimiento**
(`/sistema/programa`: Resumen · Consumos · Línea de tiempo · Calendario · IA), **PRG-LEV · Levantamiento**
(`/sistema/programa/levantamiento`: Resumen · Entrevistas · Archivos · IA) y **PRG-BIB · Biblioteca**
(`/sistema/programa/biblioteca`, con el enlace al informe). Las casillas son **las mismas de siempre**
(`modulo:panel`, `modulo:entrevistas`, `modulo:archivos`, `modulo:programa`, `modulo:calendario`); PRG-PLN sale en el
menú también con solo el calendario y PRG-LEV con solo el expediente (`RECURSOS_ALTERNOS` de `lib/plataforma/dominios.ts`).
Las cifras son del registro (`programa_horas_mes` —en horas, contra 107—, `programa_sesiones`, `programa_entregables`,
`levantamiento_entrevistas`, `levantamiento_archivos`; migración `integracion_programa`). Fichas `entrevista`, `archivo`
y `actividad` (esta por `calendario_actividades.ref`) en `lib/plataforma/fichas/programa.ts`. 🔒 **La transcripción, las
notas del consultor y los hallazgos sin validar son «solo Boosty»**: la app solo se los muestra al equipo (`esEditor`).
*(Desde el hotfix del 20-nov-2026 la RLS de `transcripcion_segmentos` y `hallazgos` es solo del equipo —`es_editor()`—; la
portada del informe cuenta los validados con `hallazgos_validados()`.)* 🔴 **Desde `privacidad_programa` (20-nov-2026)**
`entrevistas`, `sesion_participantes` y `personas` piden `modulo:entrevistas` · ver (o el equipo), y `archivos` —con su
bucket— `modulo:archivos` · ver. **`notas_consultor`, `fireflies_url` y `busqueda` (que indexa las notas) no salen de
`entrevistas` por la API** —ni al equipo—: se leen con `internasDeEntrevistas()` (`entrevistas_internas()`, solo editores),
y una consulta nueva nombra sus columnas (`COLUMNAS_ENTREVISTA` de `lib/contacto.ts`). `personas.email`, `telefono` y
`notas` no los lee ninguna pantalla y ya no salen. **Las cifras que leía quien no abre la tabla salen de funciones que
cuentan**: `cuenta_entrevistas()` (portada del informe), `hallazgos_por_estado()` (sesión y ficha), `sesiones_linea()`
(Línea de tiempo de Consumos), `ui.m_programa_sesiones` (corre como dueña y pide `modulo:programa`), y
`ui.programa_entrevistas`/`programa_archivos` corren como su dueña con la casilla en su `WHERE`. Las fichas `entrevista`, `archivo` y `actividad`
tienen línea de tiempo (comentarios, menciones, seguir, tareas, recientes) con la casilla de su módulo, y Ctrl K busca
sesiones —código, título, fecha; nunca la transcripción— con `modulo:entrevistas` · ver.
Cada ruta vieja de `/dashboard/**` redirige a la nueva con sus parámetros; `/dashboard` va a Mi día (o a la primera
pantalla de quien no tiene `modulo:panel`). El layout y la barra del panel viejo se retiraron.

### La hoja de ruta de la plataforma (`/sistema/programa/hoja-de-ruta`, desde el 21-nov-2026)

Pedido de Gabriel: «qué hemos ejecutado y qué es lo que falta». Pestañas **Hoja de ruta** y **Módulos** de PRG-PLN (las
primeras; el Resumen sigue siendo el del programa de consultoría: horas, sesiones, calendario). Migración
`20261121090000_hoja_de_ruta.sql`.

- **El plan es dato, nunca archivo del repo**: `control.fase_plataforma` (12 fases, una `actual` con su `situacion`),
  `control.hito_plataforma`, `control.pendiente_plataforma` (dueño `iberia`/`gabriel`/`boosty`, qué destraba, plazo) y
  `control.decision_plataforma` (las G-xx). `control.modulo` suma `ref` (su ficha `modulo:<ref>`), `en_plan` (FIN-TAS es de
  interfaz: no cuenta en los 65), `fase_clave`, `frontera`, `dueno` y `construido`. Se cargan con
  `scripts/plataforma/importar-hoja-de-ruta.mjs` desde `plataforma/plan/datos/*.csv` y `plataforma/semillas/hoja-de-ruta.json`
  (fuera de git): pruebas por defecto, `--destino produccion --confirmo` para producción, `--revisar` para ver qué haría.
  🔴 **Sin `--pisar` no reescribe lo que ya existe** (solo completa campos vacíos): lo que se marca en la plataforma manda.
- **Cifras del registro**: `plataforma_modulos` (con `por_dominio`, de donde salen las barras), `plataforma_hitos` y
  `plataforma_pendientes`. Mi día de admin y consultor lleva «En qué vamos» (`components/sistema/programa/en-que-vamos.tsx`).
- 🔒 **«Solo equipo» es `privado.es_equipo_boosty()`: admin o consultor y `profiles.organizacion = 'boosty'`.** No basta
  `es_editor()`: Alberto es administrador de Iberia. Lo usan las decisiones (todas `solo_equipo`), los pendientes internos y
  la nota de los hitos, que no sale por la API (privilegio por columna) sino por `control.notas_hitos()`. En la app,
  `esEquipoBoosty(sesion)` de `lib/plataforma/hoja-de-ruta.ts` (con «ver como», nada interno). ⚠️ Una consulta nueva a
  `hito_plataforma` nombra sus columnas: `select *` da `42501`.
- **Escribir pide `modulo:programa` · editar** (acción nueva de la matriz; de fábrica para Consultor; el nivel administrador
  ya lo puede todo) y va por columnas: estado de fase, estado y fecha de hito, resolver o reabrir un pendiente (la fecha la
  pone la base), la decisión de una G-xx y el **estado de un módulo** (de `control.modulo`, la API solo escribe `estado`:
  ruta y recurso deciden el menú). Todo con `control.auditar`.
- Lo lee Iberia: sin dinero (el script se detiene si un texto visible trae un monto), sin régimen contractual (P, P\*, E) y
  sin alarmas. `TablaDatos` acepta `envolver` en una columna de texto largo.
- `scripts/plataforma/mirar.mjs --como iberia` entra como administrador de la organización Iberia (como Alberto).

Lo de abajo sigue valiendo tal cual para Consumos (antes `/dashboard/programa`).

En el panel se llama **«Consumos y línea de tiempo»** («Consumos» en la barra) desde el 25 de
septiembre: «El programa» no decía qué había adentro.

La cláusula 8 del contrato obliga a dos cosas que no vivían en ninguna parte: una bolsa de
**107 horas al mes** administrada como promedio dentro de la fase, y un **reporte mensual
de consumo**. Este módulo es de donde sale ese reporte.

- **El calendario no es el de la propuesta, y es a propósito.** La propuesta pone el
  Documento de Arquitectura en el Mes 5 —enero—, pero el aviso de no renovación es de 30
  días sobre un plazo que vence el 6 de enero: **Iberia decide si sigue el 6 de diciembre**,
  un mes antes de recibir el instrumento para decidir. Todas las fechas de `VENCE` en
  `lib/programa.ts` están corridas para que el comité apruebe con el documento en la mano.
  **Y se corrieron otra vez: la entrega es el 21 de octubre de 2026**, acordada con Alberto.
  Levantamiento e inventario van dentro del documento y vencen con él. Al mover una fecha se
  cambian `VENCE` **y** el hito de `sembrar-programa.mjs`; como la idempotencia es por (fecha,
  título), la fila vieja queda viva y se borra con `sembrar:programa -- --limpiar`.
- **Los perfiles y las tarifas son términos firmados, no configuración.** Viven en
  `lib/programa.ts`, no en una tabla de ajustes. `BOLSA_MENSUAL` y `FEE_MENSUAL` se calculan
  de las cuotas: si cambia una, cambia el total, y nadie tiene que acordarse de dos sitios.
- **Se tarifa el perfil, no la persona.** La misma persona carga como perfiles distintos
  según lo que estuviera haciendo: conducir una entrevista es trabajo de consultor de
  procesos aunque la haga el director.
- **Las sesiones no se copian a `hitos`.** La vista `linea_de_tiempo` las lee de
  `entrevistas`, que ya tienen su fecha. Dos listas de lo mismo dicen cosas distintas en dos
  semanas. **Una formación sin grabación también va ahí**, como sesión `FOR-` en estado
  `realizada`: el entrenamiento de gerentes del 23 de septiembre es `FOR-003`.
- **«Lo que viene» es lo que no se ha hecho, no lo que tiene fecha futura.** Separando por
  fecha, una sesión programada que no ocurrió y un entregable vencido caían en «Lo hecho»
  —ENT-029 salía hecha con sus 60 minutos—. Lo vencido y sin hacer sale como «Pendiente»,
  en neutro. La vista da `previsto` a una sesión `programada`, y la página solo muestra la
  duración de lo que ocurrió.
- **El resumen de arriba es una línea por mes**, de `LO_QUE_TRAJO_EL_MES` en
  `lib/programa.ts`. **Al cargar las horas de un mes, se añade su línea.** Era un párrafo
  escrito en agosto que en septiembre seguía diciendo «el primer mes concentró el arranque».
- ⚠️ **Este módulo lo lee Iberia.** *(Cambió el 31 de agosto, por decisión de Gabriel. Antes
  decía «las horas son de editores»: `hitos` y `registros_horas` estaban cerrados a Boosty y
  el consumo se entregaba redactado en el reporte mensual. Un reporte llega una vez al mes;
  la pregunta «¿en qué están?» aparece cualquier martes.)* Escribir sigue siendo solo de
  editores: Iberia lee su programa, no lo carga.

  Que lo lea el cliente manda sobre cómo se escribe, y de ahí cuatro reglas:

  - **Nada de dinero en pantalla.** Ni tarifas, ni valor consumido, ni el fee. El precio está
    firmado; un contador de dólares corriendo no informa, negocia. `TARIFA` y `FEE_MENSUAL`
    viven en `lib/programa.ts` y se usan al escribir el reporte mensual.
  - **Nada de alarmas.** Las horas se promedian dentro de la fase (cláusula 8) y el riesgo de
    la implementación es de Boosty (cláusula 5): un mes por encima de la referencia es
    información, no un problema del cliente. Se muestra la cifra y se explica; no se pintan
    casillas en rojo ni se ponen múltiplos de la cuota. La marca «en riesgo» —que es juicio de
    seguimiento interno— solo la ve un editor.
  - **Lo interno va en `PENDIENTES.md`**, no en la descripción de un hito. Lo que falta por
    confirmar, quién debe qué y las estimaciones por revisar no se escriben ahí.
  - **El rótulo importa tanto como el dato.** `gestion` se llamaba «Dirección, gobierno y
    reportería» y con las 40 h del dashboard y las 16 del importador adentro el cliente leía
    90 horas de pura administración. Ahora es «Herramientas y dirección del programa» y lleva
    su nota. No se movió un solo registro.
- **Una partida no es una jornada.** Es un bloque de trabajo con la fecha en que se entregó:
  «el canal, 36 h» va en una sola fila. El tope de 160 h es cazafallos de tecleo, no un
  límite de negocio.
- **Lo que se cobra aparte no descuenta bolsa.** `imputacion` distingue `bolsa`, `fase_0`
  —la etapa anterior, cobrada en los USD 4.700—, `fase_2` —el curso de planta, que va por
  licenciamiento de USD 60— y `adicional`. Cargar en la bolsa algo que además se factura sería
  cobrarlo dos veces.
- ⚠️ **`fase_0` existe porque el corte por mes no alcanza.** El contrato se firmó el 6 de
  agosto, así que el deck de la sesión de lanzamiento y la negociación contractual —1.º y 3 de
  agosto— caen del lado de la Fase 1 por fecha aunque sean cierre de la etapa anterior. La
  imputación lo saca; la fecha no puede.
- **El cuadro de la pantalla es por mes *y por perfil*, con la cuota de cada uno.** Es el
  cuadro que define el contrato, y es lo que el cliente pidió ver: un total mensual solo no
  dice en qué mes se pasó un perfil y en cuál se quedó corto. La diferencia va **escrita** en
  la casilla —«+34», «−9»—, nunca pintada en rojo, y quien se pasa se distingue por
  seminegrita: forma, no tono.
- **Un solo registro de horas: `sembrar-horas.mjs`.** `sembrar-programa.mjs` siembra hitos y
  nada más. Los dos escribían en `registros_horas` con descripciones distintas para el mismo
  trabajo, así que la jornada del 20 de agosto entraba dos veces —5,42 h en uno y 10,5 h en
  el otro— y, con `--limpiar` de por medio, correrlos en un orden duplicaba y en el otro
  desaparecía.
- ⚠️ **La idempotencia va por (fecha, descripción) en las horas y por (fecha, título) en los
  hitos.** Cambiarle el texto **deja viva la fila vieja**: las horas se cuentan dos veces y
  el mismo hito sale dos veces con estados que se contradicen. Los dos scripts listan lo que
  está en la base y no en su archivo; `--limpiar` lo borra.
- 🔴 **Lo que se corrige en el panel hay que pasarlo al archivo antes de volver a correr
  `sembrar:horas`.** El 25 de septiembre la base tenía cuatro partidas de agosto corregidas
  desde el panel —el 26 partido en sala y traslado, tres con otra persona— que el archivo no
  conocía: correrlo habría metido 18 h de más y deshecho los cambios de persona. Ahora el
  script **no escribe si la base tiene partidas que él no conoce**; lista cuáles y pide
  pasarlas al archivo (o `--limpiar`, o `--forzar`).
- **En las formaciones, la sala va a `formacion` y la preparación y el traslado, a
  `gestion`.** Es como Gabriel partió el 26 de agosto, y así se cargó el 23 de septiembre.
- **Lo anterior a la firma no descuenta bolsa.** Es Fase 0, ya cobrada por USD 4.700 aparte.
  `consumeBolsa()` corta **por mes calendario**, no por día, porque el fee se factura así y
  una fila mensual que mezclara horas que cuentan con horas que no, no se podría leer.
  El script y la pantalla tienen que usar el mismo corte o el reporte dice dos cosas.

## El calendario (`/sistema/programa/calendario`)

Lo que viene después de la Fase 1, en un solo calendario: la **Fase 2 · Aliviar** (la línea
tecnológica, noviembre de 2026 a abril de 2027) y **New Iberia** (desarrollo organizacional y
procesos con el señor Carlos, hasta octubre de 2027). Desde el 28 de octubre de 2026.

- **Las actividades viven en `calendario_actividades`**, no en el código: Amanda coordina las
  agendas con cada área y las va marcando —estado, fecha confirmada y nota— sin pasar por un
  despliegue. El título, las fechas previstas y el responsable no se editan desde la página: son lo
  acordado con Iberia y con el señor Carlos, y se cambian en la base. Las 78 de partida salieron del
  HTML de Gabriel y están sembradas en la migración `calendario`.
- **El vocabulario está en `lib/calendario.ts`**: ocho frentes con su color —categorías, no la
  marca—, cuatro tipos y cinco estados. Las claves espejan los `CHECK` de la tabla. Los entregables y
  los hitos son los rombos de la línea de tiempo.
- **La casilla es `modulo:calendario`**, con ver y editar, y la RLS la oye: leer pide ver y
  actualizar pide editar. De fábrica la tiene el rol Consultor; los roles de Iberia, si se les marca.
- ⚠️ **Lo lee Alberto**, que es administrador: las reglas de Consumos valen aquí. Nada de dinero en
  pantalla, aunque las propuestas lo traigan, y lo interno va en `PENDIENTES.md`.
- «Hoy» se calcula en `America/Caracas` en el servidor y se le pasa a la vista.
- **La línea de tiempo se despliega por frente** (29 de octubre de 2026, Gabriel): tocar un frente abre
  debajo una pista por actividad, con su fecha, su estado y su responsable; pueden ir varios abiertos, y
  «Ver todos en detalle» los abre todos. La barra y el rombo son la misma pieza (`Marca`) en la fila del
  frente y en el detalle.
- **El calendario como documento para Iberia**: `npm run documento:calendario` lo lee de la base y deja
  el HTML en `documentos/`, y el PDF sale con `npm run documento -- <archivo> --vista`. Se genera, no se
  edita a mano: lo que cambie en el calendario cambia en la base y se vuelve a sacar. **La `nota` de cada
  actividad no sale**: es la coordinación interna de Amanda.

```
node --env-file=.env.local scripts/mirar-calendario.mjs --base http://localhost:3001
```

Actualiza una actividad desde la agenda, recarga y mira, la devuelve a como estaba —escribe en
producción, y la devuelve también si algo falla—, despliega la línea de tiempo por frente y entera, y
mide que en un iPhone 14 la página no se desborde, tampoco con un frente abierto.

## Los documentos para el cliente

Van en `documentos/`, en HTML con la identidad de Iberia, y el PDF sale con
`npm run documento -- <archivo.html> --vista`. La bandera deja además una vista previa en
PNG con los márgenes de impresión aplicados: **mirarla antes de entregar**, que Chromium en
headless no abre PDF y es la única forma de ver lo que el cliente va a ver.

⚠️ **Antes de escribir uno, leer los que ya se le mandaron.** Están en la misma carpeta. La
segunda versión del documento de la ronda 2 se rehízo entera porque la primera repetía el
contenido de la formación, los participantes y las condiciones del licenciamiento, que ya
estaban en el documento del 11 de agosto. Un documento que repite lo sabido entierra lo
nuevo.

## Las guías de entrevista

`npm run generar:guias` deja las tres en `documentos/guias/`. **No se editan a mano**: se
cambia `scripts/generar-guias.mjs` y se regeneran, igual que la marca y las fichas.

- **Caben en 60 minutos, y por eso llevan el minuto asignado a cada sección.** Las
  originales estimaban 90–150 y ninguna de las ocho entrevistas de la ronda 1 llegó a 90.
  Una guía que en la práctica se ejecuta al 40% no mide la entrevista, mide la guía.
- **Solo las preguntas, escritas para leerse en voz alta.** Sin explicación al lado: es la
  hoja de ruta del entrevistador, no un manual. El porqué de cada una vive acá y en la
  bitácora.
- **Si una pregunta se puede contestar con sí o con no, está mal escrita** — salvo el
  consentimiento y la ficha de números, donde el dato es el objetivo. El generador lo
  comprueba y avisa.
- **Cuatro secciones están marcadas «No se salta»** y son los cuatro huecos de la ronda 1:
  consentimiento de grabación (se pidió 1 de 8 veces), la ficha de números, la sonda de
  continuidad con el incidente de febrero, y el cierre con documentos y bola de nieve.
- **Adaptadas a Iberia**: fuera lo multi-país, el e-commerce y la «casa matriz de marca
  representada»; dentro las maquilas —Iberia *es* la casa matriz de las suyas—, el
  cumplimiento sanitario venezolano y el turno único.
- **No entregamos manual de procesos**, solo el Documento de Arquitectura. Pero el mapa de
  macroprocesos y sus N1 es su base, y si la Junta pide después los manuales, eso es otro
  proyecto con el levantamiento ya hecho. Va dicho dentro de las guías.

## El panel (`/dashboard`) — retirado el 20 de noviembre de 2026

Todo se mudó a la plataforma (ver «El programa»). Lo de abajo es historia: las reglas de cada módulo valen allá.

La barra tiene cinco grupos: **Levantamiento** (panel, entrevistas, archivos y «Consumos», que
es `/dashboard/programa`), **Fase 2 · New Iberia** (el calendario, desde el 28 de octubre de
2026), **Cursos** (adiestramiento, el padrón y el curso de Ajito, que abre en otra pestaña),
**El canal** (los reportes, desde el 6 de noviembre de 2026) y **Administración** (usuarios,
roles). Cada destino sale solo si la sesión
tiene su permiso (`destinosPermitidos()` en `app/dashboard/layout.tsx`).

- **«El canal» va en la cabecera**, a su izquierda, para quien tiene canal y ficha: ver «Roles y
  permisos».
- **«Ver el informe» va en la cabecera, no en la barra**: es el destino de todo el panel, y
  abajo del menú no se encontraba. Abre en otra pestaña, como el curso.
- ⚠️ **El panel no tiene módulo de hallazgos ni editor del informe** desde el 25 de septiembre
  de 2026 (decisión de Gabriel). Los hallazgos se leen en el informe, cada uno en su punto del
  circuito; el informe **se escribe en las sesiones de trabajo** y se carga con los scripts.
  Ver «El informe».

## Roles y permisos (`/dashboard/roles`)

Los roles se crean desde el panel, cada uno con una **matriz de ver, crear, editar y
eliminar** por módulo, por sección del informe y por lección del curso de Ajito, y se
asignan a cada usuario en `/dashboard/usuarios`. Tablas `roles` y `rol_permisos`;
`profiles.rol_id` dice cuál tiene cada quien.

- ⚠️ **El nivel es el techo y la matriz afina por debajo.** Cada rol tiene un `nivel`
  (`admin`, `consultor`, `lector`) que un trigger copia a `profiles.rol`, así que todas las
  políticas que ya preguntaban por `es_editor()` siguen valiendo. Un rol de nivel lectura
  solo puede ver; uno de nivel consultor no administra usuarios ni roles; **el nivel
  administrador lo puede todo y su matriz no se edita** — así nadie deja al programa sin
  quien lo administre desmarcando una casilla. La base rechaza guardar una casilla por
  encima del techo, y **nunca se queda sin un administrador activo** (trigger diferido).
- **Un recurso es `modulo:<clave>`, `informe:<slug>` o `leccion:<numero>`.** Los módulos
  están en `MODULOS` de `lib/permisos.ts` —una pantalla nueva del panel se añade ahí el
  mismo día—; las secciones y las lecciones salen de la base, así que una nueva aparece
  sola en la matriz. En los roles de fábrica entra con «ver» (triggers
  `informe_secciones_permisos` y `lecciones_permisos`); en uno creado desde el panel entra
  apagada. **Las secciones del informe solo tienen «ver»**: el panel no las edita.
- **Cada módulo declara solo las acciones que existen.** Una casilla que no hace nada es
  una mentira: sale como «no aplica». Empleados y Recordatorios **no tienen «ver» a
  secas**: leen vistas que solo le responden al equipo, así que se abren con «editar».
- **La regla vive dos veces y tiene que decir lo mismo**: `public.puede(recurso, accion)`
  en la base y `permite()` en `lib/permisos.ts`. En la app se pregunta con
  `puede(sesion, recurso, accion)` y se exige con `requerirPermiso(recurso, accion)`, que
  sirve igual en páginas y en acciones. `obtenerSesion()` trae el rol y la matriz de una
  vez (`mis_permisos()`) y va con `cache()`: layout y página la piden en la misma petición.
- **Dónde cierra la base y dónde la app.** La casilla entra en la RLS del informe
  (`informe_secciones`), del mapa (`macroprocesos` y `procesos`, con la casilla del mapa de
  procesos o la de las fichas, que marcan «No documentado» con ellas) y de las lecciones, que es lo que
  se abre a gente que no es del equipo. **Y en lo que Adiestramiento y Certificados leen**: el
  tablero `adiestramiento_avance` corre como su dueña y se cierra por dentro con la casilla de
  Adiestramiento —cuentas por área y por oficio, sin nombres ni respuestas—, y `certificados` se
  lee con la de Certificados. En el resto de módulos la matriz la aplica el servidor de la app,
  con el nivel como techo en la base.
- ⚠️ **Una casilla que la base no oye es una casilla que miente.** El 27 de septiembre de 2026
  el rol Marketing tenía Adiestramiento, Certificados y las nueve lecciones, y Martha Álvarez veía
  el tablero en cero, Certificados vacío y «este curso no es para tu nivel». El tablero corría con
  `security_invoker` —la RLS de `matriculas` solo le deja ver la suya a quien no es del
  equipo—, la política de certificados no miraba la casilla, y las lecciones pedían una matrícula
  que solo pone el equipo. **Al dar una casilla de lectura a un rol que no es del equipo, hay que
  comprobar con una cuenta de ese rol que la pantalla traiga datos**: `scripts/mirar-puertas.mjs
  --rol <clave>` lo hace con lo de Ajito.
- **Quien tiene lecciones en su rol se matricula solo**, con «Recorrer el curso» en el índice del
  curso (`matricularme()`, que comprueba la casilla en la base). La matrícula del padrón sigue
  siendo la de planta y administrativo; esta es para el resto —una gerente que revisa el curso—.
  El feed le muestra la tarjeta de Ajito, y el panel, «El curso de Ajito» en la barra.
- ⚠️ **Las pruebas crean a los trabajadores con el rol de un trabajador, Personal de planta**
  (`rol_clave: 'personal-planta'`). Con Lector Iberia —la dirección, que tiene Adiestramiento y
  Certificados— leen el tablero y los certificados de todos, y está bien que los lean.
- **Cuatro roles de fábrica**, que reproducen el acceso de antes: Administrador, Consultor
  Boosty, Lector Iberia y **Personal de planta** —el canal y las nueve lecciones, nada
  más—, que es el que se le da a quien entra con su enlace (`rol_clave` en los metadatos
  del alta). No se borran ni cambian de nivel.
- **A dónde va cada quien al entrar** lo decide `destinoInicial()`: el panel si lo tiene,
  si no el canal, si no su primera pantalla del panel, si no el informe, y si no
  `/sin-acceso`, que existe para que el panel no se redirija a sí mismo en bucle.
- ⚠️ **Tener módulos del panel no es tener su portada** (`modulo:panel`). El rol Marketing
  abre Adiestramiento y Certificados sin portada, y hasta el 27 de septiembre de 2026
  `/dashboard` lo devolvía al canal: sus módulos no se abrían desde ninguna parte.
  **`inicioDelPanel()`** da la primera pantalla que la sesión puede abrir —la lista
  `PANTALLAS_PANEL` de `lib/auth.ts`, con el mismo permiso que pide cada página: una pantalla
  nueva del panel se añade ahí el mismo día—; el canal lleva un botón «Panel» a ella, y
  `requerirPermiso` manda ahí a quien pide lo que no tiene. Del panel se vuelve con «El
  canal», en la cabecera, que sale a quien tiene canal y ficha del padrón. Los dos van en la
  misma pestaña: es una sola aplicación con dos caras. `scripts/mirar-puertas.mjs` recorre la
  ida y la vuelta con el rol que se le pida.

## El informe (`/informe`)

⚠️ **Se escribe en las sesiones de trabajo, no desde el panel.** El editor
(`/dashboard/informe`) se eliminó el 25 de septiembre de 2026, por decisión de Gabriel: la
prosa se redacta en el taller (`contenido/`), se revisa, y se carga en `informe_secciones` con
la clave de servicio. Publicar también es de sesión. Por eso la matriz solo le da «ver» a cada
sección, y la RLS de escritura queda de respaldo para el nivel administrador.

**La cáscara de lectura** (25 de septiembre de 2026). La hoja se centra con una medida de
lectura fija —840 px, texto a 16/17 px con 1,75 de interlineado— y a partir de 1400 px
sale a su lado el índice «En esta sección», pegado al hacer scroll y marcando dónde va el
lector; por debajo va plegado arriba del texto. En teléfono la hoja va de borde a borde y
el índice del documento se abre desde el botón de menú (`MenuMovil`, un `<dialog>`, el
mismo del panel). Antes la hoja iba pegada a la izquierda y a 1920 px dejaba 736 px vacíos.

- ⚠️ **Los ids del índice se calculan como los pinta `rehype-slug`**: un solo
  `GithubSlugger` para todo el documento y en orden (`lib/encabezados.ts`). Uno por
  encabezado da el mismo id a dos títulos iguales. La auditoría comprueba que cada enlace
  encuentre su destino: 750 revisados, 0 rotos.
- **Las partes del índice se pliegan** (9 de octubre de 2026): «Lo que encontramos», «Cómo
  funciona hoy» y «Qué proponemos»; la apertura, no. Arranca abierta la parte donde está el
  lector, y lo que se toque a mano manda (`IndiceInforme`).
- Las anclas se corren lo que mide la cabecera fija (`scroll-margin-top` en `.prosa`), y
  las tablas avisan con una sombra en el borde cuando se deslizan.
- **El índice marca con un icono las secciones con dibujo** (11 de octubre de 2026, Gabriel):
  `CON_DIBUJO` en `lib/informe-rutas.ts`. Una sección que estrene dibujo se añade ahí el mismo
  día; la página decide qué pinta con `CON_CIRCUITOS` y la plataforma aparte, y las dos listas
  tienen que decir lo mismo.

### El PDF de una sección (desde el 23 de noviembre de 2026)

«Descargar PDF», junto al título, en las secciones de `CON_PDF` (`app/informe/[slug]/page.tsx`: hoy la 10, 11, 12 y 13,
cada una con su propio PDF). Otra sección se suma agregando su slug ahí.

- **Lo arma el navegador, no el servidor**: Netlify no trae Chromium. El botón (`components/informe/descargar-pdf.tsx`)
  carga la misma sección en un iframe oculto de 1600 px con `?pdf=1`; ahí `GeneradorPdf` llama a `generarPdfSeccion()`
  (`lib/informe-pdf.ts`) y le devuelve el PDF por `postMessage`. Ancho a propósito: más angosto, el espejo de la 10
  (1080 px) sale con barra y cortado.
- **Se parte en bloques**: el encabezado, cada dibujo y cada pieza de la `.prosa`. Las tablas de más de 320 px van por
  filas y repiten su cabecera; un título no se queda al pie. Cada hoja toma el ancho de su bloque más ancho y se recorta
  a él, así que la prosa sale a su tamaño aunque el dibujo de arriba sea ancho.
- Lo que no va en el PDF lleva `data-pdf-omitir` (migas, índice plegado, flechas, el botón); un envoltorio que solo
  contiene bloques lleva `data-pdf-abrir`.
- ⚠️ **`html-to-image` no lleva el relleno de las clases de Tailwind en un SVG**: las cajas salían en negro.
  `fijarColoresSvg()` escribe en la copia los colores ya resueltos (`fill`, `stroke`, `stop-color`…). Un dibujo nuevo
  con otra propiedad visual se agrega a `PROPIEDADES_SVG`.
- El texto queda como imagen (no se selecciona); pesa de 3 a 6 MB por sección.
- Se verifica con `node --env-file=.env.local scripts/mirar-pdf-informe.mjs [--solo <slug>]`, que baja los PDF a
  `capturas/pdf-informe/`; las hojas se miran renderizándolas a PNG.

### El orden: primero lo que se encontró

**11 secciones en cuatro partes** (25 de septiembre de 2026, decisión de Gabriel):
**Apertura** (01 Inicio) → **Lo que encontramos** (02 Los hallazgos, en el circuito del
negocio) → **Cómo funciona hoy** (03 mapa, 04 fichas, 05 sistemas y estado del dato, 06
inventario, 07 riesgo, 08 trabas) → **Qué proponemos** (09 oportunidades, 10 arquitectura,
11 ruta). Un comité lee la conclusión primero y la evidencia después. «Los circuitos del
negocio» dejó de ser sección: su vista del flujo abre los hallazgos y la de sistemas abre
«Sistemas y estado del dato». La parte nueva es la clave `hallazgos` de
`informe_secciones.parte`; las otras conservan su clave y cambiaron de rótulo.

- **Los hallazgos van ubicados en el circuito**, no sueltos. La tabla `informe_hallazgos`
  dice de cada uno su patrón, su **nivel** (`critico`, `atencion`, `funciona`), el punto del
  flujo donde golpea (o ninguno, si es transversal) y el punto de sistemas relacionado. Se
  siembra con `sembrar:circuitos` desde el arreglo `hallazgos` del taller
  `contenido/circuitos/circuitos.json`. En el anillo cada punto lleva su cuenta —en rojo si
  alguno es crítico— y su ficha los lista con enlace a su tarjeta.
- ⚠️ **Los 42 hallazgos conservan su número**: `### H-NN · Título`. Las fichas de proceso los
  enlazan 64 veces por ancla, la portada enlaza a los siete `##` de patrón, y el circuito
  calcula el ancla de `informe_hallazgos.titulo`. **Cambiar un título rompe el enlace sin error
  visible**: se cambia en la sección, en el taller de los circuitos y en cada enlace que lo
  apunta, y se comprueba que ninguno quede roto. Los títulos y los patrones se reescribieron
  así el 11 de octubre de 2026.

### El tono: se documenta cómo se da el flujo

Desde el 11 de octubre de 2026, por pedido de Gabriel, **el informe se lee como la constancia
de un levantamiento, no como un relato de lo que anda mal**. Sin chisme. La guía completa, con
ejemplos, está en `contenido/informe/GUIA-TONO.md`. Lo esencial:

- **Se describe el flujo**: quién hace qué, con qué, en qué orden y qué efecto tiene en el
  paso siguiente. El efecto va como consecuencia observable, no como juicio. Los hallazgos
  se escriben con «Cómo se da», «En el circuito» y «Efecto».
- **Fuera los absolutos que no son un dato contado** («nunca», «nadie», «todo»), los remates
  y los coloquialismos («en la cabeza de», «a ojo»).
- **Anécdotas fuera**: un episodio que solo cuenta algo de personas —quién se fue, quién paga
  de su bolsillo, quién no se enteró, por qué se dio de baja algo— no va. La evidencia queda en
  el expediente. Lo de 2025 y 2026 es «el incidente de mayo de 2025» y «el de febrero de 2026»,
  con fecha y efecto, sin «entraron por donde avisó el primero».
- **Sin culpa**: se nombra el paso, no al área ni al proveedor responsable. Lo que Iberia ya
  tiene es base que se aprovecha, no un error.
- **`[Crítico]` es para pocos**: 9 de 42 desde el repaso; una historia o un riesgo de
  información sin efecto en la operación va en atención.
- **En la planta no se «quitan tareas repetitivas»**: para la nómina diaria su trabajo *es* la
  tarea repetitiva, y la frase se lee como amenaza (Carlos Quintana, `CONTEXTO_IBERIA.md` 13.2).
  Lo administrativo y de soporte libera tiempo; la producción gana **control y trazabilidad**.
- **El inventario tecnológico se nombra entero** —marcas, equipos, versiones—: no es reservado
  (Gabriel, 11 de octubre de 2026).
- ⚠️ **Seis secciones más salieron del generador** —hallazgos, sistemas y estado del dato,
  inventario, riesgo, trabas y oportunidades— y se escriben en Supabase, como la arquitectura y
  la ruta. Se
  reescribieron ordenadas y puntualizadas; la guía está en `contenido/informe-v2/GUIA.md`.

### Tarjetas, niveles y avisos

`lib/rehype-informe.ts` le enseña al markdown del informe cuatro cosas, con marcas que se
leen bien en el texto crudo:

- **`[Crítico]`, `[Atención]`, `[Funciona]`** al principio de un párrafo, una viñeta o una
  celda → una pastilla roja, ámbar o verde. El rojo se reserva para lo que frena el circuito
  o pone en riesgo la continuidad, el dinero o el cumplimiento: si todo va en rojo, nada lo es.
  Las oportunidades usan tres más, con los mismos colores y otro significado —**qué tan listo
  está el dato**—: `[Arranca ya]` en verde, `[Paso previo]` en ámbar, `[Falta el dato]` en rojo.
- **`> [!CLAVE]`, `> [!CRITICO]`, `> [!ATENCION]`** → un aviso con su rótulo. Uno por `##`
  como mucho.
- **Tarjetas**, en las secciones de `EN_TARJETAS` (las seis de arriba): cada `###` y lo que sigue hasta el próximo
  `###`, `##` o `---` va en una tarjeta con la barra del color de la etiqueta de su primera
  línea. ⚠️ Lo que se escribe después de la última tarjeta de un `##` cae **dentro** de ella:
  un cierre va tras un `---`.
- **La marca «No documentado»** en los procesos y macroprocesos que se hacen pero no figuraban
  en el inventario de partida, y **«Propuesto»** en lo que trae el programa. Se pone al pintar
  con el dato de `macroprocesos.nuevo` y `procesos.estado` (`NUEVO` y `PROPUESTO`) —el texto
  del generador no se toca— y en todo `**no documentado**` o `**propuesto**` suelto.
  ⚠️ **Decía «Nuevo» hasta el 25 de septiembre de 2026**, y el equipo lo cambió: un proceso que
  se hace desde hace años no es nuevo, es que nadie lo escribió, y «nuevo» le hacía creer a la
  dirección que el levantamiento lo había inventado. La base conserva `nuevo` y `NUEVO`; cambió
  el rótulo. `PROPUESTO` lo lleva hoy un solo proceso, la gestión de la transformación y adopción
  tecnológica; si `sembrar:procesos` corre con un taller que diga `NUEVO`, lo devuelve.

⚠️ **Va después de `rehype-slug`**: los ids ya están puestos cuando se envuelve en tarjetas,
así que las anclas no cambian.

### La carga visible

Cada ruta del panel y del informe tiene su `loading.tsx` con un esqueleto de su forma
(`components/esqueletos.tsx`): Next lo pinta al instante del clic, porque el layout queda y
solo cambia lo de adentro. Sin eso, un clic en el menú no hacía nada visible durante medio
segundo o más y parecía perdido. Además, `IndicadorEnlace` —con `useLinkStatus`— pone un giro
en el enlace pulsado mientras la ruta no se ha precargado. **Una pantalla nueva lleva su
`loading.tsx`**, o su clic vuelve a parecer muerto.

### Las fichas de proceso

- **Van a 1080 px, no a la medida de lectura**: son material de consulta —tablas y rótulos— y
  con tres niveles de plegado a 840 el texto quedaba en 650 px.
- **El subíndice de la barra arranca desplegado**, y el salto a una ficha **cae en su barra
  plegable**, no en el `###` de adentro, que la dejaba escondida arriba (`revelarAncla`).

Antes del 25 de septiembre eran **12 secciones**. El armazón se comprimió de 15 a 12 el 18 de
septiembre de 2026, y cada fusión tiene su razón:

- **«Inicio»** sustituye al resumen ejecutivo y absorbe «Cobertura del levantamiento». No es un
  resumen: es una portada —de qué va el encargo, cuánto se cubrió y cuál es el mapa—. Un
  documento que se resume a sí mismo en la primera página invita a no leer el resto, y la
  síntesis envejece cada vez que cambia un capítulo sin que nadie se acuerde.
- **«Las cifras del levantamiento» se disolvió.** Sus once grupos se reparten: nueve a la ficha
  del macroproceso que miden, el tamaño del negocio a «Inicio» y el incidente de febrero a
  «Riesgo y continuidad». **Las seis discrepancias van a «Sistemas y estado del dato»**, no a
  una ficha: comparan dos áreas dando números distintos, y la comparación *es* el hallazgo.
  ⚠️ El destino de cada grupo se **escribe** en el taller (`macro`, `sueltos`), no se deduce
  del texto: adivinarlo pondría cifras en la ficha equivocada.
- **«Inventario de trabas» se fundió en «Dónde se traba el trabajo»** —que desde el 11 de
  octubre de 2026 se llama «Dónde espera el flujo», con el slug `trabas` de siempre—, condensado: quedan el
  cuadro de carga por área y el reparto por tipo, y se fueron las 25 tablas con las 149 trabas
  una por una. El detalle ya vive en la ficha del proceso, que es donde se busca.
- ⚠️ **Quitar una sección renumera todas las de abajo.** Por eso las referencias van como
  `{cap:slug}` y el generador **avisa y falla** si una apunta a un capítulo que ya no existe —
  lo cazó tres veces ese mismo día.

- ⚠️ **Desde el 9 de octubre de 2026 ninguna sección se genera: las once se escriben en
  Supabase.** `GENERADAS` quedó vacío. Inicio, mapa y fichas salían del taller de Jesús Planas,
  que no quedó en esta máquina, y Gabriel decidió terminar el informe aquí. El generador solo
  pone título, número y orden. Para corregir una sección:

  ```
  npm run respaldar:informe              # antes de nada: subir pisa la base
  npm run secciones -- --bajar           # la base → contenido/informe/secciones/<slug>.md
  # editar el archivo
  npm run secciones -- --subir --revisar # cuáles cambiaron
  npm run secciones -- --subir
  ```

  `contenido/` está fuera de git: el texto del informe vive en la base y en sus respaldos.
- **El informe está publicado** desde el 9 de octubre de 2026, por decisión de Gabriel, para la
  entrega del 21. *(Hasta ese día la regla era no publicar nada mientras los hallazgos que lo
  sostienen siguieran en `propuesto`: se publicó con 2 de 394 validados.)* Lo ve quien tenga la
  casilla de cada sección: hoy, el nivel administrador y el equipo de Boosty.
- 🔴 **El informe va sin citas, sin códigos de sesión y sin nombres.** Decisión del cliente
  del 18 de septiembre de 2026, hablada con Gabriel. *(Sustituye a la norma anterior —«se cita
  por nombre, el informe nombra a quien lo dijo»—, que estuvo vigente hasta ese día.)* El
  documento se sostiene en la autoría del equipo consultor, no en un aparato de referencias.
  - El interruptor es **`SIN_CODIGOS` en `estructura-informe.mjs`**, y es un interruptor de
    verdad: los pares (sesión, hallazgo) siguen intactos en el taller y en la base, así que
    ponerlo en `false` y regenerar devuelve el informe con referencias. **Nada se borra en el
    origen.**
  - **La trazabilidad no se pierde, cambia de sitio.** `npm run expediente` deja en `Insumos/`
    —fuera de git— el dossier con cada hallazgo, su sesión, quién lo dijo, su cargo y la cita
    literal. ⚠️ **Ese archivo pasa a ser el único puente entre el informe y su evidencia**, así
    que va dentro del respaldo y **no se comparte con el cliente**.
  - ⚠️ «Sin cita textual no hay hallazgo» **sigue en pie**: la cita se exige al cosechar y se
    guarda en `hallazgos.cita_textual`. Lo que cambió es que no se imprime.
- **«El mapa de procesos» es el mapa interactivo** (`/informe/mapa-interactivo`). Hasta el
  25 de septiembre era una página de texto con un botón al mapa, y el texto decía lo mismo que
  las fichas. Ahora `/informe/mapa-procesos` redirige al mapa, y **todo enlace a una sección
  pasa por `rutaDeSeccion()`** (`lib/informe-rutas.ts`): el índice, la portada y las flechas.
  La página del mapa se viste de sección —miga con su parte y su número, anterior y
  siguiente— y se ve con la casilla de `informe:mapa-procesos`; el recurso aparte
  `informe:mapa-interactivo` se fue.
  - ⚠️ **La fila `mapa-procesos` sigue en la base y el generador le sigue escribiendo
    texto**, aunque ya no se pinte: sin contenido la sección no es visible para el lector, y
    con ella se iría el mapa. Conserva además el número y el sitio en el índice.

  Tres cosas del mapa que conviene no redescubrir:
  - **El inventario está en la base** —`macroprocesos` y `procesos`, con RLS—, sembrado
    desde el taller con `sembrar:procesos`. Tenía que estar: `contenido/*` está fuera de
    git por el NDA, así que leer el JSON del disco daría una página que funciona en local
    y sale vacía al desplegar; un módulo generado iría a un repositorio público; y
    `public/` se sirve sin sesión. **El taller sigue mandando**: cada siembra pisa.
  - **No hay ancla por proceso**, porque los procesos son filas de una tabla y
    `rehype-slug` solo trabaja sobre encabezados. El enlace va a la ficha del macroproceso
    **más `?proceso=`**, y la página de fichas busca la fila por texto y la resalta. Si no
    la encuentra no avisa: el lector se queda en la ficha, que es a donde iba igual.
  - **El ancla se calcula con el mismo `github-slugger` que el generador.** Construirla a
    mano dejaría los veinte enlaces apuntando a la nada, y sin error visible.
  - ⚠️ **Es el inventario entero de procesos**: se abre solo si la sección del mapa de
    procesos está al alcance de quien lo pide —su casilla y, para quien no escribe,
    publicada—. Hasta el 25 de septiembre lo abría cualquiera con sesión.

### La parte de arquitectura: el sistema Iberia

Rehecha el 24 de septiembre de 2026, con Gabriel, y desde el 25 es «Qué proponemos»: **09 Las
oportunidades → 10 La arquitectura de IA: el sistema Iberia → 11 La ruta de construcción.** Desde el
20 de octubre la 09 se llama «Lo que proponemos: tres líneas de intervención» y abre con
`TresLineasIberia` —desarrollo organizacional, procesos y marcos de referencia, y el dibujo del proceso
hoy y con la IA—; sus encabezados entran al índice antes que los del markdown
(`ENCABEZADOS_TRES_LINEAS`). El markdown solo trae «Tecnología», que lleva a la 10: las 33 tarjetas
de oportunidades se quitaron el mismo 20 de octubre (quedan en el respaldo de ese día). Y la 09 **cierra
con el cronograma de la Nueva Iberia** (`components/gantt-nueva-iberia.tsx`): las tres vías de octubre de
2026 a octubre de 2027, la tecnología primero, con un botón para verlo en pantalla. Sus fechas salen de
las propuestas de octubre (Fase 2 · Aliviar y New Iberia) y se dicen tentativas. ⚠️ No va en la 11, que
dice que la ruta no lleva fechas. Su encabezado para el índice vive en `lib/nueva-iberia.ts`: lo que
exporta un módulo `'use client'` le llega a la página del servidor como referencia, no como arreglo.
*(Hasta el 25 la abría «Los circuitos del negocio», que se fundió en los hallazgos y en
«Sistemas y estado del dato».)*

- **La arquitectura es una decisión, no un catálogo de capas.** JD se queda como **registro
  contable y fiscal**, y delante va el **sistema Iberia: un espejo de JD** que *obtiene* —una
  capa de actualización continua lee la base sin tocar el ERP—, donde se *trabaja* —captura,
  flujos, planificación, conciliación, tableros, IA— y que *postea* en JD lo que tiene
  consecuencia contable, **por el Orchestrator, como EXA**. La explosión de materiales corre en
  el espejo, leyendo fórmulas e inventario de JD. Si el espejo se cae, JD sigue facturando.
- **Es la recomendación de los consultores y nombra productos concretos**, con licencias a
  nombre de Iberia y **sin costos**. Tecnología confirma cada pieza en el paso 0.
- **«Dónde no va la IA» salió como sección.** Lo que prometía —decir dónde interviene la IA y
  dónde no— lo dice ahora cada módulo, capacidad por capacidad: **21 de 51 son IA**. *(Eran 17 de
  47 hasta que las cuatro oportunidades de IA que no cabían entraron a su módulo, el 25 de
  septiembre; las tres que esperan un dato lo dicen en la nota del módulo.)* Vender como
  IA un formulario bien hecho es lo que cuesta la credibilidad el día de la demostración.
- **Qué aprueba el comité** vive en «La ruta de construcción»: la cláusula 7 hace de este
  documento la condición para pasar a Fase 2. La Fase 2 que se recomienda es **el paso 0 y los
  módulos de Compras, Comercial y Finanzas**; la ruta va por fases y dependencias, sin fechas.
- ⚠️ **Se construye por fases, no por olas** (9 de octubre de 2026, Gabriel): lo que era la ola
  1 es la **Fase 2**, la ola 2 la **Fase 3** y la ola 3 la **Fase 4** —el plan de fases 2 a 4
  que pide el contrato—. El paso 0 es el primer paso de la Fase 2. **Las claves en la base
  siguen siendo las viejas** —`informe_modulos.ola` en `base/1/2/3` y
  `informe_circuito_puntos.fase` en `2/3/sin`, con planta en `3` y distribución en `sin`— porque
  las restringe un `check`; los rótulos que se ven salen de `FASE` y `OLA` en
  `components/circuitos-informe.tsx`.
- **El documento técnico va dentro del informe** (9 de octubre de 2026, Gabriel), en «Qué
  proponemos», entre la arquitectura y la ruta: `plataforma` (abre con el triángulo,
  `components/plataforma-iberia.tsx`, que la página pinta por slug), `seguridad-operacion`,
  `ia-en-el-sistema` y `fichas-tecnicas`. Al final va `politica-ia`, la política de adopción de
  IA en borrador, escrita desde Iberia. El brief con las decisiones está en
  `contenido/informe/BRIEF-TECNICO.md`.
  - **Los perímetros sensibles son cuatro**, y los mismos en «Seguridad», «La IA dentro del
    sistema», la arquitectura y la política: investigaciones de Prevención y Control de
    Pérdidas, servicio médico, nómina y fórmulas. Abrir uno lo pide su dueño, lo evalúa
    Tecnología y lo aprueba el comité. Los datos personales y las credenciales son restringidos
    en la política, pero no son perímetros. Hasta el 11 de octubre de 2026 eran tres, cinco o
    seis según la sección.
  - 🔴 **Todo vive en la nube.** El espejo es un proyecto de Supabase a nombre de Iberia; no se
    ofrece la variante en servidores de la planta. Dentro de la planta solo va **el conector**,
    que lee DB2, postea por el Orchestrator y **solo abre conexiones hacia afuera**: empuja lo
    leído y va a buscar la cola de posteo.
  - **El informe lo leen los directivos.** El rol «Dirección Iberia» (`direccion-iberia`, nivel
    lector) lee las dieciséis secciones y nada más; las cuentas se crean cuando Alberto diga
    quiénes. Una sección nueva le entra apagada: hay que marcarla en Roles y permisos.
- **«La Fase 2, por dentro»**, en la arquitectura: para Compras, Comercial y Finanzas, qué lee de
  JD (con los objetos estándar de JD Edwards, que Tecnología confirma en el paso 0), qué postea
  por el Orchestrator, dónde va la IA y los cinco documentos que deja cada módulo.
- ⚠️ **`arquitectura-ia` y `hoja-de-ruta` se escriben en Supabase, no en el
  generador.** No están en `GENERADAS`: el script solo les pone título, número y orden. Su
  prosa se redactó en `contenido/circuitos/secciones/*.md` y se cargó una vez; desde ahí se
  corrige en la base. **Todo lo que el informe documenta tiene que existir en la base**, no
  solo en el código ni en un archivo local.
- **Los dibujos salen de cuatro tablas**, con RLS: `informe_circuito_puntos` (12 puntos del
  flujo y 15 de sistemas), `informe_modulos` (los nueve módulos del espejo),
  `informe_circuito_textos` e `informe_hallazgos` (cada hallazgo en su punto). Se siembran desde `contenido/circuitos/circuitos.json` con
  **`sembrar:circuitos`**, que comprueba la coherencia del taller antes de escribir y borra lo
  que ya no está en él: **el taller manda**, como en `sembrar:procesos`.
  `components/circuitos-informe.tsx` solo guarda geometría, porque el repositorio es público.
- **Los dos dibujos se enlazan entre sí.** Un punto dice qué módulo lo atiende
  (`/informe/arquitectura-ia?modulo=M4#espejo`) y un módulo, qué puntos destapa
  (`/informe/hallazgos?punto=T2#circuitos` para el flujo, `/informe/sistemas-datos?punto=S3#circuitos`
  para los sistemas). La página los pinta por slug (`CON_CIRCUITOS`),
  por lo mismo que `PLEGABLES`, y **solo el dibujo va ancho**: a todo el ancho, la prosa salía
  a 150 caracteres por línea.
- ⚠️ **Un tipo de destape nuevo necesita su rótulo en `DESTAPE`**, o sale como etiqueta vacía
  sin error. `sembrar:circuitos` falla si falta.
- **Cada estación del flujo lleva el área que la ejecuta** (`textos.flujo.areas` del taller, en
  el orden de `EST_TOP` y `EST_BOT`). Son nombres de Iberia, así que van en la base y no en el
  código. Arriba del anillo el área va **encima** del nombre: debajo la tapaban las burbujas que
  cuentan los hallazgos de cada trombo. `mirar-reunion` mide que no se pisen.
- **La numeración de los trombos sigue el flujo**, y si un número queda fuera de orden se mueve
  el trombo, no el número: la tabla de puntos de «Los hallazgos» y la prosa citan los números.
- **La ficha de un punto o de un módulo se abre en un panel a la derecha** (`Cajon`, 25 de
  septiembre de 2026), no debajo del dibujo: debajo había que bajar a leerla y perder el
  circuito de vista. Tres decisiones:
  - **No es un modal.** No hay velo: tocar otro trombo cambia la ficha sin cerrarla, y las
    flechas recorren los puntos que deja ver el filtro. Arranca cerrado, salvo que se llegue
    con `?punto=` o `?modulo=`. Se cierra con la ✕ o con Esc.
  - ⚠️ **En pantalla ancha le hace sitio a la página, no la tapa.** Tapando, la mitad derecha
    del circuito —y sus trombos— quedaba debajo. Con el panel abierto, `html.con-cajon`
    retira el índice del informe a la izquierda, corre el contenido y le quita al dibujo su
    ancho mínimo, así que se encoge hasta caber entero. `mirar-cajon` mide que ningún trombo
    quede debajo del panel a 1440 y a 1920.
  - **Va por portal al `body`**, y por eso los colores del circuito están también en
    `.circ-vars`: fuera de `.circ` el panel perdía el rojo y el oro.
  - `Lienzo` mide su marco con `ResizeObserver`, no la ventana: al abrir el panel el marco
    se encoge sin que la ventana cambie, y el aviso de «desliza de lado» se quedaba puesto.
- **`respaldar:informe` guarda también las tablas y el taller de los circuitos**, que no
  está en git.

## Los hallazgos

Los siete tipos de `hallazgos.tipo` **no son una taxonomía cualquiera**: son el bloque
«bajo el capó» que la propuesta promete para el Documento de Arquitectura. `cuello_botella`,
`trabajo_manual` y `dato_disponible` son lo que la IA *lee*; `oportunidad_ia` es lo que
*decide*; `supuesto` es lo que *marca* para que lo valide la dirección. `sistema` alimenta
el inventario y `riesgo` la sección de supuestos y riesgos.

- **Todo entra como `propuesto`.** Un hallazgo propuesto no es un hallazgo: es un candidato
  con su cita, hasta que alguien que estuvo en la entrevista lo valida o lo descarta.
- **Sin cita textual no hay hallazgo.** Es lo que permite defenderlo delante del comité y lo
  que evita que el informe diga cosas que nadie dijo.
- **El área se hereda de la entrevista**, no se pide en el archivo.
- **Recargar no pisa el estado.** Si alguien ya validó o descartó, eso manda.
- ⚠️ **Una entrevista sin consentimiento de grabación no se cosecha.** Los archivos con
  `en-espera` en el nombre quedan fuera de la carga a propósito.
- **El catálogo no tiene pantalla** desde el 25 de septiembre de 2026: lo que se lee son los 42
  del informe, en su circuito (`informe_hallazgos`). La tabla `hallazgos` se queda —es la que
  guarda la cita de cada uno y de la que sale el expediente—, y validar o descartar pasa a ser
  trabajo de sesión, sobre el expediente.

## El levantamiento (`/sistema/programa/levantamiento`)

Las transcripciones se cargan con **`importar:transcripciones`**, no por la interfaz. El
importador de la interfaz sirve para una suelta, pero deja los hablantes como los nombró
Fireflies —«speaker 2»—, y **sin nombre lo que se dijo no se puede citar en el informe**.

- **El mapa de hablantes vive en el script, como datos**, con la evidencia anotada al
  lado: la frase donde alguien se presenta o donde lo llaman por su nombre. Eso es lo que
  permite revisarlo sin volver a oír hora y media de audio.
- **Fireflies renumera en cada grabación.** No se puede asumir que el primero es el
  entrevistador: en `ENT-006`, de las cuatro que hizo Ruth, es `speaker 2` quien se
  presenta. Se busca el nombre dentro del texto; no se deduce de quién habla más.
- **Al que no se identifica no se le inventa nombre**: se conserva la etiqueta cruda y el
  script la lista al terminar. `perfilar-hablantes.mjs` muestra los indicios de cada uno.
- ⚠️ **El rótulo del archivo no es el contenido: hay que leer el primer minuto antes de
  darle un código.** `Entrevista-Beatriz-Parte-2` no era la parte 2 de Beatriz, era la sesión
  de Compras con otras dos personas, y se daba por no hecha. Se cazó en la primera línea:
  «lo primero que necesito es que **ustedes** me digan sus nombres».
- **El padrón manda sobre cómo se escribe un nombre y cuál es el cargo.** Fireflies
  transcribe por sonido —«Paola Mancillo», «Glaciar Caño», «Juan Pablo Yepes»— y las 276
  fichas de Capital Humano son el dato. Se anota la ficha en las notas de la persona, que es
  lo que permite volver a comprobarlo. `corregir-nombre.mjs` arregla los que ya entraron mal:
  reatribuye los turnos, no solo la ficha.
- **Las series están separadas a propósito**: `ENT-` cuenta contra las ~25 que compromete
  la cláusula 5; `SES-` son reuniones y recorridos; `FOR-` son formaciones. Meter una
  formación como `ENT-` infla el avance contra la meta.
- Los archivos van a `contenido/transcripciones/`, que está fuera de git: es material bajo
  NDA.

**Las claves son las nuevas, nunca los JWT antiguos.** `sb_publishable_…` y `sb_secret_…`,
en `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`. Las de `anon` y
`service_role` que empiezan por `eyJ` están apagadas en el proyecto: una clave vieja
funciona perfectamente hasta el minuto en que la apagan, así que esto se comprueba por el
formato y no por que responda. `probar:supabase` falla si alguien vuelve a meter una.

**`probar:supabase` no comprueba que el código compile, sino que lo que el código da por
hecho existe en el proyecto real.** Son dos cosas distintas y se separan solas el día del
despliegue. Mira que las tablas, vistas, columnas y funciones estén; que **la RLS cierre
de verdad** —pidiendo cada tabla con la clave pública y sin sesión, no preguntando por el
flag—; que los tres buckets sean privados y tengan dentro los 70 audios de cada voz y las 10 fichas;
y que no queden fichas ni cuentas de prueba en el padrón, que las verificaciones corren
contra producción.

Las migraciones se aplican con el CLI, que ya está enlazado al proyecto:

```
npx supabase db push
npx supabase gen types typescript --project-id <ref> --schema public > lib/database.types.ts
```
