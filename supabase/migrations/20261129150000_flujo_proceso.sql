-- El flujo del proceso (29-nov-2026, encargo aprobado por el dueño): cada proceso con su flujograma de actividades por
-- carriles (un carril por cargo ejecutor), decisiones con salidas etiquetadas, el documento que se usa o se genera en
-- cada actividad y los saltos a otros procesos. Diseño en `plataforma/_trabajo/flujos/modelo.md`.
--
--   · `sgc.flujo`: uno por proceso y recorrido («principal», «Incidentes»…). Cuelga del `ref` del proceso, que sobrevive
--     a sus versiones.
--   · `sgc.flujo_version`: el grafo en `contenido` (jsonb, como `sgc.documento_version`). Ciclo: propuesta (la armó la carga
--     o la IA, sin autor) → borrador (de una persona) → en revisión → vigente → reemplazada; o descartada. Una sola
--     vigente, una sola abierta (borrador o en revisión) y una sola propuesta por flujo. Nada se pisa: cada cambio es una
--     versión nueva y la anterior se queda.
--   · `sgc.flujo_actividad` y `sgc.flujo_documento`: lo que proyecta la versión vigente, para preguntar «qué hace este
--     cargo» y «dónde se usa este formato». Las escribe la publicación.
--
-- Escritura: nadie escribe por la API. Se edita con `sgc.guardar_flujo` (al borrador de quien edita), se envía con
-- `sgc.enviar_flujo` y publica el flujo de aprobaciones con la MISMA ruta de las versiones de proceso y de los lotes de
-- cambios (un paso, la casilla «Aprobar cambios»); quien lo hizo no lo aprueba (`privado.autor_de_solicitud`).
-- Lectura: `sistema:procesos`; un borrador, solo su autor y quien aprueba cambios.

-- ── 1 · Tablas ───────────────────────────────────────────────────────────────

create table if not exists sgc.flujo (
  id            uuid primary key default gen_random_uuid(),
  proceso_ref   uuid not null,
  clave         text not null default 'principal',
  nombre        text not null,
  orden         smallint not null default 0,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  unique (proceso_ref, clave)
);
create index if not exists flujo_proceso on sgc.flujo (proceso_ref);
alter table sgc.flujo enable row level security;
grant select on sgc.flujo to authenticated;
grant all on sgc.flujo to service_role;
drop policy if exists "ver flujos" on sgc.flujo;
create policy "ver flujos" on sgc.flujo for select to authenticated
  using ((select public.puede('sistema:procesos', 'ver')));

create table if not exists sgc.flujo_version (
  id              uuid primary key default gen_random_uuid(),
  flujo_id        uuid not null references sgc.flujo (id) on delete cascade,
  numero          integer not null,
  estado          text not null check (estado in ('propuesta', 'borrador', 'en_revision', 'vigente', 'reemplazada', 'descartada')),
  -- { carriles: [{clave, cargo_id, rol_generico, externo, escrito, nombre, enlace, nota}],
  --   nodos: [{id, tipo, texto, carril, apoyan, simbolo, paralelo, documentos: [{documento_id, codigo, titulo, rol, citado, enlace}],
  --            otro_proceso: {proceso_ref, codigo, nombre, relacion, citado}, fuente: {documento_id, codigo, donde},
  --            confianza, por_confirmar, nota, orden}],
  --   aristas: [{de, a, etiqueta, conector}], maqueta: {nodo: {fila}} }
  contenido       jsonb not null,
  origen          text not null check (origen in ('visio', 'pasos', 'tabla', 'imagen', 'phva', 'manual', 'edicion')),
  fuentes         jsonb not null default '[]'::jsonb,   -- [{tipo, documento_id, codigo, titulo, archivo_id, huella, ruta}]
  nota            text,                                  -- observaciones para quien valida
  motivo          text,                                  -- por qué cambió (lo pide la revisión)
  base_id         uuid references sgc.flujo_version (id) on delete set null,
  huella          text,                                  -- huella del contenido cargado (la carga es idempotente)
  creado_por      uuid references public.profiles (id),  -- null = lo armó la carga o la IA
  creado_en       timestamptz not null default now(),
  vigente_desde   date,
  reemplazada_en  date,
  unique (flujo_id, numero)
);
create index if not exists flujo_version_flujo on sgc.flujo_version (flujo_id, numero desc);
create unique index if not exists flujo_version_una_vigente on sgc.flujo_version (flujo_id) where estado = 'vigente';
create unique index if not exists flujo_version_una_abierta on sgc.flujo_version (flujo_id) where estado in ('borrador', 'en_revision');
create unique index if not exists flujo_version_una_propuesta on sgc.flujo_version (flujo_id) where estado = 'propuesta';
alter table sgc.flujo_version enable row level security;
grant select on sgc.flujo_version to authenticated;
grant all on sgc.flujo_version to service_role;
drop policy if exists "ver versiones de flujos" on sgc.flujo_version;
create policy "ver versiones de flujos" on sgc.flujo_version for select to authenticated
  using ((select public.puede('sistema:procesos', 'ver'))
         and (estado <> 'borrador' or creado_por = (select auth.uid()) or (select public.puede('sistema:cambios', 'editar'))));
