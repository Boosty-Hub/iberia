-- Organización y personas · autogestionable (29-nov-2026, Gabriel por voz: «todo debe ser autogestionable en
-- organigramas, plazas y personas: crear más cargos, reducirlos, hacer escenarios, modificar; que pueda crecer o
-- reducirse en el tiempo, y que todo quede como versiones anteriores para saber cómo se ha movido»).
--
-- Todo sigue entrando por el pipeline de propuestas (org.proponer_cambio → aprobación → org.publicar_cambios; el autor no
-- se aprueba), con la fecha efectiva del lote y sin perder la versión anterior. Lo nuevo:
--
--   1 · CAMBIAR EL CARGO DE UNA PLAZA (`cambiar_cargo_plaza`): versión nueva de la misma plaza (mismo `ref`), así que
--       conserva su ocupante, su dueño de procesos y su lugar en el árbol. Los vínculos cargo ↔ proceso del cargo viejo
--       que tocan a esa plaza se re-enlazan al cargo nuevo (el vínculo viejo se cierra con fecha, no se borra).
--   2 · CARGOS CON HISTORIA: `org.cargo_version` (vigencia daterange, como unidad y plaza) la escribe un trigger en cada
--       alta o cambio de nombre, familia, nivel, sinónimos, propósito o estado, con la fecha del lote. `estructura_al`
--       nombra el cargo como se llamaba en la fecha. Dar de baja a histórico (`dar_de_baja_cargo`: solo sin plazas
--       vigentes; si no, el choque lo dice) y fusionar (`fusionar_cargos`: plazas, vínculos, descripciones y rutas pasan al
--       que queda; el absorbido queda histórico, con su nombre entre los anteriores del que queda).
--   3 · PERSONAS DESDE LA PLATAFORMA: alta, edición y egreso (`alta_persona`, `editar_persona`, `egreso_persona`) con
--       `modulo:empleados` · editar para proponer. `public.empleado_version` guarda cada versión de los datos de la persona
--       (la escribe un trigger: cualquier escritura, también el importador con la clave de servicio, deja la anterior).
--       Lo sensible sigue cerrado: la versión no sirve cédula, teléfono, correo, ingreso, nómina ni motivo de egreso por la
--       API (privilegios de columna) y en el lote viajan aparte (`org.cambio_sensible`, sin acceso para las sesiones).
--   4 · REFERENCIA PROVISIONAL EN EL LOTE: lo que un cambio crea (unidad, plaza, cargo, persona) recibe un id provisional
--       (`org.cambio.provisional`) que otros cambios del mismo lote pueden usar; al simular y al publicar se traduce al id
--       real. Así se asigna gente a una plaza nueva, o se le cuelga una plaza a una unidad nueva, en el mismo lote.
--   5 · VER EL TIEMPO: `org.comparar_fechas(a, b)` (unidades, plazas, dependencias, dotación, ocupantes y cargos) y
--       `org.dotacion_por_mes(desde, hasta)`, las dos sobre `estructura_al`.

-- ── 0 · El lote: referencia provisional, funciones nuevas y datos sensibles aparte ─────────────────────────

alter table org.cambio add column if not exists provisional uuid;
comment on column org.cambio.provisional is
  'Id provisional de lo que este cambio crea (unidad, plaza, cargo, persona). Otros cambios del mismo lote lo usan; al simular y al publicar se traduce al id real.';

alter table org.cambio drop constraint if exists cambio_funcion_check;
alter table org.cambio add constraint cambio_funcion_check check (funcion in (
  'crear_unidad', 'editar_unidad', 'cerrar_unidad',
  'crear_plaza', 'editar_plaza', 'cerrar_plaza', 'cambiar_cargo_plaza',
  'asignar_ocupacion', 'mover_ocupacion', 'terminar_ocupacion',
  'crear_cargo', 'editar_cargo', 'ajustar_cargo', 'crear_cargo_historico', 'dar_de_baja_cargo', 'fusionar_cargos',
  'alta_persona', 'editar_persona', 'egreso_persona',
  'fijar_costo_referencia', 'crear_componente_costo', 'editar_componente_costo', 'retirar_componente_costo',
  'fijar_parametro', 'aprobar_plan_dotacion', 'editar_cruce',
  'crear_vinculo_proceso', 'confirmar_vinculo_proceso', 'confirmar_vinculos_proceso', 'descartar_vinculos_proceso',
  'cerrar_vinculo_proceso'));

-- Los datos sensibles de un cambio de persona (cédula, teléfono, correo, ingreso, nómina, motivo del egreso): quien ve
-- el lote (su autor y quien aprueba cambios) no los lee aquí. Solo los usan las funciones del pipeline.
create table if not exists org.cambio_sensible (
  cambio_id uuid primary key references org.cambio (id) on delete cascade,
  datos     jsonb not null default '{}'::jsonb
);
alter table org.cambio_sensible enable row level security;
revoke all on org.cambio_sensible from public, anon, authenticated;
grant all on org.cambio_sensible to service_role;

create or replace function privado.campos_sensibles_persona()
returns text[] language sql immutable as $$
  select array['cedula', 'telefono', 'email', 'fecha_ingreso', 'tipo_nomina', 'motivo_egreso'];
$$;

-- ── 1 · Cargos con historia ────────────────────────────────────────────────────────────────────────────────

create table if not exists org.cargo_version (
  id              uuid primary key default gen_random_uuid(),
  cargo_id        uuid not null references org.cargo (id) on delete cascade,
  nombre          text not null,
  familia         text,
  nivel           smallint,
  sinonimos       text[] not null default '{}',
  proposito       text,
  activo          boolean not null,
  reemplazado_por uuid,
  vigencia        daterange not null,
  cambio_id       uuid,
  cambiado_por    uuid,
  creado_en       timestamptz not null default now(),
  constraint cargo_version_sin_solape exclude using gist (cargo_id with =, vigencia with &&)
);
create index if not exists cargo_version_cargo on org.cargo_version (cargo_id);
comment on table org.cargo_version is
  'Las versiones de cada cargo: nombre, familia, nivel, sinónimos, propósito y estado, con la vigencia en que rigieron. La escribe el trigger de org.cargo con la fecha del lote.';
alter table org.cargo_version enable row level security;
grant select on org.cargo_version to authenticated;
grant all on org.cargo_version to service_role;
drop policy if exists "ver con estructura" on org.cargo_version;
create policy "ver con estructura" on org.cargo_version for select to authenticated
  using ((select public.puede('sistema:estructura', 'ver')));

-- La fecha del lote que se está aplicando (o simulando); fuera de un lote, hoy en Caracas.
create or replace function org.fecha_del_cambio()
returns date language sql stable set search_path = org, pg_catalog as $$
  select coalesce(nullif(current_setting('cambios.fecha', true), '')::date, org.hoy());
$$;

-- Al renombrar, el nombre de antes queda entre los anteriores (para leer documentos viejos).
create or replace function privado.cargo_nombre_anterior()
returns trigger language plpgsql set search_path = org, public as $$
begin
  if new.nombre is distinct from old.nombre
     and not exists (select 1 from jsonb_array_elements(coalesce(new.nombres_anteriores, '[]')) x
                      where org.plano_cargo(x ->> 'nombre') = org.plano_cargo(old.nombre)) then
    new.nombres_anteriores := coalesce(new.nombres_anteriores, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'nombre', old.nombre, 'visto_hasta', to_char(org.fecha_del_cambio() - 1, 'YYYY-MM-DD'), 'fuente', 'Renombrado en la plataforma'));
  end if;
  return new;
end;
$$;
drop trigger if exists b_cargo_nombre_anterior on org.cargo;
create trigger b_cargo_nombre_anterior before update of nombre on org.cargo
  for each row execute function privado.cargo_nombre_anterior();

create or replace function privado.cargo_versionar()
returns trigger language plpgsql security definer set search_path = org, public as $$
declare d date := org.fecha_del_cambio();
begin
  if tg_op = 'UPDATE' and (new.nombre, new.familia, new.nivel, new.sinonimos, new.proposito, new.activo, new.reemplazado_por)
                          is not distinct from (old.nombre, old.familia, old.nivel, old.sinonimos, old.proposito, old.activo, old.reemplazado_por) then
    return null;
  end if;
  update org.cargo_version set vigencia = org.cerrada_en(vigencia, d)
   where cargo_id = new.id and not isempty(vigencia) and (upper_inf(vigencia) or upper(vigencia) > d);
  insert into org.cargo_version (cargo_id, nombre, familia, nivel, sinonimos, proposito, activo, reemplazado_por, vigencia, cambio_id, cambiado_por)
  values (new.id, new.nombre, new.familia, new.nivel, new.sinonimos, new.proposito, new.activo, new.reemplazado_por,
          daterange(d, null), nullif(current_setting('cambios.cambio_id', true), '')::uuid, auth.uid());
  return null;
end;
$$;
revoke all on function privado.cargo_versionar() from public, anon, authenticated;
drop trigger if exists z_cargo_versionar on org.cargo;
create trigger z_cargo_versionar after insert or update on org.cargo
  for each row execute function privado.cargo_versionar();

-- Lo que ya hay: una versión «desde siempre» por cargo (la historia empieza hoy).
insert into org.cargo_version (cargo_id, nombre, familia, nivel, sinonimos, proposito, activo, reemplazado_por, vigencia)
select c.id, c.nombre, c.familia, c.nivel, c.sinonimos, c.proposito, c.activo, c.reemplazado_por, '(,)'::daterange
  from org.cargo c
 where not exists (select 1 from org.cargo_version v where v.cargo_id = c.id);

