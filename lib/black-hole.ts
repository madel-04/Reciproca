// The black hole behind the Goal and Gaps screens, drawn live with WebGL2.
//
// "Trace" follows one light ray per pixel through the curved space around the hole and
// stores where it crosses the disk and which way it leaves. "Stars" paints the sky it leaves
// towards. Both are expensive, so they run only when the size changes, in strips, each
// waiting for the GPU to finish the one before: the page stays smooth meanwhile. "Shade"
// runs every frame and colours the stored crossings with rotating gas, which is cheap.
//
// Distances are in Schwarzschild radii: the horizon is at r = 1.
// public/space/black-hole.webp is a frame of this at 16:10; it shows until the first frame
// is ready, and stays if WebGL2 is missing. public/space/sky.webp is the same sky without
// the hole.

const NOISE = `
float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const SKY = `
vec3 stars(vec3 d, float scale, float keep, float size) {
  vec3 p = d * scale, id = floor(p);
  float h = hash(id + 7.0);
  if (h > keep) return vec3(0.0);
  vec3 c = id + 0.25 + 0.5 * vec3(hash(id + 1.0), hash(id + 2.0), hash(id + 3.0));
  float off = length(cross(d, c)) / scale;
  float bright = pow(hash(id + 4.0), 5.0) * 1.6 + 0.12;
  float t = hash(id + 5.0);
  vec3 tint = t < 0.3 ? vec3(1.0, 0.80, 0.62) : t < 0.7 ? vec3(1.0, 0.97, 0.93) : vec3(0.70, 0.80, 1.0);
  return tint * bright * smoothstep(size * (0.6 + bright), 0.0, off);
}

float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.07 + 3.1; a *= 0.5; }
  return s;
}

vec3 sky(vec3 d) {
  vec3 c = stars(d, 46.0, 0.16, 0.00085) + stars(d, 95.0, 0.13, 0.00065) * 0.8 + stars(d, 190.0, 0.10, 0.0005) * 0.6;
  // A faint band of dust crossing the frame, like the Milky Way from a dark site.
  float band = exp(-pow(dot(d, normalize(vec3(0.42, 0.86, 0.1))) * 3.4, 2.0));
  float dust = fbm(d * 5.0 + 4.0), lanes = fbm(d * 9.0 + 20.0);
  float cloud = band * smoothstep(0.34, 0.8, dust) * smoothstep(0.75, 0.35, lanes);
  c *= 1.0 + band * 0.9;
  c += cloud * mix(vec3(0.05, 0.11, 0.18), vec3(0.15, 0.15, 0.21), smoothstep(0.45, 0.8, dust)) * 0.7;
  return c;
}`;

const VERT = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const TRACE = `#version 300 es
precision highp float;
uniform vec2 uRes;
layout(location = 0) out vec4 oHits;   // first and second disk crossing (x, z)
layout(location = 1) out vec4 oDir;    // direction the ray leaves in, w = 1 if it fell in
layout(location = 2) out vec4 oExtra;  // Doppler factor of each crossing, radius of the third

const float FOCAL = 1.42;
const vec2 CENTER = vec2(0.40, 0.07);  // where the hole sits, in picture heights from the centre
const float ROLL = -0.36;
const float DIST = 17.0;
const float ELEVATION = 0.135;

float doppler(vec3 hit, vec3 ray) {
  float r = length(hit);
  vec3 v = normalize(vec3(-hit.z, 0.0, hit.x)) * sqrt(0.5 / max(r - 1.0, 0.6));
  return sqrt(1.0 - min(dot(v, v), 0.9)) / (1.0 + dot(v, normalize(ray)));
}

