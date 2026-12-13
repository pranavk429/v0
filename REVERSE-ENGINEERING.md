# Reverse Engineering Report: `v0.mp4`

## 1. Source Clip Overview & Split Discipline

- **Input**: `/Users/pranav1296/Downloads/v0.mp4`
- **Format & Stream**: H.264 (`yuv420p`), `1200×1200` px (`SAR 1:1`), constant `50/1` fps, `84` display frames (`id = 0..83`), duration `1.680 s` (`pts = 0.00..1.66 s`).
- **Train / Holdout Split**:
  - Train split (`0.00–1.32 s`, `id = 0..66`): `24` sampled train frames plus dense local extractions (`0..66`).
  - Holdout split (`1.34–1.66 s`, `id = 67..83`): `6` sampled test frames (`67, 71, 74, 77, 80, 83`) reserved strictly until final evaluation.

---

## 2. Observed Measurements (Direct Pixel & Timing Evidence)

### 2.1 Background 3D Wireframe Corridor
- **Colors**: Deep cobalt background RGB `(3, 4, 135)` (`#030487`), wireframe lines RGB `(239, 252, 255)` (`#effcff`), ~`1.5 px` stroke width.
- **Static Longitudinal Rays** (measured from multi-frame minimum `R` channel across `f=0..66`):
  - `wall_top`: `y = +0.174669*x + 138.12`
  - `wall_mid`: `y = -0.097475*x + 537.36`
  - `wall_bot` (left-wall / floor corner): `y = -0.361846*x + 925.18`
  - `ceil_1` (left wall row 3): `y = +0.454101*x - 272.87`
  - `ceil_2` (left-wall / ceiling corner): `y = +0.774387*x - 728.60`
  - `ceil_3` (ceiling col 1): `y = +1.102828*x - 1216.59`
  - `floor_1`: `y = -0.510779*x + 1144.02`
  - `floor_2`: `y = -0.867483*x + 1669.03`
  - `floor_3`: passes through `(1193, 1195)`.
- **Convergence**: Longitudinal rays intersect near off-screen vanishing point `VP_z ≈ (1467, 394)`.
- **Transverse Grid Motion** (measured on left wall `y = 300, 450` and floor):
  - Transverse lines step deeper along `+Z` (toward `VP_z`) at `~10.5` frames per cell (`0.21 s` per cell).
  - Left-wall line at `y=450` crosses `x=0.0` at `f=2`, `f=23`, `f=45`, `f=55` and `x=18.5` at `f=13`, `f=34`, `f=66`.
  - **Source Capture Anomaly**: In the background grid region (`x < 160`), `f=43` is a near-identical duplicate of `f=42` (`MAE = 0.011`), shifting the background grid by 1 frame (`+0.02 s`) relative to the mouth loop from `f=43` onward.

### 2.2 Foreground Windows & Chrome Proportions
- All foreground objects are flat 3D quads textured with a classic **Windows 95/98 Media Player** (`mplayer.exe`) frame:
  - Titlebar gradient `#0429a3 -> #0a7ed2`, `"Media Player"` label, `[_][□][X]` buttons (`~5.3%` height).
  - Menu bar `File Edit Device Scale Help` (`~5.0%` height).
  - Client viewport (`~71.2%` height) displaying quantized low-resolution (`~48×36` texel blocks, nearest-neighbor upscaled) eye or mouth imagery.
  - Seek bar track + `< >` arrows + 9 transport buttons (`~18.5%` height).
- **Eye Windows (`LeftEye`, `RightEye`)**:
  - `f=0` corners: `LeftEye` `x=204..385, y=130..367` (`w=181, h=222..237`); `RightEye` `x=838..1104, y=91..381` (`w=266, h=263..290`).
  - `LeftEye` and `RightEye` animate independently over an `84`-frame (`1.68 s`) cycle, with `f=0`'s visible trail (`k=0..26`) recovering the `t = 1.16..1.68 s` rise back to `f=0`.
- **Mouth Windows (`MouthClosed`, `MouthOpen`)**:
  - **Period**: Exact `42`-frame (`0.84 s`) cycle (`Mouth` region MAE between `f` and `f+42` is `4.15–5.81` across `f=0, 3, 10, 20`).
  - **Phase A (`f=0..22`, `0.00–0.44 s`)**: `MouthOpen` expands vertically (`h_L = 323 px` at `f=0` -> peak `857 px` at `f=7` -> `436 px` at `f=22`), leaving a `1..22`-slice trail behind it. Meanwhile a single `MouthClosed` window sits in front (`x_L = 404 -> 519`) until `f=21..22`, when `MouthOpen`'s bright teeth & lower lip occlude `MouthClosed` while `MouthClosed` remains visible inside `MouthOpen`'s pure-black mouth opening (`zoom_f21.png`, `zoom_f22.png`).
  - **Phase B (`f=23..41`, `0.46–0.82 s`)**: `MouthClosed` becomes the front trail (`1..19` slices). At `f=30..41`, a small `MouthOpen` window emerges behind slice `k ≈ 8` (`x ≈ 735`), scales up, and advances forward to `k=1` by `f=42 (= 0)`.

---

## 3. Derived Values & Fitted Models

- **3D Pinhole Camera** (least-squares fit to `28` room constraints, **RMS = `1.195 px`**):
  - `f_px = 1828.95 px` (`vFOV = 36.32°` at `1200×1200`)
  - `yaw = 25.133°`, `pitch = -6.392°`, `roll = -0.075°`
