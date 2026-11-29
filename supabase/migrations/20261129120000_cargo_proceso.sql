-- Organización y personas · Fase 0 (29-nov-2026): qué hace cada cargo en cada proceso.
--
-- Modelo (plataforma/_trabajo/estructura/procesos-hallazgos.md, «Cómo modelarlo»):
--   · Se enlaza por CARGO, porque eso es lo que nombran los documentos. La caja del organigrama se resuelve al leer
--     (plaza → cargo → procesos). `plaza_ref` se llena solo cuando el vínculo es de una caja concreta: el dueño, o un
--     cargo con varias plazas.
--   · Un vínculo por proceso × cargo (o rol genérico) × rol × plaza, con TODA su evidencia en `evidencias`
--     ([{documento_id, documento_codigo, cita, fuente, confianza}]) y la más fuerte en `documento_id` + `cita`. Así
--     quien revisa confirma «el Jefe de Compras aprueba en Compras Nacionales» una vez, no una vez por documento.
--   · Los genéricos no son cargos: «Jefe/Gerente del Área», «Supervisor del Área», «Solicitante»… se guardan como
--     `rol_generico`. El del área se resuelve al leer por la unidad del dueño del proceso.
--   · «Aprueba» es un rol, nunca un sinónimo de dueño (en los procesos con dueño conocido, la firma de aprobación es de
--     su jefe más veces que del dueño).
--   · El dueño sigue siendo uno por proceso y por plaza: un solo «dueño» confirmado vigente por proceso (índice único
--     parcial), y siempre igual a `sgc.proceso.dueno_plaza_ref` de la versión vigente:
--       - al confirmar un dueño distinto, el proceso estrena versión con ese dueño (el anterior queda cerrado);
--       - al publicarse una versión del proceso con otro dueño (por su flujo o por un escenario), el vínculo se ajusta
--         solo (`z_sincronizar_dueno`).
--   · Estado como `documento_proceso`: sugerido (lo cargó el levantamiento) → confirmado / descartado. Vigencia y
--     escenario como el resto de `org`/`sgc`.
--
-- Quién: lee quien tiene `sistema:estructura` o `sistema:procesos` (ver). Nadie escribe por la API: los sugeridos los
-- carga el script del levantamiento con la clave de servicio, y confirmar, descartar, cerrar y crear vínculos son
-- cambios que se PROPONEN (`org.proponer_cambio`) y entran con la firma del lote, como el resto de la estructura.

-- ── 1 · La tabla ─────────────────────────────────────────────────────────────

create table if not exists org.cargo_proceso (
  id            uuid primary key default gen_random_uuid(),
  proceso_ref   uuid not null,
  cargo_id      uuid references org.cargo (id),
  rol_generico  text check (rol_generico in ('jefe_del_area', 'supervisor_del_area', 'jefe_inmediato', 'area_solicitante',
                                             'personal_del_area', 'designado', 'otras_areas')),
  rol           text not null check (rol in ('dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado')),
  plaza_ref     uuid,
  documento_id  uuid references sgc.documento (id) on delete set null,
  cita          text,
  evidencias    jsonb not null default '[]'::jsonb check (jsonb_typeof(evidencias) = 'array'),
  confianza     text check (confianza in ('alta', 'media', 'baja')),
  estado        text not null default 'sugerido' check (estado in ('sugerido', 'confirmado', 'descartado')),
  origen        text not null default 'manual',
  decidido_por  uuid references public.profiles (id),
  aprobado_por  uuid references public.profiles (id),
  decidido_en   timestamptz,
  vigencia      daterange not null default daterange(org.hoy(), null),
  escenario_id  uuid references org.escenario (id) on delete cascade,
  esc           uuid generated always as (coalesce(escenario_id, '00000000-0000-0000-0000-000000000000'::uuid)) stored,
  nota          text,
  creado_por    uuid default auth.uid() references public.profiles (id),
  creado_en     timestamptz not null default now(),
  constraint cargo_proceso_quien check ((cargo_id is null) <> (rol_generico is null)),
  constraint cargo_proceso_plaza_es_de_cargo check (plaza_ref is null or cargo_id is not null),
  constraint cargo_proceso_dueno_es_cargo check (rol <> 'dueno' or cargo_id is not null),
  constraint cargo_proceso_dueno_con_plaza check (not (rol = 'dueno' and estado = 'confirmado') or plaza_ref is not null)
);

comment on table org.cargo_proceso is
  'Qué hace cada cargo (o rol genérico) en cada proceso: dueño, aprueba, revisa, ejecuta, apoya, informado. Sugerido por el levantamiento, confirmado o descartado con aprobación (org.proponer_cambio). Un solo dueño confirmado vigente por proceso, igual a sgc.proceso.dueno_plaza_ref.';

