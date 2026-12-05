-- Comercial · F0 «Cimientos de datos» (5-dic-2026, plan por fases de Comercial, fase F0).
--
-- El modelo donde va a vivir lo comercial antes de que llegue el espejo de JD:
--   · `nucleo` (canónico, plan cap. 03 §8): marca → línea → artículo, cliente, punto de venta y contactos. Cada fila une lo
--     que JD tiene (llave AN8 / ITM, nombre, dirección…) con lo que JD no tiene (canal, clase, ubicación verificada,
--     contactos con acceso al portal). **Un campo de JD manda JD**: las sesiones solo pueden escribir las columnas propias
--     (privilegio por columna); lo de JD lo escribe el proceso del espejo con la clave de servicio.
--   · `comercial` (trabajo): la estructura de venta con vigencia (región → distrito → zona, con su modalidad: maletín,
--     distribuidores, entrega directa), quién atiende cada zona, la ruta de cada punto de venta por día y frecuencia, los
--     catálogos nuevos de la ejecución en el punto de venta (K-21 portafolio y metas del anaquel, K-22 competencia,
--     K-23 motivos de visita, K-24 frecuencia por clase) y la visita con su anaquel.
--
-- Nada de datos del cliente aquí: las marcas, líneas, zonas y clientes se cargan con
-- `scripts/plataforma/comercial/sembrar-comercial.mjs` desde `plataforma/semillas/comercial.json` (fuera de git), o con
-- `--demo` (ficticios, marcados «(demo)») en el proyecto de pruebas.
--
-- Permisos (casillas nuevas de `lib/permisos.ts`):
--   · `sistema:comercial`        ver: todo lo comercial, sin límite de territorio · editar: campos propios del cliente,
--                                contactos, ubicación y rutas.
--   · `sistema:comercial-config` ver/editar: estructura de venta, asignaciones y catálogos K-21..K-24. Es sensible
--                                (la estructura define el alcance por territorio): ⚠️ antes de producción pasa al
--                                pipeline de cambios con aprobación (PENDIENTES).
--   · `sistema:comercial-campo`  ver: la cartera de las zonas propias (o de las que cuelgan de mi distrito o región) ·
--                                crear: registrar visitas y anaquel en ellas.

create schema if not exists comercial;
grant usage on schema comercial to authenticated, service_role;
comment on schema comercial is 'Trabajo del dominio Comercial (plan cap. 06): estructura de venta, rutas, catálogos de la ejecución en el punto de venta, visitas y anaquel.';

-- ── 1 · Catálogo canónico de productos (nucleo) ────────────────────────────

create table if not exists nucleo.marca (
  id        uuid primary key default gen_random_uuid(),
  clave     text not null unique check (clave ~ '^[a-z0-9_]+$'),
  nombre    text not null,
  propia    boolean not null default true,
  orden     int not null default 100,
  activo    boolean not null default true,
  creado_en timestamptz not null default now()
);
comment on table nucleo.marca is 'Marcas del catálogo (primer nivel de marca → línea → SKU). propia = false para «Otras marcas» (reventa).';

create table if not exists nucleo.linea (
  id        uuid primary key default gen_random_uuid(),
  marca_id  uuid not null references nucleo.marca (id),
  clave     text not null check (clave ~ '^[a-z0-9_]+$'),
  nombre    text not null,
  orden     int not null default 100,
  activo    boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (marca_id, clave)
);
comment on table nucleo.linea is 'Líneas de producto dentro de cada marca (segundo nivel del catálogo, como se vende en la calle).';

create table if not exists nucleo.articulo (
  id                uuid primary key default gen_random_uuid(),
  -- De JD (los escribe el espejo):
  itm               bigint unique,                 -- número corto
  litm              text unique,                   -- número largo, el que se ve
  nombre            text not null,
  unidad_venta      text not null default 'CJ',    -- unidad en que se vende (caja)
  unidad_inventario text not null default 'DO',    -- unidad del inventario (docena)
  factor_venta      numeric(12, 4) check (factor_venta > 0), -- unidades de inventario por unidad de venta
  activo            boolean not null default true,
  jde_actualizado_en timestamptz,
  -- Propios de la plataforma:
  marca_id          uuid references nucleo.marca (id),
  linea_id          uuid references nucleo.linea (id),
  presentacion      text,                          -- «12 x 90 g»
  ean               text,
  imagen_ruta       text,
  vida_util_dias    int check (vida_util_dias > 0),
  origen            text not null default 'jde' check (origen in ('jde', 'xsale', 'plataforma', 'demo')),
  creado_en         timestamptz not null default now()
);
create index if not exists articulo_linea on nucleo.articulo (linea_id);
comment on table nucleo.articulo is 'Artículo (SKU). itm/litm, nombre, unidades y estado vienen de JD y los escribe el espejo; marca, línea, presentación, EAN e imagen son propios.';

-- ── 2 · Cliente, punto de venta y contactos (nucleo) ───────────────────────

