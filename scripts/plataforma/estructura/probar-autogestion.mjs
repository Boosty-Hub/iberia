/**
 * Organización autogestionable (migración 20261129140000), con sesiones reales contra el proyecto de PRUEBAS:
 *
 *   node --env-file=.env.local scripts/plataforma/estructura/probar-autogestion.mjs
 *
 * Cuentas: autor = administración de pruebas; aprobador = administración Iberia de pruebas; lector = lector de pruebas
 * (ve la estructura, no edita ni trabaja el padrón); ajeno = la cuenta del canal (sin estructura ni padrón).
 * Comprueba, por lote aprobado (el autor no se aprueba):
 *   L1 · referencia provisional: un cargo, una plaza de ese cargo, una persona y su ocupación en esa plaza, en el mismo lote;
 *        lo que otro cambio usa no se quita; lo sensible de la persona no queda en el lote; comparar fechas lo ve.
 *   L2 · cambiar el cargo de una plaza que es dueña de un proceso (conserva ref, ocupantes y dueño; el vínculo del dueño
 *        pasa al cargo nuevo y el viejo se cierra); renombrar y cambiar el nivel de un cargo con versión anterior y
 *        `estructura_al` de ayer con el nombre de ayer; editar a la persona con su versión anterior.
 *   L3 · devolver la plaza a su cargo; la baja de un cargo con plazas falla en el acto; fusionar dos cargos.
 *   L4 · egreso de la persona (termina su ocupación), cerrar la plaza y dar de baja el cargo sin plazas.
 * Privacidad: lo sensible no sale por la API ni del lote; las versiones de la persona lo dan solo al padrón.
 * Al final deja todo como estaba (lo de prueba se borra con la clave de servicio).
 */
import { hoyCaracas, o, proyecto, todo } from './comun.mjs'

const { admin, sesion } = proyecto(false)
const org = admin.schema('org')
let fallos = 0
const ok = (c, t) => { console.log(`${c ? '✓' : '✖'} ${t}`); if (!c) fallos++ }
const hoy = hoyCaracas()
const ayer = new Date(Date.parse(`${hoy}T12:00:00Z`) - 86400e3).toISOString().slice(0, 10)
const sello = Date.now().toString(36).slice(-5)

const autor = await sesion('admin.pruebas@plataforma.local')
const aprobador = await sesion('admin.iberia.pruebas@plataforma.local')
const lector = await sesion('lector.pruebas@plataforma.local')
const ajeno = await sesion('canal.pruebas@plataforma.local')

await org.from('escenario').update({ estado: 'descartado' }).eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id)

const prop = (quien, funcion, args, descripcion, parche = null, objeto = 'prueba') =>
  quien.c.schema('org').rpc('proponer_cambio', { p_funcion: funcion, p_args: args, p_descripcion: descripcion, p_parche: parche, p_objeto: objeto })