-- Un vínculo abierto por proceso × cargo/genérico × rol × plaza (los descartados no cuentan, pero el cargador no los revive).
create unique index if not exists cargo_proceso_unico on org.cargo_proceso
  (esc, proceso_ref, coalesce(cargo_id::text, 'g:' || rol_generico), rol, coalesce(plaza_ref, '00000000-0000-0000-0000-000000000000'::uuid))
  where upper_inf(vigencia) and estado <> 'descartado';
-- El dueño es uno.
create unique index if not exists cargo_proceso_un_dueno on org.cargo_proceso (esc, proceso_ref)
  where rol = 'dueno' and estado = 'confirmado' and upper_inf(vigencia);
create index if not exists cargo_proceso_proceso on org.cargo_proceso (proceso_ref) where estado <> 'descartado';
create index if not exists cargo_proceso_cargo on org.cargo_proceso (cargo_id) where estado <> 'descartado';
create index if not exists cargo_proceso_plaza on org.cargo_proceso (plaza_ref) where plaza_ref is not null;

alter table org.cargo_proceso enable row level security;
grant select on org.cargo_proceso to authenticated;
grant all on org.cargo_proceso to service_role;
drop policy if exists "ver con estructura o procesos" on org.cargo_proceso;
create policy "ver con estructura o procesos" on org.cargo_proceso for select to authenticated
  using (((select public.puede('sistema:estructura', 'ver')) or (select public.puede('sistema:procesos', 'ver')))
         and (escenario_id is null or exists (select 1 from org.escenario e where e.id = escenario_id)));
drop trigger if exists auditar on org.cargo_proceso;
create trigger auditar after insert or update or delete on org.cargo_proceso
  for each row execute function control.auditar();

-- ── 2 · El dueño del proceso, en una versión nueva ───────────────────────────
-- Una versión publicada no se edita: cambiar el dueño de un proceso vigente es publicar otra versión, igual a la
-- anterior salvo el dueño. Solo la llaman las funciones de abajo, que a su vez solo corren al proponer (simulación que
-- se deshace) o al aprobarse el lote.

create or replace function privado.fijar_dueno_proceso(p_ref uuid, p_plaza uuid, p_fecha date, p_fuente text)
returns void
language plpgsql security definer set search_path = sgc, org, public as $$
declare
  v sgc.proceso;
  v_ver integer;
  v_ya boolean := p_fecha <= org.hoy();
  b record;
  k integer := 0;
begin
  perform set_config('flujo.aplicando', 'on', true);
  select * into v from sgc.proceso where ref = p_ref and escenario_id is null and estado = 'vigente' order by version desc limit 1;
  if not found then raise exception 'El proceso no está vigente.' using errcode = 'no_data_found'; end if;
  if v.dueno_plaza_ref is not distinct from p_plaza then return; end if;
  if exists (select 1 from sgc.proceso where ref = p_ref and escenario_id is null and estado in ('en_revision', 'aprobada')) then
    raise exception 'El proceso «%» tiene una versión en revisión o programada: decide esa primero.', v.nombre using errcode = 'check_violation';
  end if;
  select coalesce(max(version), 0) + 1 into v_ver from sgc.proceso where ref = p_ref and escenario_id is null;
  update sgc.proceso
     set estado = case when v_ya then 'reemplazada' else 'vigente' end,
         vigencia = case when lower(vigencia) >= p_fecha then null else daterange(lower(vigencia), p_fecha) end
   where id = v.id;
  insert into sgc.proceso (ref, clave, nivel, padre_ref, orden, nombre, tipo, codigo_sgc, generacion, codigo_informe,
                           estado_operativo, dueno_plaza_ref, dueno_texto, area_texto, ficha, estado, version,
                           vigencia, fuente, nota, creado_por)
  values (v.ref, v.clave, v.nivel, v.padre_ref, v.orden, v.nombre, v.tipo, v.codigo_sgc, v.generacion, v.codigo_informe,
          v.estado_operativo, p_plaza, v.dueno_texto, v.area_texto, v.ficha, case when v_ya then 'vigente' else 'aprobada' end, v_ver,
          daterange(p_fecha, null), v.fuente || array[p_fuente], v.nota, auth.uid());
  -- Los borradores del proceso quedan con el dueño nuevo (al publicarse no lo devuelven al anterior) y numerados después.
  for b in select id from sgc.proceso where ref = p_ref and escenario_id is null and estado = 'borrador' order by version loop
    k := k + 1;
    update sgc.proceso set dueno_plaza_ref = p_plaza, version = v_ver + k where id = b.id;
  end loop;
end;
$$;
revoke all on function privado.fijar_dueno_proceso(uuid, uuid, date, text) from public, anon, authenticated;

