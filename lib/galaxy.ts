// The galaxy behind the Goal and Gaps screens, drawn live with WebGL2.
//
// The hard part, the spiral itself, is painted ahead of time by scripts/build-galaxy.ts:
// one picture of the disc's light and one of its dust, both seen from above. Each frame
// only tilts and turns them, adds the glowing core, and draws a few thousand stars on top,
// so it's cheap and nothing has to warm up. It runs in a worker (lib/galaxy.worker.ts).
//
// Distances are in disc radii. public/space/galaxy.webp is a frame of this at 16:10; it
// shows until the first frame is ready, and stays if WebGL2 is missing or not accelerated.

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
};

const SECONDS_PER_TURN = 260;
const STARS = 16000;
/** Past this the extra sharpness isn't visible but the cost is. */
const MAX_PIXELS = 1_800_000;

const VIEW = `
uniform vec2 uRes;
uniform vec2 uCenter;   // pixels, y up
uniform float uSize;    // pixels
uniform vec2 uTilt;     // cos, sin
uniform vec2 uRoll;     // cos, sin
uniform vec2 uSpin;     // cos, sin
const float EYE = 3.4;  // how far we are from the centre: closer means stronger perspective
`;

const QUAD = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const DISC = `#version 300 es
precision highp float;
uniform sampler2D uLight, uDust;
${VIEW}
out vec4 o;

// A small round galaxy keeping ours company.
vec3 companion(vec2 p, vec2 at, float angle, vec2 radius, vec3 tint) {
  vec2 d = p - at;
  d = vec2(d.x * cos(angle) + d.y * sin(angle), d.y * cos(angle) - d.x * sin(angle)) / radius;
  float r = length(d);
  return tint * (exp(-r * 3.2) * 0.5 + exp(-r * r * 60.0) * 0.7);
}

void main() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uSize;
  p = vec2(p.x * uRoll.x + p.y * uRoll.y, p.y * uRoll.x - p.x * uRoll.y);

  // Where this pixel's line of sight meets the disc. q.y < 0 is the side nearest to us.
  float s = EYE * uTilt.x / max(EYE * uTilt.x - p.y * uTilt.y, 0.02);
  vec2 q = vec2(s * p.x, s * p.y * uTilt.x - EYE * (1.0 - s) * uTilt.y);
  vec2 uv = vec2(q.x * uSpin.x + q.y * uSpin.y, q.y * uSpin.x - q.x * uSpin.y) * 0.5 + 0.5;

  float rim = length(q);
  vec3 light = texture(uLight, uv).rgb;
  light *= light * 1.4 * step(rim, 1.0);
  vec3 haze = textureLod(uLight, uv, 5.0).rgb; // the disc isn't flat: light spills out of it
  haze *= haze * 1.4 * smoothstep(1.05, 0.85, rim);
  float dust = texture(uDust, uv).r;
  float steep = 1.0 + 0.9 * uTilt.y;           // edge-on, we look through more of it
  vec3 clear = exp(-dust * steep * vec3(1.15, 1.5, 1.95));

  // The core is a ball, so it looks the same from any side. Dust on our side of it hides it.
  float r = length(p * vec2(1.0, mix(1.0, 1.5, uTilt.y)));
  vec3 core = vec3(1.0, 0.95, 0.86) * (exp(-r * r * 900.0) * 1.3 + exp(-r * 22.0) * 1.5)
            + vec3(1.0, 0.80, 0.56) * (exp(-r * 8.5) * 0.62 + exp(-r * 4.0) * 0.11);
  float near = smoothstep(0.05, -0.12, q.y);

  vec3 c = light * 1.25 * mix(clear, vec3(1.0), 0.12) + haze * 0.30 * mix(clear, vec3(1.0), 0.5);
  c += core * mix(mix(clear, vec3(1.0), 0.75), clear, near);
  c += vec3(0.30, 0.42, 0.66) * exp(-rim * 2.6) * 0.07;
  c += companion(p, vec2(-0.30, -0.50), 0.9, vec2(0.16, 0.085), vec3(0.86, 0.88, 1.0));
  c += companion(p, vec2(0.18, 0.42), 0.2, vec2(0.075, 0.062), vec3(1.0, 0.88, 0.72));

  c = 1.0 - exp(-c * 1.75);
  float glow = max(c.r, max(c.g, c.b));
  // Dither, or the long dark gradients show steps.
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  o = vec4(max(c + n / 255.0 * step(0.004, glow), 0.0), clamp(glow * 1.1, 0.0, 1.0));
}`;

