/**
 * Vínculos cargo ↔ proceso (migración 20261129120000), con sesiones reales contra el proyecto de PRUEBAS:
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/probar-cargo-proceso.mjs
 *
 * Cuentas: autor = administración de pruebas; aprobador = administración Iberia de pruebas; lector = lector de pruebas
 * (ve estructura y procesos, no edita); sin permiso = la cuenta del canal (personal de planta).
 * Comprueba: sin permiso no se lee (ni la tabla ni las funciones de lectura); nadie escribe directo (ni la tabla ni las
 * funciones de edición); sin «editar» no se propone; proponer deja la realidad igual; confirmar y descartar pasan por
 * aprobación y el autor no se aprueba; el dueño es uno (al confirmar otro, el anterior se cierra y el proceso estrena
 * versión con él; la base rechaza un segundo dueño); un dueño sin plaza o un cargo histórico fallan en el acto; publicar
 * una versión del proceso con otro dueño ajusta el vínculo solo; y los genéricos del área llegan a la plaza del jefe.
 * Deja los vínculos de prueba como estaban (los dueños, por otro lote aprobado).
 */
import { hoyCaracas, o, proyecto, todo } from './comun.mjs'

const { admin, sesion } = proyecto(false)
const org = admin.schema('org')
const sgc = admin.schema('sgc')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? '✓' : '✖'} ${t}`); if (!c) fallos++ }
const hoy = hoyCaracas()

const autor = await sesion('admin.pruebas@plataforma.local')
const aprobador = await sesion('admin.iberia.pruebas@plataforma.local')
const lector = await sesion('lector.pruebas@plataforma.local')
const ajeno = await sesion('canal.pruebas@plataforma.local')

// Se empieza limpio: sin borrador abierto del autor.
await org.from('escenario').update({ estado: 'descartado' }).eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id)

const vinculos = await todo(admin, 'org', (s) => s.from('cargo_proceso').select('*').is('escenario_id', null))
const abierto = (v) => typeof v.vigencia === 'string' && v.vigencia.endsWith(',)')
const cargos = await todo(admin, 'org', (s) => s.from('cargo').select('id, nombre, activo'))
const plazas = await todo(admin, 'org', (s) => s.from('plaza').select('ref, cargo_id, unidad_ref').is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`))
const procesos = await todo(admin, 'sgc', (s) => s.from('proceso').select('ref, estado, version, dueno_plaza_ref, nombre').is('escenario_id', null))
const plazasDe = (c) => plazas.filter((p) => p.cargo_id === c)
const cargoDe = new Map(cargos.map((c) => [c.id, c]))

const prop = (quien, funcion, args, descripcion, parche = null) =>
  quien.c.schema('org').rpc('proponer_cambio', { p_funcion: funcion, p_args: args, p_descripcion: descripcion, p_parche: parche, p_objeto: 'cargo_proceso' })