-- Al publicarse una versión del proceso, el vínculo «dueño» confirmado queda igual a su dueño.
create or replace function privado.sincronizar_dueno_vinculo(p_ref uuid, p_plaza uuid, p_version integer)
returns void
language plpgsql security definer set search_path = org, public as $$
declare
  l org.cargo_proceso;
  v_cargo uuid;
  v_hoy date := org.hoy();
  v_id uuid;
begin
  select * into l from org.cargo_proceso
   where proceso_ref = p_ref and escenario_id is null and rol = 'dueno' and estado = 'confirmado' and upper_inf(vigencia) limit 1;
  if found and l.plaza_ref is not distinct from p_plaza then return; end if;
  if found then
    update org.cargo_proceso
       set vigencia = case when lower(vigencia) >= v_hoy then 'empty'::daterange else daterange(lower(vigencia), v_hoy) end,
           nota = concat_ws(' · ', nota, format('Cerrado el %s: la versión %s del proceso tiene otro dueño', v_hoy, p_version))
     where id = l.id;
  end if;
  if p_plaza is null then return; end if;
  select cargo_id into v_cargo from org.plaza where ref = p_plaza and escenario_id is null order by lower(vigencia) desc limit 1;
  if v_cargo is null then return; end if;
  select id into v_id from org.cargo_proceso
   where proceso_ref = p_ref and escenario_id is null and rol = 'dueno' and cargo_id = v_cargo and upper_inf(vigencia)
     and estado = 'sugerido' and (plaza_ref is null or plaza_ref = p_plaza)
   order by (plaza_ref is not null) desc limit 1;
  if v_id is not null then
    update org.cargo_proceso set estado = 'confirmado', plaza_ref = p_plaza, vigencia = daterange(v_hoy, null),
           decidido_por = auth.uid(), decidido_en = now(),
           nota = concat_ws(' · ', nota, format('Confirmado por la versión %s del proceso', p_version))
     where id = v_id;
  else
    insert into org.cargo_proceso (proceso_ref, cargo_id, rol, plaza_ref, estado, origen, confianza, cita, decidido_por, decidido_en, vigencia)
    values (p_ref, v_cargo, 'dueno', p_plaza, 'confirmado', 'version_proceso', 'alta',
            format('Dueño de la versión %s del proceso', p_version), auth.uid(), now(), daterange(v_hoy, null));
  end if;
end;
$$;
revoke all on function privado.sincronizar_dueno_vinculo(uuid, uuid, integer) from public, anon, authenticated;

create or replace function sgc.proceso_sincronizar_dueno()
returns trigger
language plpgsql security definer set search_path = sgc, org, public as $$
begin
  if new.escenario_id is null and new.estado = 'vigente'
     and (tg_op = 'INSERT' or old.estado is distinct from 'vigente' or old.dueno_plaza_ref is distinct from new.dueno_plaza_ref) then
    perform privado.sincronizar_dueno_vinculo(new.ref, new.dueno_plaza_ref, new.version);
  end if;
  return null;
end;
$$;
revoke all on function sgc.proceso_sincronizar_dueno() from public, anon, authenticated;
drop trigger if exists z_sincronizar_dueno on sgc.proceso;
create trigger z_sincronizar_dueno after insert or update of estado, dueno_plaza_ref on sgc.proceso
  for each row execute function sgc.proceso_sincronizar_dueno();

-- ── 3 · Las operaciones (solo dentro de un lote de cambios) ──────────────────

create or replace function org.exigir_editar_vinculos()
returns void
language plpgsql stable set search_path = public as $$
begin
  if not (public.puede('sistema:estructura', 'editar') or public.puede('sistema:procesos', 'editar')) then
    raise exception 'Tu rol no puede editar qué hace cada cargo en los procesos.' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function org.exigir_editar_vinculos() from public, anon, authenticated;

-- Confirmar un vínculo sugerido (o volver a tomar uno descartado). Un dueño necesita su plaza: la que se diga, la que
-- traiga el vínculo o la única del cargo. Confirmar un dueño cierra al anterior y publica la versión del proceso con él.
create or replace function org.confirmar_vinculo_proceso(p_id uuid, p_plaza_ref uuid, p_fecha date)
returns void
language plpgsql security invoker set search_path = org, sgc, public as $$
declare
  l org.cargo_proceso;
  d date := coalesce(p_fecha, org.hoy());
  v_plaza uuid;
  n integer;
