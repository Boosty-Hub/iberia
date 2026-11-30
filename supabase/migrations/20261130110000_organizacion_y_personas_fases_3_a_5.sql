-- Organización y personas · fases 3, 4 y 5 (30-nov-2026, aprobadas por el dueño; maqueta
-- `plataforma/propuestas/organizacion-y-personas.html` y plan `plan-organizacion-y-personas.html`).
--
--   1 · Quien edita la estructura diseña escenarios (`org.puede_disenar`): crea, edita y envía escenarios de estructura
--       aunque no tenga la casilla «Escenarios». Aprueba quien tiene «Aprobar cambios» y nunca el autor (la ruta de
--       siempre, `privado.puede_decidir_de`). La casilla «Escenarios» sigue abriendo lo mismo que antes.
--   2 · La descripción de un cargo sin documento nace de la plantilla (`sgc.crear_descripcion_cargo`): un documento
--       `descripcion_cargo` con su primera versión en borrador de quien la pide; entra con la ruta «Documento del SGC».
--   3 · La bandeja «Por confirmar»: los vínculos cargo ↔ proceso sugeridos (`org.vinculos_por_confirmar`) y los carriles
--       de flujo con el cargo por confirmar (`sgc.carriles_por_confirmar`), con su cita. Confirmar y descartar siguen
--       siendo propuestas (vínculos: `org.proponer_cambio`; carriles: una versión nueva del flujo con aprobación).
--   4 · Las cifras del Resumen nuevo, en el registro de métricas: personas sin plaza, cargos sin descripción, procesos
--       sin dueño y vínculos por confirmar (las de dotación ya existían).

-- ── 1 · Diseñar escenarios de estructura ─────────────────────────────────────

create or replace function org.puede_disenar(p_accion text default 'editar')
returns boolean
language sql stable security definer set search_path = public as $$
  select public.puede('sistema:escenarios', p_accion)
      or (p_accion in ('ver', 'crear', 'editar') and public.puede('sistema:estructura', 'editar'));
$$;
comment on function org.puede_disenar(text) is
  'Diseñar escenarios de estructura: la casilla «Escenarios» o editar la estructura (30-nov-2026). Aprobar sigue siendo de «Aprobar cambios» y nunca del autor.';
revoke all on function org.puede_disenar(text) from public, anon;
grant execute on function org.puede_disenar(text) to authenticated;

-- Los escenarios (no los lotes de «Mis cambios», que tienen su propia política).
drop policy if exists "ver con permiso" on org.escenario;
create policy "ver con permiso" on org.escenario for select to authenticated
  using ((select public.puede('sistema:escenarios', 'ver'))
         or (tipo is distinct from 'cambios' and alcance = 'estructura' and (select public.puede('sistema:estructura', 'editar'))));
drop policy if exists "crear con permiso" on org.escenario;
create policy "crear con permiso" on org.escenario for insert to authenticated
  with check ((select public.puede('sistema:escenarios', 'crear')) or (select public.puede('sistema:escenarios', 'editar'))
              or (tipo is distinct from 'cambios' and alcance = 'estructura' and (select public.puede('sistema:estructura', 'editar'))));

-- Las filas de un escenario en borrador (unidades y plazas): las mismas políticas, con la regla nueva.
do $$
declare
  t text;
begin
  foreach t in array array['unidad', 'plaza'] loop
    execute format('drop policy if exists "ver con escenarios" on org.%I', t);
    execute format('create policy "ver con escenarios" on org.%I for select to authenticated using ((select org.puede_disenar(''ver'')))', t);
    execute format('drop policy if exists "diseñar escenario: crear" on org.%I', t);
    execute format($p$create policy "diseñar escenario: crear" on org.%I for insert to authenticated
      with check (escenario_id is not null and org.escenario_en_borrador(escenario_id) and (select org.puede_disenar('crear')))$p$, t);
    execute format('drop policy if exists "diseñar escenario: editar" on org.%I', t);
    execute format($p$create policy "diseñar escenario: editar" on org.%I for update to authenticated
      using (escenario_id is not null and org.escenario_en_borrador(escenario_id) and (select org.puede_disenar('editar')))
      with check (escenario_id is not null and org.escenario_en_borrador(escenario_id) and (select org.puede_disenar('editar')))$p$, t);
    execute format('drop policy if exists "diseñar escenario: quitar" on org.%I', t);
    execute format($p$create policy "diseñar escenario: quitar" on org.%I for delete to authenticated
      using (escenario_id is not null and org.escenario_en_borrador(escenario_id) and (select org.puede_disenar('editar')))$p$, t);
  end loop;
