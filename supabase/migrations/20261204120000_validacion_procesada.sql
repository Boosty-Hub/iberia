-- La validación grabada, procesada (4-dic-2026, fases 2 y 3).
--
-- Al terminar una sesión grabada en la pestaña Flujo, la plataforma la transcribe (Azure Speech por lotes, es-VE,
-- separando quién habla) y la IA (NUC-PRO-IA-05) arma con la transcripción, las marcas por paso, el flujo y la
-- caracterización: una minuta y una PROPUESTA de cambios (al flujo de cada recorrido y a los campos de la
-- caracterización), cada cambio con su cita y su minuto. Nada entra solo: quien valida revisa la propuesta en la vista
-- «Hoy | To-be», marca lo que acepta y con su sesión crea las versiones nuevas (borradores por las funciones de
-- siempre), que se envían a la ruta de un solo paso («Aprobar cambios»).
--
-- 1) Marcas con recorrido y paso (antes solo la sección y la nota).
-- 2) sgc.validacion_resultado: el estado del procesamiento y lo que produjo. Lo escribe solo el servidor.
-- 3) sgc.pedir_resultado_validacion(): lo pide quien grabó (o quien edita procesos) al terminar o para reintentar.
-- 4) Bucket de trabajo para los bloques de audio que se mandan a transcribir (el crudo no se toca).
-- 5) La capacidad de IA NUC-PRO-IA-05 (nace en N0).

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) Marcas por paso del flujo
-- ─────────────────────────────────────────────────────────────────────────────
alter table sgc.validacion_marca add column if not exists flujo_clave text;
alter table sgc.validacion_marca add column if not exists paso_id text;
comment on column sgc.validacion_marca.flujo_clave is 'El recorrido (sgc.flujo.clave) del paso marcado, desde el 4-dic-2026 (validación en la pestaña Flujo).';
comment on column sgc.validacion_marca.paso_id is 'El id del nodo marcado en el contenido de ese recorrido; null = el flujo en general.';

drop function if exists sgc.marcar_seccion(uuid, text, bigint, text, text);
create or replace function sgc.marcar_seccion(p_sesion uuid, p_seccion text, p_t_ms bigint, p_estado text, p_nota text default null, p_flujo text default null, p_paso text default null)
returns uuid
language plpgsql security definer set search_path = sgc, public as $$
declare v_id uuid;
begin
  perform sgc.validacion_mia(p_sesion, array['grabando', 'guardando']);
  insert into sgc.validacion_marca (sesion_id, seccion, t_ms, estado, nota, flujo_clave, paso_id)
  values (p_sesion, p_seccion, greatest(p_t_ms, 0), p_estado, nullif(trim(left(p_nota, 4000)), ''), nullif(left(p_flujo, 200), ''), nullif(left(p_paso, 200), ''))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function sgc.marcar_seccion(uuid, text, bigint, text, text, text, text) from public, anon;
grant execute on function sgc.marcar_seccion(uuid, text, bigint, text, text, text, text) to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) El resultado del procesamiento
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists sgc.validacion_resultado (
  sesion_id      uuid primary key references sgc.validacion_sesion (id) on delete restrict,
  estado         text not null default 'en_cola'
                 check (estado in ('en_cola', 'transcribiendo', 'analizando', 'listo', 'sin_ia', 'fallido')),
  paso           text,                     -- qué está haciendo ahora, en palabras
  error          text,
  intentos       integer not null default 0,
  tomado_hasta   timestamptz,              -- candado de quien lo procesa (una invocación a la vez)
  pedido_por     uuid references auth.users (id) on delete set null,
  -- Transcripción: un trabajo de Azure por sesión, un bloque de audio por archivo.
  bloques        jsonb not null default '[]'::jsonb,   -- [{tramo, desde_indice, hasta_indice, inicio_ms, ruta}]
  trabajo_stt    text,                                  -- la URL del trabajo de transcripción
  transcripcion  jsonb,                                 -- [{t_ms, hasta_ms, hablante, texto}] (t_ms desde el inicio de la sesión)
  -- Lo que arma la IA (NUC-PRO-IA-05).
  base           jsonb,                                 -- contra qué se comparó: {proceso_version_id, version, flujos: {clave: version_id}}
  minuta         jsonb,
  propuesta      jsonb,                                 -- {flujos: [{clave, nombre, base_id, cambios: [...]}], caracterizacion: [...]}
  modelo         text,
  costo_usd      numeric(10, 5) not null default 0,
  -- Lo que se hizo con la propuesta (quién la pasó a borradores y cuáles).
  aplicada_en    timestamptz,
  aplicada_por   uuid references auth.users (id) on delete set null,
  aplicada       jsonb,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  terminado_en   timestamptz
);
comment on table sgc.validacion_resultado is 'El procesamiento de una sesión de validación grabada: transcripción, minuta y propuesta de la IA (NUC-PRO-IA-05). Solo lo escribe el servidor; lo leen quienes editan procesos.';
create index if not exists validacion_resultado_pendientes on sgc.validacion_resultado (estado) where estado in ('en_cola', 'transcribiendo', 'analizando');