begin
  perform org.exigir_editar_vinculos();
  select * into l from org.cargo_proceso where id = p_id for update;
  if not found then raise exception 'Ese vínculo no existe.' using errcode = 'no_data_found'; end if;
  if l.escenario_id is not null then raise exception 'Ese vínculo es de un escenario: se publica con el escenario.' using errcode = 'check_violation'; end if;
  if not upper_inf(l.vigencia) then raise exception 'Ese vínculo ya está cerrado.' using errcode = 'check_violation'; end if;
  if l.estado = 'confirmado' then raise exception 'Ese vínculo ya está confirmado.' using errcode = 'check_violation'; end if;
  if l.cargo_id is not null and not exists (select 1 from org.cargo where id = l.cargo_id and activo) then
    raise exception 'Ese cargo ya no existe: no se le confirman vínculos.' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from sgc.proceso where ref = l.proceso_ref and escenario_id is null and estado = 'vigente') then
    raise exception 'El proceso del vínculo no está vigente.' using errcode = 'check_violation';
  end if;
  v_plaza := coalesce(p_plaza_ref, l.plaza_ref);
  if v_plaza is not null and not exists (select 1 from org.plaza where ref = v_plaza and cargo_id = l.cargo_id and escenario_id is null and vigencia @> d) then
    raise exception 'Esa plaza no es de ese cargo o no está vigente.' using errcode = 'check_violation';
  end if;
  if l.rol = 'dueno' and v_plaza is null then
    select count(*)::int, (array_agg(ref order by ref))[1] into n, v_plaza
      from org.plaza where cargo_id = l.cargo_id and escenario_id is null and vigencia @> d;
    if n = 0 then raise exception 'El cargo no tiene plaza vigente: el dueño de un proceso es una plaza.' using errcode = 'check_violation'; end if;
    if n > 1 then raise exception 'El cargo tiene % plazas: di cuál es la dueña.', n using errcode = 'check_violation'; end if;
  end if;
  if exists (select 1 from org.cargo_proceso o
              where o.id <> l.id and o.escenario_id is null and upper_inf(o.vigencia) and o.estado = 'confirmado'
                and o.proceso_ref = l.proceso_ref and o.rol = l.rol and o.cargo_id is not distinct from l.cargo_id
                and o.rol_generico is not distinct from l.rol_generico and o.plaza_ref is not distinct from v_plaza) then
    raise exception 'Ya hay un vínculo confirmado igual.' using errcode = 'unique_violation';
  end if;
  -- Un sugerido igual (mismo cargo, rol y plaza) se une a este.
  update org.cargo_proceso o
     set estado = 'descartado', decidido_por = auth.uid(), decidido_en = now(),
         nota = concat_ws(' · ', o.nota, 'Unido a otro vínculo igual al confirmarlo')
   where o.id <> l.id and o.escenario_id is null and upper_inf(o.vigencia) and o.estado = 'sugerido'
     and o.proceso_ref = l.proceso_ref and o.rol = l.rol and o.cargo_id is not distinct from l.cargo_id
     and o.rol_generico is not distinct from l.rol_generico and o.plaza_ref is not distinct from v_plaza;
  if l.rol = 'dueno' then
    update org.cargo_proceso
       set vigencia = case when lower(vigencia) >= d then 'empty'::daterange else daterange(lower(vigencia), d) end,
           nota = concat_ws(' · ', nota, format('Cerrado el %s: el proceso cambió de dueño', d))
     where proceso_ref = l.proceso_ref and escenario_id is null and rol = 'dueno' and estado = 'confirmado'
       and upper_inf(vigencia) and id <> l.id;
  end if;
  update org.cargo_proceso
     set estado = 'confirmado', plaza_ref = v_plaza, vigencia = daterange(d, null),
         decidido_por = auth.uid(), decidido_en = now(),
         aprobado_por = nullif(current_setting('cambios.aprobado_por', true), '')::uuid
   where id = l.id;
  if l.rol = 'dueno' then
    perform privado.fijar_dueno_proceso(l.proceso_ref, v_plaza, d, format('cargo_proceso:%s', l.id));
  end if;
end;
$$;
revoke all on function org.confirmar_vinculo_proceso(uuid, uuid, date) from public, anon, authenticated;

create or replace function org.confirmar_vinculos_proceso(p_ids uuid[], p_fecha date)
returns integer
language plpgsql security invoker set search_path = org, public as $$
declare v uuid; n integer := 0;
begin
  perform org.exigir_editar_vinculos();
  if coalesce(cardinality(p_ids), 0) = 0 then raise exception 'No hay vínculos que confirmar.' using errcode = 'check_violation'; end if;
  foreach v in array p_ids loop
    perform org.confirmar_vinculo_proceso(v, null, p_fecha);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function org.confirmar_vinculos_proceso(uuid[], date) from public, anon, authenticated;

