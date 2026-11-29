-- Organización y personas · Fase 0 (29-nov-2026): el catálogo de cargos con historia.
--
-- El levantamiento de estructura (plataforma/_trabajo/estructura/hallazgos.md) encontró que los 110 cargos tienen el
-- `nivel` vacío, que 27 absorben nombres viejos y que 30 cargos que ya no existen tienen descripciones de cargo
-- (Secretaria, Jefe de Distribución…). Esta migración le da al catálogo dónde guardar eso, sin cambiar nada de lo que hay:
--
--   · `nivel`: el nivel jerárquico, del 1 (Gobierno) al 8 (Operativo). Las etiquetas están en `NIVEL_CARGO` de
--     `lib/types.ts`. Hasta hoy vacío; lo llena la propuesta del catálogo (`proponer-catalogo.mjs`), con aprobación.
--   · `sinonimos` (ya existía): cómo se escribe HOY el mismo cargo (padrón, nómina, documentos).
--   · `nombres_anteriores`: cómo se llamó ANTES, con la última fecha en que se vio y su fuente
--     ([{ "nombre", "visto_hasta", "fuente" }]). Sirven para leer documentos viejos, no para el padrón.
--   · Un cargo que ya no existe es un cargo con `activo = false`: `visto_hasta` (la última evidencia) y, si se sabe,
--     `reemplazado_por` (el cargo que hace hoy ese trabajo). Sirve para colgarle sus descripciones y su historia; no
--     se le asignan plazas ni vínculos nuevos.
--
-- Toda edición sigue pasando por aprobación: `org.ajustar_cargo` (varios campos de una vez, con «agregar»/«quitar» para
-- las listas, que se completan con el estado del momento al aprobarse y así dos cambios no se pisan) y
-- `org.crear_cargo_historico` entran al pipeline de `org.proponer_cambio` en la migración siguiente
-- (`20261129120000_cargo_proceso.sql`). Ninguna de las dos se llama desde una sesión.

alter table org.cargo add column if not exists nombres_anteriores jsonb not null default '[]'::jsonb;
alter table org.cargo add column if not exists visto_hasta date;
alter table org.cargo add column if not exists reemplazado_por uuid references org.cargo (id);
alter table org.cargo add column if not exists nota text;

do $$ begin
  alter table org.cargo add constraint cargo_nivel_check check (nivel is null or nivel between 1 and 8);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table org.cargo add constraint cargo_nombres_anteriores_check check (jsonb_typeof(nombres_anteriores) = 'array');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table org.cargo add constraint cargo_no_se_reemplaza_a_si_mismo check (reemplazado_por is distinct from id);
exception when duplicate_object then null; end $$;

comment on column org.cargo.nivel is 'Nivel jerárquico: 1 Gobierno, 2 Dirección, 3 Gerencia, 4 Jefatura, 5 Coordinación/Supervisión, 6 Profesional/Analista/Técnico, 7 Auxiliar/Administrativo, 8 Operativo.';
comment on column org.cargo.sinonimos is 'Cómo se escribe hoy el mismo cargo (padrón, nómina, documentos).';
comment on column org.cargo.nombres_anteriores is 'Cómo se llamó antes: [{nombre, visto_hasta, fuente}]. Para leer documentos viejos.';
comment on column org.cargo.visto_hasta is 'Última evidencia del cargo (documento u organigrama). En un cargo histórico (activo = false), cuándo se vio por última vez.';
comment on column org.cargo.reemplazado_por is 'En un cargo histórico, el cargo que hace hoy ese trabajo (si se sabe).';

