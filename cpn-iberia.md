---
repo: Boosty-Hub/iberia (privado) · nombre de paquete `iberia-dashboard`
cliente: Industrias Iberia (condimentos y salsas · planta en Cagua, oficinas en Caracas · Venezuela)
cliente_website: https://www.industriasiberia.com/  (aparece en scripts/extraer-identidad-web.mjs:5 · confirmar que es el oficial)
primer_commit: 63d5aad · 2026-08-11 09:29:05 -0400 · "Initial commit from Create Next App"
ultimo_commit: c445c55 · 2026-08-31 11:18:03 -0400 · "La decisión de las horas del informe pasa a PENDIENTES"
evidencia_go_live: UNKNOWN para la aplicación — no hay tag, release, CHANGELOG, config de hosting ni CI/CD, y ningún commit menciona deploy/release/prod/live. Lo único en producción es la base de datos: 22 migraciones aplicadas contra un proyecto Supabase alojado, de 20260811000000_schema_inicial.sql a 20260831180000_reiniciar_curso.sql
inicio_en_2026_o_despues: si
etapa: in build
superficie_anthropic: Claude API (Messages API, runtime del curso) · Claude Team (licencias de asiento, entregable de adopción a nombre del cliente) · Claude Code (INFERENCIA · tooling de desarrollo)
modelos_encontrados: claude-opus-5 (lib/ajito.ts:42) — único model ID literal del repositorio
cuenta_anthropic_produccion: mixta — las dos claves de .env.local viven en DOS organizaciones distintas de Anthropic (verificado por API el 8/9/2026); el repositorio atribuye el renglón de API a Boosty; los asientos de Claude Team son del cliente, con Iberia como titular
organization_id_encontrado: DOS, y distintas · runtime de producción (ANTHROPIC_API_KEY_SALDO) → e87efea8-d405-4d01-8486-3cf0a268a085 (workspace wrkspc_01R9fbhbs4N5Rjs2gVmK9jnG) · clave original sin crédito (ANTHROPIC_API_KEY) → 6695249d-9680-4f21-86be-37223ccb458b (workspace wrkspc_012hzf8Wb43JokiPDDFehqXa) · a nombre de quién está cada una: UNKNOWN, hace falta una Admin API key
actualizacion_2026-12-02: el runtime de producción pasó a la organización de Iberia (6695249d-9680-4f21-86be-37223ccb458b) con ANTHROPIC_API_KEY_IBERIA, ya con crédito; e87efea8-… resultó ser la organización de Boosty (la comparten Boosty Desk, Project HUB V2 y Jarvis) y queda solo de respaldo como ANTHROPIC_API_KEY_BOOSTY. Desde esta fecha el consumo medible es del cliente.
infraestructura: Supabase alojado (Postgres + Auth + Storage, 3 buckets privados) · Azure AI Speech en la cuenta de Iberia · la app Next 16 corre solo en local, sin hosting
integraciones: Supabase · Azure AI Speech (TTS y STT, es-VE) · Anthropic Claude API · WhatsApp Business Cloud API de Meta (código listo, no configurada) · Fireflies.ai (por archivo exportado, sin API) · Playwright/Chromium
delivery_lead_candidato: Gabriel Andrés Montiel Toro (firma el contrato por Boosty · único contribuidor de git con el correo gabriel@boostydigital.com · admin en producción)
evidencia_de_uso_real: parcial — uso interno intenso del equipo entregador, cero usuarios finales del cliente
tipo_de_servicio_propuesto: AI Strategy & Roadmap (primario) · Claude Training Sessions · Rollout & Activation · Use-Case Portfolio & Business Case · Build Prototype / POC
---

# CPN Services Registration — Boosty-Hub/iberia

> **Método.** Todo lo de aquí sale de leer el repositorio y su historial de git. Además se
> corrieron **cuatro consultas de solo lectura** contra el proyecto Supabase de producción el
> **8 de septiembre de 2026** para medir tráfico real; van marcadas como *(en vivo, 8/9/2026)*.
> No se escribió nada en la base y no se imprime ningún valor de credencial: solo **nombres**
> de variables de entorno.

---

## 1. Fechas

| | |
|---|---|
| **Primer commit** | `63d5aad` · **11 de agosto de 2026, 09:29:05 -0400** · «Initial commit from Create Next App» |
| **Último commit** | `c445c55` · **31 de agosto de 2026, 11:18:03 -0400** · «La decisión de las horas del informe pasa a PENDIENTES» |
| **Total** | **21 commits**, todos del mismo autor, en 3 días de actividad (11 y 16 de agosto, 31 de agosto) |
| **Tags / releases / CHANGELOG** | **Ninguno.** `git tag` devuelve vacío; no existe CHANGELOG ni carpeta de releases |
| **Ramas** | solo `main` y `origin/main` |
| **Remoto** | `https://github.com/Boosty-Hub/iberia.git` — privado, según `BITACORA.md:34` |

**Commits que sugieran deploy / release / prod / live: ninguno.** Los 21 mensajes describen
construcción de módulos («Canal de comunicación interna, primera versión», «El curso de Ajito»,
«Guía de despliegue») y mantenimiento de documentación. `7510c5d` se llama «Guía de despliegue»
pero lo que añade es `DESPLIEGUE.md`, que es un documento de *lo que habría que decidir para
poder desplegar* — no un despliegue.

### Evidencia de go-live

- **De la aplicación: UNKNOWN.** `DESPLIEGUE.md:3-5` es explícito: *«La base ya está en
  producción… **Lo que falta por desplegar es la aplicación de Next**, que hoy solo corre en
  local.»* Y `DESPLIEGUE.md:7-9`: *«No está desplegada porque hace falta una decisión que no es
  técnica: en qué cuenta y en qué plataforma vive material de Iberia bajo NDA.»*
- **De la base de datos: sí, con fecha.** Las 22 migraciones de `supabase/migrations/` están
  aplicadas contra un proyecto alojado. La primera lleva sello `20260811000000`
  (11 de agosto de 2026) y la última `20260831180000` (31 de agosto de 2026).
  `scripts/probar-supabase.mjs:64` valida que la URL sea de un proyecto alojado
  (`^https://[a-z]{20}\.supabase\.co$`) y no un Supabase local.
  ⚠️ Ojo con la letra chica: `BITACORA.md:657-658` dice que *«la historia de migraciones remota
  estaba vacía — las seis anteriores se habían aplicado a mano»*, así que el sello de las
  primeras seis no es prueba de la fecha en que llegaron al proyecto real.
- **Buckets con contenido en producción** *(en vivo, 8/9/2026)*: `archivos`, `adiestramiento` y
  `adiestramiento-respuestas`, los tres **privados**.

### ¿El trabajo arrancó el 1 de enero de 2026 o después?

**Sí, y con holgura.** Respuesta explícita:

- **Código**: el primer commit es del **11 de agosto de 2026**.
- **Contrato**: `CONT-2026-08-0002`, firmado el **6 o 7 de agosto de 2026** — el cuerpo dice 6,
  el sello electrónico dice 7, y `PENDIENTES.md:461-462` deja anotado que hay que fijar cuál
  rige. Confirmado en `BITACORA.md:22` y `PENDIENTES.md:481`.
- **Antes del código hubo una Fase 0, también de 2026**: el comité del **9 de julio de 2026**,
  la memoria, la propuesta, el deck de lanzamiento y la negociación contractual, «ya cobradas
  dentro de los USD 4.700» (`PENDIENTES.md:441-443`). `lib/programa.ts` tiene una imputación
  propia, `fase_0`, precisamente porque hay partidas de agosto que son cierre de esa etapa
  anterior (`AGENTS.md`, sección del programa).
- Existe además un contrato previo, `CONT-2026-07-0005`, **sin derogatoria expresa**
  (`PENDIENTES.md:466-468`). También de 2026.

No hay ni un rastro anterior a 2026 en ninguna parte del repositorio.

---

## 2. Etapa actual

## → **in build**

Y hay que decirlo sin adornos, porque es lo que un revisor va a mirar primero.

**Lo que sostiene «in build»:**