-- Descartar: solo sugeridos. Uno confirmado no se descarta: se cierra con fecha.
create or replace function org.descartar_vinculos_proceso(p_ids uuid[], p_motivo text)
returns integer
language plpgsql security invoker set search_path = org, public as $$
declare n integer;
begin
  perform org.exigir_editar_vinculos();
  if coalesce(cardinality(p_ids), 0) = 0 then raise exception 'No hay vínculos que descartar.' using errcode = 'check_violation'; end if;
  if exists (select 1 from unnest(p_ids) i left join org.cargo_proceso l on l.id = i
              where l.id is null or l.estado <> 'sugerido' or not upper_inf(l.vigencia) or l.escenario_id is not null) then
    raise exception 'Solo se descartan vínculos sugeridos; uno confirmado se cierra con fecha.' using errcode = 'check_violation';
  end if;
  update org.cargo_proceso
     set estado = 'descartado', decidido_por = auth.uid(), decidido_en = now(),
         aprobado_por = nullif(current_setting('cambios.aprobado_por', true), '')::uuid,
         nota = concat_ws(' · ', nota, nullif(btrim(coalesce(p_motivo, '')), ''))
   where id = any (p_ids);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function org.descartar_vinculos_proceso(uuid[], text) from public, anon, authenticated;

-- Cerrar un vínculo confirmado (el cargo dejó de hacer eso). El dueño no se cierra: se confirma el nuevo.
create or replace function org.cerrar_vinculo_proceso(p_id uuid, p_fecha date, p_motivo text)
returns void
language plpgsql security invoker set search_path = org, public as $$
declare l org.cargo_proceso; d date := coalesce(p_fecha, org.hoy());
begin
  perform org.exigir_editar_vinculos();
  select * into l from org.cargo_proceso where id = p_id for update;
  if not found or l.estado <> 'confirmado' or not upper_inf(l.vigencia) or l.escenario_id is not null then
    raise exception 'Solo se cierra un vínculo confirmado y vigente.' using errcode = 'check_violation';
  end if;
  if l.rol = 'dueno' then
    raise exception 'El dueño no se cierra: confirma el dueño nuevo y el anterior se cierra solo.' using errcode = 'check_violation';
  end if;
  update org.cargo_proceso
     set vigencia = case when lower(vigencia) >= d then 'empty'::daterange else daterange(lower(vigencia), d) end,
         nota = concat_ws(' · ', nota, format('Cerrado el %s', d), nullif(btrim(coalesce(p_motivo, '')), ''))
   where id = p_id;
end;
$$;
revoke all on function org.cerrar_vinculo_proceso(uuid, date, text) from public, anon, authenticated;

-- Un vínculo nuevo, que nace confirmado (es una decisión de quien lo propone, firmada por quien lo aprueba). Si ya había
-- uno sugerido igual, se confirma ese.
create or replace function org.crear_vinculo_proceso(p_proceso_ref uuid, p_cargo_id uuid, p_rol_generico text, p_rol text,
                                                     p_plaza_ref uuid, p_documento_id uuid, p_cita text, p_nota text, p_fecha date)
returns uuid
language plpgsql security invoker set search_path = org, sgc, public as $$
declare v_id uuid; v_estado text;
begin
  perform org.exigir_editar_vinculos();
  if (p_cargo_id is null) = (nullif(btrim(coalesce(p_rol_generico, '')), '') is null) then
    raise exception 'Un vínculo es de un cargo o de un rol genérico (uno de los dos).' using errcode = 'check_violation';
  end if;
  if p_cargo_id is not null and not exists (select 1 from org.cargo where id = p_cargo_id and activo) then
    raise exception 'Ese cargo no existe o ya no está activo.' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from sgc.proceso where ref = p_proceso_ref and escenario_id is null and estado = 'vigente') then
    raise exception 'Ese proceso no está vigente.' using errcode = 'check_violation';
  end if;
  if p_documento_id is not null and not exists (select 1 from sgc.documento where id = p_documento_id) then
    raise exception 'Ese documento no existe.' using errcode = 'no_data_found';
  end if;
  select id, estado into v_id, v_estado from org.cargo_proceso
   where escenario_id is null and upper_inf(vigencia) and estado <> 'descartado' and proceso_ref = p_proceso_ref and rol = p_rol
     and cargo_id is not distinct from p_cargo_id and rol_generico is not distinct from nullif(btrim(p_rol_generico), '')
     and plaza_ref is not distinct from p_plaza_ref
   limit 1;
  if v_estado = 'confirmado' then raise exception 'Ese vínculo ya existe.' using errcode = 'unique_violation'; end if;
  if v_id is null then
    insert into org.cargo_proceso (proceso_ref, cargo_id, rol_generico, rol, plaza_ref, documento_id, cita, nota, origen, confianza)
    values (p_proceso_ref, p_cargo_id, nullif(btrim(p_rol_generico), ''), p_rol, p_plaza_ref, p_documento_id,
            nullif(btrim(p_cita), ''), nullif(btrim(p_nota), ''), 'manual', 'alta')
    returning id into v_id;
  else
    update org.cargo_proceso
       set documento_id = coalesce(p_documento_id, documento_id), cita = coalesce(nullif(btrim(p_cita), ''), cita),
           nota = concat_ws(' · ', nota, nullif(btrim(p_nota), ''))
     where id = v_id;
  end if;
  perform org.confirmar_vinculo_proceso(v_id, p_plaza_ref, p_fecha);
  return v_id;
