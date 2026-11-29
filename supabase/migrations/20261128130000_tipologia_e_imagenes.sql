-- Tipología real de cada documento del SGC (Gabriel, 28-nov-2026: «saca todas esas tipologías… que la plataforma los
-- cubra para saber qué procedimientos hay dentro del proceso, qué normas…») e imágenes de los documentos.
--
-- 1) `sgc.documento.tipologia`: 12 tipologías. Arranca del código YY del documento (II-XX-YY-NNN) y la
--    confirma o corrige quien transcribe, que lee el contenido.
-- 2) `sgc.documento_imagen`: las imágenes que explican algo dentro de un documento (diagramas, flujos, fotos de
--    procedimiento). Sellos, firmas y logos repetidos NO se cargan: se ven en el original. El bloque `imagen`
--    del contenido apunta a la fila por su huella.

alter table sgc.documento add column if not exists tipologia text;

alter table sgc.documento drop constraint if exists documento_tipologia_check;
alter table sgc.documento add constraint documento_tipologia_check check (tipologia is null or tipologia in (
  'manual', 'politica', 'norma', 'programa_plan', 'procedimiento', 'instruccion', 'especificacion',
  'metodo_analisis', 'formato_registro', 'organigrama', 'mapa_proceso', 'diagrama_flujo', 'mision_vision'
));

-- El punto de partida: el código YY. (El 12 trae dos «Misión, visión y objetivos»: se corrigen por título.)
update sgc.documento set tipologia = case tipo_yy
  when '10' then 'manual'
  when '11' then 'mapa_proceso'
  when '12' then case when titulo ~* 'misi.n' then 'mision_vision' else 'politica' end
  when '13' then 'programa_plan'
  when '14' then 'organigrama'
  when '20' then 'procedimiento'
  when '22' then 'norma'
  when '23' then 'procedimiento'
  when '30' then 'norma'
  when '31' then 'instruccion'
  when '32' then 'especificacion'
  when '33' then 'metodo_analisis'
  when '34' then 'diagrama_flujo'
  when '35' then 'organigrama'
  when '36' then 'mapa_proceso'
  when '40' then 'formato_registro'
end
where tipologia is null and tipo_yy is not null;

comment on column sgc.documento.tipologia is
  'Tipología real del documento (manual, política, norma, programa o plan, procedimiento, instrucción de trabajo, especificación, método de análisis, formato o registro, organigrama, mapa de proceso, diagrama de flujo, misión y visión). Parte del código YY y la confirma quien transcribe.';

-- ── Imágenes ────────────────────────────────────────────────────────────────

create table if not exists sgc.documento_imagen (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references sgc.documento (id) on delete cascade,
  huella text not null,                 -- SHA-256 del contenido optimizado: también es el nombre en el bucket
  ruta text not null,                   -- ruta en el bucket `documentos-imagenes`
  ancho integer,
  alto integer,
  bytes integer,
  tipo_mime text not null default 'image/webp',
  pie text,                             -- lo que la imagen explica, en una línea
  origen_archivo text,                  -- el archivo del que salió (ruta relativa en la carpeta del SGC)
  creado_en timestamptz not null default now(),
  unique (documento_id, huella)
);
create index if not exists documento_imagen_ruta_idx on sgc.documento_imagen (ruta);

alter table sgc.documento_imagen enable row level security;
grant select on sgc.documento_imagen to authenticated;
grant all on sgc.documento_imagen to service_role;

drop policy if exists "ver las imágenes de los documentos" on sgc.documento_imagen;
create policy "ver las imágenes de los documentos" on sgc.documento_imagen for select to authenticated
  using ((select public.puede('sistema:documentos', 'ver')) and exists (select 1 from sgc.documento d where d.id = documento_id));

-- El bucket: privado, WebP optimizado (unos 100 KB cada una).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos-imagenes', 'documentos-imagenes', false, 5242880, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Se lee un objeto si es la imagen de un documento que quien mira puede ver (la RLS de las dos tablas corre con su sesión).
drop policy if exists "documentos-imagenes: leer lo que se ve" on storage.objects;
create policy "documentos-imagenes: leer lo que se ve" on storage.objects for select to authenticated
  using (
    bucket_id = 'documentos-imagenes'
    and exists (select 1 from sgc.documento_imagen i where i.ruta = storage.objects.name)
  );

comment on table sgc.documento_imagen is
  'Imágenes que explican algo dentro de un documento del SGC (diagramas, flujos, fotos). Sellos, firmas y logos repetidos no se cargan. El bloque `imagen` del contenido las cita por huella.';