const miLote = async () => (await org.from('escenario').select('id').eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id).maybeSingle()).data?.id
async function enviarYAprobar(probarAutor = false) {
  const lote = await miLote()
  const { data: sol, error } = await autor.c.schema('org').rpc('enviar_cambios', { p_esc: lote, p_vigente_desde: hoy, p_nota: 'prueba de autogestión' })
  if (error) throw new Error(`enviar: ${error.message}`)
  const paso = o(await admin.schema('flujo').from('paso').select('id').eq('solicitud_id', sol).eq('decision', 'pendiente').single())
  if (probarAutor) {
    const propio = await autor.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
    ok(!!propio.error, 'el autor no aprueba su propio lote')
  }
  const dec = await aprobador.c.schema('flujo').rpc('decidir', { p_paso: paso.id, p_decision: 'aprobado' })
  if (dec.error) throw new Error(`aprobar: ${dec.error.message}`)
  return { lote, estado: (await org.from('escenario').select('estado').eq('id', lote).single()).data.estado }
}
const abierto = (v) => typeof v === 'string' && v.endsWith(',)')
const contiene = (v, d) => {
  const m = typeof v === 'string' ? v.match(/^[[(]([\d-]*),([\d-]*)[\])]$/) : null
  return !!m && (!m[1] || m[1] <= d) && (!m[2] || d < m[2])
}
const plazaHoy = async (ref) => o(await org.from('plaza').select('id, ref, cargo_id, vigencia').eq('ref', ref).is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`).maybeSingle())

// Los objetos reales de la prueba.
const cargos = await todo(admin, 'org', (s) => s.from('cargo').select('id, nombre, nivel, activo, nombres_anteriores'))
const plazas = await todo(admin, 'org', (s) => s.from('plaza').select('ref, cargo_id, unidad_ref').is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`))
const procesos = await todo(admin, 'sgc', (s) => s.from('proceso').select('ref, estado, dueno_plaza_ref, nombre').is('escenario_id', null))
const vinculos = await todo(admin, 'org', (s) => s.from('cargo_proceso').select('id, proceso_ref, cargo_id, plaza_ref, rol, estado, vigencia').is('escenario_id', null))
const plazasDe = (c) => plazas.filter((p) => p.cargo_id === c)
const sinBorrador = (ref) => !procesos.some((p) => p.ref === ref && ['borrador', 'en_revision', 'aprobada'].includes(p.estado))
// La plaza dueña: un dueño confirmado vigente cuyo cargo tenga más de una plaza (los vínculos del cargo se quedan).
const duenos = vinculos.filter((v) => v.rol === 'dueno' && v.estado === 'confirmado' && abierto(v.vigencia) && sinBorrador(v.proceso_ref))
const dueno = duenos.find((v) => plazasDe(v.cargo_id).length > 1) ?? duenos[0]
const P = dueno.plaza_ref
const C1 = dueno.cargo_id
const procesoP = procesos.find((p) => p.ref === dueno.proceso_ref && p.estado === 'vigente')
const X = cargos.find((c) => c.activo && c.id !== C1 && plazasDe(c.id).length > 0)
const U = plazas.find((p) => p.ref === P).unidad_ref
const procesoV = procesos.find((p) => p.estado === 'vigente' && p.ref !== dueno.proceso_ref)
const nombreDe = (id) => cargos.find((c) => c.id === id)?.nombre
console.log(`Plaza dueña: «${nombreDe(C1)}» (dueña de «${procesoP.nombre}»). Cargo a renombrar: «${X.nombre}».\n`)
// Los vínculos del cargo de la plaza dueña, para dejarlos como estaban (al cambiar el cargo de su única plaza, los del
// cargo pasan con ella y vuelven como de la plaza: correcto, pero cambia su forma).
const snapC1 = await todo(admin, 'org', (s) => s.from('cargo_proceso').select('id, vigencia, nota, estado, plaza_ref').eq('cargo_id', C1))
const ocupantesP = o(await org.from('ocupacion').select('empleado_id').eq('plaza_ref', P).filter('vigencia', 'cs', `[${hoy},${hoy}]`)).map((x) => x.empleado_id).sort().join()

const nombreA = `Prueba autogestión A ${sello}`
const nombreB = `Prueba autogestión B ${sello}`
const cedula = `V9${String(Date.now()).slice(-7)}`
const limpiar = { cargos: [], plazas: [], personas: [] }