drop trigger if exists auditar on sgc.flujo_version;
create trigger auditar after insert or update or delete on sgc.flujo_version
  for each row execute function control.auditar();

create table if not exists sgc.flujo_actividad (
  flujo_version_id uuid not null references sgc.flujo_version (id) on delete cascade,
  nodo_id          text not null,
  flujo_id         uuid not null references sgc.flujo (id) on delete cascade,
  proceso_ref      uuid not null,
  orden            integer,
  tipo             text not null,
  texto            text not null,
  cargo_id         uuid references org.cargo (id) on delete set null,
  rol_generico     text,
  escrito          text,
  primary key (flujo_version_id, nodo_id)
);
create index if not exists flujo_actividad_cargo on sgc.flujo_actividad (cargo_id);
create index if not exists flujo_actividad_proceso on sgc.flujo_actividad (proceso_ref);
alter table sgc.flujo_actividad enable row level security;
grant select on sgc.flujo_actividad to authenticated;
grant all on sgc.flujo_actividad to service_role;
drop policy if exists "ver actividades de flujos" on sgc.flujo_actividad;
create policy "ver actividades de flujos" on sgc.flujo_actividad for select to authenticated
  using ((select public.puede('sistema:procesos', 'ver')));

create table if not exists sgc.flujo_documento (
  flujo_version_id uuid not null references sgc.flujo_version (id) on delete cascade,
  nodo_id          text not null,
  documento_id     uuid not null references sgc.documento (id) on delete cascade,
  rol              text not null check (rol in ('usa', 'genera', 'consulta')),
  primary key (flujo_version_id, nodo_id, documento_id, rol)
);
create index if not exists flujo_documento_documento on sgc.flujo_documento (documento_id);
alter table sgc.flujo_documento enable row level security;
grant select on sgc.flujo_documento to authenticated;
grant all on sgc.flujo_documento to service_role;
drop policy if exists "ver documentos de flujos" on sgc.flujo_documento;
create policy "ver documentos de flujos" on sgc.flujo_documento for select to authenticated
  using ((select public.puede('sistema:procesos', 'ver')) and exists (select 1 from sgc.documento d where d.id = documento_id));

-- ── 2 · Validación del grafo ─────────────────────────────────────────────────
-- Devuelve la lista de problemas (vacía = bien). `p_estricto` (al enviar) suma lo que se exige para aprobar: toda
-- decisión con dos o más salidas etiquetadas, toda actividad en un carril y al menos un fin. Un carril «sin cargo» se
-- puede aprobar con su texto original (la realidad tiene cargos que el catálogo todavía no).
create or replace function sgc.validar_flujo(p_contenido jsonb, p_estricto boolean default false)
returns text[]
language plpgsql stable security invoker set search_path = sgc, org, public as $$
declare
  v text[] := '{}';
  n jsonb;
  a jsonb;
  c jsonb;
  d jsonb;
  ids text[] := '{}';
  carriles text[] := '{}';
  v_salidas int;
  v_sin_etiqueta int;
