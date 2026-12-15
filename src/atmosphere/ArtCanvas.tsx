import { useEffect, useRef } from "react";
import type { Atmosphere } from "./compose";

const MAX_ECHOES = 10;

const VERTEX = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

// Long-exposure trails. Wind sets the speed and each week's signals bend the lines.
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

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  float aspect = resolution.x / resolution.y;
  vec2 p = uv + (pointer - 0.5) * vec2(0.04, -0.055);
  p.y -= sin(scroll * 1.15) * 0.15;
  float t = time * (0.065 + 0.13 * flow);
  float x = p.x + scroll * 0.07;
  float bend = (0.08 + turbulence * 0.13) * sin(x * 5.0 + sin(t * 0.68));
  float sweep = 0.10 + 0.73 * smoothstep(0.22, 1.22, x) + bend;
  float width = 0.04 + 0.17 * (0.5 + 0.5 * cos(6.5 * x - t * 0.44));
  float phase = sin(t * 0.56 + x * 4.3);
  float d = p.y - sweep - phase * (0.03 + night * 0.06);
  float edge = 1.0 - smoothstep(0.0, 0.48, abs(d));
  vec3 c = mix(colors[0], colors[1], edge * edge * 0.65);
  vec3 light = mix(colors[2], colors[4], 0.5 + 0.4 * phase);

  // Two crossing exposures, each with a tight edge and a fainter trail.
  // fwidth preserves the fine lines on the fractional-resolution canvas.
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float v = d + k * (0.18 * sin(x * 6.3 - t * 0.47) - 0.04);
    float band = v / width;
    float envelope = exp(-abs(band) * 1.65);
    float strands = band * (4.0 + strata * 5.0) + t * 0.39;
    float aa = clamp(fwidth(strands), 0.025, 0.5);
    float trace = 1.0 - smoothstep(0.0, aa, abs(fract(strands) - 0.5));
    float breaks = 1.0 - fracture * smoothstep(0.35, 0.95, sin(x * 38.0 - band * 2.0 + t));
    float rim = exp(-abs(v) * 210.0);
    float streak = envelope * (0.25 + trace * 0.37 * (1.0 - aa * 2.0)) + rim * 0.56;
    vec3 tint = mix(light, colors[3], k * (0.58 + 0.36 * sin(x * 4.0 + t)));
    c += tint * streak * breaks * (0.66 + bloom * 0.34) * (1.0 - k * 0.36);
  }

  // A faint lens ring for each recorded week, newest first.
  vec2 centered = (p - 0.5) * vec2(aspect, 1.0);
  for (int i = 0; i < ${MAX_ECHOES}; i++) {
    if (i >= echoCount) break;
    vec4 e = echoes[i];
    vec2 centre = e.xy * vec2(aspect, 1.0)
      + 0.025 * vec2(sin(t + float(i) * 1.7), cos(t * 0.8 + float(i) * 2.3));
    float ring = abs(length(centered - centre) - e.z);
    float lens = exp(-ring * 54.0) * 0.38 + exp(-ring * 350.0);
    c += echoColors[i] * lens * e.w * 0.5;
  }

  // Keep the text column in shadow. Clouds mute colour, not contrast.
  float quiet = smoothstep(0.39, 0.94, uv.x) + 1.0 - smoothstep(0.0, 0.25, uv.y);
  c = mix(colors[0], c, 0.18 + 0.75 * clamp(quiet, 0.0, 1.0));
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(luma), haze * 0.45);
  c *= 1.0 - 0.14 * night;
  // Stable film grain instead of per-frame noise.
  c += (hash(gl_FragCoord.xy) - 0.5) * (0.022 + 0.04 * grain);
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
    element.hidden = false;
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
      // Keep the fragment count bounded on phones and high-DPI displays.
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

  return <canvas ref={canvas} hidden className="art-canvas" aria-hidden="true" />;
}
