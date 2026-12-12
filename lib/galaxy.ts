// The galaxy behind the Goal and Gaps screens, drawn live with WebGL2: a crowd of people on
// clean orbits around "You", in the lens colours. Those who stand out wander, and a line
// joins them while they are near each other. Now and then your question leaves the centre
// as a ring of light, and people light up as it passes.
//
// Everyone's orbit, colour and pace is decided once, in peopleTheOrbits(). Each frame only
// sends the time and the camera, and the graphics card works out where everyone is, so it's
// cheap and there is nothing to download. It runs in a worker (lib/galaxy.worker.ts).
//
// Distances are in disc radii. public/space/galaxy.webp is a frame of this at 16:10, for
// when WebGL2 is missing, not accelerated or slow to start.
import { LENSES, WILDCARD_COLOR } from "./types";

/** Where the galaxy sits on screen and how we look at it. */
export type Camera = {
  /** Centre, as a fraction of the window from the top left. */
  x: number;
  y: number;
  /** Radius of the disc, in window heights. */
  size: number;
  /** 0 looks straight down on the disc, 90 is edge-on. Degrees. */
  tilt: number;
  /** Slant of the long axis, rising to the right. Degrees. */
  roll: number;
  /** How large people and lines are drawn. 1 suits the whole disc in view. */
  dot: number;
};

/** By now everyone has flown out to their orbit and the links are drawn. Seconds. */
export const ENTRANCE = 3.5;
/** A moment with everyone in place and no ring of light, for a picture that doesn't move. */
export const AT_REST = 8.2;

const YOU = "#7FD4FF"; // --primary in app/globals.css
const ORBITS = 17;
const RING_SIDES = 120;
/** How near two people must be for a line to join them. */
const REACH = 0.27;
/** Your question sets off every so many seconds, and takes this long to reach the edge. */
const QUESTION_EVERY = 6.5;
const QUESTION_TRAVELS = 3.6;
/** Past this the extra sharpness isn't visible but the cost is. */
const MAX_PIXELS = 1_800_000;

const VIEW = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uCenter;   // pixels, y up
uniform float uSize;    // pixels
uniform vec2 uTilt;     // cos, sin
uniform vec2 uRoll;     // cos, sin
uniform float uTime;    // seconds since the entrance began
uniform float uDot;     // pixels per unit of size
uniform float uWave;    // how far out the question is; negative when there is none
const float EYE = 3.4;  // how far we are from the centre: closer means stronger perspective
const vec2 CORNERS[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));

