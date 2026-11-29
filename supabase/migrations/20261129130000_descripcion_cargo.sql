-- Organización y personas · Fase 0 (29-nov-2026): la descripción de cada cargo es un documento vivo del SGC.
--
-- Hoy las 237 versiones de descripciones de cargo viven mezcladas en 21 documentos «Descripciones de cargo — <área>»
-- (un documento por carpeta del levantamiento, todos con el código del formato II-21-40-023). El modelo:
--
--   · Un documento por cargo, de tipología nueva `descripcion_cargo`, enlazado al cargo (`sgc.documento.cargo_id`; uno
--     vivo por cargo). Reutiliza todo lo de los documentos vivos: versiones (`sgc.documento_version`), edición por
--     secciones, la ruta «Documento del SGC» (dueño del proceso 3.6.11 Gestión de Descripciones de Cargo y Gestión de la
--     Calidad; quien escribe no aprueba), archivos de origen e imágenes. Nada nuevo que aprobar por otro camino.
--   · Las versiones viejas del cargo pasan a ese documento: la más reciente queda «transcripción» (por validar: al
--     enviarla y aprobarla es la primera vigente), las anteriores «histórica».
--   · Un cargo que ya no existe (activo = false) tiene también su documento, obsoleto y solo con versiones históricas.
--   · Las plantillas en blanco del formato se quedan en su documento de formato.
--
-- El script `scripts/plataforma/estructura/separar-descripciones.mjs` hace la separación según
-- `plataforma/_trabajo/estructura/mapa-descripciones.csv`.

alter table sgc.documento drop constraint if exists documento_tipologia_check;
alter table sgc.documento add constraint documento_tipologia_check check (tipologia is null or tipologia in (
  'manual', 'politica', 'norma', 'programa_plan', 'procedimiento', 'instruccion', 'especificacion',
  'metodo_analisis', 'formato_registro', 'organigrama', 'mapa_proceso', 'diagrama_flujo', 'mision_vision', 'norma_externa',
  'descripcion_cargo'
));

alter table sgc.documento add column if not exists cargo_id uuid references org.cargo (id);
do $$ begin
  alter table sgc.documento add constraint documento_cargo_solo_descripcion check (cargo_id is null or tipologia = 'descripcion_cargo');
exception when duplicate_object then null; end $$;
create unique index if not exists documento_descripcion_por_cargo on sgc.documento (cargo_id)
  where tipologia = 'descripcion_cargo' and estado <> 'retirado';
comment on column sgc.documento.cargo_id is 'Solo en una descripción de cargo: el cargo que describe (uno vivo por cargo).';

-- La descripción de un cargo, con la RLS de quien mira (documento y versiones).
create or replace function org.descripcion_de_cargo(p_cargo uuid)
returns table (documento_id uuid, codigo text, titulo text, estado text, versiones integer,
               version_id uuid, version_numero integer, version_estado text, version_fecha date)
language sql stable security invoker set search_path = sgc, public as $$
  select d.id, d.codigo, d.titulo, d.estado,
         (select count(*)::int from sgc.documento_version v where v.documento_id = d.id),
         u.id, u.numero, u.estado, u.fecha
    from sgc.documento d
    left join lateral (
      select v.id, v.numero, v.estado, v.fecha from sgc.documento_version v
       where v.documento_id = d.id
       order by case v.estado when 'vigente' then 0 when 'en_revision' then 1 when 'transcripcion' then 2 when 'borrador' then 3 else 4 end,
                v.numero desc
       limit 1) u on true
   where d.cargo_id = p_cargo and d.tipologia = 'descripcion_cargo' and d.estado <> 'retirado';
$$;
revoke all on function org.descripcion_de_cargo(uuid) from public, anon;
grant execute on function org.descripcion_de_cargo(uuid) to authenticated;
