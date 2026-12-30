#!/usr/bin/env bash
# Abre el panel interactivo de GoAccess sobre el registro del balanceador.
# Uso: ./visitas.sh         visitas de :8080
#      ./visitas.sh carga   pruebas de k6 en :8090
# Pulsa q para salir; el registro se lee en solo lectura.
set -euo pipefail
cd "$(dirname "$0")"

panel="${1:-visitas}"
case "$panel" in
  visitas) registro=access.log ;;
  carga) registro=carga.log ;;
  *) echo "Uso: ./visitas.sh [carga]" >&2; exit 1 ;;
esac

if ! docker volume inspect asciiw_registros >/dev/null 2>&1; then
  echo "Primero levanta la red: docker compose up -d --build" >&2
  exit 1
fi

# Un panel cuya terminal se cerró o se colgó sigue ocupando el nombre.
docker rm -f "asciiw-$panel" >/dev/null 2>&1 || true

exec docker run --rm -it \
  --name "asciiw-$panel" \
  -e TERM="${TERM:-xterm-256color}" \
  -e LANG=C.UTF-8 \
  -v asciiw_registros:/registros:ro \
  allinurl/goaccess:latest \
  --date-format='%d/%b/%Y' \
  --time-format='%H:%M:%S' \
  --log-format=COMBINED \
  --color-scheme=3 \
  "/registros/$registro"