float easeOut(float t) { return 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), 3.0); }
vec2 onDisc(float r, float angle) { return vec2(cos(angle), sin(angle)) * r; }
/** Closer things look larger. */
float zoomAt(vec2 q) { return EYE / max(EYE + q.y * uTilt.y, 0.3); }
vec2 toScreen(vec2 q) {
  vec2 p = vec2(q.x, q.y * uTilt.x) * zoomAt(q);
  return uCenter + vec2(p.x * uRoll.x - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.x) * uSize;
}
vec4 toClip(vec2 pixel) { return vec4(pixel / uRes * 2.0 - 1.0, 0.0, 1.0); }
/** 0 on the far side of the disc, 1 on the side nearest to us. */
float nearness(vec2 q) { return 0.5 - q.y * 0.5; }
/** How brightly the question lights whoever is on this orbit. */
float litBy(float r) {
  float d = (r - uWave) / 0.06;
  return uWave < 0.0 ? 0.0 : exp(-d * d) * (1.0 - 0.55 * min(uWave, 1.0));
}`;

const LINE_VERT = `${VIEW}
layout(location = 0) in vec4 aFrom;  // orbit, angle, pace, kind of line
layout(location = 1) in vec3 aTo;    // orbit, angle, pace
layout(location = 2) in vec3 aColor;
out vec4 vColor;
out float vAcross;
flat out float vHalf;
void main() {
  float kind = aFrom.w;              // 0 orbit, 1 between two people, 2 from You, 3 the question
  float r = kind == 3.0 ? max(uWave, 0.0) : aFrom.x;
  vec2 a = onDisc(r, aFrom.y + aFrom.z * uTime);
  vec2 b = onDisc(kind == 3.0 ? r : aTo.x, aTo.y + aTo.z * uTime);
  float met = smoothstep(2.6, ${ENTRANCE.toFixed(1)}, uTime);
  float alpha, width = 1.0;
  if (kind == 0.0) {
    alpha = 0.085 * (0.5 + 0.75 * nearness(a)) * smoothstep(0.0, 1.0, uTime - r * 0.9);
    width = 0.8;
  } else if (kind == 1.0) {
    alpha = 0.62 * (1.0 - smoothstep(0.15, ${REACH}, distance(a, b))) * met * (1.0 + litBy(r));
  } else if (kind == 2.0) {
    alpha = (0.42 * (1.0 - smoothstep(0.3, 0.52, aTo.x)) + 0.35 * litBy(aTo.x)) * met;
  } else {
    alpha = uWave < 0.0 ? 0.0 : 0.34 * max(0.0, 1.0 - uWave / 1.15);
    width = 1.4;
  }
  if (alpha < 0.004) {               // nothing to draw: off screen
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }
  vec2 from = toScreen(a), to = toScreen(b);
  vec2 along = normalize(to - from + vec2(1e-4, 0.0));
  // Never thinner than a pixel, only fainter: thin lines would shimmer as they turn.
  float wanted = width * uDot, drawn = max(wanted, 1.0);
  vec2 corner = CORNERS[gl_VertexID];
  vHalf = drawn * 0.5;
  vAcross = corner.y * (vHalf + 1.0);
  vColor = vec4(aColor, alpha * wanted / drawn);
  gl_Position = toClip(mix(from, to, corner.x * 0.5 + 0.5) + vec2(-along.y, along.x) * vAcross);
}`;

const LINE_FRAG = `#version 300 es
precision mediump float;
in vec4 vColor;
in float vAcross;
flat in float vHalf;
out vec4 o;
void main() {
  float a = min(vColor.a, 1.0) * clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0);
  o = vec4(vColor.rgb * a, a);
}`;

const PERSON_VERT = `${VIEW}
layout(location = 0) in vec4 aPlace;  // orbit, angle, pace, size
layout(location = 1) in vec3 aColor;
layout(location = 2) in vec3 aSelf;   // when they twinkle, how late they set off, whether they stand out
out vec2 vAt;
flat out vec3 vColor;
flat out vec4 vLook;                  // radius, its alpha, glow radius, its alpha
void main() {
  float out1 = easeOut((uTime - 0.15 - aPlace.x * 0.8 - aSelf.y) / 1.2); // flying out from You
  vec2 q = onDisc(aPlace.x * out1, aPlace.y + aPlace.z * uTime);
  float lit = litBy(aPlace.x), size = aPlace.w * zoomAt(q) * uDot;
  if (aSelf.z > 0.5) {
    float r = size * out1 * (1.0 + 0.35 * lit);
    vLook = vec4(r, (0.6 + 0.4 * nearness(q)) * out1, r * (3.6 + 1.6 * lit), (0.55 + 0.4 * lit) * out1);
  } else {
    float twinkle = 0.12 * sin(uTime * 1.1 + aSelf.x);
    vLook = vec4(size * (1.0 + 0.75 * lit), (0.5 + 0.4 * nearness(q) + twinkle + lit * 0.5) * out1, 0.0, 0.0);
  }
  vColor = aColor;
  vAt = CORNERS[gl_VertexID] * (max(vLook.x, vLook.z) + 1.0);
  gl_Position = toClip(toScreen(q) + vAt);
}`;

const PERSON_FRAG = `#version 300 es
precision mediump float;
in vec2 vAt;
flat in vec3 vColor;
flat in vec4 vLook;
out vec4 o;
void main() {
  float d = length(vAt);
  float body = clamp(vLook.x + 0.5 - d, 0.0, 1.0) * clamp(vLook.y, 0.0, 1.0);
  float away = 1.0 - min(d / max(vLook.z, 0.001), 1.0);
  float glow = away * away * 0.9 * vLook.w;
  vec3 face = vLook.z > 0.0 ? mix(vColor, vec3(1.0), 0.25) : vColor;
  o = vec4(vColor * glow, glow) * (1.0 - body) + vec4(face * body, body);
}`;

const LIGHT_VERT = `${VIEW}
uniform float uRadius;
out vec2 vAt;
void main() {
  vAt = CORNERS[gl_VertexID];
  gl_Position = toClip(uCenter + vAt * uRadius);
}`;

// "You", the same star as in the Universe graph, and the haze of its light over the disc.
const LIGHT_FRAG = `#version 300 es
precision highp float;
in vec2 vAt;
uniform vec3 uYou;
uniform float uHaze;
out vec4 o;
void main() {
  float d = length(vAt);
  if (d > 1.0) discard;
  if (uHaze > 0.0) {
    // Dither, or the long dark gradient shows steps.
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    float a = uHaze * (1.0 - d);
    o = vec4(max(vec3(0.196, 0.431, 0.667) * a + n / 255.0, 0.0), a);
    return;
  }
  vec4 c = mix(vec4(1.0), vec4(0.886, 0.961, 1.0, 0.95), min(d / 0.17, 1.0));
  c = mix(c, vec4(uYou, 0.5), clamp((d - 0.17) / 0.09, 0.0, 1.0));
  c = mix(c, vec4(uYou, 0.14), clamp((d - 0.26) / 0.29, 0.0, 1.0));
  c = mix(c, vec4(uYou, 0.0), clamp((d - 0.55) / 0.45, 0.0, 1.0));
  o = vec4(c.rgb * c.a, c.a);
}`;

export type Galaxy = {
  resize: (cssWidth: number, cssHeight: number, dpr: number) => void;
  /** Draws one frame, so many seconds into the entrance. Returns false while it is still getting ready. */
  frame: (seconds: number, camera: Camera) => boolean;
};

type RGB = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;
const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Always the same crowd, as the numbers the two shaders read: 10 for each person and each line. */
function peopleTheOrbits() {
  const rnd = random(21);
  const turn = 2 * Math.PI;
  const you = rgb(YOU);
  const [other, been, unusual] = LENSES.map((l) => rgb(l.color));
  // Each lens keeps to its own part of the disc, with strangers mixed in.
  const around = [other, been, unusual, been, other, rgb(WILDCARD_COLOR)];
  const people: number[] = [];
  const lines: number[] = [];
  const standOut: { r: number; angle: number; pace: number; color: RGB }[] = [];

  for (let k = 0; k < ORBITS; k++) {
    const r = 0.17 + k * 0.052;
    const places = Math.round(16 + r * 92);
    for (let i = 0; i < RING_SIDES; i++) {
      lines.push(r, (i / RING_SIDES) * turn, 0, 0, r, ((i + 1) / RING_SIDES) * turn, 0, 0.957, 0.973, 1);
    }
    for (let i = 0; i < places; i++) {
      if (rnd() < 0.2) continue; // gaps, or the orbits look like beads on a string
      const angle = ((i + rnd() * 0.55) / places) * turn + k * 0.37;
      const part = (((angle / turn + (rnd() - 0.5) * 0.3 - k * 0.018) % 1) + 1) % 1;
      const large = rnd() ** 15;
      const size = 1.15 + rnd() * 0.9 + large * 5.5;
      const color = mix(around[Math.floor(part * around.length)], you, Math.max(0, 0.65 - r) * 0.9);
      const twinkle = rnd() * turn;
      const late = rnd() * 0.5;
      let pace = turn / (170 + r * 110); // a slow turn, slower still farther out
      const stands = size > 2.9;
      if (stands) {
        pace *= 1 + (rnd() - 0.35) * 1.5; // their own pace, so they meet new people
        standOut.push({ r, angle, pace, color });
      }
      people.push(r, angle, pace, size, ...color, twinkle, late, stands ? 1 : 0);
    }
  }
  standOut.forEach((p, i) => {
    for (const o of standOut.slice(i + 1)) {
      if (Math.abs(p.r - o.r) < REACH) lines.push(p.r, p.angle, p.pace, 1, o.r, o.angle, o.pace, ...p.color);
    }
    if (p.r < 0.52) lines.push(0, 0, 0, 2, p.r, p.angle, p.pace, ...you);
  });
  for (let i = 0; i < RING_SIDES; i++) {
    lines.push(0, (i / RING_SIDES) * turn, 0, 3, 0, ((i + 1) / RING_SIDES) * turn, 0, ...you);
  }
  return { people: new Float32Array(people), lines: new Float32Array(lines) };
}
const NUMBERS = 10;

/** Returns null when the browser can't do it, or could only do it slowly. */
export function createGalaxy(canvas: OffscreenCanvas): Galaxy | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // By its own name, React's dev tooling takes this for a hook and breaks it inside a worker.
  const switchTo = gl.useProgram.bind(gl);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  const program = (vert: string, frag: string) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    return p;
  };
  const programs = [program(LIGHT_VERT, LIGHT_FRAG), program(LINE_VERT, LINE_FRAG), program(PERSON_VERT, PERSON_FRAG)];

  /** One row of numbers per person or line, split into the shader's inputs in order. */
  const table = (data: Float32Array, inputs: number[]) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let offset = 0;
    inputs.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, NUMBERS * 4, offset * 4);
      gl.vertexAttribDivisor(i, 1);
      offset += size;
    });
    return { array, rows: data.length / NUMBERS };
  };
  const crowd = peopleTheOrbits();
  const lines = table(crowd.lines, [4, 3, 3]);
  const people = table(crowd.people, [4, 3, 3]);
  const light = gl.createVertexArray();

  let ready = false;
  let failed = false;
  let pixelRatio = 1;
  let uniforms: Record<string, WebGLUniformLocation | null>[] = [];

  /** Asks whether the shaders are done without waiting for them, so it never holds up a frame. */
  const prepare = () => {
    if (failed) return;
    if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) return;
    if (!programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
      failed = true;
      console.warn("Galaxy shader:", programs.map((p) => gl.getProgramInfoLog(p)).join("\n"));
      return;
    }
    const names = ["uRes", "uCenter", "uSize", "uTilt", "uRoll", "uTime", "uDot", "uWave", "uRadius", "uYou", "uHaze"];
    uniforms = programs.map((p) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])));
    ready = true;
  };

  return {
    resize(cssWidth, cssHeight, dpr) {
      pixelRatio = Math.min(dpr, 2, Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight)));
      canvas.width = Math.max(1, Math.round(cssWidth * pixelRatio));
      canvas.height = Math.max(1, Math.round(cssHeight * pixelRatio));
    },
    frame(seconds, camera) {
      if (!ready) prepare();
      if (!ready || gl.isContextLost()) return false;
      const { width, height } = canvas;
      const rad = Math.PI / 180;
      const size = camera.size * height;
      const dot = (camera.dot * height) / 900; // sizes were chosen on a 900px high window
      const asked = (seconds - 3) % QUESTION_EVERY;
      const wave = seconds < 3 || asked > QUESTION_TRAVELS ? -1 : (asked / QUESTION_TRAVELS) * 1.15;

      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      uniforms.forEach((u, i) => {
        switchTo(programs[i]);
        gl.uniform2f(u.uRes, width, height);
        gl.uniform2f(u.uCenter, camera.x * width, (1 - camera.y) * height);
        gl.uniform1f(u.uSize, size);
        gl.uniform2f(u.uTilt, Math.cos(camera.tilt * rad), Math.sin(camera.tilt * rad));
        gl.uniform2f(u.uRoll, Math.cos(camera.roll * rad), Math.sin(camera.roll * rad));
        gl.uniform1f(u.uTime, seconds);
        gl.uniform1f(u.uDot, dot);
        gl.uniform1f(u.uWave, wave);
      });

      const drawLight = (radius: number, haze: number) => {
        switchTo(programs[0]);
        gl.uniform1f(uniforms[0].uRadius, radius);
        gl.uniform1f(uniforms[0].uHaze, haze);
        gl.uniform3f(uniforms[0].uYou, ...rgb(YOU));
        gl.bindVertexArray(light);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };
      const drawAll = (i: number, { array, rows }: typeof lines) => {
        switchTo(programs[i]);
        gl.bindVertexArray(array);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, rows);
      };
      drawLight(size * 1.25, 0.15);
      drawAll(1, lines);
      const sending = wave >= 0 && wave < 0.16 ? 0.12 * (1 - wave / 0.16) : 0;
      drawLight(55 * dot * (0.6 + 0.4 * easeOut(seconds / 0.7)) * (1 + 0.05 * Math.sin(seconds * 1.3) + sending), 0);
      drawAll(2, people);
      return true;
    },
  };
}