end;
$$;
revoke all on function org.crear_vinculo_proceso(uuid, uuid, text, text, uuid, uuid, text, text, date) from public, anon, authenticated;

-- ── 4 · En el pipeline de cambios ────────────────────────────────────────────

alter table org.cambio drop constraint if exists cambio_funcion_check;
alter table org.cambio add constraint cambio_funcion_check check (funcion in (
  'crear_unidad', 'editar_unidad', 'cerrar_unidad',
  'crear_plaza', 'editar_plaza', 'cerrar_plaza',
  'asignar_ocupacion', 'mover_ocupacion', 'terminar_ocupacion',
  'crear_cargo', 'editar_cargo', 'ajustar_cargo', 'crear_cargo_historico',
  'fijar_costo_referencia', 'crear_componente_costo', 'editar_componente_costo', 'retirar_componente_costo',
  'fijar_parametro', 'aprobar_plan_dotacion', 'editar_cruce',
  'crear_vinculo_proceso', 'confirmar_vinculo_proceso', 'confirmar_vinculos_proceso', 'descartar_vinculos_proceso',
  'cerrar_vinculo_proceso'));

create or replace function org.ejecutar_cambio(c org.cambio, d date)
returns void
language plpgsql security invoker set search_path = org, sgc, public, extensions as $$
declare
  a jsonb := c.args;
  pa jsonb := coalesce(c.parche, '{}');
  u org.unidad;
  p org.plaza;
  t text;
  u_ref uuid := (a ->> 'p_ref')::uuid;
begin
  case c.funcion
    when 'crear_unidad' then
      perform org.crear_unidad(a ->> 'p_clave', a ->> 'p_nombre', a ->> 'p_tipo', (a ->> 'p_padre_ref')::uuid, a ->> 'p_sede', d, a ->> 'p_codigo', a ->> 'p_nota');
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
      perform org.cerrar_unidad((a ->> 'p_ref')::uuid, d, a ->> 'p_motivo');
    when 'crear_plaza' then
      perform org.crear_plaza((a ->> 'p_unidad_ref')::uuid, (a ->> 'p_cargo_id')::uuid, (a ->> 'p_dotacion')::int,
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
      perform org.cerrar_plaza((a ->> 'p_ref')::uuid, d, a ->> 'p_motivo');
    when 'asignar_ocupacion' then
      perform org.asignar_ocupacion((a ->> 'p_plaza_ref')::uuid, (a ->> 'p_empleado_id')::uuid, a ->> 'p_tipo', d,
        coalesce((a ->> 'p_excede')::boolean, false), a ->> 'p_motivo');
    when 'mover_ocupacion' then
      perform org.mover_ocupacion((a ->> 'p_id')::uuid, (a ->> 'p_plaza_destino')::uuid, d, a ->> 'p_tipo',
        coalesce((a ->> 'p_excede')::boolean, false), a ->> 'p_motivo');
    when 'terminar_ocupacion' then
      perform org.terminar_ocupacion((a ->> 'p_id')::uuid, d, a ->> 'p_motivo');
    when 'crear_cargo' then
      perform org.crear_cargo(a ->> 'p_nombre', a ->> 'p_familia', a ->> 'p_nivel',
        (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(a -> 'p_sinonimos', '[]')) x), a ->> 'p_proposito');
    when 'editar_cargo' then
      perform org.editar_cargo((a ->> 'p_id')::uuid, a ->> 'p_campo', a ->> 'p_valor');
    when 'ajustar_cargo' then
      perform org.ajustar_cargo((a ->> 'p_id')::uuid, pa);
    when 'crear_cargo_historico' then
      perform org.crear_cargo_historico(a ->> 'p_nombre', a ->> 'p_familia', a ->> 'p_nivel',
        (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(coalesce(a -> 'p_sinonimos', '[]')) x),
        (a ->> 'p_visto_hasta')::date, (a ->> 'p_reemplazado_por')::uuid, a ->> 'p_nota');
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
end;
$$;
revoke execute on function org.ejecutar_cambio(org.cambio, date) from authenticated, public, anon;

-- Publicar el lote: igual que antes, y quien lo aprueba queda a mano (`cambios.aprobado_por`) para las filas que lo
-- guardan (los vínculos cargo ↔ proceso). Se toma de `auth.uid()` antes de pasar al autor: PostgREST trae el usuario en
-- `request.jwt.claims`, no en `request.jwt.claim.sub`.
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
  perform set_config('request.jwt.claim.sub', e.creado_por::text, true);
  begin
    for c in select * from org.cambio where escenario_id = p_esc order by orden loop
      perform org.ejecutar_cambio(c, d);
    end loop;
  exception when others then
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
    perform set_config('cambios.aprobado_por', '', true);
    raise exception 'No se pudo aplicar «%»: %. Devuélvelo a su autor para que lo corrija.', c.descripcion, sqlerrm using errcode = 'check_violation';
  end;
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  perform set_config('cambios.aprobado_por', '', true);
  update org.escenario set estado = 'publicado', publicado_en = now() where id = p_esc;
