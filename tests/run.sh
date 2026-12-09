#!/usr/bin/env bash
# Sirve la carpeta del sitio (la de arriba) y corre cada prueba. Cada línea ✔/✘ es una comprobación.
cd "$(dirname "$0")"
(cd .. && python3 -m http.server 8766 >/dev/null 2>&1 &) ; sleep 1
fail=0
for t in *.test.js; do
  echo "=== $t"
  out=$(timeout 300 node "$t" 2>&1); echo "$out"
  echo "$out" | grep -q "✘" && fail=1
done
pkill -f "http.server 8766"
[ $fail = 0 ] && echo "TODO BIEN" || { echo "HAY PRUEBAS QUE FALLARON"; exit 1; }