create table if not exists nucleo.cliente (
  id              uuid primary key default gen_random_uuid(),
  -- De JD:
  an8             bigint unique,                   -- número de dirección (sold-to)
  nombre          text not null,
  rif             text,
  direccion       text,
  ciudad          text,
  estado_geo      text,                            -- estado del país
  condicion_pago  text check (condicion_pago in ('contado', 'credito')),
  plazo_dias      int check (plazo_dias >= 0),
  lista_precio    text,
  padre_id        uuid references nucleo.cliente (id), -- cadena (padre-hijo)
  activo          boolean not null default true,
  jde_actualizado_en timestamptz,
  -- Propios:
  canal           text,                            -- K-01
  canal_cat       text generated always as ('canal_cliente') stored,
  clase           text check (clase in ('A', 'B', 'C', 'D')), -- K-24
  nota            text,
  origen          text not null default 'jde' check (origen in ('jde', 'xsale', 'plataforma', 'demo')),
  creado_en       timestamptz not null default now(),
  foreign key (canal_cat, canal) references control.catalogo (tipo, clave)
);
create index if not exists cliente_padre on nucleo.cliente (padre_id);
comment on table nucleo.cliente is 'Cliente (AN8 sold-to). Lo de JD lo escribe el espejo; canal (K-01), clase (K-24) y nota son propios de Comercial.';

create table if not exists nucleo.punto_venta (
  id              uuid primary key default gen_random_uuid(),
  cliente_id      uuid not null references nucleo.cliente (id),
  -- De JD:
  an8_envio       bigint unique,                   -- ship-to
  nombre          text not null,
  direccion       text,
  ciudad          text,
  estado_geo      text,
  activo          boolean not null default true,
  jde_actualizado_en timestamptz,
  -- Propios:
  lat             double precision check (lat between -90 and 90),
  lng             double precision check (lng between -180 and 180),
  geo_estado      text not null default 'sin_ubicar' check (geo_estado in ('sin_ubicar', 'propuesta', 'verificada', 'revisar')),
  geo_fuente      text check (geo_fuente in ('geocodificador', 'ia', 'asesor', 'gps_visita', 'manual')),
  geo_confianza   numeric(4, 3) check (geo_confianza between 0 and 1),
  geo_verificada_por uuid references public.profiles (id),
  geo_verificada_en  timestamptz,
  horario         text,
  foto_fachada_ruta text,
  origen          text not null default 'jde' check (origen in ('jde', 'xsale', 'plataforma', 'demo')),
  creado_en       timestamptz not null default now(),
  constraint punto_venta_coordenadas check ((lat is null) = (lng is null)),
  constraint punto_venta_verificada check (geo_estado <> 'verificada' or lat is not null)
);
create index if not exists punto_venta_cliente on nucleo.punto_venta (cliente_id);
comment on table nucleo.punto_venta is 'Punto de venta (ship-to) que se visita. La ubicación es propia: propuesta por el geocodificador o la IA, verificada por una persona o por el GPS de la visita.';

create table if not exists nucleo.cliente_contacto (
  id            uuid primary key default gen_random_uuid(),
  cliente_id    uuid not null references nucleo.cliente (id) on delete cascade,
  punto_venta_id uuid references nucleo.punto_venta (id) on delete set null,
  nombre        text not null check (length(btrim(nombre)) >= 2),
  cargo         text,
  telefono      text,
  correo        text,
  whatsapp      boolean not null default false,
  principal     boolean not null default false,
  acceso_portal boolean not null default false,     -- F4: portal de clientes (varios contactos por cliente)
  perfil_id     uuid references public.profiles (id) on delete set null,
  activo        boolean not null default true,
  creado_por    uuid default auth.uid() references public.profiles (id),
  creado_en     timestamptz not null default now()
);
create index if not exists cliente_contacto_cliente on nucleo.cliente_contacto (cliente_id);
create unique index if not exists cliente_contacto_un_principal on nucleo.cliente_contacto (cliente_id) where principal and activo;
comment on table nucleo.cliente_contacto is 'Contactos del cliente (varios por cliente). acceso_portal + perfil_id: quién entra al portal de clientes (F4).';

-- ── 3 · Estructura de venta (K-02), con vigencia ───────────────────────────

create table if not exists comercial.nodo_venta (
  id         uuid primary key default gen_random_uuid(),
  tipo       text not null check (tipo in ('region', 'distrito', 'zona')),
  codigo     text not null check (codigo ~ '^[A-Za-z0-9-]+$'),
  nombre     text not null,
  padre_id   uuid references comercial.nodo_venta (id),
  modalidad  text check (modalidad in ('maletin', 'distribuidor', 'entrega_directa')),
  vigencia   daterange not null default daterange(current_date, null),
  creado_por uuid default auth.uid() references public.profiles (id),
  creado_en  timestamptz not null default now(),
  constraint nodo_venta_modalidad check ((tipo = 'zona') = (modalidad is not null)),
  constraint nodo_venta_padre check ((tipo = 'region') = (padre_id is null)),
  constraint nodo_venta_codigo_unico exclude using gist (codigo with =, vigencia with &&)
);
create index if not exists nodo_venta_padre on comercial.nodo_venta (padre_id);
comment on table comercial.nodo_venta is 'Estructura de venta K-02: región → distrito → zona. La zona dice su modalidad (maletín = preventa, distribuidores, entrega directa). Un código no se repite en vigencias que se solapan.';

-- El padre tiene que ser del nivel de arriba.
create or replace function privado.nodo_venta_jerarquia()
returns trigger language plpgsql set search_path = '' as $$
declare v_tipo_padre text;
begin
  if new.padre_id is null then return new; end if;
  select tipo into v_tipo_padre from comercial.nodo_venta where id = new.padre_id;
  if (new.tipo = 'distrito' and v_tipo_padre is distinct from 'region')
     or (new.tipo = 'zona' and v_tipo_padre is distinct from 'distrito') then
    raise exception 'Una % cuelga de un %, no de un %', new.tipo,
      case new.tipo when 'distrito' then 'región' else 'distrito' end, coalesce(v_tipo_padre, '(nada)');
  end if;
  return new;
