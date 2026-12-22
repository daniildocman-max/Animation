#!/usr/bin/env bash
# Стопкадры в 4 параллельных браузера: tools/stills_parallel.sh stories/<name> outdir "0.5,1,2,…" [аргументы render.js…]
S=$1; O=$2; IFS=, read -ra A <<< "$3"; shift 3; cd "$(dirname "$0")/.."; mkdir -p "$O"; rm -f "$O"/t_*.png; N=${PROCS:-4}
for ((p = 0; p < N && p < ${#A[@]}; p++)); do L=(); for ((i = p; i < ${#A[@]}; i += N)); do L+=("${A[i]}"); done; (IFS=,; node render.js stills --story "$S" --times "${L[*]}" --out "$O" "$@" 2>&1 | grep -E "page|rror" | sort -u) & done; wait