end;
$$;

create or replace function org.crear_escenario_estructura(p_nombre text, p_descripcion text default null, p_fecha date default current_date)
returns uuid
language plpgsql set search_path = org, public, extensions as $$
declare
  v_id uuid;
begin
  if not org.puede_disenar('crear') then
    raise exception 'Sin permiso para crear escenarios' using errcode = 'insufficient_privilege';
  end if;
  insert into org.escenario (nombre, descripcion, alcance, fecha_base)
  values (p_nombre, p_descripcion, 'estructura', p_fecha) returning id into v_id;
  insert into org.unidad (ref, clave, nombre, tipo, padre_ref, codigo_organigrama, sede, area_id, orden, vigencia, escenario_id, fuente, certeza, nota)
  select ref, clave, nombre, tipo, padre_ref, codigo_organigrama, sede, area_id, orden, daterange(p_fecha, null), v_id, fuente, certeza, nota
    from org.unidad where escenario_id is null and vigencia @> p_fecha;
  insert into org.plaza (ref, unidad_ref, cargo_id, reporta_a_ref, dotacion, tipo_nomina, sede, estado, vigencia, escenario_id, fuente, certeza, nota)
  select ref, unidad_ref, cargo_id, reporta_a_ref, dotacion, tipo_nomina, sede, estado, daterange(p_fecha, null), v_id, fuente, certeza, nota
    from org.plaza where escenario_id is null and vigencia @> p_fecha;
  return v_id;
end;
$$;

create or replace function org.enviar_escenario(p_esc uuid, p_vigente_desde date)
returns uuid
language plpgsql security definer set search_path = org, flujo, public as $$
declare
  e org.escenario;
  v_choques text;
begin
  perform set_config('flujo.aplicando', 'on', true);
  if not org.puede_disenar('editar') then
    raise exception 'Sin permiso' using errcode = 'insufficient_privilege';
  end if;
  select * into e from org.escenario where id = p_esc for update;
  if e.estado <> 'borrador' then raise exception 'Solo se envía un escenario en borrador'; end if;
  -- La fecha de Caracas (org.hoy()), no la del servidor: de 8 p. m. en adelante current_date ya es mañana en UTC y
  -- negaba como «retroactivo» enviar con la fecha de hoy (lo destapó probar-escenarios el 29-nov-2026 de noche).
  if p_vigente_desde < org.hoy() then raise exception 'La vigencia retroactiva no se permite'; end if;
  if not exists (select 1 from org.comparar_escenario(p_esc)) then raise exception 'El escenario no tiene cambios contra la realidad.' using errcode = 'check_violation'; end if;
  select string_agg(m, E'\n') into v_choques from org.choques_escenario(p_esc, p_vigente_desde) m;
  if v_choques is not null then raise exception '%', v_choques using errcode = 'check_violation'; end if;
  update org.escenario set estado = 'en_aprobacion', vigente_desde = p_vigente_desde where id = p_esc;
  return flujo.iniciar('escenario_estructura', p_esc, format('Escenario · %s', e.nombre),
                       (select ref from org.unidad where escenario_id is null and padre_ref is null and vigencia @> org.hoy() limit 1), '{}');
end;
$$;

-- ── 2 · La descripción de un cargo, desde la plantilla ───────────────────────
-- Un documento por cargo (tipología `descripcion_cargo`, `cargo_id`), colgado del proceso 3.6.11 Gestión de Descripciones
-- de Cargo como las que separó la Fase 0. Nace con su versión 1 en borrador de quien la pide (las secciones de la
-- plantilla; la identificación y el propósito, del catálogo): nadie más la ve hasta que se envía, y rige cuando la
-- aprueba la ruta «Documento del SGC» (dueño del proceso → Gestión de la Calidad; quien escribe no aprueba).

create or replace function sgc.crear_descripcion_cargo(p_cargo uuid)
returns uuid
language plpgsql security definer set search_path = sgc, org, public as $$
declare
  c org.cargo;
  v_doc uuid;
  v_proceso uuid;
  v_codigo text;
  v_titulo text;
  v_familia text;
  v_unidades text;
  v_secs jsonb;