alter table sgc.validacion_resultado enable row level security;
grant select on sgc.validacion_resultado to authenticated;
drop policy if exists "ver resultados" on sgc.validacion_resultado;
create policy "ver resultados" on sgc.validacion_resultado for select to authenticated using ((select public.puede('sistema:procesos', 'editar')));

-- ─────────────────────────────────────────────────────────────────────────────
-- 3) Pedirlo (al terminar, o para reintentar uno que falló)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function sgc.pedir_resultado_validacion(p_sesion uuid, p_rehacer boolean default false)
returns text
language plpgsql security definer set search_path = sgc, public as $$
declare s sgc.validacion_sesion; r sgc.validacion_resultado;
begin
  if not public.puede('sistema:procesos', 'editar') then
    raise exception 'Sin permiso para validar procesos' using errcode = 'insufficient_privilege';
  end if;
  select * into s from sgc.validacion_sesion where id = p_sesion;
  if not found then raise exception 'La sesión de validación no existe'; end if;
  if s.estado not in ('completa', 'incompleta') then raise exception 'La sesión todavía no está terminada (%)', s.estado; end if;
  select * into r from sgc.validacion_resultado where sesion_id = p_sesion for update;
  if not found then
    insert into sgc.validacion_resultado (sesion_id, pedido_por, paso) values (p_sesion, auth.uid(), 'En cola para transcribir');
    return 'en_cola';
  end if;
  if r.estado = 'fallido' or (p_rehacer and r.estado in ('listo', 'sin_ia') and r.aplicada_en is null) then
    -- Reintentar: si ya hay transcripción, solo se vuelve a analizar.
    update sgc.validacion_resultado
       set estado = case when transcripcion is null then 'en_cola' else 'analizando' end,
           trabajo_stt = case when transcripcion is null then null else trabajo_stt end,
           error = null, tomado_hasta = null, pedido_por = auth.uid(), terminado_en = null,
           paso = case when transcripcion is null then 'En cola para transcribir' else 'En cola para la IA' end,
           actualizado_en = now()
     where sesion_id = p_sesion;
    return 'reintento';
  end if;
  return r.estado;
end;
$$;
revoke all on function sgc.pedir_resultado_validacion(uuid, boolean) from public, anon;
grant execute on function sgc.pedir_resultado_validacion(uuid, boolean) to authenticated;

-- Anotar que la propuesta se pasó a borradores (la acción corre con la sesión de quien la pasa).
create or replace function sgc.anotar_propuesta_aplicada(p_sesion uuid, p_aplicada jsonb)
returns void
language plpgsql security definer set search_path = sgc, public as $$
begin
  if not public.puede('sistema:procesos', 'editar') then
    raise exception 'Sin permiso para validar procesos' using errcode = 'insufficient_privilege';
  end if;
  update sgc.validacion_resultado
     set aplicada_en = now(), aplicada_por = auth.uid(), aplicada = p_aplicada, actualizado_en = now()
   where sesion_id = p_sesion and estado = 'listo';
  if not found then raise exception 'La propuesta no está lista'; end if;
end;
$$;
revoke all on function sgc.anotar_propuesta_aplicada(uuid, jsonb) from public, anon;
grant execute on function sgc.anotar_propuesta_aplicada(uuid, jsonb) to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4) Bucket de trabajo: los bloques de audio unidos que lee el servicio de transcripción (con URL firmada). Un tramo va
--    entero si cabe (100 MB = ~3 h a 64 kbps); si no, se corta en el borde de un Cluster.
--    Sin políticas: solo el servidor (clave de servicio). Se pueden borrar: el crudo sigue en «validaciones».
-- ─────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('validaciones-trabajo', 'validaciones-trabajo', false, 104857600, array['audio/webm', 'audio/mp4', 'audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5) La capacidad de IA que arma la minuta y la propuesta (nace en N0)
-- ─────────────────────────────────────────────────────────────────────────────
insert into ia.capacidad (codigo, modulo, nombre, que_hace, uso, nivel_actual, techo, dueno_cargo, encendida, evidencia_para_subir, objeto_tipos, nota)
values ('NUC-PRO-IA-05', 'NUC-PRO', 'Proponer el to-be desde la sesión grabada',
        'Lee la transcripción de una sesión de validación grabada, las marcas por paso, el flujo y la caracterización del proceso, y propone una minuta y los cambios al flujo y a la caracterización, cada uno con su cita y su minuto. No escribe en el proceso: una persona revisa, acepta y crea las versiones nuevas, que aprueba otra.',
        'P', 'N0', 'N2', 'Gerente de Calidad y Desarrollo', false,
        'Propuestas revisadas contra el audio en las primeras sesiones: cada cambio con su cita verificable y ninguno inventado.',
        '{proceso}', 'Validación grabada procesada (4-dic-2026). Transcripción con Azure Speech (recurso de Iberia).')
on conflict (codigo) do nothing;
