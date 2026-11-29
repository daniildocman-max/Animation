#!/usr/bin/env python3
"""Word-by-word subtitles in the reference style (1-2 words by default, white bold, black outline,
centered at ~70% of frame height) as an .ass file for ffmpeg/libass.

Timing sources (first available wins):
  --words words.json   exact word timings [{"word": "He", "start": 0.0, "end": 0.21}, ...]
                       (e.g. from ElevenLabs/Whisper alignment)
  --audio voice.wav    total duration taken from the voice-over file
  --duration 62.5      total duration in seconds
Without word timings, chunks are timed proportionally to their length, with extra
weight for punctuation pauses.

Usage: python3 subtitles.py narration.txt --audio voice.wav --out subs.ass
       [--font "Inter Display ExtraBold"] [--size 84] [--words-per-chunk 3] [--lead 0.0]
"""
import argparse, json, re, subprocess


def chunk_words(words, max_words=2, max_chars=14):
    out, cur = [], []
    for w in words:
        cur.append(w)
        text = " ".join(cur)
        if len(cur) >= max_words or len(text) >= max_chars or re.search(r"[.,!?;:…—]$", w):
            out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def weight(chunk):
    s = " ".join(chunk)
    w = len(s) + 3
    if re.search(r"[.!?…]$", s): w += 8
    elif re.search(r"[,;:—]$", s): w += 4
    return w


def ts(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def media_duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def build(text, total=None, word_times=None, max_words=2, font="Inter Display ExtraBold", size=84, lead=0.0):
    events = []
    if word_times:
        words = [w["word"] for w in word_times]
        i = 0
        for ch in chunk_words(words, max_words):
            a, b = word_times[i]["start"], word_times[i + len(ch) - 1]["end"]
            events.append((a + lead, b + lead, " ".join(ch))); i += len(ch)
        # close gaps so text never blinks off between chunks shorter than 0.25 s
        for k in range(len(events) - 1):
            if events[k + 1][0] - events[k][1] < 0.25:
                events[k] = (events[k][0], events[k + 1][0], events[k][2])
    else:
        words = text.split()
        chunks = chunk_words(words, max_words)
        W = sum(weight(c) for c in chunks); t = lead
        for c in chunks:
            d = total * weight(c) / W
            events.append((t, t + d, " ".join(c))); t += d
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Word,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,7,3,2,60,60,560,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [f"Dialogue: 0,{ts(a)},{ts(b)},Word,,0,0,0,,{t.replace(chr(10), ' ')}" for a, b, t in events]
    return head + "\n".join(lines) + "\n", events


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("narration"); ap.add_argument("--out", required=True)
    ap.add_argument("--audio"); ap.add_argument("--duration", type=float); ap.add_argument("--words")
    ap.add_argument("--font", default="Inter Display ExtraBold"); ap.add_argument("--size", type=int, default=84)
    ap.add_argument("--words-per-chunk", type=int, default=2); ap.add_argument("--lead", type=float, default=0.0)
    a = ap.parse_args()
    text = open(a.narration, encoding="utf-8").read().strip()
    wt = json.load(open(a.words)) if a.words else None
    total = a.duration or (media_duration(a.audio) if a.audio else None)
    if not wt and not total:
        total = len(text.split()) / 2.6   # typical narration pace of the reference: ~2.6 words/s
        print(f"no timing source: assuming {total:.1f}s at 2.6 words/s")
    ass, ev = build(text, total, wt, a.words_per_chunk, a.font, a.size, a.lead)
    open(a.out, "w", encoding="utf-8").write(ass)
    print(f"{len(ev)} subtitle chunks -> {a.out}")