begin
  if not public.puede('sistema:documentos', 'editar') then
    raise exception 'Sin permiso para editar documentos' using errcode = 'insufficient_privilege';
  end if;
  select * into c from org.cargo where id = p_cargo;
  if not found then raise exception 'Ese cargo no existe.' using errcode = 'no_data_found'; end if;
  if not c.activo then raise exception 'El cargo ya no existe (es histórico): su descripción queda como estaba.' using errcode = 'check_violation'; end if;
  if exists (select 1 from sgc.documento where cargo_id = p_cargo and tipologia = 'descripcion_cargo' and estado <> 'retirado') then
    raise exception 'Ese cargo ya tiene su descripción: edítala.' using errcode = 'unique_violation';
  end if;
  select ref into v_proceso from sgc.proceso where codigo_informe = '3.6.11' and escenario_id is null and estado = 'vigente' limit 1;
  if v_proceso is null then
    select proceso_ref into v_proceso from sgc.documento where tipologia = 'descripcion_cargo' and proceso_ref is not null
     group by proceso_ref order by count(*) desc limit 1;
  end if;
  v_codigo := 'II-21-40-023-' || c.clave;
  v_titulo := 'Descripción de cargo — ' || c.nombre;
  if exists (select 1 from sgc.documento where codigo = v_codigo and titulo = v_titulo) then
    v_codigo := v_codigo || '-' || to_char(org.hoy(), 'YYYYMMDD');
  end if;
  select etiqueta into v_familia from control.catalogo where tipo = 'familia_cargo' and clave = c.familia;
  select string_agg(distinct u.nombre, ', ') into v_unidades
    from org.plaza p join org.unidad u on u.ref = p.unidad_ref and u.escenario_id is null and u.vigencia @> org.hoy()
   where p.cargo_id = p_cargo and p.escenario_id is null and p.vigencia @> org.hoy();
  v_secs := jsonb_build_array(
    jsonb_build_object('titulo', 'Identificación del cargo', 'bloques', jsonb_build_array(jsonb_build_object('tipo', 'tabla', 'filas', jsonb_build_array(
      jsonb_build_array('Cargo', c.nombre),
      jsonb_build_array('Familia', coalesce(v_familia, '—')),
      jsonb_build_array('Nivel', coalesce(c.nivel::text, '—')),
      jsonb_build_array('Unidad', coalesce(v_unidades, 'Sin plaza vigente'))
    )))),
    jsonb_build_object('titulo', 'Propósito', 'bloques',
      case when nullif(btrim(coalesce(c.proposito, '')), '') is null then '[]'::jsonb
           else jsonb_build_array(jsonb_build_object('tipo', 'parrafo', 'texto', c.proposito)) end),
    jsonb_build_object('titulo', 'Funciones y responsabilidades', 'bloques', '[]'::jsonb),
    jsonb_build_object('titulo', 'Relaciones', 'bloques', '[]'::jsonb),
    jsonb_build_object('titulo', 'Perfil: formación y experiencia', 'bloques', '[]'::jsonb),
    jsonb_build_object('titulo', 'Competencias', 'bloques', '[]'::jsonb),
    jsonb_build_object('titulo', 'Condiciones de trabajo', 'bloques', '[]'::jsonb),
    jsonb_build_object('titulo', 'Control de cambios', 'bloques', '[]'::jsonb)
  );
  insert into sgc.documento (codigo, titulo, tipologia, cargo_id, estado, proceso_ref, perimetro, nota)
  values (v_codigo, v_titulo, 'descripcion_cargo', p_cargo, 'borrador', v_proceso, 'general',
          format('Creada en la plataforma el %s desde la plantilla de descripción de cargo.', to_char(org.hoy(), 'DD/MM/YYYY')))
  returning id into v_doc;
  insert into sgc.documento_version (documento_id, numero, etiqueta, fecha, estado, contenido, origen, motivo, creado_por)
  values (v_doc, 1, 'Versión 1', org.hoy(), 'borrador', jsonb_build_object('secciones', v_secs), 'edicion',
          'Primera descripción del cargo, redactada en la plataforma.', auth.uid());
  return v_doc;
