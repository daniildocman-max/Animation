#!/usr/bin/env bash
# Быстрые проверочные стопкадры: времена делятся на PROCS процессов (по числу ядер), затем собирается контактный лист.
#   scripts/stills_parallel.sh stories/<name> frames/chk 0.5,1.2,3 [доп. аргументы render.js…]   → frames/chk/sheet.jpg
set -euo pipefail
STORY=$1; OUT=$2; IFS=, read -ra TS <<< "$3"; shift 3; N=${PROCS:-$(nproc)}; rm -rf "$OUT/sheet.jpg"; mkdir -p "$OUT"; rm -f "$OUT"/t_*.png; pids=()
for ((i = 0; i < N; i++)); do L=(); for ((j = i; j < ${#TS[@]}; j += N)); do L+=("${TS[j]}"); done; ((${#L[@]})) || continue
  node render.js stills --story "$STORY" --out "$OUT" --times "$(IFS=,; echo "${L[*]}")" "$@" 2>&1 | grep -v "ms$\|Наряды\|GL Driver\|non-indexed" & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || true; done
ffmpeg -v error -y -pattern_type glob -i "$OUT/t_*.png" -vf "scale=300:-1,tile=${COLS:-6}x${ROWS:-4}:padding=4" -frames:v 1 "$OUT/sheet.jpg"; ls "$OUT" | wc -l
