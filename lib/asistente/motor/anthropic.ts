import type Anthropic from '@anthropic-ai/sdk'
import type { Bloque } from '../tipos'
import { BETAS_ANTHROPIC, crearAnthropic } from './servicio'
import { HERRAMIENTA_ARTEFACTO, HERRAMIENTA_LEER_ARTEFACTO, contextoDelTurno, listaDeArtefactos } from './instrucciones'
import { costoDe, sumarUso, usoVacio, type ContextoMotor, type Precio, type ResultadoMotor, type Uso, type Vuelta } from './contrato'
import { NOMBRES_DATOS, herramientaDatos, herramientasDeDatos } from './datos'
import { NOMBRES_MEMORIA, contextoMemoria, herramientaMemoria, herramientasDeMemoria } from './memoria'
import { HERRAMIENTA_PROPONER_TAREA, herramientaProponerTarea } from './tareas'

type Msg = Anthropic.Beta.BetaMessageParam
type Contenido = Anthropic.Beta.BetaContentBlockParam

const HABILIDADES = ['xlsx', 'docx', 'pptx', 'pdf'].map((skill_id) => ({ type: 'anthropic' as const, skill_id, version: 'latest' }))
const MAX_VUELTAS = 16
/** Lo más que la API monta en el contenedor en una petición. */
const MAX_MONTAJES = 16
const MAX_VUELTAS_INVESTIGACION = 60

type Paso = Extract<Bloque, { tipo: 'paso' }>

/** Lo que guarda un tramo para que el siguiente siga donde iba (investigación profunda). */
type EstadoAnthropic = {
  mensajes: Msg[]
  contenedor: string | null
  uso: Uso
  modeloServido: string
  primerTokenMs: number | null
  textos: string[]
  bloques: Bloque[]
  fuentes: [string, string][]
  generados: string[]
  pasos: Paso[]
  pensamiento: string
  vueltas: number
  cierre: boolean
}

const AVISO_CIERRE = '[Aviso del sistema: se acabó el presupuesto de esta investigación. No uses más búsquedas ni consultas: entrega ya el informe con lo que tienes y di qué quedó sin confirmar.]'

const TITULO_HERRAMIENTA: Record<string, { herramienta: Extract<Bloque, { tipo: 'paso' }>['herramienta']; titulo: string }> = {
  code_execution: { herramienta: 'codigo', titulo: 'Ejecutando código' },
  bash_code_execution: { herramienta: 'codigo', titulo: 'Ejecutando código' },
  text_editor_code_execution: { herramienta: 'codigo', titulo: 'Escribiendo un archivo de trabajo' },
  web_search: { herramienta: 'busqueda', titulo: 'Buscando en internet' },
  web_fetch: { herramienta: 'busqueda', titulo: 'Leyendo una página' },
  artefacto: { herramienta: 'html', titulo: 'Creando el artefacto' },
  leer_artefacto: { herramienta: 'html', titulo: 'Leyendo el artefacto' },
  consultar_tabla: { herramienta: 'datos', titulo: 'Consultando la plataforma' },
  microsoft_correo: { herramienta: 'datos', titulo: 'Leyendo tu correo' },
  microsoft_calendario: { herramienta: 'datos', titulo: 'Revisando tu calendario' },
  microsoft_archivos: { herramienta: 'datos', titulo: 'Buscando en OneDrive y SharePoint' },
  microsoft_teams: { herramienta: 'datos', titulo: 'Leyendo Teams' },
  consultar_metrica: { herramienta: 'datos', titulo: 'Consultando una métrica' },
  buscar_documentos: { herramienta: 'datos', titulo: 'Buscando en los documentos' },
  recordar: { herramienta: 'otra', titulo: 'Guardando en tu memoria' },
  olvidar: { herramienta: 'otra', titulo: 'Olvidando un recuerdo' },
  proponer_tarea: { herramienta: 'otra', titulo: 'Proponiendo una tarea programada' },
}

