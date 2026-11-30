'use client'

import Link from 'next/link'
import type { DocumentoVivoFicha } from '@/lib/plataforma/ficha-tipos'
import type { Bloque } from '@/lib/plataforma/procesos-vivos'
import { Bloques, Chip } from '@/components/sistema/procesos/bloques'
import { BandaEnvio, DesplegarTodo, EditorSeccion } from '@/components/sistema/procesos/vivos-cliente'

const ESTADO_VERSION: Record<string, string> = {
  vigente: 'vigente',
  transcripcion: 'transcripción por validar',
  historica: 'versión anterior hallada en los archivos',
  borrador: 'tu borrador',
  en_revision: 'en revisión',
  reemplazada: 'reemplazada',
}

/**
 * Un documento vivo dentro de una ficha (30-nov-2026, la descripción del cargo): las mismas piezas de la página del
 * documento —secciones plegables, «✎ Editar sección» al borrador propio, la banda para enviarlo a revisión— y, al
 * guardar, la ficha se vuelve a cargar (`alCambiar`). Lo que se edita va por las funciones de siempre
 * (`sgc.guardar_seccion_documento`, `sgc.enviar_documento`): la vigente no cambia hasta que se aprueba.
 */
export function DocumentoFicha({ d, alCambiar }: { d: DocumentoVivoFicha; alCambiar?: () => void }) {
  const enlaceDe = (codigo: string) => (d.enlaces[codigo] ? `/sistema/nucleo/documentos/${d.enlaces[codigo]}` : null)
  const v = d.version
  return (
    <div className="grid gap-3" data-documento-ficha={d.codigo}>
      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
        <span className="font-mono text-[11px] text-marca-500">{d.codigo}</span>
        {v ? (
          <Chip tono={v.estado === 'vigente' ? 'ok' : 'sugerido'}>
            {v.etiqueta ?? `Versión ${v.numero}`} · {ESTADO_VERSION[v.estado] ?? v.estado}
          </Chip>
        ) : (
          <Chip>Sin texto todavía</Chip>
        )}
        <span className="flex-1" />
        <Link href={d.href} className="font-medium text-acento-700 underline-offset-2 hover:underline">
          Abrir el documento completo ↗
        </Link>
      </div>
      {d.banda && v && <BandaEnvio documento={d.id} version={v.id} tipo={d.banda} alGuardar={alCambiar} />}
      {d.enRevision && (
        <p className="rounded-xl bg-[#e8f0fa] px-3 py-2 text-[12.5px] text-[#2c5d9c]">
          <b>Versión {d.enRevision.numero} en revisión.</b> {d.enRevision.motivo ?? ''} Se decide en la Bandeja de quien aprueba (dueño del proceso y Gestión de la Calidad);
          mientras, no se edita.
        </p>
      )}
      {v?.estado === 'vigente' && d.editable && (
        <p className="text-[11.5px] text-marca-500">«✎ Editar sección» abre tu borrador (versión nueva). La vigente sigue rigiendo hasta que se apruebe.</p>
      )}
      <div className="grid gap-2" data-secciones-documento>
        <DesplegarTodo />
        {d.secciones.map((s, i) => {
          const vacia = !s.bloques.length
          const cuerpo = (
            <details data-seccion-documento open={i < 2 && !vacia} className={`group rounded-xl border ${s.indice === null ? 'border-oro-500 bg-oro-50' : 'border-[var(--borde)] bg-white'}`}>
              <summary className={`flex cursor-pointer list-none items-baseline gap-2 px-3 py-2 text-[13.5px] font-bold [&::-webkit-details-marker]:hidden ${d.editable ? 'pr-28' : ''}`}>
                <span aria-hidden className="text-marca-400 transition group-open:rotate-90">›</span>
                <span className="font-mono text-[11.5px] font-normal text-marca-400">{i + 1}</span>
                <span className="min-w-0">{s.titulo}</span>
                {s.indice === null ? <Chip tono="sugerido">Falta</Chip> : vacia ? <Chip>Sin redactar</Chip> : null}
              </summary>
              <div className="px-3 pt-1 pb-3">
                {vacia ? (
                  <p className="text-[12.5px] text-marca-500">{s.indice === null ? 'Esta sección de la plantilla todavía no tiene texto.' : 'Sin texto todavía.'}</p>
                ) : (
                  <Bloques bloques={s.bloques as Bloque[]} enlaceDe={enlaceDe} />
                )}
              </div>
            </details>
          )
          return d.editable ? (
            <EditorSeccion key={`${v?.id ?? 'x'}-${i}`} documento={d.id} indice={s.indice ?? -1} seccion={{ titulo: s.titulo, bloques: s.bloques as Bloque[] }} alGuardar={alCambiar}>
              {cuerpo}
            </EditorSeccion>
          ) : (
            <div key={i}>{cuerpo}</div>
          )
        })}
      </div>
    </div>
  )
}
