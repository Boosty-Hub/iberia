-- Validación del to-be grabada con el dueño del proceso (4-dic-2026, Gabriel). Fase 1: preguntas por sección,
-- modo guiado con marcas y grabación de audio que aguanta 3 horas o más.
--
-- Cómo se graba sin perder nada:
--   · El navegador corta el audio en partes de 15 s (MediaRecorder con timeslice). Cada parte se guarda primero en
--     el propio equipo (IndexedDB) y después se sube DIRECTO a Storage, al bucket privado `validaciones`, en
--     `<sesión>/<tramo>-<índice>.<ext>`. Si se cae la red o se cierra la pestaña, lo pendiente se sube al volver.
--   · Un tramo es una grabación continua (un MediaRecorder). Si el navegador se cae y se retoma, empieza otro tramo.
--   · `registrar_parte` anota la parte solo si el objeto ya está en Storage. `terminar_validacion` comprueba que
--     cada tramo está cerrado y que sus partes están completas y seguidas; solo entonces la sesión queda «completa».
--   · El crudo es inmutable: no hay políticas de update ni delete sobre esos objetos, y las filas se escriben solo
--     por RPC. Se conserva para volver a oírlo o reprocesarlo.
--
-- Quién: graba y escucha quien puede editar procesos (`sistema:procesos` · editar). El consentimiento de cada
-- participante es obligatorio antes de grabar (antecedente: ENT-005).

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) Preguntas: una base por sección (editable) y una específica por proceso
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists sgc.pregunta_base (
  seccion     text primary key,
  titulo      text not null,
  pregunta    text not null check (length(trim(pregunta)) > 0),
  ayuda       text,
  orden       smallint not null,
  editada_por uuid references auth.users (id) on delete set null default auth.uid(),
  editada_en  timestamptz not null default now()
);
comment on table sgc.pregunta_base is 'La pregunta sugerida al validador para cada sección de un proceso (las 15 de la caracterización y el flujo).';

create table if not exists sgc.pregunta_proceso (
  proceso_ref uuid not null,
  seccion     text not null references sgc.pregunta_base (seccion) on delete cascade,
  pregunta    text not null check (length(trim(pregunta)) > 0),
  origen      text not null default 'ia' check (origen in ('ia', 'manual')),
  basada_en   uuid,          -- la versión del proceso (sgc.proceso.id) que leyó la IA
  creado_por  uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en   timestamptz not null default now(),
  primary key (proceso_ref, seccion)
);
comment on table sgc.pregunta_proceso is 'La pregunta específica de una sección para un proceso: la propone la IA (NUC-PRO-IA-04) o la escribe una persona.';

