"use client";
/**
 * WebGL2 compositor for the try-on.
 *  pass 1: camera frame / photo (optionally mirrored)
 *  pass 2: the skinned garment mesh, with
 *          - occlusion: shopper's hair, face and hands drawn in front of the garment
 *          - shading: large-scale light & shadow from the scene transferred onto the fabric
 * All geometry is in un-mirrored source pixel space; mirroring happens in the vertex shader.
 */

const VS_BG = `#version 300 es
in vec2 aPos;
out vec2 vUv;
uniform float uMirror;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  if (uMirror > 0.5) vUv.x = 1.0 - vUv.x;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;
const FS_BG = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uSrc;
out vec4 o;
void main() { o = vec4(texture(uSrc, vUv).rgb, 1.0); }`;

const VS_G = `#version 300 es
in vec2 aPos;
in vec2 aUv;
uniform vec2 uRes;
uniform float uMirror;
out vec2 vUv;
out vec2 vScr;
void main() {
  vUv = aUv;
  vScr = aPos / uRes;
  float x = vScr.x;
  if (uMirror > 0.5) x = 1.0 - x;
  gl_Position = vec4(x * 2.0 - 1.0, 1.0 - vScr.y * 2.0, 0.0, 1.0);
}`;
const FS_G = `#version 300 es
precision mediump float;
in vec2 vUv;
in vec2 vScr;
uniform sampler2D uGarment;
uniform sampler2D uOcc;
uniform sampler2D uSrc;
uniform float uOpacity;
uniform float uShade;
uniform float uLodLocal;
uniform vec2 uTorso;
uniform float uHasOcc;
out vec4 o;
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec4 g = texture(uGarment, vUv);
  if (g.a < 0.004) discard;
  float occ = uHasOcc > 0.5 ? texture(uOcc, vScr).r : 0.0;
  // only broad light falloff transfers; fine detail (the shopper's own tie, prints, belt) must not
  float local = lum(textureLod(uSrc, vScr, uLodLocal).rgb);
  float ref = lum(textureLod(uSrc, uTorso, uLodLocal + 2.0).rgb);
  float shade = clamp((local + 0.08) / (ref + 0.08), 0.75, 1.2);
  vec3 col = g.rgb * mix(1.0, shade, uShade);
  float a = g.a * (1.0 - occ) * uOpacity;
  o = vec4(col * a, a);
}`;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader error");
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link error");
  return p;
}

export interface DrawParams {
  mirror: boolean;
  opacity: number;
  shade: number;
  /** torso centre in normalised source coords, reference for lighting */
  torso: [number, number];
}

export class TryOnRenderer {
  readonly gl: WebGL2RenderingContext;
  private bg: WebGLProgram;
  private gp: WebGLProgram;
  private quad: WebGLVertexArrayObject;
  private mesh: WebGLVertexArrayObject | null = null;
  private posBuf: WebGLBuffer | null = null;
  private count = 0;
  private srcTex: WebGLTexture;
  private garmentTex: WebGLTexture;
  private occTex: WebGLTexture;
  private hasOcc = false;
  private srcW = 0;
  private srcH = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true, alpha: false });
    if (!gl) throw new Error("WebGL2 is not available in this browser");
    this.gl = gl;
    this.bg = compile(gl, VS_BG, FS_BG);
    this.gp = compile(gl, VS_G, FS_G);
    this.quad = gl.createVertexArray()!;
    gl.bindVertexArray(this.quad);
    const qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.bg, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    const tex = (mip: boolean) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.srcTex = tex(true);
    this.garmentTex = tex(true);
    this.occTex = tex(false);
  }

  /** Upload the current camera frame / photo. Resizes the canvas to match. */
  setSource(src: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement, w: number, h: number) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.srcW = w;
    this.srcH = h;
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  setGarment(canvas: HTMLCanvasElement, uv: Float32Array, indices: Uint16Array) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.garmentTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (this.mesh) gl.deleteVertexArray(this.mesh);
    this.mesh = gl.createVertexArray()!;
    gl.bindVertexArray(this.mesh);
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    const lu = gl.getAttribLocation(this.gp, "aUv");
    gl.enableVertexAttribArray(lu);
    gl.vertexAttribPointer(lu, 2, gl.FLOAT, false, 0, 0);
    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv.byteLength, gl.DYNAMIC_DRAW);
    const lp = gl.getAttribLocation(this.gp, "aPos");
    gl.enableVertexAttribArray(lp);
    gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.count = indices.length;
  }

  /** Occlusion mask (0..255, 255 = shopper in front of garment) in source space at any resolution. */
  setOcclusion(mask: Uint8Array | null, w = 0, h = 0) {
    const gl = this.gl;
    this.hasOcc = !!mask;
    if (!mask) return;
    gl.bindTexture(gl.TEXTURE_2D, this.occTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, mask);
  }

  /** positions: x,y per vertex in source pixels; null = draw the frame only */
  draw(positions: Float32Array | null, p: DrawParams) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.bg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.uniform1i(gl.getUniformLocation(this.bg, "uSrc"), 0);
    gl.uniform1f(gl.getUniformLocation(this.bg, "uMirror"), p.mirror ? 1 : 0);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!positions || !this.mesh || !this.posBuf) return;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.gp);
    const u = (n: string) => gl.getUniformLocation(this.gp, n);
    gl.uniform2f(u("uRes"), this.srcW, this.srcH);
    gl.uniform1f(u("uMirror"), p.mirror ? 1 : 0);
    gl.uniform1f(u("uOpacity"), p.opacity);
    gl.uniform1f(u("uShade"), p.shade);
    gl.uniform1f(u("uLodLocal"), Math.max(0, Math.log2(Math.max(this.srcW, this.srcH) / 40)));
    gl.uniform2f(u("uTorso"), p.torso[0], p.torso[1]);
    gl.uniform1f(u("uHasOcc"), this.hasOcc ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.garmentTex);
    gl.uniform1i(u("uGarment"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.occTex);
    gl.uniform1i(u("uOcc"), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.uniform1i(u("uSrc"), 2);
    gl.bindVertexArray(this.mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
