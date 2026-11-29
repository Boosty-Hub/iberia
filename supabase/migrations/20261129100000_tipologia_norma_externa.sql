-- Las normas externas no son normas de Iberia: el proceso las CITA aparte (Gabriel, 29-nov-2026). Tipología propia, que en
-- la pantalla del proceso sale como «Normas externas de referencia».
alter table sgc.documento drop constraint if exists documento_tipologia_check;
alter table sgc.documento add constraint documento_tipologia_check check (tipologia is null or tipologia in (
  'manual', 'politica', 'norma', 'programa_plan', 'procedimiento', 'instruccion', 'especificacion',
  'metodo_analisis', 'formato_registro', 'organigrama', 'mapa_proceso', 'diagrama_flujo', 'mision_vision', 'norma_externa'
));

-- Las que ya están en la base (códigos propios de la revisión, no los II- de Iberia).
update sgc.documento set tipologia = 'norma_externa'
where codigo not like 'II-%' and codigo <> 'S/C-2.4-01'
  and titulo ~* '(\mCOVENIN\M|\mISO[ -]?\d|\mCODEX\M|\mOHSAS\M|\mNOM-\d|FONDONORMA|gaceta|\mley\M|\mleyes\M|LOPCYMAT|\mLOTTT\M|\mdecreto\M|\mreglamento\M|resoluci.n \S*\d|norma venezolana|\mNVC\M|EURAMET|\mASTM\M|\mFSSC\M|\mHACCP\M|\mBRC\M|normas? extranjeras?|\mOIML\M|\mAOAC\M|\mIFS\M)'
  and titulo !~* '(curso|charla|presentaci|taller|pol.tica|procedimiento de iberia|inducci|evaluaci.n del curso|antecedentes|expediente|reglamento interno|cronograma|plan de|programa de|matriz|listado)';