| Evidencia | Dónde |
|---|---|
| «Lo que falta por desplegar es la aplicación de Next, que hoy solo corre en local» | `DESPLIEGUE.md:3-5` |
| «Dashboard \| Operativo en local. **Sin desplegar**» | `BITACORA.md:25` |
| «Canal \| Funciona en local» | `BITACORA.md:31` |
| «**Es un avance para mostrar, no para abrir.**» (el curso de planta) | `PENDIENTES.md:358` y `BITACORA.md:32` |
| Cero archivos de despliegue: no hay `Dockerfile`, `docker-compose`, `vercel.json`, `netlify.toml`, `wrangler.toml`, `fly.toml`, `Procfile` ni `.github/` | verificado por listado de la raíz |
| Cero cuentas del cliente: `profiles` = **2**, las dos con rol `admin` y organización `boosty` | *(en vivo, 8/9/2026)* · concuerda con `PENDIENTES.md:418`: «no consta que exista ninguna cuenta de Iberia» |
| Cero enlaces de acceso: tabla `accesos` = **0 filas** — ninguno acuñado, ninguno enviado, cero usos | *(en vivo, 8/9/2026)* |
| Cero secciones del informe publicadas: 28 secciones, 15 con contenido, **0 publicadas** — o sea que el lector de Iberia no ve nada | *(en vivo, 8/9/2026)* · concuerda con `BITACORA.md:28` |
| El padrón no permite mandar nada: 293 empleados y **0 con teléfono** | *(en vivo, 8/9/2026)* · `PENDIENTES.md:97` lo marca en rojo |

**Por qué no es «in pilot».** Un piloto necesita usuarios del cliente. Aquí hay 6 matrículas,
2 avances y 5 respuestas *(en vivo, 8/9/2026)*, y por su fecha —31/8 y 1/9/2026— y por cómo
funcionan `capturar:oficios` y `probar:ajito` (que crean trabajadores de prueba y los borran al
salir), son recorridos de verificación del propio equipo, no personas de planta.

**Por qué tampoco es «scoping».** El sistema existe, corre y **se usa de verdad** como
herramienta interna de delivery: 27 sesiones cargadas, 20.011 turnos de transcripción, 236
hallazgos, 15 de 28 secciones del informe redactadas, 293 personas en el padrón, 40 partidas de
horas. Eso no es un alcance en discusión, es un producto en construcción con datos reales
adentro.

**Matiz importante y honesto.** Hay **un componente del engagement que sí está vivo, y no es
este código**: las licencias de **Claude Team a nombre de Iberia** más las tres formaciones
presenciales. La primera se dictó el **26 de agosto de 2026** en Caracas —`FOR-002`, 4 horas,
2.723 turnos grabados— y *«cada participante salió con su cuenta y trabajando sobre un archivo
suyo»* (`PENDIENTES.md:118-123`). Eso es adopción real de Claude en la cuenta del cliente. Pero
es una superficie distinta a la de este repositorio, y conviene registrarlo como lo que es.

---

## 3. Separación de cuentas de Anthropic

### 3.1 · Nombres de las variables y dónde se cargan

| Variable | Dónde se declara | Dónde se lee |
|---|---|---|
| `ANTHROPIC_API_KEY_SALDO` | `.env.local` (fuera de git por `.gitignore`) | `lib/clave-anthropic.ts:17` — **primera en la precedencia** |
| `ANTHROPIC_API_KEY` | `.env.local` · documentada en `DESPLIEGUE.md:35` | `lib/clave-anthropic.ts:17` — respaldo |

`lib/clave-anthropic.ts:26-32` resuelve las dos en un solo sitio y **devuelve de cuál salió**,
a propósito. El comentario de cabecera (líneas 4-13) explica por qué hay dos: *«`ANTHROPIC_API_KEY`
es la original y **se quedó sin crédito** —la primera vez que Ajito no contestó, el motivo fue ese
y se perdió una hora buscándolo en el código—, y `ANTHROPIC_API_KEY_SALDO` es la que tiene saldo.»*

**No hay `.env.example` en el repositorio.** El inventario de variables sale de `DESPLIEGUE.md:27-35`
y de los nombres presentes en `.env.local`, que son estos trece (solo nombres):

```
ANTHROPIC_API_KEY                       AZURE_SPEECH_KEY        NEXT_PUBLIC_SUPABASE_URL
ANTHROPIC_API_KEY_SALDO                 AZURE_SPEECH_REGION     SUPABASE_ACCESS_TOKEN
NEXT_PUBLIC_SITE_URL                    AZURE_SPEECH_RESOURCE   SUPABASE_DB_PASSWORD
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY                            SUPABASE_ORG_ID
SUPABASE_SECRET_KEY                                             SUPABASE_PROJECT_REF
```

En desarrollo se cargan con `node --env-file=.env.local` (todos los scripts de `package.json`).
En producción irían como variables del hosting: `DESPLIEGUE.md:23-35` lista **siete**, y de
Anthropic nombra solo `ANTHROPIC_API_KEY`.

### 3.2 · Qué credencial alimenta el runtime y qué credencial el tooling

**La misma. No hay separación técnica entre las dos, y esto es lo más importante de esta sección.**

- **Runtime de producción** — un único punto de consumo de la API en todo el código:
  `lib/ajito.ts:302-309` (`devolver()`), llamado desde
  `app/canal/(dentro)/adiestramiento/[numero]/devolver/route.ts:163`. La clave se pasa explícita
  al SDK: `const cliente = new Anthropic({ apiKey: clave })` (`lib/ajito.ts:309`), con el
  comentario de por qué (líneas 303-306): dejársela adivinar al SDK tomaba la variable vacía.
- **Tooling de desarrollo** — `scripts/probar-ajito.mjs:48-57` **replica la misma lista y el
  mismo orden de precedencia** (`['ANTHROPIC_API_KEY_SALDO', 'ANTHROPIC_API_KEY']`) y llama por
  el mismo camino a través del servidor local. La verificación consume de la misma clave que
  consumiría producción.
- **Claude Code / suscripción de desarrollo** — **no deja huella en el repositorio.** No hay
  `.claude/`, ni `settings.json`, ni `.mcp.json`, ni definición de subagentes o skills. Lo único
  que hay es `CLAUDE.md` (una línea: `@AGENTS.md`) y `AGENTS.md`, que trae el bloque autogenerado
  por `next dev` («This block is written and re-added by `next dev`»). **INFERENCIA:** el
  proyecto se desarrolló con agentes de código; el repositorio no dice con qué suscripción ni de
  quién.

**Conclusión:** el repositorio **no separa** la credencial de runtime de la de tooling. Es la
misma clave, resuelta por el mismo helper, para las dos cosas. Para un registro que pretenda
medir consumo de producción, eso es un problema de diseño de cuentas, no de código.

### 3.3 · ¿Hay evidencia de que la key de producción es del cliente?

**No. Y hay evidencia documental que apunta a lo contrario.**

Lo que dice el repositorio, en sus propias palabras:

1. **La API es renglón de Boosty, escrito así en una tabla de responsables.**
   `contenido/adiestramiento/00-reglas-del-guion.md:273`, en la tabla «Pendientes antes de
   grabar», columna «A quién»:
   > `ANTHROPIC_API_KEY` — está vacía ✅ resuelto… | **Boosty · va por API, no por las licencias de asiento**

2. **Al 16 de agosto ni se había hablado con el cliente.**
   `contenido/adiestramiento/herramientas.md:171-176`:
   > «Iberia ya está contratando licencias corporativas para las formaciones, pero esto no va por
   > ahí: **las licencias de asiento no sirven para lo que hace el curso.** … Eso es la API y **se
   > factura aparte**. ⚠️ **Hay que decirlo en la próxima reunión**, que es la clase de renglón
   > que se descubre tarde.»

3. **La clave que hoy funciona entró el 31 de agosto y el repositorio no dice de quién es.**
   `BITACORA.md:71` y `PENDIENTES.md:363-365`: *«entró la clave de Anthropic con saldo, así que
   Ajito contesta por primera vez»*, *«La clave con saldo entró como `ANTHROPIC_API_KEY_SALDO`»*.
   Ni ahí ni en ningún otro sitio se nombra un titular.

