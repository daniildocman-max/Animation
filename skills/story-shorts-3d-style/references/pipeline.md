# Production pipeline: project JSON → shots → final video

Contents: 1. Tools · 2. Project JSON · 3. Characters · 4. Shots (cast, props, lighting, camera) ·
5. Render modes and timing · 6. Subtitles and assembly · 7. Limits and how to go beyond them

## 1. Tools

| Script | Runs with | Does |
|---|---|---|
| `scripts/faces.py OUT` | python3 + Pillow | Face-sprite atlas (16 expressions × closed/open mouth) |
| `scripts/build_shot.py project.json --shot ID --out DIR` | `pip install bpy` **or** `blender -b -P build_shot.py -- …` | Builds one shot (.blend), renders stills or the full shot (frames + mp4) |
| `scripts/subtitles.py narration.txt --audio voice.wav --out subs.ass` | python3 + ffprobe | Word-by-word subtitles in the reference style |
| `scripts/assemble.py s01.mp4 s02.mp4 … --voice voice.wav --subs subs.ass --out final.mp4` | ffmpeg | Dissolves/cuts, 1080×1920 @30, −14 LUFS, burnt subtitles |
| `scripts/analyze.py`, `summarize.py`, `shots.py`, `palette.py` | python3 + opencv | Per-frame analysis of new competitor videos (to extend the style knowledge) |

Install once: `pip install bpy pillow opencv-python-headless` and ffmpeg. bpy needs the Python version
its wheel was built for (Blender 5.x ↔ Python 3.13; Blender 4.x ↔ 3.11). If pip can't install it, use
the Blender app: `blender -b -P scripts/build_shot.py -- project.json --shot s01 --out renders`.
On a headless Linux box without GPU, EEVEE needs `libegl1 libegl-mesa0 libgl1-mesa-dri` and is slow; use
Cycles there (the default for draft/preview).

## 2. Project JSON

```json
{
  "title": "Why the tree attracts cars",
  "fps": 30,
  "dissolve_frames": 9,
  "characters": { "hero": { … }, "sheriff": { … } },
  "shots": [ { "id": "s01", "duration": 2.6, … }, … ]
}
```
`duration` is **screen time** in seconds; build_shot adds `dissolve_frames` of tail to every shot
except the last, assemble.py overlaps exactly that much. Sum of durations ≈ voice-over length.

## 3. Characters

```json
"hero": {
  "body_color": "#F2C230",        // costume colour = identity (keep unique per character)
  "hat": "cap",                   // none | cap | tophat | bowler | beanie | helmet | chef | cowboy | bun
  "hat_color": "#D33A2C",
  "hat_band": "#B3202A",          // tophat ribbon (optional)
  "hair_color": "#6B4024",        // optional hair cap (hidden by most hats)
  "belt_color": "#2B3A67",        // optional belt/waistband
  "body_shape": [0.36, 0.30, 0.40],  // x,y,z radii of the bean body; wider = boss/fat, narrower = kid
  "skin": "#FFFFFF",              // head colour (keep white — it is the brand)
  "scale": 1.0                    // 0.8 kid, 1.15 big guy
}
```
Per-shot overrides: `"cast": [{"id": "hero", "override": {"hat": "none"}}]`.

### Expressions (face atlas)
`neutral, smirk, happy, laugh, shock, scared, angry, bored, skeptical, sad, wink, nervous,
determined, fixated, sleep, smug` — each has an open-mouth variant used automatically for lip-sync.
Map emotions per `references/master_style_guide.md` §13 (e.g. sly → smirk/wink, fear → scared/shock).

### Poses
`idle, hands_hips, point_up, point_fwd, arms_up, shrug, hold, cross_arms, head_scratch, wave`.
Pose changes snap in ~5 frames (the reference keeps bodies stiff and changes poses quickly).

## 4. Shots

```json
{
  "id": "s03",
  "duration": 2.8,
  "lighting": "night",            // day | golden | sunset | night | storm | interior_warm | space
  "sky_zenith": "#0B1030", "sky_horizon": "#253C78",   // optional overrides
  "ground": "#2B3A2A",            // null for no ground (interiors built from boxes, space)
  "lights": [ {"pos": [1.2, -1, 2.2], "color": "#FFB060", "power": 300, "kind": "POINT"} ],
  "props": [ … ],
  "cast": [ … ],
  "camera": { … },
  "cut_in": false                 // true = this shot starts with a hard cut (pass to assemble --cuts)
}
```