try {
  // ── L1 · todo nuevo en el mismo lote ────────────────────────────────────────
  {
    const sinPadron = await prop(ajeno, 'alta_persona', { p_datos: { nombre_completo: 'Nadie De Prueba' } }, 'prueba: sin padrón')
    ok(!!sinPadron.error && /padrón/.test(sinPadron.error.message), `sin «modulo:empleados · editar» no se propone un alta (${sinPadron.error?.message?.slice(0, 60)})`)

    const a = await prop(autor, 'crear_cargo', { p_nombre: nombreA, p_familia: '', p_nivel: '6', p_sinonimos: [], p_proposito: '' }, `prueba: cargo ${nombreA}`)
    const b = await prop(autor, 'crear_cargo', { p_nombre: nombreB, p_familia: '', p_nivel: '6', p_sinonimos: [], p_proposito: '' }, `prueba: cargo ${nombreB}`)
    const cA = a.data?.provisional, cB = b.data?.provisional
    ok(!a.error && !b.error && !!cA && !!cB, `dos cargos nuevos con su id provisional (${a.error?.message ?? b.error?.message ?? 'ok'})`)
    const pl = await prop(autor, 'crear_plaza', { p_unidad_ref: U, p_cargo_id: cA, p_dotacion: 1, p_reporta_a_ref: null, p_tipo_nomina: '', p_sede: '', p_estado: 'aprobada', p_nota: 'prueba' }, 'prueba: plaza del cargo nuevo')
    ok(!pl.error && !!pl.data?.provisional, `una plaza nueva del cargo nuevo, en el mismo lote (${pl.error?.message ?? 'ok'})`)
    const pe = await prop(autor, 'alta_persona', {
      p_datos: { nombre_completo: `Persona Prueba ${sello}`, ficha: `PRB${sello}`, cedula, telefono: '04141234567', email: `prueba.${sello}@ejemplo.com`, nivel: 'planta', tipo_nomina: 'diaria', familia_oficio: 'linea', cargo: 'Operador de prueba' },
    }, 'prueba: alta de una persona')
    ok(!pe.error && !!pe.data?.provisional, `alta de una persona propuesta (${pe.error?.message ?? 'ok'})`)
    const as = await prop(autor, 'asignar_ocupacion', { p_plaza_ref: pl.data?.provisional, p_empleado_id: pe.data?.provisional, p_tipo: 'titular', p_excede: false, p_motivo: 'Ingreso (prueba)' }, 'prueba: la persona nueva entra a la plaza nueva')
    ok(!as.error, `asignar la persona nueva a la plaza nueva en el mismo lote cuadra (${as.error?.message ?? 'ok'})`)
    const vi = await prop(autor, 'crear_vinculo_proceso', { p_proceso_ref: procesoV.ref, p_cargo_id: cA, p_rol: 'apoya', p_cita: 'prueba' }, 'prueba: el cargo nuevo apoya un proceso')
    ok(!vi.error, `un vínculo del cargo nuevo con un proceso (${vi.error?.message ?? 'ok'})`)

    const q = await autor.c.schema('org').rpc('quitar_cambio', { p_id: pl.data?.cambio })
    ok(!!q.error && /usa lo que este crea/.test(q.error.message), `no se quita la plaza nueva mientras otro cambio la usa (${q.error?.message?.slice(0, 50) ?? 'la quitó'})`)

    const { data: filas } = await autor.c.schema('org').from('cambio').select('args').eq('id', pe.data.cambio).single()
    const datos = filas?.args?.p_datos ?? {}
    ok(!('cedula' in datos) && !('telefono' in datos) && !('email' in datos) && datos.nombre_completo, 'en el lote visible no quedan cédula, teléfono ni correo de la persona')
    const s = await autor.c.schema('org').from('cambio_sensible').select('datos').limit(1)
    ok(!!s.error || !(s.data ?? []).length, `la tabla de lo sensible no se lee con una sesión (${s.error?.code ?? 'vacía'})`)

    const { lote, estado } = await enviarYAprobar(true)
    ok(estado === 'publicado', `L1 aprobado y publicado («${estado}»)`)
    const cambios = o(await org.from('cambio').select('funcion, provisional').eq('escenario_id', lote))
    const real = (prov) => prov // se busca abajo por nombre
    void real; void cambios
    const ca = o(await org.from('cargo').select('id, activo').eq('nombre', nombreA).single())
    const cb = o(await org.from('cargo').select('id').eq('nombre', nombreB).single())
    limpiar.cargos.push(ca.id, cb.id)
    const persona = o(await admin.from('empleados').select('id, cedula, telefono, activo, cargo').eq('ficha', `PRB${sello}`).single())
    limpiar.personas.push(persona.id)
    const plA = o(await org.from('plaza').select('ref').eq('cargo_id', ca.id).is('escenario_id', null).filter('vigencia', 'cs', `[${hoy},${hoy}]`).single())
    limpiar.plazas.push(plA.ref)
    const ocu = o(await org.from('ocupacion').select('id').eq('plaza_ref', plA.ref).eq('empleado_id', persona.id).filter('vigencia', 'cs', `[${hoy},${hoy}]`))
    ok(ocu.length === 1 && persona.cedula === cedula && persona.activo, 'los provisionales se tradujeron: la persona real ocupa la plaza real del cargo real, con su cédula')
    const v1 = o(await admin.from('empleado_version').select('numero, origen, cambio_id, aprobado_por').eq('empleado_id', persona.id))
    ok(v1.length === 1 && v1[0].origen === 'plataforma' && !!v1[0].cambio_id && v1[0].aprobado_por === aprobador.id, 'la persona nace con su versión 1 (de la plataforma, con su cambio y quien lo aprobó)')
    const cv = o(await org.from('cargo_version').select('vigencia, activo').eq('cargo_id', ca.id))
    ok(cv.length === 1 && abierto(cv[0].vigencia), 'el cargo nuevo nace con su versión vigente')

    const cmp = o(await lector.c.schema('org').rpc('comparar_fechas', { p_a: ayer, p_b: hoy }))
    ok(cmp.some((r) => r.objeto === 'plaza' && r.cambio === 'alta' && r.ref === plA.ref)
      && cmp.some((r) => r.objeto === 'ocupante' && r.cambio === 'entra' && r.ref === persona.id)
      && cmp.some((r) => r.objeto === 'cargo' && r.cambio === 'alta' && r.ref === ca.id),
      `comparar ayer con hoy: la plaza nueva, quien entra y el cargo nuevo (${cmp.length} diferencias)`)
    const cmpAjeno = await ajeno.c.schema('org').rpc('comparar_fechas', { p_a: ayer, p_b: hoy })
    ok(!(cmpAjeno.data ?? []).length, 'sin estructura, comparar fechas vuelve vacío')
    const meses = o(await lector.c.schema('org').rpc('dotacion_por_mes', { p_desde: '2026-09-01' }))
    const suma = o(await org.rpc('estructura_al', { p_fecha: hoy })).filter((f) => f.plaza_ref && f.estado !== 'cerrada').reduce((s, f) => s + f.dotacion, 0)
    ok(meses.length === 3 && meses.at(-1).al === hoy && meses.at(-1).aprobada === suma, `dotación por mes: ${meses.map((m) => `${m.mes.slice(0, 7)} ${m.aprobada}/${m.ocupada}`).join(' · ')} (hoy cuadra con la estructura: ${suma})`)

    // ── L2 · cambiar el cargo de una plaza dueña, renombrar un cargo, editar a la persona ──
    const r1 = await prop(autor, 'cambiar_cargo_plaza', { p_ref: P, p_cargo_id: cb.id, p_motivo: 'prueba' }, 'prueba: la plaza dueña cambia de cargo')
    const r2 = await prop(autor, 'ajustar_cargo', { p_id: X.id }, `prueba: renombrar ${X.nombre}`, { nombre: `${X.nombre} (prueba ${sello})`, nivel: 4 })
    const r3 = await prop(autor, 'editar_persona', { p_id: persona.id }, 'prueba: corregir cargo y teléfono', { cargo: 'Operador de envasado (prueba)', telefono: '04241112233' })
    ok(!r1.error && !r2.error && !r3.error, `L2 propuesto (${r1.error?.message ?? r2.error?.message ?? r3.error?.message ?? 'ok'})`)
    const { data: c3 } = await autor.c.schema('org').from('cambio').select('parche').eq('id', r3.data?.cambio).single()
    ok(c3 && !('telefono' in (c3.parche ?? {})) && c3.parche?.cargo, 'el teléfono nuevo tampoco queda en el lote visible')
    ok((await plazaHoy(P)).cargo_id === C1, 'al proponer, la plaza sigue con su cargo')
    const { estado: e2 } = await enviarYAprobar()
    const pHoy = await plazaHoy(P)
    const ocupHoy = o(await org.from('ocupacion').select('empleado_id').eq('plaza_ref', P).filter('vigencia', 'cs', `[${hoy},${hoy}]`)).map((x) => x.empleado_id).sort().join()
    const vers = o(await org.from('plaza').select('cargo_id, vigencia').eq('ref', P).is('escenario_id', null))
    ok(e2 === 'publicado' && pHoy.cargo_id === cb.id && ocupHoy === ocupantesP && vers.some((v) => v.cargo_id === C1 && contiene(v.vigencia, ayer)),
      'la plaza estrenó versión con el cargo nuevo: mismo ref y ocupantes, y la versión de ayer sigue con el cargo de antes')
    const pr = o(await admin.schema('sgc').from('proceso').select('dueno_plaza_ref').eq('ref', procesoP.ref).eq('estado', 'vigente').is('escenario_id', null).single())
    const dn = o(await org.from('cargo_proceso').select('id, cargo_id, vigencia').eq('proceso_ref', procesoP.ref).eq('rol', 'dueno').eq('estado', 'confirmado').is('escenario_id', null))
    const vivos = dn.filter((x) => abierto(x.vigencia))
    ok(pr.dueno_plaza_ref === P && vivos.length === 1 && vivos[0].cargo_id === cb.id && dn.some((x) => x.id === dueno.id && !abierto(x.vigencia)),
      'el proceso sigue con la misma plaza dueña; el vínculo del dueño pasó al cargo nuevo y el del cargo viejo quedó cerrado (no borrado)')
    const xv = o(await org.from('cargo_version').select('nombre, nivel, vigencia').eq('cargo_id', X.id))
    const xc = o(await org.from('cargo').select('nombre, nombres_anteriores').eq('id', X.id).single())
    ok(xv.some((v) => v.nombre === X.nombre && contiene(v.vigencia, ayer)) && xv.some((v) => v.nombre === xc.nombre && v.nivel === 4 && abierto(v.vigencia))
      && (xc.nombres_anteriores ?? []).some((n) => n.nombre === X.nombre),
      'el cargo renombrado tiene su versión anterior con fecha, y el nombre de antes quedó entre los anteriores')
    const ea = o(await lector.c.schema('org').rpc('estructura_al', { p_fecha: ayer })).find((f) => f.cargo_id === X.id)
    const eh = o(await lector.c.schema('org').rpc('estructura_al', { p_fecha: hoy })).find((f) => f.cargo_id === X.id)
    ok(ea?.cargo === X.nombre && eh?.cargo === xc.nombre, `estructura_al nombra el cargo como se llamaba: ayer «${ea?.cargo}», hoy «${eh?.cargo}»`)
    const cmp2 = o(await lector.c.schema('org').rpc('comparar_fechas', { p_a: ayer, p_b: hoy }))
    ok(cmp2.some((r) => r.objeto === 'plaza' && r.ref === P && r.cambio === 'cargo') && cmp2.some((r) => r.objeto === 'cargo' && r.ref === X.id && r.cambio === 'renombre'),
      'comparar fechas ve el cambio de cargo de la plaza y el renombre')
    const v2 = o(await admin.from('empleado_version').select('numero, campos, vigencia, telefono').eq('empleado_id', persona.id).order('numero'))
    ok(v2.length === 2 && v2[1].campos.includes('cargo') && v2[1].campos.includes('telefono') && v2[0].telefono === '04141234567' && !abierto(v2[0].vigencia),
      'la persona tiene su versión 2 (cargo y teléfono) y la 1 quedó cerrada con el teléfono de antes')
    const lc = await lector.c.from('empleado_version').select('cedula').eq('empleado_id', persona.id)
    ok(!!lc.error, `la cédula de una versión no sale por la API (${lc.error?.code ?? 'salió'})`)
    const ln = o(await lector.c.from('empleado_version').select('numero, nombre_completo').eq('empleado_id', persona.id))
    ok(ln.length === 2, 'con «estructura · ver», el lector ve las versiones (sin lo sensible)')
    const vl = o(await lector.c.rpc('versiones_empleado', { p_id: persona.id }))
    const va = o(await autor.c.rpc('versiones_empleado', { p_id: persona.id }))
    ok(vl.length === 2 && vl.every((v) => v.cedula === null && v.telefono === null) && va[0]?.cedula === cedula,
      'versiones_empleado: al lector sin lo sensible; a quien trabaja el padrón, con la cédula')

    // ── L3 · la plaza vuelve a su cargo, la baja que choca, la fusión ──
    const baja = await prop(autor, 'dar_de_baja_cargo', { p_id: X.id, p_motivo: 'prueba: tiene plazas' }, 'prueba: baja con plazas')
    ok(!!baja.error && /plaza\(s\) vigentes/.test(baja.error.message), `dar de baja un cargo con plazas choca en el acto: «${baja.error?.message?.slice(0, 80)}»`)
    const fu0 = await prop(autor, 'fusionar_cargos', { p_absorbido: ca.id, p_queda: ca.id }, 'prueba: fusionar consigo mismo')
    ok(!!fu0.error, 'un cargo no se fusiona consigo mismo')
    const r4 = await prop(autor, 'cambiar_cargo_plaza', { p_ref: P, p_cargo_id: C1, p_motivo: 'prueba: vuelve' }, 'prueba: la plaza vuelve a su cargo')
    const r5 = await prop(autor, 'ajustar_cargo', { p_id: X.id }, `prueba: ${X.nombre} vuelve a su nombre`, { nombre: X.nombre, nivel: X.nivel ?? '' })
    const r6 = await prop(autor, 'fusionar_cargos', { p_absorbido: ca.id, p_queda: cb.id, p_motivo: 'prueba de fusión' }, 'prueba: A se fusiona en B')
    ok(!r4.error && !r5.error && !r6.error, `L3 propuesto (${r4.error?.message ?? r5.error?.message ?? r6.error?.message ?? 'ok'})`)
    await enviarYAprobar()
    ok((await plazaHoy(P)).cargo_id === C1, 'la plaza dueña volvió a su cargo (otra versión, la historia queda)')
    const aF = o(await org.from('cargo').select('activo, reemplazado_por').eq('id', ca.id).single())
    const bF = o(await org.from('cargo').select('nombres_anteriores').eq('id', cb.id).single())
    const plAF = await plazaHoy(plA.ref)
    const ocuF = o(await org.from('ocupacion').select('id').eq('plaza_ref', plA.ref).eq('empleado_id', persona.id).filter('vigencia', 'cs', `[${hoy},${hoy}]`))
    const vb = o(await org.from('cargo_proceso').select('id, vigencia').eq('cargo_id', cb.id).eq('proceso_ref', procesoV.ref).eq('rol', 'apoya')).filter((x) => abierto(x.vigencia))
    const va2 = o(await org.from('cargo_proceso').select('id, vigencia').eq('cargo_id', ca.id).eq('proceso_ref', procesoV.ref)).filter((x) => abierto(x.vigencia))
    ok(!aF.activo && aF.reemplazado_por === cb.id && (bF.nombres_anteriores ?? []).some((n) => n.nombre === nombreA),
      'fusión: el absorbido quedó histórico, reemplazado por el que queda, y su nombre entre los anteriores del que queda')
    ok(plAF?.cargo_id === cb.id && ocuF.length === 1 && vb.length === 1 && va2.length === 0,
      'fusión: su plaza (con su ocupante) y su vínculo con el proceso pasaron al que queda')

    // ── L4 · egreso, cerrar la plaza, baja del cargo sin plazas ──
    const r7 = await prop(autor, 'egreso_persona', { p_id: persona.id, p_motivo: 'Renuncia (prueba)' }, 'prueba: egreso')
    const r8 = await prop(autor, 'cerrar_plaza', { p_ref: plA.ref, p_motivo: 'prueba: se cierra la plaza' }, 'prueba: cerrar la plaza')
    const r9 = await prop(autor, 'dar_de_baja_cargo', { p_id: cb.id, p_motivo: 'prueba: sin plazas' }, 'prueba: baja del cargo')
    ok(!r7.error && !r8.error && !r9.error, `L4 propuesto: egreso, cierre y baja en orden (${r7.error?.message ?? r8.error?.message ?? r9.error?.message ?? 'ok'})`)
    const { data: c7 } = await autor.c.schema('org').from('cambio').select('args').eq('id', r7.data?.cambio).single()
    ok(c7 && !('p_motivo' in (c7.args ?? {})), 'el motivo del egreso no queda en el lote visible')
    await enviarYAprobar()
    const pf = o(await admin.from('empleados').select('activo, fecha_egreso, motivo_egreso').eq('id', persona.id).single())
    const ocuE = o(await org.from('ocupacion').select('id').eq('empleado_id', persona.id).filter('vigencia', 'cs', `[${hoy},${hoy}]`))
    const bE = o(await org.from('cargo').select('activo').eq('id', cb.id).single())
    ok(!pf.activo && pf.fecha_egreso === hoy && pf.motivo_egreso === 'Renuncia (prueba)' && ocuE.length === 0, 'egreso: inactiva desde hoy, con su motivo, y sin ocupación vigente')
    ok(!bE.activo && !(await plazaHoy(plA.ref)), 'la plaza cerrada y el cargo sin plazas, histórico')
    const me = await autor.c.from('empleados').select('motivo_egreso').eq('id', persona.id)
    ok(!!me.error, `el motivo del egreso no sale por la API (${me.error?.code ?? 'salió'})`)
    const v3 = o(await admin.from('empleado_version').select('numero, activo').eq('empleado_id', persona.id).order('numero'))
    ok(v3.length === 3 && v3[2].activo === false, `la persona tiene ${v3.length} versiones: alta, edición, egreso`)
  }
} finally {
  // Como estaba: lo de prueba se borra (clave de servicio), el cargo renombrado recupera sus nombres anteriores.
  // Red de seguridad si la prueba se cayó a mitad: la plaza dueña vuelve a su versión de siempre y los cargos reales,
  // a como estaban.
  if (limpiar.cargos.length) await org.from('cargo_proceso').delete().in('cargo_id', limpiar.cargos)
  const pv = await plazaHoy(P)
  if (pv && pv.cargo_id !== C1) {
    await org.from('plaza').delete().eq('id', pv.id)
    const previa = o(await org.from('plaza').select('id, vigencia').eq('ref', P).is('escenario_id', null).eq('cargo_id', C1)).find((v) => typeof v.vigencia === 'string' && v.vigencia.endsWith(`,${hoy})`))
    if (previa) await org.from('plaza').update({ vigencia: previa.vigencia.replace(`,${hoy})`, ',)') }).eq('id', previa.id)
  }
  const idsSnap = new Set(snapC1.map((x) => x.id))
  const ahoraC1 = await todo(admin, 'org', (s) => s.from('cargo_proceso').select('id').eq('cargo_id', C1))
  const nuevosC1 = ahoraC1.filter((x) => !idsSnap.has(x.id)).map((x) => x.id)
  for (let i = 0; i < nuevosC1.length; i += 100) await org.from('cargo_proceso').delete().in('id', nuevosC1.slice(i, i + 100))
  for (const x of snapC1) await org.from('cargo_proceso').update({ vigencia: x.vigencia, nota: x.nota, estado: x.estado, plaza_ref: x.plaza_ref }).eq('id', x.id)
  for (const c of [cargos.find((x) => x.id === C1), X]) {
    const ahora = o(await org.from('cargo').select('activo').eq('id', c.id).single())
    if (!ahora.activo && c.activo) await org.from('cargo').update({ activo: true, visto_hasta: null, reemplazado_por: null, nota: null }).eq('id', c.id)
  }
  for (const ref of limpiar.plazas) {
    await org.from('ocupacion').delete().eq('plaza_ref', ref)
    await org.from('plaza').delete().eq('ref', ref)
  }
  for (const id of limpiar.personas) {
    await org.from('ocupacion').delete().eq('empleado_id', id)
    await admin.from('empleados').delete().eq('id', id)
  }
  if (limpiar.cargos.length) {
    await org.from('cargo_proceso').delete().in('cargo_id', limpiar.cargos)
    // Las versiones de la plaza dueña con el cargo de prueba quedaron reemplazadas el mismo día (vacías): se van.
    await org.from('plaza').delete().in('cargo_id', limpiar.cargos).eq('vigencia', 'empty')
    const { error } = await org.from('cargo').delete().in('id', limpiar.cargos)
    if (error) console.log(`(no se pudieron borrar los cargos de prueba: ${error.message})`)
  }
  await org.from('cargo').update({ nombres_anteriores: X.nombres_anteriores ?? [] }).eq('id', X.id)
  await org.from('escenario').update({ estado: 'descartado' }).eq('tipo', 'cambios').eq('estado', 'borrador').eq('creado_por', autor.id)
}
const fin = await plazaHoy(P)
ok(fin?.cargo_id === C1 && (o(await org.from('cargo').select('nombre').eq('id', X.id).single())).nombre === X.nombre, 'quedó como estaba: la plaza con su cargo y el cargo con su nombre')

console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien.')
process.exit(fallos ? 1 : 0)
