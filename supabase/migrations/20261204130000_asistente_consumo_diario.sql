-- =============================================================================
-- Asistente de IA: el consumo de una persona, día por día, en el mes
-- =============================================================================
--
-- Pedido de Gabriel (4-dic-2026): en Administración › Asistente de IA ›
-- Resumen, tocar a una persona de «Consumo del mes por persona» y ver su gasto
-- día a día, el acumulado del mes y hasta dónde llegó contra sus topes.
--
-- Solo cifras (turnos, fallidos, programados, dólares): nunca el contenido de
-- un chat ni su título («Lo que nadie lee»). Corre como su dueña, pide la
-- casilla `sistema:asistente-admin` · ver adentro (como las métricas
-- `asistente_*`) y lee los topes de la política efectiva de hoy
-- (`asistente.politica_de`). El gasto es el que cuenta contra los topes:
-- lo cobrado más lo reservado por un turno en curso.
-- =============================================================================

create or replace function asistente.consumo_diario(p_perfil uuid, p_mes date default null)
returns jsonb
language plpgsql stable security definer set search_path = asistente, public as $$
declare
  v_hoy date := (now() at time zone 'America/Caracas')::date;
  v_mes date := date_trunc('month', coalesce(p_mes, v_hoy))::date;
  v_fin date;
  v_pol jsonb;
  v_dias jsonb;
begin
  if not public.puede('sistema:asistente-admin', 'ver') then
    raise exception 'Sin permiso para ver el consumo del asistente' using errcode = 'insufficient_privilege';
  end if;
  if p_perfil is null then return null; end if;
  v_pol := asistente.politica_de(p_perfil);
  if v_pol is null then return null; end if;
  -- Un mes pasado, completo; el de hoy, hasta hoy; uno futuro, sin días.
  v_fin := least((v_mes + interval '1 month')::date - 1, v_hoy);

  with t as (
    select (creado_en at time zone 'America/Caracas')::date as dia,
           count(*) as turnos,
           count(*) filter (where estado = 'fallido') as fallidos,
           count(*) filter (where corrida_id is not null) as programados,
           sum(costo_usd) as cobrado,
           sum(reserva_usd) as en_curso
      from asistente.turno
     where solicitante = p_perfil
       and creado_en >= v_mes::timestamp at time zone 'America/Caracas'
       and creado_en < (v_fin + 1)::timestamp at time zone 'America/Caracas'
     group by 1
  ), d as (
    select g::date as dia,
           coalesce(t.turnos, 0) as turnos,
           coalesce(t.fallidos, 0) as fallidos,
           coalesce(t.programados, 0) as programados,
           coalesce(t.cobrado, 0) + coalesce(t.en_curso, 0) as gasto,
           coalesce(t.en_curso, 0) as en_curso
      from generate_series(v_mes::timestamp, v_fin::timestamp, interval '1 day') g
      left join t on t.dia = g::date
  ), a as (
    select d.*, sum(d.gasto) over (order by d.dia) as acumulado from d
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'dia', to_char(a.dia, 'YYYY-MM-DD'),
           'turnos', a.turnos,
           'fallidos', a.fallidos,
           'programados', a.programados,
           'gasto_usd', round(a.gasto, 4),
           'en_curso_usd', round(a.en_curso, 4),
           'acumulado_usd', round(a.acumulado, 4)) order by a.dia), '[]'::jsonb)
    into v_dias
    from a;

  return jsonb_build_object(
    'mes', to_char(v_mes, 'YYYY-MM'),
    'hoy', to_char(v_hoy, 'YYYY-MM-DD'),
    'tope_diario_usd', (v_pol ->> 'tope_diario_usd')::numeric,
    'tope_mensual_usd', (v_pol ->> 'tope_mensual_usd')::numeric,
    'ventanas_por_dia', (v_pol ->> 'ventanas_por_dia')::integer,
    'dias', v_dias);
end;
$$;
revoke all on function asistente.consumo_diario(uuid, date) from public, anon;
grant execute on function asistente.consumo_diario(uuid, date) to authenticated;