end;
$$;
revoke all on function sgc.crear_descripcion_cargo(uuid) from public, anon;
grant execute on function sgc.crear_descripcion_cargo(uuid) to authenticated;

-- ── 3 · La bandeja «Por confirmar» ───────────────────────────────────────────
-- Como `org.cargos_de_proceso`: SECURITY DEFINER con la puerta explícita (estructura o procesos), y la cita y el documento
-- solo si quien mira ve ese documento (los perímetros cierran igual que en su ficha).

create or replace function org.vinculos_por_confirmar(p_cargo uuid default null, p_proceso uuid default null)
returns table (vinculo_id uuid, proceso_ref uuid, proceso_codigo text, proceso text, proceso_nivel smallint,
               cargo_id uuid, cargo text, rol_generico text, rol text, plaza_ref uuid, plazas_del_cargo integer,
               confianza text, documento_id uuid, documento_codigo text, cita text, evidencias integer, origen text,
               dueno_actual text, creado_en timestamptz)
language sql stable security definer set search_path = org, sgc, public as $$
  with par as (
    select org.hoy() as dia,
           public.puede('sistema:estructura', 'ver') or public.puede('sistema:procesos', 'ver') as lee,
           public.puede('sistema:documentos', 'ver') as docs,
           public.puede('sistema:perimetros', 'ver') as perim
  -- Todo por adelantado y una sola vez (con subconsultas por fila tardaba 7 s con 2.700 sugeridos y PostgREST la cortaba).
  ), pr as (
    select distinct on (p.ref) p.ref, p.codigo_informe, p.codigo_sgc, p.nombre, p.nivel, p.dueno_plaza_ref
      from sgc.proceso p where p.escenario_id is null and p.estado = 'vigente' order by p.ref, p.version desc
  ), pl as (
    select p.cargo_id, count(*)::int as n from org.plaza p, par where p.escenario_id is null and p.vigencia @> par.dia group by p.cargo_id
  ), du as (
    select distinct on (p.ref) p.ref, c.nombre from org.plaza p join org.cargo c on c.id = p.cargo_id
     where p.escenario_id is null order by p.ref, lower(p.vigencia) desc
  )
  select l.id, l.proceso_ref, coalesce(pr.codigo_informe, pr.codigo_sgc), pr.nombre, pr.nivel,
         l.cargo_id, c.nombre, l.rol_generico, l.rol, l.plaza_ref, coalesce(pl.n, 0),
         l.confianza, dv.id, dv.codigo, case when dv.id is not null or l.documento_id is null then l.cita end,
         jsonb_array_length(l.evidencias), l.origen, du.nombre, l.creado_en
    from org.cargo_proceso l
    cross join par
    join pr on pr.ref = l.proceso_ref
    left join pl on pl.cargo_id = l.cargo_id
    left join du on du.ref = pr.dueno_plaza_ref
    left join org.cargo c on c.id = l.cargo_id
    left join sgc.documento dv on dv.id = l.documento_id and par.docs and (dv.perimetro = 'general' or par.perim)
   where par.lee and l.estado = 'sugerido' and l.escenario_id is null and upper_inf(l.vigencia) and not isempty(l.vigencia)
     and (p_cargo is null or l.cargo_id = p_cargo)
     and (p_proceso is null or l.proceso_ref = p_proceso)
   order by coalesce(pr.codigo_informe, pr.codigo_sgc), array_position(array['dueno', 'aprueba', 'revisa', 'ejecuta', 'apoya', 'informado'], l.rol),
            c.nombre nulls last, l.rol_generico, l.id;
$$;
revoke all on function org.vinculos_por_confirmar(uuid, uuid) from public, anon;
grant execute on function org.vinculos_por_confirmar(uuid, uuid) to authenticated;

-- Los carriles con el cargo por confirmar, en la versión que se lee de cada flujo (la vigente; si no hay, la propuesta).
-- `abierta`: el flujo tiene un borrador o una versión en revisión (no se le arma otra encima).
create or replace function sgc.carriles_por_confirmar(p_cargo uuid default null)
returns table (flujo_id uuid, version_id uuid, version_estado text, version_numero integer, proceso_ref uuid,
               proceso_codigo text, proceso text, flujo text, carril text, escrito text, nombre text, cargo_id uuid,
               cargo text, enlace text, nota text, actividades integer, abierta boolean)
