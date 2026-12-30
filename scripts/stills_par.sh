#!/usr/bin/env bash
# Стопкадры в несколько процессов: scripts/stills_par.sh <story> <каталог> "0.5,1,2,…" [доп. аргументы render.js…]
set -euo pipefail
ST=$1; OUT=$2; IFS=, read -ra TS <<< "$3"; shift 3; N=${PROCS:-3}; mkdir -p "$OUT"; pids=()
for ((i = 0; i < N; i++)); do L=(); for ((k = i; k < ${#TS[@]}; k += N)); do L+=("${TS[k]}"); done; [[ ${#L[@]} -eq 0 ]] && continue
  (IFS=,; node render.js stills --story "$ST" --times "${L[*]}" --out "$OUT" --seed 7 "$@" 2>&1 | grep -v "GPU stall" ) & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
