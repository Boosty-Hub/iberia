-- PEN-15515, Fase 2 · Etapa 0 (3-dic-2026): el gasto de cada vuelta de un turno del asistente.
--
-- Hasta hoy solo se anotaba el total por turno, y no se podía saber cuántas vueltas son exploración, cuánto pesa el
-- razonamiento ni dónde empieza a crecer el contexto de un turno de Excel. Una fila por llamada al proveedor:
--  · solo cifras, nunca contenido (ni texto, ni código, ni nombres de archivo);
--  · la escribe el ejecutor con la clave de servicio; ninguna sesión la lee ni la escribe (sin políticas);
--  · se guarda 90 días (`asistente.purgar_vueltas()`, con pg_cron si existe).
-- `iteraciones` es el `usage.iterations` crudo de Anthropic (un paso por muestreo dentro de la llamada, y los de
-- compactación), que es de donde sale el costo cuando viene.

create table if not exists asistente.turno_vuelta (
  id               bigint generated always as identity primary key,
  turno_id         uuid not null references asistente.turno (id) on delete cascade,
  tramo            integer not null default 0,
  n                integer not null,
  modelo           text not null,
  parada           text,
  entrada          integer not null default 0,
  cache_lee        integer not null default 0,
  cache_escribe_5m integer not null default 0,
  cache_escribe_1h integer not null default 0,
  salida           integer not null default 0,
  razonamiento     integer,
  codigo           integer not null default 0,
  busquedas        integer not null default 0,
  pasos            integer not null default 1,
  compactaciones   integer not null default 0,
  iteraciones      jsonb,
  ms               integer,
  costo_usd        numeric(12, 5) not null default 0,
  cortada          boolean not null default false,
  creado_en        timestamptz not null default now()
);
create index if not exists turno_vuelta_turno_idx on asistente.turno_vuelta (turno_id, tramo, n);
create index if not exists turno_vuelta_fecha_idx on asistente.turno_vuelta (creado_en);
alter table asistente.turno_vuelta enable row level security;
revoke all on asistente.turno_vuelta from public, anon, authenticated;
grant select, insert, delete on asistente.turno_vuelta to service_role;

create or replace function asistente.purgar_vueltas()
returns integer
language sql security definer set search_path = asistente, public as $$
  with b as (delete from asistente.turno_vuelta where creado_en < now() - interval '90 days' returning 1)
  select count(*)::integer from b
$$;
revoke all on function asistente.purgar_vueltas() from public, anon, authenticated;
grant execute on function asistente.purgar_vueltas() to service_role;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('asistente-purgar-vueltas', '20 4 * * *', 'select asistente.purgar_vueltas()');
  end if;
end $$;