4. **El contraste con los asientos es total, y ahí sí está documentado el titular.**
   `documentos/2026-08-primer-rodaje-y-formacion.html`, sección 04:
   - línea 266: *«A nombre de — **Industrias Iberia, directamente. Boosty no intermedia el
     costo.**»*
   - línea 267: *«Gestión — Boosty acompaña la contratación y la configuración. **Iberia queda
     como titular de la cuenta.**»*
   - línea 264: 7 licencias · USD 25 por usuario/mes · **USD 175 mensuales**
   - línea 331: *«Contratación y configuración de las licencias — **Boosty, con Iberia como
     titular** — Lunes 17 de agosto»*

5. **Y el propio documento dice que el consumo de API iría a la tarjeta del cliente *más
   adelante*, no hoy.** Mismo archivo, líneas 273-275:
   > «Recomendamos destinar una tarjeta específica del programa. Sobre ella irán también, **más
   > adelante**, la infraestructura en la nube y **el consumo de la API de IA**.»

6. **El estado de los asientos, además, sigue sin aclararse.** `PENDIENTES.md:137` y
   `BITACORA.md:128-131`: hay licencia corporativa andando —*«el pago de la cuenta y lo que tú
   manejas está a nombre de Iberia»*— pero en la misma sala se dijo *«me falta pagar las otras»*,
   y falta saber **quién las contrató, cuántos asientos son y si la tarjeta pasó**. La cláusula 8
   pone la contratación y el pago del lado del cliente.

**Lectura para el registro:**

| Superficie | Titular | Evidencia |
|---|---|---|
| **Claude Team (asientos)** | **Cliente** — Industrias Iberia, titular de la cuenta | documentado, arriba |
| **Claude API (runtime del curso)** | **Boosty** — asignado a Boosty en el repositorio; traslado a la tarjeta del cliente previsto «más adelante» | documentado, arriba |
| **Claude Code (desarrollo)** | UNKNOWN por el repositorio | no hay config ni variable |

⚠️ **Esta tabla es lo que dice el repositorio, y el repositorio puede estar desactualizado.** La
consulta a la API de §3.4 encontró que las dos claves viven en **organizaciones distintas**, lo
que abre la posibilidad de que la del runtime ya sea de Iberia y esta documentación se haya
quedado atrás. **No está resuelto: hay que mirarlo en la consola.** Ver §3.4 y §11.2.

### 3.4 · Organization ID · **resuelto por consulta a la API el 8 de septiembre de 2026**

**En el repositorio no aparece ninguno.** Se buscó el patrón
`Organization ID|organization_id|org_id|org-[0-9a-f]{6}|workspace|Workspace` en todo el árbol
(excluyendo `package-lock.json`): **cero resultados**. Existe una variable `SUPABASE_ORG_ID` en
`.env.local`, pero es de Supabase, no de Anthropic.

**Pero sí se pudieron resolver por la API.** El endpoint `GET /v1/models` —que no consume
tokens— devuelve las cabeceras `anthropic-organization-id` y `anthropic-workspace-id` en la
respuesta. Se consultaron las dos claves de `.env.local`, y el resultado es el hallazgo más
importante de esta sección:

| Variable | Papel en el código | `anthropic-organization-id` | `anthropic-workspace-id` | HTTP |
|---|---|---|---|---|
| `ANTHROPIC_API_KEY_SALDO` | **la que alimenta el runtime** — primera en la precedencia de `lib/clave-anthropic.ts:17` | **`e87efea8-d405-4d01-8486-3cf0a268a085`** | `wrkspc_01R9fbhbs4N5Rjs2gVmK9jnG` | 200 |
| `ANTHROPIC_API_KEY` | la original, la que se quedó sin crédito | **`6695249d-9680-4f21-86be-37223ccb458b`** | `wrkspc_012hzf8Wb43JokiPDDFehqXa` | 200 |

### ⚠️ Son **dos organizaciones distintas de Anthropic**, y eso no está dicho en ninguna parte del repositorio

Esto no es un detalle de contabilidad. `lib/clave-anthropic.ts:4-13` describe la segunda clave
como *«la que tiene saldo»* y sugiere que lo único que cambió fue el crédito —*«Cuando la
original se recargue, basta borrar la otra de `.env.local`»*—. **No es una recarga: es un
cambio de cuenta.** El 31 de agosto de 2026, al entrar `ANTHROPIC_API_KEY_SALDO`, el consumo de
producción del curso se movió a **otra organización de Anthropic**, y el repositorio lo registra
solo como «entró la clave con saldo» (`BITACORA.md:71`).

Consecuencia práctica: cualquier lectura de consumo hecha sobre la organización de la clave
original (`6695249d-…`) va a mostrar cero actividad de agosto en adelante, porque el tráfico
está en la otra.

**A nombre de quién está cada organización: UNKNOWN.** Las dos claves son de tipo API corriente
(`sk-ant-api0…`), y el Admin API las rechaza — comprobado contra cuatro endpoints
(`/v1/organizations/me`, `/workspaces`, `/users`, `/api_keys`), los cuatro con
**HTTP 401**: *«The Admin API requires an Admin API key or an organization-scoped API key.»*
Para resolver el nombre hace falta una clave `sk-ant-admin…`, o mirarlo en la consola.

**Cómo lo resuelve Gabriel en dos minutos:** entrar a `console.anthropic.com`, abrir el selector
de organización arriba a la izquierda, y para cada una ir a **Settings** y comparar el
Organization ID con los dos de la tabla. La que corresponda a `e87efea8-…` es la que hoy paga
el consumo del curso, y **es la que hay que declarar en el registro** — siempre que sea la de
Iberia. Si resulta ser una organización de Boosty, hay que crear la clave en la organización de
Iberia antes de registrar, porque es la única forma de que el consumo sea medible del lado del
cliente.

*(Los IDs de organización y de workspace no son credenciales: son identificadores, y el
formulario del CPN los pide. Las claves de API no se imprimieron en ningún momento.)*

### 3.5 · ¿El consumo de producción es medible del lado del cliente?

**Hoy, no. Por tres razones distintas y acumulativas:**

1. **La cuenta no es del cliente**, según lo que el propio repositorio asigna (§3.3). Un consumo
   que se factura a Boosty no aparece en la consola de Iberia.
2. **Hay dos organizaciones en juego y no se sabe de quién es cada una** (§3.4). El
   Organization ID del runtime está resuelto —`e87efea8-d405-4d01-8486-3cf0a268a085`—, pero
   mientras no se confirme que esa organización es de Iberia, no se puede afirmar que el consumo
   sea medible del lado del cliente. Y hay una trampa añadida: medir sobre la organización de la
   clave vieja (`6695249d-…`) daría cero, porque el tráfico se movió de cuenta el 31 de agosto.
3. **El volumen es despreciable.** *(en vivo, 8/9/2026)*: la tabla `respuestas` tiene **5 filas**
   (fechadas 31/8 y 1/9/2026), de las que 3 tienen audio de devolución. Más los 8 casos de
   `probar:ajito`. La estimación del curso completo para 200 personas es de **~USD 52 de modelo**
   (`contenido/adiestramiento/herramientas.md:222-226`) — y ese curso no se ha abierto.

**Lo que sí sería medible del lado del cliente:** los 7 asientos de Claude Team, USD 175/mes,
sobre la cuenta cuya titular es Iberia. Y ahí sí hay uso real: la formación del 26 de agosto,
con seis directivos trabajando cada uno en su cuenta.

---

## 4. Productos de Anthropic

### SDK y versión

| | |
|---|---|
| Paquete | `@anthropic-ai/sdk` |
| Rango declarado | `^0.117.1` — `package.json:47` |
| Versión resuelta | **0.117.1** — `package-lock.json:49-51` |

Es la única dependencia de proveedor de IA del proyecto. No hay `openai`, `langchain`,
`@google/generative-ai`, `mistralai`, `cohere` ni `ollama` en los manifiestos.

### Model IDs literales

**Uno solo en todo el repositorio:**

```
lib/ajito.ts:42   const MODELO = 'claude-opus-5'
```

Con el comentario *«Se cambia aquí y cambia en todo el curso»* (línea 41). Las otras dos
apariciones de la cadena son documentación que apunta a esa misma línea:
`BITACORA.md:558` y `contenido/adiestramiento/herramientas.md:178`.

**Por qué ese modelo**, `contenido/adiestramiento/herramientas.md:178-181`: *«La visión es el
requisito duro del curso —leer la letra chiquita de la etiqueta de un frasco, con mala luz y en
ángulo, que es la lección 3— y es donde el escalón entre modelos se nota.»*

