#!/usr/bin/env bash
# Быстрый финальный рендер: ролик режется на N кусков, каждый — отдельным процессом render.js (свой браузер = своё ядро),
# потом склейка без пережатия. ≈ в N раз быстрее, чем `--workers` (воркеры делят одно графическое ядро браузера).
#   scripts/render_parallel.sh <story> <out.mp4> <длительность> [доп. аргументы render.js…]
#   пример (стиль 4, финал):
#   scripts/render_parallel.sh stories/azs renders/azs_style4_1080.mp4 35.5 --extra "style=4" --w 1080 --h 1920 --q final --seed 31128
# Число кусков — по числу ядер (PROCS=3 … чтобы задать). Зерно нарядов (--seed) обязательно одно на все куски.
set -euo pipefail
STORY=$1; OUT=$2; DUR=$3; shift 3
N=${PROCS:-$(nproc)}; ROOT=$(cd "$(dirname "$0")/.." && pwd); TMP=$(mktemp -d)
cd "$ROOT"
[[ " $* " == *" --seed "* ]] || { S=$((RANDOM * 32768 + RANDOM)); set -- "$@" --seed "$S"; echo "зерно нарядов $S (повторить: --seed $S)"; }
FPS=30; prev=; for a in "$@"; do [[ $prev == --fps ]] && FPS=$a; prev=$a; done # --fps 60 — плавнее, вдвое дольше
pids=()
for ((i = 0; i < N; i++)); do
  A=$(python3 -c "print(round($DUR*$i/$N*$FPS)/$FPS)"); B=$(python3 -c "print(round($DUR*($i+1)/$N*$FPS)/$FPS)")
  node render.js video --story "$STORY" --out "$TMP/p$i.mp4" --from "$A" --to "$B" --workers 1 --frames "$TMP/f$i" "$@" > "$TMP/log$i" 2>&1 &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p" || { echo "кусок упал, логи: $TMP"; exit 1; }; done
for ((i = 0; i < N; i++)); do echo "file '$TMP/p$i.mp4'"; done > "$TMP/list.txt"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$TMP/list.txt" -c copy -movflags +faststart "$OUT"
rm -rf "$TMP"; ls -la "$OUT"
