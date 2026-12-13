// Deterministic 3D camera, periodic Fourier trajectories, and state evaluation for v0.
(function (ns) {

const DEFAULT_PARAMS = {
  // Camera intrinsics & pose (fitted to 1.195 px RMS against 28 room grid constraints)
  fovDeg: 36.32,
  yawDeg: 25.133,
  pitchDeg: -6.392,
  rollDeg: -0.075,

  // Room wireframe corridor (X_left = -1.0)
  bgR: 3,
  bgG: 4,
  bgB: 135,
  lineR: 239,
  lineG: 252,
  lineB: 255,
  xLeftWall: -1.0,
  yFloor: -0.4070,
  yCeil: 0.7971,
  dxRoom: 0.2981,
  dyRoom: 0.3010,
  dzRoom: 0.4187,
  gridZOffset: 0.9862,
  gridSpeed: 1.9938, // dzRoom / 0.21s

  // Trail geometry
  trailCount: 64,
  dtSlice: 0.02,
  dzTrail: 0.024,

  // Eye plane depths & world sizes
  leftEyeZ: 1.00,
  rightEyeZ: 0.972,
  eyeW: 0.141,
  eyeH: 0.146,

  // Mouth depths & luma-depth displacement
  mouthClosedZ: 0.985,
  mouthOpenZ: 1.022,
  lumaDepth: 0.0025,
};

// Fitted 6-harmonic Fourier coefficients (T = 1.68s) from train frames 0..66 + f=0 trail knots
const LE_T = 1.68;
const LE_COEF_X = [
  -0.7425599, 0.0146671, 0.0040512, -0.0140557, 0.020393,
  -0.0151514, -0.0054344, 0.004269, -2.38e-5, -0.0027888,
  0.0025191, 0.0002799, -0.0017421
];
const LE_COEF_Y = [
  0.139581, 0.0313514, 0.0132007, -0.0048347, -0.0226577,
  -0.0081825, 0.0133345, 0.0050882, -0.0033455, -0.0006169,
  -0.0048583, 0.0006209, -0.0006435
];

const RE_COEF_X = [
  -0.3212389, 0.0175615, 0.0079777, -0.0074202, 0.0117213,
  -0.0034632, -0.0041307, -0.0004399, -0.0030658, 0.0016772,
  0.0002499, -0.0007718, -0.0010835
];
const RE_COEF_Y = [
  0.1419102, -0.0117627, 0.0291529, 0.018396, -0.0182476,
  0.00749, 0.0055045, -0.0007926, 0.0011106, -0.000356,
  0.0006439, 0.000124, -6.39e-5
];

function evalFourier(t, T, coef) {
  const w = (2 * Math.PI) / T;
  let v = coef[0];
  const nHarm = (coef.length - 1) >> 1;
  for (let k = 1; k <= nHarm; k++) {
    const a = coef[2 * k - 1];
    const b = coef[2 * k];
    v += a * Math.cos(k * w * t) + b * Math.sin(k * w * t);
  }
  return v;
}

function posMod(x, m) {
  return ((x % m) + m) % m;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Piecewise smooth Hermite/cosine interpolation for keyframed curves
function interpPeriodicKeyframes(t, T, keys) {
  const phase = posMod(t, T);
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (phase >= k0[0] && phase <= k1[0]) {
      const u = (phase - k0[0]) / Math.max(1e-6, k1[0] - k0[0]);
      const s = u * u * (3 - 2 * u);
      return k0[1] + (k1[1] - k0[1]) * s;
    }
  }
  return keys[0][1];
}

// Gaze keyframes (t_s in [0, 1.68], value in [-1, 1]) measured from right_eye_grid & left_eye_grid
const LE_GAZE_X = [
  [0.00, 0.65], [0.24, 0.55], [0.36, 0.05], [0.48, -0.70],
  [0.64, -0.15], [0.76, 0.55], [0.90, 0.55], [1.08, 0.25],
  [1.24, 0.00], [1.44, 0.35], [1.68, 0.65],
];
const LE_GAZE_Y = [
  [0.00, 0.05], [0.24, 0.25], [0.48, -0.15], [0.72, 0.00],
  [1.04, 0.35], [1.24, -0.10], [1.48, 0.00], [1.68, 0.05],
];
const RE_GAZE_X = [
  [0.00, 0.05], [0.14, 0.78], [0.26, 0.65], [0.38, -0.68],
  [0.52, -0.25], [0.64, -0.58], [0.76, -0.05], [0.90, 0.15],
  [1.06, 0.58], [1.24, 0.10], [1.46, 0.00], [1.68, 0.05],
];
const RE_GAZE_Y = [
  [0.00, 0.05], [0.24, 0.05], [0.48, -0.35], [0.64, -0.42],
  [0.84, -0.15], [1.06, 0.42], [1.28, 0.25], [1.50, 0.10], [1.68, 0.05],
];

// Mouth 42-frame (0.84s) cycle state:
// Phase [0.00 .. 0.44s] (f=0..22): MouthOpen trail active; MouthClosed drifts right/back in front until f=21..22 intersection.
// Phase [0.46 .. 0.84s] (f=23..41): MouthClosed trail active; MouthOpen emerges from behind k=8 at f=30 (0.60s) -> k=1 at f=42 (0.84s).
const T_MOUTH = 0.84;

const MO_H_KEYS = [
  [0.00, 0.220], [0.06, 0.480], [0.14, 0.625], [0.30, 0.540],
  [0.42, 0.345], [0.44, 0.300], [0.58, 0.120], [0.64, 0.145],
  [0.72, 0.180], [0.80, 0.210], [0.84, 0.220],
];
const MO_W_KEYS = [
  [0.00, 0.300], [0.14, 0.302], [0.30, 0.292], [0.42, 0.268],
  [0.44, 0.252], [0.60, 0.035], [0.66, 0.075], [0.74, 0.135],
  [0.80, 0.250], [0.84, 0.300],
];
const MO_X_KEYS = [
  [0.00, -0.606], [0.14, -0.622], [0.30, -0.666], [0.42, -0.669],
  [0.44, -0.659], [0.60, -0.450], [0.70, -0.470], [0.78, -0.560],
  [0.84, -0.606],
];
const MO_Y_TOP_KEYS = [
  [0.00, -0.042], [0.06, 0.095], [0.14, 0.158], [0.30, 0.105],
  [0.42, -0.005], [0.44, -0.028], [0.60, -0.095], [0.72, -0.065],
  [0.84, -0.042],
];
const MO_OPEN_AMT_KEYS = [
  [0.00, 0.48], [0.06, 0.90], [0.14, 1.00], [0.28, 0.92],
  [0.40, 0.45], [0.42, 0.32], [0.44, 0.10], [0.58, 0.75],
  [0.76, 0.60], [0.84, 0.48],
];

// Active mouth trail state for any time t
function evalMouthAt(t, params = DEFAULT_PARAMS) {
  const phase = posMod(t, T_MOUTH);
  const openAmt = interpPeriodicKeyframes(phase, T_MOUTH, MO_OPEN_AMT_KEYS);

  // MouthOpen quad geometry
  const moX = interpPeriodicKeyframes(phase, T_MOUTH, MO_X_KEYS);
  const moYTop = interpPeriodicKeyframes(phase, T_MOUTH, MO_Y_TOP_KEYS);
  const moW = interpPeriodicKeyframes(phase, T_MOUTH, MO_W_KEYS);
  const moH = interpPeriodicKeyframes(phase, T_MOUTH, MO_H_KEYS);

  // MouthOpen Z: during 0..0.44 it sits at mouthOpenZ; during 0.58..0.84 it advances from back (+0.115) to +0.010
  let moZ = params.mouthOpenZ;
  if (phase > 0.45) {
    const u = smoothstep(0.58, 0.84, phase);
    moZ = params.mouthClosedZ + (1 - u) * 0.125 + u * 0.012;
  }

  // MouthClosed quad geometry:
  // Active trail on [0.46 .. 0.84), drifting front quad on [0.00 .. 0.44]
  let mcX, mcYTop, mcW, mcH, mcZ;
  if (phase >= 0.45) {
    const u = (phase - 0.46) / 0.38;
    mcX = -0.638 + u * 0.052;
    mcYTop = -0.058 + Math.sin(u * Math.PI) * -0.004 + u * 0.004;
    mcW = 0.242 - u * 0.025;
    mcH = 0.246 - u * 0.044;
    mcZ = params.mouthClosedZ;
  } else {
    const u = phase / 0.44;
    mcX = -0.586 + u * 0.072;
    mcYTop = -0.054;
    mcW = 0.217 - u * 0.036;
    mcH = 0.202 - u * 0.046;
    // Stays cleanly in front of moZ until 0.40s, then passes into moZ's luma-depth range at 0.41..0.44s
    mcZ = params.mouthClosedZ + smoothstep(0.39, 0.44, phase) * 0.036;
  }

  const isOpenPhase = phase < 0.45;
  return {
    phase,
    isOpenPhase,
    openAmt,
    openQuad: { x: moX, yTop: moYTop, z: moZ, w: moW, h: moH, lumaDepth: params.lumaDepth },
    closedQuad: { x: mcX, yTop: mcYTop, z: mcZ, w: mcW, h: mcH, lumaDepth: 0.0 },
  };
}

function evalEyesAt(t, params = DEFAULT_PARAMS, interact = null) {
  let lx = evalFourier(t, LE_T, LE_COEF_X);
  let ly = evalFourier(t, LE_T, LE_COEF_Y);
  let rx = evalFourier(t, LE_T, RE_COEF_X);
  let ry = evalFourier(t, LE_T, RE_COEF_Y);

  let lgx = interpPeriodicKeyframes(t, LE_T, LE_GAZE_X);
  let lgy = interpPeriodicKeyframes(t, LE_T, LE_GAZE_Y);
  let rgx = interpPeriodicKeyframes(t, LE_T, RE_GAZE_X);
  let rgy = interpPeriodicKeyframes(t, LE_T, RE_GAZE_Y);

  if (interact && interact.active) {
    lx = -0.75 + interact.pointerX * 0.08;
    ly = 0.14 + interact.pointerY * 0.08;
    rx = -0.34 + interact.pointerX * 0.08;
    ry = 0.14 + interact.pointerY * 0.08;
    lgx = rgx = Math.max(-1, Math.min(1, interact.pointerX * 1.1));
    lgy = rgy = Math.max(-1, Math.min(1, -interact.pointerY * 0.8));
  }

  return {
    left: { x: lx, yTop: ly, z: params.leftEyeZ, w: params.eyeW, h: params.eyeH, gazeX: lgx, gazeY: lgy },
    right: { x: rx, yTop: ry, z: params.rightEyeZ, w: params.eyeW, h: params.eyeH, gazeX: rgx, gazeY: rgy },
  };
}

// Build complete 4x4 View-Projection matrix (column-major for WebGL)
function buildViewProjMatrix(params, orbitYawDeg = 0, orbitPitchDeg = 0, aspect = 1.0) {
  const f = 1.0 / Math.tan((params.fovDeg * Math.PI) / 360.0); // 1/tan(vfov/2) = f_px / 600
  const near = 0.05;
  const far = 50.0;

  // Perspective matrix:
  // - Landscape / square (aspect >= 1): match vertical FOV and widen horizontal FOV naturally
  // - Portrait mobile (aspect < 1): preserve horizontal FOV (+ padding) so eyes & mouth never clip off-screen
  const nf = 1.0 / (near - far);
  const safeAspect = Math.max(0.25, aspect);
  let scaleX, scaleY;
  if (safeAspect < 1.0) {
    const mobileScale = Math.max(0.75, 0.72 + 0.16 * safeAspect);
    scaleX = f * mobileScale;
    scaleY = f * mobileScale * safeAspect;
  } else {
    scaleX = f / safeAspect;
    scaleY = f;
  }
  const P = [
    scaleX, 0, 0, 0,
    0, scaleY, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ];

  // Rotation Rz(roll) * Rx(pitch) * Ry(yaw)
  // Note: in our Python world coords, +Z is forward into tunnel, while WebGL clip space looks down -Z_cam.
  // So we flip Z_cam -> -Z_cam in view matrix!
  const yaw = ((params.yawDeg + orbitYawDeg) * Math.PI) / 180;
  const pitch = ((params.pitchDeg + orbitPitchDeg) * Math.PI) / 180;
  const roll = (params.rollDeg * Math.PI) / 180;

  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);

  // Row-major R from our Python fit:
  // Ry = [[cy,0,sy],[0,1,0],[-sy,0,cy]]
  // Rx = [[1,0,0],[0,cp,-sp],[0,sp,cp]]
  // Rz = [[cr,-sr,0],[sr,cr,0],[0,0,1]]
  const mul3 = (A, B) => {
    const C = new Float64Array(9);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        C[r * 3 + c] = A[r * 3 + 0] * B[0 * 3 + c] + A[r * 3 + 1] * B[1 * 3 + c] + A[r * 3 + 2] * B[2 * 3 + c];
      }
    }
    return C;
  };
  const Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const Rx = [1, 0, 0, 0, cp, -sp, 0, sp, cp];
  const Rz = [cr, -sr, 0, sr, cr, 0, 0, 0, 1];
  const R = mul3(Rz, mul3(Rx, Ry));

  // WebGL View matrix V: X_gl = X_cam, Y_gl = Y_cam, Z_gl = -Z_cam
  const V = [
    R[0],  R[3], -R[6], 0,
    R[1],  R[4], -R[7], 0,
    R[2],  R[5], -R[8], 0,
    0,     0,     0,    1,
  ];

  // Multiply P * V (both column-major)
  const VP = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      VP[c * 4 + r] =
        P[0 * 4 + r] * V[c * 4 + 0] +
        P[1 * 4 + r] * V[c * 4 + 1] +
        P[2 * 4 + r] * V[c * 4 + 2] +
        P[3 * 4 + r] * V[c * 4 + 3];
    }
  }
  return VP;
}

ns.DEFAULT_PARAMS = DEFAULT_PARAMS;
ns.evalFourier = evalFourier;
ns.evalMouthAt = evalMouthAt;
ns.evalEyesAt = evalEyesAt;
ns.buildViewProjMatrix = buildViewProjMatrix;
})(window.V0 = window.V0 || {});