end $$;
drop trigger if exists jerarquia on comercial.nodo_venta;
create trigger jerarquia before insert or update on comercial.nodo_venta
  for each row execute function privado.nodo_venta_jerarquia();

-- Quién atiende cada nodo: el asesor su zona; el gerente de territorio su distrito; el gerente de región su región.
create table if not exists comercial.asignacion (
  id          uuid primary key default gen_random_uuid(),
  nodo_id     uuid not null references comercial.nodo_venta (id),
  empleado_id uuid not null references public.empleados (id),
  rol         text not null check (rol in ('asesor', 'supervisor', 'gerente_territorio', 'gerente_region', 'apoyo')),
  vigencia    daterange not null default daterange(current_date, null),
  creado_por  uuid default auth.uid() references public.profiles (id),
  creado_en   timestamptz not null default now(),
  -- Una zona tiene un solo asesor titular a la vez.
  constraint asignacion_un_asesor exclude using gist (nodo_id with =, vigencia with &&) where (rol = 'asesor')
);
create index if not exists asignacion_empleado on comercial.asignacion (empleado_id);
comment on table comercial.asignacion is 'Quién atiende cada nodo de la estructura, con vigencia. Da el alcance por territorio de sistema:comercial-campo.';

-- ── 4 · La ruta: qué punto de venta se visita, qué día y cada cuánto ───────

create table if not exists comercial.ruta_cliente (
  id             uuid primary key default gen_random_uuid(),
  punto_venta_id uuid not null references nucleo.punto_venta (id),
  zona_id        uuid not null references comercial.nodo_venta (id),
  dia_semana     smallint not null check (dia_semana between 1 and 7), -- 1 = lunes
  frecuencia     text not null default 'semanal' check (frecuencia in ('semanal', 'quincenal', 'mensual', 'televenta')),
  semana_ciclo   smallint check (semana_ciclo between 1 and 4),         -- quincenal: 1|2 · mensual: 1..4
  orden          int,
  vigencia       daterange not null default daterange(current_date, null),
  origen         text not null default 'plataforma' check (origen in ('jde', 'xsale', 'plataforma', 'demo')),
  creado_por     uuid default auth.uid() references public.profiles (id),
  creado_en      timestamptz not null default now(),
  constraint ruta_cliente_ciclo check (
    (frecuencia in ('semanal', 'televenta') and semana_ciclo is null)
    or (frecuencia = 'quincenal' and semana_ciclo between 1 and 2)
    or (frecuencia = 'mensual' and semana_ciclo between 1 and 4)),
  -- Un punto de venta tiene una sola ruta vigente por zona a la vez.
  constraint ruta_cliente_una exclude using gist (punto_venta_id with =, zona_id with =, vigencia with &&)
);
create index if not exists ruta_cliente_zona on comercial.ruta_cliente (zona_id, dia_semana);
comment on table comercial.ruta_cliente is 'Ruta de visita: punto de venta × zona × día de la semana × frecuencia, con vigencia. De aquí sale «Lista de clientes por día» y «Cambio de día».';

-- La zona tiene que ser zona.
create or replace function privado.ruta_es_zona()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from comercial.nodo_venta where id = new.zona_id and tipo = 'zona') then
    raise exception 'La ruta va en una zona, no en una región ni en un distrito';
  end if;
  return new;
end $$;
drop trigger if exists es_zona on comercial.ruta_cliente;
create trigger es_zona before insert or update on comercial.ruta_cliente
  for each row execute function privado.ruta_es_zona();

-- ── 5 · Catálogos de la ejecución en el punto de venta (K-21..K-24) ────────

-- K-23 Motivos de visita (no visita · no venta · no pago · no inventario).
create table if not exists comercial.motivo (
  id        uuid primary key default gen_random_uuid(),
  familia   text not null check (familia in ('no_visita', 'no_venta', 'no_pago', 'no_inventario', 'ausencia_anaquel')),
  clave     text not null check (clave ~ '^[a-z0-9_]+$'),
  etiqueta  text not null,
  orden     int not null default 100,
  activo    boolean not null default true,
  unique (familia, clave)
);
comment on table comercial.motivo is 'K-23: por qué no hubo visita, venta, cobro o inventario, y por qué falta un SKU en el anaquel. Las claves que usa un registro no se borran: se desactivan.';

-- K-24 Frecuencia por clase de cliente (a calibrar).
create table if not exists comercial.frecuencia_clase (
  id          uuid primary key default gen_random_uuid(),
  clase       text not null check (clase in ('A', 'B', 'C', 'D')),
  canal       text,                                       -- null = todos los canales
  frecuencia  text not null check (frecuencia in ('semanal', 'quincenal', 'mensual', 'televenta')),
  vigencia    daterange not null default daterange(current_date, null),
  por_confirmar boolean not null default true,
  constraint frecuencia_clase_una exclude using gist (clase with =, coalesce(canal, '') with =, vigencia with &&)
);
comment on table comercial.frecuencia_clase is 'K-24: frecuencia de visita según la clase (y opcionalmente el canal) del cliente. por_confirmar hasta que Comercialización la calibre.';

