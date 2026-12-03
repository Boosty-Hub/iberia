'use client'

import '@xyflow/react/dist/base.css'
import dagre from '@dagrejs/dagre'
import { Background, BackgroundVariant, Controls, MarkerType, Position, ReactFlow, type Edge, type Node } from '@xyflow/react'
import { useRouter } from 'next/navigation'
import { useMemo } from 'react'

/**
 * El dibujo de dependencias del mapa de JD: cada caja es una tabla y cada flecha va de la que depende a la que usa
 * (línea → cabecera, pedido → cliente). Se dispone con dagre de izquierda a derecha; un clic abre la ficha de la tabla.
 * Solo dibuja: qué entra lo decide la página. También dibuja el recorrido de las orquestaciones: entonces hay cajas que
 * no son tablas (la app de ventas, cada paso) y llevan su propio `href` (o `null`, si no abren nada).
 */

export type NodoGrafo = {
  id: string
  nombre: string
  detalle: string
  filas: string
  centro?: boolean
  tono: 'marca' | 'propia' | 'variante' | 'vista' | 'tecnica' | 'app' | 'paso'
  /** Adónde lleva el clic; sin él, a la ficha de la tabla. `null`: la caja no abre nada. */
  href?: string | null
}
export type AristaGrafo = { id: string; de: string; a: string; tipo: string; titulo: string; etiqueta?: string }

const ANCHO = 190
const ALTO = 62

const COLOR_ARISTA: Record<string, string> = {
  vista: '#1f8a5b',
  diccionario: '#3f3a37',
  conocida: '#D4332C',
  detalle: '#D4332C',
  clave: '#a8a29e',
  copia: '#d6a54a',
  // Orquestaciones: el dato sale de una tabla (lee), entra a una (escribe) o pasa de un paso al siguiente
  lee: '#1f8a5b',
  escribe: '#D4332C',
  sigue: '#3f3a37',
  llama: '#8a817c',
}

const PUNTEADA = new Set(['clave', 'copia', 'llama'])

const FONDO: Record<NodoGrafo['tono'], string> = {
  marca: '#ffffff',
  propia: '#fff4f3',
  variante: '#fdf8ec',
  vista: '#effaf4',
  tecnica: '#f4f3f2',
  app: '#f1f5ff',
  paso: '#ffffff',
}

const ARIA = {
  'node.a11yDescription.default': 'Enter abre la ficha de la tabla.',
  'node.a11yDescription.keyboardDisabled': 'Enter abre la ficha de la tabla.',
  'edge.a11yDescription.default': 'Dependencia entre tablas.',
  'controls.ariaLabel': 'Controles del dibujo',
  'controls.zoomIn.ariaLabel': 'Acercar',
  'controls.zoomOut.ariaLabel': 'Alejar',
  'controls.fitView.ariaLabel': 'Ajustar a la vista',
  'controls.interactive.ariaLabel': 'Activar o desactivar la interacción',
  'handle.ariaLabel': 'Punto de unión',
}

export function GrafoJde({
  nodos,
  aristas,
  rutaFicha,
  alto = 560,
  etiqueta = 'Dependencias entre tablas',
}: {
  nodos: NodoGrafo[]
  aristas: AristaGrafo[]
  rutaFicha: string
  alto?: number
  etiqueta?: string
}) {
  const router = useRouter()
  const { nodes, edges } = useMemo(() => disponer(nodos, aristas), [nodos, aristas])
  if (!nodos.length) return <p className="px-4 py-10 text-center text-sm text-marca-500">No hay dependencias que dibujar con estos filtros.</p>
  return (
    <div style={{ height: alto }} className="overflow-hidden rounded-xl border border-[var(--borde)] bg-[#fbfaf9]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
        minZoom={0.08}
        maxZoom={1.8}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        nodesFocusable
        edgesFocusable={false}
        onNodeClick={(_e, n) => {
          const href = (n.data as { href?: string | null }).href
          if (href !== null) router.push(href ?? `${rutaFicha}/${encodeURIComponent(n.id)}`)
        }}
        proOptions={{ hideAttribution: true }}
        ariaLabelConfig={ARIA}
        aria-label={etiqueta}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#e3e0dd" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}

function disponer(nodos: NodoGrafo[], aristas: AristaGrafo[]): { nodes: Node[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph({ multigraph: true })
  g.setGraph({ rankdir: 'LR', nodesep: 18, ranksep: 90, marginx: 10, marginy: 10 })
  g.setDefaultEdgeLabel(() => ({}))
  for (const n of nodos) g.setNode(n.id, { width: ANCHO, height: ALTO })
  for (const a of aristas) if (g.hasNode(a.de) && g.hasNode(a.a)) g.setEdge(a.de, a.a, {}, a.id)
  dagre.layout(g)
  const nodes: Node[] = nodos.map((n) => {
    const p = g.node(n.id)
    return {
      id: n.id,
      position: { x: (p?.x ?? 0) - ANCHO / 2, y: (p?.y ?? 0) - ALTO / 2 },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      data: {
        href: n.href,
        label: (
          <div className="text-left" title={n.detalle}>
            <p className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[12.5px] font-semibold text-marca-900">{n.nombre}</span>
              <span className="text-[10.5px] tabular-nums text-marca-400">{n.filas}</span>
            </p>
            <p className="line-clamp-2 text-[10.5px] leading-tight text-marca-500">{n.detalle}</p>
          </div>
        ),
      },
      style: {
        width: ANCHO,
        height: ALTO,
        padding: '6px 9px',
        borderRadius: 12,
        border: n.centro ? '2px solid #D4332C' : '1px solid #e3e0dd',
        background: FONDO[n.tono],
        cursor: n.href === null ? 'default' : 'pointer',
        boxShadow: '0 1px 2px rgba(40,30,25,.06)',
      },
    }
  })
  const edges: Edge[] = aristas.map((a) => ({
    id: a.id,
    source: a.de,
    target: a.a,
    type: 'smoothstep',
    style: { stroke: COLOR_ARISTA[a.tipo] ?? '#a8a29e', strokeWidth: a.tipo === 'clave' ? 1 : 1.6, strokeDasharray: PUNTEADA.has(a.tipo) ? '4 3' : undefined },
    label: a.etiqueta,
    labelStyle: { fontSize: 10, fill: '#57534e' },
    labelBgStyle: { fill: '#fbfaf9' },
    markerEnd: { type: MarkerType.ArrowClosed, color: COLOR_ARISTA[a.tipo] ?? '#a8a29e', width: 14, height: 14 },
    ariaLabel: a.titulo,
  }))
  return { nodes, edges }
}

/** La leyenda de las flechas, para ponerla al lado del dibujo. */
export function LeyendaGrafo({ tipos }: { tipos: { tipo: string; etiqueta: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-marca-600">
      {tipos.map((t) => (
        <li key={t.tipo} className="flex items-center gap-1.5">
          <svg width="26" height="8" aria-hidden>
            <line x1="0" y1="4" x2="26" y2="4" stroke={COLOR_ARISTA[t.tipo] ?? '#a8a29e'} strokeWidth="2" strokeDasharray={PUNTEADA.has(t.tipo) ? '4 3' : undefined} />
          </svg>
          {t.etiqueta}
        </li>
      ))}
    </ul>
  )
}
