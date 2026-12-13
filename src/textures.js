// Procedural Windows 95/98 Media Player chrome and organic digitized-look 48x36 Eye & Mouth textures.
(function (ns) {

const WIN_W = 256;
const WIN_H = 256;
// Measured viewport bounds inside 256x256 Media Player frame
const VP_X = 6;
const VP_Y = 31;
const VP_W = 244;
const VP_H = 178;

// High-res painting buffer (144x108) downsampled to 48x36 for authentic digitized video texels
const HI_W = 144;
const HI_H = 108;
const LO_W = 48;
const LO_H = 36;

function drawBevelRect(ctx, x, y, w, h, light1, light2, dark1, dark2, fill) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = light1;
  ctx.fillRect(x, y, w - 1, 1);
  ctx.fillRect(x, y, 1, h - 1);
  if (light2) {
    ctx.fillStyle = light2;
    ctx.fillRect(x + 1, y + 1, w - 3, 1);
    ctx.fillRect(x + 1, y + 1, 1, h - 3);
  }
  ctx.fillStyle = dark2;
  ctx.fillRect(x, y + h - 1, w, 1);
  ctx.fillRect(x + w - 1, y, 1, h);
  if (dark1) {
    ctx.fillStyle = dark1;
    ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
    ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
  }
}

function createMediaPlayerChromeCanvas() {
  const c = document.createElement('canvas');
  c.width = WIN_W;
  c.height = WIN_H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;

  // Outer Win95/98 frame (#c7c7c7 sampled from frame)
  drawBevelRect(ctx, 0, 0, WIN_W, WIN_H, '#ffffff', '#dfdfdf', '#808080', '#404040', '#c7c7c7');

  // Title bar gradient (#0429a3 -> #0a7ed2)
  const grad = ctx.createLinearGradient(3, 0, WIN_W - 4, 0);
  grad.addColorStop(0, '#0429a3');
  grad.addColorStop(0.55, '#0256b7');
  grad.addColorStop(1, '#0a7ed2');
  ctx.fillStyle = grad;
  ctx.fillRect(3, 3, WIN_W - 6, 13);

  // Mini Media Player film/clapper icon
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(5, 5, 9, 9);
  ctx.fillStyle = '#000080';
  ctx.fillRect(6, 6, 7, 3);
  ctx.fillStyle = '#808080';
  ctx.fillRect(6, 10, 7, 3);
  ctx.fillStyle = '#000000';
  ctx.fillRect(5, 5, 9, 1);
  ctx.fillRect(5, 13, 9, 1);

  // Title text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px "Tahoma", "MS Sans Serif", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('Media Player', 17, 4);

  // Titlebar buttons: [_] [□] [X]
  const btnY = 4;
  const btnH = 11;
  const btnW = 12;
  drawBevelRect(ctx, 214, btnY, btnW, btnH, '#ffffff', null, '#808080', '#000000', '#c7c7c7');
  ctx.fillStyle = '#000000';
  ctx.fillRect(217, btnY + 8, 5, 1);

  drawBevelRect(ctx, 227, btnY, btnW, btnH, '#ffffff', null, '#808080', '#000000', '#c7c7c7');
  ctx.fillStyle = '#000000';
  ctx.fillRect(230, btnY + 2, 6, 2);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  ctx.strokeRect(230.5, btnY + 2.5, 5, 5);

  drawBevelRect(ctx, 240, btnY, btnW, btnH, '#ffffff', null, '#808080', '#000000', '#c7c7c7');
  ctx.fillStyle = '#000000';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(243 + i, btnY + 3 + i, 2, 1);
    ctx.fillRect(247 - i, btnY + 3 + i, 2, 1);
  }

  // Menu bar: File Edit Device Scale Help
  ctx.fillStyle = '#c7c7c7';
  ctx.fillRect(3, 17, WIN_W - 6, 13);
  ctx.fillStyle = '#000000';
  ctx.font = '10px "Tahoma", "MS Sans Serif", sans-serif';
  const menus = [
    ['File', 7], ['Edit', 32], ['Device', 57], ['Scale', 94], ['Help', 124]
  ];
  for (const [label, mx] of menus) {
    ctx.fillText(label, mx, 19);
    ctx.fillRect(mx, 29, 5, 1);
  }

  // Viewport inset border
  drawBevelRect(ctx, VP_X - 1, VP_Y - 1, VP_W + 2, VP_H + 2, '#808080', null, '#ffffff', '#ffffff', '#000000');

  // Bottom control region (y = 210..253)
  ctx.fillStyle = '#c7c7c7';
  ctx.fillRect(3, 210, WIN_W - 6, 43);

  // Seek bar track (y = 214..225)
  drawBevelRect(ctx, 14, 214, 206, 11, '#808080', '#404040', '#ffffff', '#dfdfdf', '#fefefe');
  drawBevelRect(ctx, 11, 213, 5, 14, '#ffffff', null, '#808080', '#000000', '#c7c7c7');

  // Small < > track buttons on right of seekbar
  drawBevelRect(ctx, 224, 213, 10, 10, '#ffffff', null, '#808080', '#000000', '#c7c7c7');
  drawBevelRect(ctx, 234, 213, 10, 10, '#ffffff', null, '#808080', '#000000', '#c7c7c7');
  ctx.fillStyle = '#000000';
  ctx.fillRect(228, 217, 2, 2);
  ctx.fillRect(238, 217, 2, 2);

  // Horizontal divider above transport buttons
  ctx.fillStyle = '#808080';
  ctx.fillRect(6, 232, WIN_W - 12, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(6, 233, WIN_W - 12, 1);

  // 9 Transport buttons (3 + 4 + 2)
  const bx = [6, 21, 36, 54, 69, 84, 99, 117, 132];
  for (let i = 0; i < bx.length; i++) {
    const x = bx[i];
    drawBevelRect(ctx, x, 236, 14, 14, '#ffffff', null, '#808080', '#000000', '#c7c7c7');
    ctx.fillStyle = i < 3 ? '#585858' : '#303030';
    if (i === 0) {
      ctx.beginPath();
      ctx.moveTo(x + 5, 240);
      ctx.lineTo(x + 10, 243);
      ctx.lineTo(x + 5, 246);
      ctx.fill();
    } else if (i === 1) {
      ctx.fillRect(x + 5, 240, 5, 5);
    } else if (i === 2) {
      ctx.fillRect(x + 4, 245, 6, 1);
      ctx.fillRect(x + 5, 242, 4, 2);
    } else if (i >= 3 && i <= 6) {
      ctx.fillRect(x + 4, 240, 2, 6);
      ctx.fillRect(x + 8, 241, 2, 4);
    } else {
      ctx.fillRect(x + 4, 244, 6, 2);
      ctx.fillRect(x + 6, 240, 2, 3);
    }
  }
  return c;
}

class TextureManager {
  constructor(gl) {
    this.gl = gl;
    this.chrome = createMediaPlayerChromeCanvas();

    // High-res organic painting buffer
    this.hi = document.createElement('canvas');
    this.hi.width = HI_W;
    this.hi.height = HI_H;
    this.hiCtx = this.hi.getContext('2d', { willReadFrequently: true });

    // Low-res 48x36 digitized video buffer
    this.low = document.createElement('canvas');
    this.low.width = LO_W;
    this.low.height = LO_H;
    this.lowCtx = this.low.getContext('2d', { willReadFrequently: true });
    this.lowCtx.imageSmoothingEnabled = false;

    this.tileCanvas = document.createElement('canvas');
    this.tileCanvas.width = LO_W;
    this.tileCanvas.height = LO_H;
    this.tileCtx = this.tileCanvas.getContext('2d', { willReadFrequently: true });

    // Composition canvas 256x256
    this.comp = document.createElement('canvas');
    this.comp.width = WIN_W;
    this.comp.height = WIN_H;
    this.compCtx = this.comp.getContext('2d', { willReadFrequently: true });
    this.compCtx.imageSmoothingEnabled = false;

    this.texCache = new Map();
    this.mouthClosedTex = this._buildMouthClosedTex();
    this.prewarm();
  }

  prewarm() {
    const atlas = ns.ATLAS;
    if (atlas && atlas.eyeMeta) {
      for (let i = 0; i < atlas.eyeMeta.length; i++) {
        const key = `eye_real_${i}`;
        if (!this.texCache.has(key)) {
          const tex = this._composeLoResToWindow((lctx) => {
            lctx.putImageData(atlas.eyeTiles[i], 0, 0);
          });
          this.texCache.set(key, tex);
        }
      }
    }
    for (let q = 2; q <= 16; q += 2) {
      this.getMouthOpenTexture(q / 16);
    }
  }

  _uploadCompToTex() {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    const imgData = this.compCtx.getImageData(0, 0, WIN_W, WIN_H);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIN_W, WIN_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, imgData.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  _composeIntoWindow(drawHiResFn) {
    const hctx = this.hiCtx;
    hctx.clearRect(0, 0, HI_W, HI_H);
    drawHiResFn(hctx, HI_W, HI_H);

    // Downsample smoothly to 48x36 digitized video grid
    const lctx = this.lowCtx;
    lctx.clearRect(0, 0, LO_W, LO_H);
    lctx.drawImage(this.hi, 0, 0, LO_W, LO_H);

    // Blit nearest-neighbor onto Media Player viewport
    const ctx = this.compCtx;
    ctx.drawImage(this.chrome, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.low, VP_X, VP_Y, VP_W, VP_H);
    return this._uploadCompToTex();
  }

  _composeLoResToWindow(drawLoResFn) {
    const lctx = this.lowCtx;
    lctx.clearRect(0, 0, LO_W, LO_H);
    drawLoResFn(lctx, LO_W, LO_H);

    const ctx = this.compCtx;
    ctx.drawImage(this.chrome, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.low, VP_X, VP_Y, VP_W, VP_H);
    return this._uploadCompToTex();
  }

  getEyeTexture(gazeX, gazeY, side = 'R') {
    const atlas = ns.ATLAS;
    if (atlas && atlas.eyeTiles && atlas.eyeTiles.length) {
      const gx = Math.max(-1, Math.min(1, gazeX));
      const gy = Math.max(-1, Math.min(1, gazeY));
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < atlas.eyeMeta.length; i++) {
        const [tx, ty, ts] = atlas.eyeMeta[i];
        const dx = gx - tx;
        const dy = gy - ty;
        const sidePen = ts === side ? 0.0 : 0.012;
        const d = dx * dx + dy * dy + sidePen;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const key = `eye_real_${bestIdx}`;
      if (this.texCache.has(key)) return this.texCache.get(key);
      const tex = this._composeLoResToWindow((lctx) => {
        lctx.putImageData(atlas.eyeTiles[bestIdx], 0, 0);
      });
      this.texCache.set(key, tex);
      return tex;
    }

    const qx = Math.round(Math.max(-1, Math.min(1, gazeX)) * 12);
    const qy = Math.round(Math.max(-1, Math.min(1, gazeY)) * 8);
    const key = `eye_${qx}_${qy}`;
    if (this.texCache.has(key)) return this.texCache.get(key);

    const gx = qx / 12;
    const gy = qy / 8;
    const tex = this._composeIntoWindow((ctx, w, h) => {
      // 1. Warm pinkish eyelid & brow skin base with realistic upper-lid shading
      const skinBase = ctx.createLinearGradient(0, 0, 0, h);
      skinBase.addColorStop(0.0, '#b55648');
      skinBase.addColorStop(0.16, '#cc6f60');
      skinBase.addColorStop(0.32, '#e28f7f');
      skinBase.addColorStop(0.70, '#df8476');
      skinBase.addColorStop(0.88, '#cf6a5e');
      skinBase.addColorStop(1.0, '#b45047');
      ctx.fillStyle = skinBase;
      ctx.fillRect(0, 0, w, h);

      // Soft skin highlight on upper eyelid bulge & lower bag
      const lidBulge = ctx.createRadialGradient(w * 0.52, h * 0.23, 4, w * 0.52, h * 0.25, w * 0.45);
      lidBulge.addColorStop(0, 'rgba(244, 178, 165, 0.55)');
      lidBulge.addColorStop(1, 'rgba(244, 178, 165, 0)');
      ctx.fillStyle = lidBulge;
      ctx.fillRect(0, 0, w, h);

      // Subtle eyelid crease line that subtly follows vertical gaze
      const lidShiftY = gy * 5.0;
      ctx.strokeStyle = 'rgba(135, 48, 40, 0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-4, 34 + lidShiftY * 0.6);
      ctx.bezierCurveTo(w * 0.28, 14 + lidShiftY, w * 0.70, 14 + lidShiftY, w + 4, 29 + lidShiftY * 0.6);
      ctx.stroke();

      // 2. Almond eye aperture path (with slight lid follow on gazeY)
      const upperCtrlY = 18 + lidShiftY * 1.1;
      const lowerCtrlY = 92 + lidShiftY * 0.35;

      const traceAperture = () => {
        ctx.beginPath();
        ctx.moveTo(6, 63);
        ctx.bezierCurveTo(32, upperCtrlY, 108, upperCtrlY - 3, 137, 52);
        ctx.bezierCurveTo(118, lowerCtrlY, 38, lowerCtrlY + 2, 6, 63);
        ctx.closePath();
      };

      ctx.save();
      traceAperture();
      ctx.clip();

      // 3. Sclera (spherical warm off-white with pink corners and subtle blood-vessel warmth)
      const scleraGrad = ctx.createRadialGradient(w * 0.48, h * 0.53, 8, w * 0.50, h * 0.53, w * 0.52);
      scleraGrad.addColorStop(0.0, '#fbf3f0');
      scleraGrad.addColorStop(0.45, '#f0dcd6');
      scleraGrad.addColorStop(0.78, '#dfb2aa');
      scleraGrad.addColorStop(1.0, '#be6860');
      ctx.fillStyle = scleraGrad;
      ctx.fillRect(0, 0, w, h);

      // Inner pink caruncle (left corner) + wet highlight
      const carGrad = ctx.createRadialGradient(11, 63, 2, 11, 63, 18);
      carGrad.addColorStop(0, '#f3a49e');
      carGrad.addColorStop(0.6, '#dc7b74');
      carGrad.addColorStop(1, 'rgba(220, 123, 116, 0)');
      ctx.fillStyle = carGrad;
      ctx.fillRect(0, 40, 32, 48);

      // Faint organic capillary hint on left sclera
      ctx.strokeStyle = 'rgba(212, 96, 90, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(16, 56);
      ctx.quadraticCurveTo(28, 52, 38, 58);
      ctx.moveTo(22, 68);
      ctx.quadraticCurveTo(34, 72, 44, 67);
      ctx.stroke();

      // 4. Iris & Pupil (authentic larger photographic proportions & grey-green radial fibers)
      const ix = 73 + gx * 42;
      const iy = 56 + gy * 15;
      const irisR = 31.5;

      // Soft limbus dark shadow ring
      const limbus = ctx.createRadialGradient(ix, iy, irisR * 0.72, ix, iy, irisR + 2.5);
      limbus.addColorStop(0, 'rgba(92, 95, 89, 0.95)');
      limbus.addColorStop(0.65, 'rgba(72, 74, 69, 0.95)');
      limbus.addColorStop(1, 'rgba(72, 74, 69, 0)');
      ctx.fillStyle = limbus;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR + 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Base grey-green iris dome
      const irisGrad = ctx.createRadialGradient(ix - 3, iy - 2, 6, ix, iy, irisR);
      irisGrad.addColorStop(0.0, '#6c7069');
      irisGrad.addColorStop(0.32, '#8b9088');
      irisGrad.addColorStop(0.75, '#999c93');
      irisGrad.addColorStop(0.95, '#686b64');
      irisGrad.addColorStop(1.0, '#555852');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Radial iris stroma fibers
      for (let a = 0; a < 36; a++) {
        const ang = (a / 36) * Math.PI * 2;
        const rIn = 12 + (a % 3) * 1.5;
        const rOut = irisR - 3 - ((a * 7) % 4);
        ctx.strokeStyle = a % 2 === 0 ? 'rgba(205, 208, 198, 0.16)' : 'rgba(55, 58, 52, 0.18)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(ang) * rIn, iy + Math.sin(ang) * rIn);
        ctx.lineTo(ix + Math.cos(ang) * rOut, iy + Math.sin(ang) * rOut);
        ctx.stroke();
      }

      // Pupil with soft edge
      const pupGrad = ctx.createRadialGradient(ix, iy, 6, ix, iy, 13.5);
      pupGrad.addColorStop(0.0, '#0f0b09');
      pupGrad.addColorStop(0.78, '#1a1310');
      pupGrad.addColorStop(1.0, 'rgba(30, 22, 18, 0)');
      ctx.fillStyle = pupGrad;
      ctx.beginPath();
      ctx.arc(ix, iy, 13.5, 0, Math.PI * 2);
      ctx.fill();

      // Bright corneal specular catchlight (bottom-left of pupil, matching rect_RE_f0)
      const spec = ctx.createRadialGradient(ix - 12, iy + 6, 0.5, ix - 12, iy + 6, 6.5);
      spec.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      spec.addColorStop(0.45, 'rgba(255, 255, 255, 0.90)');
      spec.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = spec;
      ctx.beginPath();
      ctx.arc(ix - 12, iy + 6, 6.5, 0, Math.PI * 2);
      ctx.fill();

      // Secondary tiny wet tear specular along lower lid edge
      ctx.fillStyle = 'rgba(255, 245, 240, 0.55)';
      ctx.beginPath();
      ctx.ellipse(ix - 14, iy + 27, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 5. Realistic upper eyelid shadow cast onto eyeball
      const lidShadow = ctx.createLinearGradient(0, 18, 0, 50);
      lidShadow.addColorStop(0, 'rgba(72, 22, 18, 0.62)');
      lidShadow.addColorStop(0.45, 'rgba(95, 32, 26, 0.25)');
      lidShadow.addColorStop(1, 'rgba(95, 32, 26, 0)');
      ctx.fillStyle = lidShadow;
      ctx.fillRect(0, 14, w, 40);

      // Lower wet tear-rim highlight inside aperture
      ctx.strokeStyle = 'rgba(255, 225, 218, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, 65);
      ctx.bezierCurveTo(42, lowerCtrlY - 3, 112, lowerCtrlY - 4, 134, 54);
      ctx.stroke();

      ctx.restore();

      // 6. Soft lash-line border around eye opening
      ctx.strokeStyle = 'rgba(130, 46, 38, 0.55)';
      ctx.lineWidth = 2.6;
      traceAperture();
      ctx.stroke();

      // Lower lid pink highlight rim
      ctx.strokeStyle = 'rgba(235, 152, 140, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(18, 69);
      ctx.bezierCurveTo(45, lowerCtrlY + 3, 108, lowerCtrlY + 2, 130, 58);
      ctx.stroke();
    });

    this.texCache.set(key, tex);
    return tex;
  }

  _drawTooth(ctx, x, y, w, h, roundTop, shadeLeft, shadeRight, highlightX) {
    // Organic rounded tooth silhouette
    const r = Math.min(w * 0.44, h * 0.45);
    ctx.save();
    ctx.beginPath();
    if (roundTop) {
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + w * 0.5, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h - r * 0.4);
      ctx.quadraticCurveTo(x + w * 0.5, y + h, x, y + h - r * 0.4);
    }
    ctx.closePath();

    // Enamel gradient
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0.0, shadeLeft);
    g.addColorStop(0.6, shadeRight);
    g.addColorStop(1.0, '#c67d57');
    ctx.fillStyle = g;
    ctx.fill();

    // Vertical glossy tooth highlight
    ctx.clip();
    const spec = ctx.createLinearGradient(x + w * highlightX - 3, 0, x + w * highlightX + 3, 0);
    spec.addColorStop(0, 'rgba(255, 232, 212, 0)');
    spec.addColorStop(0.5, 'rgba(255, 236, 218, 0.65)');
    spec.addColorStop(1, 'rgba(255, 232, 212, 0)');
    ctx.fillStyle = spec;
    ctx.fillRect(x, y, w, h);

    // Subtle root shading near gumline
    if (roundTop) {
      const gumShade = ctx.createLinearGradient(0, y, 0, y + h * 0.35);
      gumShade.addColorStop(0, 'rgba(155, 58, 46, 0.38)');
      gumShade.addColorStop(1, 'rgba(155, 58, 46, 0)');
      ctx.fillStyle = gumShade;
      ctx.fillRect(x, y, w, h * 0.4);
    }
    ctx.restore();
  }

  _buildMouthClosedTex() {
    const atlas = ns.ATLAS;
    if (atlas && atlas.mouthTiles && atlas.mouthTiles[0]) {
      return this._composeLoResToWindow((lctx) => {
        lctx.putImageData(atlas.mouthTiles[0], 0, 0);
      });
    }
    return this._composeIntoWindow((ctx, w, h) => {
      // 1. Deep dark oral cavity & gum backdrop
      const gumGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      gumGrad.addColorStop(0.0, '#631514');
      gumGrad.addColorStop(0.28, '#aa3331');
      gumGrad.addColorStop(0.52, '#c84b49');
      gumGrad.addColorStop(1.0, '#4a1814');
      ctx.fillStyle = gumGrad;
      ctx.fillRect(0, 0, w, h);

      // Soft dark inter-dental mouth crevices behind teeth
      ctx.fillStyle = '#2b0f0c';
      ctx.fillRect(0, 42, w, 28);

      // 2. Lower teeth row (slightly behind upper teeth)
      const lowerTeeth = [
        { x: 2,  w: 18, y: 56, h: 22, l: '#b36b4a', r: '#ca835e' },
        { x: 20, w: 22, y: 55, h: 23, l: '#c47b57', r: '#d8926d' },
        { x: 42, w: 28, y: 54, h: 24, l: '#cd835d', r: '#df9b74' },
        { x: 70, w: 29, y: 54, h: 24, l: '#cf8660', r: '#e3a27d' },
        { x: 99, w: 24, y: 56, h: 22, l: '#d38c67', r: '#e5aa87' },
        { x: 123,w: 19, y: 57, h: 21, l: '#be7653', r: '#d18b66' },
      ];
      for (const t of lowerTeeth) {
        this._drawTooth(ctx, t.x, t.y, t.w - 1, t.h, false, t.l, t.r, 0.72);
      }

      // Soft shadow cast by upper teeth onto lower teeth
      const biteShadow = ctx.createLinearGradient(0, 52, 0, 66);
      biteShadow.addColorStop(0, 'rgba(32, 10, 8, 0.78)');
      biteShadow.addColorStop(1, 'rgba(32, 10, 8, 0)');
      ctx.fillStyle = biteShadow;
      ctx.fillRect(0, 52, w, 16);

      // 3. Upper teeth row (6 organic rounded teeth with specular shine)
      const upperTeeth = [
        { x: 1,  w: 17, y: 24, h: 35, l: '#b66c49', r: '#cc825d', hx: 0.75 },
        { x: 18, w: 23, y: 20, h: 40, l: '#c77f59', r: '#dc9970', hx: 0.78 },
        { x: 41, w: 31, y: 15, h: 45, l: '#ce855c', r: '#e2a177', hx: 0.80 },
        { x: 72, w: 32, y: 17, h: 43, l: '#d28b63', r: '#e8ad84', hx: 0.82 },
        { x: 104,w: 22, y: 22, h: 38, l: '#d8956e', r: '#eec09d', hx: 0.75 },
        { x: 126,w: 17, y: 26, h: 34, l: '#c47c57', r: '#d9966f', hx: 0.70 },
      ];
      for (const t of upperTeeth) {
        this._drawTooth(ctx, t.x, t.y, t.w - 1.5, t.h, true, t.l, t.r, t.hx);
      }

      // 4. Lower gum & curved wet lower lip
      const lipGrad = ctx.createLinearGradient(0, 68, 0, h);
      lipGrad.addColorStop(0.0, '#ba4448');
      lipGrad.addColorStop(0.35, '#ce565a');
      lipGrad.addColorStop(0.75, '#b63e43');
      lipGrad.addColorStop(1.0, '#962e32');
      ctx.fillStyle = lipGrad;
      ctx.beginPath();
      ctx.moveTo(0, 68);
      ctx.quadraticCurveTo(w * 0.5, 76, w, 72);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Subtle glossy highlight on lower lip
      const lipSpec = ctx.createRadialGradient(w * 0.55, 86, 4, w * 0.55, 86, 48);
      lipSpec.addColorStop(0, 'rgba(248, 175, 172, 0.35)');
      lipSpec.addColorStop(1, 'rgba(248, 175, 172, 0)');
      ctx.fillStyle = lipSpec;
      ctx.fillRect(0, 70, w, 38);
    });
  }

  getMouthOpenTexture(openAmt) {
    const q = Math.round(Math.max(0.05, Math.min(1.0, openAmt)) * 16);
    const key = `mo_${q}`;
    if (this.texCache.has(key)) return this.texCache.get(key);

    const a = q / 16;
    const atlas = ns.ATLAS;
    if (atlas && atlas.mouthTiles && atlas.mouthTiles[1]) {
      this.tileCtx.putImageData(atlas.mouthTiles[1], 0, 0);
      const tex = this._composeLoResToWindow((lctx, w, h) => {
        lctx.fillStyle = '#000000';
        lctx.fillRect(0, 0, w, h);

        // Upper photographic teeth & gums sliding up as mouth opens wide
        const upperH = Math.round(15 - a * 6); // 15px -> 9px
        lctx.drawImage(this.tileCanvas, 0, Math.max(0, 14 - upperH), w, upperH, 0, 0, w, upperH);

        // Lower photographic lip & teeth descending cleanly
        const lowerTop = Math.round(21 + a * 12); // 21..33
        const lowerH = Math.max(3, h - lowerTop);
        lctx.drawImage(this.tileCanvas, 0, 21, w, Math.min(15, lowerH), 0, lowerTop, w, lowerH);

        // Subtle curved cheek shadow edges framing black cavity
        const cw = a > 0.65 ? 3 : 5;
        const gL = lctx.createLinearGradient(0, 0, cw, 0);
        gL.addColorStop(0, '#7c2e24');
        gL.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = gL;
        lctx.fillRect(0, upperH, cw, Math.max(0, lowerTop - upperH));

        const gR = lctx.createLinearGradient(w, 0, w - cw, 0);
        gR.addColorStop(0, '#853227');
        gR.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = gR;
        lctx.fillRect(w - cw, upperH, cw, Math.max(0, lowerTop - upperH));
      });
      this.texCache.set(key, tex);
      return tex;
    }

    const tex = this._composeIntoWindow((ctx, w, h) => {
      // 1. Pure black mouth interior (luma = 0 for luma-depth shader!)
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // 2. Upper teeth (4 large zoomed rounded front teeth + side tooth hints)
      const upperBottom = Math.round(38 - a * 20); // 36 down to 18 (wide open reveals deep black cavity)
      const teeth = [
        { x: -2,  w: 24, h: upperBottom, l: '#b9714d', r: '#cf8962' },
        { x: 22,  w: 32, h: upperBottom + 2, l: '#ca835b', r: '#e09d73' },
        { x: 55,  w: 36, h: upperBottom + 3, l: '#cf8860', r: '#e6a67c' },
        { x: 92,  w: 32, h: upperBottom + 1, l: '#d7936b', r: '#eeb994' },
        { x: 125, w: 22, h: upperBottom - 1, l: '#c27b55', r: '#d8956e' },
      ];
      for (const t of teeth) {
        this._drawTooth(ctx, t.x, -6, t.w - 1.5, t.h + 6, true, t.l, t.r, 0.78);
      }

      // Soft cheek / mouth corner curves
      const cornerW = a > 0.65 ? 7 : 13;
      const cheekL = ctx.createLinearGradient(0, 0, cornerW * 1.6, 0);
      cheekL.addColorStop(0, '#8d3a30');
      cheekL.addColorStop(0.55, '#4d1a14');
      cheekL.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cheekL;
      ctx.fillRect(0, upperBottom, cornerW * 2, h - upperBottom);

      const cheekR = ctx.createLinearGradient(w, 0, w - cornerW * 1.6, 0);
      cheekR.addColorStop(0, '#964035');
      cheekR.addColorStop(0.55, '#501c15');
      cheekR.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cheekR;
      ctx.fillRect(w - cornerW * 2, upperBottom, cornerW * 2, h - upperBottom);

      // 3. Lower lip & lower teeth arch rising when mouth closes
      const lowerTop = Math.round(62 + a * 40); // 64..102
      if (a < 0.6) {
        for (const t of teeth) {
          this._drawTooth(ctx, t.x, lowerTop - 13, t.w - 1.5, 16, false, '#b56d4c', '#cf8964', 0.7);
        }
      }

      const lipGrad = ctx.createLinearGradient(0, lowerTop - 6, 0, h);
      lipGrad.addColorStop(0.0, '#cf7564');
      lipGrad.addColorStop(0.45, '#b65448');
      lipGrad.addColorStop(1.0, '#8a342c');
      ctx.fillStyle = lipGrad;
      ctx.beginPath();
      ctx.moveTo(0, lowerTop - 6);
      ctx.quadraticCurveTo(w * 0.5, lowerTop + 6, w, lowerTop - 4);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Keep small dark opening on left during nearly-closed transition (f=22)
      if (a < 0.25) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, upperBottom - 2, 46, 28);
      }
    });

    this.texCache.set(key, tex);
    return tex;
  }
}

ns.createMediaPlayerChromeCanvas = createMediaPlayerChromeCanvas;
ns.TextureManager = TextureManager;
})(window.V0 = window.V0 || {});
