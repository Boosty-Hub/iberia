-- Organización y personas · Formación › «Plan por cargo» (30-nov-2026, maqueta `plataforma/propuestas/organizacion-y-personas.html`).
--
-- Qué formación pide cada cargo: obligatoria o recomendada, con su fuente y con historia. Dos tablas:
--   · `org.formacion`: el catálogo de formaciones (inducciones del SGC, adiestramientos y el curso de Ajito, el único cuyo
--     cumplimiento lleva la plataforma: `en_plataforma`). Cada una cuelga, si existe, del documento del SGC que la regula.
--   · `org.cargo_formacion`: la exigencia de una formación para un cargo. `vigente` con su vigencia (la que deja de regir
--     queda cerrada, no se borra) y `sugerido` (lo que propone el levantamiento con su evidencia, hasta que alguien decide;
--     al decidir pasa a `atendido`).
-- Nadie escribe por la API: el plan de un cargo y el catálogo se PROPONEN (`org.proponer_cambio`: `fijar_plan_formacion`,
-- `crear_formacion`, `ajustar_formacion`) y entran con la firma del lote, a nombre del autor. Los proponen quien edita la
-- estructura y Capital Humano (`modulo:empleados` · editar). Leen la estructura, el curso y Capital Humano.

-- ── 1 · El catálogo de formaciones ──────────────────────────────────────────

create table if not exists org.formacion (
  id            uuid primary key default gen_random_uuid(),
  clave         text not null unique check (clave ~ '^[a-z0-9][a-z0-9-]*$'),
  nombre        text not null check (length(btrim(nombre)) >= 3),
  tipo          text not null check (tipo in ('induccion', 'adiestramiento', 'curso_plataforma')),
  descripcion   text,
  documento_id  uuid references sgc.documento (id) on delete set null,
  en_plataforma boolean not null default false,
  activo        boolean not null default true,
  orden         int not null default 100,
  creado_por    uuid default auth.uid() references public.profiles (id),
  creado_en     timestamptz not null default now()
);
create unique index if not exists formacion_nombre on org.formacion (lower(btrim(nombre)));
comment on table org.formacion is
  'Catálogo de formaciones del plan por cargo. documento_id: el documento del SGC que la regula. en_plataforma: su cumplimiento lo registra la plataforma (hoy solo el curso de Ajito). Se edita por propuesta (crear_formacion, ajustar_formacion).';

-- ── 2 · La exigencia por cargo ──────────────────────────────────────────────

create table if not exists org.cargo_formacion (
  id            uuid primary key default gen_random_uuid(),
  cargo_id      uuid not null references org.cargo (id),
  formacion_id  uuid not null references org.formacion (id),
  exigencia     text not null check (exigencia in ('obligatoria', 'recomendada')),
  estado        text not null default 'sugerido' check (estado in ('sugerido', 'vigente', 'atendido')),
  vigencia      daterange,
  fuente        text,
  documento_id  uuid references sgc.documento (id) on delete set null,
  origen        text not null default 'manual',
  nota          text,
  decidido_por  uuid references public.profiles (id),
  aprobado_por  uuid references public.profiles (id),
  decidido_en   timestamptz,
  creado_por    uuid default auth.uid() references public.profiles (id),
  creado_en     timestamptz not null default now(),
  constraint cargo_formacion_vigencia check ((estado = 'vigente') = (vigencia is not null))
);
comment on table org.cargo_formacion is
  'Qué formación pide cada cargo. vigente: rige en su vigencia (la que deja de regir se cierra, no se borra). sugerido: lo que propone el levantamiento con su fuente; al decidir el plan del cargo pasa a atendido. Se cambia por propuesta (fijar_plan_formacion).';
create unique index if not exists cargo_formacion_una_vigente on org.cargo_formacion (cargo_id, formacion_id)
  where estado = 'vigente' and upper_inf(vigencia);
create unique index if not exists cargo_formacion_una_sugerida on org.cargo_formacion (cargo_id, formacion_id)
  where estado = 'sugerido';
create index if not exists cargo_formacion_cargo on org.cargo_formacion (cargo_id);

-- Quién lee: la estructura, el curso o Capital Humano.
create or replace function privado.puede_ver_plan_formacion()
returns boolean language sql stable security definer set search_path = public as $$
  select public.puede('sistema:estructura', 'ver') or public.puede('modulo:adiestramiento', 'ver')
      or public.puede('modulo:empleados', 'editar');
