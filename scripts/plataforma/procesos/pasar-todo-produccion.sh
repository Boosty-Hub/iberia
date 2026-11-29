#!/bin/bash
# Paso a producción del rediseño de Procesos, completo (29-nov-2026). Por fases, para poder retomar. Idempotente.
# Requiere respaldo previo (respaldar-produccion.mjs) y las migraciones al día.
#   bash scripts/plataforma/procesos/pasar-todo-produccion.sh <fase: altas|origen|textos|imagenes|separar>
set -u
cd "$(dirname "$0")/../../.."
P="--destino produccion --confirmo"
N="node --env-file=.env.local scripts/plataforma/procesos"
M_DIR=plataforma/propuestas/macros
MACROS="${MACROS:-1.1 1.2 1.3 2.1 2.2 2.3 2.4 2.5 2.6 2.7 2.8 2.9 3.1 3.2 3.3 3.4 3.5 3.6 3.7 3.8}"
filtro='^\{|^Creados|^anotadas|Listo|Error|rror:|Sin documento|sin archivo'

# Carpetas de transcripción: «macro|carpeta». msds-3 repite msds-1 y 2 y no se carga con el cargador.
carpetas() {
  for m in $MACROS; do
    [ -d "$M_DIR/$m/archivos" ] && echo "$m|$M_DIR/$m/archivos"
    for d in "$M_DIR/$m"/lotes/*/; do
      [ -d "$d" ] || continue
      case "$d" in *msds-3/) continue ;; esac
      echo "$m|${d%/}"
    done
  done
  case " $MACROS " in *" 1.2 "*) for x in A B; do [ -d "$M_DIR/completar-1.1-1.2/$x" ] && echo "1.1|$M_DIR/completar-1.1-1.2/$x"; done ;; esac
}

case "${1:-}" in
  altas)
    echo "== enlaces"; $N/cargar-enlaces.mjs $P 2>&1 | tail -2
    for m in $MACROS; do echo -n "== $m "; $N/cargar-macro.mjs --macro "$m" $P 2>&1 | grep -E 'archivos_colgados|"enlaces"|Error|rror:|Listo' | tr -d '\n'; echo; done ;;
  origen)
    for m in $MACROS; do echo -n "== $m "; $N/subir-origen-macro.mjs --macro "$m" $P 2>&1 | grep -E 'Disponibles|rror' | tail -2 | tr '\n' ' '; echo; done ;;
  textos)
    carpetas | while IFS='|' read -r m d; do echo -n "$d "; $N/cargar-archivos-macro.mjs --macro "$m" --carpeta "$d" $P 2>&1 | grep -E "$filtro" | tail -2 | tr '\n' ' '; echo; done ;;
  imagenes)
    mkdir -p plataforma/_trabajo/extraccion
    carpetas | cut -d'|' -f2 > plataforma/_trabajo/extraccion/prod-carpetas.txt
    $N/actualizar-imagenes.mjs --lista plataforma/_trabajo/extraccion/prod-carpetas.txt $P 2>&1 | grep -E "$filtro" | tail -3 ;;
  separar)
    for c in S/C-3.3-11 II-24-40-043; do echo "== $c"; MSYS_NO_PATHCONV=1 $N/separar-contenedor.mjs --codigo "$c" ${IDS_EN_DISCO:+} $P 2>&1 | tail -2; done
    for c in II-32-40-009 II-32-40-008 II-32-40-010 II-32-40-011; do echo -n "== $c "; MSYS_NO_PATHCONV=1 $N/separar-por-producto.mjs --codigo "$c" $P 2>&1 | tail -1; done
    for c in S/C-2.9-05 S/C-2.9-06; do echo -n "== $c "; MSYS_NO_PATHCONV=1 $N/cargar-galeria.mjs --codigo "$c" $P 2>&1 | tail -1; done
    echo "== copias"; MSYS_NO_PATHCONV=1 $N/conciliar-copias.mjs $P 2>&1 | tail -3
    echo "== sensibles"; MSYS_NO_PATHCONV=1 $N/marcar-sensibles.mjs $P 2>&1 | tail -8 ;;
  *) echo "Falta la fase"; exit 1 ;;
esac
echo "FIN ${1:-}"
