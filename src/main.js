// Application entry point: deterministic renderAt(seconds, params) + smooth cursor-chasing entity (frozen when paused).
(function (ns) {

const { DEFAULT_PARAMS, buildViewProjMatrix, evalEyesAt, evalMouthAt } = ns;
const { TextureManager } = ns;
const { TrailRenderer } = ns;

const canvas = document.getElementById('glcanvas');
const gl = canvas.getContext('webgl2', {
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
});

if (!gl) {
  throw new Error('WebGL2 is required');
}

const texMgr = new TextureManager(gl);
const renderer = new TrailRenderer(gl);

const hud = document.getElementById('hud');
const xLink = document.getElementById('x-link');
const btnPlay = document.getElementById('btn-play');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnReset = document.getElementById('btn-reset');
const btnHide = document.getElementById('btn-hide');
const btnFs = document.getElementById('btn-fs');
const scrub = document.getElementById('scrub');
const timeLabel = document.getElementById('time-label');

const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Critically-damped exponential spring helper for silky pointer response
function stepSpring(val, vel, target, stiffness, dt) {
  const omega = stiffness;
  const x = val - target;
  const exp = Math.exp(-omega * dt);
  const nextVal = target + (x + (vel + omega * x) * dt) * exp;
  const nextVel = (vel - omega * (vel + omega * x) * dt) * exp;
  return [nextVal, nextVel];
}

const state = {
  playing: !reducedMotion,
  time: 0,           // periodic playback clock [0..1.68)
  liveClock: 0,      // monotonic elapsed play time for smooth cursor trail interpolation
  lastTs: null,
  viewportAspect: 1.0,
  cursor: {
    targetX: 0,
    targetY: 0,
    targetWeight: 0,
    // Snappier spring for eye gaze, heavier spring for 3D head/mouth turn & chase
    gazeX: 0, gazeVX: 0,
    gazeY: 0, gazeVY: 0,
    headX: 0, headVX: 0,
    headY: 0, headVY: 0,
    weight: 0,
  },
  // Continuous monotonic cursor samples [{ clock, gazeX, gazeY, headX, headY, weight }]
  cursorLog: [],
};

if (reducedMotion) {
  btnPlay.textContent = 'Play';
}

let rafPending = false;
function scheduleRaf() {
  if (!rafPending && state.playing) {
    rafPending = true;
    requestAnimationFrame(rafLoop);
  }
}

function getLiveParams() {
  const isCompact = window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  if (isCompact) {
    return { ...DEFAULT_PARAMS, trailCount: 34, dzTrail: 0.038, dtSlice: 0.028 };
  }
  return { ...DEFAULT_PARAMS, trailCount: 48, dzTrail: 0.030, dtSlice: 0.024 };
}

function resizeCanvasToViewport() {
  const maxDpr = window.innerWidth < 768 ? 1.5 : 1.75;
  const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(window.innerWidth * dpr));
  const h = Math.max(1, Math.round(window.innerHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  state.viewportAspect = w / h;
}

function turnQuadAroundFace(tlX, tlYTop, tlZ, w, h, yawRad, pitchRad, shiftX, shiftY, shiftZ) {
  if (yawRad === 0 && pitchRad === 0 && shiftX === 0 && shiftY === 0 && shiftZ === 0) {
    return { x: tlX, yTop: tlYTop, z: tlZ, yaw: 0, pitch: 0 };
  }
  const px = -0.54;
  const py = 0.0;
  const pz = 1.00;

  const cx = tlX + 0.5 * w - px;
  const cy = tlYTop - 0.5 * h - py;
  const cz = tlZ - pz;

  const cp = Math.cos(pitchRad), sp = Math.sin(pitchRad);
  const ry1 = cy * cp - cz * sp;
  const rz1 = cy * sp + cz * cp;

  const cyaw = Math.cos(yawRad), syaw = Math.sin(yawRad);
  const rx2 = cx * cyaw + rz1 * syaw;
  const rz2 = -cx * syaw + rz1 * cyaw;

  return {
    x: px + rx2 - 0.5 * w + shiftX,
    yTop: py + ry1 + 0.5 * h + shiftY,
    z: pz + rz2 + shiftZ,
    yaw: yawRad,
    pitch: pitchRad,
  };
}

function computeEntitySnapshot(t, params, gazeX, gazeY, headX, headY, cursorW, liveClock = null) {
  const baseEyes = evalEyesAt(t, params);
  const mouth = evalMouthAt(t, params);

  // Subtle independent madman wobble active in live interactive mode (skipped in deterministic renderAt)
  let wobXL = 0, wobYL = 0, wobZL = 0, rollL = 0, scL = 1;
  let wobXR = 0, wobYR = 0, wobZR = 0, rollR = 0, scR = 1;
  let wobRollM = 0;
  let jitGXL = 0, jitGYL = 0, jitGXR = 0, jitGYR = 0;

  if (liveClock !== null) {
    const wt = liveClock;
    wobXL = 0.013 * Math.sin(10.7 * wt) + 0.007 * Math.cos(18.3 * wt);
    wobYL = 0.014 * Math.cos(9.1 * wt) + 0.008 * Math.sin(16.1 * wt);
    wobZL = 0.013 * Math.sin(7.3 * wt);
    rollL = 0.068 * Math.sin(8.2 * wt) + 0.035 * Math.cos(14.5 * wt);
    scL = 1.0 + 0.045 * Math.sin(9.8 * wt + 0.5);

    wobXR = 0.013 * Math.sin(9.9 * wt + 1.8) + 0.007 * Math.cos(17.1 * wt);
    wobYR = 0.014 * Math.cos(8.4 * wt + 2.4) + 0.008 * Math.sin(14.8 * wt);
    wobZR = 0.013 * Math.cos(6.9 * wt);
    rollR = 0.068 * Math.sin(7.6 * wt + 1.9) + 0.035 * Math.sin(13.4 * wt);
    scR = 1.0 + 0.045 * Math.cos(9.1 * wt + 1.3);

    wobRollM = 0.032 * Math.sin(7.5 * wt) + 0.015 * Math.cos(12.2 * wt);

    const dartL = Math.pow(Math.sin(wt * 2.6), 7) * 0.28;
    const dartR = Math.pow(Math.sin(wt * 2.9 + 1.2), 7) * 0.28;
    jitGXL = 0.17 * Math.sin(9.4 * wt) + 0.09 * Math.cos(16.7 * wt) + dartL;
    jitGYL = 0.14 * Math.cos(8.1 * wt) + 0.08 * Math.sin(14.3 * wt);
    jitGXR = 0.17 * Math.sin(8.7 * wt + 1.4) + 0.09 * Math.cos(15.3 * wt) + dartR;
    jitGYR = 0.14 * Math.cos(8.9 * wt + 2.2) + 0.08 * Math.sin(13.9 * wt);
  }

  if (cursorW <= 1e-5) {
    return {
      left: {
        ...baseEyes.left,
        x: baseEyes.left.x + wobXL,
        yTop: baseEyes.left.yTop + wobYL,
        z: baseEyes.left.z + wobZL,
        w: baseEyes.left.w * scL,
        h: baseEyes.left.h * scL,
        gazeX: Math.max(-1, Math.min(1, baseEyes.left.gazeX + jitGXL * 0.5)),
        gazeY: Math.max(-1, Math.min(1, baseEyes.left.gazeY + jitGYL * 0.5)),
        yaw: 0, pitch: 0, roll: rollL,
      },
      right: {
        ...baseEyes.right,
        x: baseEyes.right.x + wobXR,
        yTop: baseEyes.right.yTop + wobYR,
        z: baseEyes.right.z + wobZR,
        w: baseEyes.right.w * scR,
        h: baseEyes.right.h * scR,
        gazeX: Math.max(-1, Math.min(1, baseEyes.right.gazeX + jitGXR * 0.5)),
        gazeY: Math.max(-1, Math.min(1, baseEyes.right.gazeY + jitGYR * 0.5)),
        yaw: 0, pitch: 0, roll: rollR,
      },
      mouth: {
        ...mouth,
        openQuad: { ...mouth.openQuad, yaw: 0, pitch: 0, roll: wobRollM },
        closedQuad: { ...mouth.closedQuad, yaw: 0, pitch: 0, roll: wobRollM },
      },
    };
  }

  // Soft-saturated framing so entity tracks cleanly into corners without clipping out of viewport
  const sx = Math.tanh(headX * 1.15);
  const sy = Math.tanh(headY * 1.10);

  const headYaw = -sx * 0.44 * cursorW;
  const headPitch = sy * 0.28 * cursorW;
  const headShiftX = sx * 0.19 * cursorW;
  const headShiftY = sy * 0.11 * cursorW;
  const headLeanZ = -(0.03 + 0.09 * Math.min(1.2, Math.hypot(sx, sy))) * cursorW;

  const lT = turnQuadAroundFace(
    baseEyes.left.x + wobXL, baseEyes.left.yTop + wobYL, baseEyes.left.z + wobZL,
    baseEyes.left.w * scL, baseEyes.left.h * scL,
    headYaw, headPitch, headShiftX, headShiftY, headLeanZ
  );
  const rT = turnQuadAroundFace(
    baseEyes.right.x + wobXR, baseEyes.right.yTop + wobYR, baseEyes.right.z + wobZR,
    baseEyes.right.w * scR, baseEyes.right.h * scR,
    headYaw, headPitch, headShiftX, headShiftY, headLeanZ
  );

  const gxTarget = Math.max(-1, Math.min(1, gazeX * 1.15));
  const gyTarget = Math.max(-1, Math.min(1, -gazeY * 1.05));

  const left = {
    x: lT.x,
    yTop: lT.yTop,
    z: lT.z,
    w: baseEyes.left.w * scL,
    h: baseEyes.left.h * scL,
    yaw: lT.yaw,
    pitch: lT.pitch,
    roll: rollL,
    gazeX: Math.max(-1, Math.min(1, baseEyes.left.gazeX * (1 - cursorW) + gxTarget * cursorW + jitGXL)),
    gazeY: Math.max(-1, Math.min(1, baseEyes.left.gazeY * (1 - cursorW) + gyTarget * cursorW + jitGYL)),
  };

  const right = {
    x: rT.x,
    yTop: rT.yTop,
    z: rT.z,
    w: baseEyes.right.w * scR,
    h: baseEyes.right.h * scR,
    yaw: rT.yaw,
    pitch: rT.pitch,
    roll: rollR,
    gazeX: Math.max(-1, Math.min(1, baseEyes.right.gazeX * (1 - cursorW) + gxTarget * cursorW + jitGXR)),
    gazeY: Math.max(-1, Math.min(1, baseEyes.right.gazeY * (1 - cursorW) + gyTarget * cursorW + jitGYR)),
  };

  const moT = turnQuadAroundFace(
    mouth.openQuad.x, mouth.openQuad.yTop, mouth.openQuad.z,
    mouth.openQuad.w, mouth.openQuad.h,
    headYaw, headPitch, headShiftX, headShiftY, headLeanZ
  );
  const mcT = turnQuadAroundFace(
    mouth.closedQuad.x, mouth.closedQuad.yTop, mouth.closedQuad.z,
    mouth.closedQuad.w, mouth.closedQuad.h,
    headYaw, headPitch, headShiftX, headShiftY, headLeanZ
  );

  return {
    left,
    right,
    mouth: {
      phase: mouth.phase,
      isOpenPhase: mouth.isOpenPhase,
      openAmt: mouth.openAmt,
      openQuad: { ...mouth.openQuad, ...moT, roll: wobRollM },
      closedQuad: { ...mouth.closedQuad, ...mcT, roll: wobRollM },
    },
  };
}

function buildDrawListFromSnapshots(snapshots, params) {
  const list = [];
  const dz = params.dzTrail;
  const cur = snapshots[0];

  for (let k = 0; k < snapshots.length; k++) {
    const snap = snapshots[k];
    const zShift = k * dz;

    list.push({
      x: snap.left.x,
      yTop: snap.left.yTop,
      z: snap.left.z + zShift,
      w: snap.left.w,
      h: snap.left.h,
      yaw: snap.left.yaw,
      pitch: snap.left.pitch,
      roll: snap.left.roll || 0,
      tex: texMgr.getEyeTexture(snap.left.gazeX, snap.left.gazeY, 'L'),
      lumaDepth: 0,
    });
    list.push({
      x: snap.right.x,
      yTop: snap.right.yTop,
      z: snap.right.z + zShift,
      w: snap.right.w,
      h: snap.right.h,
      yaw: snap.right.yaw,
      pitch: snap.right.pitch,
      roll: snap.right.roll || 0,
      tex: texMgr.getEyeTexture(snap.right.gazeX, snap.right.gazeY, 'R'),
      lumaDepth: 0,
    });
  }

  if (cur.mouth.isOpenPhase) {
    list.push({
      x: cur.mouth.closedQuad.x,
      yTop: cur.mouth.closedQuad.yTop,
      z: cur.mouth.closedQuad.z,
      w: cur.mouth.closedQuad.w,
      h: cur.mouth.closedQuad.h,
      yaw: cur.mouth.closedQuad.yaw,
      pitch: cur.mouth.closedQuad.pitch,
      roll: cur.mouth.closedQuad.roll || 0,
      tex: texMgr.mouthClosedTex,
      lumaDepth: 0,
    });
  } else if (cur.mouth.phase >= 0.58) {
    list.push({
      x: cur.mouth.openQuad.x,
      yTop: cur.mouth.openQuad.yTop,
      z: cur.mouth.openQuad.z,
      w: cur.mouth.openQuad.w,
      h: cur.mouth.openQuad.h,
      yaw: cur.mouth.openQuad.yaw,
      pitch: cur.mouth.openQuad.pitch,
      roll: cur.mouth.openQuad.roll || 0,
      tex: texMgr.getMouthOpenTexture(cur.mouth.openAmt),
      lumaDepth: params.lumaDepth,
    });
  }

  for (let k = 0; k < snapshots.length; k++) {
    const mk = snapshots[k].mouth;
    const zShift = k * dz;
    if (mk.isOpenPhase) {
      list.push({
        x: mk.openQuad.x,
        yTop: mk.openQuad.yTop,
        z: mk.openQuad.z + zShift,
        w: mk.openQuad.w,
        h: mk.openQuad.h,
        yaw: mk.openQuad.yaw,
        pitch: mk.openQuad.pitch,
        roll: mk.openQuad.roll || 0,
        tex: texMgr.getMouthOpenTexture(mk.openAmt),
        lumaDepth: params.lumaDepth,
      });
    } else {
      list.push({
        x: mk.closedQuad.x,
        yTop: mk.closedQuad.yTop,
        z: mk.closedQuad.z + zShift,
        w: mk.closedQuad.w,
        h: mk.closedQuad.h,
        yaw: mk.closedQuad.yaw,
        pitch: mk.closedQuad.pitch,
        roll: mk.closedQuad.roll || 0,
        tex: texMgr.mouthClosedTex,
        lumaDepth: 0,
      });
    }
  }

  return list;
}

// Smooth linear interpolation in continuous cursorLog so trail ribbons never stutter on 60/120Hz screens
function sampleCursorAt(targetClock) {
  const log = state.cursorLog;
  if (log.length === 0) {
    return { gazeX: 0, gazeY: 0, headX: 0, headY: 0, weight: 0 };
  }
  if (targetClock >= log[0].clock) return log[0];
  const last = log[log.length - 1];
  if (targetClock <= last.clock) return last;

  // Binary search (log is ordered newest-first)
  let lo = 0, hi = log.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (log[mid].clock >= targetClock) lo = mid;
    else hi = mid;
  }
  const a = log[lo];
  const b = log[hi];
  const span = a.clock - b.clock;
  const u = span > 1e-6 ? (targetClock - b.clock) / span : 1.0;
  return {
    gazeX: b.gazeX + (a.gazeX - b.gazeX) * u,
    gazeY: b.gazeY + (a.gazeY - b.gazeY) * u,
    headX: b.headX + (a.headX - b.headX) * u,
    headY: b.headY + (a.headY - b.headY) * u,
    weight: b.weight + (a.weight - b.weight) * u,
  };
}

function clearCursorLog() {
  state.liveClock = 0;
  state.cursorLog = [];
}

function renderAnalytic(t, params) {
  const N = Math.round(params.trailCount);
  const snaps = new Array(N);
  for (let k = 0; k < N; k++) {
    snaps[k] = computeEntitySnapshot(t - k * params.dtSlice, params, 0, 0, 0, 0, 0);
  }
  const vp = buildViewProjMatrix(params, 0, 0, 1.0);
  renderer.render(vp, t, params, buildDrawListFromSnapshots(snaps, params));
}

function renderLive(t, params = getLiveParams()) {
  const N = Math.round(params.trailCount);
  const snaps = new Array(N);
  for (let k = 0; k < N; k++) {
    const sliceClock = state.liveClock - k * params.dtSlice;
    const cs = sampleCursorAt(sliceClock);
    snaps[k] = computeEntitySnapshot(
      t - k * params.dtSlice,
      params,
      cs.gazeX, cs.gazeY, cs.headX, cs.headY, cs.weight,
      sliceClock
    );
  }
  const head = sampleCursorAt(state.liveClock);
  const parallaxYaw = Math.tanh(head.headX * 1.1) * -4.2 * head.weight;
  const parallaxPitch = Math.tanh(head.headY * 1.1) * 3.0 * head.weight;
  const vp = buildViewProjMatrix(params, parallaxYaw, parallaxPitch, state.viewportAspect);
  renderer.render(vp, t, params, buildDrawListFromSnapshots(snaps, params));
}

// Deterministic harness entry point required by video-reverse-engineering compare/optimize
window.renderAt = function (seconds, paramOverrides = {}) {
  state.playing = false;
  hud.classList.add('hidden');
  if (xLink) xLink.classList.add('hidden');
  if (canvas.width !== 1200 || canvas.height !== 1200) {
    canvas.width = 1200;
    canvas.height = 1200;
  }
  state.viewportAspect = 1.0;
  const params = { ...DEFAULT_PARAMS, ...(paramOverrides || {}) };
  renderAnalytic(Number(seconds) || 0, params);
  gl.finish();
};

function rafLoop(ts) {
  rafPending = false;
  if (!state.playing) {
    state.lastTs = null;
    return;
  }

  if (state.lastTs == null) state.lastTs = ts;
  const dt = Math.min(0.05, Math.max(0.0005, (ts - state.lastTs) / 1000));
  state.lastTs = ts;

  const liveParams = getLiveParams();
  const c = state.cursor;
  [c.gazeX, c.gazeVX] = stepSpring(c.gazeX, c.gazeVX, c.targetX, 20.0, dt);
  [c.gazeY, c.gazeVY] = stepSpring(c.gazeY, c.gazeVY, c.targetY, 20.0, dt);
  [c.headX, c.headVX] = stepSpring(c.headX, c.headVX, c.targetX, 9.5, dt);
  [c.headY, c.headVY] = stepSpring(c.headY, c.headVY, c.targetY, 9.5, dt);
  c.weight += (c.targetWeight - c.weight) * Math.min(1, dt * 6.5);

  state.time = (state.time + dt) % 1.68;
  state.liveClock += dt;

  state.cursorLog.unshift({
    clock: state.liveClock,
    gazeX: c.gazeX,
    gazeY: c.gazeY,
    headX: c.headX,
    headY: c.headY,
    weight: c.weight,
  });
  const maxAge = liveParams.trailCount * liveParams.dtSlice + 0.25;
  while (state.cursorLog.length > 2 && state.liveClock - state.cursorLog[state.cursorLog.length - 1].clock > maxAge) {
    state.cursorLog.pop();
  }

  scrub.value = state.time.toFixed(2);
  timeLabel.textContent = `${state.time.toFixed(2)}s`;
  renderLive(state.time, liveParams);

  scheduleRaf();
}

// UI & Controls (frozen completely when paused!)
btnPlay.addEventListener('click', () => {
  state.playing = !state.playing;
  btnPlay.textContent = state.playing ? 'Pause' : 'Play';
  state.lastTs = null;
  if (state.playing) {
    scheduleRaf();
  } else {
    // Freeze cleanly on the exact current frame (zero idle GPU work when paused)
    renderLive(state.time);
  }
});

btnPrev.addEventListener('click', () => {
  state.playing = false;
  state.lastTs = null;
  btnPlay.textContent = 'Play';
  state.time = (state.time - 0.02 + 1.68) % 1.68;
  scrub.value = state.time.toFixed(2);
  timeLabel.textContent = `${state.time.toFixed(2)}s`;
  renderLive(state.time);
});

btnNext.addEventListener('click', () => {
  state.playing = false;
  state.lastTs = null;
  btnPlay.textContent = 'Play';
  state.time = (state.time + 0.02) % 1.68;
  scrub.value = state.time.toFixed(2);
  timeLabel.textContent = `${state.time.toFixed(2)}s`;
  renderLive(state.time);
});

scrub.addEventListener('input', () => {
  state.playing = false;
  state.lastTs = null;
  btnPlay.textContent = 'Play';
  state.time = parseFloat(scrub.value);
  timeLabel.textContent = `${state.time.toFixed(2)}s`;
  renderLive(state.time);
});

btnReset.addEventListener('click', () => {
  state.time = 0;
  state.lastTs = null;
  const c = state.cursor;
  c.targetX = 0; c.targetY = 0; c.targetWeight = 0;
  c.gazeX = 0; c.gazeVX = 0; c.gazeY = 0; c.gazeVY = 0;
  c.headX = 0; c.headVX = 0; c.headY = 0; c.headVY = 0;
  c.weight = 0;
  clearCursorLog();
  scrub.value = '0';
  timeLabel.textContent = '0.00s';
  if (!state.playing) {
    state.playing = !reducedMotion;
    btnPlay.textContent = state.playing ? 'Pause' : 'Play';
  }
  renderLive(state.time);
  scheduleRaf();
});

btnHide.addEventListener('click', () => hud.classList.toggle('hidden'));

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}
btnFs.addEventListener('click', toggleFullscreen);

function updatePointerTarget(clientX, clientY) {
  if (!state.playing) return; // Do not interact while paused!
  const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  const ny = -((clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  state.cursor.targetX = Math.max(-1, Math.min(1, nx));
  state.cursor.targetY = Math.max(-1, Math.min(1, ny));
  state.cursor.targetWeight = 1.0;
}

window.addEventListener('pointermove', (e) => updatePointerTarget(e.clientX, e.clientY));
canvas.addEventListener('pointerdown', (e) => updatePointerTarget(e.clientX, e.clientY));

document.addEventListener('pointerleave', () => {
  if (!state.playing) return;
  state.cursor.targetWeight = 0.0;
});

window.addEventListener('resize', () => {
  resizeCanvasToViewport();
  renderLive(state.time);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    btnPlay.click();
  } else if (e.code === 'ArrowLeft') {
    btnPrev.click();
  } else if (e.code === 'ArrowRight') {
    btnNext.click();
  } else if (e.key === 'h' || e.key === 'H') {
    hud.classList.toggle('hidden');
  } else if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
  } else if (e.key === 'r' || e.key === 'R') {
    btnReset.click();
  }
});

resizeCanvasToViewport();
renderLive(0);
scheduleRaf();
})(window.V0 = window.V0 || {});
