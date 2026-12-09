#!/bin/bash
# Quick horizontal strip of still frames: tools/strip.sh stories/<name> "t1,t2,..." out.png [extra]
set -e
D=frames/strip; rm -rf $D; mkdir -p $D
node render.js stills --story "$1" --times "$2" --out $D ${4:+--extra "$4"} 2>&1 | grep -iE "error|pageerror" || true
fs=($D/t_*.png); n=${#fs[@]}; args=""; fc=""; st=""
for i in $(seq 0 $((n-1))); do args="$args -i ${fs[$i]}"; lab=$(basename ${fs[$i]} .png | cut -c3-); fc="$fc[$i:v]scale=360:640,drawtext=text=$lab:x=5:y=5:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6[v$i];"; st="$st[v$i]"; done
ffmpeg -v error -y $args -filter_complex "${fc}${st}hstack=inputs=$n" "$3"