language sql stable security definer set search_path = sgc, org, public as $$
  with par as (
    select public.puede('sistema:procesos', 'ver') or public.puede('sistema:estructura', 'ver') as lee
  ), lect as (
    select distinct on (v.flujo_id) v.id, v.flujo_id, v.estado, v.numero, v.contenido
      from sgc.flujo_version v
     where v.estado in ('vigente', 'propuesta')
     order by v.flujo_id, (v.estado = 'vigente') desc, v.numero desc
  )
  select f.id, v.id, v.estado, v.numero, f.proceso_ref, coalesce(pr.codigo_informe, pr.codigo_sgc), pr.nombre, f.nombre,
         c ->> 'clave', c ->> 'escrito', c ->> 'nombre', cg.id, cg.nombre, c ->> 'enlace', c ->> 'nota',
         (select count(*)::int from jsonb_array_elements(v.contenido -> 'nodos') n where n ->> 'carril' = c ->> 'clave'),
         exists (select 1 from sgc.flujo_version o where o.flujo_id = f.id and o.estado in ('borrador', 'en_revision'))
    from lect v
    cross join par
    join sgc.flujo f on f.id = v.flujo_id and f.activo
    join sgc.proceso pr on pr.ref = f.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
    cross join lateral jsonb_array_elements(case when jsonb_typeof(v.contenido -> 'carriles') = 'array' then v.contenido -> 'carriles' else '[]'::jsonb end) c
    left join org.cargo cg on cg.id::text = nullif(c ->> 'cargo_id', '')
   where par.lee and c ->> 'enlace' in ('sugerido', 'sin_cargo')
     and (p_cargo is null or c ->> 'cargo_id' = p_cargo::text)
   order by coalesce(pr.codigo_informe, pr.codigo_sgc), f.orden, c ->> 'clave';
$$;
revoke all on function sgc.carriles_por_confirmar(uuid) from public, anon;
grant execute on function sgc.carriles_por_confirmar(uuid) to authenticated;

-- ── 4 · Las cifras del Resumen ───────────────────────────────────────────────
-- Firma común: (p_al date, p_escenario uuid) → (valor, total, detalle, calculado_en). Las cuatro corren como su dueña con
-- la puerta explícita: cuentan lo que la RLS de quien mira no deja abrir entero (el padrón, los documentos, los procesos),
-- y lo que devuelven es una cuenta, nunca una fila.

