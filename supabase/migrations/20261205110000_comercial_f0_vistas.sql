-- Comercial · F0: las vistas de las pantallas y las cifras del registro (5-dic-2026).
--
-- Vistas con `security_invoker = on`: la RLS de `20261205100000_comercial_f0_modelo.sql` se evalúa con quien mira (el
-- asesor ve sus zonas; Comercial, todo). Las cifras son `ui.m_*` del registro de métricas, con la puerta explícita
-- (`sistema:comercial` o `sistema:comercial-config` · ver): cuentan todo el país.

-- ── Vistas ─────────────────────────────────────────────────────────────────

create or replace view comercial.v_clientes with (security_invoker = on) as
select c.id, c.an8, c.nombre, c.rif, c.ciudad, c.estado_geo, c.canal, cat.etiqueta as canal_nombre, c.clase,
       c.condicion_pago, c.plazo_dias, c.lista_precio, c.activo, c.origen,
       coalesce(p.puntos, 0) as puntos, coalesce(p.ubicados, 0) as puntos_ubicados,
       case when coalesce(p.puntos, 0) = 0 then 'sin_puntos'
            when p.ubicados = p.puntos then 'completa'
            when p.ubicados = 0 then 'sin_ubicar' else 'parcial' end as ubicacion,
       coalesce(k.contactos, 0) as contactos, coalesce(k.con_portal, 0) as contactos_portal,
       z.zonas,
       ui.plano(concat_ws(' ', c.nombre, c.rif, c.an8::text, c.ciudad, z.zonas)) as busqueda
  from nucleo.cliente c
  left join control.catalogo cat on cat.tipo = 'canal_cliente' and cat.clave = c.canal
  left join lateral (
    select count(*) filter (where pv.activo) as puntos,
           count(*) filter (where pv.activo and pv.geo_estado = 'verificada') as ubicados
      from nucleo.punto_venta pv where pv.cliente_id = c.id) p on true
  left join lateral (
    select count(*) filter (where kk.activo) as contactos, count(*) filter (where kk.activo and kk.acceso_portal) as con_portal
      from nucleo.cliente_contacto kk where kk.cliente_id = c.id) k on true
  left join lateral (
    select string_agg(distinct n.codigo, ', ' order by n.codigo) as zonas
      from comercial.ruta_cliente r
      join nucleo.punto_venta pv on pv.id = r.punto_venta_id
      join comercial.nodo_venta n on n.id = r.zona_id
     where pv.cliente_id = c.id and r.vigencia @> current_date) z on true;

create or replace view comercial.v_puntos_venta with (security_invoker = on) as
select pv.id, pv.cliente_id, c.nombre as cliente, c.an8, pv.an8_envio, pv.nombre, pv.direccion, pv.ciudad, pv.estado_geo,
       pv.lat, pv.lng, pv.geo_estado, pv.geo_fuente, pv.geo_confianza, pv.geo_verificada_en, pv.activo, pv.origen,
       c.canal, c.clase, r.zona_id, n.codigo as zona, r.dia_semana, r.frecuencia,
       ui.plano(concat_ws(' ', pv.nombre, c.nombre, pv.direccion, pv.ciudad, n.codigo)) as busqueda
  from nucleo.punto_venta pv
  join nucleo.cliente c on c.id = pv.cliente_id
  left join lateral (
    select rc.zona_id, rc.dia_semana, rc.frecuencia from comercial.ruta_cliente rc
     where rc.punto_venta_id = pv.id and rc.vigencia @> current_date order by rc.creado_en limit 1) r on true
  left join comercial.nodo_venta n on n.id = r.zona_id;

create or replace view comercial.v_estructura with (security_invoker = on) as
select n.id, n.tipo, n.codigo, n.nombre, n.modalidad, n.padre_id, p.codigo as padre_codigo, p.nombre as padre_nombre,
       coalesce(d.codigo, case when n.tipo = 'distrito' then n.codigo end) as distrito,
       coalesce(rg.codigo, case when n.tipo = 'region' then n.codigo end, case when n.tipo = 'distrito' then p.codigo end) as region,
       lower(n.vigencia) as desde, upper(n.vigencia) as hasta,
       (n.vigencia @> current_date) as vigente,
       a.responsable, a.responsable_rol,
       coalesce(rt.puntos, 0) as puntos,
       ui.plano(concat_ws(' ', n.codigo, n.nombre, a.responsable)) as busqueda
  from comercial.nodo_venta n
  left join comercial.nodo_venta p on p.id = n.padre_id
  left join comercial.nodo_venta d on n.tipo = 'zona' and d.id = n.padre_id
  left join comercial.nodo_venta rg on n.tipo = 'zona' and rg.id = d.padre_id
  left join lateral (
    select string_agg(e.nombre_completo, ', ' order by e.nombre_completo) as responsable, min(asg.rol) as responsable_rol
      from comercial.asignacion asg join public.empleados e on e.id = asg.empleado_id
     where asg.nodo_id = n.id and asg.vigencia @> current_date
       and asg.rol in ('asesor', 'gerente_territorio', 'gerente_region')) a on true
  left join lateral (
    select count(distinct rc.punto_venta_id) as puntos
      from comercial.ruta_cliente rc
      join comercial.nodo_venta z on z.id = rc.zona_id
     where rc.vigencia @> current_date
       and (z.id = n.id or z.padre_id = n.id or exists (select 1 from comercial.nodo_venta dd where dd.id = z.padre_id and dd.padre_id = n.id))) rt on true;