begin
  if p_contenido is null or jsonb_typeof(p_contenido) <> 'object'
     or jsonb_typeof(p_contenido -> 'nodos') is distinct from 'array'
     or jsonb_typeof(p_contenido -> 'aristas') is distinct from 'array'
     or jsonb_typeof(p_contenido -> 'carriles') is distinct from 'array' then
    return array['El flujo viene mal formado: faltan carriles, nodos o aristas'];
  end if;
  if jsonb_array_length(p_contenido -> 'nodos') > 400 then v := array_append(v, 'El flujo pasa de 400 nodos: pártelo en recorridos'::text); end if;
  for c in select * from jsonb_array_elements(p_contenido -> 'carriles') loop
    if coalesce(c ->> 'clave', '') = '' then v := array_append(v, 'Un carril no tiene clave'::text); continue; end if;
    if c ->> 'clave' = any (carriles) then v := array_append(v, format('El carril «%s» está repetido', c ->> 'clave')::text); end if;
    carriles := carriles || (c ->> 'clave');
    if nullif(c ->> 'cargo_id', '') is not null
       and not exists (select 1 from org.cargo x where x.id::text = c ->> 'cargo_id' and x.activo) then
      v := array_append(v, format('El carril «%s» apunta a un cargo que no existe o ya no está activo', coalesce(c ->> 'nombre', c ->> 'escrito', c ->> 'clave'))::text);
    end if;
    if nullif(c ->> 'cargo_id', '') is null and coalesce(c ->> 'rol_generico', c ->> 'externo', c ->> 'escrito', c ->> 'nombre', '') = '' then
      v := array_append(v, format('El carril «%s» no dice quién ejecuta', c ->> 'clave')::text);
    end if;
  end loop;
  for n in select * from jsonb_array_elements(p_contenido -> 'nodos') loop
    if coalesce(n ->> 'id', '') = '' then v := array_append(v, 'Un nodo no tiene id'::text); continue; end if;
    if n ->> 'id' = any (ids) then v := array_append(v, format('El nodo «%s» está repetido', n ->> 'id')::text); end if;
    ids := ids || (n ->> 'id');
    if coalesce(n ->> 'tipo', '') not in ('inicio', 'fin', 'actividad', 'decision', 'subproceso', 'espera') then
      v := array_append(v, format('El nodo «%s» tiene un tipo que no existe', n ->> 'id')::text);
    end if;
    if n ->> 'tipo' in ('actividad', 'decision', 'subproceso', 'espera') and coalesce(trim(n ->> 'texto'), '') = '' then
      v := array_append(v, format('El nodo «%s» no tiene texto', n ->> 'id')::text);
    end if;
    if nullif(n ->> 'carril', '') is not null and not (n ->> 'carril' = any (carriles)) then
      v := array_append(v, format('El nodo «%s» está en un carril que no existe', n ->> 'id')::text);
    end if;
    if p_estricto and n ->> 'tipo' in ('actividad', 'decision', 'subproceso') and nullif(n ->> 'carril', '') is null then
      v := array_append(v, format('«%s» no tiene quién la ejecute', left(n ->> 'texto', 60))::text);
    end if;
    for d in select * from jsonb_array_elements(case when jsonb_typeof(n -> 'documentos') = 'array' then n -> 'documentos' else '[]'::jsonb end) loop
      if nullif(d ->> 'documento_id', '') is not null
         and not exists (select 1 from sgc.documento x where x.id::text = d ->> 'documento_id') then
        v := array_append(v, format('«%s» cita un documento que no existe', left(n ->> 'texto', 60))::text);
      end if;
    end loop;
  end loop;
  if not exists (select 1 from jsonb_array_elements(p_contenido -> 'nodos') x where x ->> 'tipo' = 'inicio') then
    v := array_append(v, 'Falta el inicio'::text);
  end if;
  if p_estricto and not exists (select 1 from jsonb_array_elements(p_contenido -> 'nodos') x where x ->> 'tipo' = 'fin') then
    v := array_append(v, 'Falta el fin'::text);
  end if;
  for a in select * from jsonb_array_elements(p_contenido -> 'aristas') loop
    if not (coalesce(a ->> 'de', '') = any (ids)) or not (coalesce(a ->> 'a', '') = any (ids)) then
      v := array_append(v, format('Una flecha une nodos que no existen (%s → %s)', a ->> 'de', a ->> 'a')::text);
    end if;
  end loop;
  if p_estricto then
    for n in select * from jsonb_array_elements(p_contenido -> 'nodos') x where x ->> 'tipo' = 'decision' loop
      select count(*), count(*) filter (where coalesce(trim(x ->> 'etiqueta'), '') = '')
        into v_salidas, v_sin_etiqueta
        from jsonb_array_elements(p_contenido -> 'aristas') x where x ->> 'de' = n ->> 'id';
      if v_salidas < 2 then v := array_append(v, format('La decisión «%s» necesita dos salidas o más', left(n ->> 'texto', 60))::text); end if;
      if v_sin_etiqueta > 0 then v := array_append(v, format('La decisión «%s» tiene salidas sin etiqueta (Sí/No)', left(n ->> 'texto', 60))::text); end if;
    end loop;
  end if;
  return v;