-- ── 2 · Re-enlazar vínculos cargo ↔ proceso de un cargo a otro ────────────────────────────────────────────
-- Cierra el vínculo del cargo viejo con la fecha y abre uno igual (rol, plaza, evidencia, estado) del cargo nuevo, salvo
-- que el nuevo ya tenga uno igual abierto. `p_plaza` limita a lo que toca a esa plaza: los de esa plaza y los del cargo
-- sin plaza (que pasan a ser de la plaza). Los del cargo sin plaza se cierran solo si `p_cerrar_del_cargo`.

create or replace function privado.pasar_vinculos(p_de uuid, p_a uuid, p_plaza uuid, p_fecha date, p_cerrar_del_cargo boolean, p_nota text)
returns integer
language plpgsql security definer set search_path = org, public as $$
declare
  l org.cargo_proceso;
  v_plaza uuid;
  n integer := 0;
begin
  for l in
    select * from org.cargo_proceso
     where cargo_id = p_de and escenario_id is null and estado <> 'descartado' and upper_inf(vigencia) and not isempty(vigencia)
       and (p_plaza is null or plaza_ref = p_plaza or plaza_ref is null)
     order by (rol = 'dueno') desc, creado_en
  loop
    v_plaza := case when p_plaza is not null then coalesce(l.plaza_ref, p_plaza) else l.plaza_ref end;
    -- ¿Se cierra el del cargo viejo? Los de la plaza, siempre; los del cargo sin plaza, solo si se pide.
    if l.plaza_ref is not null or p_cerrar_del_cargo then
      update org.cargo_proceso
         set vigencia = org.cerrada_en(vigencia, p_fecha),
             nota = concat_ws(' · ', nota, format('Cerrado el %s: %s', to_char(p_fecha, 'DD-MM-YYYY'), p_nota))
       where id = l.id;
    end if;
    if not exists (select 1 from org.cargo_proceso o
                    where o.cargo_id = p_a and o.escenario_id is null and o.estado <> 'descartado' and upper_inf(o.vigencia)
                      and not isempty(o.vigencia) and o.proceso_ref = l.proceso_ref and o.rol = l.rol
                      and (o.plaza_ref is not distinct from v_plaza or o.plaza_ref is null)) then
      insert into org.cargo_proceso (proceso_ref, cargo_id, rol, plaza_ref, documento_id, cita, evidencias, confianza, estado, origen,
                                     decidido_por, aprobado_por, decidido_en, vigencia, nota)
      values (l.proceso_ref, p_a, l.rol, v_plaza, l.documento_id, l.cita, l.evidencias, l.confianza, l.estado, l.origen,
              l.decidido_por, coalesce(nullif(current_setting('cambios.aprobado_por', true), '')::uuid, l.aprobado_por), l.decidido_en,
              daterange(p_fecha, null), concat_ws(' · ', l.nota, format('Desde el %s: %s', to_char(p_fecha, 'DD-MM-YYYY'), p_nota)));
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;
revoke all on function privado.pasar_vinculos(uuid, uuid, uuid, date, boolean, text) from public, anon, authenticated;

-- ── 3 · Cambiar el cargo de una plaza ─────────────────────────────────────────────────────────────────────

create or replace function privado.cambiar_cargo_de_plaza(p_ref uuid, p_cargo uuid, p_fecha date, p_motivo text, p_vinculos boolean)
returns jsonb
language plpgsql security definer set search_path = org, public, extensions as $$
declare
  v org.plaza;
  v_id uuid;
  c_viejo org.cargo;
  c_nuevo org.cargo;
  n_otras integer;
  n integer := 0;
begin
  select * into v from org.plaza where ref = p_ref and escenario_id is null and vigencia @> p_fecha for update;
  if not found then raise exception 'La plaza no está vigente en esa fecha.' using errcode = 'no_data_found'; end if;
  if v.cargo_id = p_cargo then raise exception 'La plaza ya es de ese cargo.' using errcode = 'check_violation'; end if;
  select * into c_nuevo from org.cargo where id = p_cargo;
  if not found or not c_nuevo.activo then
    raise exception 'Ese cargo no existe o ya es histórico: una plaza solo toma un cargo activo.' using errcode = 'check_violation';
  end if;
  select * into c_viejo from org.cargo where id = v.cargo_id;
  update org.plaza set vigencia = org.cerrada_en(vigencia, p_fecha) where id = v.id;
  insert into org.plaza (ref, unidad_ref, cargo_id, reporta_a_ref, dotacion, tipo_nomina, sede, estado, vigencia, fuente, certeza, nota)
  values (v.ref, v.unidad_ref, p_cargo, v.reporta_a_ref, v.dotacion, v.tipo_nomina, v.sede, v.estado,
          daterange(p_fecha, upper(v.vigencia)), 'Cambio de cargo en la plataforma', v.certeza,
          concat_ws(' · ', v.nota, format('Desde el %s es «%s» (antes «%s»)%s', to_char(p_fecha, 'DD-MM-YYYY'), c_nuevo.nombre, c_viejo.nombre,
                                          coalesce(': ' || nullif(btrim(coalesce(p_motivo, '')), ''), ''))))
  returning id into v_id;
  -- Una versión ya programada para después sigue igual, pero con el cargo nuevo.
  update org.plaza set cargo_id = p_cargo
   where ref = p_ref and escenario_id is null and cargo_id = v.cargo_id and lower(vigencia) > p_fecha;
  if p_vinculos then
    select count(distinct ref)::int into n_otras from org.plaza
     where cargo_id = v.cargo_id and escenario_id is null and vigencia @> p_fecha and ref <> p_ref;
    n := privado.pasar_vinculos(v.cargo_id, p_cargo, p_ref, p_fecha, n_otras = 0,
                                format('la plaza pasó de «%s» a «%s»', c_viejo.nombre, c_nuevo.nombre));
  end if;
  return jsonb_build_object('id', v_id, 'vinculos', n, 'cargo_antes', c_viejo.nombre, 'cargo', c_nuevo.nombre);
end;
$$;
revoke all on function privado.cambiar_cargo_de_plaza(uuid, uuid, date, text, boolean) from public, anon, authenticated;

create or replace function org.cambiar_cargo_plaza(p_ref uuid, p_cargo_id uuid, p_fecha date, p_motivo text default null)
returns jsonb
language plpgsql security invoker set search_path = org, public, extensions as $$
begin
  perform org.exigir_permiso('sistema:estructura', 'editar', 'Tu rol no puede editar la estructura.');
  perform org.exigir_fecha(p_fecha);
  if p_cargo_id is null then raise exception 'Elige el cargo nuevo de la plaza.' using errcode = 'check_violation'; end if;
  return privado.cambiar_cargo_de_plaza(p_ref, p_cargo_id, p_fecha, p_motivo, true);
end;
$$;
revoke all on function org.cambiar_cargo_plaza(uuid, uuid, date, text) from public, anon, authenticated;

-- ── 4 · Dar de baja un cargo (a histórico) y fusionar dos ─────────────────────────────────────────────────

create or replace function org.dar_de_baja_cargo(p_id uuid, p_fecha date, p_motivo text, p_reemplazado_por uuid default null)
returns void
language plpgsql security invoker set search_path = org, flujo, public, extensions as $$
declare
  c org.cargo;
  n integer;
  v_rutas text;
  v_procesos text;
begin
  perform org.exigir_permiso('sistema:estructura', 'editar', 'Tu rol no puede editar cargos.');
  perform org.exigir_fecha(p_fecha);
  if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escribe el motivo de la baja.' using errcode = 'check_violation'; end if;
  select * into c from org.cargo where id = p_id for update;
  if not found then raise exception 'Ese cargo no existe.' using errcode = 'no_data_found'; end if;
  if not c.activo then raise exception '«%» ya es un cargo histórico.', c.nombre using errcode = 'check_violation'; end if;
  select count(distinct ref)::int into n from org.plaza
   where cargo_id = p_id and escenario_id is null and not isempty(vigencia) and vigencia && daterange(p_fecha, null);
  if n > 0 then
    raise exception '«%» tiene % plaza(s) vigentes desde esa fecha: cámbiales el cargo, fusiónalo con otro o ciérralas primero.', c.nombre, n
      using errcode = 'check_violation';
  end if;
  select string_agg(distinct r.nombre, ', ') into v_rutas
    from flujo.ruta_paso s join flujo.ruta r on r.id = s.ruta_id
   where s.resolutor = 'cargo' and s.cargo_id = p_id and r.activa;
  if v_rutas is not null then
    raise exception '«%» firma en la ruta de aprobación «%»: cámbiala primero o fusiona el cargo con el que firmará.', c.nombre, v_rutas
      using errcode = 'check_violation';
  end if;
  select string_agg(distinct pr.nombre, ', ') into v_procesos
    from org.cargo_proceso l join sgc.proceso pr on pr.ref = l.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
   where l.cargo_id = p_id and l.escenario_id is null and l.rol = 'dueno' and l.estado = 'confirmado' and upper_inf(l.vigencia) and not isempty(l.vigencia);
  if v_procesos is not null then
    raise exception '«%» es dueño de «%»: confirma otro dueño primero.', c.nombre, v_procesos using errcode = 'check_violation';
  end if;
  if p_reemplazado_por is not null and (p_reemplazado_por = p_id or not exists (select 1 from org.cargo where id = p_reemplazado_por and activo)) then
    raise exception 'El cargo que lo reemplaza no existe, no está activo o es el mismo.' using errcode = 'foreign_key_violation';
  end if;
  -- Lo que hacía en los procesos: lo confirmado se cierra con la fecha; lo sugerido se descarta. Nada se borra.
  update org.cargo_proceso
     set vigencia = org.cerrada_en(vigencia, p_fecha),
         nota = concat_ws(' · ', nota, format('Cerrado el %s: el cargo pasó a histórico', to_char(p_fecha, 'DD-MM-YYYY')))
   where cargo_id = p_id and escenario_id is null and estado = 'confirmado' and upper_inf(vigencia) and not isempty(vigencia);
  update org.cargo_proceso
     set estado = 'descartado', decidido_por = auth.uid(), decidido_en = now(),
         aprobado_por = nullif(current_setting('cambios.aprobado_por', true), '')::uuid,
         nota = concat_ws(' · ', nota, 'Descartado: el cargo pasó a histórico')
   where cargo_id = p_id and escenario_id is null and estado = 'sugerido' and upper_inf(vigencia);
  update org.cargo
     set activo = false, visto_hasta = greatest(coalesce(visto_hasta, p_fecha - 1), p_fecha - 1),
         reemplazado_por = coalesce(p_reemplazado_por, reemplazado_por),
         nota = concat_ws(' · ', nota, format('Histórico desde el %s: %s', to_char(p_fecha, 'DD-MM-YYYY'), btrim(p_motivo)))
   where id = p_id;