$$;
revoke all on function privado.puede_ver_plan_formacion() from public, anon;
grant execute on function privado.puede_ver_plan_formacion() to authenticated;

alter table org.formacion enable row level security;
alter table org.cargo_formacion enable row level security;
grant select on org.formacion, org.cargo_formacion to authenticated;
grant all on org.formacion, org.cargo_formacion to service_role;
drop policy if exists "ver el plan de formación" on org.formacion;
create policy "ver el plan de formación" on org.formacion for select to authenticated
  using ((select privado.puede_ver_plan_formacion()));
drop policy if exists "ver el plan de formación" on org.cargo_formacion;
create policy "ver el plan de formación" on org.cargo_formacion for select to authenticated
  using ((select privado.puede_ver_plan_formacion()));
drop trigger if exists auditar on org.formacion;
create trigger auditar after insert or update or delete on org.formacion for each row execute function control.auditar();
drop trigger if exists auditar on org.cargo_formacion;
create trigger auditar after insert or update or delete on org.cargo_formacion for each row execute function control.auditar();

-- Las formaciones que ya regula el SGC de Iberia (y el curso de Ajito). El documento se busca por código y título.
insert into org.formacion (clave, nombre, tipo, descripcion, documento_id, en_plataforma, orden)
select v.clave, v.nombre, v.tipo, v.descripcion,
       (select d.id from sgc.documento d where d.codigo = v.codigo and d.titulo = v.titulo order by d.creado_en limit 1),
       v.en_plataforma, v.orden
  from (values
    ('induccion-ssl', 'Inducción de Seguridad y Salud Laboral', 'induccion',
     'La inducción de SSL al personal que ingresa o cambia de puesto o de tareas. El procedimiento dice que aplica a todos los trabajadores.',
     'II-24-31-002', 'Inducción de Seguridad y Salud Laboral al Personal', false, 10),
    ('induccion-cargo', 'Inducción del cargo', 'induccion',
     'La inducción del nuevo personal en su cargo, según el procedimiento de Ingreso e Inducción al Personal (II-21-20-004).',
     'II-21-40-014', 'Inducción del Cargo', false, 20),
    ('induccion-bpf', 'Inducción en buenas prácticas de fabricación', 'induccion',
     'Las buenas prácticas de fabricación para quien manipula materia prima, producto o empaque.',
     'S/C-2.4-G23', 'Inducción en buenas prácticas de fabricación', false, 30),
    ('induccion-sgc', 'Inducción al sistema de gestión de la calidad', 'induccion',
     'La inducción al sistema de gestión de la calidad de Iberia.',
     'S/C-1.3-G21', 'Inducción al sistema de gestión de la calidad (versiones)', false, 40),
    ('curso-ajito', 'Curso de Ajito (IBERIA · Nuevo Sabor)', 'curso_plataforma',
     'Las nueve lecciones por el teléfono del programa de adopción de IA. Su avance y su certificado los lleva la plataforma.',
     null, null, true, 50)
  ) v(clave, nombre, tipo, descripcion, codigo, titulo, en_plataforma, orden)
on conflict (clave) do nothing;

-- ── 3 · Escribir: solo por propuesta ────────────────────────────────────────

create or replace function org.exigir_plan_formacion()
returns void language plpgsql stable set search_path = public as $$
begin
  if not (public.puede('sistema:estructura', 'editar') or public.puede('modulo:empleados', 'editar')) then
    raise exception 'Tu rol no puede cambiar el plan de formación.' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function org.exigir_plan_formacion() from public, anon, authenticated;

-- El plan de un cargo: p_plan = {formacion_id: 'obligatoria' | 'recomendada' | null (no aplica)}. Solo cambia lo que
-- cambia: cierra la exigencia vigente (con la fecha del lote) y abre la nueva. Lo sugerido de esas formaciones queda
-- atendido, se acepte o no.
create or replace function org.fijar_plan_formacion(p_cargo uuid, p_plan jsonb, p_fecha date, p_nota text default null)
returns void
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  k text;
  v text;
  f org.formacion;
  actual org.cargo_formacion;