end;
$$;

-- ── 3 · Editar, enviar, descartar ────────────────────────────────────────────

-- Guarda el grafo en el borrador de quien edita. Si no tiene uno, lo abre como versión nueva (la vigente y la propuesta
-- no se tocan). Sin `p_flujo`, crea el flujo del proceso (`p_proceso`, `p_nombre`) con su primer borrador.
create or replace function sgc.guardar_flujo(p_flujo uuid, p_contenido jsonb, p_motivo text default null,
                                             p_base uuid default null, p_proceso uuid default null, p_nombre text default null)
returns uuid
language plpgsql security definer set search_path = sgc, org, public as $$
declare
  f sgc.flujo;
  b sgc.flujo_version;
  base sgc.flujo_version;
  v_problemas text[];
  v_clave text;
begin
  if not public.puede('sistema:procesos', 'editar') then
    raise exception 'Sin permiso para editar procesos' using errcode = 'insufficient_privilege';
  end if;
  v_problemas := sgc.validar_flujo(p_contenido, false);
  if array_length(v_problemas, 1) > 0 then
    raise exception 'El flujo no se guardó: %', array_to_string(v_problemas, '; ') using errcode = 'check_violation';
  end if;
  if p_flujo is null then
    if p_proceso is null or not exists (select 1 from sgc.proceso where ref = p_proceso and escenario_id is null and estado = 'vigente') then
      raise exception 'El proceso no existe o no está vigente';
    end if;
    v_clave := 'r' || (coalesce((select count(*) from sgc.flujo where proceso_ref = p_proceso), 0) + 1);
    while exists (select 1 from sgc.flujo where proceso_ref = p_proceso and clave = v_clave) loop
      v_clave := v_clave || 'b';
    end loop;
    insert into sgc.flujo (proceso_ref, clave, nombre, orden)
    values (p_proceso, v_clave, coalesce(nullif(trim(p_nombre), ''), 'Flujo principal'),
            coalesce((select max(orden) + 1 from sgc.flujo where proceso_ref = p_proceso), 0))
    returning * into f;
  else
    select * into f from sgc.flujo where id = p_flujo;
    if not found then raise exception 'El flujo no existe'; end if;
  end if;

  select * into b from sgc.flujo_version where flujo_id = f.id and estado in ('borrador', 'en_revision') for update;
  if found and b.estado = 'en_revision' then
    raise exception 'Hay una versión de este flujo en revisión: espera a que se apruebe o se devuelva';
  end if;
  if found and b.creado_por is distinct from auth.uid() then
    raise exception 'Otra persona tiene un borrador abierto de este flujo';
  end if;
  if found then
    update sgc.flujo_version set contenido = p_contenido, motivo = coalesce(nullif(trim(p_motivo), ''), motivo) where id = b.id;
    return b.id;
  end if;

  -- Base: la que se estaba mirando (si es de este flujo), si no la vigente, si no la propuesta.
  if p_base is not null then
    select * into base from sgc.flujo_version where id = p_base and flujo_id = f.id;
  end if;
  if base.id is null then select * into base from sgc.flujo_version where flujo_id = f.id and estado = 'vigente'; end if;
  if base.id is null then select * into base from sgc.flujo_version where flujo_id = f.id and estado = 'propuesta'; end if;
  insert into sgc.flujo_version (flujo_id, numero, estado, contenido, origen, fuentes, nota, motivo, base_id, creado_por)
  values (f.id, coalesce((select max(numero) from sgc.flujo_version where flujo_id = f.id), 0) + 1, 'borrador', p_contenido,
          'edicion', coalesce(base.fuentes, '[]'::jsonb), base.nota, nullif(trim(p_motivo), ''), base.id, auth.uid())
  returning * into b;
  return b.id;