insert into sgc.pregunta_base (seccion, titulo, pregunta, ayuda, orden) values
  ('objetivo', 'Objetivo', 'Si este proceso funcionara perfecto, ¿qué tendría que lograr? ¿El objetivo escrito lo dice así o hay que cambiarlo?', 'Busca un resultado medible, no una lista de tareas.', 1),
  ('alcance', 'Alcance', '¿Dónde empieza y dónde termina este proceso de ahora en adelante? ¿Qué queda fuera?', 'Pide el primer y el último paso concretos.', 2),
  ('proveedores', 'Proveedores', '¿De quién hay que recibir algo para arrancar? ¿Falta alguien o sobra alguien en la lista?', 'Pueden ser áreas internas, otros procesos o terceros.', 3),
  ('entradas', 'Entradas', '¿Qué hay que recibir, y en qué condiciones, para empezar sin reprocesos?', 'Pregunta qué pasa hoy cuando la entrada llega incompleta.', 4),
  ('actividades', 'Actividades (secuencia)', 'Recorramos los pasos: ¿así es como debe hacerse? ¿Qué paso sobra, cuál falta y cuál debería cambiar de orden o de responsable?', 'Lee los pasos en voz alta, uno por uno.', 5),
  ('salidas', 'Salidas', '¿Qué entrega este proceso cuando termina bien? ¿Cómo se sabe que la entrega está completa?', 'Una salida es algo que otro recibe: un documento, un producto, un registro.', 6),
  ('clientes', 'Clientes', '¿Quién recibe lo que sale de aquí y qué espera recibir?', 'Incluye clientes internos.', 7),
  ('criterios', 'Criterios y métodos de control', '¿Qué se revisa para saber que se hizo bien, quién lo revisa y en qué momento?', 'Pide el criterio de aceptación, no solo el nombre del control.', 8),
  ('indicadores', 'Indicadores', '¿Con qué número se sabría, cada mes, que este proceso va bien? ¿Cuál es la meta y de dónde sale el dato?', 'Sin fuente del dato, el indicador no se puede medir.', 9),
  ('recursos', 'Recursos', '¿Qué personas, sistemas, equipos o información hacen falta para hacerlo así?', 'Anota si algo de eso hoy no existe.', 10),
  ('responsabilidades', 'Responsabilidades y autoridades', '¿Quién decide, quién ejecuta y quién aprueba en cada parte? ¿Hay algo que hoy nadie tiene asignado?', 'Nombra cargos, no personas.', 11),
  ('riesgos', 'Riesgos', '¿Qué podría salir mal en este proceso y qué pasaría si sale mal?', 'Pide un caso real reciente si lo hay.', 12),
  ('oportunidades', 'Oportunidades', '¿Qué se podría hacer mejor, más rápido o más simple de lo que está escrito?', 'Aquí suelen salir los cambios grandes del to-be.', 13),
  ('evaluacion', 'Cómo se evalúa', '¿Cada cuánto y con qué se revisa si el proceso está funcionando?', 'Una reunión, un reporte, una auditoría: con frecuencia y responsable.', 14),
  ('mejora', 'Cómo se mejora', 'Cuando algo falla o se ve una mejora, ¿quién la propone, quién la aprueba y dónde queda registrada?', 'Conecta con acciones correctivas si aplica.', 15),
  ('flujo', 'Flujo', 'Viendo el diagrama: ¿el recorrido y las decisiones quedarían así? ¿Qué cambiarías?', 'Sigue el diagrama de inicio a fin con el dedo.', 16)
on conflict (seccion) do nothing;

alter table sgc.pregunta_base enable row level security;
alter table sgc.pregunta_proceso enable row level security;
grant select, update on sgc.pregunta_base to authenticated;
grant select, insert, update, delete on sgc.pregunta_proceso to authenticated;
drop policy if exists "ver preguntas base" on sgc.pregunta_base;
create policy "ver preguntas base" on sgc.pregunta_base for select to authenticated using (public.puede('sistema:procesos', 'ver'));
drop policy if exists "editar preguntas base" on sgc.pregunta_base;
create policy "editar preguntas base" on sgc.pregunta_base for update to authenticated
  using (public.puede('sistema:procesos', 'editar')) with check (public.puede('sistema:procesos', 'editar'));
drop policy if exists "ver preguntas de proceso" on sgc.pregunta_proceso;
create policy "ver preguntas de proceso" on sgc.pregunta_proceso for select to authenticated using (public.puede('sistema:procesos', 'ver'));
drop policy if exists "crear preguntas de proceso" on sgc.pregunta_proceso;
create policy "crear preguntas de proceso" on sgc.pregunta_proceso for insert to authenticated with check (public.puede('sistema:procesos', 'editar'));
drop policy if exists "editar preguntas de proceso" on sgc.pregunta_proceso;
create policy "editar preguntas de proceso" on sgc.pregunta_proceso for update to authenticated
  using (public.puede('sistema:procesos', 'editar')) with check (public.puede('sistema:procesos', 'editar'));
drop policy if exists "borrar preguntas de proceso" on sgc.pregunta_proceso;
create policy "borrar preguntas de proceso" on sgc.pregunta_proceso for delete to authenticated using (public.puede('sistema:procesos', 'editar'));

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) La sesión grabada: sesión, tramos, partes y marcas por sección
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists sgc.validacion_sesion (
  id              uuid primary key default gen_random_uuid(),
  proceso_ref     uuid not null,
  proceso_version uuid,                 -- la versión (sgc.proceso.id) que se leyó en la sesión
  modo            text not null default 'to_be' check (modo in ('to_be')),
  estado          text not null default 'grabando' check (estado in ('grabando', 'guardando', 'completa', 'incompleta', 'descartada')),
  participantes   jsonb not null check (jsonb_typeof(participantes) = 'array' and jsonb_array_length(participantes) > 0),
  consentimiento  text not null,        -- el texto que se leyó al pedir el consentimiento
  mime            text not null,
  dispositivo     text,
  iniciada_en     timestamptz not null default now(),
  terminada_en    timestamptz,
  duracion_ms     bigint,
  partes          integer,
  bytes           bigint,
  faltantes       jsonb,                -- lo que faltaba al terminar (si quedó incompleta)
  nota            text,
  creado_por      uuid not null default auth.uid() references auth.users (id) on delete restrict
);
create index if not exists validacion_sesion_proceso on sgc.validacion_sesion (proceso_ref, iniciada_en desc);
comment on table sgc.validacion_sesion is 'Sesión presencial de validación del to-be de un proceso con su dueño, grabada en audio (bucket validaciones).';

