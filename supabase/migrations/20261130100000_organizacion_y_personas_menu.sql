-- Organización y personas · Fase 1: un solo módulo en el menú (encargo del dueño, 29-nov-2026; maqueta en
-- plataforma/propuestas/organizacion-y-personas.html, plan en plan-organizacion-y-personas.html).
--
-- El menú sale de `control.modulo` (el plan es dato): aquí se cambia el dominio de cada módulo y el nombre del que
-- reúne la organización y la gente. Ningún código, ruta ni recurso cambia: las casillas de Roles siguen siendo las
-- mismas (`probar-modulos-permisos.mjs`).
--
--   · «Organización y personas» (dominio nuevo): NUC-ORG —que pasa a llamarse así— y NUC-FOR. PER-TAL y PER-ADM se
--     funden en él como pestañas «Planificado» (la interfaz no los pinta como módulos aparte: `FUNDIDOS` de
--     lib/plataforma/dominios.ts).
--   · «Procesos» (antes parte de «Núcleo transversal»): NUC-PRO, NUC-DOC (oculto del menú: se abre desde el proceso),
--     NUC-FRM, NUC-MEJ y NUC-ARC.
--   · «Administración»: los módulos de administrar la plataforma, con el Portal planta (NUC-CAN), que deja Personas.
--   · «Seguridad y salud» (dominio nuevo, planificado): PER-SST, PER-MED y PER-PCP.
--
-- Idempotente. La tabla tiene su trigger de auditoría: el cambio queda en control.auditoria.

update control.modulo
   set nombre = 'Organización y personas',
       dominio = 'Organización y personas',
       descripcion = 'Estructura con fecha efectiva y la gente que la ocupa, en un solo lugar: unidades, cargos y sus descripciones, plazas y dotación, personas (cuenta, Portal planta y formación), escenarios y cambios con aprobación, conciliación e historial; de ahí salen los permisos'
 where codigo = 'NUC-ORG';

update control.modulo set dominio = 'Organización y personas' where codigo in ('NUC-FOR', 'PER-TAL', 'PER-ADM');

update control.modulo set dominio = 'Procesos' where codigo in ('NUC-PRO', 'NUC-DOC', 'NUC-FRM', 'NUC-MEJ', 'NUC-ARC');

update control.modulo set dominio = 'Administración'
 where codigo in ('NUC-IDN', 'NUC-FLU', 'NUC-NOT', 'NUC-AUD', 'NUC-CFG', 'NUC-CAN', 'NUC-IA', 'NUC-GIA');

update control.modulo set dominio = 'Seguridad y salud' where codigo in ('PER-SST', 'PER-MED', 'PER-PCP');

-- El Portal planta va segundo en Administración (después de Usuarios y roles), como en la maqueta.
update control.modulo set orden = 2 where codigo = 'NUC-CAN';
update control.modulo set orden = 12 where codigo = 'NUC-ORG';