create or replace view comercial.v_rutas with (security_invoker = on) as
select r.id, r.zona_id, z.codigo as zona, z.modalidad, r.dia_semana, r.frecuencia, r.semana_ciclo, r.orden,
       r.punto_venta_id, pv.nombre as punto_venta, c.id as cliente_id, c.nombre as cliente, c.an8, c.clase, c.canal,
       pv.geo_estado, lower(r.vigencia) as desde,
       ui.plano(concat_ws(' ', z.codigo, pv.nombre, c.nombre, c.an8::text)) as busqueda
  from comercial.ruta_cliente r
  join comercial.nodo_venta z on z.id = r.zona_id
  join nucleo.punto_venta pv on pv.id = r.punto_venta_id
  join nucleo.cliente c on c.id = pv.cliente_id
 where r.vigencia @> current_date;

create or replace view comercial.v_articulos with (security_invoker = on) as
select a.id, a.itm, a.litm, a.nombre, a.presentacion, a.ean, a.unidad_venta, a.unidad_inventario, a.factor_venta, a.activo,
       a.origen, m.id as marca_id, m.nombre as marca, m.propia, l.id as linea_id, l.nombre as linea,
       ui.plano(concat_ws(' ', a.litm, a.nombre, m.nombre, l.nombre, a.ean)) as busqueda
  from nucleo.articulo a
  left join nucleo.marca m on m.id = a.marca_id
  left join nucleo.linea l on l.id = a.linea_id;

create or replace view comercial.v_visitas with (security_invoker = on) as
select v.id, v.fecha, v.entrada_en, v.salida_en,
       case when v.entrada_en is not null and v.salida_en is not null
            then round(extract(epoch from v.salida_en - v.entrada_en) / 60)::int end as minutos,
       v.resultado, mo.etiqueta as motivo, v.en_frecuencia, v.distancia_m, v.origen,
       pv.id as punto_venta_id, pv.nombre as punto_venta, c.nombre as cliente, c.canal, c.clase,
       z.codigo as zona, e.nombre_completo as asesor,
       an.tienda_perfecta, an.share_propio, an.indice_precio, an.obligatorios, an.presentes,
       ui.plano(concat_ws(' ', pv.nombre, c.nombre, z.codigo, e.nombre_completo)) as busqueda
  from comercial.visita v
  join nucleo.punto_venta pv on pv.id = v.punto_venta_id
  join nucleo.cliente c on c.id = pv.cliente_id
  left join comercial.nodo_venta z on z.id = v.zona_id
  left join public.empleados e on e.id = v.empleado_id
  left join comercial.motivo mo on mo.id = v.motivo_id
  left join comercial.anaquel an on an.visita_id = v.id;

grant select on comercial.v_clientes, comercial.v_puntos_venta, comercial.v_estructura, comercial.v_rutas,
  comercial.v_articulos, comercial.v_visitas to authenticated, service_role;

-- ── Cifras del registro ────────────────────────────────────────────────────

create or replace function privado.exigir_cifras_comerciales()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.puede('sistema:comercial', 'ver') or public.puede('sistema:comercial-config', 'ver')) then
    raise exception 'Sin permiso para ver las cifras comerciales' using errcode = 'insufficient_privilege';
  end if;
end $$;
revoke all on function privado.exigir_cifras_comerciales() from public, anon;
grant execute on function privado.exigir_cifras_comerciales() to authenticated;