- **Normalized Room Box** (`X_left = -1.0`):
  - `yFloor = -0.4070`, `yCeil = +0.7971` (`4` cells tall: `dy = 0.3010`)
  - `dx = 0.2981` (square cross-section cells `dx ≈ dy`), `dz = 0.4187`
  - `gridZOffset = 0.9862`, `gridSpeed = 1.9938 units/s` (`dz / 0.21 s`).
- **3D Window Scales & Depths**:
  - `LeftEye` (`z = 1.00`) and `RightEye` (`z = 0.972`) share nearly identical `~1:1` world dimensions (`W = 0.141, H = 0.146`); the `1.45×` apparent screen size difference (`266 px` vs `181 px`) is purely perspective foreshortening from the `25.1°` camera yaw.
  - `LeftEye` and `RightEye` `X(t), Y(t)` trajectories are fitted with `6`-harmonic periodic Fourier series (`T = 1.68 s`), achieving `RMS_X = 2.3 px, RMS_Y = 3.4 px` (`LeftEye`) and `RMS_X = 2.4 px, RMS_Y = 1.2 px` (`RightEye`).
  - Trail step: `dzTrail = 0.024` world units per `0.02 s` slice (`N = 64` slices, tuned via `vre.py optimize`).

---

## 4. Inferred Mechanics & Design Choices

- **3D History Trail (`t - k*dt`)**: Each slice `k = 0..63` evaluates the window's past state at `t - k * 0.02 s` and offsets its depth by `+k * dzTrail`, reproducing the curved ribbon trails, variable slice spacing during rapid lateral sweeps, and gaze history along the eye trails.
- **Luma-to-Depth Displacement (`gl_FragDepth`)**: To reproduce the `f=21..22` interpenetration where `MouthOpen`'s bright teeth & lips occlude `MouthClosed` while `MouthClosed` shows through `MouthOpen`'s dark mouth interior (without exposing the blue grid behind), the fragment shader adds `u_lumaDepth * (1.0 - luma)` to `gl_FragDepth`.
- **Procedural Offline Textures (`src/textures.js`)**: Instead of shipping cropped video frames, the Windows 95 Media Player chrome (`256×256`) and organic `144×108 -> 48×36` downsampled Eye (gaze-parameterized, with iris stroma fibers, limbus shadow, upper-lid fold, and sclera shading) and Mouth (rounded curved enamel teeth, gum shading, wet lip speculars) textures are generated procedurally on offscreen software 2D canvases (`willReadFrequently: true`) and sampled with `gl.NEAREST`.
- **Full-Entity Cursor Tracking & Optimized Movement (`src/main.js`, `src/renderer.js`)**: Playback runs continuously (mouth talks on its `0.84 s` cycle and widescreen `12`-cell corridor grid glides at `1.9938 units/s`) while cursor movement alone (`pointermove`, no click required) drives both eyes' gaze, eye window positions, full `64`-slice mouth rotation & trail chase (`u_rot`), and subtle camera parallax. Eye gaze uses critically-damped springs (`stepSpring`, `stiffness = 20.0`) while head/mouth tracking uses a heavier critically-damped spring (`stiffness = 9.5`) with `Math.tanh` corner soft saturation and binary-search `cursorLog` linear interpolation (`sampleCursorAt`) across slices.
- **Strict Pause Freeze & Rendering Optimizations**: When paused (`!state.playing`), `rafLoop`, `pointermove`, and `pointerleave` ignore pointer updates so the paused pose remains strictly frozen. The WebGL2 renderer (`src/renderer.js`) reuses a pre-allocated `Float32Array` `gridBuffer` updated via `gl.bufferSubData` and deduplicates redundant texture binds via `lastTex`.

---

## 5. Verification Record & Unresolved Differences

### Quantitative Browser Evaluation (`vre.py compare`, 1200×1200 DPR 1, offline Chromium)
- **Train Split (`--limit 12`, `id = 0..66`)**:
  - `rgb = 0.1487`, `edge = 0.0216`, `temporal = 0.0903`, **`loss = 0.2046`**
  - Deterministic reverse-replay check passed (`0` JS/network errors).
- **Unseen Holdout Split (`--holdout`, `n = 6`, `id = 67, 71, 74, 77, 80, 83`)**:
  - `rgb = 0.1403`, `edge = 0.0223`, `temporal = 0.0700`, **`loss = 0.1865`**
  - Deterministic reverse-replay check passed (`0` JS/network errors).
- **Interactive Widescreen & Pause Verification (`file://`, `1600×900` Playwright)**:
  - Continuous cursor tracking (`TL` vs `BR`): full-frame MAE = `39.0321`, mouth-band MAE = `33.7130`, widescreen wireframe edges spanning both `x < 400` (`left_white = 2704`) and `x > 1200` (`right_white = 17126`).
  - Strict pause freeze (`Space` pause at `1.57s`, aggressive cursor sweeps across corners): pixel MAE = `0.000000` (`max_diff = 0`, `#time-label` stayed `'1.57s'`).
  - Unpause (`Space`): resumed cleanly with live tracking (`resume_diff = 38.5148`, `0` errors).

### Unresolved Differences / Limitations
1. **Procedural Eye & Mouth Imagery vs. Photographic Source**: Because the rebuild synthesizes `48×36` procedural eye/mouth textures rather than embedding raw video frames, fine photographic texture differences (exact eyelid shading, skin pores, and tooth curvature) account for the bulk of the ~`0.14` RGB MAE inside the face silhouette.
2. **Grid Duplicate Frame at `f=43`**: The continuous WebGL simulation advances the background grid smoothly at constant speed (`1.9938 units/s`), rather than replicating the source video's single duplicate grid frame at `f=43`.
3. **Unobserved Right Wall**: The right corridor wall is outside the source camera frustum on all frames and was inferred symmetrically (`6` cells wide) for interactive camera orbiting.