const STAR_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aStar;  // x, y on the disc, height above it, random
uniform sampler2D uLight;
uniform float uTime, uDot;
${VIEW}
out vec3 vColor;
void main() {
  // Turned with the disc, so a star stays on its arm.
  vec2 q = vec2(aStar.x * uSpin.x - aStar.y * uSpin.y, aStar.x * uSpin.y + aStar.y * uSpin.x);
  vec3 at = vec3(q.x, q.y * uTilt.x + aStar.z * uTilt.y, -q.y * uTilt.y + aStar.z * uTilt.x);
  float zoom = EYE / (EYE - at.z);
  vec2 p = at.xy * zoom;
  p = vec2(p.x * uRoll.x - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.x);
  gl_Position = vec4((uCenter + p * uSize) / uRes * 2.0 - 1.0, 0.0, 1.0);

  // Bright where the disc is bright, so the stars pick out the arms.
  vec3 local = textureLod(uLight, aStar.xy * 0.5 + 0.5, 3.0).rgb;
  float rnd = aStar.w, other = fract(aStar.w * 57.31), power = pow(rnd, 14.0);
  float twinkle = 0.78 + 0.22 * sin(uTime * (0.5 + other * 1.7) + other * 40.0);
  vec3 tint = mix(local / max(max(local.r, max(local.g, local.b)), 0.02), vec3(1.0), 0.45);
  float lit = smoothstep(0.02, 0.55, max(local.g, local.b));
  vColor = tint * lit * twinkle * (0.10 + 0.95 * power);
  gl_PointSize = uDot * zoom * (1.7 + 2.6 * power);
}`;

const STAR_FRAG = `#version 300 es
precision mediump float;
in vec3 vColor;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  o = vec4(vColor * exp(-dot(d, d) * 3.2), 0.0);
}`;

export type Galaxy = {
  resize: (cssWidth: number, cssHeight: number, dpr: number) => void;
  /** Draws one frame. Returns false while it is still getting ready. */
  frame: (seconds: number, camera: Camera) => boolean;
};

/** Always the same stars: more of them towards the centre, in a layer that thins outwards. */
function scatterStars() {
  let seed = 20;
  const rnd = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const stars = new Float32Array(STARS * 4);
  for (let i = 0; i < STARS; i++) {
    const r = 0.06 + 0.92 * Math.pow(rnd(), 0.72);
    const a = rnd() * 2 * Math.PI;
    stars.set([Math.cos(a) * r, Math.sin(a) * r, (rnd() + rnd() - 1) * 0.035, rnd()], i * 4);
  }
  return stars;
}

async function loadPicture(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return createImageBitmap(await res.blob(), { imageOrientation: "flipY" }); // decoded off the main thread
}

/** Returns null when the browser can't do it, or could only do it slowly. */
export function createGalaxy(canvas: OffscreenCanvas, origin: string): Galaxy | null {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // By its own name, React's dev tooling takes this for a hook and breaks it inside a worker.
  const switchTo = gl.useProgram.bind(gl);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");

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
  const programs = [program(QUAD, DISC), program(STAR_VERT, STAR_FRAG)];

  const textures = [gl.createTexture(), gl.createTexture()]; // light, dust
  const starBuffer = gl.createBuffer();
  const starArray = gl.createVertexArray();
  const emptyArray = gl.createVertexArray();
  gl.bindVertexArray(starArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, starBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, scatterStars(), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  let pictures: ImageBitmap[] | null = null;
  let uploaded = 0;
  let ready = false;
  let failed = false;
  let pixelRatio = 1;
  let uniforms: Record<string, WebGLUniformLocation | null>[] = [];

  Promise.all(["light", "dust"].map((name) => loadPicture(`${origin}/space/galaxy-${name}.webp`))).then(
    (loaded) => {
      pictures = loaded;
    },
    (e) => {
      failed = true;
      console.warn("Galaxy pictures:", e);
    },
  );

  /** One small step per frame, so getting ready never holds up the page. */
  const prepare = () => {
    if (failed || !pictures) return;
    if (uploaded < pictures.length) {
      gl.activeTexture(gl.TEXTURE0 + uploaded);
      gl.bindTexture(gl.TEXTURE_2D, textures[uploaded]);
      const [internal, format] = uploaded === 0 ? ([gl.RGB8, gl.RGB] as const) : ([gl.R8, gl.RED] as const);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, format, gl.UNSIGNED_BYTE, pictures[uploaded]);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      pictures[uploaded++].close();
      return;
    }
    if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) return;
    if (!programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
      failed = true;
      console.warn("Galaxy shader:", programs.map((p) => gl.getProgramInfoLog(p)).join("\n"));
      return;
    }
    uniforms = programs.map((p) => {
      switchTo(p);
      gl.uniform1i(gl.getUniformLocation(p, "uLight"), 0);
      gl.uniform1i(gl.getUniformLocation(p, "uDust"), 1);
      const names = ["uRes", "uCenter", "uSize", "uTilt", "uRoll", "uSpin", "uTime", "uDot"];
      return Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
    });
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
      const spin = (-2 * Math.PI * seconds) / SECONDS_PER_TURN;

      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      programs.forEach((p, i) => {
        const u = uniforms[i];
        switchTo(p);
        gl.uniform2f(u.uRes, width, height);
        gl.uniform2f(u.uCenter, camera.x * width, (1 - camera.y) * height);
        gl.uniform1f(u.uSize, camera.size * height);
        gl.uniform2f(u.uTilt, Math.cos(camera.tilt * rad), Math.sin(camera.tilt * rad));
        gl.uniform2f(u.uRoll, Math.cos(camera.roll * rad), Math.sin(camera.roll * rad));
        gl.uniform2f(u.uSpin, Math.cos(spin), Math.sin(spin));
        gl.uniform1f(u.uTime, seconds);
        gl.uniform1f(u.uDot, pixelRatio);
        if (i === 0) {
          gl.disable(gl.BLEND);
          gl.bindVertexArray(emptyArray);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.bindVertexArray(starArray);
          gl.drawArrays(gl.POINTS, 0, STARS);
        }
      });
      return true;
    },
  };
}