/**
 * La caché de 1 hora (PEN-15515, 2-dic-2026): la gente escribe cada 5 a 20 minutos y la de 5 minutos vencía entre
 * mensaje y mensaje. Va solo en lo que no cambia de un mensaje al siguiente —el `system` y el final del historial—;
 * el resto del turno (el contexto que crece con cada vuelta) sigue en la de 5 minutos: escribir todo a 1 hora costaba
 * más de lo que ahorraba (medido sobre producción). Lo de 1 hora va siempre antes que lo de 5 minutos, como pide la API.
 */
const CACHE_LARGA = { type: 'ephemeral' as const, ttl: '1h' as const }

/**
 * El historial como texto: sin bloques de pensamiento de turnos anteriores (se pueden quitar todos sin romper nada).
 * Cada mensaje se escribe siempre igual (un solo bloque de texto), para que el historial de este turno sea, byte a
 * byte, el comienzo del historial del siguiente: así se lee de la caché en vez de volver a escribirse.
 */
export function historialAnthropic(ctx: ContextoMotor): Msg[] {
  const msgs: Msg[] = []
  for (const h of ctx.historial) {
    let texto = h.texto.trim()
    if (h.adjuntos.length) texto += `\n\n[Adjuntó: ${h.adjuntos.join(', ')}]`
    if (h.generados.length) texto += `\n\n[Archivos generados: ${h.generados.join(', ')}]`
    if (!texto.trim()) continue
    const rol = h.rol === 'usuario' ? 'user' : 'assistant'
    // Dos mensajes seguidos del mismo rol (un turno que falló sin respuesta) se juntan: la API los juntaría igual.
    const previo = msgs.at(-1)
    if (previo && previo.role === rol) (previo.content as Anthropic.Beta.BetaTextBlockParam[])[0].text += `\n\n${texto}`
    else msgs.push({ role: rol, content: [{ type: 'text', text: texto }] })
  }
  // La API pide que el primero sea del usuario.
  while (msgs.length && msgs[0].role !== 'user') msgs.shift()
  return msgs
}

/** Marca el final del historial con la caché de 1 hora: el turno siguiente lo encuentra y solo paga lo nuevo. */
function marcarFinDelHistorial(historial: Msg[]): Msg[] {
  const ultimo = historial.at(-1)
  if (!ultimo || !Array.isArray(ultimo.content)) return historial
  const bloques = ultimo.content as Anthropic.Beta.BetaTextBlockParam[]
  bloques[bloques.length - 1] = { ...bloques[bloques.length - 1], cache_control: CACHE_LARGA }
  return historial
}

/** El mensaje de este turno: el contexto, los adjuntos montados en el contenedor (y a la vista si son imagen o PDF chico) y el texto. */
async function mensajeActual(ctx: ContextoMotor): Promise<Contenido[]> {
  const partes: Contenido[] = []
  // Primero los adjuntos de este mensaje, después los del proyecto y, con un contenedor nuevo, los que el chat ya
  // tenía (los más recientes primero). La API no monta más de MAX_MONTAJES por petición: «Cannot add more than 16
  // files to a session at once» tumbaba el turno entero (PEN-15515: el chat de María tiene 26 archivos y, al vencer su
  // contenedor, cada mensaje habría fallado). Lo que no cabe se le dice al modelo, que puede pedir que lo adjunten.
  const montar = new Map([...ctx.adjuntos, ...ctx.archivosFijos].map((a) => [a.id, a]))
  if (!ctx.contenedorVigente) for (const a of [...ctx.archivosDelChat].reverse()) if (!montar.has(a.id)) montar.set(a.id, a)
  const fuera = [...montar.values()].slice(MAX_MONTAJES)
  for (const a of fuera) montar.delete(a.id)
  for (const a of montar.values()) {
    const fileId = await ctx.asegurarEnAnthropic(a)
    partes.push({ type: 'container_upload', file_id: fileId })
  }
  for (const a of ctx.adjuntos) {
    const fileId = await ctx.asegurarEnAnthropic(a)
    if (/^image\/(png|jpe?g|webp|gif)$/.test(a.mime)) partes.push({ type: 'image', source: { type: 'file', file_id: fileId } })
    else if (a.mime === 'application/pdf' && a.bytes <= 8 * 1024 * 1024) partes.push({ type: 'document', source: { type: 'file', file_id: fileId }, title: a.nombre })
  }
  const lista =
    (ctx.adjuntos.length ? `\n[Adjuntos de este mensaje, ya en tu entorno de código: ${ctx.adjuntos.map((a) => a.nombre).join(', ')}]` : '') +
    (ctx.archivosFijos.length ? `\n[Archivos de referencia del proyecto, en tu entorno de código: ${ctx.archivosFijos.map((a) => a.nombre).join(', ')}]` : '') +
    (fuera.length ? `\n[No se montaron en tu entorno (límite de ${MAX_MONTAJES} por mensaje): ${fuera.map((a) => a.nombre).join(', ')}. Si los necesitas, pídele al usuario que los adjunte de nuevo.]` : '')
  partes.push({ type: 'text', text: `${contextoDelTurno()}${lista}${listaDeArtefactos(ctx.artefactos)}${contextoMemoria(ctx.memoria)}${ctx.recuerdo ?? ''}\n\n${ctx.texto}` })
  return partes
}