end;
$$;
revoke all on function org.publicar_cambios(uuid) from public, anon, authenticated;

-- ── 5 · Lo que ya es realidad: los dueños que tienen los procesos hoy ────────
-- Para que el índice del dueño cuadre desde el primer día, cada proceso vigente con `dueno_plaza_ref` tiene su vínculo
-- «dueño» confirmado (no es una decisión nueva: es la que ya se aprobó al cargar los procesos).

insert into org.cargo_proceso (proceso_ref, cargo_id, rol, plaza_ref, estado, origen, confianza, cita, decidido_en, vigencia, nota, creado_por)
select pr.ref, pl.cargo_id, 'dueno', pr.dueno_plaza_ref, 'confirmado', 'proceso.dueno_plaza_ref', 'alta',
       'Dueño del proceso en la plataforma', now(), daterange(coalesce(lower(pr.vigencia), org.hoy()), null),
       'Ya era el dueño del proceso al crear los vínculos (29-nov-2026)', null
  from sgc.proceso pr
  join lateral (select p.cargo_id from org.plaza p where p.ref = pr.dueno_plaza_ref and p.escenario_id is null
                 order by lower(p.vigencia) desc limit 1) pl on true
 where pr.escenario_id is null and pr.estado = 'vigente' and pr.dueno_plaza_ref is not null
   and not exists (select 1 from org.cargo_proceso l where l.proceso_ref = pr.ref and l.escenario_id is null
                    and l.rol = 'dueno' and l.estado = 'confirmado' and upper_inf(l.vigencia));

-- ── 6 · Lectura para las pantallas ───────────────────────────────────────────
-- SECURITY DEFINER con la puerta explícita (estructura o procesos), porque quien ve la estructura debe ver el nombre del
-- proceso aunque no abra el módulo de Procesos. El documento y la cita de la evidencia salen solo si quien mira puede ver
-- ese documento (los perímetros cierran igual que en su ficha).

create or replace function org.cargos_de_proceso(p_proceso uuid, p_al date default null, p_sugeridos boolean default true)
returns table (vinculo_id uuid, cargo_id uuid, cargo text, cargo_activo boolean, rol_generico text, rol text, plaza_ref uuid,
               estado text, confianza text, es_dueno boolean, documento_id uuid, documento_codigo text, cita text,
               evidencias integer, origen text, desde date)
language sql stable security definer set search_path = org, sgc, public as $$
  with par as (
    select coalesce(p_al, org.hoy()) as dia,
           public.puede('sistema:estructura', 'ver') or public.puede('sistema:procesos', 'ver') as lee,
           public.puede('sistema:documentos', 'ver') as docs,
           public.puede('sistema:perimetros', 'ver') as perim
  ), pr as (
    select dueno_plaza_ref from sgc.proceso where ref = p_proceso and escenario_id is null and estado = 'vigente' limit 1
  )
  select l.id, l.cargo_id, c.nombre, c.activo, l.rol_generico, l.rol, l.plaza_ref, l.estado, l.confianza,
         l.rol = 'dueno' and l.estado = 'confirmado' and l.plaza_ref is not distinct from (select dueno_plaza_ref from pr),
         dv.id, dv.codigo, case when dv.id is not null or l.documento_id is null then l.cita end,
         jsonb_array_length(l.evidencias), l.origen, lower(l.vigencia)
    from org.cargo_proceso l
    cross join par
    left join org.cargo c on c.id = l.cargo_id
    left join sgc.documento dv on dv.id = l.documento_id and par.docs and (dv.perimetro = 'general' or par.perim)
   where par.lee and l.proceso_ref = p_proceso and l.escenario_id is null and l.vigencia @> par.dia
     and (l.estado = 'confirmado' or (p_sugeridos and l.estado = 'sugerido'))
   order by array_position(array['dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado'], l.rol),
            l.estado, c.nombre nulls last, l.rol_generico;
$$;

create or replace function org.procesos_de_cargo(p_cargo uuid, p_al date default null, p_sugeridos boolean default true)
returns table (vinculo_id uuid, proceso_ref uuid, proceso_codigo text, proceso text, proceso_nivel smallint, rol text,
               plaza_ref uuid, estado text, confianza text, es_dueno boolean, documento_id uuid, documento_codigo text,
               cita text, evidencias integer, origen text, desde date)
