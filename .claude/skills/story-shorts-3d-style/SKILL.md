---
name: story-shorts-3d-style
description: Makes 60-second vertical (9:16) animated story shorts in a specific style - flat-drawn white ball-head characters with 2D faces and rubber-hose limbs inside a lit 3D world, constant camera motion, 0.3 s dissolves, word-by-word subtitles, narrator voice-over and a twist ending. Turns the user's script or topic into storyboard, Blender scenes, rendered shots and an assembled video. Use this skill whenever the user says создай анимацию, сделай ролик, анимируй сценарий, сделай шортс/рилс, make an animation, animate this script, or sends a script/topic for an animated short, even without naming the style. Also use it to analyse new reference/competitor videos frame by frame and extend the style guide.
compatibility: Needs python3, ffmpeg, Pillow and Blender (pip install bpy, or the Blender app). A GPU makes final renders fast; CPU works for drafts.
---

# Story Shorts 3D Style

This skill carries a complete, measured description of a competitor's animation style (10 videos
analysed frame by frame) plus a working Blender pipeline that reproduces its look. The goal is the
user's **own** stories in a similar aesthetic — reuse the techniques, never the competitor's
characters, story lines, names or signs.

Talk to the user in their language (usually Russian). Keep explanations short; show results.

## Files

| Path | Read when |
|---|---|
| `references/master_style_guide.md` | **Always, first.** §0–2 look, §12 numbers, §13 toolkit (emotions, gags, transitions), §14 script formula and checklist |
| `references/pipeline.md` | Before writing project JSON or running any script |
| `references/animation_techniques.md` | Planning acting, timing, gags |
| `references/camera_and_lighting.md` | Choosing shot types, transitions, light |
| `references/environment_and_3d.md` | Designing locations and composition |
| `references/common_visual_style.md` | Comparing with reference numbers |
| `references/videos/video_01..10.md` | Need a concrete example of a scene type (timestamps, frame-by-frame breakdowns) |
| `assets/project_template.json` | Starting point for a new project |
| `scripts/` | Pipeline (see pipeline.md §1) |

## Main workflow: "создай анимацию" + script or topic

The user wants to send a script and get an animation without managing the process. Work end to end,
send progress artifacts as you go, and only stop to ask when something essential is missing.

### 1. Script → narration
- Topic only: write the narration yourself using the formula in master_style_guide §14.1
  (hook-action in the first line, mockery/stakes, escalation with 2–3 repeats, explanation insert,
  twist + ironic last line). ~150–170 words for 60 s.
- Script given: keep the user's words. Measure it: words ÷ 2.6 ≈ seconds. If it's far from 55–65 s or
  lacks a hook/twist, propose concrete edits in one short message but keep working with their version
  unless they say otherwise.
- Save `script.md` (narration only, one paragraph per beat).

### 2. Storyboard
Split narration into ~22–28 shots of 1.5–4 s (median ≈2.5 s; dialogue shots longer, action shorter).
For each shot decide: narration fragment, what we see, characters + expression + pose, camera preset,
lighting preset, transition (dissolve default; hard cut for impacts and for a fast modern-story edit),
and anything that needs manual work (explosions, crowds, vehicles). Use the toolkit in §13 — every film
needs at least: one scale reveal (crane/drone), one macro or cutaway "explanation" shot, one
exaggerated emotion effect, a time-of-day change, and the final reaction pose of the hero in the
foreground. Save `storyboard.md` as a table (# · time · narration · visual · camera · light · transition · notes).

### 3. Characters
2–4 characters, each identified by a unique hat + body colour (see pipeline.md §3). Pick expressions
from the atlas list; don't invent names the atlas lacks.

### 4. Project JSON
Copy `assets/project_template.json`, fill characters and shots per pipeline.md. Durations must add up
to the narration length (or the voice-over length if the user provided audio). Times inside a shot are
relative to the shot start.

### 5. Environment check (once per machine)
```bash
python3 -c "import bpy, PIL" || pip install bpy pillow
ffmpeg -version | head -1
```
If bpy can't install (Python version mismatch), use the Blender app (`blender -b -P …`, pipeline.md §1).
Headless Linux without GPU: render with Cycles (default for draft/preview).

### 6. Look check before spending render time
Render 1–2 stills of 3–4 representative shots (`--stills`), **look at them**, and fix framing,
characters hidden by props, faces turned away, wrong light. Send the user a contact sheet of the
stills. This is the cheapest place to catch mistakes — a full draft costs ~1–2 h of CPU.

### 7. Render
- Draft all shots: `--quality draft` (run shots in parallel, 2 processes on 4 cores; run in background).
- Every shot also writes `shot.blend` so the user (or a GPU machine) can render final quality:
  `blender -b renders/s01/shot.blend -a` or rerun build_shot with `--quality final`.

### 8. Voice, subtitles, assembly
- Voice-over: use the user's file if provided. Without one, build the animatic silent, timed at
  2.6 words/s, and say that a voice file (their recording or a TTS export, ideally with word timings)
  will be synced on the next pass. Don't fake a voice.
- `subtitles.py` → `subs.ass`; `assemble.py` → `final_draft.mp4` (dissolves, cuts list, −14 LUFS).
- Send the video. Report what is automated vs. what needs manual Blender work (effects, complex
  assets), and offer the next step: final render command, re-timing to the voice, fixes.

### Output folder
```
animations/<slug>/
  script.md  storyboard.md  project.json
  _assets/face_atlas.png
  renders/s01/{shot.blend, frames/, shot.mp4, still_*.png}
  subs.ass  final_draft.mp4  README.md   (how to render final + what's manual)
```

## Second workflow: analyse new reference videos
When the user sends more competitor videos: probe them (ffprobe), run `scripts/analyze.py` on every
frame, `summarize.py`, `shots.py`, `palette.py`; build contact sheets every 5th frame
(ffmpeg select + tile, label with the source frame number) and look at all of them; inspect complex
motions frame by frame. Write `video_NN.md` in the same structure as references/videos, then **append**
findings to the aggregate references and bump the version in master_style_guide §11 — don't rewrite
what's already known. Separate facts from assumptions and state coverage honestly.

## Quality bar (what makes it read as "this style")
- White ball heads with crisp 2D faces always visible to camera; expressions change instantly.
- Every shot has camera motion; dissolves ~9 frames; ~24 shots per minute.
- Saturated palette on a calmer base, one hot accent object, warm/cool contrast, visible light source.
- Bodies stiff, gags carried by faces, props and effects; exaggerate emotions with an effect.
- Subtitles 1–3 words, centred at ~70 % height; the composition keeps that band free.
- Hook in the first second, twist in the last ten, no outro.
