-- Documentos cuyo original muestra claves, cédulas u otros datos a la vista (Gabriel, 28-nov-2026: «pónlos en permisos»).
-- Un perímetro distinto de «general» ya lo cierra la RLS de `sgc.documento` (y con ella, versiones, registros, imágenes y
-- archivos): solo lo ve quien tiene `sistema:perimetros`. Cuáles son se marca con
-- `scripts/plataforma/procesos/marcar-sensibles.mjs` (los documentos se cargan después de las migraciones).
insert into control.catalogo (tipo, clave, etiqueta, orden, activo, descripcion)
values ('perimetro', 'datos_sensibles', 'Claves y datos personales', 6, true,
        'Documentos cuyo original muestra claves de acceso, cédulas o datos de personas.')
on conflict (tipo, clave) do nothing;