### Cómo se llama a la API

Todo en `lib/ajito.ts:352-357`:

| Parámetro | Valor | Nota |
|---|---|---|
| `model` | `claude-opus-5` | línea 42 |
| `max_tokens` | `4000` | |
| `system` | `PERSONAJE` | prompt de sistema del personaje, líneas 62 y siguientes |
| `output_config.effort` | `'medium'` | línea 56, con justificación escrita: `low` abarata pero la devolución tiene que respetar quince reglas y las que fallan son caras |
| `messages` | un turno, `role: 'user'` | sin historial de conversación |
| Bloque de imagen | `type: 'image'`, `source.type: 'base64'` | líneas 333-341 · la foto va **delante** del texto, a propósito |

Manejo de errores digno de mención para una revisión técnica: `lib/ajito.ts:360-362` mira
`respuesta.stop_reason === 'refusal'` antes de leer el texto, y `clasificar()` (líneas 383-405)
mapea las clases del SDK a cinco motivos operativos —`sin-saldo`, `sin-permiso`, `ocupado`,
`sin-configurar`, `fallo`— porque *«cada uno se arregla en un sitio distinto»*.

### Superficies usadas

1. **Claude API (Messages API)** — el runtime del curso. Un único punto de llamada.
2. **Claude Team (licencias de asiento)** — entregable contractual de adopción, a nombre de
   Iberia. 7 asientos para la primera cohorte, escalando a ~20 al incorporar las gerencias
   (`documentos/2026-08-primer-rodaje-y-formacion.html:263`). `PENDIENTES.md:105-109`: *«El "chat
   organizacional" de la propuesta no es software que haya que construir. Son las licencias de
   Claude Team a nombre de Iberia más las tres formaciones presenciales.»*
3. **Claude Code** — INFERENCIA, sin evidencia de configuración. Ver §3.2.

**No se usa** Claude for Enterprise ni Cowork: no aparecen en ninguna parte del repositorio.

### Servidores MCP

**Ninguno.** No hay `.mcp.json`, ni `.claude/`, ni ninguna referencia a MCP en el código o la
documentación.

### Skills

**Ninguna definida en el repositorio.**

### Agentes definidos y sus roles

**Uno: «Ajito».** Y conviene ser preciso sobre qué es y qué no es, porque el nombre sugiere más
de lo que hay.

| | |
|---|---|
| **Dónde vive** | `lib/ajito.ts` (21 KB) |
| **Qué es** | Un personaje sintético —cabeza de ajo, cuerpo de ají— que dicta un adiestramiento de 9 lecciones y evalúa lo que cada trabajador le manda |
| **Arquitectura** | **Una llamada de un turno.** Prompt de sistema con el personaje + una instrucción por ejercicio (mapa `INSTRUCCION`) + el contenido del trabajador (texto, transcripción de voz, o foto en base64) |
| **Sin herramientas, sin bucle agéntico, sin memoria entre turnos** | verificado leyendo `devolver()`, `lib/ajito.ts:302-380` |
| **Entradas** | escrito, hablando (transcrito por Azure `es-VE`), o foto con nota |
| **Salida** | texto de 40-70 palabras (`PALABRAS`, línea 59), sintetizado a audio con la misma voz de la clase (`lib/hablar.ts`) |
| **Barandas escritas en el prompt** | nada del cuerpo en las fotos · ni una palabra sobre la plata de nadie · en la lección 7 hay que decir «no sé» · cero inglés y cero vocabulario de consultor. `lib/ajito.ts:24-38` explica el daño concreto que tapa cada una |
| **Verificación** | `npm run probar:ajito` — 8 casos con filo; imprime lo que contestó y por encima comprueba largo, vocabulario prohibido, inglés, género y Markdown |

Detalle no trivial: el personaje está deliberadamente duplicado entre
`contenido/adiestramiento/00-reglas-del-guion.md` (los 70 audios grabados) y `lib/ajito.ts` (lo
generado), con la regla de que si una cambia allá cambia acá el mismo día — *«es un solo Ajito, y
quien oye el curso no distingue qué salió grabado y qué salió del modelo»* (`AGENTS.md`).

---

## 5. Use case

Boosty Digital construyó, sobre un mismo Postgres de Supabase con RLS en todas las tablas, dos
aplicativos para el Programa de Adopción de IA de Industrias Iberia: un **dashboard de
levantamiento** donde el equipo consultor carga las transcripciones de Fireflies, atribuye cada
hablante por nombre contra las 276 fichas del padrón de Capital Humano y de ahí extrae hallazgos
—cada uno con su cita textual obligatoria— que se redactan en el **Documento de Arquitectura de
IA**, el entregable con el que el comité gerencial decide si Iberia pasa a la Fase 2
(`README.md:3-5`, cláusula 7 del contrato); y **«Ajito»**, un curso de nueve lecciones por
teléfono en el que un personaje sintético dicta 70 audios en `es-VE-PaolaNeural` a 192 palabras
por minuto y evalúa por la **Claude API con `claude-opus-5`** (`lib/ajito.ts:42`) lo que cada
trabajador de planta le manda hablando, escrito o en foto, devolviéndole una respuesta hablada
con la misma voz de la clase. El problema de negocio que atacan es concreto: el Gerente General
abrió el programa planteando la IA como respuesta a una pérdida de eficiencia y de márgenes
(`scripts/sembrar-contexto.mjs:69`), y de las ~293 personas del padrón unas 200 son de planta sin
correo corporativo, así que ni pueden entrar a un sistema con contraseña ni van a las tres
formaciones presenciales —de ahí que el enlace personal de WhatsApp sea la credencial
(`lib/accesos.ts`) y que el curso sea una nota de voz de 40-90 segundos y no un párrafo. Quien lo
usa hoy es el **equipo consultor de Boosty** como herramienta interna de delivery: dos cuentas
`admin` de organización `boosty`, 27 sesiones cargadas, 20.011 turnos de transcripción, 236
hallazgos y 15 de 28 secciones del informe escritas *(en vivo, 8/9/2026)*. **Corre en local**: la
aplicación de Next no está desplegada en ninguna plataforma (`DESPLIEGUE.md:3-5`), no existe
todavía ninguna cuenta de Iberia dada de alta (`PENDIENTES.md:418`), y el canal por el que
llegaría a los usuarios finales tiene **cero enlaces acuñados** porque el archivo de Capital
Humano llegó sin un solo teléfono *(en vivo: 293 empleados, 0 con teléfono)*. El componente del
engagement que sí llegó a manos de usuarios de producción es otro y no es este código: las
licencias de **Claude Team a nombre de Iberia** y las tres formaciones presenciales, de las que
se dictó la primera el **26 de agosto de 2026** en Caracas —cuatro horas grabadas, seis
directivos, cada uno saliendo con su cuenta trabajando sobre un archivo propio: listas de precio,
proyecciones, márgenes por SKU, el esquema variable de comisiones (`PENDIENTES.md:118-123`)—.

---

## 6. Infraestructura y despliegue

### Dónde corre

| Componente | Dónde | Evidencia |
|---|---|---|
| **Aplicación Next 16** (dashboard + canal + informe) | **Solo en local**, `npm run dev` / `npm run start` por `scripts/servidor.mjs` | `DESPLIEGUE.md:3-5` · `BITACORA.md:25,31` · ausencia total de config de hosting |
| **Base de datos** | Supabase alojado, proyecto de producción | 22 migraciones aplicadas · `scripts/probar-supabase.mjs:64` valida que sea alojado |
| **Almacenamiento** | Supabase Storage, 3 buckets **privados**: `archivos`, `adiestramiento`, `adiestramiento-respuestas` | *(en vivo, 8/9/2026)* · `lib/storage.ts` |
| **Voz y transcripción** | Azure AI Speech, recurso `industriasiberiait-9652-resource`, región `westus3`, nivel S0 | `contenido/adiestramiento/herramientas.md:282` |
| **Modelo** | Claude API (nube de Anthropic) | `lib/ajito.ts` |

### De quién es la infraestructura