end;
$$;
revoke all on function org.dar_de_baja_cargo(uuid, date, text, uuid) from public, anon, authenticated;

create or replace function org.fusionar_cargos(p_absorbido uuid, p_queda uuid, p_fecha date, p_motivo text default null)
returns jsonb
language plpgsql security invoker set search_path = org, sgc, flujo, public, extensions as $$
declare
  a org.cargo;
  b org.cargo;
  r record;
  n_plazas integer := 0;
  n_vinculos integer;
  n_docs integer := 0;
  n_rutas integer;
  v_viva uuid;
  v_nota text;
begin
  perform org.exigir_permiso('sistema:estructura', 'editar', 'Tu rol no puede editar cargos.');
  perform org.exigir_fecha(p_fecha);
  if p_absorbido is null or p_queda is null or p_absorbido = p_queda then
    raise exception 'Elige otro cargo: uno se absorbe en el otro.' using errcode = 'check_violation';
  end if;
  select * into a from org.cargo where id = p_absorbido for update;
  select * into b from org.cargo where id = p_queda for update;
  if a.id is null or b.id is null then raise exception 'Uno de los dos cargos no existe.' using errcode = 'no_data_found'; end if;
  if not b.activo then raise exception '«%» es histórico: el cargo que queda tiene que estar activo.', b.nombre using errcode = 'check_violation'; end if;
  v_nota := format('«%s» se fusionó en «%s»%s', a.nombre, b.nombre, coalesce(': ' || nullif(btrim(coalesce(p_motivo, '')), ''), ''));

  -- Sus plazas: cada una estrena versión con el cargo que queda (conservan ocupante, dueño y lugar).
  for r in select distinct ref from org.plaza where cargo_id = p_absorbido and escenario_id is null and vigencia @> p_fecha loop
    perform privado.cambiar_cargo_de_plaza(r.ref, p_queda, p_fecha, v_nota, false);
    n_plazas := n_plazas + 1;
  end loop;
  -- Las programadas para después.
  update org.plaza set cargo_id = p_queda where cargo_id = p_absorbido and escenario_id is null and lower(vigencia) > p_fecha;

  -- Lo que hacía en los procesos, todo, pasa al que queda (el del absorbido se cierra con la fecha).
  n_vinculos := privado.pasar_vinculos(p_absorbido, p_queda, null, p_fecha, true, v_nota);

  -- Sus descripciones de cargo: si el que queda no tiene una viva, la suya pasa a ser la del que queda; si ya tiene,
  -- la del absorbido queda colgada del que queda como retirada (historia).
  select id into v_viva from sgc.documento where cargo_id = p_queda and tipologia = 'descripcion_cargo' and estado <> 'retirado' limit 1;
  for r in select id from sgc.documento where cargo_id = p_absorbido and tipologia = 'descripcion_cargo' order by (estado <> 'retirado') desc loop
    if v_viva is null then
      update sgc.documento set cargo_id = p_queda where id = r.id;
      select id into v_viva from sgc.documento where id = r.id and estado <> 'retirado';
    else
      update sgc.documento set cargo_id = p_queda, estado = 'retirado' where id = r.id;
    end if;
    n_docs := n_docs + 1;
  end loop;

  -- Donde firmaba en una ruta de aprobación, firma el que queda.
  update flujo.ruta_paso set cargo_id = p_queda where resolutor = 'cargo' and cargo_id = p_absorbido;
  get diagnostics n_rutas = row_count;

  -- El que queda suma los nombres: el del absorbido como anterior y sus sinónimos de hoy.
  perform org.ajustar_cargo(p_queda, jsonb_build_object(
    'sinonimos_agregar', to_jsonb(a.sinonimos),
    'nombres_anteriores_agregar', jsonb_build_array(jsonb_build_object('nombre', a.nombre, 'visto_hasta', to_char(p_fecha - 1, 'YYYY-MM-DD'), 'fuente', 'Fusión en la plataforma'))
                                  || coalesce(a.nombres_anteriores, '[]'::jsonb)));
  update org.cargo
     set activo = false, reemplazado_por = p_queda, visto_hasta = greatest(coalesce(visto_hasta, p_fecha - 1), p_fecha - 1),
         nota = concat_ws(' · ', nota, format('Desde el %s: %s', to_char(p_fecha, 'DD-MM-YYYY'), v_nota))
   where id = p_absorbido;
  return jsonb_build_object('plazas', n_plazas, 'vinculos', n_vinculos, 'descripciones', n_docs, 'rutas', n_rutas);
end;
$$;
revoke all on function org.fusionar_cargos(uuid, uuid, date, text) from public, anon, authenticated;

-- ── 5 · Personas: egreso, historia de versiones y las operaciones ─────────────────────────────────────────

alter table public.empleados add column if not exists fecha_egreso date;
alter table public.empleados add column if not exists motivo_egreso text;
comment on column public.empleados.fecha_egreso is 'Desde qué fecha la persona ya no está (egreso por la plataforma). Con fecha futura sigue activa hasta ese día.';
comment on column public.empleados.motivo_egreso is 'Motivo del egreso. Sensible: no sale por la API (sin privilegio de columna).';
-- La fecha de egreso es del directorio; el motivo, no.
grant select (fecha_egreso) on public.empleados to authenticated;

create table if not exists public.empleado_version (
  id              uuid primary key default gen_random_uuid(),
  empleado_id     uuid not null references public.empleados (id) on delete cascade,
  numero          integer not null,
  ficha           text,
  nombre_completo text,
  cargo           text,
  area_id         uuid,
  sede            text,
  nivel           text,
  familia_oficio  text,
  activo          boolean,
  fecha_egreso    date,
  -- Sensibles: sin privilegio de columna para las sesiones (se leen por public.versiones_empleado).
  cedula          text,
  telefono        text,
  email           text,
  fecha_ingreso   date,
  tipo_nomina     text,
  motivo_egreso   text,
  campos          text[] not null default '{}',
  vigencia        daterange not null,
  origen          text not null,
  cambio_id       uuid,
  cambiado_por    uuid,
  aprobado_por    uuid,
  creado_en       timestamptz not null default now(),
  constraint empleado_version_numero unique (empleado_id, numero),
  constraint empleado_version_sin_solape exclude using gist (empleado_id with =, vigencia with &&)
);
comment on table public.empleado_version is
  'Cada versión de los datos de una persona del padrón, con su vigencia, qué campos cambiaron y de dónde vino (plataforma, importador, servicio). La escribe un trigger de public.empleados. Lo sensible no sale por la API.';
alter table public.empleado_version enable row level security;
revoke all on public.empleado_version from public, anon, authenticated;
grant select (id, empleado_id, numero, ficha, nombre_completo, cargo, area_id, sede, nivel, familia_oficio, activo, fecha_egreso,
              campos, vigencia, origen, cambio_id, cambiado_por, aprobado_por, creado_en)
  on public.empleado_version to authenticated;
grant all on public.empleado_version to service_role;
drop policy if exists "ver con padron o estructura" on public.empleado_version;
create policy "ver con padron o estructura" on public.empleado_version for select to authenticated
  using ((select public.es_editor()) or (select public.puede('modulo:empleados', 'editar')) or (select public.puede('sistema:estructura', 'ver')));