type Iteracion = {
  type?: string
  model?: string | null
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
  cache_creation?: { ephemeral_1h_input_tokens?: number } | null
}

/**
 * Lo cobrado en una llamada (PEN-15515, Fase 2 · Etapa 0). Con `usage.iterations` —llega con el respaldo de modelo
 * y con la compactación— se suma paso por paso, cada uno al precio de su modelo: con compactación el `usage` de arriba
 * NO incluye el resumen, y con el respaldo un paso lo puede haber servido otro modelo. Sin iteraciones, el de arriba.
 * Medido el 3-dic-2026 con los betas del motor: sin compactación ni respaldo, las dos cuentas dan lo mismo.
 */
export function cobradoDe(u: Anthropic.Beta.BetaUsage, modelo: string, precioDe: (modelo: string) => Precio) {
  const busquedas = u.server_tool_use?.web_search_requests ?? 0
  const its = (u as unknown as { iterations?: Iteracion[] | null }).iterations
  if (!Array.isArray(its) || !its.length) {
    const p = { entrada: u.input_tokens, salida: u.output_tokens, cacheLee: u.cache_read_input_tokens ?? 0, cacheEscribe: u.cache_creation_input_tokens ?? 0, busquedas }
    const unaHora = u.cache_creation?.ephemeral_1h_input_tokens ?? 0
    return { ...p, unaHora, costoUsd: costoDe(precioDe(modelo), { ...p, cacheEscribe1h: unaHora }), pasos: 1, compactaciones: 0, iteraciones: null }
  }
  const t = { entrada: 0, salida: 0, cacheLee: 0, cacheEscribe: 0, busquedas, unaHora: 0, costoUsd: busquedas * 0.01 }
  for (const it of its) {
    const p = { entrada: it.input_tokens ?? 0, salida: it.output_tokens ?? 0, cacheLee: it.cache_read_input_tokens ?? 0, cacheEscribe: it.cache_creation_input_tokens ?? 0, busquedas: 0 }
    const unaHora = it.cache_creation?.ephemeral_1h_input_tokens ?? 0
    t.entrada += p.entrada
    t.salida += p.salida
    t.cacheLee += p.cacheLee
    t.cacheEscribe += p.cacheEscribe
    t.unaHora += unaHora
    t.costoUsd += costoDe(precioDe(it.model || modelo), { ...p, cacheEscribe1h: unaHora })
  }
  return { ...t, pasos: its.length, compactaciones: its.filter((x) => x.type === 'compaction').length, iteraciones: its as unknown[] }
}

/** Los archivos que dejó la ejecución de código en un bloque de resultado. */
function archivosDe(bloque: unknown, ids: Set<string>) {
  const recorrer = (x: unknown) => {
    if (!x || typeof x !== 'object') return
    if (Array.isArray(x)) return x.forEach(recorrer)
    const o = x as Record<string, unknown>
    if (typeof o.file_id === 'string' && o.type !== 'container_upload') ids.add(o.file_id)
    Object.values(o).forEach(recorrer)
  }
  recorrer(bloque)
}

