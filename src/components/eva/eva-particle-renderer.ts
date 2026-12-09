import { evaParticleData } from "./eva-particles";
import type { EvaQuality } from "./eva-performance";
import { particleVertex, particleFragment } from "./eva-particle-shaders";

export type ParticleFrame = { time: number; activity: number; response: number; x: number; y: number };

/** A single point draw, without textures, model downloads or post-processing passes. */
export function createEvaParticleRenderer(host: HTMLElement, initialQuality: EvaQuality, surface: "transparent" | "assessment" = "transparent") {
  let canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  let gl: WebGLRenderingContext | null = null, ctx: CanvasRenderingContext2D | null = null;
  let program: WebGLProgram | null = null, buffer: WebGLBuffer | null = null;
  const shaders: WebGLShader[] = [];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  let data = evaParticleData(initialQuality), ratio = 1, width = 1, height = 1;
  let lastFrame: ParticleFrame = { time: 0, activity: 0, response: 0, x: 0, y: 0 };

  function release() {
    if (gl) { shaders.forEach(shader => gl!.deleteShader(shader)); gl.deleteBuffer(buffer); gl.deleteProgram(program); }
    shaders.length = 0; buffer = null; program = null;
  }
  function fallback() {
    canvas.removeEventListener("webglcontextlost", lost);
    release(); gl = null;
    // A canvas that has acquired WebGL cannot acquire a 2D context, even after failure.
    const fresh = document.createElement("canvas");
    fresh.setAttribute("aria-hidden", "true"); canvas.replaceWith(fresh); canvas = fresh;
    ctx = canvas.getContext("2d");
    if (ctx) canvas.dataset.renderer = "canvas";
    resize(width, height, ratio); render(lastFrame);
  }
  function lost(event: Event) { event.preventDefault(); fallback(); }
  try {
    gl = canvas.getContext("webgl", { alpha: surface === "transparent", premultipliedAlpha: true, antialias: false, powerPreference: "low-power", depth: false, stencil: false });
    if (!gl) throw new Error("WebGL unavailable");
    program = gl.createProgram(); if (!program) throw new Error("Program unavailable");
    for (const [type, source] of [[gl.VERTEX_SHADER, particleVertex], [gl.FRAGMENT_SHADER, particleFragment]] as const) {
      const shader = gl.createShader(type); if (!shader) throw new Error("Shader unavailable");
      shaders.push(shader); gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Shader compilation failed");
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Program linking failed");
    gl.useProgram(program); buffer = gl.createBuffer(); if (!buffer) throw new Error("Buffer unavailable");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, "particle");
    gl.enableVertexAttribArray(attribute); gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
    for (const key of ["clock", "activity", "response", "ratio", "resolution", "pointer"]) uniforms[key] = gl.getUniformLocation(program, key);
    gl.enable(gl.BLEND);
    // Add the glow and its coverage separately so the page shows between particles.
    if (surface === "assessment") {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.clearColor(4 / 255, 4 / 255, 7 / 255, 1);
    } else {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.clearColor(0, 0, 0, 0);
    }
    canvas.dataset.renderer = "webgl"; canvas.addEventListener("webglcontextlost", lost);
  } catch { fallback(); }

  function resize(w: number, h: number, dpr: number) {
    width = w; height = h; ratio = dpr;
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
    gl?.viewport(0, 0, canvas.width, canvas.height);
  }
  function setQuality(quality: EvaQuality) {
    data = evaParticleData(quality);
    if (gl) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }
  }
  function render(frame: ParticleFrame) {
    lastFrame = frame;
    if (gl) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniforms.clock, frame.time); gl.uniform1f(uniforms.activity, frame.activity); gl.uniform1f(uniforms.response, frame.response);
      gl.uniform1f(uniforms.ratio, ratio); gl.uniform2f(uniforms.resolution, canvas.width, canvas.height); gl.uniform2f(uniforms.pointer, frame.x, frame.y);
      gl.drawArrays(gl.POINTS, 0, data.length / 4); return;
    }
    if (!ctx) return;
    const w = canvas.width, h = canvas.height, r = h * .365;
    if (surface === "assessment") {
      ctx.fillStyle = "#040407";
      ctx.fillRect(0, 0, w, h);
    } else ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < data.length; i += 12) {
      const u = data[i], v = data[i + 1] + frame.time * .055, s = data[i + 2], dust = data[i + 3];
      let x: number, y: number, z: number;
      if (dust) { const rr = 1 + data[i + 1]; x = Math.cos(u) * rr; y = Math.sin(u) * rr; z = (s - .5) * .15; }
      else { x = Math.sin(u) * Math.cos(v); y = Math.cos(u); z = Math.sin(u) * Math.sin(v); }
      const wave = 1 + .02 * Math.sin(y * 7 + frame.time) * Math.sin(x * 5 - frame.time * .5) + frame.response * .027;
      const rim = Math.pow(1 - Math.min(1, Math.abs(z)), 3.5), bright = .28 + rim * .8;
      const hue = y > .2 ? 230 - (y - .2) * 48 : y < -.2 ? 330 + (-y - .2) * 55 : 270 - y * 130;
      ctx.fillStyle = `hsla(${hue},90%,65%,${bright * (.6 + .4 * s)})`;
      ctx.beginPath(); ctx.arc(w * .5 + x * r * wave, h * .5 - y * r * wave, Math.max(.55, ratio * (.85 + s * .45)), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  function dispose() { canvas.removeEventListener("webglcontextlost", lost); release(); canvas.remove(); gl = null; ctx = null; }
  return { resize, render, setQuality, dispose };
}