create or replace function privado.empleados_versionar()
returns trigger language plpgsql security definer set search_path = public, org as $$
declare
  d date := org.fecha_del_cambio();
  v_campos text[];
  v_num integer;
  v_seguidos text[] := array['ficha', 'nombre_completo', 'cargo', 'area_id', 'sede', 'nivel', 'familia_oficio', 'activo', 'fecha_egreso',
                             'cedula', 'telefono', 'email', 'fecha_ingreso', 'tipo_nomina', 'motivo_egreso'];
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(k order by k), '{}') into v_campos
      from unnest(v_seguidos) k where (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k);
    if cardinality(v_campos) = 0 then return null; end if;
  else
    v_campos := '{}';
  end if;
  update public.empleado_version set vigencia = org.cerrada_en(vigencia, d)
   where empleado_id = new.id and not isempty(vigencia) and (upper_inf(vigencia) or upper(vigencia) > d);
  select coalesce(max(numero), 0) + 1 into v_num from public.empleado_version where empleado_id = new.id;
  insert into public.empleado_version (empleado_id, numero, ficha, nombre_completo, cargo, area_id, sede, nivel, familia_oficio, activo,
                                       fecha_egreso, cedula, telefono, email, fecha_ingreso, tipo_nomina, motivo_egreso, campos, vigencia,
                                       origen, cambio_id, cambiado_por, aprobado_por)
  values (new.id, v_num, new.ficha, new.nombre_completo, new.cargo, new.area_id, new.sede, new.nivel, new.familia_oficio, new.activo,
          new.fecha_egreso, new.cedula, new.telefono, new.email, new.fecha_ingreso, new.tipo_nomina, new.motivo_egreso, v_campos,
          daterange(d, null),
          coalesce(nullif(current_setting('empleados.origen', true), ''),
                   case when nullif(current_setting('cambios.cambio_id', true), '') is not null then 'plataforma'
                        when auth.uid() is null then 'servicio' else 'sesion' end),
          nullif(current_setting('cambios.cambio_id', true), '')::uuid, auth.uid(),
          nullif(current_setting('cambios.aprobado_por', true), '')::uuid);
  return null;
end;
$$;
revoke all on function privado.empleados_versionar() from public, anon, authenticated;
drop trigger if exists z_empleados_versionar on public.empleados;
create trigger z_empleados_versionar after insert or update on public.empleados
  for each row execute function privado.empleados_versionar();

-- Lo que ya hay: la versión 1 de cada persona, «desde siempre» (la historia empieza hoy).
insert into public.empleado_version (empleado_id, numero, ficha, nombre_completo, cargo, area_id, sede, nivel, familia_oficio, activo,
                                     fecha_egreso, cedula, telefono, email, fecha_ingreso, tipo_nomina, motivo_egreso, vigencia, origen)
select e.id, 1, e.ficha, e.nombre_completo, e.cargo, e.area_id, e.sede, e.nivel, e.familia_oficio, e.activo,
       e.fecha_egreso, e.cedula, e.telefono, e.email, e.fecha_ingreso, e.tipo_nomina, e.motivo_egreso, '(,)'::daterange, 'carga_inicial'
  from public.empleados e
 where not exists (select 1 from public.empleado_version v where v.empleado_id = e.id);

-- Las versiones de una persona, con lo sensible solo para quien lo ve en el padrón (como contacto_empleados).
create or replace function public.versiones_empleado(p_id uuid)
returns table (numero integer, desde date, hasta date, vacia boolean, campos text[], origen text, quien text, aprobo text,
               ficha text, nombre_completo text, cargo text, area text, sede text, nivel text, familia_oficio text, activo boolean,
               fecha_egreso date, cedula text, telefono text, email text, fecha_ingreso date, tipo_nomina text, motivo_egreso text)
language sql stable security definer set search_path = '' as $$
  with k as (
    select public.es_editor() or public.puede('modulo:empleados', 'editar') as completo,
           public.es_editor() or public.puede('modulo:empleados', 'editar') or public.puede('sistema:estructura', 'ver') as lee
  )
  select v.numero, lower(v.vigencia), upper(v.vigencia), isempty(v.vigencia), v.campos, v.origen,
         (select p.nombre_completo from public.profiles p where p.id = v.cambiado_por),
         (select p.nombre_completo from public.profiles p where p.id = v.aprobado_por),
         v.ficha, v.nombre_completo, v.cargo, (select a.nombre from public.areas a where a.id = v.area_id), v.sede, v.nivel,
         v.familia_oficio, v.activo, v.fecha_egreso,
         case when k.completo then v.cedula end, case when k.completo then v.telefono end, case when k.completo then v.email end,
         case when k.completo then v.fecha_ingreso end, case when k.completo then v.tipo_nomina end,
         case when k.completo then v.motivo_egreso end
    from public.empleado_version v cross join k
   where k.lee and v.empleado_id = p_id
   order by v.numero desc;
$$;
revoke all on function public.versiones_empleado(uuid) from public, anon;
grant execute on function public.versiones_empleado(uuid) to authenticated;

-- El trigger de columnas de empleados: lo que entra por el pipeline (alta, edición, egreso aprobados) pasa; el resto
-- sigue igual (la persona no se cambia su identidad ni su lugar; quién publica, la casilla del canal).
create or replace function privado.empleados_proteger_acceso()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.es_editor() or coalesce(current_setting('empleados.por_propuesta', true), '') = 'on' then
    return new;
  end if;
  if (new.puede_publicar, new.es_moderador) is distinct from (old.puede_publicar, old.es_moderador)
     and not public.puede('modulo:reportes', 'editar') then
    raise exception 'Solo quien administra el canal decide quién publica o modera'
      using errcode = 'insufficient_privilege';
  end if;
  if (new.cedula, new.ficha, new.nombre_completo, new.cargo, new.area_id, new.sede, new.nivel,
      new.tipo_nomina, new.familia_oficio, new.activo, new.perfil_id, new.fecha_ingreso, new.fecha_egreso, new.motivo_egreso)
     is distinct from
     (old.cedula, old.ficha, old.nombre_completo, old.cargo, old.area_id, old.sede, old.nivel,
      old.tipo_nomina, old.familia_oficio, old.activo, old.perfil_id, old.fecha_ingreso, old.fecha_egreso, old.motivo_egreso) then
    raise exception 'Esos datos los cambia Capital Humano en el padrón'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
revoke execute on function privado.empleados_proteger_acceso() from public, anon, authenticated;

create or replace function org.exigir_padron()
returns void language plpgsql stable set search_path = public as $$
begin
  if not public.puede('modulo:empleados', 'editar') then
    raise exception 'Tu rol no trabaja el padrón: dar de alta, editar o dar egreso a una persona es de Capital Humano.' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function org.exigir_padron() from public, anon, authenticated;