end;
$$;

create or replace function sgc.descartar_borrador_flujo(p_version uuid)
returns void
language plpgsql security definer set search_path = sgc, public as $$
begin
  update sgc.flujo_version set estado = 'descartada' where id = p_version and estado = 'borrador' and creado_por = auth.uid();
  if not found then raise exception 'Solo se descarta tu propio borrador'; end if;
end;
$$;

-- Envía a revisión un borrador propio o una propuesta (la de la carga: se copia como versión nueva a nombre de quien la
-- envía, que entonces no la puede aprobar; la propuesta se queda como estaba).
create or replace function sgc.enviar_flujo(p_version uuid, p_motivo text default null)
returns uuid
language plpgsql security definer set search_path = sgc, flujo, org, public as $$
declare
  v sgc.flujo_version;
  f sgc.flujo;
  p sgc.proceso;
  v_unidad uuid;
  v_problemas text[];
  v_id uuid;
begin
  if not public.puede('sistema:procesos', 'editar') then
    raise exception 'Sin permiso para editar procesos' using errcode = 'insufficient_privilege';
  end if;
  select * into v from sgc.flujo_version where id = p_version for update;
  if not found then raise exception 'La versión no existe'; end if;
  if v.estado not in ('borrador', 'propuesta') then raise exception 'Solo se envía un borrador o una propuesta'; end if;
  if v.estado = 'borrador' and v.creado_por is distinct from auth.uid() then raise exception 'Solo envías tu propio borrador'; end if;
  if exists (select 1 from sgc.flujo_version where flujo_id = v.flujo_id and estado = 'en_revision') then
    raise exception 'Ya hay una versión de este flujo en revisión';
  end if;
  if v.estado = 'propuesta' and exists (select 1 from sgc.flujo_version where flujo_id = v.flujo_id and estado = 'borrador') then
    raise exception 'Hay un borrador abierto de este flujo: envíalo o descártalo primero';
  end if;
  v_problemas := sgc.validar_flujo(v.contenido, true);
  if array_length(v_problemas, 1) > 0 then
    raise exception 'Antes de enviar: %', array_to_string(v_problemas, '; ') using errcode = 'check_violation';
  end if;
  select * into f from sgc.flujo where id = v.flujo_id;
  select * into p from sgc.proceso where ref = f.proceso_ref and escenario_id is null and estado = 'vigente' limit 1;
  select pl.unidad_ref into v_unidad from org.plaza pl where pl.ref = p.dueno_plaza_ref and pl.escenario_id is null limit 1;
  if v.estado = 'propuesta' then
    insert into sgc.flujo_version (flujo_id, numero, estado, contenido, origen, fuentes, nota, motivo, base_id, creado_por)
    values (v.flujo_id, (select max(numero) from sgc.flujo_version where flujo_id = v.flujo_id) + 1, 'en_revision', v.contenido,
            v.origen, v.fuentes, v.nota, coalesce(nullif(trim(p_motivo), ''), 'Validación de la propuesta armada desde el original'),
            v.id, auth.uid())
    returning id into v_id;
  else
    update sgc.flujo_version set estado = 'en_revision', motivo = coalesce(nullif(trim(p_motivo), ''), motivo) where id = v.id;
    v_id := v.id;
  end if;
  return flujo.iniciar('flujo_version', v_id,
                       format('Flujo de %s %s · %s · versión %s', coalesce(p.codigo_informe, p.codigo_sgc, ''), p.nombre, f.nombre,
                              (select numero from sgc.flujo_version where id = v_id)),
                       v_unidad, '{}');