begin
  perform org.exigir_plan_formacion();
  if not exists (select 1 from org.cargo where id = p_cargo and activo) then
    raise exception 'Ese cargo no existe o ya no está activo.' using errcode = 'no_data_found';
  end if;
  if p_plan is null or jsonb_typeof(p_plan) <> 'object' or p_plan = '{}'::jsonb then
    raise exception 'El plan no trae ninguna formación.' using errcode = 'invalid_parameter_value';
  end if;
  for k, v in select key, nullif(value #>> '{}', '') from jsonb_each(p_plan) loop
    select * into f from org.formacion where id = k::uuid;
    if not found then raise exception 'Esa formación no está en el catálogo.' using errcode = 'no_data_found'; end if;
    if v is not null and v not in ('obligatoria', 'recomendada') then
      raise exception 'Exigencia no válida: % (obligatoria, recomendada o vacío).', v using errcode = 'invalid_parameter_value';
    end if;
    if v is not null and not f.activo then
      raise exception '«%» ya no está activa en el catálogo.', f.nombre using errcode = 'check_violation';
    end if;
    select * into actual from org.cargo_formacion
     where cargo_id = p_cargo and formacion_id = f.id and estado = 'vigente' and upper_inf(vigencia);
    if found and actual.exigencia is not distinct from v then
      null;  -- ya rige así
    else
      if found then
        update org.cargo_formacion
           set vigencia = daterange(lower(vigencia), greatest(p_fecha, lower(vigencia)))
         where id = actual.id;
      end if;
      if v is not null then
        insert into org.cargo_formacion (cargo_id, formacion_id, exigencia, estado, vigencia, fuente, documento_id, origen,
                                         nota, decidido_por, aprobado_por, decidido_en)
        values (p_cargo, f.id, v, 'vigente', daterange(p_fecha, null), 'Plan del cargo decidido en la plataforma',
                f.documento_id, 'plataforma', nullif(btrim(coalesce(p_nota, '')), ''), auth.uid(),
                nullif(current_setting('cambios.aprobado_por', true), '')::uuid, now());
      end if;
    end if;
    update org.cargo_formacion
       set estado = 'atendido', decidido_por = auth.uid(), decidido_en = now(),
           aprobado_por = nullif(current_setting('cambios.aprobado_por', true), '')::uuid
     where cargo_id = p_cargo and formacion_id = f.id and estado = 'sugerido';
  end loop;
end;
$$;
revoke all on function org.fijar_plan_formacion(uuid, jsonb, date, text) from public, anon, authenticated;

create or replace function privado.clave_formacion(p_nombre text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(translate(btrim(p_nombre), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function org.crear_formacion(p_nombre text, p_tipo text, p_descripcion text default null, p_documento_id uuid default null)
returns uuid
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_clave text := privado.clave_formacion(p_nombre);
  v_id uuid;
begin
  perform org.exigir_plan_formacion();
  if length(v_nombre) < 3 then raise exception 'El nombre de la formación necesita al menos tres letras.' using errcode = 'check_violation'; end if;
  if p_tipo not in ('induccion', 'adiestramiento') then
    raise exception 'Tipo de formación no válido: % (inducción o adiestramiento).', p_tipo using errcode = 'invalid_parameter_value';
  end if;
  if exists (select 1 from org.formacion where lower(btrim(nombre)) = lower(v_nombre)) then
    raise exception '«%» ya está en el catálogo de formaciones.', v_nombre using errcode = 'unique_violation';
  end if;
  while exists (select 1 from org.formacion where clave = v_clave) loop v_clave := v_clave || '-2'; end loop;
  insert into org.formacion (clave, nombre, tipo, descripcion, documento_id, orden)
  values (v_clave, v_nombre, p_tipo, nullif(btrim(coalesce(p_descripcion, '')), ''), p_documento_id,
          coalesce((select max(orden) from org.formacion), 0) + 10)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function org.crear_formacion(text, text, text, uuid) from public, anon, authenticated;

-- Campos: nombre, descripcion, documento_id, activo. Desactivar no borra lo que rige: deja de ofrecerse.
create or replace function org.ajustar_formacion(p_id uuid, p_parche jsonb)
returns void
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  f org.formacion;
  pa jsonb := coalesce(p_parche, '{}');
  k text;
begin
  perform org.exigir_plan_formacion();
  select * into f from org.formacion where id = p_id for update;
  if not found then raise exception 'Esa formación no está en el catálogo.' using errcode = 'no_data_found'; end if;
  for k in select jsonb_object_keys(pa) loop
    if k not in ('nombre', 'descripcion', 'documento_id', 'activo') then
      raise exception 'Campo de formación no válido: %', k using errcode = 'invalid_parameter_value';
    end if;
  end loop;
  if pa ? 'nombre' then
    f.nombre := btrim(coalesce(pa ->> 'nombre', ''));
    if length(f.nombre) < 3 then raise exception 'El nombre de la formación necesita al menos tres letras.' using errcode = 'check_violation'; end if;
    if exists (select 1 from org.formacion where lower(btrim(nombre)) = lower(f.nombre) and id <> p_id) then
      raise exception '«%» ya está en el catálogo de formaciones.', f.nombre using errcode = 'unique_violation';
    end if;
  end if;
  if pa ? 'descripcion' then f.descripcion := nullif(btrim(coalesce(pa ->> 'descripcion', '')), ''); end if;
  if pa ? 'documento_id' then f.documento_id := nullif(pa ->> 'documento_id', '')::uuid; end if;
  if pa ? 'activo' then f.activo := coalesce((pa ->> 'activo')::boolean, true); end if;
  update org.formacion set nombre = f.nombre, descripcion = f.descripcion, documento_id = f.documento_id, activo = f.activo
   where id = p_id;
end;
$$;
revoke all on function org.ajustar_formacion(uuid, jsonb) from public, anon, authenticated;

-- ── 4 · Leer: la matriz ─────────────────────────────────────────────────────
-- Una fila por cargo activo: sus plazas vigentes, su dotación, cuántas personas lo ocupan, lo que rige a la fecha y lo
-- sugerido. Corre con la RLS de quien mira (las tablas de `org` piden la estructura; el plan, su propia puerta).
create or replace function org.plan_formacion(p_al date default null)
returns table (cargo_id uuid, cargo text, familia text, nivel smallint, plazas int, dotacion int, ocupantes int,
               plan jsonb, sugerencias jsonb)
language sql stable security invoker set search_path = org, public as $$
  with d as (select coalesce(p_al, org.hoy()) as al),
  pl as (
    select p.cargo_id, count(*)::int plazas, sum(p.dotacion)::int dotacion
      from org.plaza p, d where p.escenario_id is null and p.vigencia @> d.al group by p.cargo_id
  ),
  oc as (
    select p.cargo_id, count(distinct o.empleado_id)::int ocupantes
      from org.plaza p join org.ocupacion o on o.plaza_ref = p.ref, d
     where p.escenario_id is null and p.vigencia @> d.al and o.vigencia @> d.al group by p.cargo_id
  )
  select c.id, c.nombre, c.familia, c.nivel, coalesce(pl.plazas, 0), coalesce(pl.dotacion, 0), coalesce(oc.ocupantes, 0),
         coalesce((select jsonb_object_agg(cf.formacion_id, jsonb_build_object('exigencia', cf.exigencia, 'desde', lower(cf.vigencia),
                                                                               'fuente', cf.fuente, 'id', cf.id))
                     from org.cargo_formacion cf, d
                    where cf.cargo_id = c.id and cf.estado = 'vigente' and cf.vigencia @> d.al), '{}'),
         coalesce((select jsonb_object_agg(cf.formacion_id, jsonb_build_object('exigencia', cf.exigencia, 'fuente', cf.fuente, 'id', cf.id))
                     from org.cargo_formacion cf where cf.cargo_id = c.id and cf.estado = 'sugerido'), '{}')
    from org.cargo c left join pl on pl.cargo_id = c.id left join oc on oc.cargo_id = c.id
   where c.activo
   order by c.nombre;
$$;
revoke all on function org.plan_formacion(date) from public, anon;
grant execute on function org.plan_formacion(date) to authenticated;

-- ── 5 · El pipeline: las funciones nuevas ───────────────────────────────────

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
  'cerrar_vinculo_proceso',
  'fijar_plan_formacion', 'crear_formacion', 'ajustar_formacion'));

-- La misma de 20261129140000, con las tres funciones nuevas al final.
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
    when 'fijar_plan_formacion' then
      perform org.fijar_plan_formacion((a ->> 'p_cargo')::uuid, coalesce(a -> 'p_plan', '{}'), d, a ->> 'p_nota');
    when 'crear_formacion' then
      nuevo := org.crear_formacion(a ->> 'p_nombre', a ->> 'p_tipo', a ->> 'p_descripcion', (a ->> 'p_documento_id')::uuid);
    when 'ajustar_formacion' then
      perform org.ajustar_formacion((a ->> 'p_id')::uuid, pa);
  end case;
  if c.provisional is not null and nuevo is not null then
    perform set_config('cambios.mapa', (m || jsonb_build_object(c.provisional::text, nuevo::text))::text, true);
  end if;
  perform set_config('cambios.cambio_id', '', true);
end;
$$;
revoke execute on function org.ejecutar_cambio(org.cambio, date) from authenticated, public, anon;
