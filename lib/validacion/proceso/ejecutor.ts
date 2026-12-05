/**
 * El procesamiento de una sesión de validación grabada (fases 2 y 3), paso a paso y retomable:
 *
 *   en_cola → (une el audio por tramo y lo sube al bucket de trabajo; crea el trabajo de Azure) → transcribiendo
 *   → (Azure termina; se guardan las frases en la línea de tiempo de la sesión) → analizando
 *   → (la IA NUC-PRO-IA-05 arma la minuta y la propuesta) → listo   ·   sin_ia si la capacidad está apagada
 *   cualquier error → fallido (con lo que ya se hizo: reintentar con la transcripción hecha solo vuelve a analizar)
 *
 * Una invocación a la vez por sesión (`tomado_hasta`). Escribe con la clave de servicio SOLO en
 * `sgc.validacion_resultado` y en el bucket de trabajo; no toca el proceso ni el flujo: eso lo hace una persona, con
 * su sesión, al aceptar la propuesta.
 * Sin Next y con rutas relativas: lo carga la función de fondo de Netlify.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '../../database.types'
import { crearServicio } from '../../asistente/motor/servicio'
import { aContenido } from '../../plataforma/flujos'
import { armarBloques, borrarBloques, type Bloque } from './audio'
import { borrarTrabajo, crearTrabajo, estadoTrabajo, frasesDelTrabajo, type Frase } from './azure'
import { depurar, pedirPropuesta, type FlujoBase, type Medida } from './analisis'

export const CAPACIDAD_VALIDACION = 'NUC-PRO-IA-05'
const RESERVA_USD = 1.5
const CANDADO_MS = 4 * 60_000
const PENDIENTES = ['en_cola', 'transcribiendo', 'analizando'] as const

type Db = SupabaseClient<Database>
type Fila = Database['sgc']['Tables']['validacion_resultado']['Row']
export type Salida = 'listo' | 'sin_ia' | 'fallido' | 'sigue' | 'ocupado' | 'nada'

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ahoraMas = (ms: number) => new Date(Date.now() + ms).toISOString()

async function tomar(db: Db, sesion: string): Promise<Fila | null> {
  const { data } = await db.schema('sgc').from('validacion_resultado')
    .update({ tomado_hasta: ahoraMas(CANDADO_MS), actualizado_en: new Date().toISOString() })
    .eq('sesion_id', sesion).in('estado', [...PENDIENTES])
    .or(`tomado_hasta.is.null,tomado_hasta.lt.${new Date().toISOString()}`)
    .select('*').maybeSingle()
  return data
}

async function anotar(db: Db, sesion: string, cambios: Partial<Fila>): Promise<void> {
  const { error } = await db.schema('sgc').from('validacion_resultado')
    .update({ ...cambios, tomado_hasta: cambios.tomado_hasta === undefined ? ahoraMas(CANDADO_MS) : cambios.tomado_hasta, actualizado_en: new Date().toISOString() } as never)
    .eq('sesion_id', sesion)
  if (error) throw new Error(`No se pudo anotar el resultado: ${error.message}`)
}

/** Lo que la IA necesita leer, con la clave de servicio (el resultado solo lo leen quienes editan procesos). */
async function leerEntrada(db: Db, sesion: string) {
  const sgc = db.schema('sgc')
  const { data: s } = await sgc.from('validacion_sesion').select('proceso_ref, participantes, creado_por').eq('id', sesion).single()
  if (!s) throw new Error('La sesión no existe.')
  const ref = s.proceso_ref
  const [{ data: versiones }, { data: flujos }, { data: marcas }, { data: cargos }] = await Promise.all([
    sgc.from('proceso').select('id, version, estado, nombre, codigo_sgc, ficha').eq('ref', ref).is('escenario_id', null).order('version', { ascending: false }),
    sgc.from('flujo').select('id, clave, nombre, orden').eq('proceso_ref', ref).eq('activo', true).order('orden'),
    sgc.from('validacion_marca').select('t_ms, estado, nota, flujo_clave, paso_id').eq('sesion_id', sesion).order('t_ms'),
    db.schema('org').from('cargo').select('id, nombre').eq('activo', true).order('nombre').limit(2000),
  ])
  const v = versiones?.find((x) => x.estado === 'borrador' || x.estado === 'en_revision') ?? versiones?.find((x) => x.estado === 'vigente') ?? versiones?.[0]
  if (!v) throw new Error('El proceso no existe.')
  const ids = (flujos ?? []).map((f) => f.id)
  const { data: fvs } = ids.length
    ? await sgc.from('flujo_version').select('id, flujo_id, numero, estado, creado_por, contenido').in('flujo_id', ids).order('numero', { ascending: false })
    : { data: [] as { id: string; flujo_id: string; numero: number; estado: string; creado_por: string | null; contenido: Json }[] }
  // La versión de cada recorrido es la que la pestaña Flujo le mostraba a quien grabó (flujo.tsx · elegir).
  const base: FlujoBase[] = []
  for (const f of flujos ?? []) {
    const vs = (fvs ?? []).filter((x) => x.flujo_id === f.id)
    const e = vs.find((x) => x.estado === 'borrador' && x.creado_por === s.creado_por) ?? vs.find((x) => x.estado === 'vigente') ?? vs.find((x) => x.estado === 'en_revision') ?? vs.find((x) => x.estado === 'propuesta')
    if (e) base.push({ clave: f.clave, nombre: f.nombre ?? f.clave, version_id: e.id, numero: e.numero, estado: e.estado, contenido: aContenido(e.contenido) })
  }
  const participantes = (Array.isArray(s.participantes) ? s.participantes : []) as { nombre: string; cargo?: string; rol?: string }[]
  const dueno = participantes.find((p) => p.rol === 'dueno')
  return {
    ref,
    proceso: { nombre: v.nombre, codigo: v.codigo_sgc, dueno: dueno ? `${dueno.nombre}${dueno.cargo ? ` (${dueno.cargo})` : ''}` : null },
    version: { id: v.id, numero: v.version, estado: v.estado },
    ficha: (v.ficha ?? {}) as Record<string, unknown>,
    participantes,
    flujos: base,
    marcas: (marcas ?? []) as { t_ms: number; estado: string; nota: string | null; flujo_clave: string | null; paso_id: string | null }[],
    cargos: (cargos ?? []) as { id: string; nombre: string }[],
  }
}