end;
$$;

-- Publica (lo llama el flujo al aprobarse): la nueva queda vigente; la vigente anterior y la propuesta, reemplazadas
-- (se quedan en Versiones). Reescribe las proyecciones.
create or replace function sgc.publicar_flujo_version(p_id uuid)
returns void
language plpgsql security definer set search_path = sgc, org, public as $$
declare
  v sgc.flujo_version;
  f sgc.flujo;
begin
  select * into v from sgc.flujo_version where id = p_id;
  select * into f from sgc.flujo where id = v.flujo_id;
  delete from sgc.flujo_actividad where flujo_id = v.flujo_id;
  delete from sgc.flujo_documento where flujo_version_id in (select id from sgc.flujo_version where flujo_id = v.flujo_id);
  -- La fecha de Caracas, no la del servidor (UTC): a las 8 p. m. de Caracas ya es mañana en UTC.
  update sgc.flujo_version set estado = 'reemplazada', reemplazada_en = (now() at time zone 'America/Caracas')::date
   where flujo_id = v.flujo_id and estado in ('vigente', 'propuesta') and id <> p_id;
  update sgc.flujo_version set estado = 'vigente', vigente_desde = (now() at time zone 'America/Caracas')::date where id = p_id;

  insert into sgc.flujo_actividad (flujo_version_id, nodo_id, flujo_id, proceso_ref, orden, tipo, texto, cargo_id, rol_generico, escrito)
  select v.id, n ->> 'id', v.flujo_id, f.proceso_ref, nullif(n ->> 'orden', '')::int, n ->> 'tipo', n ->> 'texto',
         (select x.id from org.cargo x where x.id::text = c ->> 'cargo_id'),
         nullif(c ->> 'rol_generico', ''), nullif(c ->> 'escrito', '')
    from jsonb_array_elements(v.contenido -> 'nodos') n
    left join lateral (select y from jsonb_array_elements(v.contenido -> 'carriles') y where y ->> 'clave' = n ->> 'carril' limit 1) cc(c) on true
   where n ->> 'tipo' in ('actividad', 'decision', 'subproceso', 'espera');

  insert into sgc.flujo_documento (flujo_version_id, nodo_id, documento_id, rol)
  select distinct v.id, n ->> 'id', (d ->> 'documento_id')::uuid,
         case when d ->> 'rol' in ('usa', 'genera', 'consulta') then d ->> 'rol' else 'usa' end
    from jsonb_array_elements(v.contenido -> 'nodos') n
    cross join lateral jsonb_array_elements(case when jsonb_typeof(n -> 'documentos') = 'array' then n -> 'documentos' else '[]'::jsonb end) d
   where nullif(d ->> 'documento_id', '') is not null
     and exists (select 1 from sgc.documento x where x.id::text = d ->> 'documento_id');

  insert into nucleo.evento (objeto_tipo, objeto_id, tipo, autor, datos)
  values ('proceso', f.proceso_ref, 'cambio', v.creado_por,
          jsonb_build_object('accion', 'flujo_vigente', 'flujo_id', f.id, 'version_id', v.id,
                             'resumen', format('Flujo «%s» v%s vigente', f.nombre, v.numero)));
end;
$$;