-- Valida y normaliza los datos de una persona (alta o edición). Devuelve la fila como jsonb.
create or replace function privado.validar_persona(p_actual jsonb, p_parche jsonb, p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = public, org as $$
declare
  r jsonb := coalesce(p_actual, '{}'::jsonb);
  k text;
  v_permitidos text[] := array['nombre_completo', 'ficha', 'cedula', 'cargo', 'area_id', 'sede', 'nivel', 'tipo_nomina', 'familia_oficio',
                               'telefono', 'email', 'fecha_ingreso'];
  x text;
  otro text;
begin
  for k in select jsonb_object_keys(coalesce(p_parche, '{}')) loop
    if not k = any (v_permitidos) then raise exception 'Campo de la persona no válido: %', k using errcode = 'invalid_parameter_value'; end if;
    x := nullif(btrim(coalesce(p_parche ->> k, '')), '');
    r := r || jsonb_build_object(k, x);
  end loop;
  -- El nombre siempre; lo demás, solo lo que este cambio trae (un dato viejo raro no bloquea otra corrección).
  if length(coalesce(r ->> 'nombre_completo', '')) < 5 or position(' ' in coalesce(r ->> 'nombre_completo', '')) = 0 then
    raise exception 'Escribe nombre y apellido de la persona.' using errcode = 'check_violation';
  end if;
  if p_parche ? 'ficha' and r ->> 'ficha' is not null then
    select nombre_completo into otro from public.empleados where ficha = r ->> 'ficha' and id is distinct from p_id limit 1;
    if otro is not null then raise exception 'La ficha % ya es de %.', r ->> 'ficha', otro using errcode = 'unique_violation'; end if;
  end if;
  if p_parche ? 'cedula' and r ->> 'cedula' is not null then
    r := r || jsonb_build_object('cedula', upper(regexp_replace(r ->> 'cedula', '[\s.\-]', '', 'g')));
    if (r ->> 'cedula') !~ '^[VEJP]?[0-9]{5,10}$' then raise exception 'La cédula se escribe con sus números (V12345678).' using errcode = 'check_violation'; end if;
    select nombre_completo into otro from public.empleados where cedula = r ->> 'cedula' and id is distinct from p_id limit 1;
    if otro is not null then raise exception 'Esa cédula ya es de %.', otro using errcode = 'unique_violation'; end if;
  end if;
  if p_parche ? 'nivel' and coalesce(r ->> 'nivel', 'administrativo') not in ('direccion', 'gerencia', 'jefatura', 'administrativo', 'planta') then
    raise exception 'Nivel no válido: %', r ->> 'nivel' using errcode = 'check_violation';
  end if;
  if p_parche ? 'tipo_nomina' and coalesce(r ->> 'tipo_nomina', 'mensual') not in ('mensual', 'diaria') then
    raise exception 'Nómina no válida: %', r ->> 'tipo_nomina' using errcode = 'check_violation';
  end if;
  if p_parche ? 'sede' and r ->> 'sede' is not null and r ->> 'sede' not in ('caracas', 'cagua', 'campo') then
    raise exception 'Sede no válida: %', r ->> 'sede' using errcode = 'check_violation';
  end if;
  if p_parche ? 'familia_oficio' and coalesce(r ->> 'familia_oficio', 'generico') not in
       ('linea', 'cocina', 'almacen', 'mantenimiento', 'laboratorio', 'limpieza', 'seguridad', 'oficina', 'supervision', 'generico') then
    raise exception 'Oficio no válido: %', r ->> 'familia_oficio' using errcode = 'check_violation';
  end if;
  if p_parche ? 'area_id' and r ->> 'area_id' is not null and not exists (select 1 from public.areas where id = (r ->> 'area_id')::uuid) then
    raise exception 'Esa área no existe.' using errcode = 'foreign_key_violation';
  end if;
  if p_parche ? 'email' and r ->> 'email' is not null and (r ->> 'email') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'El correo no se lee bien: %', r ->> 'email' using errcode = 'check_violation';
  end if;
  if p_parche ? 'telefono' and r ->> 'telefono' is not null and length(regexp_replace(r ->> 'telefono', '\D', '', 'g')) < 10 then
    raise exception 'El teléfono necesita el código de área (0414…, 0212…).' using errcode = 'check_violation';
  end if;
  if p_parche ? 'fecha_ingreso' and r ->> 'fecha_ingreso' is not null then perform (r ->> 'fecha_ingreso')::date; end if;
  return r;
end;
$$;
revoke all on function privado.validar_persona(jsonb, jsonb, uuid) from public, anon, authenticated;

create or replace function org.alta_persona(p_datos jsonb, p_fecha date)
returns uuid
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  r jsonb;
  v_id uuid;
begin
  perform org.exigir_padron();
  perform org.exigir_fecha(p_fecha);
  r := privado.validar_persona('{}'::jsonb, p_datos, null);
  perform set_config('empleados.por_propuesta', 'on', true);
  insert into public.empleados (ficha, cedula, nombre_completo, cargo, area_id, sede, nivel, tipo_nomina, familia_oficio, telefono, email,
                                fecha_ingreso, activo)
  values (r ->> 'ficha', r ->> 'cedula', r ->> 'nombre_completo', r ->> 'cargo', (r ->> 'area_id')::uuid, r ->> 'sede',
          coalesce(r ->> 'nivel', 'administrativo'), coalesce(r ->> 'tipo_nomina', 'mensual'), coalesce(r ->> 'familia_oficio', 'generico'),
          r ->> 'telefono', r ->> 'email', coalesce((r ->> 'fecha_ingreso')::date, p_fecha), true)
  returning id into v_id;
  perform set_config('empleados.por_propuesta', '', true);
  return v_id;
end;
$$;
revoke all on function org.alta_persona(jsonb, date) from public, anon, authenticated;

create or replace function org.editar_persona(p_id uuid, p_parche jsonb, p_fecha date)
returns void
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  e public.empleados;
  r jsonb;
  antes jsonb;
begin
  perform org.exigir_padron();
  perform org.exigir_fecha(p_fecha);
  select * into e from public.empleados where id = p_id for update;
  if not found then raise exception 'Esa persona no está en el padrón.' using errcode = 'no_data_found'; end if;
  if coalesce(p_parche, '{}'::jsonb) = '{}'::jsonb then raise exception 'No hay cambios que guardar.' using errcode = 'check_violation'; end if;
  antes := jsonb_build_object('nombre_completo', e.nombre_completo, 'ficha', e.ficha, 'cedula', e.cedula, 'cargo', e.cargo, 'area_id', e.area_id,
                              'sede', e.sede, 'nivel', e.nivel, 'tipo_nomina', e.tipo_nomina, 'familia_oficio', e.familia_oficio,
                              'telefono', e.telefono, 'email', e.email, 'fecha_ingreso', e.fecha_ingreso);
  r := privado.validar_persona(antes, p_parche, p_id);
  if not exists (select 1 from jsonb_each(r) j where (antes -> j.key) is distinct from j.value) then
    raise exception 'No hay cambios que guardar.' using errcode = 'check_violation';
  end if;
  perform set_config('empleados.por_propuesta', 'on', true);
  update public.empleados
     set nombre_completo = r ->> 'nombre_completo', ficha = r ->> 'ficha', cedula = r ->> 'cedula', cargo = r ->> 'cargo',
         area_id = (r ->> 'area_id')::uuid, sede = r ->> 'sede', nivel = coalesce(r ->> 'nivel', e.nivel),
         tipo_nomina = coalesce(r ->> 'tipo_nomina', e.tipo_nomina), familia_oficio = coalesce(r ->> 'familia_oficio', e.familia_oficio),
         telefono = r ->> 'telefono', email = r ->> 'email', fecha_ingreso = (r ->> 'fecha_ingreso')::date
   where id = p_id;
  perform set_config('empleados.por_propuesta', '', true);
end;
$$;
revoke all on function org.editar_persona(uuid, jsonb, date) from public, anon, authenticated;

-- El egreso: desde la fecha deja de ocupar sus plazas (las ocupaciones se cierran, no se borran) y queda inactiva. Con
-- fecha futura sigue activa hasta ese día (lo aplica `org.aplicar_egresos`).
create or replace function org.egreso_persona(p_id uuid, p_fecha date, p_motivo text)
returns integer
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  e public.empleados;
  n integer;
begin
  perform org.exigir_padron();
  perform org.exigir_fecha(p_fecha);
  if length(btrim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo del egreso.' using errcode = 'check_violation'; end if;
  select * into e from public.empleados where id = p_id for update;
  if not found then raise exception 'Esa persona no está en el padrón.' using errcode = 'no_data_found'; end if;
  if not e.activo or e.fecha_egreso is not null then
    raise exception '% ya tiene su egreso registrado.', e.nombre_completo using errcode = 'check_violation';
  end if;
  update org.ocupacion
     set vigencia = org.cerrada_en(vigencia, p_fecha),
         motivo = concat_ws(' · ', motivo, format('Termina el %s: egreso', to_char(p_fecha, 'DD-MM-YYYY')))
   where empleado_id = p_id and not isempty(vigencia) and (upper_inf(vigencia) or upper(vigencia) > p_fecha);
  get diagnostics n = row_count;
  perform set_config('empleados.por_propuesta', 'on', true);
  update public.empleados
     set fecha_egreso = p_fecha, motivo_egreso = btrim(p_motivo), activo = p_fecha > org.hoy()
   where id = p_id;
  perform set_config('empleados.por_propuesta', '', true);
  return n;
end;
$$;
revoke all on function org.egreso_persona(uuid, date, text) from public, anon, authenticated;

-- Los egresos con fecha que ya llegó: la persona pasa a inactiva (sin enlace ni directorio).
create or replace function org.aplicar_egresos()
returns integer
language plpgsql security definer set search_path = org, public as $$
declare n integer;
begin
  perform set_config('empleados.por_propuesta', 'on', true);
  perform set_config('empleados.origen', 'egreso_programado', true);
  update public.empleados set activo = false where activo and fecha_egreso is not null and fecha_egreso <= org.hoy();
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function org.aplicar_egresos() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('aplicar-egresos', '5 4 * * *', 'select org.aplicar_egresos()');
  end if;
end $$;

-- ── 6 · El pipeline: datos sensibles aparte, referencia provisional, fecha del lote ───────────────────────

create or replace function org.ejecutar_cambio(c org.cambio, d date)
returns void
language plpgsql security invoker set search_path = org, sgc, public, extensions as $$
declare
  a jsonb := c.args;
  pa jsonb := coalesce(c.parche, '{}');
  s jsonb;
  m jsonb := coalesce(nullif(current_setting('cambios.mapa', true), ''), '{}')::jsonb;
  k text;
  v text;
  u org.unidad;
  p org.plaza;
  u_ref uuid;
  nuevo uuid;
begin
  perform set_config('cambios.cambio_id', c.id::text, true);
  -- Lo sensible viaja aparte del lote; aquí vuelve a sus argumentos.
  select datos into s from org.cambio_sensible where cambio_id = c.id;
  if s is not null then
    if s ? 'p_datos' then a := jsonb_set(a, '{p_datos}', coalesce(a -> 'p_datos', '{}') || (s -> 'p_datos')); end if;
    if s ? 'parche' then pa := pa || (s -> 'parche'); end if;
    if s ? 'p_motivo' then a := a || jsonb_build_object('p_motivo', s -> 'p_motivo'); end if;
  end if;
  -- Lo que crearon los cambios anteriores del lote: el id provisional pasa a ser el real.
  for k, v in select key, value #>> '{}' from jsonb_each(m) loop
    a := replace(a::text, k, v)::jsonb;
    pa := replace(pa::text, k, v)::jsonb;
  end loop;
  u_ref := (a ->> 'p_ref')::uuid;

  case c.funcion
    when 'crear_unidad' then
      nuevo := org.crear_unidad(a ->> 'p_clave', a ->> 'p_nombre', a ->> 'p_tipo', (a ->> 'p_padre_ref')::uuid, a ->> 'p_sede', d, a ->> 'p_codigo', a ->> 'p_nota');
    when 'editar_unidad' then
      select * into u from org.unidad where ref = u_ref and escenario_id is null and vigencia @> d;
      if not found then raise exception 'La unidad ya no está vigente.' using errcode = 'no_data_found'; end if;
      perform org.editar_unidad(u.ref, d,
        case when pa ? 'nombre' then pa ->> 'nombre' else u.nombre end,
        case when pa ? 'tipo' then pa ->> 'tipo' else u.tipo end,
        case when pa ? 'padre_ref' then (pa ->> 'padre_ref')::uuid else u.padre_ref end,
        coalesce(case when pa ? 'sede' then pa ->> 'sede' else u.sede end, ''),
        coalesce(case when pa ? 'codigo' then pa ->> 'codigo' else u.codigo_organigrama end, ''),
        coalesce(pa ->> 'certeza', ''), '');
    when 'cerrar_unidad' then
      perform org.cerrar_unidad(u_ref, d, a ->> 'p_motivo');
    when 'crear_plaza' then
      nuevo := org.crear_plaza((a ->> 'p_unidad_ref')::uuid, (a ->> 'p_cargo_id')::uuid, (a ->> 'p_dotacion')::int,
        (a ->> 'p_reporta_a_ref')::uuid, a ->> 'p_tipo_nomina', a ->> 'p_sede', a ->> 'p_estado', d, a ->> 'p_nota');
    when 'editar_plaza' then
      select * into p from org.plaza where ref = u_ref and escenario_id is null and vigencia @> d;
      if not found then raise exception 'La plaza ya no está vigente.' using errcode = 'no_data_found'; end if;
      perform org.editar_plaza(p.ref, d,
        case when pa ? 'dotacion' then (pa ->> 'dotacion')::int else p.dotacion end,
        case when pa ? 'reporta_a_ref' then (pa ->> 'reporta_a_ref')::uuid else p.reporta_a_ref end,
        case when pa ? 'estado' then pa ->> 'estado' else p.estado end,
        coalesce(case when pa ? 'tipo_nomina' then pa ->> 'tipo_nomina' else p.tipo_nomina end, ''),
        coalesce(case when pa ? 'sede' then pa ->> 'sede' else p.sede end, ''),
        case when pa ? 'unidad_ref' then (pa ->> 'unidad_ref')::uuid else p.unidad_ref end,
        coalesce(pa ->> 'certeza', ''), '');
    when 'cerrar_plaza' then
      perform org.cerrar_plaza(u_ref, d, a ->> 'p_motivo');
    when 'cambiar_cargo_plaza' then
      perform org.cambiar_cargo_plaza(u_ref, (a ->> 'p_cargo_id')::uuid, d, a ->> 'p_motivo');
    when 'asignar_ocupacion' then
      perform org.asignar_ocupacion((a ->> 'p_plaza_ref')::uuid, (a ->> 'p_empleado_id')::uuid, a ->> 'p_tipo', d,
        coalesce((a ->> 'p_excede')::boolean, false), a ->> 'p_motivo');
    when 'mover_ocupacion' then
      perform org.mover_ocupacion((a ->> 'p_id')::uuid, (a ->> 'p_plaza_destino')::uuid, d, a ->> 'p_tipo',
        coalesce((a ->> 'p_excede')::boolean, false), a ->> 'p_motivo');
    when 'terminar_ocupacion' then
      perform org.terminar_ocupacion((a ->> 'p_id')::uuid, d, a ->> 'p_motivo');
    when 'crear_cargo' then
      nuevo := org.crear_cargo(a ->> 'p_nombre', a ->> 'p_familia', a ->> 'p_nivel',
        (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(a -> 'p_sinonimos', '[]')) x), a ->> 'p_proposito');
    when 'editar_cargo' then
      perform org.editar_cargo((a ->> 'p_id')::uuid, a ->> 'p_campo', a ->> 'p_valor');
    when 'ajustar_cargo' then
      perform org.ajustar_cargo((a ->> 'p_id')::uuid, pa);
    when 'crear_cargo_historico' then
      nuevo := org.crear_cargo_historico(a ->> 'p_nombre', a ->> 'p_familia', a ->> 'p_nivel',
        (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(a -> 'p_sinonimos', '[]')) x),
        (a ->> 'p_visto_hasta')::date, (a ->> 'p_reemplazado_por')::uuid, a ->> 'p_nota');
    when 'dar_de_baja_cargo' then
      perform org.dar_de_baja_cargo((a ->> 'p_id')::uuid, d, a ->> 'p_motivo', (a ->> 'p_reemplazado_por')::uuid);
    when 'fusionar_cargos' then
      perform org.fusionar_cargos((a ->> 'p_absorbido')::uuid, (a ->> 'p_queda')::uuid, d, a ->> 'p_motivo');
    when 'alta_persona' then
      nuevo := org.alta_persona(coalesce(a -> 'p_datos', '{}'), d);
    when 'editar_persona' then
      perform org.editar_persona((a ->> 'p_id')::uuid, pa, d);
    when 'egreso_persona' then
      -- El egreso puede pedir su propia fecha (después de la del lote): «deja de trabajar desde».
      perform org.egreso_persona((a ->> 'p_id')::uuid, greatest(coalesce((a ->> 'p_fecha')::date, d), d), a ->> 'p_motivo');
    when 'fijar_costo_referencia' then
      perform org.fijar_costo_referencia((a ->> 'p_cargo')::uuid, (a ->> 'p_salario')::numeric, a ->> 'p_moneda',
        (a ->> 'p_bonos_usd')::numeric, d, a ->> 'p_fuente');
    when 'crear_componente_costo' then
      perform org.crear_componente_costo(a ->> 'p_nombre', a ->> 'p_forma', (a ->> 'p_valor')::numeric, a ->> 'p_base',
        (a ->> 'p_tope')::numeric, a ->> 'p_piso', a ->> 'p_moneda', a ->> 'p_aplica_a', a ->> 'p_base_legal', a ->> 'p_fuente',
        coalesce((a ->> 'p_por_confirmar')::boolean, false), d, a ->> 'p_nota');
    when 'editar_componente_costo' then
      perform org.editar_componente_costo((a ->> 'p_id')::uuid, d, a ->> 'p_forma', (a ->> 'p_valor')::numeric, a ->> 'p_base',
        (a ->> 'p_tope')::numeric, a ->> 'p_piso', a ->> 'p_moneda', a ->> 'p_aplica_a', a ->> 'p_base_legal', a ->> 'p_fuente',
        coalesce((a ->> 'p_por_confirmar')::boolean, false), a ->> 'p_nota');
    when 'retirar_componente_costo' then
      perform org.retirar_componente_costo((a ->> 'p_id')::uuid, d);
    when 'fijar_parametro' then
      perform org.fijar_parametro(a ->> 'p_clave', (a ->> 'p_valor')::numeric, d, a ->> 'p_fuente', coalesce((a ->> 'p_por_confirmar')::boolean, false));
    when 'aprobar_plan_dotacion' then
      perform org.aprobar_plan_dotacion((a ->> 'p_plan')::uuid);
    when 'editar_cruce' then
      perform sgc.editar_cruce((a ->> 'p_id')::uuid, a ->> 'p_campo', a ->> 'p_valor');
    when 'crear_vinculo_proceso' then
      perform org.crear_vinculo_proceso((a ->> 'p_proceso_ref')::uuid, (a ->> 'p_cargo_id')::uuid, a ->> 'p_rol_generico', a ->> 'p_rol',
        (a ->> 'p_plaza_ref')::uuid, (a ->> 'p_documento_id')::uuid, a ->> 'p_cita', a ->> 'p_nota', d);
    when 'confirmar_vinculo_proceso' then
      perform org.confirmar_vinculo_proceso((a ->> 'p_id')::uuid, (a ->> 'p_plaza_ref')::uuid, d);
    when 'confirmar_vinculos_proceso' then
      perform org.confirmar_vinculos_proceso((select coalesce(array_agg(x::uuid), '{}') from jsonb_array_elements_text(coalesce(a -> 'p_ids', '[]')) x), d);
    when 'descartar_vinculos_proceso' then
      perform org.descartar_vinculos_proceso((select coalesce(array_agg(x::uuid), '{}') from jsonb_array_elements_text(coalesce(a -> 'p_ids', '[]')) x), a ->> 'p_motivo');
    when 'cerrar_vinculo_proceso' then
      perform org.cerrar_vinculo_proceso((a ->> 'p_id')::uuid, d, a ->> 'p_motivo');
  end case;
  if c.provisional is not null and nuevo is not null then
    perform set_config('cambios.mapa', (m || jsonb_build_object(c.provisional::text, nuevo::text))::text, true);
  end if;
  perform set_config('cambios.cambio_id', '', true);