-- K-22 Competencia.
create table if not exists comercial.articulo_competencia (
  id           uuid primary key default gen_random_uuid(),
  fabricante   text not null,
  marca        text not null,
  nombre       text not null,
  presentacion text,
  ean          text,
  linea_id     uuid references nucleo.linea (id),          -- la línea propia con la que compite
  equivalente_id uuid references nucleo.articulo (id),     -- el SKU propio equivalente (índice de precio)
  foto_ruta    text,
  activo       boolean not null default true,
  creado_por   uuid default auth.uid() references public.profiles (id),
  creado_en    timestamptz not null default now()
);
create index if not exists articulo_competencia_linea on comercial.articulo_competencia (linea_id);
comment on table comercial.articulo_competencia is 'K-22: artículos de la competencia que se miden en el anaquel, con la línea propia con la que compiten y el SKU equivalente para el índice de precio.';

-- K-21 Picture of success: qué SKU es obligatorio por canal y clase, y la meta de espacio por línea.
create table if not exists comercial.portafolio (
  id          uuid primary key default gen_random_uuid(),
  canal       text not null,
  clase       text check (clase in ('A', 'B', 'C', 'D')),     -- null = todas las clases del canal
  articulo_id uuid not null references nucleo.articulo (id),
  vigencia    daterange not null default daterange(current_date, null),
  constraint portafolio_uno exclude using gist (canal with =, coalesce(clase, '') with =, articulo_id with =, vigencia with &&)
);
comment on table comercial.portafolio is 'K-21: SKU obligatorios del anaquel por canal y clase («picture of success»).';

create table if not exists comercial.meta_anaquel (
  id          uuid primary key default gen_random_uuid(),
  canal       text not null,
  clase       text check (clase in ('A', 'B', 'C', 'D')),
  linea_id    uuid not null references nucleo.linea (id),
  meta_share  numeric(5, 2) not null check (meta_share between 0 and 100),  -- % de frentes de la línea
  nivel_objetivo text check (nivel_objetivo in ('ojos', 'manos', 'agacharse', 'estirarse')),
  vigencia    daterange not null default daterange(current_date, null),
  constraint meta_anaquel_una exclude using gist (canal with =, coalesce(clase, '') with =, linea_id with =, vigencia with &&)
);
comment on table comercial.meta_anaquel is 'K-21: meta de share of shelf (frentes propios ÷ frentes de la categoría) y nivel objetivo por canal, clase y línea.';

-- Pesos del índice de tienda perfecta (suman 100 en cada vigencia; los valida privado.pesos_tienda_suman).
create table if not exists comercial.peso_tienda_perfecta (
  id          uuid primary key default gen_random_uuid(),
  componente  text not null check (componente in ('disponibilidad', 'share', 'precio', 'ubicacion', 'material', 'frescura')),
  peso        numeric(5, 2) not null check (peso between 0 and 100),
  vigencia    daterange not null default daterange(current_date, null),
  por_confirmar boolean not null default true,
  constraint peso_tienda_uno exclude using gist (componente with =, vigencia with &&)
);
comment on table comercial.peso_tienda_perfecta is 'Pesos del índice de tienda perfecta. Arrancan como propuesta (35/20/20/10/10/5) y se calibran con 4 semanas del piloto.';

create or replace function privado.pesos_tienda_suman(p_fecha date default current_date)
returns numeric language sql stable set search_path = '' as $$
  select coalesce(sum(peso), 0) from comercial.peso_tienda_perfecta where vigencia @> p_fecha;
$$;

-- ── 6 · La visita y el anaquel ─────────────────────────────────────────────

create table if not exists comercial.visita (
  id             uuid primary key,                 -- lo genera el teléfono: reintentar no duplica
  punto_venta_id uuid not null references nucleo.punto_venta (id),
  empleado_id    uuid not null references public.empleados (id),
  zona_id        uuid references comercial.nodo_venta (id),
  fecha          date not null,
  entrada_en     timestamptz,
  salida_en      timestamptz,
  lat            double precision,
  lng            double precision,
  distancia_m    int check (distancia_m >= 0),    -- a la ubicación verificada (geocerca: marca, no bloquea)
  en_frecuencia  boolean,                          -- la visita tocaba según su ruta
  resultado      text not null default 'visitado' check (resultado in ('visitado', 'no_visitado')),
  motivo_id      uuid references comercial.motivo (id),
  nota           text,
  dispositivo    text,
  origen         text not null default 'app' check (origen in ('app', 'admin', 'xsale', 'demo')),
  creado_por     uuid default auth.uid() references public.profiles (id),
  creado_en      timestamptz not null default now(),
  constraint visita_salida check (salida_en is null or entrada_en is null or salida_en >= entrada_en),
  constraint visita_motivo check (resultado = 'visitado' or motivo_id is not null)
);
create index if not exists visita_punto on comercial.visita (punto_venta_id, fecha desc);
create index if not exists visita_empleado on comercial.visita (empleado_id, fecha desc);
comment on table comercial.visita is 'Visita al punto de venta, con hora y lugar (sin rastreo continuo). El id lo genera el teléfono (idempotencia sin señal).';

create table if not exists comercial.anaquel (
  id               uuid primary key default gen_random_uuid(),
  visita_id        uuid not null unique references comercial.visita (id) on delete cascade,
  tienda_perfecta  numeric(5, 2) check (tienda_perfecta between 0 and 100),
  share_propio     numeric(5, 2) check (share_propio between 0 and 100),
  indice_precio    numeric(6, 2) check (indice_precio > 0),    -- propio ÷ competidor × 100 (> 100 = más caro)
  obligatorios     int,                                        -- SKU obligatorios del portafolio
  presentes        int,
  tasa_bcv         numeric(16, 4),                             -- la del día, para el precio de referencia en USD
  fecha_tasa       date,
  calculado_en     timestamptz,
  version_pesos    date,                                       -- vigencia de los pesos que usó el índice
  creado_en        timestamptz not null default now()
);
comment on table comercial.anaquel is 'Store check de una visita: los índices se calculan con los catálogos vigentes ese día y se guardan con la tasa y la versión de los pesos que usaron.';

