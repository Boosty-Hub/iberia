-- =============================================================================
-- La ruta «nivel_ia» sin firmantes (4-dic-2026)
--
-- La ruta para subir el nivel de una capacidad de IA (20261120210000_r4_ia) busca
-- sus dos cargos por clave al sembrarse: «gerente-tecnologia» revisa y
-- «gerente-general» aprueba. En producción se sembró antes de cargar el catálogo
-- de cargos, así que los dos pasos quedaron con `cargo_id` nulo y una solicitud no
-- le habría llegado a nadie (nunca se usó). Se enlazan ahora, por la misma clave.
-- Idempotente: solo toca los pasos que siguen sin cargo.
-- =============================================================================

update flujo.ruta_paso p
   set cargo_id = c.id
  from flujo.ruta r, org.cargo c
 where p.ruta_id = r.id
   and r.tipo_objeto = 'nivel_ia'
   and p.resolutor = 'cargo'
   and p.cargo_id is null
   and c.clave = case p.orden when 1 then 'gerente-tecnologia' when 2 then 'gerente-general' end;

do $$
begin
  if exists (select 1 from flujo.ruta_paso p join flujo.ruta r on r.id = p.ruta_id
              where r.tipo_objeto = 'nivel_ia' and p.resolutor = 'cargo' and p.cargo_id is null) then
    raise exception 'La ruta nivel_ia sigue con pasos sin cargo: falta «gerente-tecnologia» o «gerente-general» en org.cargo';
  end if;
end;
$$;