create or replace function ui.m_com_clientes_activos(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language plpgsql stable security definer set search_path = ui, public as $$
begin
  perform privado.exigir_cifras_comerciales();
  return query
  select (count(*) filter (where c.activo))::numeric, count(*)::numeric,
         jsonb_build_object('demo', count(*) filter (where c.origen = 'demo'),
                            'sin_canal', count(*) filter (where c.activo and c.canal is null),
                            'sin_clase', count(*) filter (where c.activo and c.clase is null)),
         now()
    from nucleo.cliente c;
end $$;

create or replace function ui.m_com_puntos_ubicados(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language plpgsql stable security definer set search_path = ui, public as $$
begin
  perform privado.exigir_cifras_comerciales();
  return query
  select (count(*) filter (where p.geo_estado = 'verificada'))::numeric, count(*)::numeric,
         jsonb_build_object('propuesta', count(*) filter (where p.geo_estado = 'propuesta'),
                            'revisar', count(*) filter (where p.geo_estado = 'revisar'),
                            'sin_ubicar', count(*) filter (where p.geo_estado = 'sin_ubicar')),
         now()
    from nucleo.punto_venta p where p.activo;
end $$;

create or replace function ui.m_com_puntos_en_ruta(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language plpgsql stable security definer set search_path = ui, public as $$
begin
  perform privado.exigir_cifras_comerciales();
  return query
  select (count(*) filter (where exists (select 1 from comercial.ruta_cliente r
                                          where r.punto_venta_id = p.id and r.vigencia @> current_date)))::numeric,
         count(*)::numeric, '{}'::jsonb, now()
    from nucleo.punto_venta p where p.activo;
end $$;

create or replace function ui.m_com_zonas_con_asesor(p_al date default null, p_escenario uuid default null)
returns table (valor numeric, total numeric, detalle jsonb, calculado_en timestamptz)
language plpgsql stable security definer set search_path = ui, public as $$
begin
  perform privado.exigir_cifras_comerciales();
  return query
  select (count(*) filter (where exists (select 1 from comercial.asignacion a
                                          where a.nodo_id = n.id and a.rol = 'asesor' and a.vigencia @> current_date)))::numeric,
         count(*)::numeric,
         jsonb_build_object('maletin', count(*) filter (where n.modalidad = 'maletin'),
                            'distribuidor', count(*) filter (where n.modalidad = 'distribuidor'),
                            'entrega_directa', count(*) filter (where n.modalidad = 'entrega_directa')),
         now()
    from comercial.nodo_venta n where n.tipo = 'zona' and n.vigencia @> current_date;
end $$;

revoke all on function ui.m_com_clientes_activos(date, uuid), ui.m_com_puntos_ubicados(date, uuid),
  ui.m_com_puntos_en_ruta(date, uuid), ui.m_com_zonas_con_asesor(date, uuid) from public, anon;
grant execute on function ui.m_com_clientes_activos(date, uuid), ui.m_com_puntos_ubicados(date, uuid),
  ui.m_com_puntos_en_ruta(date, uuid), ui.m_com_zonas_con_asesor(date, uuid) to authenticated;

insert into ui.metrica (clave, nombre, definicion, unidad, modulo, recurso, accion, dueno, fuente, consulta, href, con_fecha, con_escenario, orden) values
  ('com_clientes_activos', 'Clientes activos',
   'Clientes (número de dirección de JD que compra) marcados activos en el maestro. El total cuenta también los inactivos; en el detalle, cuántos son de demostración y cuántos activos no tienen todavía canal (K-01) o clase (K-24). Es el estado de hoy: no depende de «Datos al».',
   'clientes', 'COM-CLI', 'sistema:comercial', 'ver', 'Director de Comercialización', 'Maestro de clientes (espejo de JD + campos propios de Comercial)',
   'ui.m_com_clientes_activos', '/sistema/comercial/clientes', false, false, 80),
  ('com_puntos_ubicados', 'Puntos de venta ubicados',
   'Puntos de venta activos con la ubicación verificada por una persona o por el GPS de una visita, sobre todos los puntos de venta activos. La meta de F0 es 95 %. Lo propuesto por el geocodificador o la IA todavía no cuenta: va en el detalle junto con lo que hay que revisar y lo que no tiene ubicación.',
   'puntos de venta', 'COM-CLI', 'sistema:comercial', 'ver', 'Director de Comercialización', 'Puntos de venta (ubicación propia de la plataforma)',
   'ui.m_com_puntos_ubicados', '/sistema/comercial/clientes/ubicacion', false, false, 81),
  ('com_puntos_en_ruta', 'Puntos de venta en ruta',
   'Puntos de venta activos que hoy tienen una ruta vigente (zona, día de la semana y frecuencia), sobre todos los puntos de venta activos. Un punto de venta sin ruta no le aparece a ningún asesor.',
   'puntos de venta', 'COM-CLI', 'sistema:comercial', 'ver', 'Gerente Nacional de Ventas', 'Rutas de visita',
   'ui.m_com_puntos_en_ruta', '/sistema/comercial/clientes/rutas', false, false, 82),
  ('com_zonas_con_asesor', 'Zonas con asesor',
   'Zonas vigentes de la estructura de venta con un asesor asignado hoy, sobre todas las zonas vigentes. En el detalle, cuántas zonas hay de cada modalidad (maletín, distribuidores, entrega directa).',
   'zonas', 'COM-CLI', 'sistema:comercial', 'ver', 'Director de Comercialización', 'Estructura de venta (K-02) y asignaciones',
   'ui.m_com_zonas_con_asesor', '/sistema/comercial/clientes/estructura', false, false, 83)
on conflict (clave) do update set nombre = excluded.nombre, definicion = excluded.definicion, href = excluded.href,
  fuente = excluded.fuente, dueno = excluded.dueno, actualizado_en = now();
