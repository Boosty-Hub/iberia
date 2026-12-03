/**
 * Convierte lo que leyó `extraer-orquestaciones.mjs` en el mapa de las orquestaciones: qué recibe cada una, qué hace
 * paso a paso y en qué tablas y columnas de JD lee o escribe. Lo usa `armar-mapa.mjs`; no se conecta a nada.
 *
 * Qué tan seguro es cada cruce con una columna (`seguro`):
 *  - lectura de tabla (data request): exacto, JD lo dice (`F4211.LITM`);
 *  - pantalla de JD (form request): la pantalla escribe en sus tablas, pero el control no dice su columna: se propone
 *    la más parecida por el nombre del control o de la variable, y queda «probable»;
 *  - conector con SQL: las tablas y columnas salen del SQL del script.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import path from 'node:path'
import { APLICACIONES } from './conocimiento.mjs'

/** Palabras que dicen lo mismo en los nombres de XSALE, los títulos de las pantallas y el diccionario de JD. */
const SINONIMOS = {
  nro: 'numero',
  num: 'numero',
  no: 'numero',
  n: 'numero',
  number: 'numero',
  numero: 'numero',
  monto: 'importe',
  total: 'importe',
  importe: 'importe',
  amount: 'importe',
  cod: 'codigo',
  codigo: 'codigo',
  code: 'codigo',
  direccion: 'direccion',
  address: 'direccion',
  dir: 'direccion',
  fecha: 'fecha',
  fcha: 'fecha',
  date: 'fecha',
  doc: 'documento',
  documento: 'documento',
  document: 'documento',
  cant: 'cantidad',
  cantidad: 'cantidad',
  quantity: 'cantidad',
  und: 'unidades',
  unidades: 'unidades',
  units: 'unidades',
  art: 'articulo',
  articulo: 'articulo',
  item: 'articulo',
  producto: 'articulo',
  orden: 'orden',
  order: 'orden',
  pedido: 'orden',
  comp: 'compra',
  compra: 'compra',
  oc: 'compra',
  moneda: 'moneda',
  currency: 'moneda',
  tasa: 'cambio',
  cambio: 'cambio',
  rate: 'cambio',
  exchange: 'cambio',
  deposito: 'deposito',
  recibo: 'recibo',
  receipt: 'recibo',
  cuenta: 'cuenta',
  account: 'cuenta',
  razon: 'razon',
  reason: 'razon',
  tipo: 'tipo',
  type: 'tipo',
  observaciones: 'observacion',
  observacion: 'observacion',
  pendiente: 'pendiente',
  open: 'pendiente',
  cancelacion: 'cancelacion',
  um: 'medida',
  medida: 'medida',
  uom: 'medida',
}
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'o', 'en', 'a', 'por', 'para', 'the', 'of', 'to', 'f', 'jde', 'vendedor'])

const plano = (s) =>
  (s ?? '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const palabras = (s) => [
  ...new Set(
    plano(s)
      .split(' ')
      .filter((p) => p && !VACIAS.has(p) && !/^\d+$/.test(p))
      .map((p) => SINONIMOS[p] ?? p),
  ),
]

/** La columna más parecida a un texto (título del control o variable de XSALE), o null si no hay una clara. */
function parecida(texto, candidatas) {
  const q = palabras(texto)
  if (!q.length) return null
  let mejor = null
  let segundo = 0
  for (const c of candidatas) {
    const w = new Set([...palabras(c.nombre), ...palabras(c.ingles)])
    const comunes = q.filter((p) => w.has(p)).length
    // Todas las palabras si son una o dos; al menos 60 % si son más
    const basta = q.length <= 2 ? comunes === q.length : comunes / q.length >= 0.6
    const puntos = (basta ? comunes / q.length : 0) + (c.item && plano(texto).replace(/ /g, '') === c.item.toLowerCase() ? 1 : 0)
    if (puntos > (mejor?.puntos ?? 0)) {
      segundo = mejor?.puntos ?? 0
      mejor = { ...c, puntos }
    } else if (puntos > segundo) segundo = puntos
  }
  return mejor && mejor.puntos > 0 && mejor.puntos > segundo ? mejor : null
}

const leerJson = (f) => JSON.parse(readFileSync(f, 'utf8'))