create table if not exists comercial.anaquel_linea (
  id               uuid primary key default gen_random_uuid(),
  anaquel_id       uuid not null references comercial.anaquel (id) on delete cascade,
  articulo_id      uuid references nucleo.articulo (id),
  competencia_id   uuid references comercial.articulo_competencia (id),
  obligatorio      boolean not null default false,
  presente         boolean not null,
  motivo_ausencia_id uuid references comercial.motivo (id),
  frentes          int check (frentes >= 0),
  nivel            text check (nivel in ('ojos', 'manos', 'agacharse', 'estirarse')),
  precio_bs        numeric(16, 2) check (precio_bs >= 0),
  precio_usd       numeric(12, 2) check (precio_usd >= 0),
  pmvp_bs          numeric(16, 2) check (pmvp_bs >= 0),        -- precio máximo de venta al público marcado en el empaque
  hablador         text check (hablador in ('correcto', 'incorrecto', 'falta')),
  vence_en         date,
  danado           boolean not null default false,
  en_deposito      boolean,
  origen_dato      text not null default 'asesor' check (origen_dato in ('asesor', 'ia', 'ia_confirmado')),
  constraint anaquel_linea_que check ((articulo_id is null) <> (competencia_id is null)),
  constraint anaquel_linea_ausencia check (presente or frentes is null or frentes = 0)
);
create index if not exists anaquel_linea_anaquel on comercial.anaquel_linea (anaquel_id);
comment on table comercial.anaquel_linea is 'Una fila por SKU propio o de la competencia medido: presencia, frentes, nivel, precio en Bs (Sundde), PMVP, hablador y vencimiento.';

create table if not exists comercial.anaquel_foto (
  id          uuid primary key,                    -- la genera el teléfono
  anaquel_id  uuid not null references comercial.anaquel (id) on delete cascade,
  ruta        text not null,                       -- bucket privado, por cliente y visita
  tramo       int not null default 1,
  tomada_en   timestamptz not null,
  lat         double precision,
  lng         double precision,
  dispositivo text,
  huella      text,                                -- SHA-256: detecta la misma foto en dos visitas
  en_vivo     boolean not null default true,       -- cámara, no galería
  creado_en   timestamptz not null default now()
);
create index if not exists anaquel_foto_huella on comercial.anaquel_foto (huella);
comment on table comercial.anaquel_foto is 'Fotos del anaquel por tramo, con sello de hora, lugar y dispositivo y su huella para detectar duplicados.';

-- ── 7 · El alcance por territorio ──────────────────────────────────────────

-- Las zonas que me tocan hoy: las asignadas a mí y las que cuelgan de un distrito o región asignados a mí.
create or replace function privado.mis_zonas(p_fecha date default current_date)
returns setof uuid language sql stable security definer set search_path = '' as $$
  with recursive mios as (
    select n.id, n.tipo
      from comercial.asignacion a
      join comercial.nodo_venta n on n.id = a.nodo_id and n.vigencia @> p_fecha
     where a.empleado_id = public.mi_empleado() and a.vigencia @> p_fecha
    union
    select h.id, h.tipo
      from comercial.nodo_venta h join mios m on h.padre_id = m.id
     where h.vigencia @> p_fecha
  )
  select id from mios where tipo = 'zona';
$$;
revoke all on function privado.mis_zonas(date) from public, anon;
grant execute on function privado.mis_zonas(date) to authenticated, service_role;

create or replace function privado.veo_punto_venta(p_punto uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from comercial.ruta_cliente r
     where r.punto_venta_id = p_punto and r.vigencia @> current_date
       and r.zona_id in (select privado.mis_zonas()));
$$;
revoke all on function privado.veo_punto_venta(uuid) from public, anon;
grant execute on function privado.veo_punto_venta(uuid) to authenticated, service_role;

create or replace function privado.veo_cliente(p_cliente uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from comercial.ruta_cliente r
      join nucleo.punto_venta p on p.id = r.punto_venta_id
     where p.cliente_id = p_cliente and r.vigencia @> current_date
       and r.zona_id in (select privado.mis_zonas()));
$$;
revoke all on function privado.veo_cliente(uuid) from public, anon;
grant execute on function privado.veo_cliente(uuid) to authenticated, service_role;

-- ── 8 · RLS ────────────────────────────────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array[
    'nucleo.marca', 'nucleo.linea', 'nucleo.articulo', 'nucleo.cliente', 'nucleo.punto_venta', 'nucleo.cliente_contacto',
    'comercial.nodo_venta', 'comercial.asignacion', 'comercial.ruta_cliente', 'comercial.motivo',
    'comercial.frecuencia_clase', 'comercial.articulo_competencia', 'comercial.portafolio', 'comercial.meta_anaquel',
    'comercial.peso_tienda_perfecta', 'comercial.visita', 'comercial.anaquel', 'comercial.anaquel_linea',
    'comercial.anaquel_foto']
  loop
    execute format('alter table %s enable row level security', t);
    execute format('grant all on %s to service_role', t);
    execute format('grant select on %s to authenticated', t);
    execute format('drop trigger if exists auditar on %s', t);
    execute format('create trigger auditar after insert or update or delete on %s for each row execute function control.auditar()', t);
  end loop;