language sql stable security definer set search_path = org, sgc, public as $$
  with par as (
    select coalesce(p_al, org.hoy()) as dia,
           public.puede('sistema:estructura', 'ver') or public.puede('sistema:procesos', 'ver') as lee,
           public.puede('sistema:documentos', 'ver') as docs,
           public.puede('sistema:perimetros', 'ver') as perim
  )
  select l.id, l.proceso_ref, coalesce(pr.codigo_informe, pr.codigo_sgc), pr.nombre, pr.nivel, l.rol, l.plaza_ref,
         l.estado, l.confianza,
         l.rol = 'dueno' and l.estado = 'confirmado' and l.plaza_ref is not distinct from pr.dueno_plaza_ref,
         dv.id, dv.codigo, case when dv.id is not null or l.documento_id is null then l.cita end,
         jsonb_array_length(l.evidencias), l.origen, lower(l.vigencia)
    from org.cargo_proceso l
    cross join par
    join sgc.proceso pr on pr.ref = l.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
    left join sgc.documento dv on dv.id = l.documento_id and par.docs and (dv.perimetro = 'general' or par.perim)
   where par.lee and l.cargo_id = p_cargo and l.escenario_id is null and l.vigencia @> par.dia
     and (l.estado = 'confirmado' or (p_sugeridos and l.estado = 'sugerido'))
   order by array_position(array['dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado'], l.rol),
            l.estado, coalesce(pr.codigo_informe, pr.codigo_sgc);
$$;

-- Los procesos de una plaza, por su cargo (los vínculos sin plaza, o de esta plaza) y por los genéricos del área: el
-- «Jefe del Área» de un proceso es el jefe de la unidad de su dueño.
create or replace function org.procesos_de_plaza(p_plaza uuid, p_al date default null, p_sugeridos boolean default true)
returns table (vinculo_id uuid, proceso_ref uuid, proceso_codigo text, proceso text, proceso_nivel smallint, rol text,
               rol_generico text, via text, estado text, confianza text, es_dueno boolean, documento_id uuid,
               documento_codigo text, cita text, evidencias integer)
language sql stable security definer set search_path = org, sgc, public as $$
  with par as (
    select coalesce(p_al, org.hoy()) as dia,
           public.puede('sistema:estructura', 'ver') or public.puede('sistema:procesos', 'ver') as lee,
           public.puede('sistema:documentos', 'ver') as docs,
           public.puede('sistema:perimetros', 'ver') as perim
  ), pl as (
    select p.cargo_id from org.plaza p, par
     where p.ref = p_plaza and p.escenario_id is null and p.vigencia @> par.dia
     order by lower(p.vigencia) desc limit 1
  ), v as (
    select l.*, case when l.plaza_ref = p_plaza then 'plaza' else 'cargo' end as via
      from org.cargo_proceso l, pl, par
     where l.cargo_id = pl.cargo_id and (l.plaza_ref is null or l.plaza_ref = p_plaza)
    union all
    select l.*, 'generico'
      from org.cargo_proceso l
      cross join par
      join sgc.proceso pr on pr.ref = l.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
      join org.plaza dp on dp.ref = pr.dueno_plaza_ref and dp.escenario_id is null and dp.vigencia @> par.dia
     where l.rol_generico = 'jefe_del_area' and org.plaza_jefe_de(dp.unidad_ref, par.dia) = p_plaza
  )
  select v.id, v.proceso_ref, coalesce(pr.codigo_informe, pr.codigo_sgc), pr.nombre, pr.nivel, v.rol, v.rol_generico, v.via,
         v.estado, v.confianza, pr.dueno_plaza_ref = p_plaza and v.rol = 'dueno' and v.estado = 'confirmado',
         dv.id, dv.codigo, case when dv.id is not null or v.documento_id is null then v.cita end,
         jsonb_array_length(v.evidencias)
    from v
    cross join par
    join sgc.proceso pr on pr.ref = v.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
    left join sgc.documento dv on dv.id = v.documento_id and par.docs and (dv.perimetro = 'general' or par.perim)
   where par.lee and v.escenario_id is null and v.vigencia @> par.dia
     and (v.estado = 'confirmado' or (p_sugeridos and v.estado = 'sugerido'))
   order by array_position(array['dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado'], v.rol),
            v.estado, coalesce(pr.codigo_informe, pr.codigo_sgc);
$$;

revoke all on function org.cargos_de_proceso(uuid, date, boolean) from public, anon;
revoke all on function org.procesos_de_cargo(uuid, date, boolean) from public, anon;
revoke all on function org.procesos_de_plaza(uuid, date, boolean) from public, anon;
grant execute on function org.cargos_de_proceso(uuid, date, boolean) to authenticated;
grant execute on function org.procesos_de_cargo(uuid, date, boolean) to authenticated;
grant execute on function org.procesos_de_plaza(uuid, date, boolean) to authenticated;
