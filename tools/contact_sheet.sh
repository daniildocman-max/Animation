#!/bin/bash
# Contact sheet of a rendered video every 0.5 s (for self-review): tools/contact_sheet.sh in.mp4 out_prefix
ffmpeg -v error -y -i "$1" -vf "fps=2,scale=180:320,drawtext=text='%{pts\:hms}':x=4:y=4:fontsize=14:fontcolor=yellow:box=1:boxcolor=black,tile=8x3" "${2}_%02d.png"