void main() {
  // Same framing as the still picture with object-fit: cover; object-position: 78% 50%.
  float h = max(uRes.x / 1.6, uRes.y);
  vec2 hidden = vec2(h * 1.6, h) - uRes;
  vec2 p = (gl_FragCoord.xy + hidden * vec2(0.78, 0.5)) / h - vec2(0.8, 0.5) - CENTER;
  p = mat2(cos(ROLL), sin(ROLL), -sin(ROLL), cos(ROLL)) * p;

  vec3 pos = DIST * vec3(0.0, sin(ELEVATION), cos(ELEVATION));
  vec3 fwd = normalize(-pos);
  vec3 right = vec3(1.0, 0.0, 0.0);
  vec3 up = cross(right, fwd);
  vec3 vel = normalize(fwd * FOCAL + right * p.x + up * p.y);

  vec3 c = cross(pos, vel);
  float h2 = dot(c, c);
  vec2 hits[3] = vec2[3](vec2(0.0), vec2(0.0), vec2(0.0));
  vec3 dop = vec3(1.0);
  int n = 0;
  float fell = 0.0;

  for (int i = 0; i < 420; i++) {
    float r = length(pos);
    if (r < 1.0) { fell = 1.0; break; }
    if (r > 30.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(r * 0.055, 0.02, 0.9);
    vel += -1.5 * h2 * pos / (r * r * r * r * r) * dt;
    vec3 next = pos + vel * dt;
    if (pos.y * next.y < 0.0 && n < 3) {
      vec3 hit = mix(pos, next, pos.y / (pos.y - next.y));
      float hr = length(hit);
      if (hr > 2.3 && hr < 14.0) {
        hits[n] = hit.xz;
        dop[n] = doppler(hit, vel);
        n++;
      }
    }
    pos = next;
  }
  oHits = vec4(hits[0], hits[1]);
  oDir = vec4(normalize(vel), fell);
  oExtra = vec4(dop, length(hits[2]));
}`;

const STARS = `#version 300 es
precision highp float;
uniform sampler2D uDir;
out vec4 o;
const vec3 BASE = vec3(3.0, 6.0, 12.0) / 255.0;    // --background
const vec3 SHADOW = vec3(0.0, 0.0, 1.0) / 255.0;
${NOISE}
${SKY}
void main() {
  vec4 dir = texelFetch(uDir, ivec2(gl_FragCoord.xy), 0);
  o = vec4(dir.w > 0.5 ? SHADOW : BASE + sky(normalize(dir.xyz)), 1.0);
}`;

const SHADE = `#version 300 es
precision highp float;
uniform sampler2D uHits, uSky, uExtra;
uniform float uTime;
out vec4 o;

const float R_IN = 2.4;
const float R_OUT = 13.5;

${NOISE}
// Gas stretched into long threads along the orbit.
float gas(float r, float a, float seed) {
  vec2 d = vec2(cos(a), sin(a));
  float broad = noise(vec3(r * 1.1 + seed, d * 1.6));
  float mid = noise(vec3(r * 4.5 + seed, d * 2.2));
  float fine = noise(vec3(r * 17.0 + seed, d * 3.1));
  float hair = noise(vec3(r * 46.0 + seed, d * 4.0));
  float threads = mid * 0.45 + fine * 0.35 + hair * 0.2;
  return smoothstep(0.22, 0.8, broad * 0.45 + threads * 0.65) * (0.35 + 1.3 * threads * threads);
}

vec4 disk(vec2 hit, float dop) {
  float r = length(hit);
  if (r < R_IN || r > R_OUT) return vec4(0.0);
  float a = atan(hit.y, hit.x);
  // Inner gas orbits faster, which would wind the pattern up for ever. Two copies that
  // reset out of step and cross-fade keep it flowing without that.
  float w = 2.1 / pow(r, 1.5);
  const float T = 24.0;
  float k = fract(uTime / T), k2 = fract(k + 0.5);
  float g = mix(gas(r, a + w * (k - 0.5) * T, 0.0), gas(r, a + w * (k2 - 0.5) * T, 41.0), abs(2.0 * k - 1.0));

  float x = (r - R_IN) / (R_OUT - R_IN);
  float edge = smoothstep(0.0, 0.035, x) * pow(1.0 - x, 1.7);
  float heat = pow(R_IN / r, 1.15) * mix(1.0, dop, 0.55);
  vec3 rust = vec3(0.34, 0.10, 0.13), gold = vec3(0.93, 0.56, 0.25), white = vec3(1.0, 0.93, 0.82);
  vec3 col = mix(rust, gold, smoothstep(0.12, 0.5, heat));
  col = mix(col, white, smoothstep(0.45, 1.05, heat));
  float beam = mix(1.0, pow(dop, 3.0), 0.5);
  float density = g * edge;
  return vec4(col * density * beam * (0.25 + 2.6 * heat), clamp(density * 1.5, 0.0, 0.94));
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec4 hits = texelFetch(uHits, px, 0), extra = texelFetch(uExtra, px, 0);
  vec4 a = disk(hits.xy, extra.x), b = disk(hits.zw, extra.y), c = disk(vec2(extra.w, 0.0), extra.z);
  vec3 col = a.rgb + (1.0 - a.a) * (b.rgb + (1.0 - b.a) * c.rgb * 1.4);
  float through = (1.0 - a.a) * (1.0 - b.a) * (1.0 - c.a);
  o = vec4(1.0 - exp(-col * 1.5) + texelFetch(uSky, px, 0).rgb * through, 1.0);
}`;

/** Past this the extra sharpness isn't visible but the cost is. */
const MAX_PIXELS = 2_000_000;
const TRACE_STRIPS = 40;
const STAR_STRIPS = 12;

export type BlackHole = {
  resize: (cssWidth: number, cssHeight: number, dpr: number) => void;
  /** Call once per animation frame. Returns false while it is still getting ready. */
  frame: (seconds: number) => boolean;
  dispose: () => void;
};

/** Returns null when the browser can't do it. */
export function createBlackHole(canvas: HTMLCanvasElement): BlackHole | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  const program = (frag: string) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    return p;
  };
  const trace = program(TRACE);
  const stars = program(STARS);
  const shade = program(SHADE);
  const programs = [trace, stars, shade];

  const names = ["uHits", "uExtra", "uDir", "uSky"]; // texture units 0 to 3
  const textures = names.map(() => gl.createTexture());
  const [hits, extra, dir, sky] = textures;
  const traceTarget = gl.createFramebuffer();
  const starTarget = gl.createFramebuffer();

  let state: "compiling" | "ready" | "failed" = "compiling";
  let jobs: (() => void)[] = [];
  let fence: WebGLSync | null = null;
  let uTime: WebGLUniformLocation | null = null;

  const compiled = () => {
    if (state !== "compiling") return state === "ready";
    if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) return false;
    if (!programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
      console.warn("Black hole shader:", programs.map((p) => gl.getProgramInfoLog(p)).join("\n"));
      state = "failed";
      return false;
    }
    for (const p of programs) {
      gl.useProgram(p);
      names.forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(p, name), unit));
    }
    uTime = gl.getUniformLocation(shade, "uTime");
    state = "ready";
    return true;
  };

  const strips = (count: number, program: WebGLProgram, target: WebGLFramebuffer) =>
    Array.from({ length: count }, (_, i) => () => {
      const { width, height } = canvas;
      const y = Math.floor((height * i) / count);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, y, width, Math.floor((height * (i + 1)) / count) - y);
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, "uRes"), width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    });

  return {
    resize(cssWidth, cssHeight, dpr) {
      const scale = Math.min(Math.max(dpr, 1.4), 2, Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight)));
      canvas.width = Math.max(1, Math.round(cssWidth * scale));
      canvas.height = Math.max(1, Math.round(cssHeight * scale));
      textures.forEach((t, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, canvas.width, canvas.height, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      });
      for (const [target, outputs] of [[traceTarget, [hits, dir, extra]], [starTarget, [sky]]] as const) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        outputs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
        gl.drawBuffers(outputs.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      jobs = [...strips(TRACE_STRIPS, trace, traceTarget), ...strips(STAR_STRIPS, stars, starTarget)];
    },
    frame(seconds) {
      if (!compiled()) return false;
      if (fence) {
        if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
        gl.deleteSync(fence);
        fence = null;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      const job = jobs.shift();
      if (job) {
        job();
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        return false;
      }
      gl.useProgram(shade);
      gl.uniform1f(uTime, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(traceTarget);
      gl.deleteFramebuffer(starTarget);
      programs.forEach((p) => gl.deleteProgram(p));
    },
  };
}