end;
$$;
revoke execute on function org.ejecutar_cambio(org.cambio, date) from authenticated, public, anon;

-- Simula un lote (más un cambio nuevo) en la fecha y lo deshace. Devuelve null si cuadra, o el primer error.
create or replace function org.simular_cambios(p_esc uuid, p_nuevo org.cambio, p_fecha date)
returns text
language plpgsql security definer set search_path = org, public, extensions as $$
declare c org.cambio;
begin
  begin
    perform set_config('cambios.fecha', p_fecha::text, true);
    perform set_config('cambios.mapa', '{}', true);
    for c in select * from org.cambio where escenario_id = p_esc order by orden loop
      perform org.ejecutar_cambio(c, p_fecha);
    end loop;
    if p_nuevo.funcion is not null then perform org.ejecutar_cambio(p_nuevo, p_fecha); end if;
    raise exception using errcode = 'P0001', message = '__simulacion_ok__';
  exception when others then
    perform set_config('cambios.fecha', '', true);
    perform set_config('cambios.mapa', '', true);
    if sqlerrm = '__simulacion_ok__' then return null; end if;
    return sqlerrm;
  end;
end;
$$;
revoke all on function org.simular_cambios(uuid, org.cambio, date) from public, anon, authenticated;

-- Proponer: igual que antes, más el id provisional de lo que el cambio crea y lo sensible aparte.
create or replace function org.proponer_cambio(p_funcion text, p_args jsonb, p_descripcion text,
                                               p_parche jsonb default null, p_objeto text default null, p_objeto_ref uuid default null)