end $$;

-- Quién lee lo comercial: cualquiera de las tres casillas (el campo, filtrado por territorio donde aplica).
create or replace function privado.lee_comercial()
returns boolean language sql stable security definer set search_path = public as $$
  select public.puede('sistema:comercial', 'ver') or public.puede('sistema:comercial-config', 'ver')
      or public.puede('sistema:comercial-campo', 'ver');
$$;
revoke all on function privado.lee_comercial() from public, anon;
grant execute on function privado.lee_comercial() to authenticated;

-- Catálogo de productos y catálogos K-21..K-24: los lee todo lo comercial.
do $$
declare t text;
begin
  foreach t in array array['nucleo.marca', 'nucleo.linea', 'nucleo.articulo', 'comercial.motivo', 'comercial.frecuencia_clase',
                           'comercial.articulo_competencia', 'comercial.portafolio', 'comercial.meta_anaquel',
                           'comercial.peso_tienda_perfecta', 'comercial.nodo_venta']
  loop
    execute format('drop policy if exists "leo comercial" on %s', t);
    execute format('create policy "leo comercial" on %s for select to authenticated using ((select privado.lee_comercial()))', t);
  end loop;
  -- La configuración la escribe sistema:comercial-config (auditada).
  foreach t in array array['comercial.motivo', 'comercial.frecuencia_clase', 'comercial.articulo_competencia',
                           'comercial.portafolio', 'comercial.meta_anaquel', 'comercial.peso_tienda_perfecta',
                           'comercial.nodo_venta', 'comercial.asignacion']
  loop
    execute format('grant insert, update on %s to authenticated', t);
    execute format('drop policy if exists "configuro comercial" on %s', t);
    execute format('drop policy if exists "configuro comercial (cambio)" on %s', t);
    execute format('create policy "configuro comercial" on %s for insert to authenticated with check ((select public.puede(''sistema:comercial-config'', ''editar'')))', t);
    execute format('create policy "configuro comercial (cambio)" on %s for update to authenticated using ((select public.puede(''sistema:comercial-config'', ''editar''))) with check ((select public.puede(''sistema:comercial-config'', ''editar'')))', t);
  end loop;
end $$;

-- Propios del artículo (marca, línea, presentación, EAN, imagen, vida útil): los edita sistema:comercial-config.
grant update (marca_id, linea_id, presentacion, ean, imagen_ruta, vida_util_dias) on nucleo.articulo to authenticated;
drop policy if exists "completo artículos" on nucleo.articulo;
create policy "completo artículos" on nucleo.articulo for update to authenticated
  using ((select public.puede('sistema:comercial-config', 'editar'))) with check ((select public.puede('sistema:comercial-config', 'editar')));

-- Asignaciones: las ve la configuración, Comercial completo y cada quien las suyas.
drop policy if exists "leo asignaciones" on comercial.asignacion;
create policy "leo asignaciones" on comercial.asignacion for select to authenticated using (
  (select public.puede('sistema:comercial', 'ver')) or (select public.puede('sistema:comercial-config', 'ver'))
  or empleado_id = (select public.mi_empleado()));

-- Clientes y puntos de venta: Comercial y configuración todo; el campo, los de sus zonas.
drop policy if exists "leo clientes" on nucleo.cliente;
create policy "leo clientes" on nucleo.cliente for select to authenticated using (
  (select public.puede('sistema:comercial', 'ver')) or (select public.puede('sistema:comercial-config', 'ver'))
  or ((select public.puede('sistema:comercial-campo', 'ver')) and privado.veo_cliente(id)));
drop policy if exists "leo puntos de venta" on nucleo.punto_venta;
create policy "leo puntos de venta" on nucleo.punto_venta for select to authenticated using (
  (select public.puede('sistema:comercial', 'ver')) or (select public.puede('sistema:comercial-config', 'ver'))
  or ((select public.puede('sistema:comercial-campo', 'ver')) and privado.veo_punto_venta(id)));
drop policy if exists "leo rutas" on comercial.ruta_cliente;
create policy "leo rutas" on comercial.ruta_cliente for select to authenticated using (
  (select public.puede('sistema:comercial', 'ver')) or (select public.puede('sistema:comercial-config', 'ver'))
  or ((select public.puede('sistema:comercial-campo', 'ver')) and zona_id in (select privado.mis_zonas())));

-- Lo propio del cliente y del punto de venta lo edita Comercial (editar). Lo de JD, nadie con sesión.
grant update (canal, clase, nota) on nucleo.cliente to authenticated;
drop policy if exists "completo clientes" on nucleo.cliente;
create policy "completo clientes" on nucleo.cliente for update to authenticated
  using ((select public.puede('sistema:comercial', 'editar'))) with check ((select public.puede('sistema:comercial', 'editar')));
grant update (lat, lng, geo_estado, geo_fuente, geo_confianza, geo_verificada_por, geo_verificada_en, horario, foto_fachada_ruta)
  on nucleo.punto_venta to authenticated;
drop policy if exists "ubico puntos de venta" on nucleo.punto_venta;
create policy "ubico puntos de venta" on nucleo.punto_venta for update to authenticated
  using ((select public.puede('sistema:comercial', 'editar'))) with check ((select public.puede('sistema:comercial', 'editar')));