### cast entry
```json
{
  "id": "hero",
  "pos": [0, 0, 0],                              // or "move" for walking
  "move": [[0, [2, 1, 0]], [1.8, [0, 0, 0]]],     // [time s, [x,y,z]]; legs walk automatically while moving
  "facing": 15,                                    // degrees; 0 = faces camera side (-Y)
  "facing_keys": [[0, 0], [1.2, 40]],
  "expr": [[0, "smirk"], [1.4, "shock"]],         // [time, expression]
  "talk": [[0.2, 1.3]],                            // lip-sync windows (when THIS character speaks)
  "pose": [[0, "hands_hips"], [1.4, "arms_up"]],
  "lean": [[1.0, 0], [1.3, -15]]                  // body tilt (laugh back = negative, bow = positive)
}
```
Coordinates: metres, Z up, characters ~2.1 m tall, the camera usually looks toward +Y.

### props
| type | keys |
|---|---|
| `box` | pos, size [x,y,z], color, rough, metal |
| `cylinder` | pos, radius, height, color |
| `sphere` | pos, radius, color, emission (glowing lamps, sun disc, moon) |
| `tree` | pos, scale, color, trunk_color |
| `house` | pos, size [w,d,h], color, roof_color |
| `sign` | pos, text (use \n), color (board), text_color, text_size, glow, post (bool), rot |
| `text` | same as sign without board — floating diegetic text |
| `glb` | path to a .glb/.gltf asset, pos, scale, rot — **use real asset packs for rich environments** |
Add `"outline": true` to ink a prop (painterly "mode A"); default is no outline (current competitor mode B).

### camera
Presets (all eased in/out automatically):
```json
{"type": "push_in",   "target": "hero", "dist": [6, 4.6], "height": [0.15, 0.25], "angle": [0, 0], "lens": 32}
{"type": "pull_back", "target": [0,0,1.4], "dist": [4, 7]}
{"type": "orbit",     "target": "hero", "dist": [5.5, 5.5], "angle": [-20, 25]}
{"type": "crane_up",  "target": [0,0,1], "dist": [6, 8], "height": [0.4, 3.5]}      // reveal of scale
{"type": "track",     "target": [0,0,1.4], "track": [3, 0, 0]}                        // slide sideways
{"type": "static",    "target": "hero"}                                                // still drifts slightly
```
`target` = character id (aims at the face) or xyz. `height` is a fraction of distance
(0.15 = slightly above eye level, the reference's default). `angle` rotates around the target.
`shake`: 0.03 adds handheld shake (impacts, trains). Full control:
`"keys": [[0, [x,y,z], "hero"], [1.5, [x,y,z], [0,2,1]]]`.
Shot-type guide → `references/camera_and_lighting.md`.

## 5. Render modes and timing

| --quality | Res | Engine | Use |
|---|---|---|---|
| `draft` | 367×653 | Cycles 6 spp CPU | animatic / timing check (~2–4 s per frame on 4 CPU cores) |
| `preview` | 540×960 | Cycles 12 spp | look check |
| `final` | 1080×1920 | EEVEE (GPU) | delivery — run on a machine with a GPU |

`--stills 0,1.5,2.6` renders only those moments (fast look check before committing to a full render).
`--blend-only` writes shot.blend so the user can open and refine it in Blender.
A 60 s film = ~1 800 frames: draft on CPU ≈ 1–2 h; final EEVEE on a GPU ≈ 15–40 min.

## 6. Subtitles and assembly
1. Voice-over: the user's recording or a TTS export (wav/mp3). Word timings JSON from the TTS/aligner
   gives exact subtitle sync (`--words`); otherwise timing is proportional.
2. `python3 subtitles.py narration.txt --audio voice.wav --out subs.ass`
3. `python3 assemble.py renders/s01/shot.mp4 … --voice voice.wav --subs subs.ass --cuts 9,14 --out final.mp4`
   Optional `--music bed.mp3 --music-db -20`.

## 7. Limits and how to go beyond them
- Characters, hats, faces, poses, walking, lip-sync, cameras, light presets and simple props are automated.
- Rich environments (castles, cities, vehicles, spaceships) need assets: import `.glb` props, or build in
  Blender by hand from `shot.blend`. Free sources: Poly Haven, Kenney, Quaternius, Sketchfab (check licences).
- Effects such as explosions, money rain, smoke, sparks, shock lines: either add in Blender on the
  generated .blend, or composite 2D overlays in post with ffmpeg. Describe them in the storyboard so the
  user knows what's manual.
- Physics gags (cars flipping, buildings collapsing) are keyframed by hand in Blender or done as 2D.