returns jsonb
language plpgsql security definer set search_path = org, public, extensions as $$
declare
  v_yo uuid := auth.uid();
  v_esc uuid;
  v_nuevo org.cambio;
  v_error text;
  v_n int;
  v_id uuid;
  v_prov uuid := case when p_funcion in ('crear_unidad', 'crear_plaza', 'crear_cargo', 'crear_cargo_historico', 'alta_persona')
                      then gen_random_uuid() end;
  v_args jsonb := coalesce(p_args, '{}');
  v_parche jsonb := p_parche;
  v_sens jsonb := '{}';
  v_campos text[] := privado.campos_sensibles_persona();
begin
  if v_yo is null then raise exception 'Sesión requerida' using errcode = 'insufficient_privilege'; end if;
  select id into v_esc from org.escenario where tipo = 'cambios' and estado = 'borrador' and creado_por = v_yo;
  if v_esc is null then
    insert into org.escenario (nombre, descripcion, alcance, tipo, creado_por)
    values (format('Cambios de %s', coalesce((select nombre_completo from public.profiles where id = v_yo), 'la plataforma')),
            null, 'estructura', 'cambios', v_yo)
    returning id into v_esc;
  end if;
  v_nuevo := row(gen_random_uuid(), v_esc, 0, p_funcion, v_args, v_parche, coalesce(nullif(trim(p_descripcion), ''), p_funcion),
                 p_objeto, p_objeto_ref, now(), v_prov)::org.cambio;
  v_error := org.simular_cambios(v_esc, v_nuevo, org.hoy());
  if v_error is not null then raise exception '%', v_error using errcode = 'check_violation'; end if;

  -- Lo sensible no se queda en el lote visible.
  if p_funcion = 'alta_persona' and v_args ? 'p_datos' then
    select coalesce(jsonb_object_agg(key, value), '{}') into v_sens from jsonb_each(v_args -> 'p_datos') where key = any (v_campos);
    v_args := jsonb_set(v_args, '{p_datos}', (v_args -> 'p_datos') - v_campos);
    v_sens := case when v_sens = '{}' then '{}' else jsonb_build_object('p_datos', v_sens) end;
  elsif p_funcion = 'editar_persona' and v_parche is not null then
    select coalesce(jsonb_object_agg(key, value), '{}') into v_sens from jsonb_each(v_parche) where key = any (v_campos);
    v_parche := v_parche - v_campos;
    v_sens := case when v_sens = '{}' then '{}' else jsonb_build_object('parche', v_sens) end;
  elsif p_funcion = 'egreso_persona' and v_args ? 'p_motivo' then
    v_sens := jsonb_build_object('p_motivo', v_args -> 'p_motivo');
    v_args := v_args - 'p_motivo';
  end if;

  insert into org.cambio (escenario_id, funcion, args, parche, descripcion, objeto, objeto_ref, provisional)
  values (v_esc, p_funcion, v_args, v_parche, v_nuevo.descripcion, p_objeto, p_objeto_ref, v_prov)
  returning id into v_id;
  if v_sens <> '{}'::jsonb then
    insert into org.cambio_sensible (cambio_id, datos) values (v_id, v_sens);
  end if;
  select count(*) into v_n from org.cambio where escenario_id = v_esc;
  return jsonb_build_object('escenario', v_esc, 'cambios', v_n, 'cambio', v_id, 'provisional', v_prov);
end;
$$;
revoke all on function org.proponer_cambio(text, jsonb, text, jsonb, text, uuid) from public, anon;
grant execute on function org.proponer_cambio(text, jsonb, text, jsonb, text, uuid) to authenticated;

-- Quitar un cambio del borrador: no si otro cambio del lote usa lo que este crea.
create or replace function org.quitar_cambio(p_id uuid)
returns void
language plpgsql security definer set search_path = org, public as $$
declare c org.cambio;
begin
  select x.* into c from org.cambio x join org.escenario e on e.id = x.escenario_id
   where x.id = p_id and e.tipo = 'cambios' and e.estado = 'borrador' and e.creado_por = auth.uid();
  if not found then raise exception 'Ese cambio no está en tu borrador.' using errcode = 'no_data_found'; end if;
  if c.provisional is not null and exists (
      select 1 from org.cambio o where o.escenario_id = c.escenario_id and o.id <> c.id
         and (o.args::text like '%' || c.provisional::text || '%' or coalesce(o.parche::text, '') like '%' || c.provisional::text || '%')) then
    raise exception 'Otro cambio de tu borrador usa lo que este crea: quita primero ese.' using errcode = 'check_violation';
  end if;
  delete from org.cambio where id = p_id;
end;
$$;
revoke all on function org.quitar_cambio(uuid) from public, anon;
grant execute on function org.quitar_cambio(uuid) to authenticated;

-- Publicar el lote: igual que antes, con la fecha del lote y el mapa de provisionales a mano.
create or replace function org.publicar_cambios(p_esc uuid)
returns void
language plpgsql security definer set search_path = org, public, extensions as $$
declare
  e org.escenario;
  d date;
  c org.cambio;
  v_sub text := current_setting('request.jwt.claim.sub', true);
begin
  perform set_config('flujo.aplicando', 'on', true);
  perform set_config('cambios.aprobado_por', coalesce(auth.uid()::text, ''), true);
  select * into e from org.escenario where id = p_esc;
  d := greatest(coalesce(e.vigente_desde, org.hoy()), org.hoy());
  perform set_config('cambios.fecha', d::text, true);
  perform set_config('cambios.mapa', '{}', true);
  perform set_config('request.jwt.claim.sub', e.creado_por::text, true);
  begin
    for c in select * from org.cambio where escenario_id = p_esc order by orden loop
      perform org.ejecutar_cambio(c, d);
    end loop;
  exception when others then
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
    perform set_config('cambios.aprobado_por', '', true);
    perform set_config('cambios.fecha', '', true);
    perform set_config('cambios.mapa', '', true);
    raise exception 'No se pudo aplicar «%»: %. Devuélvelo a su autor para que lo corrija.', c.descripcion, sqlerrm using errcode = 'check_violation';
  end;
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  perform set_config('cambios.aprobado_por', '', true);
  perform set_config('cambios.fecha', '', true);
  perform set_config('cambios.mapa', '', true);
  update org.escenario set estado = 'publicado', publicado_en = now() where id = p_esc;
end;
$$;
revoke all on function org.publicar_cambios(uuid) from public, anon, authenticated;

-- Lo sensible de un lote, para quien trabaja el padrón (quien aprueba sin esa casilla ve que cambia, no el valor).
create or replace function org.sensibles_del_lote(p_esc uuid)
returns table (cambio_id uuid, datos jsonb)
language sql stable security definer set search_path = org, public as $$
  select s.cambio_id, s.datos
    from org.cambio_sensible s join org.cambio c on c.id = s.cambio_id join org.escenario e on e.id = c.escenario_id
   where c.escenario_id = p_esc
     and (public.es_editor() or public.puede('modulo:empleados', 'editar'))
     and (e.creado_por = auth.uid() or public.puede('sistema:cambios', 'ver'));
$$;
revoke all on function org.sensibles_del_lote(uuid) from public, anon;
grant execute on function org.sensibles_del_lote(uuid) to authenticated;

-- ── 7 · La estructura a una fecha, con el nombre del cargo de esa fecha ───────────────────────────────────