- **Azure AI Speech: del cliente, documentado.**
  `contenido/adiestramiento/herramientas.md:282`: *«Recurso `industriasiberiait-9652-resource`,
  región `westus3`, nivel **S0**. **Ya existía en la cuenta de Iberia** — no hizo falta crearlo.»*
  Es el único servicio con titularidad de cliente confirmada por el repositorio.
- **Supabase: UNKNOWN.** `contenido/adiestramiento/herramientas.md:295` dice *«la base es de
  Iberia, así que las fotos se quedan»*, pero eso es un argumento sobre **retención de datos**,
  no una afirmación sobre quién es el titular de la cuenta de Supabase. Existe una variable
  `SUPABASE_ORG_ID` en `.env.local`; el repositorio no dice de quién es esa organización.
  **INFERENCIA:** por el flujo de trabajo —Boosty corre `npx supabase db push` desde su máquina
  con `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD` locales— la administración es de Boosty,
  con independencia de a nombre de quién esté la factura.
- **Hosting de la app: no existe todavía, y la decisión está identificada como no técnica.**
  `DESPLIEGUE.md:13-19` pone tres decisiones sobre la mesa: **dónde** (*«Vercel es lo natural…
  y el proyecto no usa nada que ate a un proveedor»*), **en qué cuenta** (*«Tiene que ser una de
  Boosty, no personal»*) y **con qué dominio** (*«Los ~200 enlaces personales llevan el dominio
  dentro. Cambiarlo después obliga a volver a acuñarlos… Elegir el definitivo antes del primer
  envío»*).
- **Claude API: cuenta de Boosty**, según §3.3.

### Cómo se despliega

**No se despliega. No hay pipeline.** Sin `.github/workflows`, sin `Dockerfile`, sin
`vercel.json`. Lo que existe es un **procedimiento manual escrito** en `DESPLIEGUE.md:42-58`:
configurar Site URL y Redirect URLs en Supabase Auth, probar `/entrar` de punta a punta con un
teléfono real, correr las verificaciones contra el dominio con `BASE_URL=https://…`, y abrir el
curso desde el panel. Más una nota sobre lo que **no** va al despliegue: los 70 audios y las 10
fichas se generan y se suben al bucket *desde una máquina con las claves, no desde el servidor*
(`DESPLIEGUE.md:62-72`).

Las migraciones se aplican a mano con el CLI: `npx supabase db push` (`AGENTS.md`).

⚠️ `DESPLIEGUE.md:37-38` deja una tarea de higiene pendiente: *«Regenerar `AZURE_SPEECH_KEY`
antes de ponerla en producción: quedó visible en una captura de pantalla.»*

---

## 7. Integraciones y sistemas conectados

| # | Integración | Qué hace | Estado | Evidencia |
|---|---|---|---|---|
| 1 | **Supabase** (Postgres + Auth + Storage) | Toda la persistencia. 31 tablas, 6 vistas, 16 funciones, RLS en todas | ✅ en producción | `lib/supabase/{client,server,sesion}.ts` · 22 migraciones en `supabase/migrations/` · verificado en vivo |
| 2 | **Anthropic Claude API** | Devoluciones de Ajito, lectura de fotos | ✅ funcionando, volumen mínimo | `lib/ajito.ts` · `app/canal/(dentro)/adiestramiento/[numero]/devolver/route.ts:163` |
| 3 | **Azure AI Speech — TTS** | Los 70 audios del curso y las devoluciones habladas. `es-VE-PaolaNeural` a `+12%` | ✅ 70 audios en el bucket | `lib/voz.ts` · `lib/hablar.ts` · `scripts/generar-audios.mjs` |
| 4 | **Azure AI Speech — STT** | Transcribe las notas de voz. Endpoint clásico, `es-VE`, WAV PCM 16 kHz | ✅ probado contra el recurso de Iberia | `lib/transcribir.ts` · `lib/wav.ts` · `herramientas.md:119-124` |
| 5 | **WhatsApp Business Cloud API** (Meta Graph `v21.0`) | Mandar enlaces personales y recordatorios por plantilla aprobada | 🔴 **código listo, NO configurada** | `lib/whatsapp.ts:53,80,140` · *(en vivo: `ajustes_whatsapp` = 1 fila con `activo=false`, sin plantilla y sin id de número)* · `lib/whatsapp.ts:12-15`: «La cuenta de WhatsApp Business de Iberia todavía no existe» |
| 6 | **Fireflies.ai** | Fuente de las transcripciones. **Sin API**: se parsean archivos `.json`/`.md` exportados | ✅ 27 sesiones cargadas | `lib/fireflies.ts` (22 KB) · `scripts/importar-transcripciones.mjs` · `ejemplos/fireflies/` |
| 7 | **Playwright / Chromium** | Verificación visual obligatoria, generación de las 10 fichas de bolsillo, extracción de identidad de marca | ✅ herramienta de desarrollo | `devDependencies` · `scripts/capturar-*.mjs` · `scripts/generar-fichas.mjs` |

### Sistemas del cliente que aparecen en el levantamiento pero **no están integrados**

`scripts/sembrar-contexto.mjs:87` los inventaria: **JD Edwards sobre IBM Power** (el ERP), **CPI
de nómina**, **Power BI sobre DB2**, un **sistema de clínica**, y *«la dispersión de la data en
Excel»*.

⚠️ **No hay una sola línea de código en este repositorio que se conecte a ninguno de ellos.** Son
objeto del levantamiento —alimentan el anexo de inventario de sistemas del informe—, no
integraciones. Para un registro de CPN esto importa: no hay conector a ERP, CRM ni pasarela.

---

## 8. Evidencia de uso real en producción

**Verificado en vivo contra el proyecto Supabase de producción, 8 de septiembre de 2026, solo
lectura.**

### Lo que demuestra uso real e intenso — pero del equipo entregador

| Tabla | Filas | Qué significa |
|---|---|---|
| `entrevistas` | **27** | `ENT-` 19, `SES-` 6, `FOR-` 2 — las series están separadas a propósito |
| `transcripcion_segmentos` | **20.011** | veinte mil turnos de conversación real cargados y atribuidos por nombre |
| `hallazgos` | **236** | 234 `propuesto`, 2 `validado` |
| `informe_secciones` | **28** | 15 con contenido · **0 publicadas** |
| `personas` | 44 | el mapa de contrapartes del cliente |
| `empleados` | **293** | el padrón de Capital Humano |
| `archivos` | 9 | el expediente: propuesta, contrato, correos, organigramas |
| `hitos` | 15 | la línea de tiempo del programa |
| `registros_horas` | **40** | el consumo de la bolsa de 107 h/mes que obliga la cláusula 8 |
| `publicaciones` / `mensajes` / `conversaciones` | 5 / 1 / 1 | el canal, sembrado para poder verlo |
| `lecciones` | 9 | el curso completo |

Eso es un sistema que se usa. **Pero lo usan dos personas, y las dos son de Boosty.**

### Lo que demuestra que **no hay usuarios de producción del cliente**

| Señal | Valor | Consecuencia |
|---|---|---|
| `profiles` | **2** — `admin`/`boosty` (Gabriel Montiel Toro) y `admin`/`boosty` (Amanda Leanez) | **cero cuentas de Iberia.** Concuerda con `PENDIENTES.md:418` |
| `informe_secciones` publicadas | **0** | el rol `lector` de Iberia no ve nada del informe |
| `accesos` | **0 filas** · 0 acuñados · 0 enviados · 0 usos | **ningún trabajador tiene enlace.** El enlace es la credencial: sin él nadie de planta puede entrar |
| `empleados` con teléfono | **0 de 293** | físicamente imposible mandar un enlace. `PENDIENTES.md:97` lo marca 🔴 |
| `empleados` con cédula | 17 de 293, y **15 de ellas son ficticias** (`PADRON-*`) | sin cédula no se acuña enlace — es correcto por diseño (`AGENTS.md`), y bloquea |
| `certificados` | **0** | nadie ha terminado el curso |
| `recordatorios` | **0** | el empujón nunca se ha disparado |
| `matriculas` / `avances` / `respuestas` | 6 / 2 / 5 | volumen de verificación, no de uso. Las 5 respuestas son del **31/8 y 1/9/2026**, coincidiendo con las corridas de `probar:ajito` y `capturar:oficios` |

### Jobs programados, colas, webhooks, monitoreo