-- Rutas: las edita Comercial (editar).
grant insert, update on comercial.ruta_cliente to authenticated;
drop policy if exists "armo rutas" on comercial.ruta_cliente;
create policy "armo rutas" on comercial.ruta_cliente for insert to authenticated with check ((select public.puede('sistema:comercial', 'editar')));
drop policy if exists "armo rutas (cambio)" on comercial.ruta_cliente;
create policy "armo rutas (cambio)" on comercial.ruta_cliente for update to authenticated
  using ((select public.puede('sistema:comercial', 'editar'))) with check ((select public.puede('sistema:comercial', 'editar')));

-- Contactos: los lee quien ve el cliente; los escribe Comercial (editar) o el asesor del cliente (campo · crear).
grant insert, update on nucleo.cliente_contacto to authenticated;
drop policy if exists "leo contactos" on nucleo.cliente_contacto;
create policy "leo contactos" on nucleo.cliente_contacto for select to authenticated using (
  (select public.puede('sistema:comercial', 'ver'))
  or ((select public.puede('sistema:comercial-campo', 'ver')) and privado.veo_cliente(cliente_id)));
drop policy if exists "escribo contactos" on nucleo.cliente_contacto;
create policy "escribo contactos" on nucleo.cliente_contacto for insert to authenticated with check (
  (select public.puede('sistema:comercial', 'editar'))
  or ((select public.puede('sistema:comercial-campo', 'crear')) and privado.veo_cliente(cliente_id)));
drop policy if exists "escribo contactos (cambio)" on nucleo.cliente_contacto;
create policy "escribo contactos (cambio)" on nucleo.cliente_contacto for update to authenticated
  using ((select public.puede('sistema:comercial', 'editar'))
         or ((select public.puede('sistema:comercial-campo', 'crear')) and privado.veo_cliente(cliente_id)))
  with check ((select public.puede('sistema:comercial', 'editar'))
         or ((select public.puede('sistema:comercial-campo', 'crear')) and privado.veo_cliente(cliente_id)));
-- El acceso al portal solo lo da Comercial (editar), no el asesor.
revoke update (acceso_portal, perfil_id) on nucleo.cliente_contacto from authenticated;
create or replace function privado.contacto_portal_protegido()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.role() = 'authenticated' and not public.puede('sistema:comercial', 'editar')
     and (new.acceso_portal or new.perfil_id is not null) then
    raise exception 'El acceso al portal de clientes lo da Comercial' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists portal_protegido on nucleo.cliente_contacto;
create trigger portal_protegido before insert on nucleo.cliente_contacto
  for each row execute function privado.contacto_portal_protegido();

-- Visitas y anaquel: Comercial lee todo; el asesor lee y registra las de sus zonas, a su nombre.
grant insert, update on comercial.visita, comercial.anaquel, comercial.anaquel_linea, comercial.anaquel_foto to authenticated;
grant delete on comercial.anaquel_linea to authenticated;

drop policy if exists "leo visitas" on comercial.visita;
create policy "leo visitas" on comercial.visita for select to authenticated using (
  (select public.puede('sistema:comercial', 'ver'))
  or empleado_id = (select public.mi_empleado())
  or ((select public.puede('sistema:comercial-campo', 'ver')) and zona_id in (select privado.mis_zonas())));
drop policy if exists "registro visitas" on comercial.visita;
create policy "registro visitas" on comercial.visita for insert to authenticated with check (
  (select public.puede('sistema:comercial-campo', 'crear')) and empleado_id = (select public.mi_empleado())
  and privado.veo_punto_venta(punto_venta_id));
drop policy if exists "registro visitas (cambio)" on comercial.visita;
create policy "registro visitas (cambio)" on comercial.visita for update to authenticated
  using ((select public.puede('sistema:comercial-campo', 'crear')) and empleado_id = (select public.mi_empleado()) and fecha >= current_date - 1)
  with check (empleado_id = (select public.mi_empleado()));

create or replace function privado.mi_visita(p_visita uuid, p_editable boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from comercial.visita v
                  where v.id = p_visita and v.empleado_id = public.mi_empleado()
                    and (not p_editable or v.fecha >= current_date - 1));
$$;
revoke all on function privado.mi_visita(uuid, boolean) from public, anon;
grant execute on function privado.mi_visita(uuid, boolean) to authenticated;

create or replace function privado.veo_visita(p_visita uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from comercial.visita v
                  where v.id = p_visita
                    and (public.puede('sistema:comercial', 'ver') or v.empleado_id = public.mi_empleado()
                         or (public.puede('sistema:comercial-campo', 'ver') and v.zona_id in (select privado.mis_zonas()))));
$$;
revoke all on function privado.veo_visita(uuid) from public, anon;
grant execute on function privado.veo_visita(uuid) to authenticated;

create or replace function privado.anaquel_de_mi_visita(p_anaquel uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from comercial.anaquel a where a.id = p_anaquel and privado.mi_visita(a.visita_id, true));
$$;
revoke all on function privado.anaquel_de_mi_visita(uuid) from public, anon;
grant execute on function privado.anaquel_de_mi_visita(uuid) to authenticated;

create or replace function privado.veo_anaquel(p_anaquel uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from comercial.anaquel a where a.id = p_anaquel and privado.veo_visita(a.visita_id));
$$;
revoke all on function privado.veo_anaquel(uuid) from public, anon;
grant execute on function privado.veo_anaquel(uuid) to authenticated;