-- Normaliza un nombre para compararlo: minúsculas, sin tildes ni puntuación, espacios simples.
create or replace function org.plano_cargo(p text)
returns text
language sql immutable set search_path = pg_catalog as $$
  select btrim(regexp_replace(lower(translate(coalesce(p, ''), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '[^a-z0-9]+', ' ', 'g'));
$$;
revoke all on function org.plano_cargo(text) from public, anon;
grant execute on function org.plano_cargo(text) to authenticated;

-- Varios campos de un cargo en un solo cambio. El parche:
--   nombre, familia, nivel, proposito, nota, activo, visto_hasta, reemplazado_por      → reemplazan
--   sinonimos_agregar / sinonimos_quitar (texto[])                                     → sobre lo que haya al aprobarse
--   nombres_anteriores_agregar ([{nombre, visto_hasta, fuente}])                       → se suman (por nombre)
create or replace function org.ajustar_cargo(p_id uuid, p_parche jsonb)
returns void
language plpgsql security invoker set search_path = org, public, extensions as $$
declare
  c org.cargo;
  pa jsonb := coalesce(p_parche, '{}');
  v_nombre text;
  v_sin text[];
  v_ant jsonb;
  x jsonb;
  k text;
begin
  perform org.exigir_permiso('sistema:estructura', 'editar', 'Tu rol no puede editar cargos.');
  select * into c from org.cargo where id = p_id for update;
  if not found then raise exception 'Ese cargo no existe.' using errcode = 'no_data_found'; end if;
  for k in select jsonb_object_keys(pa) loop
    if k not in ('nombre', 'familia', 'nivel', 'proposito', 'nota', 'activo', 'visto_hasta', 'reemplazado_por',
                 'sinonimos_agregar', 'sinonimos_quitar', 'nombres_anteriores_agregar') then
      raise exception 'Campo de cargo no válido: %', k using errcode = 'invalid_parameter_value';
    end if;
  end loop;

  if pa ? 'nombre' then
    v_nombre := btrim(coalesce(pa ->> 'nombre', ''));
    if length(v_nombre) < 3 then raise exception 'El nombre del cargo necesita al menos tres letras.' using errcode = 'check_violation'; end if;
    if exists (select 1 from org.cargo where lower(nombre) = lower(v_nombre) and id <> p_id) then
      raise exception '«%» ya está en el catálogo.', v_nombre using errcode = 'unique_violation';
    end if;
    c.nombre := v_nombre;
  end if;
  if pa ? 'familia' then c.familia := nullif(btrim(pa ->> 'familia'), ''); end if;
  if pa ? 'nivel' then c.nivel := nullif(pa ->> 'nivel', '')::smallint; end if;
  if pa ? 'proposito' then c.proposito := nullif(btrim(pa ->> 'proposito'), ''); end if;
  if pa ? 'nota' then c.nota := nullif(btrim(pa ->> 'nota'), ''); end if;
  if pa ? 'activo' then c.activo := coalesce((pa ->> 'activo')::boolean, true); end if;
  if pa ? 'visto_hasta' then c.visto_hasta := nullif(pa ->> 'visto_hasta', '')::date; end if;
  if pa ? 'reemplazado_por' then
    c.reemplazado_por := nullif(pa ->> 'reemplazado_por', '')::uuid;
    if c.reemplazado_por is not null and not exists (select 1 from org.cargo where id = c.reemplazado_por and activo) then
      raise exception 'El cargo que lo reemplaza no existe o no está activo.' using errcode = 'foreign_key_violation';
    end if;
  end if;

  v_sin := c.sinonimos;
  if pa ? 'sinonimos_agregar' then
    select coalesce(array_agg(s order by o), '{}') into v_sin from (
      select distinct on (org.plano_cargo(s)) s, o from (
        select s, o from unnest(v_sin) with ordinality t(s, o)
        union all
        select btrim(s), 1000 + o from jsonb_array_elements_text(pa -> 'sinonimos_agregar') with ordinality t(s, o)
      ) u where btrim(s) <> '' and org.plano_cargo(s) <> org.plano_cargo(c.nombre)
      order by org.plano_cargo(s), o) d;
  end if;
  if pa ? 'sinonimos_quitar' then
    select coalesce(array_agg(s), '{}') into v_sin from unnest(v_sin) s
     where org.plano_cargo(s) not in (select org.plano_cargo(q) from jsonb_array_elements_text(pa -> 'sinonimos_quitar') q);
  end if;
  c.sinonimos := v_sin;

  v_ant := c.nombres_anteriores;
  if pa ? 'nombres_anteriores_agregar' then
    for x in select * from jsonb_array_elements(pa -> 'nombres_anteriores_agregar') loop
      if length(btrim(coalesce(x ->> 'nombre', ''))) < 3 then continue; end if;
      if exists (select 1 from jsonb_array_elements(v_ant) y where org.plano_cargo(y ->> 'nombre') = org.plano_cargo(x ->> 'nombre')) then
        -- Ya estaba: se queda la fecha más reciente.
        select coalesce(jsonb_agg(case when org.plano_cargo(y ->> 'nombre') = org.plano_cargo(x ->> 'nombre')
                                         and coalesce(x ->> 'visto_hasta', '') > coalesce(y ->> 'visto_hasta', '')
                                       then y || jsonb_build_object('visto_hasta', x ->> 'visto_hasta', 'fuente', x ->> 'fuente')
                                       else y end), '[]') into v_ant
          from jsonb_array_elements(v_ant) y;
      else
        v_ant := v_ant || jsonb_build_array(jsonb_build_object('nombre', btrim(x ->> 'nombre'), 'visto_hasta', x ->> 'visto_hasta', 'fuente', x ->> 'fuente'));
      end if;
    end loop;
  end if;
  c.nombres_anteriores := v_ant;

  update org.cargo set nombre = c.nombre, familia = c.familia, nivel = c.nivel, proposito = c.proposito, nota = c.nota,
         activo = c.activo, visto_hasta = c.visto_hasta, reemplazado_por = c.reemplazado_por,
         sinonimos = c.sinonimos, nombres_anteriores = c.nombres_anteriores
   where id = p_id;
end;
$$;
revoke all on function org.ajustar_cargo(uuid, jsonb) from public, anon, authenticated;

-- Un cargo que ya no existe, para colgarle su historia (descripciones viejas, nombres que aparecen en documentos).
create or replace function org.crear_cargo_historico(p_nombre text, p_familia text, p_nivel text, p_sinonimos text[],
                                                     p_visto_hasta date, p_reemplazado_por uuid, p_nota text)
returns uuid
language plpgsql security invoker set search_path = org, public, extensions as $$
declare v_id uuid; v_nombre text := btrim(coalesce(p_nombre, ''));
begin
  perform org.exigir_permiso('sistema:estructura', 'editar', 'Tu rol no puede crear cargos.');
  if length(v_nombre) < 3 then raise exception 'El nombre del cargo necesita al menos tres letras.' using errcode = 'check_violation'; end if;
  if exists (select 1 from org.cargo where org.plano_cargo(nombre) = org.plano_cargo(v_nombre)) then
    raise exception '«%» ya está en el catálogo.', v_nombre using errcode = 'unique_violation';
  end if;
  if p_reemplazado_por is not null and not exists (select 1 from org.cargo where id = p_reemplazado_por and activo) then
    raise exception 'El cargo que lo reemplaza no existe o no está activo.' using errcode = 'foreign_key_violation';
  end if;
  insert into org.cargo (clave, nombre, familia, nivel, sinonimos, activo, visto_hasta, reemplazado_por, nota)
  values (org.clave_cargo_libre(v_nombre), v_nombre, nullif(btrim(p_familia), ''), nullif(btrim(p_nivel), '')::smallint,
          coalesce(p_sinonimos, '{}'), false, p_visto_hasta, p_reemplazado_por, nullif(btrim(p_nota), ''))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function org.crear_cargo_historico(text, text, text, text[], date, uuid, text) from public, anon, authenticated;