create table if not exists sgc.validacion_tramo (
  sesion_id     uuid not null references sgc.validacion_sesion (id) on delete restrict,
  numero        integer not null check (numero > 0),
  inicio_ms     bigint not null check (inicio_ms >= 0),   -- desde el inicio de la sesión
  mime          text not null,
  abierto_en    timestamptz not null default now(),
  partes_total  integer check (partes_total >= 0),
  duracion_ms   bigint,
  cerrado_en    timestamptz,
  motivo_cierre text check (motivo_cierre in ('detenida', 'retomada', 'microfono', 'forzado')),
  primary key (sesion_id, numero)
);

create table if not exists sgc.validacion_parte (
  sesion_id uuid not null references sgc.validacion_sesion (id) on delete restrict,
  tramo     integer not null,
  indice    integer not null check (indice >= 0),
  ruta      text not null unique,
  bytes     bigint not null,
  subida_en timestamptz not null default now(),
  primary key (sesion_id, tramo, indice),
  foreign key (sesion_id, tramo) references sgc.validacion_tramo (sesion_id, numero) on delete restrict
);

create table if not exists sgc.validacion_marca (
  id         uuid primary key default gen_random_uuid(),
  sesion_id  uuid not null references sgc.validacion_sesion (id) on delete restrict,
  seccion    text not null references sgc.pregunta_base (seccion),
  t_ms       bigint not null check (t_ms >= 0),           -- desde el inicio de la sesión
  estado     text not null check (estado in ('confirma', 'cambia', 'no_aplica', 'pendiente')),
  nota       text,
  creada_en  timestamptz not null default now(),
  creado_por uuid not null default auth.uid() references auth.users (id) on delete restrict
);
create index if not exists validacion_marca_sesion on sgc.validacion_marca (sesion_id, t_ms);

alter table sgc.validacion_sesion enable row level security;
alter table sgc.validacion_tramo enable row level security;
alter table sgc.validacion_parte enable row level security;
alter table sgc.validacion_marca enable row level security;
-- Se leen con permiso; se escriben solo por las funciones de abajo.
grant select on sgc.validacion_sesion, sgc.validacion_tramo, sgc.validacion_parte, sgc.validacion_marca to authenticated;
drop policy if exists "ver validaciones" on sgc.validacion_sesion;
create policy "ver validaciones" on sgc.validacion_sesion for select to authenticated using (public.puede('sistema:procesos', 'editar'));
drop policy if exists "ver tramos" on sgc.validacion_tramo;
create policy "ver tramos" on sgc.validacion_tramo for select to authenticated using (public.puede('sistema:procesos', 'editar'));
drop policy if exists "ver partes" on sgc.validacion_parte;
create policy "ver partes" on sgc.validacion_parte for select to authenticated using (public.puede('sistema:procesos', 'editar'));
drop policy if exists "ver marcas" on sgc.validacion_marca;
create policy "ver marcas" on sgc.validacion_marca for select to authenticated using (public.puede('sistema:procesos', 'editar'));

-- ─────────────────────────────────────────────────────────────────────────────
-- 3) Storage: bucket privado, sin update ni delete (el crudo no se toca)
-- ─────────────────────────────────────────────────────────────────────────────

