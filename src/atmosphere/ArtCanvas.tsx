import { useEffect, useRef } from "react";
import type { Atmosphere } from "./compose";

const MAX_ECHOES = 10;

const VERTEX = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

// A slow watercolour: domain-warped noise mixed through five pastel colours.
// Each world signal bends it a different way, softly enough to stay abstract.
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 resolution;
uniform float time, scroll;
uniform vec2 pointer;
uniform vec3 colors[5];
uniform float turbulence, flow, fracture, strata, bloom, haze, grain, night;
uniform vec4 echoes[${MAX_ECHOES}];
uniform vec3 echoColors[${MAX_ECHOES}];
uniform int echoCount;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float value = 0.0, amplitude = 0.5;
  mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { value += amplitude * noise(p); p = turn * p; amplitude *= 0.5; }
  return value;
}
// Distance to the nearest cell border: cracks in a glaze.
float cracks(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(hash(i + g), hash(i + g + 17.31));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return d2 - d1;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  float aspect = resolution.x / resolution.y;
  vec2 p = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
  p += (pointer - 0.5) * vec2(0.06, -0.06);
  p.y -= scroll * 0.12;
  float t = time * (0.012 + 0.05 * flow);

  float warp = 1.1 + 2.0 * turbulence;
  vec2 q = vec2(fbm(p * 1.15 + t), fbm(p * 1.15 - t + 5.2));
  vec2 r = vec2(fbm(p * 1.4 + q * warp + vec2(1.7, 9.2) + t * 1.3), fbm(p * 1.4 + q * warp + vec2(8.3, 2.8) - t));
  float f = fbm(p * 1.25 + r * 1.7);

  // Economic strain settles into faint sediment, drifting slowly down.
  float bands = 0.5 + 0.5 * sin((p.y + f * 0.7 + t * 0.6) * 15.0);
  f = mix(f, f * 0.75 + bands * 0.25, strata * 0.65);

  // A wash of broad colour fields.
  vec3 c = mix(colors[0], colors[1], smoothstep(0.32, 0.68, f));
  c = mix(c, colors[2], smoothstep(0.5, 0.8, q.x) * 0.9);
  c = mix(c, colors[3], smoothstep(0.52, 0.82, r.y) * 0.85);

  // Large soft forms drift across it, their edges bled like wet paint.
  vec2 bleed = (r - 0.5) * (0.3 + 0.4 * turbulence);
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec2 centre = vec2(sin(t * (0.7 + k * 0.13) + k * 2.1) * 0.5 * aspect, cos(t * (0.6 + k * 0.11) + k * 1.3) * 0.36);
    float radius = 0.28 + 0.07 * sin(k * 1.9 + t * 2.0);
    float d = length(p - centre + bleed);
    c = mix(c, colors[(i + 1) % 5], smoothstep(radius, radius * 0.6, d) * 0.66);
    c += smoothstep(0.03, 0.0, abs(d - radius * 0.86)) * 0.035;
  }
  c = mix(c, colors[4], smoothstep(0.55, 0.9, f * r.y * 1.8) * 0.5);

  // Conflict shows only as a fine craquelure, spreading as tension rises.
  float crack = smoothstep(0.03, 0.0, cracks(p * (2.2 + fracture * 1.4) + r * 1.6));
  float reach = smoothstep(0.72 - fracture * 0.3, 0.8 - fracture * 0.25, q.y);
  c = mix(c, c * vec3(0.84, 0.8, 0.88), crack * reach * smoothstep(0.3, 0.9, fracture) * 0.5);

  // Hope and low sun open soft light leaks.
  float leak = smoothstep(0.55, 1.0, fbm(p * 0.7 - t * 0.6 + 3.0));
  c += leak * bloom * 0.14 * vec3(1.0, 0.95, 0.86);

  // One soft form per week of news, gently orbiting.
  for (int i = 0; i < ${MAX_ECHOES}; i++) {
    if (i >= echoCount) break;
    vec4 e = echoes[i];
    vec2 centre = e.xy * vec2(aspect, 1.0)
      + 0.025 * vec2(sin(time * 0.05 + float(i) * 1.7), cos(time * 0.04 + float(i) * 2.3));
    float d = length(p - centre + (r - 0.5) * 0.08);
    float body = smoothstep(e.z, e.z * 0.15, d);
    float rim = smoothstep(0.01, 0.0, abs(d - e.z * 0.7)) * 0.4;
    c = mix(c, echoColors[i], clamp(body * 0.8 + rim, 0.0, 1.0) * e.w);
  }

  // Cloud, fog and grief: a pale veil that drains some colour.
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(luma), haze * 0.24);
  c = mix(c, vec3(0.94, 0.94, 0.96), haze * 0.12 * (1.0 - night));

  // Night deepens everything toward indigo.
  vec3 dusk = c * vec3(0.36, 0.36, 0.52) + vec3(0.025, 0.022, 0.06);
  c = mix(c, dusk, night * 0.82);

  c *= 1.0 - 0.14 * length(uv - 0.5);
  c += (hash(gl_FragCoord.xy + fract(time) * 91.7) - 0.5) * (0.02 + 0.035 * grain);
  color = vec4(c, 1.0);
}`;

type Params = Atmosphere["params"];
const PARAMS: (keyof Params)[] = ["turbulence", "flow", "fracture", "strata", "bloom", "haze", "grain", "night"];

/** Full-screen generative background. Draws nothing if WebGL2 is unavailable. */
export default function ArtCanvas({ atmosphere, still }: { atmosphere: Atmosphere; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(atmosphere);
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    target.current = atmosphere;
    redraw.current();
  }, [atmosphere]);

  useEffect(() => {
    const element = canvas.current!;
    const gl = element.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      return shader;
    };
    const program = gl.createProgram()!;
    try {
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    } catch (error) {
      console.warn("Background art disabled:", error);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const locations = new Map<string, WebGLUniformLocation | null>();
    const uniform = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name)!;
    };

    // Current values ease toward the target so changes in weather or news
    // arrive as a slow shift rather than a cut.
    const start = target.current;
    const current = {
      colors: start.colors.map(color => [...color]),
      params: { ...start.params },
      pointer: [0.5, 0.5],
      scroll: 0,
    };
    const pointer = [0.5, 0.5];
    const onPointer = (event: PointerEvent) => {
      pointer[0] = event.clientX / window.innerWidth;
      pointer[1] = event.clientY / window.innerHeight;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const resize = () => {
      // Soft art loses nothing at low resolution, and it keeps phones cool.
      const scale = Math.min(0.6, 900 / Math.max(window.innerWidth, window.innerHeight));
      element.width = Math.max(1, Math.round(window.innerWidth * scale));
      element.height = Math.max(1, Math.round(window.innerHeight * scale));
      gl.viewport(0, 0, element.width, element.height);
    };
    resize();

    let frame = 0, last = 0, clock = 7 + Math.random() * 40;
    const draw = (ease: number) => {
      const aim = target.current;
      current.colors.forEach((color, i) => color.forEach((value, j) => {
        color[j] = value + (aim.colors[i][j] - value) * ease;
      }));
      for (const name of PARAMS) current.params[name] += (aim.params[name] - current.params[name]) * ease;
      current.pointer = current.pointer.map((value, i) => value + (pointer[i] - value) * 0.04);
      current.scroll += (Math.min(window.scrollY / window.innerHeight, 4) - current.scroll) * 0.08;

      gl.uniform2f(uniform("resolution"), element.width, element.height);
      gl.uniform1f(uniform("time"), clock);
      gl.uniform1f(uniform("scroll"), current.scroll);
      gl.uniform2f(uniform("pointer"), current.pointer[0], current.pointer[1]);
      gl.uniform3fv(uniform("colors"), current.colors.flat());
      for (const name of PARAMS) gl.uniform1f(uniform(name), current.params[name]);
      const echoes = aim.echoes.slice(0, MAX_ECHOES);
      gl.uniform1i(uniform("echoCount"), echoes.length);
      if (echoes.length) {
        gl.uniform4fv(uniform("echoes"), echoes.flatMap(echo => [echo.x, echo.y, echo.radius, echo.strength]));
        gl.uniform3fv(uniform("echoColors"), echoes.flatMap(echo => echo.color));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || now - last < 33) return; // ~30 fps is plenty for slow art
      clock += Math.min(now - last, 100) / 1000;
      last = now;
      draw(0.02);
    };
    if (still) {
      redraw.current = () => draw(1);
      draw(1);
    } else {
      frame = requestAnimationFrame(tick);
    }
    const onResize = () => { resize(); if (still) draw(1); };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      redraw.current = () => {};
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", onResize);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, [still]);

  return <canvas ref={canvas} className="art-canvas" aria-hidden="true" />;
}