- **Crons: ninguno.** No hay `.github/workflows`, ni `vercel.json` con `crons`, ni scheduler.
- **Webhooks registrados: ninguno.** No hay ruta que reciba callbacks de Meta ni de nadie.
- **Colas: una, y está vacía.** `recordatorios` funciona como cola (`preparado_en` / `enviado_en`,
  con `(matrícula, escalón)` único para que darle diez veces al botón no prepare diez mensajes),
  pero tiene 0 filas y se dispara **a mano** desde `/dashboard/adiestramiento/recordatorios`.
- **Tablas de log o auditoría: ninguna.** De las 31 tablas, ninguna es de logs. Lo más cercano
  son los contadores de `accesos` (`usos`, `ultimo_uso`, `enviado_en`) y `matriculas`
  (`ultimo_toque`, `empujones`) — todos en cero.
- **Monitoreo o métricas: nada.** Ni Sentry, ni analytics, ni healthcheck.

### Veredicto

**Uso real: parcial.** El repositorio y la base demuestran, sin ambigüedad, un sistema en uso
diario por el equipo de delivery con datos reales de cliente adentro. **No demuestran ni un solo
usuario final del cliente en ninguno de los dos aplicativos.** Y la Claude API, que es la
superficie que interesa al registro, acumula del orden de una docena de llamadas.

---

## 9. Equipo de delivery

### `git shortlog -sn`

```
    21  Gabriel Rodriguez <gabriel@boostydigital.com>
```

**Un solo contribuidor, 21 de 21 commits (100%), autor y committer.** No hay más nadie en el
historial.

### Quiénes aparecen en el registro de horas del programa

De `scripts/sembrar-horas.mjs` (40 partidas cargadas en producción):

| Persona | Aparece como | Referencias |
|---|---|---|
| **Boosty** (desarrollo del aplicativo) | 10 partidas | líneas 46, 224, 236, 268, 280, 293, 346, 356, 381, 447 |
| **Carlos Quintana** | 7 partidas | líneas 77, 106, 126, 165, 212, 248, 436 |
| **Jesús Planas** | 2 partidas · condujo la pista A de la ronda 2 | líneas 87, 413 |
| **Ruth Velázquez** | 2 partidas · condujo la pista B de la ronda 2 y 4 de las 9 del primer rodaje | líneas 336, 425 |

### Perfiles contratados (cláusula 8 · `lib/programa.ts:27-101`)

| Perfil | Cuota mensual | Rol |
|---|---|---|
| Consultor senior estratégico | 6 h | Gobernanza, acompañamiento directivo quincenal, gestión del cambio |
| Director de proyecto y arquitecto de IA | 20 h | Dirección del programa, arquitectura y relación con la Gerencia General |
| Consultores de procesos | 36 h | Entrevistas, levantamiento, documentación y formación por áreas |
| Desarrolladores de IA | 45 h | (construcción) |
| **Total** | **107 h/mes** | `BOLSA_MENSUAL` se calcula de las cuotas, no se escribe |

Consumo del mes 1 revisado: **137 h contra 107** (`PENDIENTES.md:435-440`), con procesos +34,
desarrollo −9, dirección +7, senior −2.

### Cuentas admin en producción *(en vivo, 8/9/2026)*

- **Gabriel Montiel Toro** — `admin` / `boosty`
- **Amanda Leanez** — `admin` / `boosty`

### Delivery lead propuesto

## → **Gabriel Andrés Montiel Toro**

Y las razones, en orden de peso:

1. **Es quien firma el contrato por Boosty.** `PENDIENTES.md:481`: *«¿Quién firma por Boosty? —
   **Gabriel Andrés Montiel Toro**, y comparece y firma la misma persona. `CONT-2026-08-0002`,
   firmado el 7 de agosto de 2026.»* Corroborado en `scripts/subir-documentos.mjs:39`.
2. **Es el único contribuidor del repositorio** — 21/21 commits con `gabriel@boostydigital.com`.
3. **Es admin en producción** — la cuenta `Gabriel Montiel Toro` con rol `admin`.
4. **Es quien decide.** Las decisiones de producto están atribuidas a él por nombre en la
   documentación: *«Es decisión de Gabriel: el informe nombra a quien lo dijo»*, *«Cambió el 31 de
   agosto, por decisión de Gabriel»* (las horas pasan a ser legibles por Iberia), *«Los números
   los fijó él»* (`BITACORA.md:133-134`).

⚠️ **A resolver antes de enviar el registro:** el autor de git se llama **«Gabriel Rodriguez»**
—no «Gabriel Montiel Toro»— aunque el correo sea `@boostydigital.com`. El repositorio no dice si
es la misma persona con el `user.name` de git mal puesto, o si es otra. Un revisor que cruce el
historial con el nombre del delivery lead va a tropezar con eso.

**Nota de riesgo de equipo:** para el CPN, la evidencia de un equipo de delivery **no sale de
git** — sale del registro de horas y de la bitácora. Git dice bus factor 1.

---

## 10. Tipo de servicio propuesto

El engagement cubre varias cosas de verdad, así que van varias, ordenadas por cuánto pesan en lo
que está contratado y entregado.

### Primario

**AI Strategy & Roadmap** — El entregable contractual de la Fase 1 es el **Documento de
Arquitectura de IA**, y la cláusula 7 lo hace la condición para pasar a Fase 2: es literalmente el
instrumento con el que la Junta decide (`README.md:3-5`, `AGENTS.md` sección del informe).

### Secundarios, todos con evidencia

**Claude Training Sessions** — Tres formaciones presenciales contratadas, una dictada:
`FOR-002`, 26 de agosto de 2026, cuatro horas grabadas, seis directivos
(`PENDIENTES.md:111,118-123`). Más `FOR-001`, uno a uno con el Gerente General el 17 de agosto,
3 h 05 min.

**Rollout & Activation** — Las licencias de Claude Team a nombre de Iberia, 7 asientos escalando
a ~20, con *«Boosty acompaña la contratación y la configuración. Iberia queda como titular de la
cuenta»* (`documentos/2026-08-primer-rodaje-y-formacion.html:267`). Con el problema de activación
ya identificado y cuantificado: *«48 de los 240 minutos se fueron en que la gente lograra entrar»*
(`PENDIENTES.md:124-127`).

**Use-Case Portfolio & Business Case** — 236 hallazgos, cada uno con cita textual obligatoria,
clasificados en siete tipos que son el bloque «bajo el capó» de la propuesta: `cuello_botella`,
`trabajo_manual` y `dato_disponible` son lo que la IA lee; `oportunidad_ia` lo que decide;
`supuesto` lo que marca para la dirección; `sistema` alimenta el inventario y `riesgo` la sección
de supuestos (`AGENTS.md`). El informe incluye a propósito una sección **«Dónde no va la IA»** y
otra llamada **«La decisión»**.

**Build Prototype / POC** — El dashboard y el curso de Ajito: construidos, funcionando, con datos
reales, **sin desplegar**, y explícitamente calificados por el propio proyecto como *«un avance
para mostrar, no para abrir»* (`PENDIENTES.md:358`).

### Lo que **no** hay que marcar, y por qué

- ❌ **Customer-Facing AI Product Build** — nada llega a un cliente final de Iberia.
- ❌ **Internal Agentic Platform Build** — el software existe pero no está desplegado ni tiene un
  solo usuario del cliente; y «Ajito» es una llamada de un turno, no una plataforma agéntica.
- ❌ **Connectors, plugins and API integrations** — cero conexiones a los sistemas del cliente
  (JD Edwards, CPI, Power BI). WhatsApp está escrito pero apagado.
- ❌ **Managed AI Operations** — no hay operación que gestionar: sin monitoreo, sin crons, sin
  colas activas.

---

## 11. Lo que NO está en el repo y tiene que aportar Gabriel

### 🔴 1 · Contacto ejecutivo del cliente con autoridad de firma

**El repositorio identifica a la persona, pero no tiene su correo.**

- **Nombre**: **Alberto García-Ramos Cortiñas**
- **Cargo**: **Director Gerente General** (`scripts/sembrar-canal.mjs:23`,
  `scripts/sembrar-contexto.mjs:31`)