-- 10 MB por parte: una parte de 15 s a 64 kbps pesa ~120 KB; el margen cubre navegadores que ignoran la tasa.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('validaciones', 'validaciones', false, 10485760, array['audio/webm', 'audio/mp4', 'audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "validaciones: subo partes de mi sesión abierta" on storage.objects;
create policy "validaciones: subo partes de mi sesión abierta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'validaciones'
    and public.puede('sistema:procesos', 'editar')
    and name ~ '^[0-9a-f-]{36}/[0-9]+-[0-9]+\.(webm|m4a|ogg)$'
    and exists (select 1 from sgc.validacion_sesion s
                where s.id::text = (storage.foldername(name))[1]
                  and s.creado_por = (select auth.uid())
                  and s.estado in ('grabando', 'guardando'))
  );
drop policy if exists "validaciones: escucha quien edita procesos" on storage.objects;
create policy "validaciones: escucha quien edita procesos" on storage.objects for select to authenticated
  using (bucket_id = 'validaciones' and public.puede('sistema:procesos', 'editar'));

-- ─────────────────────────────────────────────────────────────────────────────
-- 4) Funciones
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function sgc.validacion_ext(p_mime text) returns text
language sql immutable as $$
  select case when p_mime like 'audio/mp4%' then 'm4a' when p_mime like 'audio/ogg%' then 'ogg' else 'webm' end
$$;

-- La sesión es de quien la abrió; las demás funciones lo exigen.
create or replace function sgc.validacion_mia(p_sesion uuid, p_estados text[]) returns sgc.validacion_sesion
language plpgsql security definer set search_path = sgc, public as $$
declare s sgc.validacion_sesion;
begin
  if not public.puede('sistema:procesos', 'editar') then
    raise exception 'Sin permiso para validar procesos' using errcode = 'insufficient_privilege';
  end if;
  select * into s from sgc.validacion_sesion where id = p_sesion for update;
  if not found then raise exception 'La sesión de validación no existe'; end if;
  if s.creado_por <> auth.uid() then raise exception 'La sesión la abrió otra persona' using errcode = 'insufficient_privilege'; end if;
  if not (s.estado = any (p_estados)) then raise exception 'La sesión está %', s.estado; end if;
  return s;
end;
$$;
revoke all on function sgc.validacion_mia(uuid, text[]) from public, anon, authenticated;

create or replace function sgc.iniciar_validacion(p_ref uuid, p_participantes jsonb, p_consentimiento text, p_mime text, p_dispositivo text default null)
returns uuid
language plpgsql security definer set search_path = sgc, public as $$
declare
  v_version uuid;
  v_id uuid;
  p jsonb;
begin
  if not public.puede('sistema:procesos', 'editar') then
    raise exception 'Sin permiso para validar procesos' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_participantes) <> 'array' or jsonb_array_length(p_participantes) = 0 then
    raise exception 'Anota al menos un participante';
  end if;
  for p in select * from jsonb_array_elements(p_participantes) loop
    if coalesce(trim(p->>'nombre'), '') = '' then raise exception 'Cada participante necesita su nombre'; end if;
    if coalesce((p->>'consiente')::boolean, false) is not true then
      raise exception '% no ha dado su consentimiento: sin él no se graba', p->>'nombre';
    end if;
  end loop;
  if coalesce(trim(p_consentimiento), '') = '' then raise exception 'Falta el texto del consentimiento'; end if;
  if p_mime !~ '^audio/(webm|mp4|ogg)' then raise exception 'Formato de audio no admitido: %', p_mime; end if;
  select id into v_version from sgc.proceso where ref = p_ref and escenario_id is null and estado = 'vigente';
  if not found then
    select id into v_version from sgc.proceso where ref = p_ref and escenario_id is null order by version desc limit 1;
    if not found then raise exception 'El proceso no existe'; end if;
  end if;
  insert into sgc.validacion_sesion (proceso_ref, proceso_version, participantes, consentimiento, mime, dispositivo)
  values (p_ref, v_version, p_participantes, p_consentimiento, p_mime, left(p_dispositivo, 300))
  returning id into v_id;
  return v_id;
end;
$$;

