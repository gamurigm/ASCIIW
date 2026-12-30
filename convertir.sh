#!/bin/sh
# Linux y macOS. Con --animar, una foto se convierte en video.
d=$(cd "$(dirname "$0")" && pwd) || exit 1
if [ ! -x "$d/ascii" ] || [ "$d/windows/ascii.cpp" -nt "$d/ascii" ]; then
  # El compilador de Apple no trae OpenMP: sin él funciona igual, con un solo núcleo.
  c++ -std=c++17 -O2 -fopenmp -o "$d/ascii" "$d/windows/ascii.cpp" 2>/dev/null ||
    c++ -std=c++17 -O2 -o "$d/ascii" "$d/windows/ascii.cpp" || exit 1
fi
exec python3 "$d/windows/convertir.py" "$@"
