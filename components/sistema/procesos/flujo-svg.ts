import { COLORES_CARRIL, ENLACE_CARRIL, SIMBOLOS, nombreCarril, type ContenidoFlujo, type DocNodo, type Maqueta, type NodoMaquetado } from '@/lib/plataforma/flujos'

/**
 * El diagrama de carriles en SVG, calcado del prototipo aprobado (`plataforma/_trabajo/flujos/prototipo.html`): una
 * columna por carril (cargo), una fila por precedencia, las vueltas atrás punteadas por la derecha y las etiquetas de
 * las decisiones encima de las flechas. Devuelve el marcado: cada nodo es un `<g role="button" tabindex="0" data-id>`
 * y el componente escucha el clic y el teclado en el contenedor.
 */

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export function partir(texto: string, ancho: number, max: number): string[] {
  const cpl = Math.max(8, Math.floor(ancho / 6.1))
  const out: string[] = []
  let l = ''
  for (const w of String(texto).split(/\s+/)) {
    if ((l + ' ' + w).trim().length > cpl) { if (l) out.push(l); l = w } else l = (l + ' ' + w).trim()
  }
  if (l) out.push(l)
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s*\S*$/, '') + '…' }
  return out
}

function simbolo(tipo: string, x: number, y: number) {
  const c = '#706a67'
  if (tipo === 'operacion') return `<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="${c}"/>`
  if (tipo === 'control') return `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="none" stroke="${c}"/>`
  if (tipo === 'transporte') return `<path d="M${x - 6},${y - 2.5} H${x + 1} V${y - 5.5} L${x + 6},${y} L${x + 1},${y + 5.5} V${y + 2.5} H${x - 6} Z" fill="none" stroke="${c}"/>`
  if (tipo === 'almacenamiento') return `<path d="M${x - 5},${y - 4} H${x + 5} L${x},${y + 5} Z" fill="none" stroke="${c}"/>`
  return `<text x="${x - 4}" y="${y + 4}" font-size="10" fill="${c}">D</text>`
}

type Caja = NodoMaquetado & { lineas: string[]; w: number; h: number; cx: number; y: number; cy: number; docs: DocNodo[] }

