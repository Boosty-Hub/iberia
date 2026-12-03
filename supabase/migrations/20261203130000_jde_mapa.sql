-- El mapa de JD Edwards en el portal (3-dic-2026, Martha Fuentes: que Administración › Mapa de JD Edwards se vea en
-- producción). El mapa describe la base de Iberia y no viaja en el repositorio: se sube comprimido
-- (`scripts/jde/subir-mapa.mjs`) a este bucket privado. Sin políticas sobre storage.objects: solo lo alcanza el
-- servidor con la clave secreta (`leerMapa()` de lib/jde-mapa.ts), y cada página pide antes la casilla
-- `sistema:jde-mapa`. Nadie lo lee ni lo escribe con su sesión.
insert into storage.buckets (id, name, public, file_size_limit)
values ('jde-mapa', 'jde-mapa', false, 52428800)
on conflict (id) do update set public = false;
