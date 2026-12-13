// Pure WebGL2 renderer: 3D wireframe cobalt corridor + Media Player trail quads with luma-depth shader.
(function (ns) {

const LINE_VS = `#version 300 es
layout(location = 0) in vec3 a_pos;
uniform mat4 u_vp;
void main() {
  gl_Position = u_vp * vec4(a_pos, 1.0);
}
`;

const LINE_FS = `#version 300 es
precision highp float;
uniform vec3 u_color;
out vec4 outColor;
void main() {
  outColor = vec4(u_color, 1.0);
}
`;

const QUAD_VS = `#version 300 es
layout(location = 0) in vec2 a_uv;
uniform mat4 u_vp;
uniform vec3 u_tl;     // Top-left 3D corner (X, Y_top, Z)
uniform vec2 u_size;   // (W, H) in world units
uniform vec3 u_rot;    // (yawRad, pitchRad, rollRad) local 3D rotation around quad center
out vec2 v_uv;
out vec4 v_clip;
void main() {
  vec3 center = vec3(u_tl.x + 0.5 * u_size.x, u_tl.y - 0.5 * u_size.y, u_tl.z);
  vec3 local = vec3((a_uv.x - 0.5) * u_size.x, (0.5 - a_uv.y) * u_size.y, 0.0);
  // Roll around Z, Pitch around X, then Yaw around Y
  float cr = cos(u_rot.z), sr = sin(u_rot.z);
  vec3 rr = vec3(local.x * cr - local.y * sr, local.x * sr + local.y * cr, local.z);
  float cp = cos(u_rot.y), sp = sin(u_rot.y);
  vec3 rp = vec3(rr.x, rr.y * cp - rr.z * sp, rr.y * sp + rr.z * cp);
  float cy = cos(u_rot.x), sy = sin(u_rot.x);
  vec3 ry = vec3(rp.x * cy + rp.z * sy, rp.y, -rp.x * sy + rp.z * cy);
  v_uv = a_uv;
  v_clip = u_vp * vec4(center + ry, 1.0);
  gl_Position = v_clip;
}
`;

const QUAD_FAST_FS = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
in vec2 v_uv;
out vec4 outColor;
void main() {
  // No gl_FragDepth write -> keeps Hardware Early-Z active on mobile/desktop GPUs!
  outColor = texture(u_tex, v_uv);
}
`;

const QUAD_DEPTH_FS = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
uniform float u_lumaDepth;
in vec2 v_uv;
in vec4 v_clip;
out vec4 outColor;
void main() {
  vec4 texel = texture(u_tex, v_uv);
  outColor = texel;
  float ndcDepth = (v_clip.z / v_clip.w) * 0.5 + 0.5;
  float luma = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
  // Dark mouth interior recedes slightly in depth so MouthClosed can show inside black mouth at crossings
  gl_FragDepth = clamp(ndcDepth + u_lumaDepth * (1.0 - luma), 0.0, 1.0);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
  }
  return s;
}

function linkProgram(gl, vsSrc, fsSrc) {
  const p = gl.createProgram();
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
  }
  return p;
}

class TrailRenderer {
  constructor(gl) {
    this.gl = gl;
    this.lineProg = linkProgram(gl, LINE_VS, LINE_FS);
    this.quadFastProg = linkProgram(gl, QUAD_VS, QUAD_FAST_FS);
    this.quadDepthProg = linkProgram(gl, QUAD_VS, QUAD_DEPTH_FS);

    this.lineLoc = {
      vp: gl.getUniformLocation(this.lineProg, 'u_vp'),
      color: gl.getUniformLocation(this.lineProg, 'u_color'),
    };
    this.fastLoc = {
      vp: gl.getUniformLocation(this.quadFastProg, 'u_vp'),
      tl: gl.getUniformLocation(this.quadFastProg, 'u_tl'),
      size: gl.getUniformLocation(this.quadFastProg, 'u_size'),
      rot: gl.getUniformLocation(this.quadFastProg, 'u_rot'),
      tex: gl.getUniformLocation(this.quadFastProg, 'u_tex'),
    };
    this.depthLoc = {
      vp: gl.getUniformLocation(this.quadDepthProg, 'u_vp'),
      tl: gl.getUniformLocation(this.quadDepthProg, 'u_tl'),
      size: gl.getUniformLocation(this.quadDepthProg, 'u_size'),
      rot: gl.getUniformLocation(this.quadDepthProg, 'u_rot'),
      tex: gl.getUniformLocation(this.quadDepthProg, 'u_tex'),
      lumaDepth: gl.getUniformLocation(this.quadDepthProg, 'u_lumaDepth'),
    };

    // Unit quad VAO (two triangles, UV 0..1)
    this.quadVAO = gl.createVertexArray();
    gl.bindVertexArray(this.quadVAO);
    const qBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Dynamic line VAO for wireframe room grid (pre-allocated buffer to avoid per-frame GC)
    this.lineVAO = gl.createVertexArray();
    this.lineVBO = gl.createBuffer();
    this.gridBuffer = new Float32Array(4096 * 3);
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
    gl.bufferData(gl.ARRAY_BUFFER, this.gridBuffer.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  _buildGridVertices(t, params) {
    const buf = this.gridBuffer;
    let ptr = 0;
    const pushSeg = (x0, y0, z0, x1, y1, z1) => {
      if (ptr + 6 > buf.length) return;
      buf[ptr++] = x0; buf[ptr++] = y0; buf[ptr++] = z0;
      buf[ptr++] = x1; buf[ptr++] = y1; buf[ptr++] = z1;
    };

    const xL = params.xLeftWall;
    const nX = 12; // wide enough to fill ultrawide fullscreen viewports edge-to-edge
    const xR = xL + (nX - 1) * params.dxRoom;
    const yB = params.yFloor;
    const nY = 5; // 4 cells tall on left wall
    const yT = params.yFloor + (nY - 1) * params.dyRoom;

    const zMin = 0.05;
    const zMax = 28.0;

    // 1. Static longitudinal lines along +Z
    // Left wall horizontals
    for (let iy = 0; iy < nY; iy++) {
      const y = yB + iy * params.dyRoom;
      pushSeg(xL, y, zMin, xL, y, zMax);
    }
    // Floor & ceiling longitudinals
    for (let ix = 1; ix < nX; ix++) {
      const x = xL + ix * params.dxRoom;
      pushSeg(x, yB, zMin, x, yB, zMax);
      pushSeg(x, yT, zMin, x, yT, zMax);
    }
    // Right wall horizontals (visible on ultrawide screens / camera orbit)
    for (let iy = 1; iy < nY - 1; iy++) {
      const y = yB + iy * params.dyRoom;
      pushSeg(xR, y, zMin, xR, y, zMax);
    }

    // 2. Moving transverse rings stepping deeper into +Z
    const dz = params.dzRoom;
    const shift = ((t * params.gridSpeed) % dz + dz) % dz;
    const firstZ = params.gridZOffset - Math.floor(params.gridZOffset / dz) * dz + shift;

    for (let z = firstZ; z <= zMax; z += dz) {
      if (z < 0.08) continue;
      pushSeg(xL, yB, z, xL, yT, z);
      pushSeg(xL, yB, z, xR, yB, z);
      pushSeg(xL, yT, z, xR, yT, z);
      pushSeg(xR, yB, z, xR, yT, z);
    }

    return ptr;
  }

  render(vpMatrix, t, params, drawList) {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(params.bgR / 255, params.bgG / 255, params.bgB / 255, 1.0);
    gl.clearDepth(1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.lineProg);
    gl.uniformMatrix4fv(this.lineLoc.vp, false, vpMatrix);
    gl.uniform3f(this.lineLoc.color, params.lineR / 255, params.lineG / 255, params.lineB / 255);
    gl.lineWidth(1.5);

    const floatCount = this._buildGridVertices(t, params);
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.gridBuffer.subarray(0, floatCount));
    gl.drawArrays(gl.LINES, 0, floatCount / 3);

    // 2. Draw all Media Player trail quads with depth buffer enabled:
    // Fast Early-Z shader for eyes & MouthClosed (lumaDepth == 0), depth shader only for MouthOpen
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.quadVAO);

    let activeProg = null;
    let loc = this.fastLoc;
    let lastTex = null;
    gl.activeTexture(gl.TEXTURE0);

    for (let i = 0; i < drawList.length; i++) {
      const q = drawList[i];
      const useDepth = q.lumaDepth > 0;
      const targetProg = useDepth ? this.quadDepthProg : this.quadFastProg;
      if (activeProg !== targetProg) {
        activeProg = targetProg;
        loc = useDepth ? this.depthLoc : this.fastLoc;
        gl.useProgram(activeProg);
        gl.uniformMatrix4fv(loc.vp, false, vpMatrix);
        gl.uniform1i(loc.tex, 0);
      }
      if (q.tex !== lastTex) {
        gl.bindTexture(gl.TEXTURE_2D, q.tex);
        lastTex = q.tex;
      }
      gl.uniform3f(loc.tl, q.x, q.yTop, q.z);
      gl.uniform2f(loc.size, q.w, q.h);
      gl.uniform3f(loc.rot, q.yaw || 0.0, q.pitch || 0.0, q.roll || 0.0);
      if (useDepth) {
        gl.uniform1f(loc.lumaDepth, q.lumaDepth);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    gl.bindVertexArray(null);
  }
}

ns.TrailRenderer = TrailRenderer;
})(window.V0 = window.V0 || {});