drop policy if exists "leo anaquel" on comercial.anaquel;
create policy "leo anaquel" on comercial.anaquel for select to authenticated using (privado.veo_visita(visita_id));
drop policy if exists "registro anaquel" on comercial.anaquel;
create policy "registro anaquel" on comercial.anaquel for insert to authenticated with check (privado.mi_visita(visita_id, true));
drop policy if exists "registro anaquel (cambio)" on comercial.anaquel;
create policy "registro anaquel (cambio)" on comercial.anaquel for update to authenticated
  using (privado.mi_visita(visita_id, true)) with check (privado.mi_visita(visita_id, true));

drop policy if exists "leo lineas de anaquel" on comercial.anaquel_linea;
create policy "leo lineas de anaquel" on comercial.anaquel_linea for select to authenticated using (privado.veo_anaquel(anaquel_id));
drop policy if exists "registro lineas de anaquel" on comercial.anaquel_linea;
create policy "registro lineas de anaquel" on comercial.anaquel_linea for insert to authenticated with check (privado.anaquel_de_mi_visita(anaquel_id));
drop policy if exists "registro lineas de anaquel (cambio)" on comercial.anaquel_linea;
create policy "registro lineas de anaquel (cambio)" on comercial.anaquel_linea for update to authenticated
  using (privado.anaquel_de_mi_visita(anaquel_id)) with check (privado.anaquel_de_mi_visita(anaquel_id));
drop policy if exists "corrijo lineas de anaquel" on comercial.anaquel_linea;
create policy "corrijo lineas de anaquel" on comercial.anaquel_linea for delete to authenticated using (privado.anaquel_de_mi_visita(anaquel_id));

drop policy if exists "leo fotos de anaquel" on comercial.anaquel_foto;
create policy "leo fotos de anaquel" on comercial.anaquel_foto for select to authenticated using (privado.veo_anaquel(anaquel_id));
drop policy if exists "registro fotos de anaquel" on comercial.anaquel_foto;
create policy "registro fotos de anaquel" on comercial.anaquel_foto for insert to authenticated with check (privado.anaquel_de_mi_visita(anaquel_id));

-- ── 9 · Semillas genéricas (sin datos del cliente) ─────────────────────────

insert into control.catalogo (tipo, clave, etiqueta, orden, descripcion) values
  ('canal_cliente', 'independiente', 'Supermercado independiente', 1, 'K-01'),
  ('canal_cliente', 'mayorista', 'Mayorista', 2, 'K-01'),
  ('canal_cliente', 'distribuidor', 'Distribuidor', 3, 'K-01'),
  ('canal_cliente', 'cuenta_clave', 'Cuenta clave', 4, 'K-01'),
  ('canal_cliente', 'cadena_regional', 'Cadena regional', 5, 'K-01'),
  ('canal_cliente', 'abasto', 'Abasto o bodega', 6, 'K-01 · por confirmar con Comercialización')
on conflict do nothing;

insert into comercial.motivo (familia, clave, etiqueta, orden) values
  ('no_visita', 'cerrado', 'Negocio cerrado', 1),
  ('no_visita', 'sin_tiempo', 'No alcanzó el tiempo de la ruta', 2),
  ('no_visita', 'zona_insegura', 'Zona insegura en el momento', 3),
  ('no_venta', 'tiene_inventario', 'Tiene inventario suficiente', 1),
  ('no_venta', 'sin_encargado', 'No está el encargado', 2),
  ('no_venta', 'sin_dinero', 'No tiene con qué pagar', 3),
  ('no_venta', 'compra_a_distribuidor', 'Le compra a un distribuidor', 4),
  ('no_pago', 'sin_encargado', 'No está el encargado', 1),
  ('no_pago', 'sin_efectivo', 'No tiene disponible', 2),
  ('no_pago', 'reclamo', 'Tiene un reclamo pendiente', 3),
  ('no_inventario', 'almacen_cerrado', 'Almacén cerrado', 1),
  ('no_inventario', 'sin_permiso', 'No permiten contar', 2),
  ('ausencia_anaquel', 'no_lo_pidio', 'No lo ha pedido', 1),
  ('ausencia_anaquel', 'en_deposito', 'Está en depósito, no en el anaquel', 2),
  ('ausencia_anaquel', 'quiebre_nuestro', 'Quiebre nuestro (no se despachó)', 3),
  ('ausencia_anaquel', 'quiebre_distribuidor', 'Quiebre del distribuidor', 4),
  ('ausencia_anaquel', 'no_lo_trabaja', 'El cliente no lo trabaja', 5)
on conflict do nothing;

insert into comercial.frecuencia_clase (clase, frecuencia) values
  ('A', 'semanal'), ('B', 'quincenal'), ('C', 'mensual'), ('D', 'televenta')
on conflict do nothing;

insert into comercial.peso_tienda_perfecta (componente, peso) values
  ('disponibilidad', 35), ('share', 20), ('precio', 20), ('ubicacion', 10), ('material', 10), ('frescura', 5)
on conflict do nothing;

-- ── 10 · Los módulos en el menú ────────────────────────────────────────────

update control.modulo set estado = 'en_construccion', ruta = '/sistema/comercial/clientes', recurso = 'sistema:comercial'
 where codigo = 'COM-CLI';
update control.modulo set estado = 'en_construccion', ruta = '/sistema/comercial/fuerza-de-venta', recurso = 'sistema:comercial'
 where codigo = 'COM-VEN';