function mensaje(e: unknown): string {
  return String((e as Error)?.message ?? e).replace(/^.*?ERROR:\s*/, '').slice(0, 1000)
}

/**
 * Avanza el procesamiento de una sesión todo lo que pueda hasta `limite` (ms de reloj). Devuelve `sigue` si quedó
 * esperando a Azure: quien lo llamó lo vuelve a lanzar (la función de fondo se relanza sola; el reloj de pg_cron, si
 * está, también).
 */
export async function procesarValidacion(sesion: string, limite: number, db: Db = crearServicio()): Promise<Salida> {
  const fila = await tomar(db, sesion)
  if (!fila) {
    const { data } = await db.schema('sgc').from('validacion_resultado').select('estado').eq('sesion_id', sesion).maybeSingle()
    return !data ? 'nada' : (PENDIENTES as readonly string[]).includes(data.estado) ? 'ocupado' : 'nada'
  }
  let estado = fila.estado
  let bloques = (fila.bloques ?? []) as unknown as Bloque[]
  let trabajo = fila.trabajo_stt
  let frases = (fila.transcripcion ?? null) as unknown as Frase[] | null
  try {
    for (;;) {
      if (estado === 'en_cola') {
        await anotar(db, sesion, { paso: 'Uniendo el audio de la sesión' })
        bloques = await armarBloques(db, sesion, (t) => anotar(db, sesion, { paso: t }))
        if (!bloques.length) {
          frases = []
          estado = 'analizando'
          await anotar(db, sesion, { estado, bloques: [] as never, transcripcion: [] as never, paso: 'La sesión no tiene audio: se analiza solo con las marcas' })
          continue
        }
        const { data: firmadas, error } = await db.storage.from('validaciones-trabajo').createSignedUrls(bloques.map((b) => b.ruta), 24 * 3600)
        if (error || !firmadas) throw new Error(`No se pudieron firmar los bloques: ${error?.message}`)
        trabajo = await crearTrabajo(firmadas.map((f) => f.signedUrl as string), `Iberia · validación ${sesion}`)
        estado = 'transcribiendo'
        await anotar(db, sesion, { estado, bloques: bloques as never, trabajo_stt: trabajo, paso: `Transcribiendo ${bloques.length} bloque(s) de audio (Azure, es-VE)` })
        continue
      }
      if (estado === 'transcribiendo') {
        if (!trabajo) { estado = 'en_cola'; continue }
        const e = await estadoTrabajo(trabajo)
        if (e.estado === 'Failed') throw new Error(`Azure no pudo transcribir: ${e.error ?? 'sin detalle'}`)
        if (e.estado !== 'Succeeded') {
          if (Date.now() + 25_000 > limite) { await anotar(db, sesion, { tomado_hasta: null }); return 'sigue' }
          await anotar(db, sesion, { paso: e.estado === 'Running' ? 'Transcribiendo (Azure está procesando el audio)' : 'Transcribiendo (en la cola de Azure)' })
          await dormir(15_000)
          continue
        }
        frases = await frasesDelTrabajo(trabajo, bloques)
        estado = 'analizando'
        await anotar(db, sesion, { estado, transcripcion: frases as never, paso: `Transcripción lista (${frases.length} frases). En cola para la IA` })
        await borrarBloques(db, bloques).catch(() => {})
        await borrarTrabajo(trabajo)
        continue
      }
      if (estado === 'analizando') {
        const entrada = await leerEntrada(db, sesion)
        const base = { proceso_version_id: entrada.version.id, version: entrada.version.numero, estado: entrada.version.estado, flujos: Object.fromEntries(entrada.flujos.map((f) => [f.clave, { version_id: f.version_id, numero: f.numero, estado: f.estado }])) }
        const perfil = fila.pedido_por
        const { data: reserva, error: eRes } = perfil
          ? await db.schema('ia').rpc('reservar_llamada_servicio', { p_perfil: perfil, p_capacidad: CAPACIDAD_VALIDACION, p_reserva_usd: RESERVA_USD })
          : { data: null, error: { message: 'Nadie pidió el procesamiento' } }
        if (eRes || !reserva) {
          const motivo = mensaje(eRes)
          await anotar(db, sesion, { estado: 'sin_ia', base: base as never, paso: null, error: `La transcripción está lista; la propuesta no se armó: ${motivo}`, tomado_hasta: null, terminado_en: new Date().toISOString() })
          return 'sin_ia'
        }
        await anotar(db, sesion, { paso: 'La IA está armando la minuta y la propuesta' })
        let medida: Medida | undefined
        try {
          const r = await pedirPropuesta({ ...entrada, frases: frases ?? [], cargos: entrada.cargos.map((c) => c.nombre) })
          medida = r.medida
          const propuesta = depurar(r.crudo, entrada.flujos, entrada.cargos)
          const cambios = propuesta.flujos.reduce((n, f) => n + f.cambios.length, 0) + propuesta.caracterizacion.length
          await db.schema('ia').rpc('registrar_llamada_servicio', {
            p_perfil: perfil!, p_reserva: reserva as string, p_capacidad: CAPACIDAD_VALIDACION, p_accion: 'respondio',
            p_resumen: `Propuesta de la validación grabada: ${cambios} cambio(s) y ${r.crudo.minuta?.acuerdos?.length ?? 0} acuerdo(s).`,
            p_evidencia: [{ sesion, frases: frases?.length ?? 0 }] as never,
            p_tokens_entrada: medida.tokensEntrada, p_tokens_salida: medida.tokensSalida, p_costo_usd: medida.costoUsd, p_latencia_ms: medida.latenciaMs, p_modelo: medida.modelo,
            p_objeto_tipo: 'proceso', p_objeto_id: entrada.ref,
          })
          await anotar(db, sesion, {
            estado: 'listo', paso: null, error: null, base: base as never, minuta: r.crudo.minuta as never, propuesta: propuesta as never,
            modelo: medida.modelo, costo_usd: medida.costoUsd, tomado_hasta: null, terminado_en: new Date().toISOString(),
          })
          return 'listo'
        } catch (x) {
          medida = medida ?? (x as { medida?: Medida }).medida
          await db.schema('ia').rpc('registrar_llamada_servicio', {
            p_perfil: perfil!, p_reserva: reserva as string, p_capacidad: CAPACIDAD_VALIDACION, p_accion: 'error', p_resumen: `La propuesta de la validación falló: ${mensaje(x)}`.slice(0, 500),
            p_evidencia: [{ sesion }] as never, p_tokens_entrada: medida?.tokensEntrada ?? 0, p_tokens_salida: medida?.tokensSalida ?? 0, p_costo_usd: medida?.costoUsd ?? 0, p_latencia_ms: medida?.latenciaMs ?? 0, p_modelo: medida?.modelo ?? 'ninguno',
          }).then(() => {}, () => {})
          throw x
        }
      }
      return 'nada'
    }
  } catch (x) {
    await anotar(db, sesion, { estado: 'fallido', paso: null, error: mensaje(x), intentos: (fila.intentos ?? 0) + 1, tomado_hasta: null, terminado_en: new Date().toISOString() }).catch(() => {})
    return 'fallido'
  }
}

/** Las sesiones con trabajo pendiente y sin nadie encima (para el reloj). */
export async function pendientes(db: Db = crearServicio()): Promise<string[]> {
  const { data } = await db.schema('sgc').from('validacion_resultado').select('sesion_id').in('estado', [...PENDIENTES])
    .or(`tomado_hasta.is.null,tomado_hasta.lt.${new Date().toISOString()}`).order('creado_en').limit(10)
  return (data ?? []).map((x) => x.sesion_id)
}