create or replace function org.estructura_al(p_fecha date default current_date, p_escenario uuid default null)
returns table (
  unidad_ref uuid, unidad_clave text, unidad text, tipo text, padre_ref uuid, sede text, orden integer,
  plaza_ref uuid, cargo_id uuid, cargo text, familia text, reporta_a_ref uuid, dotacion integer,
  tipo_nomina text, estado text, ocupadas integer
)
language sql stable security invoker set search_path = org, public, extensions as $$
  with u as (
    select * from org.unidad
     where vigencia @> p_fecha and esc = coalesce(p_escenario, '00000000-0000-0000-0000-000000000000'::uuid)
  ), p as (
    select * from org.plaza
     where vigencia @> p_fecha and esc = coalesce(p_escenario, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  select u.ref, u.clave, u.nombre, u.tipo, u.padre_ref, u.sede, u.orden,
         p.ref, p.cargo_id, coalesce(cv.nombre, c.nombre), case when cv.id is not null then cv.familia else c.familia end,
         p.reporta_a_ref, p.dotacion, p.tipo_nomina, p.estado,
         (select count(*)::int from org.ocupacion o
           where o.plaza_ref = p.ref and o.tipo = 'titular' and o.vigencia @> p_fecha)
    from u
    left join p on p.unidad_ref = u.ref
    left join org.cargo c on c.id = p.cargo_id
    left join org.cargo_version cv on cv.cargo_id = p.cargo_id and cv.vigencia @> p_fecha
   order by u.orden, u.nombre, coalesce(cv.nombre, c.nombre);
$$;
grant execute on function org.estructura_al(date, uuid) to authenticated;

-- ── 8 · Ver el tiempo: comparar dos fechas y la dotación por mes ──────────────────────────────────────────
-- Corren como su dueña con la puerta explícita (`sistema:estructura` · ver): así se nombra también a quien ya egresó
-- (el directorio solo muestra a los activos).

create or replace function org.comparar_fechas(p_a date, p_b date)
returns table (objeto text, ref uuid, nombre text, cambio text, antes jsonb, despues jsonb)
language plpgsql stable security definer set search_path = org, public, extensions as $$
begin
  if not public.puede('sistema:estructura', 'ver') then return; end if;
  if p_a is null or p_b is null then raise exception 'Faltan las dos fechas.' using errcode = 'check_violation'; end if;
  return query
  with ea as (select * from org.estructura_al(p_a)), eb as (select * from org.estructura_al(p_b)),
  ua as (select distinct on (x.unidad_ref) x.unidad_ref, x.unidad, x.tipo, x.padre_ref, x.sede from ea x order by x.unidad_ref),
  ub as (select distinct on (x.unidad_ref) x.unidad_ref, x.unidad, x.tipo, x.padre_ref, x.sede from eb x order by x.unidad_ref),
  pa as (select * from ea x where x.plaza_ref is not null),
  pb as (select * from eb x where x.plaza_ref is not null),
  oa as (select o.plaza_ref, o.empleado_id, o.tipo from org.ocupacion o where o.vigencia @> p_a),
  ob as (select o.plaza_ref, o.empleado_id, o.tipo from org.ocupacion o where o.vigencia @> p_b),
  ca as (select v.cargo_id, v.nombre, v.familia, v.nivel, v.activo from org.cargo_version v where v.vigencia @> p_a),
  cb as (select v.cargo_id, v.nombre, v.familia, v.nivel, v.activo from org.cargo_version v where v.vigencia @> p_b),
  nombre_unidad as (select x.unidad_ref, x.unidad from ua x union select y.unidad_ref, y.unidad from ub y),
  desc_a as (select x.plaza_ref, x.cargo || ' · ' || x.unidad as d from pa x),
  desc_b as (select x.plaza_ref, x.cargo || ' · ' || x.unidad as d from pb x)
  select 'unidad'::text, coalesce(ub.unidad_ref, ua.unidad_ref), coalesce(ub.unidad, ua.unidad),
         case when ua.unidad_ref is null then 'alta' when ub.unidad_ref is null then 'baja' when ua.unidad <> ub.unidad then 'renombre'
              when ua.padre_ref is distinct from ub.padre_ref then 'movimiento' else 'cambio' end,
         case when ua.unidad_ref is not null then jsonb_build_object('nombre', ua.unidad, 'tipo', ua.tipo, 'sede', ua.sede,
              'depende_de', (select n.unidad from nombre_unidad n where n.unidad_ref = ua.padre_ref limit 1)) end,
         case when ub.unidad_ref is not null then jsonb_build_object('nombre', ub.unidad, 'tipo', ub.tipo, 'sede', ub.sede,
              'depende_de', (select n.unidad from nombre_unidad n where n.unidad_ref = ub.padre_ref limit 1)) end
    from ua full join ub on ub.unidad_ref = ua.unidad_ref
   where ua.unidad_ref is null or ub.unidad_ref is null
      or (ua.unidad, ua.tipo, ua.padre_ref, ua.sede) is distinct from (ub.unidad, ub.tipo, ub.padre_ref, ub.sede)
  union all
  select 'plaza', coalesce(pb.plaza_ref, pa.plaza_ref), coalesce(pb.cargo, pa.cargo) || ' · ' || coalesce(pb.unidad, pa.unidad),
         case when pa.plaza_ref is null then 'alta' when pb.plaza_ref is null then 'baja'
              when pa.cargo_id is distinct from pb.cargo_id then 'cargo'
              when pa.unidad_ref is distinct from pb.unidad_ref then 'movimiento'
              when pa.dotacion is distinct from pb.dotacion then 'dotacion'
              when pa.reporta_a_ref is distinct from pb.reporta_a_ref then 'dependencia' else 'cambio' end,
         case when pa.plaza_ref is not null then jsonb_build_object('cargo', pa.cargo, 'unidad', pa.unidad, 'dotacion', pa.dotacion,
              'ocupadas', pa.ocupadas, 'estado', pa.estado, 'reporta_a', (select d.d from desc_a d where d.plaza_ref = pa.reporta_a_ref)) end,
         case when pb.plaza_ref is not null then jsonb_build_object('cargo', pb.cargo, 'unidad', pb.unidad, 'dotacion', pb.dotacion,
              'ocupadas', pb.ocupadas, 'estado', pb.estado, 'reporta_a', (select d.d from desc_b d where d.plaza_ref = pb.reporta_a_ref)) end
    from pa full join pb on pb.plaza_ref = pa.plaza_ref
   where pa.plaza_ref is null or pb.plaza_ref is null
      or (pa.cargo_id, pa.unidad_ref, pa.dotacion, pa.reporta_a_ref, pa.estado) is distinct from (pb.cargo_id, pb.unidad_ref, pb.dotacion, pb.reporta_a_ref, pb.estado)
  union all
  select 'ocupante', coalesce(ob.empleado_id, oa.empleado_id), e.nombre_completo,
         case when oa.empleado_id is null then 'entra' else 'sale' end,
         case when oa.empleado_id is not null then jsonb_build_object('plaza', (select d.d from desc_a d where d.plaza_ref = oa.plaza_ref), 'tipo', oa.tipo) end,
         case when ob.empleado_id is not null then jsonb_build_object('plaza', (select d.d from desc_b d where d.plaza_ref = ob.plaza_ref), 'tipo', ob.tipo) end
    from oa full join ob on ob.plaza_ref = oa.plaza_ref and ob.empleado_id = oa.empleado_id
    left join public.empleados e on e.id = coalesce(ob.empleado_id, oa.empleado_id)
   where oa.empleado_id is null or ob.empleado_id is null
  union all
  select 'cargo', coalesce(cb.cargo_id, ca.cargo_id), coalesce(cb.nombre, ca.nombre),
         case when ca.cargo_id is null then 'alta' when cb.cargo_id is null or (ca.activo and not cb.activo) then 'baja'
              when not ca.activo and cb.activo then 'alta' when ca.nombre <> cb.nombre then 'renombre'
              when ca.nivel is distinct from cb.nivel then 'nivel' else 'cambio' end,
         case when ca.cargo_id is not null then jsonb_build_object('nombre', ca.nombre, 'familia', ca.familia, 'nivel', ca.nivel, 'activo', ca.activo) end,
         case when cb.cargo_id is not null then jsonb_build_object('nombre', cb.nombre, 'familia', cb.familia, 'nivel', cb.nivel, 'activo', cb.activo) end
    from ca full join cb on cb.cargo_id = ca.cargo_id
   where ca.cargo_id is null or cb.cargo_id is null
      or (ca.nombre, ca.familia, ca.nivel, ca.activo) is distinct from (cb.nombre, cb.familia, cb.nivel, cb.activo);
end;
$$;
revoke all on function org.comparar_fechas(date, date) from public, anon;
grant execute on function org.comparar_fechas(date, date) to authenticated;

-- La dotación al cierre de cada mes (o a hoy, en el mes en curso): aprobada, ocupada (titulares hasta la dotación),
-- por encima, vacantes, plazas y unidades. Hasta 36 meses.
create or replace function org.dotacion_por_mes(p_desde date, p_hasta date default null)
returns table (mes date, al date, unidades integer, plazas integer, aprobada integer, ocupada integer, por_encima integer, vacantes integer)
language plpgsql stable security definer set search_path = org, public, extensions as $$
declare v_hasta date := least(coalesce(p_hasta, org.hoy()), org.hoy());
begin
  if not public.puede('sistema:estructura', 'ver') then return; end if;
  if p_desde is null or p_desde > v_hasta then raise exception 'Revisa el rango de fechas.' using errcode = 'check_violation'; end if;
  if p_desde < (v_hasta - interval '36 months')::date then raise exception 'Hasta 36 meses a la vez.' using errcode = 'check_violation'; end if;
  return query
  select m::date, f, count(distinct x.unidad_ref)::int, count(x.plaza_ref)::int,
         coalesce(sum(x.dotacion) filter (where x.estado <> 'cerrada'), 0)::int,
         coalesce(sum(least(x.ocupadas, x.dotacion)), 0)::int,
         coalesce(sum(greatest(x.ocupadas - x.dotacion, 0)), 0)::int,
         coalesce(sum(greatest(x.dotacion - x.ocupadas, 0)) filter (where x.estado <> 'cerrada'), 0)::int
    from generate_series(date_trunc('month', p_desde), date_trunc('month', v_hasta), interval '1 month') m
    cross join lateral (select least((m + interval '1 month' - interval '1 day')::date, v_hasta) as f) fa
    left join lateral org.estructura_al(fa.f) x on true
   group by m, f
   order by m;
end;
$$;
revoke all on function org.dotacion_por_mes(date, date) from public, anon;
grant execute on function org.dotacion_por_mes(date, date) to authenticated;