revoke execute on function sgc.publicar_flujo_version(uuid) from public, anon, authenticated;
revoke execute on function sgc.guardar_flujo(uuid, jsonb, text, uuid, uuid, text) from public, anon;
revoke execute on function sgc.enviar_flujo(uuid, text) from public, anon;
revoke execute on function sgc.descartar_borrador_flujo(uuid) from public, anon;
grant execute on function sgc.guardar_flujo(uuid, jsonb, text, uuid, uuid, text) to authenticated;
grant execute on function sgc.enviar_flujo(uuid, text) to authenticated;
grant execute on function sgc.descartar_borrador_flujo(uuid) to authenticated;
grant execute on function sgc.validar_flujo(jsonb, boolean) to authenticated, service_role;

-- ── 4 · El flujo de aprobaciones: autor, objeto, decisión y ruta ─────────────

CREATE OR REPLACE FUNCTION privado.autor_de_solicitud(p_tipo text, p_objeto uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'org', 'sgc', 'ia', 'public'
AS $function$
  select case p_tipo
    when 'requisicion_personal' then (select creado_por from org.requisicion where id = p_objeto)
    when 'escenario_estructura' then (select creado_por from org.escenario where id = p_objeto)
    when 'escenario_procesos' then (select creado_por from org.escenario where id = p_objeto)
    when 'cambios' then (select creado_por from org.escenario where id = p_objeto)
    when 'proceso' then (select creado_por from sgc.proceso where id = p_objeto)
    when 'nivel_ia' then (select pedido_por from ia.cambio_nivel where id = p_objeto)
    when 'documento_version' then (select creado_por from sgc.documento_version where id = p_objeto)
    when 'flujo_version' then (select creado_por from sgc.flujo_version where id = p_objeto)
  end;
$function$;

-- La línea de tiempo y los avisos de un flujo van al proceso.
CREATE OR REPLACE FUNCTION privado.objeto_de_solicitud(p_tipo text, p_objeto uuid, OUT tipo text, OUT id uuid)
 RETURNS record
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'sgc', 'public'
AS $function$
  select case p_tipo
           when 'requisicion_personal' then 'requisicion'
           when 'proceso' then 'proceso'
           when 'escenario_estructura' then 'escenario'
           when 'escenario_procesos' then 'escenario'
           when 'flujo_version' then 'proceso'
           else p_tipo end,
         case when p_tipo = 'proceso' then coalesce((select ref from sgc.proceso where sgc.proceso.id = p_objeto), p_objeto)
              when p_tipo = 'flujo_version' then coalesce((select f.proceso_ref from sgc.flujo_version v join sgc.flujo f on f.id = v.flujo_id
                                                             where v.id = p_objeto), p_objeto)
              else p_objeto end;
$function$;

CREATE OR REPLACE FUNCTION flujo.al_decidir(p_tipo text, p_objeto uuid, p_accion text, p_hito boolean, p_decision text, p_estado_solicitud text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'flujo', 'org', 'sgc', 'public'
AS $function$
begin
  perform set_config('flujo.aplicando', 'on', true);
  if p_tipo = 'requisicion_personal' then
    if p_decision = 'rechazado' then
      update org.requisicion set estado = 'rechazada' where id = p_objeto;
    elsif p_decision = 'devuelto' then
      update org.requisicion set estado = 'devuelta' where id = p_objeto;
    elsif p_hito then
      update org.requisicion set estado = 'aprobada' where id = p_objeto;
      perform org.aplicar_requisicion(p_objeto);
    elsif p_accion = 'recibir' then
      update org.requisicion set estado = 'en_seleccion' where id = p_objeto;
    end if;
  elsif p_tipo = 'proceso' then
    if p_decision = 'rechazado' or p_decision = 'devuelto' then
      update sgc.proceso set estado = 'borrador' where id = p_objeto and estado = 'en_revision';
    elsif p_estado_solicitud = 'aprobada' then
      perform sgc.publicar_proceso(p_objeto);
    end if;
  elsif p_tipo = 'escenario_estructura' then
    if p_decision in ('rechazado', 'devuelto') then
      update org.escenario set estado = 'borrador' where id = p_objeto;
    elsif p_estado_solicitud = 'aprobada' then
      update org.escenario set estado = 'aprobado' where id = p_objeto;
      perform org.publicar_escenario(p_objeto);
    end if;
  elsif p_tipo = 'escenario_procesos' then
    if p_decision in ('rechazado', 'devuelto') then
      update org.escenario set estado = 'borrador' where id = p_objeto;
    elsif p_estado_solicitud = 'aprobada' then
      update org.escenario set estado = 'aprobado' where id = p_objeto;
      perform sgc.publicar_escenario_procesos(p_objeto);
    end if;
  elsif p_tipo = 'cambios' then
    if p_decision = 'rechazado' then
      update org.escenario set estado = 'descartado' where id = p_objeto;
    elsif p_decision = 'devuelto' then
      perform org.devolver_cambios(p_objeto);
    elsif p_estado_solicitud = 'aprobada' then
      update org.escenario set estado = 'aprobado' where id = p_objeto;
      perform org.publicar_cambios(p_objeto);
    end if;
  elsif p_tipo = 'nivel_ia' then
    perform ia.al_decidir_nivel(p_objeto, p_decision, p_estado_solicitud);
  elsif p_tipo = 'documento_version' then
    if p_decision in ('rechazado', 'devuelto') then
      update sgc.documento_version set estado = 'borrador' where id = p_objeto and estado = 'en_revision';
    elsif p_estado_solicitud = 'aprobada' then
      perform sgc.publicar_documento_version(p_objeto);
    end if;
  elsif p_tipo = 'flujo_version' then
    if p_decision = 'devuelto' then
      update sgc.flujo_version set estado = 'borrador' where id = p_objeto and estado = 'en_revision';
    elsif p_decision = 'rechazado' then
      update sgc.flujo_version set estado = 'descartada' where id = p_objeto and estado = 'en_revision';
    elsif p_estado_solicitud = 'aprobada' then
      perform sgc.publicar_flujo_version(p_objeto);
    end if;
  end if;
end;
$function$;

-- La MISMA ruta de las versiones de proceso y de los lotes de cambios: un paso por la casilla «Aprobar cambios».
do $$
declare v_ruta uuid;
begin
  select id into v_ruta from flujo.ruta where tipo_objeto = 'flujo_version' and activa and vigencia @> current_date;
  if v_ruta is null then
    insert into flujo.ruta (tipo_objeto, nombre, descripcion, activa)
    values ('flujo_version', 'Flujo de un proceso', 'Versión nueva del flujograma de un proceso (carriles, decisiones y documentos)', true)
    returning id into v_ruta;
  end if;
  delete from flujo.ruta_paso where ruta_id = v_ruta;
  insert into flujo.ruta_paso (ruta_id, orden, nombre, resolutor, permiso, accion, hito)
  values (v_ruta, 1, 'Aprueba quien tiene «Aprobar cambios»', 'permiso', 'sistema:cambios:editar', 'aprobar', true);
  update flujo.ruta set permite_suplencia_repetida = false where id = v_ruta;
end $$;

-- ── 5 · El catálogo de cargos para el selector del ejecutor ──────────────────
-- Quien edita procesos no siempre ve Estructura: el selector solo necesita los nombres del catálogo vigente (sin plazas,
-- personas ni costos). Con `sistema:procesos` · ver.
create or replace function sgc.cargos_para_flujo()
returns table (id uuid, nombre text, familia text, sinonimos text[])
language sql stable security definer set search_path = org, public as $$
  select c.id, c.nombre, c.familia, coalesce(c.sinonimos, '{}')
    from org.cargo c
   where c.activo and public.puede('sistema:procesos', 'ver')
   order by c.nombre;
$$;
revoke execute on function sgc.cargos_para_flujo() from public, anon;
grant execute on function sgc.cargos_para_flujo() to authenticated;