const miLote = async () => (await org.from('escenario').select('id').eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id).maybeSingle()).data?.id
async function enviarYAprobar(probarAutor = false) {
  const lote = await miLote()
  const { data: sol, error } = await autor.c.schema('org').rpc('enviar_cambios', { p_esc: lote, p_vigente_desde: hoy, p_nota: 'prueba de vínculos' })
  if (error) throw new Error(`enviar: ${error.message}`)
  const paso = o(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
  if (probarAutor) {
    const propio = await autor.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
    ok(!!propio.error, `el autor no aprueba lo suyo (${propio.error?.message?.slice(0, 70) ?? 'lo aprobó'})`)
  }
  const dec = await aprobador.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
  if (dec.error) throw new Error(`aprobar: ${dec.error.message}`)
  return (await org.from('escenario').select('estado').eq('id', lote).single()).data.estado
}
const leerV = async (id) => o(await org.from('cargo_proceso').select('*').eq('id', id).single())
const duenosAbiertos = async (ref) => o(await org.from('cargo_proceso').select('id, cargo_id, plaza_ref, vigencia').eq('proceso_ref', ref).is('escenario_id', null).eq('rol', 'dueno').eq('estado', 'confirmado')).filter(abierto)
const vigenteDe = async (ref) => o(await sgc.from('proceso').select('id, version, dueno_plaza_ref').eq('ref', ref).is('escenario_id', null).eq('estado', 'vigente').single())

// Los objetos de la prueba.
const sugeridos = vinculos.filter((v) => v.estado === 'sugerido' && abierto(v) && v.rol !== 'dueno' && v.cargo_id && cargoDe.get(v.cargo_id)?.activo
  && procesos.some((p) => p.ref === v.proceso_ref && p.estado === 'vigente'))
const [aConfirmar, aDescartar] = sugeridos
const sinBorrador = (ref) => !procesos.some((p) => p.ref === ref && ['borrador', 'en_revision', 'aprobada'].includes(p.estado))
const duenoA = vinculos.find((v) => v.rol === 'dueno' && v.estado === 'confirmado' && abierto(v) && sinBorrador(v.proceso_ref))
const P = duenoA.proceso_ref
const yaDueno = new Set(vinculos.filter((v) => v.proceso_ref === P && v.rol === 'dueno').map((v) => v.cargo_id))
const cargoB = cargos.find((c) => c.activo && plazasDe(c.id).length === 1 && !yaDueno.has(c.id) && c.id !== duenoA.cargo_id)
const sinPlaza = cargos.find((c) => c.activo && plazasDe(c.id).length === 0)
const historico = cargos.find((c) => !c.activo)
const nombreP = procesos.find((p) => p.ref === P && p.estado === 'vigente').nombre
console.log(`Proceso de la prueba del dueño: «${nombreP}» (dueño ${cargoDe.get(duenoA.cargo_id).nombre} → ${cargoB.nombre})\n`)

// 1 · Sin permiso no se lee.
{
  const { data } = await ajeno.c.schema('org').from('cargo_proceso').select('id').limit(5)
  ok((data ?? []).length === 0, 'sin estructura ni procesos, la tabla no devuelve nada')
  const r1 = await ajeno.c.schema('org').rpc('cargos_de_proceso', { p_proceso: P })
  const r2 = await ajeno.c.schema('org').rpc('procesos_de_cargo', { p_cargo: duenoA.cargo_id })
  const r3 = await ajeno.c.schema('org').rpc('procesos_de_plaza', { p_plaza: duenoA.plaza_ref })
  ok([r1, r2, r3].every((r) => !(r.data ?? []).length), 'sin permiso, las tres funciones de lectura vuelven vacías')
  const { count } = await lector.c.schema('org').from('cargo_proceso').select('id', { count: 'exact', head: true })
  ok(count > 1000, `con «ver», el lector lee la tabla (${count} vínculos)`)
  const l1 = o(await lector.c.schema('org').rpc('cargos_de_proceso', { p_proceso: P }))
  ok(l1.filter((x) => x.es_dueno).length === 1, `cargos de un proceso: ${l1.length} vínculos, uno solo es el dueño`)
  const l2 = o(await lector.c.schema('org').rpc('procesos_de_cargo', { p_cargo: duenoA.cargo_id }))
  ok(l2.some((x) => x.proceso_ref === P && x.es_dueno), `procesos de un cargo: ${l2.length}, entre ellos el que dirige`)
  const l3 = o(await lector.c.schema('org').rpc('procesos_de_plaza', { p_plaza: duenoA.plaza_ref }))
  ok(l3.some((x) => x.proceso_ref === P && x.es_dueno), `procesos de una plaza (vía su cargo): ${l3.length}`)
}

// 2 · Nadie escribe directo, ni el administrador.
{
  const ins = await autor.c.schema('org').from('cargo_proceso').insert({ proceso_ref: P, cargo_id: cargoB.id, rol: 'apoya' }).select('id')
  ok(!!ins.error, `la API no inserta vínculos (${ins.error?.code ?? 'insertó'})`)
  const upd = await autor.c.schema('org').from('cargo_proceso').update({ estado: 'confirmado' }).eq('id', aConfirmar.id).select('id')
  ok((!!upd.error || !(upd.data ?? []).length) && (await leerV(aConfirmar.id)).estado === 'sugerido', 'la API no confirma un sugerido a mano')
  const del = await autor.c.schema('org').from('cargo_proceso').delete().eq('id', aDescartar.id).select('id')
  ok((!!del.error || !(del.data ?? []).length) && !!(await leerV(aDescartar.id)), 'la API no borra vínculos')
  for (const [f, a] of [
    ['confirmar_vinculo_proceso', { p_id: aConfirmar.id, p_plaza_ref: null, p_fecha: hoy }],
    ['crear_vinculo_proceso', { p_proceso_ref: P, p_cargo_id: cargoB.id, p_rol_generico: null, p_rol: 'dueno', p_plaza_ref: null, p_documento_id: null, p_cita: null, p_nota: null, p_fecha: hoy }],
    ['descartar_vinculos_proceso', { p_ids: [aDescartar.id], p_motivo: 'x' }],
    ['ajustar_cargo', { p_id: cargoB.id, p_parche: { nivel: 1 } }],
  ]) {
    const { error } = await autor.c.schema('org').rpc(f, a)
    ok(!!error, `org.${f} no se llama desde una sesión (${error?.code ?? 'se llamó'})`)
  }
}

// 3 · Sin «editar» no se propone; lo que no cuadra falla en el acto.
{
  const r = await prop(lector, 'confirmar_vinculo_proceso', { p_id: aConfirmar.id }, 'prueba: el lector propone')
  ok(!!r.error && /no puede/.test(r.error.message), `el lector no propone (${r.error?.message?.slice(0, 60)})`)
  const r2 = await prop(autor, 'crear_vinculo_proceso', { p_proceso_ref: P, p_cargo_id: sinPlaza.id, p_rol: 'dueno' }, 'prueba: dueño sin plaza')
  ok(!!r2.error && /plaza/.test(r2.error.message), `un dueño sin plaza falla en el acto: «${r2.error?.message}»`)
  const r3 = await prop(autor, 'crear_vinculo_proceso', { p_proceso_ref: P, p_cargo_id: historico.id, p_rol: 'apoya' }, 'prueba: cargo histórico')
  ok(!!r3.error, `un cargo histórico no recibe vínculos: «${r3.error?.message}»`)
  ok(!(await miLote()) || !(o(await org.from('cambio').select('id').eq('escenario_id', await miLote())).length), 'lo que falló no quedó en el borrador')
}

// 4 · Confirmar y descartar pasan por aprobación.
{
  const r1 = await prop(autor, 'confirmar_vinculo_proceso', { p_id: aConfirmar.id }, `prueba: confirmar ${aConfirmar.rol}`)
  const r2 = await prop(autor, 'descartar_vinculos_proceso', { p_ids: [aDescartar.id], p_motivo: 'prueba' }, 'prueba: descartar')
  ok(!r1.error && !r2.error && r2.data?.cambios === 2, `dos cambios propuestos (${r1.error?.message ?? r2.error?.message ?? r2.data?.cambios})`)
  ok((await leerV(aConfirmar.id)).estado === 'sugerido' && (await leerV(aDescartar.id)).estado === 'sugerido', 'al proponer, los vínculos siguen sugeridos')
  const estado = await enviarYAprobar(true)
  const c = await leerV(aConfirmar.id), d = await leerV(aDescartar.id)
  ok(estado === 'publicado' && c.estado === 'confirmado' && d.estado === 'descartado', `aprobado el lote («${estado}»): uno confirmado y otro descartado`)
  ok(c.decidido_por === autor.id && c.aprobado_por === aprobador.id, 'el vínculo guarda quién lo propuso y quién lo aprobó')
}

// 5 · El dueño es uno.
{
  const antes = await vigenteDe(P)
  const r = await prop(autor, 'crear_vinculo_proceso', { p_proceso_ref: P, p_cargo_id: cargoB.id, p_rol: 'dueno', p_cita: 'prueba de dueño' }, `prueba: dueño → ${cargoB.nombre}`)
  ok(!r.error, `propuesto el dueño nuevo (${r.error?.message ?? 'ok'})`)
  ok((await vigenteDe(P)).dueno_plaza_ref === antes.dueno_plaza_ref && (await duenosAbiertos(P))[0]?.id === duenoA.id, 'al proponer, el proceso y su dueño siguen igual')
  await enviarYAprobar()
  const d = await duenosAbiertos(P)
  const v = await vigenteDe(P)
  const plazaB = plazasDe(cargoB.id)[0].ref
  ok(d.length === 1 && d[0].cargo_id === cargoB.id, `un solo dueño confirmado vigente, y es ${cargoB.nombre}`)
  ok(!abierto(await leerV(duenoA.id)), 'el dueño anterior quedó cerrado (no borrado)')
  ok(v.dueno_plaza_ref === plazaB && v.version === antes.version + 1, `el proceso estrenó la versión ${v.version} con el dueño nuevo (cuadra con dueno_plaza_ref)`)
  const otro = await org.from('cargo_proceso').insert({ proceso_ref: P, cargo_id: duenoA.cargo_id, rol: 'dueno', plaza_ref: duenoA.plaza_ref, estado: 'confirmado', origen: 'prueba' }).select('id')
  ok(!!otro.error && /cargo_proceso_un_dueno/.test(otro.error.message), `la base rechaza un segundo dueño confirmado (${otro.error?.message?.slice(0, 60) ?? 'lo aceptó'})`)
  if (!otro.error) await org.from('cargo_proceso').delete().eq('id', otro.data[0].id)
  const l1 = o(await lector.c.schema('org').rpc('cargos_de_proceso', { p_proceso: P }))
  ok(l1.filter((x) => x.es_dueno).map((x) => x.cargo_id).join() === cargoB.id, 'la lectura muestra al dueño nuevo como el único')
}

// 6 · Una versión del proceso con otro dueño ajusta el vínculo sola (el camino del flujo, aquí con la clave de servicio).
{
  const v = o(await sgc.from('proceso').select('*').eq('ref', P).is('escenario_id', null).eq('estado', 'vigente').single())
  const { id, esc, estado_cat, tipo_cat, creado_en, ...resto } = v
  const nueva = o(await sgc.from('proceso').insert({ ...resto, estado: 'borrador', version: v.version + 1, vigencia: null, dueno_plaza_ref: duenoA.plaza_ref }).select('id').single())
  const pub = await sgc.rpc('publicar_proceso', { p_id: nueva.id })
  const d = await duenosAbiertos(P)
  ok(!pub.error && d.length === 1 && d[0].plaza_ref === duenoA.plaza_ref, `al publicar una versión con el dueño de antes, el vínculo lo sigue (${pub.error?.message ?? `${d.length} dueño`})`)
}

// 7 · Los genéricos del área llegan a la plaza del jefe de la unidad del dueño.
{
  const g = vinculos.find((x) => x.rol_generico === 'jefe_del_area' && abierto(x) && x.estado === 'sugerido'
    && procesos.some((p) => p.ref === x.proceso_ref && p.estado === 'vigente' && p.dueno_plaza_ref))
  const pr = procesos.find((p) => p.ref === g.proceso_ref && p.estado === 'vigente')
  const unidad = plazas.find((p) => p.ref === pr.dueno_plaza_ref)?.unidad_ref
  const jefe = o(await org.rpc('plaza_jefe_de', { p_unidad: unidad }))
  const l = o(await lector.c.schema('org').rpc('procesos_de_plaza', { p_plaza: jefe }))
  ok(l.some((x) => x.vinculo_id === g.id && x.via === 'generico'), `«Jefe del Área» de «${pr.nombre}» le llega al jefe de la unidad del dueño`)
}

// 8 · Fases 3 a 5 (30-nov-2026): la bandeja «Por confirmar», las cifras del Resumen y la descripción desde la plantilla.
{
  const t0 = Date.now()
  const v = await lector.c.schema('org').rpc('vinculos_por_confirmar').range(0, 999)
  ok(!v.error && v.data.length > 0 && Date.now() - t0 < 5000, `el lector lee los vínculos por confirmar, con su cita (${v.error?.message ?? `${v.data.length} en ${Date.now() - t0} ms`})`)
  ok(!v.error && v.data.every((x) => x.vinculo_id && x.proceso && (x.cargo || x.rol_generico)), 'cada sugerido trae su proceso y su cargo (o rol genérico)')
  const va = await ajeno.c.schema('org').rpc('vinculos_por_confirmar').range(0, 9)
  ok(!va.error && va.data.length === 0, 'sin estructura ni procesos, la bandeja sale vacía')
  const k = await lector.c.schema('sgc').rpc('carriles_por_confirmar').range(0, 999)
  ok(!k.error && k.data.every((x) => ['sugerido', 'sin_cargo'].includes(x.enlace)), `los carriles por confirmar son solo los sugeridos y los sin cargo (${k.error?.message ?? k.data.length})`)
  const ka = await ajeno.c.schema('sgc').rpc('carriles_por_confirmar').range(0, 9)
  ok(!ka.error && ka.data.length === 0, 'sin permiso, tampoco los carriles')
  const claves = ['personas_sin_plaza', 'cargos_sin_descripcion', 'procesos_sin_dueno', 'vinculos_por_confirmar']
  const { data: ms } = await lector.c.schema('ui').rpc('metricas', { p_claves: claves })
  ok(claves.every((c) => (ms ?? []).some((m) => m.clave === c && m.permitida && m.valor !== null && !m.error)), 'las cuatro cifras nuevas están en el registro y el lector las ve')
  const vpc = (ms ?? []).find((m) => m.clave === 'vinculos_por_confirmar')
  let total = 0
  for (let desde = 0; ; desde += 1000) {
    const { data } = await lector.c.schema('org').rpc('vinculos_por_confirmar').range(desde, desde + 999)
    total += data?.length ?? 0
    if (!data || data.length < 1000) break
  }
  ok(Number(vpc?.detalle?.vinculos) === total, `la cifra «Por confirmar» cuenta lo mismo que la bandeja (${vpc?.detalle?.vinculos} = ${total})`)
  const { data: ma } = await ajeno.c.schema('ui').rpc('metricas', { p_claves: claves })
  ok((ma ?? []).every((m) => !m.permitida || m.valor === null), 'sin la estructura, las cifras no llegan')

  // La descripción desde la plantilla: el lector no la crea; el autor sí, en su borrador; un cargo con descripción, no.
  const conDesc = new Set(o(await sgc.from('documento').select('cargo_id').eq('tipologia', 'descripcion_cargo').neq('estado', 'retirado').not('cargo_id', 'is', null)).map((d) => d.cargo_id))
  const sinDesc = cargos.find((c) => c.activo && !conDesc.has(c.id))
  const lc = await lector.c.schema('sgc').rpc('crear_descripcion_cargo', { p_cargo: sinDesc.id })
  ok(!!lc.error, `sin «Documentos · editar» no se crea una descripción (${lc.error?.message?.slice(0, 60) ?? 'la creó'})`)
  const ac = await autor.c.schema('sgc').rpc('crear_descripcion_cargo', { p_cargo: sinDesc.id })
  const vs = ac.data ? o(await sgc.from('documento_version').select('estado, creado_por, contenido').eq('documento_id', ac.data)) : []
  ok(!ac.error && vs.length === 1 && vs[0].estado === 'borrador' && vs[0].creado_por === autor.id && vs[0].contenido.secciones.length === 8, `«Crear descripción» de «${sinDesc.nombre}» abre la plantilla en el borrador de quien la pide (${ac.error?.message ?? `${vs[0]?.contenido.secciones.length} secciones`})`)
  const vista = ac.data ? await lector.c.schema('sgc').from('documento_version').select('id').eq('documento_id', ac.data) : { data: [] }
  ok((vista.data ?? []).length === 0, 'el borrador no lo ve nadie más hasta que se envía')
  const otra = await autor.c.schema('sgc').rpc('crear_descripcion_cargo', { p_cargo: sinDesc.id })
  ok(!!otra.error, 'un cargo con descripción no estrena otra')
  if (ac.data) await sgc.from('documento').delete().eq('id', ac.data)
}

// Como estaba: los dos vínculos de la prueba 4 vuelven a sugeridos (mantenimiento, con la clave de servicio).
for (const x of [aConfirmar, aDescartar]) {
  await org.from('cargo_proceso').update({ estado: 'sugerido', decidido_por: null, decidido_en: null, aprobado_por: null, vigencia: x.vigencia, plaza_ref: x.plaza_ref, nota: x.nota }).eq('id', x.id)
}
const d = await duenosAbiertos(P)
ok(d.length === 1 && d[0].cargo_id === duenoA.cargo_id && (await vigenteDe(P)).dueno_plaza_ref === duenoA.plaza_ref, 'el proceso quedó con su dueño de antes')

console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien.')
process.exit(fallos ? 1 : 0)
