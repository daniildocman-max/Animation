#!/usr/bin/env python3
"""Assemble rendered shots into the final vertical short.

- joins shots with cross-dissolves (default 9 frames = 0.3 s, the reference's main transition)
  or hard cuts for shots listed in --cuts;
- scales everything to 1080x1920 @ 30 fps;
- mixes voice-over (+ optional music, ducked) and normalises loudness to -14 LUFS;
- burns word-by-word subtitles (.ass from subtitles.py).

Each shot except the last is expected to carry `dissolve_frames` of extra tail
(build_shot.py renders that automatically) so the dissolve doesn't eat screen time.

Usage: python3 assemble.py shot1.mp4 shot2.mp4 ... --out final.mp4
       [--voice voice.wav] [--music music.mp3 --music-db -18] [--subs subs.ass]
       [--dissolve-frames 9] [--cuts 3,7] (1-based index of shots that start with a hard cut)
"""
import argparse, subprocess, json


def dur(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("shots", nargs="+"); ap.add_argument("--out", required=True)
    ap.add_argument("--voice"); ap.add_argument("--music"); ap.add_argument("--music-db", type=float, default=-18)
    ap.add_argument("--subs"); ap.add_argument("--fonts-dir")
    ap.add_argument("--dissolve-frames", type=int, default=9); ap.add_argument("--cuts", default="")
    ap.add_argument("--fps", type=int, default=30); ap.add_argument("--crf", type=int, default=18)
    a = ap.parse_args()
    cuts = {int(x) for x in a.cuts.split(",") if x.strip()}
    d = a.dissolve_frames / a.fps
    inputs, fc = [], []
    for i, s in enumerate(a.shots):
        inputs += ["-i", s]
        fc.append(f"[{i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps={a.fps},format=yuv420p,setsar=1[v{i}]")
    prev, length = "v0", dur(a.shots[0])
    for i in range(1, len(a.shots)):
        L = dur(a.shots[i]); out = f"x{i}"
        if (i + 1) in cuts:   # hard cut: trim the previous tail instead of dissolving
            fc.append(f"[{prev}]trim=duration={length - d:.4f},setpts=PTS-STARTPTS[t{i}];[t{i}][v{i}]concat=n=2:v=1:a=0[{out}]")
            length = length - d + L
        else:
            fc.append(f"[{prev}][v{i}]xfade=transition=fade:duration={d:.4f}:offset={length - d:.4f}[{out}]")
            length = length - d + L
        prev = out
    vlabel = prev
    if a.subs:
        sub = a.subs.replace("\\", "/").replace(":", "\\:")
        extra = f":fontsdir={a.fonts_dir}" if a.fonts_dir else ""
        fc.append(f"[{vlabel}]subtitles='{sub}'{extra}[vs]"); vlabel = "vs"
    n = len(a.shots); alabel = None
    if a.voice:
        inputs += ["-i", a.voice]; vi = n; n += 1
        if a.music:
            inputs += ["-stream_loop", "-1", "-i", a.music]; mi = n; n += 1
            fc.append(f"[{mi}:a]volume={a.music_db}dB[m];[{vi}:a][m]amix=inputs=2:duration=first:normalize=0[mix]")
            src = "mix"
        else:
            src = f"{vi}:a"
        fc.append(f"[{src}]loudnorm=I=-14:TP=-1.0:LRA=7,aresample=44100[aout]"); alabel = "aout"
    cmd = ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc), "-map", f"[{vlabel}]"]
    if alabel:
        cmd += ["-map", f"[{alabel}]", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", str(a.fps), "-crf", str(a.crf), "-preset", "medium", "-movflags", "+faststart", a.out]
    subprocess.run(cmd, check=True)
    print(f"final: {a.out}  ({dur(a.out):.2f}s, {len(a.shots)} shots)")


if __name__ == "__main__":
    main()
