#!/bin/bash
# usage: ./sheet.sh "t1,t2,..." out.png [cols]
set -e
D=frames/sheet; rm -rf $D; mkdir -p $D
node render.js stills --times "$1" --out $D --w ${W:-540} --h ${H:-960} 2>&1 | grep -v "ms$" || true
python3 - "$D" "$2" "${3:-6}" <<'PY'
import sys,glob,subprocess
d,out,cols=sys.argv[1],sys.argv[2],int(sys.argv[3])
fs=sorted(glob.glob(d+'/*.png'))
args=[]
for f in fs: args+=['-i',f]
n=len(fs); rows=(n+cols-1)//cols
fc=''.join(f'[{i}:v]scale=270:480,drawtext=text={fs[i].split("t_")[1][:-4]}:x=5:y=5:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.5[v{i}];' for i in range(n))
lay='|'.join(f'{(i%cols)*270}_{(i//cols)*480}' for i in range(n))
fc+=''.join(f'[v{i}]' for i in range(n))+f'xstack=inputs={n}:layout={lay}:fill=black'
subprocess.run(['ffmpeg','-y','-loglevel','error']+args+['-filter_complex',fc,out],check=True)
PY
echo done $2
