/**
 * El flujo del proceso (migración 20261129150000_flujo_proceso), con sesiones reales contra el proyecto de PRUEBAS:
 *
 *   node --env-file=.env.local scripts/plataforma/procesos/probar-flujos.mjs
 *
 * Autor: admin.pruebas; aprobador: admin.iberia.pruebas (otro administrador); sin permiso: canal.pruebas (Personal de
 * planta); lector: lector.pruebas. Trabaja sobre un flujo de prueba propio (copia de uno cargado) y lo borra al final.
 * Comprueba: sin permiso no se lee; nadie escribe directo (ni la tabla ni la publicación); guardar abre un borrador como
 * versión nueva sin tocar la propuesta; el borrador ajeno no se ve ni se pisa; lo mal formado no entra; al enviar, el
 * autor no aprueba lo suyo y a otra persona le sale en la bandeja; aprobar publica la versión (y sus proyecciones y la
 * línea de tiempo del proceso); una segunda aprobación deja la anterior «reemplazada» en Versiones; devolver regresa al
 * borrador.
 */
import { createClient } from '@supabase/supabase-js'

const URL_SUPA = process.env.SUPABASE_PRUEBAS_URL
const PUB = process.env.SUPABASE_PRUEBAS_PUBLISHABLE_KEY
if (!URL_SUPA || URL_SUPA === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error('Faltan las SUPABASE_PRUEBAS_* (o apuntan a producción)')
const admin = createClient(URL_SUPA, process.env.SUPABASE_PRUEBAS_SECRET_KEY, { auth: { persistSession: false } })

let fallos = 0
let total = 0
const ok = (c, t) => { total++; console.log(`${c ? '✓' : '✖'} ${t}`); if (!c) fallos++ }
const datos = ({ data, error }) => { if (error) throw new Error(error.message); return data }

async function cliente(email) {
  const anon = createClient(URL_SUPA, PUB, { auth: { persistSession: false } })
  const { data: e, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw new Error(`${email}: ${error.message}`)
  const { data } = await anon.auth.verifyOtp({ token_hash: e.properties.hashed_token, type: 'magiclink' })
  const c = createClient(URL_SUPA, PUB, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${data.session.access_token}` } } })
  return { c, id: data.user.id, sgc: c.schema('sgc'), flujo: c.schema('flujo') }
}

const autor = await cliente('admin.pruebas@plataforma.local')
const aprobador = await cliente('admin.iberia.pruebas@plataforma.local')
const planta = await cliente('canal.pruebas@plataforma.local')
const lector = await cliente('lector.pruebas@plataforma.local')

// Un flujo de prueba propio: la copia de una propuesta cargada (con decisión), en su mismo proceso.
const [base] = datos(await admin.schema('sgc').from('flujo_version').select('id, contenido, origen, fuentes, flujo(proceso_ref)').eq('estado', 'propuesta').eq('origen', 'visio').limit(1))
if (!base) throw new Error('No hay propuestas cargadas: corre antes cargar-flujos.mjs')
const proceso = base.flujo.proceso_ref
const CLAVE = `prueba-${Date.now()}`
const f = datos(await admin.schema('sgc').from('flujo').insert({ proceso_ref: proceso, clave: CLAVE, nombre: 'Flujo de prueba (probar-flujos)', orden: 99 }).select('id').single())
const prop = datos(await admin.schema('sgc').from('flujo_version').insert({ flujo_id: f.id, numero: 1, estado: 'propuesta', contenido: base.contenido, origen: base.origen, fuentes: base.fuentes, nota: 'prueba' }).select('id').single())
const leer = async (estado) => datos(await admin.schema('sgc').from('flujo_version').select('id, numero, estado, creado_por, contenido, reemplazada_en, vigente_desde').eq('flujo_id', f.id).eq('estado', estado))
const solicitudes = []

try {
  // 1 · Sin permiso no se lee.
  {
    const a = datos(await planta.sgc.from('flujo_version').select('id').eq('flujo_id', f.id))
    const b = datos(await planta.sgc.from('flujo').select('id').eq('id', f.id))
    const c = datos(await planta.sgc.from('flujo_actividad').select('nodo_id').limit(5))
    const cg = await planta.sgc.rpc('cargos_para_flujo')
    ok(!a.length && !b.length && !c.length && !(cg.data ?? []).length, 'sin «Procesos» (Personal de planta) no lee flujos, versiones, actividades ni el catálogo del selector')
    const d = datos(await lector.sgc.from('flujo_version').select('id').eq('flujo_id', f.id))
    ok(d.length === 1, `con «Procesos» · ver (lector) sí lee la propuesta (${d.length})`)
  }

  // 2 · Nadie escribe directo.
  {
    const ins = await autor.sgc.from('flujo_version').insert({ flujo_id: f.id, numero: 50, estado: 'vigente', contenido: base.contenido, origen: 'manual' }).select('id')
    ok(!!ins.error, `la API no inserta una versión (${ins.error?.code ?? 'sin error'})`)
    const up = await autor.sgc.from('flujo_version').update({ estado: 'vigente' }).eq('id', prop.id).select('id')
    ok(!(up.data ?? []).length && (await leer('propuesta')).length === 1, 'la API no cambia el estado de una versión (la propuesta sigue propuesta)')
    const pub = await autor.sgc.rpc('publicar_flujo_version', { p_id: prop.id })
    ok(!!pub.error, `la publicación no se llama desde la sesión (${pub.error?.code ?? 'sin error'})`)
    const nf = await autor.sgc.from('flujo').insert({ proceso_ref: proceso, clave: 'x', nombre: 'x' }).select('id')
    ok(!!nf.error, 'la API no crea flujos')
  }

  // 3 · Guardar: borrador nuevo, la propuesta intacta; lo mal formado no entra; el borrador ajeno no se ve ni se pisa.
  const c1 = structuredClone(base.contenido)
  const act = c1.nodos.find((n) => n.tipo === 'actividad')
  act.texto = `${act.texto} (editado en la prueba)`
  let borrador
  {
    const r = await autor.sgc.rpc('guardar_flujo', { p_flujo: f.id, p_contenido: c1, p_motivo: 'prueba: editar una actividad', p_base: prop.id })
    ok(!r.error, `guardar abre el borrador del autor (${r.error?.message ?? 'ok'})`)
    const [b] = await leer('borrador')
    borrador = b
    ok(b && b.numero === 2 && b.creado_por === autor.id, `el borrador es la versión ${b?.numero}, a nombre del autor`)
    const [p] = await leer('propuesta')
    ok(p && !JSON.stringify(p.contenido).includes('editado en la prueba'), 'la propuesta no se pisó')
    const malo = await autor.sgc.rpc('guardar_flujo', { p_flujo: f.id, p_contenido: { ...c1, aristas: [...c1.aristas, { de: 'no-existe', a: act.id }] } })
    ok(!!malo.error && /no existen/.test(malo.error.message), `una flecha a un nodo que no existe no entra: «${malo.error?.message?.slice(0, 80)}»`)
    const ajeno = datos(await lector.sgc.from('flujo_version').select('id').eq('id', b.id))
    ok(!ajeno.length, 'el borrador no lo ve quien no es su autor ni aprueba cambios')
    const pisa = await aprobador.sgc.rpc('guardar_flujo', { p_flujo: f.id, p_contenido: c1 })
    ok(!!pisa.error && /Otra persona/.test(pisa.error.message), 'otra persona no escribe sobre el borrador ajeno')
  }

  // 4 · Enviar y aprobar por otra persona: se publica.
  {
    const sol = datos(await autor.sgc.rpc('enviar_flujo', { p_version: borrador.id, p_motivo: 'prueba' }))
    solicitudes.push(sol)
    const paso = datos(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
    const propio = await autor.flujo.rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
    ok(!!propio.error, 'el autor no aprueba lo suyo')
    const bandeja = datos(await aprobador.flujo.rpc('bandeja'))
    ok(bandeja.some((x) => x.paso_id === paso.id && x.tipo_objeto === 'flujo_version'), 'a quien aprueba cambios le sale en su bandeja')
    const dec = await aprobador.flujo.rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
    ok(!dec.error, `otra persona aprueba (${dec.error?.message ?? 'ok'})`)
    const [v] = await leer('vigente')
    ok(v?.id === borrador.id, `la versión ${v?.numero} quedó vigente`)
    ok((await leer('propuesta')).length === 0 && (await leer('reemplazada')).length === 1, 'la propuesta quedó reemplazada (sigue en Versiones)')
    const acts = datos(await admin.schema('sgc').from('flujo_actividad').select('nodo_id, texto').eq('flujo_version_id', v.id))
    ok(acts.some((a) => a.texto.includes('editado en la prueba')), `las actividades se proyectaron (${acts.length})`)
    const ev = datos(await admin.schema('nucleo').from('evento').select('id').eq('objeto_tipo', 'proceso').eq('objeto_id', proceso).eq('datos->>version_id', v.id))
    ok(ev.length === 1, 'la línea de tiempo del proceso registra el flujo vigente')
  }

  // 5 · Una segunda versión: la anterior queda reemplazada, con fecha.
  {
    const c2 = structuredClone(c1)
    c2.nodos = c2.nodos.map((n) => (n.id === act.id ? { ...n, texto: `${n.texto} · v3` } : n))
    datos(await autor.sgc.rpc('guardar_flujo', { p_flujo: f.id, p_contenido: c2, p_motivo: 'prueba: segunda versión' }))
    const [b] = await leer('borrador')
    const sol = datos(await autor.sgc.rpc('enviar_flujo', { p_version: b.id }))
    solicitudes.push(sol)
    const paso = datos(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
    datos(await aprobador.flujo.rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' }))
    const [v] = await leer('vigente')
    const reemp = await leer('reemplazada')
    ok(v?.numero === 3 && reemp.some((x) => x.id === borrador.id && x.reemplazada_en), `v3 vigente; la v2 quedó reemplazada el ${reemp.find((x) => x.id === borrador.id)?.reemplazada_en}`)
    const vis = datos(await lector.sgc.from('flujo_version').select('numero, estado').eq('flujo_id', f.id).order('numero'))
    ok(vis.map((x) => `${x.numero}:${x.estado}`).join(',') === '1:reemplazada,2:reemplazada,3:vigente', `en Versiones se ven todas (${vis.map((x) => `v${x.numero} ${x.estado}`).join(', ')})`)
    const acts = datos(await admin.schema('sgc').from('flujo_actividad').select('flujo_version_id').eq('flujo_id', f.id))
    ok(acts.length > 0 && acts.every((a) => a.flujo_version_id === v.id), 'las proyecciones son solo de la vigente')
  }

  // 6 · Enviar exige lo de aprobar; devolver regresa al borrador; descartar.
  {
    const c3 = structuredClone(base.contenido)
    const d = c3.nodos.find((n) => n.tipo === 'decision')
    if (d) c3.aristas = c3.aristas.map((a) => (a.de === d.id ? { ...a, etiqueta: null } : a))
    datos(await autor.sgc.rpc('guardar_flujo', { p_flujo: f.id, p_contenido: c3 }))
    const [b] = await leer('borrador')
    if (d) {
      const e = await autor.sgc.rpc('enviar_flujo', { p_version: b.id })
      ok(!!e.error && /sin etiqueta/.test(e.error.message), `no se envía una decisión con salidas sin etiqueta: «${e.error?.message?.slice(0, 90)}»`)
    }
    datos(await autor.sgc.rpc('guardar_flujo', { p_flujo: f.id, p_contenido: base.contenido }))
    const sol = datos(await autor.sgc.rpc('enviar_flujo', { p_version: b.id }))
    solicitudes.push(sol)
    const paso = datos(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
    datos(await aprobador.flujo.rpc('decidir', { p_paso: paso.id, p_decision: 'devuelto', p_comentario: 'prueba de devolución' }))
    const [bb] = await leer('borrador')
    ok(bb?.id === b.id, 'devuelto: vuelve al borrador del autor (la vigente sigue)')
    const ds = await autor.sgc.rpc('descartar_borrador_flujo', { p_version: b.id })
    ok(!ds.error && (await leer('descartada')).length === 1 && (await leer('vigente')).length === 1, 'el autor descarta su borrador; la vigente no cambia')
  }
} finally {
  // Se deja todo como estaba.
  const vids = datos(await admin.schema('sgc').from('flujo_version').select('id').eq('flujo_id', f.id)).map((v) => v.id)
  if (vids.length) {
    await admin.schema('nucleo').from('evento').delete().in('datos->>version_id', vids)
    const sols = datos(await admin.schema('flujo').from('solicitud').select('id').eq('tipo_objeto', 'flujo_version').in('objeto_id', vids)).map((s) => s.id)
    if (sols.length) {
      await admin.schema('nucleo').from('evento').delete().in('datos->>solicitud_id', sols)
      await admin.schema('flujo').from('solicitud').delete().in('id', sols)
    }
  }
  await admin.schema('nucleo').from('notificacion').delete().ilike('texto', '%probar-flujos%')
  await admin.schema('sgc').from('flujo').delete().eq('id', f.id)
}

console.log(fallos ? `\n${fallos} de ${total} fallaron` : `\n${total} comprobaciones, todo bien.`)
process.exit(fallos ? 1 : 0)
