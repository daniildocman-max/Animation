# Word-level timings for a voice-over (Russian). Prints segments and writes [[start, end, word], ...] JSON.
# Setup (once per session, ~3 min):  python3 -m venv /tmp/wvenv && /tmp/wvenv/bin/pip install -q faster-whisper
# Usage: /tmp/wvenv/bin/python tools/transcribe.py audio/<name>_voice.mp3 frames/<name>_words.json [model=medium]
import sys, json, subprocess
import numpy as np
from faster_whisper import WhisperModel
src, out = sys.argv[1], sys.argv[2]
model = sys.argv[3] if len(sys.argv) > 3 else 'medium'
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
audio = np.frombuffer(raw, dtype=np.float32)
segs, _ = WhisperModel(model, device='cpu', compute_type='int8').transcribe(audio, language='ru', word_timestamps=True, beam_size=5)
words = []
for s in segs:
    print(f'[{s.start:.2f}-{s.end:.2f}] {s.text}')
    words += [[round(w.start, 2), round(w.end, 2), w.word.strip()] for w in s.words]
json.dump(words, open(out, 'w'), ensure_ascii=False)
print(' '.join(f'{a}:{w}' for a, _, w in words))