export async function ejecutarAnthropic(ctx: ContextoMotor, precioDe: (modelo: string) => Precio): Promise<ResultadoMotor> {
  const cliente = crearAnthropic()
  const previo = (ctx.reanudar ?? null) as EstadoAnthropic | null
  const mensajes: Msg[] = previo ? previo.mensajes : [...marcarFinDelHistorial(historialAnthropic(ctx)), { role: 'user', content: await mensajeActual(ctx) }]
  let contenedor = previo ? previo.contenedor : ctx.contenedorVigente ? ctx.contenedorId : null
  let uso: Uso = previo?.uso ?? usoVacio()
  let modeloServido = previo?.modeloServido ?? ctx.modelo
  let primerTokenMs: number | null = previo?.primerTokenMs ?? null
  const inicio = Date.now()
  const textos: string[] = previo?.textos ?? []
  const bloques: Bloque[] = previo?.bloques ?? []
  const fuentes = new Map<string, string>(previo?.fuentes ?? [])
  const generados = new Set<string>(previo?.generados ?? [])
  const pasos = new Map<string, Paso>((previo?.pasos ?? []).map((x) => [x.id, x]))
  let pensamiento = previo?.pensamiento ?? ''
  const investigacion = ctx.modo === 'investigacion'
  const maxVueltas = investigacion ? MAX_VUELTAS_INVESTIGACION : MAX_VUELTAS
  let vuelta = previo?.vueltas ?? 0
  let cierre = previo?.cierre ?? false

  const marcarPrimero = () => {
    if (primerTokenMs === null) primerTokenMs = Date.now() - inicio
  }

  // Se acabó el tramo de la función de fondo: se guarda todo y sigue en otro (la persona no ve el corte).
  const seguirEnOtroTramo = (): ResultadoMotor => {
    const continuacion: EstadoAnthropic = {
      mensajes,
      contenedor,
      uso,
      modeloServido,
      primerTokenMs,
      textos,
      bloques,
      fuentes: [...fuentes],
      generados: [...generados],
      pasos: [...pasos.values()],
      pensamiento,
      vueltas: vuelta,
      cierre,
    }
    return { texto: '', bloques: [], uso: usoVacio(), contenedorId: contenedor, modeloServido, primerTokenMs, estado: 'continuar', continuacion }
  }

  try {
    for (; vuelta < maxVueltas; vuelta++) {
      if (ctx.limiteMs && Date.now() - inicio > ctx.limiteMs) return seguirEnOtroTramo()
      // El tope de la investigación es duro: pasado, se cierra con lo que hay.
      if (ctx.topeUsd !== null && uso.costoUsd >= ctx.topeUsd) {
        textos.push('_(Se alcanzó el tope de gasto de esta investigación; el resultado llega hasta aquí.)_')
        break
      }
      // La vuelta se corta si la persona detiene o si el tramo llega a su corte duro (`corteDuroMs`).
      const corte = new AbortController()
      const inicioVuelta = Date.now()
      let cortadoPorTiempo = false
      const alDetener = () => corte.abort()
      ctx.senal.addEventListener('abort', alDetener)
      if (ctx.senal.aborted) corte.abort()
      const reloj =
        ctx.corteDuroMs !== null
          ? setTimeout(() => {
              cortadoPorTiempo = true
              corte.abort()
            }, Math.max(0, inicio + ctx.corteDuroMs - Date.now()))
          : undefined
      const stream = cliente.beta.messages.stream(
        {
          model: ctx.modelo,
          max_tokens: 64000,
          betas: [...BETAS_ANTHROPIC],
          fallbacks: 'default',
          thinking: { type: 'adaptive', display: 'summarized' },
          output_config: { effort: ctx.esfuerzo },
          container: {
            ...(contenedor ? { id: contenedor } : {}),
            skills: [...HABILIDADES, ...ctx.habilidades.map((skill_id) => ({ type: 'custom' as const, skill_id, version: 'latest' }))],
          },
          system: [{ type: 'text', text: ctx.sistema, cache_control: CACHE_LARGA }],
          tools: [
            { type: 'code_execution_20260521', name: 'code_execution' },
            { type: 'web_search_20250305', name: 'web_search', max_uses: investigacion ? 20 : 5 },
            { ...HERRAMIENTA_ARTEFACTO, eager_input_streaming: true } as Anthropic.Beta.BetaTool,
            HERRAMIENTA_LEER_ARTEFACTO as Anthropic.Beta.BetaTool,
            ...(ctx.datos ? herramientasDeDatos(ctx.datos) : []).map((h) => h as Anthropic.Beta.BetaTool),
            ...herramientasDeMemoria(ctx.memoria).map((h) => h as Anthropic.Beta.BetaTool),
            ...(ctx.puedeProgramar ? [HERRAMIENTA_PROPONER_TAREA as Anthropic.Beta.BetaTool] : []),
          ],
          cache_control: { type: 'ephemeral' },
          messages: mensajes,
        },
        { signal: corte.signal }
      )

      // Lo que esta vuelta va mostrando en pantalla, por si hay que deshacerlo (corte por tiempo).
      const emitido = { texto: 0, pensamiento: 0, pasos: [] as string[], salida: 0 }
      let entradaVista: (Pick<Uso, 'entrada' | 'cacheLee' | 'cacheEscribe'> & { cacheEscribe1h: number }) | null = null
      stream.on('streamEvent', (ev) => {
        if (ev.type === 'message_start') {
          const u = ev.message.usage
          entradaVista = { entrada: u.input_tokens, cacheLee: u.cache_read_input_tokens ?? 0, cacheEscribe: u.cache_creation_input_tokens ?? 0, cacheEscribe1h: u.cache_creation?.ephemeral_1h_input_tokens ?? 0 }
        } else if (ev.type === 'content_block_start') {
          const b = ev.content_block as { type: string; id?: string; name?: string }
          if ((b.type === 'server_tool_use' || b.type === 'tool_use') && b.id) {
            const t = TITULO_HERRAMIENTA[b.name ?? ''] ?? { herramienta: 'otra' as const, titulo: 'Trabajando' }
            const paso = { tipo: 'paso' as const, id: b.id, herramienta: t.herramienta, titulo: t.titulo, estado: 'corriendo' as const }
            pasos.set(b.id, paso)
            emitido.pasos.push(b.id)
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
            marcarPrimero()
          }
        } else if (ev.type === 'content_block_delta') {
          if (ev.delta.type === 'text_delta') {
            marcarPrimero()
            emitido.texto += ev.delta.text.length
            emitido.salida += ev.delta.text.length
            ctx.emitir({ t: 'texto', turno: ctx.turno, d: ev.delta.text })
          } else if (ev.delta.type === 'thinking_delta') {
            marcarPrimero()
            emitido.pensamiento += ev.delta.thinking.length
            emitido.salida += ev.delta.thinking.length
            ctx.emitir({ t: 'pensamiento', turno: ctx.turno, d: ev.delta.thinking })
          } else if (ev.delta.type === 'input_json_delta') {
            emitido.salida += ev.delta.partial_json.length
          }
        }
      })

      let final: Anthropic.Beta.BetaMessage
      try {
        final = await stream.finalMessage()
      } catch (e) {
        if (!cortadoPorTiempo || ctx.senal.aborted) throw e
        // Corte por tiempo a mitad de la vuelta (1-dic-2026): Netlify mata la función a los 15 min y la
        // vuelta que arrancó antes del tramo seguía corriendo. Se deshace lo que la vuelta mostró, se anota lo
        // que ya se cobró (la entrada exacta de `message_start`; la salida, estimada por los caracteres) y la
        // misma vuelta se repite en el tramo siguiente, con la caché caliente. La persona no ve el corte.
        for (const id of emitido.pasos) pasos.delete(id)
        ctx.emitir({ t: 'retroceder', turno: ctx.turno, texto: emitido.texto, pensamiento: emitido.pensamiento, pasos: emitido.pasos })
        const vista = entradaVista as (Pick<Uso, 'entrada' | 'cacheLee' | 'cacheEscribe'> & { cacheEscribe1h: number }) | null
        const parcial = { entrada: vista?.entrada ?? 0, cacheLee: vista?.cacheLee ?? 0, cacheEscribe: vista?.cacheEscribe ?? 0, salida: Math.ceil(emitido.salida / 3), busquedas: 0 }
        const unaHora = vista?.cacheEscribe1h ?? 0
        const costoCortada = costoDe(precioDe(modeloServido), { ...parcial, cacheEscribe1h: unaHora })
        uso = sumarUso(uso, { ...parcial, costoUsd: costoCortada })
        ctx.anotarUso?.(uso)
        ctx.anotarVuelta?.({
          n: vuelta + 1, modelo: modeloServido, parada: 'corte_por_tiempo', entrada: parcial.entrada, cacheLee: parcial.cacheLee,
          cacheEscribe5m: Math.max(0, parcial.cacheEscribe - unaHora), cacheEscribe1h: unaHora, salida: parcial.salida, razonamiento: null,
          codigo: 0, busquedas: 0, pasos: 0, compactaciones: 0, iteraciones: null, ms: Date.now() - inicioVuelta, costoUsd: costoCortada, cortada: true,
        })
        return seguirEnOtroTramo()
      } finally {
        clearTimeout(reloj)
        ctx.senal.removeEventListener('abort', alDetener)
      }
      modeloServido = final.model ?? modeloServido
      contenedor = final.container?.id ?? contenedor
      const u = final.usage
      const c = cobradoDe(u, modeloServido, precioDe)
      uso = sumarUso(uso, { entrada: c.entrada, salida: c.salida, cacheLee: c.cacheLee, cacheEscribe: c.cacheEscribe, busquedas: c.busquedas, costoUsd: c.costoUsd })
      ctx.anotarUso?.(uso)
      const vueltaAnotada: Vuelta = {
        n: vuelta + 1, modelo: modeloServido, parada: final.stop_reason ?? null, entrada: c.entrada, cacheLee: c.cacheLee,
        cacheEscribe5m: Math.max(0, c.cacheEscribe - c.unaHora), cacheEscribe1h: c.unaHora, salida: c.salida,
        razonamiento: (u as unknown as { output_tokens_details?: { thinking_tokens?: number } }).output_tokens_details?.thinking_tokens ?? null,
        codigo: final.content.filter((b) => b.type === 'server_tool_use' && /code_execution/.test((b as { name?: string }).name ?? '')).length,
        busquedas: c.busquedas, pasos: c.pasos, compactaciones: c.compactaciones, iteraciones: c.iteraciones,
        ms: Date.now() - inicioVuelta, costoUsd: c.costoUsd, cortada: false,
      }
      ctx.anotarVuelta?.(vueltaAnotada)

      const resultadosHtml: Anthropic.Beta.BetaToolResultBlockParam[] = []
      // Lo que una herramienta trajo a mitad del turno (un Excel de OneDrive) se monta en el contenedor con los resultados.
      const montajes: Contenido[] = []
      for (const b of final.content) {
        if (b.type === 'text') {
          if (b.text.trim()) textos.push(b.text.trim())
        } else if (b.type === 'thinking') {
          if (b.thinking?.trim()) pensamiento += (pensamiento ? '\n\n' : '') + b.thinking.trim()
        } else if (b.type === 'web_search_tool_result') {
          const contenido = (b as { content: unknown }).content
          if (Array.isArray(contenido)) for (const r of contenido as { url?: string; title?: string }[]) if (r.url) fuentes.set(r.url, r.title ?? r.url)
          const paso = pasos.get((b as { tool_use_id: string }).tool_use_id)
          if (paso) {
            paso.estado = 'listo'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
        } else if (b.type.endsWith('_tool_result')) {
          archivosDe(b, generados)
          const id = (b as { tool_use_id?: string }).tool_use_id
          const paso = id ? pasos.get(id) : undefined
          if (paso) {
            const err = JSON.stringify(b).includes('_error"')
            paso.estado = err ? 'error' : 'listo'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
        } else if (b.type === 'tool_use' && NOMBRES_MEMORIA.has(b.name) && ctx.memoria) {
          const paso = pasos.get(b.id)
          const r = await herramientaMemoria(ctx.memoria, b.name, b.input)
          if (r.bloque) {
            bloques.push(r.bloque)
            ctx.emitir({ t: 'bloque', turno: ctx.turno, bloque: r.bloque })
          }
          if (paso) {
            paso.herramienta = 'otra'
            paso.titulo = r.titulo
            paso.estado = r.error ? 'error' : 'listo'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
          resultadosHtml.push({ type: 'tool_result', tool_use_id: b.id, content: r.texto, ...(r.error ? { is_error: true } : {}) })
        } else if (b.type === 'tool_use' && NOMBRES_DATOS.has(b.name) && ctx.datos) {
          const paso = pasos.get(b.id)
          const r = await herramientaDatos(ctx.datos, b.name, b.input)
          if (r.montar) {
            const a = await ctx.archivoPorId(r.montar)
            if (a) {
              montajes.push({ type: 'container_upload', file_id: await ctx.asegurarEnAnthropic(a) })
              ctx.archivosDelChat.push(a)
            }
          }
          if (paso) {
            paso.herramienta = 'datos'
            paso.titulo = r.titulo
            paso.estado = r.error ? 'error' : 'listo'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
          resultadosHtml.push({ type: 'tool_result', tool_use_id: b.id, content: r.texto, ...(r.error ? { is_error: true } : {}) })
        } else if (b.type === 'tool_use' && b.name === 'proponer_tarea' && ctx.puedeProgramar) {
          const paso = pasos.get(b.id)
          const r = await herramientaProponerTarea(b.input)
          if (r.bloque) {
            bloques.push(r.bloque)
            ctx.emitir({ t: 'bloque', turno: ctx.turno, bloque: r.bloque })
          }
          if (paso) {
            paso.estado = r.error ? 'error' : 'listo'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
          resultadosHtml.push({ type: 'tool_result', tool_use_id: b.id, content: r.texto, ...(r.error ? { is_error: true } : {}) })
        } else if (b.type === 'tool_use' && (b.name === 'artefacto' || b.name === 'leer_artefacto')) {
          const paso = pasos.get(b.id)
          const r = await herramientaArtefacto(ctx, b.name, b.input)
          if (r.bloque) {
            bloques.push(r.bloque)
            ctx.emitir({ t: 'bloque', turno: ctx.turno, bloque: r.bloque })
            if (paso) paso.titulo = `${r.bloque.version > 1 ? 'Actualizó' : 'Creó'} «${r.bloque.titulo}»`
          }
          if (paso) {
            paso.estado = r.error ? 'error' : 'listo'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
          resultadosHtml.push({ type: 'tool_result', tool_use_id: b.id, content: r.texto, ...(r.error ? { is_error: true } : {}) })
        } else if (b.type === 'tool_use') {
          // Una herramienta que no existe o que no está encendida para esta persona (2-dic-2026, PEN-15515): sin
          // respuesta, el turno terminaba en «Sin respuesta» con lo cobrado. Se le dice al modelo y sigue con las suyas.
          const paso = pasos.get(b.id)
          if (paso) {
            paso.estado = 'error'
            ctx.emitir({ t: 'paso', turno: ctx.turno, paso })
          }
          resultadosHtml.push({
            type: 'tool_result',
            tool_use_id: b.id,
            content: `La herramienta «${b.name}» no está disponible. Sigue con las que tienes: las habilidades y los archivos se leen con la ejecución de código.`,
            is_error: true,
          })
        }
      }

      if (final.stop_reason === 'tool_use' && resultadosHtml.length) {
        mensajes.push({ role: 'assistant', content: final.content as Contenido[] })
        // A los 80 % del tope de la investigación se le pide que cierre (una vez).
        const avisar = !cierre && ctx.topeUsd !== null && uso.costoUsd >= ctx.topeUsd * 0.8
        if (avisar) cierre = true
        mensajes.push({ role: 'user', content: [...resultadosHtml, ...montajes, ...(avisar ? [{ type: 'text' as const, text: AVISO_CIERRE }] : [])] })
        continue
      }
      if (final.stop_reason === 'pause_turn') {
        mensajes.push({ role: 'assistant', content: final.content as Contenido[] })
        continue
      }
      if (final.stop_reason === 'refusal') {
        textos.push('No puedo ayudar con esa petición. Si crees que es un error, reformúlala o escríbele a la administración de la plataforma.')
      } else if (final.stop_reason === 'max_tokens') {
        textos.push('_(La respuesta se cortó por largo. Pídeme que continúe.)_')
      }
      break
    }

    // Los archivos que dejó el código, a Storage.
    for (const id of generados) {
      const a = await ctx.guardarGenerado(id)
      if (a) {
        bloques.push(a)
        ctx.emitir({ t: 'bloque', turno: ctx.turno, bloque: a })
      }
    }
    for (const [url, titulo] of fuentes) bloques.push({ tipo: 'fuente', url, titulo })
    if (pensamiento) bloques.unshift({ tipo: 'pensamiento', texto: pensamiento.slice(0, 20000) })
    bloques.unshift(...pasos.values())
    return { texto: textos.join('\n\n'), bloques, uso, contenedorId: contenedor, modeloServido, primerTokenMs, estado: 'listo' }
  } catch (e) {
    const detenido = ctx.senal.aborted
    bloques.unshift(...pasos.values())
    return {
      texto: textos.join('\n\n'),
      bloques,
      uso,
      contenedorId: contenedor,
      modeloServido,
      primerTokenMs,
      estado: detenido ? 'detenido' : 'fallido',
      error: detenido ? undefined : mensajeDeError(e),
    }
  }
}

/** Ejecuta las herramientas de artefactos (iguales para los dos motores). */
export async function herramientaArtefacto(
  ctx: ContextoMotor,
  nombre: string,
  entrada: unknown
): Promise<{ texto: string; error?: boolean; bloque?: Extract<Bloque, { tipo: 'artefacto' }> }> {
  const e = (entrada ?? {}) as { artefacto_id?: unknown; titulo?: unknown; tipo?: unknown; contenido?: unknown }
  const conocido = (id: unknown) => (typeof id === 'string' && ctx.artefactos.some((a) => a.grupo === id) ? id : null)
  if (nombre === 'leer_artefacto') {
    const grupo = conocido(e.artefacto_id)
    if (!grupo) return { texto: 'Ese artefacto no existe en este chat.', error: true }
    const contenido = await ctx.leerArtefacto(grupo)
    return contenido === null ? { texto: 'No se pudo leer el artefacto.', error: true } : { texto: contenido.slice(0, 180000) }
  }
  const clase = e.tipo === 'documento' || e.tipo === 'svg' ? e.tipo : 'html'
  if (typeof e.titulo !== 'string' || typeof e.contenido !== 'string' || e.contenido.trim().length < 10) {
    return { texto: 'Faltan el título o el contenido completo (o vino cortado). Vuelve a intentarlo con el contenido entero.', error: true }
  }
  try {
    const grupo = conocido(e.artefacto_id)
    const bloque = await ctx.publicarArtefacto({ grupo, titulo: e.titulo.slice(0, 200), clase, contenido: e.contenido })
    const previo = ctx.artefactos.find((a) => a.grupo === bloque.grupo)
    if (previo) previo.version = bloque.version
    else ctx.artefactos.push({ grupo: bloque.grupo, titulo: bloque.titulo, clase, version: bloque.version })
    return { texto: `Listo: «${bloque.titulo}», versión ${bloque.version} (id ${bloque.grupo}). El usuario ya lo ve en el panel.`, bloque }
  } catch (err) {
    return { texto: `No se pudo guardar: ${err instanceof Error ? err.message : 'error'}`, error: true }
  }
}

export function mensajeDeError(e: unknown): string {
  const err = e as { status?: number; message?: string; name?: string }
  if (err?.status === 401) return 'La clave del proveedor de IA no autentica.'
  if (err?.status === 429) return 'El proveedor de IA está saturado. Intenta de nuevo en un momento.'
  if (err?.status === 529 || (err?.status ?? 0) >= 500) return 'El proveedor de IA no respondió. Intenta de nuevo.'
  if (err?.status === 400) return `El proveedor rechazó la petición: ${(err.message ?? '').slice(0, 300)}`
  return `No se pudo completar la respuesta${err?.message ? `: ${err.message.slice(0, 300)}` : '.'}`
}