/**
 * @param {object} ctx
 * @param {string} ctx.base           carpeta con las extracciones fechadas (JDE_MAPA_DIR)
 * @param {(n: string) => string|null} ctx.resolver   nombre de tabla → id (prefiere PRODDTA)
 * @param {Record<string, {columnas: string[][]}>} ctx.detalle
 * @param {Map<string, string>} ctx.nombreEn          ítem → nombre en inglés
 * @param {Map<string, string>} [ctx.oficial]         objeto de JD (tabla, vista, aplicación) → su nombre en F9860
 */
export function armarOrquestaciones({ base, resolver, detalle, nombreEn, oficial = new Map() }) {
  const carpeta = readdirSync(base)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && existsSync(path.join(base, d, 'orquestaciones', '_resumen.json')))
    .sort()
    .pop()
  if (!carpeta) return null
  const dir = path.join(base, carpeta, 'orquestaciones')
  const resumen = leerJson(path.join(dir, '_resumen.json'))
  const piezas = new Map(
    readdirSync(dir)
      .filter((f) => /^[A-Z]{3}_.*\.json$/.test(f))
      .map((f) => {
        const p = leerJson(path.join(dir, f))
        return [p.omw, p]
      }),
  )

  const columnasDe = (tid) =>
    (detalle[tid]?.columnas ?? []).map((c) => ({
      tabla: tid,
      col: c[0],
      item: c[1],
      nombre: c[2],
      ingles: nombreEn.get(c[1]) ?? '',
    }))
  /** `F4211.OORN` (alias de JD: tabla + ítem) → la columna física. */
  const columnaDeAlias = (alias) => {
    const [tn, item] = alias.split('.')
    const tid = resolver(tn)
    const c = tid ? columnasDe(tid).find((x) => x.item === item) : null
    return {
      tabla: tid,
      tablaNombre: tn,
      item,
      col: c?.col ?? null,
      nombre: c?.nombre ?? nombreEn.get(item) ?? null,
    }
  }
  const valorDe = (v) =>
    (v ?? [])
      .map((x) => x.content ?? x.specialValueString)
      .filter((x) => x !== undefined && x !== '')
      .join(' y ')

  /** Una pieza (solicitud de servicio o regla) convertida en paso legible. */
  function paso(def, rama, nivel) {
    const pieza = piezas.get(def.omwObjectName)
    const meta = pieza?.meta ?? {}
    const pasosSr = meta.serviceRequestSteps ?? []
    const base = {
      nombre: def.name,
      omw: def.omwObjectName ?? null,
      rama,
      nivel,
      entradas: (def.transformations ?? []).map((t) => ({
        de: t.input || null,
        a: t.output,
        defecto: t.defaultValue || null,
      })),
      salidas: [],
      leido: !!pieza,
    }
    if (def.type === 'Rule') {
      return {
        ...base,
        tipo: 'regla',
        condicion: (meta.conditions ?? [])
          .map((c) => `${c.value1?.value ?? '?'} ${c.operator} ${c.value2?.literalValue ? c.value2.value : (c.value2?.value ?? '?')}`)
          .join(meta.matchType === 'any' ? ' o ' : ' y '),
        salidas: def.outputMappings?.ruleOutputMapping ? [def.outputMappings.ruleOutputMapping.name] : [],
      }
    }
    const sr = pasosSr[0] ?? {}
    if (sr.type === 'dataRequest') {
      const d = sr.dataRequest
      const variables = (d.variableNames ?? '').split('|')
      const columnas = (d.returnControlIDs ?? '')
        .split('|')
        .filter(Boolean)
        .map((a, i) => ({
          ...columnaDeAlias(a),
          variable: variables[i] ?? null,
        }))
      const agregados = (d.aggregation?.aggregations ?? []).map((a) => ({
        ...columnaDeAlias(a.column),
        variable: a.aggregation ?? null,
      }))
      const filtros = (d.query?.complexQuery ?? [])
        .flatMap((q) => q.query?.condition ?? [])
        .map((c) => ({
          ...columnaDeAlias(c.controlId),
          operador: c.operatorString,
          valor: valorDe(c.value),
        }))
      const tablas = [...new Set([...columnas, ...agregados, ...filtros].map((c) => c.tabla).filter(Boolean))]
      return {
        ...base,
        tipo: 'lectura',
        objetivo: d.targetName,
        objetivoTipo: d.targetType === 'view' ? 'vista de negocio' : 'tabla',
        objetivoNombre: oficial.get(d.targetName) ?? null,
        agregado: d.dataServiceType === 'AGGREGATION',
        columnas: [...columnas, ...agregados],
        filtros,
        toca: tablas.map((tabla) => ({ tabla, uso: 'lee', seguro: true })),
        salidas: [d.dataSetVariableName].filter(Boolean),
      }
    }
    if (sr.type === 'formRequest') {
      const app = sr.appOID?.split('_')[0]
      const conocida = APLICACIONES[app]
      // Una aplicación propia (P55…–P59…) suele escribir en la tabla del mismo número (P55xxxx → F55xxxx)
      const exacta = (n) => {
        const id = resolver(n)
        return id?.endsWith('.' + n) ? id : null
      }
      const deducida = !conocida && /^P5[5-9]/.test(app ?? '') ? exacta('F' + app.slice(1)) : null
      const escribeEn = conocida ? conocida.escribe.map((n) => resolver(n)).filter(Boolean) : deducida ? [deducida] : []
      const candidatas = escribeEn.flatMap(columnasDe).filter((c) => !/^(USER|PID|JOBN|UPMJ|UPMT|TDAY|UKID)$/.test(c.item))
      const graba = pasosSr.some(
        (f) =>
          (f.formActions ?? []).some((a) => a.type === 'action' && /^(ok|añadir|guardar|save|add|aceptar|seleccionar)$/i.test(a.title ?? '')) &&
          (f.formActions ?? []).some((a) => a.type === 'input' || a.type === 'detail'),
      )
      // Si el control es de una pantalla estándar conocida, su columna es segura; si no, se propone la más parecida
      const campo = (formulario, variable, control, titulo, grilla) => {
        const fijo = conocida?.controles?.[formulario]?.[control]
        let col = null
        if (fijo) {
          const [tn, item] = fijo.split('.')
          const tid = resolver(tn)
          col = candidatas.find((c) => c.tabla === tid && c.item === item) ?? null
        }
        const seguro = !!col
        col ??= parecida(titulo || variable, candidatas) ?? parecida(variable, candidatas)
        return {
          variable,
          control,
          titulo: titulo ?? null,
          grilla,
          columna: col
            ? {
                tabla: col.tabla,
                col: col.col,
                item: col.item,
                nombre: col.nombre,
                seguro,
              }
            : null,
        }
      }
      const formularios = pasosSr
        .filter((f) => f.type === 'formRequest')
        .map((f) => {
          const formulario = f.appOID?.split('_')[1]
          const campos = []
          const acciones = []
          for (const a of f.formActions ?? []) {
            if (a.type === 'input') {
              campos.push({
                ...campo(formulario, a.input, a.mappedTo, a.title, false),
                filtro: a.action === 'SetQBEValue',
              })
            } else if (a.type === 'detail') for (const r of a.rowData ?? []) campos.push(campo(formulario, r.input, r.mappedTo, null, true))
            else if (a.type === 'action' && a.title && a.controlID !== 'return') acciones.push(a.title)
          }
          const devuelve = Object.values(f.returnControls?.formControlMap ?? {}).map((r) => {
            const fijo = conocida?.controles?.[formulario]?.[r.controlID]
            return {
              control: r.controlID,
              variable: r.variable,
              titulo: r.title,
              columna: fijo ?? null,
            }
          })
          return {
            app: f.appOID?.split('_')[0],
            formulario,
            version: f.version ?? null,
            titulo: f.formTitle ?? null,
            campos,
            acciones,
            devuelve,
          }
        })
      return {
        ...base,
        tipo: 'pantalla',
        app,
        appNombre: conocida?.d ?? oficial.get(app) ?? null,
        graba,
        formularios,
        toca: escribeEn.map((tabla) => ({
          tabla,
          uso: graba ? 'escribe' : 'lee',
          seguro: !!conocida,
          via: conocida ? 'conocida' : 'deducida',
        })),
        salidas: formularios.flatMap((f) => f.devuelve.map((d) => d.variable)),
      }
    }
    if (sr.type === 'connector') {
      const c = sr.connectorRequest ?? {}
      // Sin comentarios: una línea comentada con SQL no es algo que el conector haga
      const script = (c.groovyScript ?? '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      const sql = [...script.matchAll(/\b(SELECT|UPDATE|INSERT\s+INTO|DELETE\s+FROM)\b[\s\S]{0,200}?\.(F[0-9][0-9A-Z]{2,8})\b/gi)].map((m) => ({
        operacion: m[1].split(/\s+/)[0].toUpperCase(),
        tabla: resolver(m[2]),
        tablaNombre: m[2],
      }))
      const columnasSet = [...script.matchAll(/SET\s+([\s\S]+?)\s+WHERE/gi)].flatMap((m) =>
        [...m[1].matchAll(/\b([A-Z]{2}[A-Z0-9]{2,6})\s*=/g)].map((x) => x[1]),
      )
      const unicos = [...new Map(sql.map((s) => [`${s.operacion}:${s.tablaNombre}`, s])).values()]
      return {
        ...base,
        tipo: 'conector',
        conexion: `${c.connectionType ?? ''} ${c.connectionKey ?? ''}`.trim(),
        sql: unicos,
        columnasQueCambia: [...new Set(columnasSet)],
        script: script.slice(0, 4000),
        toca: unicos
          .filter((s) => s.tabla)
          .map((s) => ({
            tabla: s.tabla,
            uso: s.operacion === 'SELECT' ? 'lee' : 'escribe',
            seguro: true,
            via: 'sql',
          })),
        salidas: (c.outputs ?? []).map((o) => o.output),
        sqlDirecto: unicos.some((s) => s.operacion !== 'SELECT'),
      }
    }
    // Script propio (Groovy o Java)
    const script = pasosSr[0]?.customRequest?.groovyScript ?? pasosSr[0]?.groovyScript ?? JSON.stringify(pasosSr[0] ?? {}).slice(0, 2000)
    return {
      ...base,
      tipo: 'script',
      script: typeof script === 'string' ? script.slice(0, 3000) : null,
      toca: [],
    }
  }

  function pasos(lista, rama = null, nivel = 0, acc = []) {
    for (const def of lista ?? []) {
      acc.push(paso(def, rama, nivel))
      if (def.trueActions?.length) pasos(def.trueActions, 'si', nivel + 1, acc)
      if (def.falseActions?.length) pasos(def.falseActions, 'no', nivel + 1, acc)
    }
    return acc
  }

  const orquestaciones = []
  for (const p of piezas.values()) {
    if (p.tipo !== 'ORCH') continue
    const m = p.meta ?? {}
    const todos = pasos(m.orchestrationSteps)
    const toca = new Map()
    for (const s of todos)
      for (const t of s.toca ?? []) {
        const k = `${t.tabla}|${t.uso}`
        if (!toca.has(k)) toca.set(k, { ...t, pasos: [s.nombre] })
        else toca.get(k).pasos.push(s.nombre)
      }
    const escribe = [...toca.values()].some((t) => t.uso === 'escribe')
    const entradas = (m.inputTypes ?? []).map((i) => ({
      nombre: i.name,
      tipo: i.type,
      campos: i.array?.map((a) => ({ nombre: a.name, tipo: a.type })) ?? null,
    }))
    orquestaciones.push({
      nombre: p.nombre,
      omw: p.omw,
      categoria: m.category || null,
      descripcion: m.description || null,
      actualizada: m.updateTime ? new Date(m.updateTime).toISOString().slice(0, 10) : null,
      producto: m.productCode ?? null,
      // entra: graba en JD · sale: una lista que baja la app (solo lee tablas, sin parámetros) · consulta: lo demás
      direccion: escribe ? 'entra' : !entradas.length && todos.every((s) => s.tipo === 'lectura') ? 'sale' : 'consulta',
      entradas,
      salidaScript: m.groovyOutputScript ? m.groovyOutputScript.slice(0, 3000) : null,
      pasos: todos,
      toca: [...toca.values()],
      sqlDirecto: todos.some((s) => s.sqlDirecto),
    })
  }
  orquestaciones.sort(
    (a, b) => ({ entra: 0, consulta: 1, sale: 2 })[a.direccion] - { entra: 0, consulta: 1, sale: 2 }[b.direccion] || a.nombre.localeCompare(b.nombre),
  )
  return {
    extraccion: {
      carpeta,
      inicio: resumen.inicio,
      servidor: resumen.servidor,
      entorno: resumen.entorno,
      errores: resumen.errores?.length ?? 0,
    },
    lista: orquestaciones,
  }
}