- **Por qué es él**: firma el contrato por Iberia —*«Firman Gabriel Andrés Montiel Toro por Boosty
  y Alberto García-Ramos Cortiñas por [Iberia]»*, `scripts/subir-documentos.mjs:39`— y es
  **apoderado**, con 16 años en la empresa (`scripts/sembrar-contexto-completo.mjs:33`). Es quien
  abrió el programa ante el comité gerencial (`scripts/sembrar-contexto.mjs:69`).
- 🔴 **Falta su correo de trabajo corporativo.** El único `alberto@iberia.com` del repositorio es
  un **ejemplo de la ayuda** de `scripts/crear-usuario.mjs:8` — no es un dato, es documentación.
  El dominio de correo real de Iberia **no consta en ninguna parte**.

**Alternativa si hace falta un segundo firmante**: **Dora Luciche, Directora de Finanzas**
(`scripts/sembrar-canal.mjs:26`) — es quien tiene la tarjeta del programa
(`documentos/2026-08-primer-rodaje-y-formacion.html:329`). Su correo tampoco está.

⚠️ **No sirven para esto**, y conviene decirlo: Martha Fuentes (Gerente de TI) y Milagro Salas
(Gerente de Calidad) son del equipo de proyecto, no autoridad de firma.

### 🟡 2 · Anthropic Organization ID — **el ID ya está; falta el titular**

**Los dos IDs quedaron resueltos por consulta a la API (§3.4).** Lo que falta ya no es el número,
es **saber a nombre de quién está cada organización**:

| Clave | Organization ID | Titular |
|---|---|---|
| `ANTHROPIC_API_KEY_SALDO` — la del runtime | `e87efea8-d405-4d01-8486-3cf0a268a085` | **por confirmar** |
| `ANTHROPIC_API_KEY` — la original, sin crédito | `6695249d-9680-4f21-86be-37223ccb458b` | **por confirmar** |

Con las claves de API corrientes de `.env.local` no se puede: el Admin API devuelve 401 en los
cuatro endpoints probados. Se resuelve en `console.anthropic.com` → selector de organización →
**Settings**, comparando el Organization ID.

**Y hay una decisión detrás, no solo un dato.** Si `e87efea8-…` es una organización de Boosty, el
registro no puede declarar consumo medible del lado del cliente, y lo que toca antes de enviarlo
es crear la clave del runtime en la organización de Iberia. Si resulta que ya es de Iberia,
entonces §3.3 de este reporte queda corregido en lo esencial y el registro se sostiene mucho
mejor — pero eso hay que verificarlo, porque el repositorio dice lo contrario.

### 3 · SoW o contrato firmado, y sus fechas

Lo que el repositorio sabe (el PDF vive en el bucket `archivos`, **no** en git):

| | |
|---|---|
| **Contrato vigente** | `CONT-2026-08-0002` |
| **Fecha de firma** | ⚠️ **dos fechas**: el cuerpo dice **6 de agosto de 2026**, el sello electrónico dice **7**. `PENDIENTES.md:461-462` pide fijar internamente cuál rige, porque el plazo mínimo se cuenta «desde la firma» |
| **Plazo** | 5 meses · Fase 1 «Entender» · vence el **6 de enero de 2027** |
| **Fee** | USD 11.600/mes, derivado de cuotas y tarifas (`lib/programa.ts:104`) |
| **Bolsa de horas** | 107 h/mes, promediadas dentro de la fase (cláusula 8) |
| **Licenciamiento del curso** | USD 60 por despliegue individual, facturable **a partir de la Fase 2** |
| **Contrato anterior** | `CONT-2026-07-0005` — ⚠️ **sin derogatoria expresa**. `PENDIENTES.md:468`: *«Si existe un ejemplar firmado del anterior, conviene un acta que lo deje sin efecto»* |
| **Fase 0** | cobrada aparte por **USD 4.700** (`PENDIENTES.md:441-443`) |

**Hay que aportar el PDF firmado.** Y con él, aclarar un punto que un revisor puede levantar:
`PENDIENTES.md:463-465` anota que *«la cláusula 5 dice "código fuente propiedad de EL CLIENTE" sin
condición, y la 11 condiciona la transferencia al pago de los cinco meses»*.

### 4 · Fecha de inicio comercial del engagement

**Difiere del primer commit, y por casi cinco semanas.**

| | |
|---|---|
| Primer commit | 11 de agosto de 2026 |
| Firma del contrato | 6 o 7 de agosto de 2026 |
| **Arranque comercial real** | **anterior**: el comité del **9 de julio de 2026**, más la memoria, la propuesta, el deck de lanzamiento y la negociación — 111 h ya cobradas en la Fase 0 (`PENDIENTES.md:441-443`) |

Hay que decidir qué fecha se declara. Si el registro admite una sola, la defendible es la de la
**firma del contrato**.

### 5 · Website oficial del cliente

El repositorio trae **`https://www.industriasiberia.com/`**, en
`scripts/extraer-identidad-web.mjs:5`, usado para muestrear la paleta de la marca. **Confirmar que
es el dominio oficial**: es un ejemplo de línea de comandos, no un dato registrado en ninguna
tabla.

### 6 · Extras que van a hacer falta y tampoco están

- **Qué entidad legal registra.** El repositorio usa **dos nombres**: «Boosty Digital» en
  `README.md:3`, `AGENTS.md` y los dos documentos al cliente; y **«Boosty International LLC»** en
  la interfaz —`app/login/page.tsx:36` y `app/informe/layout.tsx:49`, las dos con el rótulo
  «· Anthropic Partner»—. Hay que decidir cuál va en el formulario.
- **Estado real de los asientos de Claude Team**: quién los contrató, cuántos son, si la tarjeta
  pasó (`PENDIENTES.md:137` sigue abierto).
- **Si el consumo de API se traslada a la cuenta del cliente**, y cuándo. Es la decisión que
  determina si el registro puede reclamar consumo medible del lado del cliente.

---

## 12. Riesgos y contradicciones

Ordenados por lo que más daño hace ante un revisor que esté buscando un deployment vivo en
producción.

### 🔴 A · No hay despliegue. Punto.

Cero infraestructura de hosting, cero CI/CD, cero tags, cero releases, y el propio repositorio lo
dice tres veces (`DESPLIEGUE.md:3-5`, `BITACORA.md:25`, `BITACORA.md:31`). **Cualquier declaración
de «live in production» sobre este código es insostenible.** Y el motivo del retraso está
documentado y no es técnico: falta decidir en qué cuenta y en qué plataforma vive material bajo
NDA (`DESPLIEGUE.md:7-9`).

### 🔴 B · Cero usuarios finales del cliente

`profiles` = 2, las dos de Boosty. `accesos` = 0. 293 empleados y **ni un teléfono**. Cero
certificados. Cero recordatorios. Cero secciones del informe publicadas. *(todo en vivo,
8/9/2026)*. El cliente no tiene ni una cuenta en el sistema que se construyó para él
(`PENDIENTES.md:418`).

### 🔴 C · La credencial de producción parece ser de Boosty, no del cliente

Es el punto que más directamente choca con el propósito del registro. `00-reglas-del-guion.md:273`
asigna el renglón de la API a **Boosty**; `herramientas.md:175-176` dice que hay que **decírselo
al cliente en la próxima reunión**; y el documento de agosto pone el consumo de API en la tarjeta
del cliente **«más adelante»**. Si el CPN mide consumo en la organización del cliente, hoy no hay
nada que medir. Ver §3.3.

### 🔴 D · Dos organizaciones de Anthropic, y el cambio de cuenta no está documentado

Resuelto por API el 8/9/2026 (§3.4): las dos claves de `.env.local` **no son la misma cuenta con
más saldo, son dos organizaciones distintas** — `e87efea8-d405-4d01-8486-3cf0a268a085` la del
runtime y `6695249d-9680-4f21-86be-37223ccb458b` la original. El repositorio lo describe como una
recarga (`lib/clave-anthropic.ts:12-13`: *«Cuando la original se recargue, basta borrar la
otra»*), lo cual es falso: borrar la de saldo devolvería el consumo a **otra organización**.

Tres cosas que esto rompe:

1. **El comentario del código miente sobre lo que hace.** Es exactamente el tipo de cosa que
   `lib/clave-anthropic.ts` fue escrito para evitar —*«dos claves con una regla de precedencia
   invisible es lo que muerde a los tres meses»*— y sin embargo la precedencia esconde algo más
   grande que el saldo.