-- Abre un tramo: el primero al empezar, otro cada vez que se retoma. Si quedó alguno abierto (el navegador se
-- cayó y el equipo no lo cerró con lo que tenía guardado), se cierra con el mayor índice subido + 1: un hueco en
-- medio queda a la vista como faltante en vez de esconderse.
create or replace function sgc.abrir_tramo(p_sesion uuid, p_inicio_ms bigint, p_mime text)
returns integer
language plpgsql security definer set search_path = sgc, public as $$
declare v_n integer;
begin
  perform sgc.validacion_mia(p_sesion, array['grabando', 'guardando']);
  update sgc.validacion_tramo t
     set cerrado_en = now(), motivo_cierre = 'retomada',
         partes_total = (select coalesce(max(p.indice) + 1, 0) from sgc.validacion_parte p where p.sesion_id = t.sesion_id and p.tramo = t.numero)
   where t.sesion_id = p_sesion and t.cerrado_en is null;
  select coalesce(max(numero), 0) + 1 into v_n from sgc.validacion_tramo where sesion_id = p_sesion;
  insert into sgc.validacion_tramo (sesion_id, numero, inicio_ms, mime) values (p_sesion, v_n, greatest(p_inicio_ms, 0), p_mime);
  update sgc.validacion_sesion set estado = 'grabando' where id = p_sesion;
  return v_n;
end;
$$;

-- Anota una parte que YA está en Storage (si no está, falla: el equipo la reintenta).
create or replace function sgc.registrar_parte(p_sesion uuid, p_tramo integer, p_indice integer)
returns bigint
language plpgsql security definer set search_path = sgc, public, storage as $$
declare
  s sgc.validacion_sesion;
  v_ruta text;
  v_bytes bigint;
begin
  s := sgc.validacion_mia(p_sesion, array['grabando', 'guardando']);
  if not exists (select 1 from sgc.validacion_tramo where sesion_id = p_sesion and numero = p_tramo) then
    raise exception 'El tramo % no existe', p_tramo;
  end if;
  select mime into v_ruta from sgc.validacion_tramo where sesion_id = p_sesion and numero = p_tramo;
  v_ruta := format('%s/%s-%s.%s', p_sesion, p_tramo, p_indice, sgc.validacion_ext(v_ruta));
  select coalesce((o.metadata->>'size')::bigint, 0) into v_bytes from storage.objects o where o.bucket_id = 'validaciones' and o.name = v_ruta;
  if not found then raise exception 'La parte % todavía no está en el almacenamiento', v_ruta; end if;
  insert into sgc.validacion_parte (sesion_id, tramo, indice, ruta, bytes) values (p_sesion, p_tramo, p_indice, v_ruta, v_bytes)
  on conflict (sesion_id, tramo, indice) do nothing;
  return v_bytes;
end;
$$;

-- Cierra un tramo con el número de partes que produjo el grabador (0..n-1).
create or replace function sgc.cerrar_tramo(p_sesion uuid, p_tramo integer, p_partes_total integer, p_duracion_ms bigint, p_motivo text default 'detenida')
returns void
language plpgsql security definer set search_path = sgc, public as $$
begin
  perform sgc.validacion_mia(p_sesion, array['grabando', 'guardando']);
  update sgc.validacion_tramo
     set partes_total = p_partes_total, duracion_ms = p_duracion_ms, cerrado_en = coalesce(cerrado_en, now()), motivo_cierre = p_motivo
   where sesion_id = p_sesion and numero = p_tramo;
  if not found then raise exception 'El tramo % no existe', p_tramo; end if;
  update sgc.validacion_sesion set estado = 'guardando' where id = p_sesion and estado = 'grabando';
end;
$$;

-- Termina la sesión. Solo queda «completa» si cada tramo está cerrado y tiene todas sus partes, seguidas y en
-- Storage. Si falta algo, devuelve qué falta y la sesión sigue «guardando» (el equipo sigue subiendo); con
-- p_forzar queda «incompleta» con la lista de lo que faltó.
create or replace function sgc.terminar_validacion(p_sesion uuid, p_forzar boolean default false)
returns jsonb
language plpgsql security definer set search_path = sgc, public, storage as $$
declare
  v_faltan jsonb;
  v_partes integer;
  v_bytes bigint;
  v_duracion bigint;
  v_estado text;