-- Personas activas del padrón que no ocupan ninguna plaza en la fecha (cualquier tipo de ocupación). La misma regla que la
-- alerta «personas activas sin plaza» y el filtro «Sin plaza» de Personas.
create or replace function ui.m_personas_sin_plaza(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language sql stable security definer set search_path = ui, org, public as $$
  with d as (select coalesce(p_al, org.hoy()) as dia)
  select (count(*) filter (where not exists (select 1 from org.ocupacion o where o.empleado_id = e.id and o.vigencia @> d.dia)))::numeric,
         count(*)::numeric,
         jsonb_build_object(
           'con_ficha', count(*) filter (where e.ficha is not null and not exists (select 1 from org.ocupacion o where o.empleado_id = e.id and o.vigencia @> d.dia)),
           'a_mano', count(*) filter (where e.ficha is null and not exists (select 1 from org.ocupacion o where o.empleado_id = e.id and o.vigencia @> d.dia)),
           'actualizado_en', ui.ultimo_cambio('org', array['ocupacion'])),
         now()
    from public.empleados e, d
   where e.activo and public.puede('sistema:estructura', 'ver');
$$;

-- Cargos activos del catálogo sin documento de descripción (tipología descripcion_cargo, sin retirar). El detalle separa
-- los que tienen plaza vigente (los que más urgen) y las descripciones que existen pero todavía no tienen versión vigente.
create or replace function ui.m_cargos_sin_descripcion(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language sql stable security definer set search_path = ui, org, sgc, public as $$
  with d as (select coalesce(p_al, org.hoy()) as dia),
  c as (
    select c.id,
           exists (select 1 from sgc.documento x where x.cargo_id = c.id and x.tipologia = 'descripcion_cargo' and x.estado <> 'retirado') as con_doc,
           exists (select 1 from sgc.documento x join sgc.documento_version v on v.documento_id = x.id and v.estado = 'vigente'
                    where x.cargo_id = c.id and x.tipologia = 'descripcion_cargo' and x.estado <> 'retirado') as vigente,
           exists (select 1 from org.plaza p, d where p.cargo_id = c.id and p.escenario_id is null and p.vigencia @> d.dia) as con_plaza
      from org.cargo c where c.activo
  )
  select (count(*) filter (where not con_doc))::numeric, count(*)::numeric,
         jsonb_build_object('con_plaza', count(*) filter (where not con_doc and con_plaza),
                            'sin_vigente', count(*) filter (where con_doc and not vigente),
                            'vigentes', count(*) filter (where vigente),
                            'actualizado_en', greatest(ui.ultimo_cambio('sgc', array['documento', 'documento_version']), ui.ultimo_cambio('org', array['cargo']))),
         now()
    from c
   where public.puede('sistema:estructura', 'ver');
$$;

-- Procesos del mapa sin plaza dueña: el complemento de «Procesos con dueño» (misma base, `ui.procesos_base`), para que
-- quien ve la estructura lo vea aunque no abra Procesos.
create or replace function ui.m_procesos_sin_dueno(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language sql stable security definer set search_path = ui, sgc, org, public as $$
  select (count(*) filter (where b.dueno_estado not in ('asignado', 'vacante') or b.dueno_estado is null))::numeric, count(*)::numeric,
         jsonb_build_object('sin_dueno', count(*) filter (where b.dueno_estado = 'sin_dueno' or b.dueno_estado is null),
                            'sin_plaza', count(*) filter (where b.dueno_estado = 'sin_plaza'),
                            'duenos_sugeridos', (select count(distinct l.proceso_ref) from org.cargo_proceso l
                                                  where l.rol = 'dueno' and l.estado = 'sugerido' and l.escenario_id is null and upper_inf(l.vigencia)),
                            'actualizado_en', ui.ultimo_cambio('sgc', array['proceso'])),
         now()
    from ui.procesos_base(p_al, p_escenario) b
   where public.puede('sistema:estructura', 'ver') or public.puede('sistema:procesos', 'ver');
$$;

-- Lo que espera confirmación en la bandeja «Por confirmar»: vínculos cargo ↔ proceso sugeridos y carriles de flujo con un
-- cargo sugerido. Los carriles sin ningún cargo (hay que elegirlo en el flujo) van aparte en el detalle.
create or replace function ui.m_vinculos_por_confirmar(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language sql stable security definer set search_path = ui, org, sgc, public as $$
  with v as (
    select l.rol from org.cargo_proceso l
      join sgc.proceso pr on pr.ref = l.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
     where l.estado = 'sugerido' and l.escenario_id is null and upper_inf(l.vigencia) and not isempty(l.vigencia)
  ), k as (
    select c ->> 'enlace' as enlace
      from (select distinct on (x.flujo_id) x.flujo_id, x.contenido from sgc.flujo_version x
             where x.estado in ('vigente', 'propuesta') order by x.flujo_id, (x.estado = 'vigente') desc, x.numero desc) fv
      join sgc.flujo f on f.id = fv.flujo_id and f.activo
      join sgc.proceso pr on pr.ref = f.proceso_ref and pr.escenario_id is null and pr.estado = 'vigente'
      cross join lateral jsonb_array_elements(case when jsonb_typeof(fv.contenido -> 'carriles') = 'array' then fv.contenido -> 'carriles' else '[]'::jsonb end) c
     where c ->> 'enlace' in ('sugerido', 'sin_cargo')
  )
  select ((select count(*) from v) + (select count(*) from k where enlace = 'sugerido'))::numeric,
         null::numeric,
         jsonb_build_object('vinculos', (select count(*) from v),
                            'duenos', (select count(*) from v where rol = 'dueno'),
                            'carriles', (select count(*) from k where enlace = 'sugerido'),
                            'carriles_sin_cargo', (select count(*) from k where enlace = 'sin_cargo'),
                            'actualizado_en', greatest(ui.ultimo_cambio('org', array['cargo_proceso']), ui.ultimo_cambio('sgc', array['flujo_version']))),
         now()
   where public.puede('sistema:estructura', 'ver') or public.puede('sistema:procesos', 'ver');
$$;

revoke all on function ui.m_personas_sin_plaza(date, uuid) from public, anon;
revoke all on function ui.m_cargos_sin_descripcion(date, uuid) from public, anon;
revoke all on function ui.m_procesos_sin_dueno(date, uuid) from public, anon;
revoke all on function ui.m_vinculos_por_confirmar(date, uuid) from public, anon;
grant execute on function ui.m_personas_sin_plaza(date, uuid) to authenticated;
grant execute on function ui.m_cargos_sin_descripcion(date, uuid) to authenticated;
grant execute on function ui.m_procesos_sin_dueno(date, uuid) to authenticated;
grant execute on function ui.m_vinculos_por_confirmar(date, uuid) to authenticated;

insert into ui.metrica (clave, nombre, definicion, unidad, modulo, recurso, accion, dueno, fuente, consulta, href, con_fecha, con_escenario, orden) values
  ('personas_sin_plaza', 'Personas sin plaza',
   'Personas activas del padrón que no ocupan ninguna plaza en la fecha de «Datos al» (ni como titular, ni encargadas ni en suplencia). O falta la plaza o falta el movimiento: se asignan desde Personas («Mover a una plaza…», propone). El total son las personas activas; el detalle separa las que tienen ficha de Capital Humano de las cargadas a mano.',
   'personas', 'NUC-ORG', 'sistema:estructura', 'ver', 'Director de Capital Humano', 'Padrón y estructura: ocupaciones vigentes',
   'ui.m_personas_sin_plaza', '/sistema/nucleo/organizacion/personas?f.estructura=sin_plaza', true, false, 13),
  ('cargos_sin_descripcion', 'Cargos sin descripción',
   'Cargos activos del catálogo que no tienen documento de descripción de cargo (tipología «Descripción de cargo», sin retirar). Una descripción que existe pero todavía no tiene versión vigente (por validar o en borrador) no cuenta aquí: va en el detalle. Se crea desde la ficha del cargo con la plantilla y entra con la ruta de los documentos del SGC. Es el estado de hoy.',
   'cargos', 'NUC-ORG', 'sistema:estructura', 'ver', 'Director de Capital Humano', 'Catálogo de cargos y documentos del SGC',
   'ui.m_cargos_sin_descripcion', '/sistema/nucleo/organizacion/cargos', false, false, 14),
  ('procesos_sin_dueno', 'Procesos sin dueño',
   'Procesos del mapa a la fecha de «Datos al» sin una plaza dueña: el complemento de «Procesos con dueño» sobre la misma base (sin dueño, o con un dueño escrito que no es una plaza). El detalle dice cuántos tienen ya un dueño sugerido esperando confirmación en «Por confirmar».',
   'procesos', 'NUC-ORG', 'sistema:estructura', 'ver', 'Gerente de Gestión de la Calidad', 'Mapa de procesos (sgc.lienzo) y vínculos cargo ↔ proceso',
   'ui.m_procesos_sin_dueno', '/sistema/nucleo/organizacion/cargos/por-confirmar?rol=dueno', true, false, 15),
  ('vinculos_por_confirmar', 'Por confirmar',
   'Lo que espera confirmación en Cargos › Por confirmar: los vínculos cargo ↔ proceso sugeridos por el levantamiento (dueño, aprueba, revisa, ejecuta, apoya, informado) y los carriles de los flujos con un cargo sugerido. Confirmar o descartar es una propuesta que aprueba otra persona. Los carriles sin ningún cargo van en el detalle: se les elige el cargo en el flujo del proceso. Es el estado de hoy.',
   'por confirmar', 'NUC-ORG', 'sistema:estructura', 'ver', 'Gerente de Gestión de la Calidad', 'Vínculos cargo ↔ proceso y flujos de los procesos',
   'ui.m_vinculos_por_confirmar', '/sistema/nucleo/organizacion/cargos/por-confirmar', false, false, 16)
on conflict (clave) do update set
  nombre = excluded.nombre, definicion = excluded.definicion, unidad = excluded.unidad, modulo = excluded.modulo,
  recurso = excluded.recurso, accion = excluded.accion, dueno = excluded.dueno, fuente = excluded.fuente,
  consulta = excluded.consulta, href = excluded.href, con_fecha = excluded.con_fecha, con_escenario = excluded.con_escenario,
  orden = excluded.orden, actualizado_en = now();