export function svgDiagrama(c: ContenidoFlujo, m: Maqueta, disponible: number, sel: string | null, etiquetaDoc: (d: DocNodo) => string, nombre: string): { svg: string; ancho: number } {
  const n = Math.max(c.carriles.length, 1)
  const LW = Math.min(290, Math.max(176, Math.floor((Math.max(disponible, 600) - 2) / n)))
  const NW = LW - 30
  const CAB = 64
  const GAP = 38
  const PAD = 18
  const cajas = m.nodos as Caja[]
  const porId = m.porId as Record<string, Caja>
  for (const x of cajas) {
    if (x.tipo === 'decision') { x.lineas = partir(x.texto, NW - 54, 3); x.w = NW - 10; x.h = 30 + x.lineas.length * 14 }
    else if (x.tipo === 'inicio' || x.tipo === 'fin') { x.lineas = partir(x.texto, NW - 30, 2); x.w = Math.min(NW, 40 + Math.max(...x.lineas.map((l) => l.length)) * 6.6); x.h = 18 + x.lineas.length * 14 }
    else {
      x.lineas = partir(x.texto, NW - 22, 5)
      x.docs = (x.documentos ?? []).slice(0, 2)
      x.w = NW
      x.h = 22 + x.lineas.length * 14 + (x.docs.length ? 6 + x.docs.length * 13 : 0)
    }
  }
  const filas = Math.max(0, ...cajas.map((x) => x.fila)) + 1
  const altoFila = Array.from({ length: filas }, (_, f) => Math.max(40, ...cajas.filter((x) => x.fila === f).map((x) => x.h)))
  const yFila: number[] = []
  let y = CAB + PAD
  for (let f = 0; f < filas; f++) { yFila[f] = y; y += altoFila[f] + GAP }
  const W = LW * n
  const H = y + 10
  for (const x of cajas) {
    const k = Math.max(0, m.carriles.indexOf(x.carrilM))
    x.cx = k * LW + LW / 2
    x.y = yFila[x.fila] + (altoFila[x.fila] - x.h) / 2
    x.cy = x.y + x.h / 2
  }
  const s: string[] = []
  s.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Diagrama de carriles: ${esc(nombre)}">`)
  s.push('<defs><marker id="fl-pt" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#706a67"/></marker></defs>')
  c.carriles.forEach((k, i) => {
    const x = i * LW
    const e = ENLACE_CARRIL[k.enlace] ?? { tono: 'gris', texto: k.enlace }
    s.push(`<rect x="${x}" y="0" width="${LW}" height="${H}" fill="${i % 2 ? '#fbfafa' : '#fff'}"/>`)
    s.push(`<line x1="${x + LW}" y1="0" x2="${x + LW}" y2="${H}" stroke="#e7e5e4"/>`)
    s.push(`<rect x="${x}" y="0" width="${LW}" height="${CAB}" fill="#f8f7f7"/><rect x="${x}" y="0" width="${LW}" height="3" fill="${COLORES_CARRIL[i % COLORES_CARRIL.length]}"/>`)
    partir(nombreCarril(k), LW - 20, 2).forEach((l, j) => s.push(`<text x="${x + 10}" y="${22 + j * 14}" font-size="12.5" font-weight="600" fill="#1e1c1b">${esc(l)}</text>`))
    const fill = { ok: '#e6f4ec', sug: '#fff4c7', az: '#e8f0fa', sin: '#fdf3f2', gris: '#efeded' }[e.tono]
    const col = { ok: '#1f7a4d', sug: '#7a4a08', az: '#2c5d9c', sin: '#9c221c', gris: '#474342' }[e.tono]
    const wEt = Math.min(LW - 20, e.texto.length * 5.6 + 14)
    s.push(`<rect x="${x + 10}" y="${CAB - 20}" width="${wEt}" height="15" rx="7.5" fill="${fill}"/><text x="${x + 17}" y="${CAB - 9.5}" font-size="9.5" font-weight="600" fill="${col}">${esc(e.texto)}</text>`)
    if (k.escrito && nombreCarril(k).toLowerCase() !== k.escrito.toLowerCase()) s.push(`<title>${esc(`En el original: «${k.escrito}»`)}</title>`)
  })
  s.push(`<line x1="0" y1="${CAB}" x2="${W}" y2="${CAB}" stroke="#e7e5e4"/>`)
  const ocupaCarril = (carril: string, f1: number, f2: number) => cajas.some((x) => x.carrilM === carril && x.fila > f1 && x.fila < f2)
  const etiquetas: string[] = []
  const validas = c.aristas.filter((z) => porId[z.de] && porId[z.a])
  validas.forEach((a, i) => {
    const o = porId[a.de]
    const d = porId[a.a]
    if (!o || !d) return
    const bajo = (x: Caja) => x.y + x.h
    const gapBajo = (x: Caja) => yFila[x.fila] + altoFila[x.fila] + GAP / 2
    const ladoX = (x: Caja, hacia: number) => x.cx + (hacia > x.cx ? x.w / 2 : -x.w / 2)
    let path: string
    let lx: number
    let ly: number
    let clase = 'fl-arista'
    if (m.vuelta.has(i) || d.fila < o.fila) {
      const xr = Math.max(o.cx + o.w / 2, d.cx + d.w / 2) + 10
      path = `M${o.cx + o.w / 2},${o.cy} H${xr} V${d.cy} H${d.cx + d.w / 2}`
      lx = xr; ly = (o.cy + d.cy) / 2; clase += ' fl-vuelta'
    } else if (d.fila === o.fila) {
      path = `M${ladoX(o, d.cx)},${o.cy} H${ladoX(d, o.cx)}`
      lx = (o.cx + d.cx) / 2; ly = o.cy - 7
    } else {
      let sx = o.cx
      let sy = bajo(o)
      const lateral = o.tipo === 'decision' && d.carrilM !== o.carrilM
      if (lateral) { sx = ladoX(o, d.cx); sy = o.cy }
      const gy = gapBajo(o)
      if (d.carrilM === o.carrilM && !ocupaCarril(d.carrilM, o.fila, d.fila) && !lateral) {
        path = `M${sx},${sy} V${d.y}`; lx = sx + 10; ly = sy + 12
      } else if (!ocupaCarril(d.carrilM, o.fila, d.fila)) {
        path = lateral ? `M${sx},${sy} H${d.cx} V${d.y}` : `M${sx},${sy} V${gy} H${d.cx} V${d.y}`
        lx = lateral ? (sx + d.cx) / 2 : d.cx + 10; ly = lateral ? sy - 7 : gy + 12
        if (lateral && cajas.some((x) => x.fila === o.fila && x !== o && x.cx > Math.min(sx, d.cx) && x.cx < Math.max(sx, d.cx))) {
          path = `M${sx},${sy} H${sx + (d.cx > sx ? 12 : -12)} V${gy} H${d.cx} V${d.y}`; lx = d.cx + 10; ly = gy + 12
        }
      } else {
        const xg = Math.max(0, m.carriles.indexOf(d.carrilM)) * LW + 8
        path = lateral ? `M${sx},${sy} H${sx + (d.cx > sx ? 12 : -12)} V${gy} H${xg} V${d.cy} H${d.cx - d.w / 2}` : `M${sx},${sy} V${gy} H${xg} V${d.cy} H${d.cx - d.w / 2}`
        lx = xg + 12; ly = gy + 12
      }
    }
    s.push(`<path class="${clase}" d="${path}" marker-end="url(#fl-pt)"/>`)
    if (a.etiqueta) etiquetas.push(`<rect class="fl-etq-f" x="${lx - 2}" y="${ly - 10}" width="${a.etiqueta.length * 7 + 6}" height="14" rx="3"/><text class="fl-etq" x="${lx + 1}" y="${ly + 1}">${esc(a.etiqueta)}</text>`)
  })
  s.push(...etiquetas)
  for (const x of cajas) {
    const x0 = x.cx - x.w / 2
    const baja = x.confianza === 'baja' || x.por_confirmar ? ' fl-baja' : ''
    const quien = x.tipo === 'decision' ? 'Decisión' : x.tipo === 'inicio' ? 'Inicio' : x.tipo === 'fin' ? 'Fin' : `Actividad ${m.numero[x.id] ?? ''}`
    const carril = c.carriles.find((k) => k.clave === x.carril)
    const etiqueta = `${quien}: ${x.texto}${carril ? `. Ejecuta: ${nombreCarril(carril)}` : ''}${x.por_confirmar ? '. Por confirmar' : ''}`
    s.push(`<g class="fl-nodo${sel === x.id ? ' fl-sel' : ''}" data-id="${esc(x.id)}" data-tipo="${x.tipo}" tabindex="0" role="button" aria-label="${esc(etiqueta)}">`)
    if (x.tipo === 'decision') {
      s.push(`<polygon class="fl-forma fl-dec${baja}" points="${x.cx},${x.y} ${x.cx + x.w / 2},${x.cy} ${x.cx},${x.y + x.h} ${x.cx - x.w / 2},${x.cy}"/>`)
      x.lineas.forEach((l, j) => s.push(`<text class="fl-t" text-anchor="middle" x="${x.cx}" y="${x.cy - (x.lineas.length - 1) * 7 + j * 14 + 4}">${esc(l)}</text>`))
    } else if (x.tipo === 'inicio' || x.tipo === 'fin') {
      s.push(`<rect class="fl-forma fl-ini" x="${x0}" y="${x.y}" width="${x.w}" height="${x.h}" rx="${x.h / 2}"/>`)
      x.lineas.forEach((l, j) => s.push(`<text class="fl-t fl-t-ini" text-anchor="middle" x="${x.cx}" y="${x.y + 15 + j * 14}">${esc(l)}</text>`))
    } else {
      const sub = x.tipo === 'subproceso'
      s.push(`<rect class="fl-forma${sub ? ' fl-sub' : ''}${x.paralelo ? ' fl-par' : ''}${baja}" x="${x0}" y="${x.y}" width="${x.w}" height="${x.h}" rx="10"/>`)
      if (sub) s.push(`<line x1="${x0 + 7}" y1="${x.y}" x2="${x0 + 7}" y2="${x.y + x.h}" stroke="#2c5d9c"/><line x1="${x0 + x.w - 7}" y1="${x.y}" x2="${x0 + x.w - 7}" y2="${x.y + x.h}" stroke="#2c5d9c"/>`)
      const salto = x.otro_proceso?.codigo ? ` · ↗ ${x.otro_proceso.codigo}` : x.otro_proceso ? ' · ↗ otro proceso' : ''
      s.push(`<text class="fl-t fl-num" x="${x0 + 10}" y="${x.y + 13}">${x.paralelo ? 'en paralelo' : m.numero[x.id] ?? ''}${x.simbolo ? ' · ' + SIMBOLOS[x.simbolo] : ''}${esc(salto)}</text>`)
      if (x.simbolo) s.push(simbolo(x.simbolo, x0 + x.w - 16, x.y + 10))
      x.lineas.forEach((l, j) => s.push(`<text class="fl-t" x="${x0 + 10}" y="${x.y + 28 + j * 14}">${esc(l)}</text>`))
      const max = Math.floor((NW - 30) / 5.6)
      x.docs.forEach((d, j) => {
        const yy = x.y + 28 + x.lineas.length * 14 + 4 + j * 13
        const lab = etiquetaDoc(d)
        s.push(`<text class="fl-t fl-doc" x="${x0 + 10}" y="${yy}">${d.rol === 'genera' ? '↳' : '▤'} ${esc(lab.length > max ? lab.slice(0, max) + '…' : lab)}</text>`)
      })
      if ((x.documentos ?? []).length > 2) s.push(`<text class="fl-t fl-doc" x="${x0 + x.w - 28}" y="${x.y + x.h - 6}">+${x.documentos!.length - 2}</text>`)
    }
    s.push('</g>')
  }
  s.push('</svg>')
  return { svg: s.join(''), ancho: W }
}