begin
  perform sgc.validacion_mia(p_sesion, array['grabando', 'guardando', 'incompleta']);
  select coalesce(jsonb_agg(f order by (f->>'tramo')::int), '[]'::jsonb) into v_faltan from (
    select jsonb_build_object('tramo', t.numero, 'cerrado', t.cerrado_en is not null, 'esperadas', t.partes_total,
             'registradas', (select count(*) from sgc.validacion_parte p where p.sesion_id = t.sesion_id and p.tramo = t.numero),
             'faltan', (select coalesce(jsonb_agg(i order by i), '[]'::jsonb) from generate_series(0, coalesce(t.partes_total, 0) - 1) i
                        where not exists (select 1 from sgc.validacion_parte p join storage.objects o on o.bucket_id = 'validaciones' and o.name = p.ruta
                                          where p.sesion_id = t.sesion_id and p.tramo = t.numero and p.indice = i))) as f
      from sgc.validacion_tramo t where t.sesion_id = p_sesion
  ) x where (f->>'cerrado')::boolean is false or jsonb_array_length(f->'faltan') > 0;

  select count(*), coalesce(sum(bytes), 0) into v_partes, v_bytes from sgc.validacion_parte where sesion_id = p_sesion;
  select coalesce(sum(duracion_ms), 0) into v_duracion from sgc.validacion_tramo where sesion_id = p_sesion;
  if v_partes = 0 then
    if not p_forzar then return jsonb_build_object('estado', 'guardando', 'faltan', v_faltan, 'partes', 0); end if;
  end if;

  if jsonb_array_length(v_faltan) = 0 and v_partes > 0 then v_estado := 'completa';
  elsif p_forzar then v_estado := 'incompleta';
  else return jsonb_build_object('estado', 'guardando', 'faltan', v_faltan, 'partes', v_partes);
  end if;

  update sgc.validacion_sesion
     set estado = v_estado, terminada_en = coalesce(terminada_en, now()), duracion_ms = v_duracion, partes = v_partes, bytes = v_bytes,
         faltantes = case when v_estado = 'completa' then null else v_faltan end
   where id = p_sesion;
  return jsonb_build_object('estado', v_estado, 'faltan', v_faltan, 'partes', v_partes, 'bytes', v_bytes, 'duracion_ms', v_duracion);
end;
$$;

create or replace function sgc.marcar_seccion(p_sesion uuid, p_seccion text, p_t_ms bigint, p_estado text, p_nota text default null)
returns uuid
language plpgsql security definer set search_path = sgc, public as $$
declare v_id uuid;
begin
  perform sgc.validacion_mia(p_sesion, array['grabando', 'guardando']);
  insert into sgc.validacion_marca (sesion_id, seccion, t_ms, estado, nota)
  values (p_sesion, p_seccion, greatest(p_t_ms, 0), p_estado, nullif(trim(left(p_nota, 4000)), ''))
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function sgc.iniciar_validacion(uuid, jsonb, text, text, text) from public, anon;
revoke all on function sgc.abrir_tramo(uuid, bigint, text) from public, anon;
revoke all on function sgc.registrar_parte(uuid, integer, integer) from public, anon;
revoke all on function sgc.cerrar_tramo(uuid, integer, integer, bigint, text) from public, anon;
revoke all on function sgc.terminar_validacion(uuid, boolean) from public, anon;
revoke all on function sgc.marcar_seccion(uuid, text, bigint, text, text) from public, anon;
grant execute on function sgc.iniciar_validacion(uuid, jsonb, text, text, text) to authenticated;
grant execute on function sgc.abrir_tramo(uuid, bigint, text) to authenticated;
grant execute on function sgc.registrar_parte(uuid, integer, integer) to authenticated;
grant execute on function sgc.cerrar_tramo(uuid, integer, integer, bigint, text) to authenticated;
grant execute on function sgc.terminar_validacion(uuid, boolean) to authenticated;
grant execute on function sgc.marcar_seccion(uuid, text, bigint, text, text) to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5) La capacidad de IA que propone la pregunta específica (nace en N0)
-- ─────────────────────────────────────────────────────────────────────────────

insert into ia.capacidad (codigo, modulo, nombre, que_hace, uso, nivel_actual, techo, dueno_cargo, encendida, evidencia_para_subir, objeto_tipos, nota)
values ('NUC-PRO-IA-04', 'NUC-PRO', 'Proponer preguntas de validación por sección',
        'Lee la caracterización y el flujo vigentes de un proceso y propone, para cada sección, una pregunta concreta que el validador le hace al dueño en la sesión del to-be.',
        'P', 'N0', 'N2', 'Gerente de Calidad y Desarrollo', false,
        'Preguntas revisadas por el líder de procesos en las primeras sesiones; ninguna inventa datos que no estén en el proceso.',
        '{proceso}', 'Validación grabada (4-dic-2026). Las preguntas quedan en sgc.pregunta_proceso y se pueden reescribir a mano.')
on conflict (codigo) do nothing;