2. **Ninguna entrada de la bitácora registra el cambio de cuenta.** `BITACORA.md:71` dice solo
   «entró la clave de Anthropic con saldo».
3. **Cualquier informe de consumo apuntado a la organización equivocada sale en cero**, y en cero
   parece «no se usó» cuando lo que pasó es que se usó en otra cuenta.

Y sigue en pie lo de fondo: **no consta a nombre de quién está ninguna de las dos.**

### E · El consumo de API es minúsculo, y es minúsculo por diseño

5 respuestas en producción más 8 casos de prueba. La estimación del curso completo para 200
personas es de **~USD 52 de modelo** y **~USD 117 de servicios en total**
(`herramientas.md:305-316`). Aun a pleno funcionamiento, no es un volumen que llame la atención.

### F · El activo más vistoso está deliberadamente apagado, y hay una razón de dinero

`BITACORA.md:393-396`: *«El curso de planta es Fase 2. La cláusula 5 pone el despliegue ahí y la 8
hace el licenciamiento de USD 60 facturable "a partir de su activación en la Fase 2". **Abrirlo en
Fase 1 sería regalar unos $12.000** antes de que Iberia se comprometa con la fase que los paga.»*
Es una decisión comercial correcta, pero significa que el mejor caso de uso de Claude del proyecto
está intencionalmente sin abrir, y va a seguir así hasta que el cliente firme la Fase 2.

### G · Contradicción de estado: el curso figura **abierto** en producción

*(en vivo, 8/9/2026)*: `cursos` → `{"clave":"ajito","abierto":true}`.

Pero `DESPLIEGUE.md:57-58` dice *«Abrir el curso desde `/dashboard/adiestramiento` — **viene
cerrado a propósito**, para poder dejar todo listo y abrirlo el mismo día para todos»*, y
`PENDIENTES.md:358` insiste en que es *«un avance para mostrar, no para abrir»*. El interruptor
quedó encendido —presumiblemente por `sembrar:adiestramiento -- --abrir`—. Sin usuarios ni enlaces
no tiene efecto práctico, pero **el estado declarado y el estado real no coinciden**.

### H · Datos de prueba mezclados con gente real en la base de producción

- 15 de las 17 cédulas del padrón son ficticias, del tipo `PADRON-*` *(en vivo)*.
- `PENDIENTES.md:99` lo reconoce: las 17 fichas de muestra *«ahora **duplican a gente real** —
  "Alberto García-Ramos" aparece dos veces— y llevan cédulas inventadas»*. Marcado como
  **«Hay que limpiarlas antes de desplegar»**.
- `BITACORA.md:649`: *«La prueba de RLS **dejó dos usuarios de prueba en el auth de producción**.»*
- Y el antecedente serio, `AGENTS.md`: *«Una suite de verificación que corre contra producción no
  puede escribir. Pasó: `probar:supabase` … **matriculó a 201 personas**.»* Está corregido, pero
  pasó.

### I · Asunto de consentimiento abierto en el levantamiento

`BITACORA.md:381-384`: al cerrar `ENT-005`, **Milagro Salas supo que estaba grabada y pidió que se
borrara** —*«bórrala, sí, por favor»*—; fue la única persona a la que no se le avisó. Sus **38
hallazgos están retenidos** y nada de esa entrevista se puede citar. El código lo respeta —los
archivos con `en-espera` en el nombre quedan fuera de la cosecha (`AGENTS.md`)— y las guías nuevas
llevan el consentimiento marcado «No se salta» porque *«se pidió 1 de 8 veces»* en la ronda 1. Es
un asunto de gobierno de datos vivo en un engagement de IA, y un revisor atento lo va a mirar.

### J · Higiene de credenciales

- `DESPLIEGUE.md:37-38`: **`AZURE_SPEECH_KEY` quedó visible en una captura de pantalla** y hay que
  regenerarla antes de producción. **Sigue pendiente.**
- `.env.local` está correctamente en `.gitignore` y **no** entra a git. Pero el repositorio vive en
  `OneDrive\Escritorio\APPS Github\Iberia`, o sea que el archivo con las claves —incluidas
  `SUPABASE_SECRET_KEY`, que bypasea RLS, y las dos de Anthropic— **se sincroniza a un OneDrive
  personal**. Material bajo NDA.
- La clave de servicio de Supabase se usa desde scripts locales para acuñar sesiones e inyectarlas
  como cookie en las verificaciones. Es una decisión razonada (*«una verificación obligatoria que
  depende de que alguien esté delante para teclear una clave es una verificación que se salta»*),
  pero concentra mucho poder en la máquina de una persona.

### K · Identidad y nombres que no cuadran

1. **Autor de git «Gabriel Rodriguez»** vs. **firmante «Gabriel Andrés Montiel Toro»** vs. **admin
   en producción «Gabriel Montiel Toro»**. Tres formas, y el repositorio no las reconcilia.
2. **«Boosty Digital»** (README, AGENTS, documentos al cliente) vs. **«Boosty International LLC»**
   (`app/login/page.tsx:36`, `app/informe/layout.tsx:49`). Dos entidades en la misma app, las dos
   rotuladas «Anthropic Partner».
3. El correo del admin por defecto en los scripts de verificación es
   **`gmontiel@spatiumgroup.com`** (`scripts/capturar-ui.mjs:39`, `capturar-canal.mjs:26`,
   `capturar-adiestramiento.mjs:33`, `probar-acceso.mjs:30`) — un **tercer** dominio, distinto de
   `@boostydigital.com` y de `@boosty.com` (que aparece en `scripts/subir-documentos.mjs`).

Para un formulario de registro con una casilla de razón social, esto hay que resolverlo antes.

### L · Bus factor 1, y la evidencia de equipo no está en git

21 de 21 commits de una sola cuenta. El equipo de delivery —Carlos Quintana, Jesús Planas, Ruth
Velázquez, «Boosty»— existe en el registro de horas, no en el historial. Un revisor que valide
capacidad de entrega mirando el repositorio ve a una persona.

### M · Sin trazabilidad de versiones

Sin tags, sin releases, sin CHANGELOG, y tres días de commits agrupados (11 y 16 de agosto, 31 de
agosto) para lo que la bitácora describe como nueve sesiones de trabajo. **No hay forma de datar
ningún hito de producto desde git.** La memoria del proyecto vive en `BITACORA.md` (48 KB),
`PENDIENTES.md` (42 KB) y `AGENTS.md` (50 KB) — que están notablemente bien llevados, pero no son
metadatos verificables.

### N · Cosas menores que igual conviene limpiar

- Hay un **PDF de 4 páginas llamado `--vista`** sin trackear en la raíz del repositorio: resto del
  bug de `generar-pdf.mjs` que tomaba la bandera como nombre de salida (`BITACORA.md:533-535`,
  corregido). Es el único archivo que `git status` reportaba al abrir esta sesión.
- `README.md:29-31` está desactualizado: dice que `ANTHROPIC_API_KEY` *«solo hace falta cuando se
  active la síntesis asistida del levantamiento»*, cosa que no existe. Hoy la clave es para las
  devoluciones de Ajito. Contradice a `AGENTS.md` y a `DESPLIEGUE.md:35`.
- `README.md:105` dice «RLS activo en las 7 tablas»; hoy son **31 tablas** *(en vivo)*.

---

## Resumen de una línea para el formulario

Programa de adopción de IA de cinco meses que **Boosty** ejecuta para **Industrias Iberia** desde
agosto de 2026, con tres cosas dentro: un **rollout de Claude Team a nombre del cliente** con
formaciones presenciales (**vivo** — la primera dictada el 26/8 con seis directivos), un
**levantamiento de 27 sesiones y 236 hallazgos** que produce el Documento de Arquitectura de IA
(**en curso**, sobre software que corre en local), y un **curso de nueve lecciones por teléfono
sobre `claude-opus-5`** para 200 trabajadores de planta (**construido y sin abrir**, por decisión
contractual: es Fase 2). El consumo de la Claude API sale hoy de la organización
**`e87efea8-d405-4d01-8486-3cf0a268a085`** —resuelta por API, no por el repositorio—, que es
**distinta** de la de la clave original y **cuyo titular hay que confirmar en la consola** antes
de enviar el registro.
