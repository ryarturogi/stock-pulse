/** The programs that the graphics card runs. All the light is linear until the last one. */

export const FULL = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

/** Puts the drawing of each screen where the scene has it, with its curve. */
export const SCREEN_VERTEX = `#version 300 es
layout(location = 0) in vec2 place;
layout(location = 1) in vec2 drawing;
out vec2 at;
void main() {
  at = drawing;
  gl_Position = vec4(place.x * 2.0 - 1.0, 1.0 - place.y * 2.0, 0.0, 1.0);
}`
export const SCREEN_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 at;
out vec4 color;
uniform sampler2D drawing;
void main() { color = texture(drawing, at); }`

const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}`

/** Adds the lights of the scene, each with its power of this moment, over the sky. */
export const LIGHT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D key, practical, screens, alarm, sun, mask, pictures;
uniform sampler2D lever;
uniform vec4 leverPlace;   // x, y, width, height
uniform vec2 leverStep;    // the position now, and how many there are
uniform sampler2D skyKey, skySun, skyNight, skyMask;
uniform vec4 view;        // the part of the picture that we see: x, y, width, height
uniform vec2 eye;         // how much the camera moved
uniform vec2 body;        // how much the ship moved
uniform vec3 powers;      // key, practical, screens
uniform vec2 events;      // alarm, sun
uniform vec3 spill;       // the color that the screens throw on the room
uniform vec4 sky;         // x, y, size, turn
uniform float skyPower, time, jump, floats, picturePower, sunrise;
uniform vec3 sunColor;
uniform vec4 bays[12];    // x, y, light, not used
uniform float hasBays;
${NOISE}
vec3 light(sampler2D plate, vec2 at) {
  vec3 y = pow(texture(plate, at).rgb, vec3(2.2));
  return y / max(vec3(0.02), 1.0 - y);
}
/** The light of one group. Where the lever is, it comes from the picture of its position. */
vec3 group(sampler2D plate, vec2 at, float row) {
  vec2 p = (at - leverPlace.xy) / leverPlace.zw;
  if (leverStep.y > 0.5 && p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) {
    return light(lever, vec2((leverStep.x + clamp(p.x, 0.004, 0.996)) / leverStep.y, (row + clamp(p.y, 0.004, 0.996)) / 5.0));
  }
  return light(plate, at);
}
vec3 stars(vec2 at) {
  vec3 sum = vec3(0);
  vec2 away = at - 0.5;
  for (int layer = 0; layer < 3; layer++) {
    float size = 46.0 + 58.0 * float(layer);
    // In a jump, each star becomes a line that leaves the center.
    float r = length(away) + 1e-4;
    vec2 turned = jump > 0.001 ? vec2(atan(away.y, away.x) * 1.9, log(r) * mix(0.5, 0.02, jump) - time * jump * 0.12 * (1.0 + float(layer))) : at;
    vec2 p = turned * size * vec2(jump > 0.001 ? 1.0 : 1.78, 1.0);
    vec2 cell = floor(p);
    float seed = hash(cell + float(layer) * 71.0);
    if (seed > 0.90) {
      vec2 spot = fract(p) - 0.5 - (vec2(hash(cell + 3.0), hash(cell + 9.0)) - 0.5) * 0.7;
      float glow = exp(-dot(spot, spot) * 260.0) * pow(hash(cell + 5.0), 5.0) * 3.2;
      vec3 tint = mix(vec3(1.0, 0.78, 0.58), vec3(0.66, 0.80, 1.0), hash(cell + 13.0));
      sum += glow * tint * (1.0 + jump * 14.0);
    }
  }
  return sum;
}
void main() {
  vec2 at = view.xy + uv * view.zw;
  // What is near moves more than what is far.
  float near = texture(mask, at - body).b;
  vec2 moved = at + eye * (near - 0.45);
  vec2 here = moved - body;
  vec2 inside = step(vec2(0), here) * step(here, vec2(1));
  vec4 cover = texture(mask, here) * inside.x * inside.y;

  vec3 room = vec3(0);
  if (cover.r > 0.002) {
    float bay = 1.0;
    if (hasBays > 0.5) {
      bay = 0.25;
      for (int i = 0; i < 12; i++) {
        vec2 d = (here - bays[i].xy) * vec2(1.78, 1.0);
        bay += bays[i].z * exp(-dot(d, d) * 180.0);
      }
    }
    room = group(key, here, 0.0) * powers.x + group(practical, here, 1.0) * powers.y * bay
      + group(alarm, here, 3.0) * events.x * vec3(1.0, 0.08, 0.04) * 1.6 + group(sun, here, 4.0) * events.y;
    vec3 glass = group(screens, here, 2.0);
    room += glass * (1.0 - cover.g) * spill * powers.z;
  }

  vec3 behind = vec3(0);
  if (cover.r < 0.998) {
    vec2 far = at + eye * -0.45;
    vec2 p = (far - sky.xy) * vec2(1.778, 1.0) / sky.z;
    float s = sin(sky.w), c = cos(sky.w);
    p = mat2(c, s, -s, c) * p / vec2(1.778, 1.0) + 0.5;
    vec2 ok = step(vec2(0), p) * step(p, vec2(1));
    float solid = texture(skyMask, p).r * ok.x * ok.y;
    vec3 planet = (light(skyKey, p) * skyPower + light(skySun, p) * sunrise * 1.5 + light(skyNight, p)) * ok.x * ok.y;
    behind = stars(far + vec2(time * 0.0006, 0.0)) * (1.0 - solid) * 0.75;
    // The sun itself, at the edge of the planet
    vec2 d = (far - sky.xy - vec2(0.166, -0.103) * sky.z) * vec2(1.778, 1.0);
    float dist = length(d);
    vec3 star = sunColor * (exp(-dist * dist * 5200.0) * 60.0 + 0.010 / (dist + 0.012) + 0.05 / (1.0 + dist * 9.0)) * sunrise;
    star += sunColor * sunrise * 0.5 * exp(-abs(d.y) * 210.0) * exp(-abs(d.x) * 3.2);
    behind = mix(behind + planet + star * (1.0 - solid * 0.85), behind, smoothstep(0.05, 0.5, jump));
    if (floats > 0.5) behind += pow(texture(pictures, vec2(at.x, 1.0 - at.y)).rgb, vec3(2.2)) * picturePower;
  }
  room += pow(texture(pictures, vec2(moved.x, 1.0 - moved.y)).rgb, vec3(2.2)) * cover.g * picturePower * (1.0 - floats);
  color = vec4(room + behind * (1.0 - cover.r), 1.0);
}`

/** One step of the glow: each step has half the size of the one before. */
export const DOWN = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D source;
uniform vec2 pixel;
uniform float first;
void main() {
  vec2 at = vec2(uv.x, 1.0 - uv.y);
  vec3 sum = texture(source, at).rgb * 4.0;
  sum += texture(source, at + pixel).rgb + texture(source, at - pixel).rgb;
  sum += texture(source, at + vec2(pixel.x, -pixel.y)).rgb + texture(source, at + vec2(-pixel.x, pixel.y)).rgb;
  sum /= 8.0;
  if (first > 0.5) {
    float top = max(sum.r, max(sum.g, sum.b));
    sum *= smoothstep(0.35, 1.6, top);
    sum = min(sum, vec3(24.0));
  }
  color = vec4(sum, 1.0);
}`
export const UP = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D source;
uniform vec2 pixel;
void main() {
  vec2 at = vec2(uv.x, 1.0 - uv.y);
  vec3 sum = vec3(0);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    float weight = float((2 - abs(i)) * (2 - abs(j)));
    sum += texture(source, at + vec2(i, j) * pixel).rgb * weight;
  }
  color = vec4(sum / 16.0 * 0.92, 1.0);
}`

/** The film stock and the lens: what makes light look like a photograph of light. */
export const DEVELOP = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D scene, glow;
uniform vec2 size;
uniform float exposure, frame, grain, noisy, flash, fringe;
uniform vec3 shadows, lights;   // the color of the film stock
uniform float contrast, saturation;
${NOISE}
vec3 film(vec3 x) {
  x = max(vec3(0), x);
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec2 at = vec2(uv.x, 1.0 - uv.y);
  vec2 off = at - 0.5;
  // A storm breaks the image in bands
  float band = step(1.0 - noisy * 0.10, noise(vec2(at.y * 26.0, frame * 0.61)));
  at.x += band * noisy * 0.012 * (hash(vec2(floor(at.y * 90.0), frame)) - 0.5);
  vec2 split = off * dot(off, off) * fringe;
  vec3 light = vec3(texture(scene, at + split).r, texture(scene, at).g, texture(scene, at - split).b);
  vec3 halo = texture(glow, at).rgb;
  light += halo * vec3(0.150, 0.088, 0.070);
  light *= exposure * mix(1.0, 0.42, smoothstep(0.22, 0.95, length(off * vec2(1.0, 0.86)) * 1.25));
  light += flash;
  vec3 c = pow(film(light), vec3(1.0 / 2.2));
  float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(grey), c, saturation);
  c = mix(c, c * c * (3.0 - 2.0 * c), contrast);
  c = mix(c + shadows * (1.0 - grey) * (1.0 - grey), c * lights, 0.5) * 1.0;
  vec2 dot2 = gl_FragCoord.xy / max(1.0, size.y / 1080.0);
  float speck = noise(dot2 * 0.85 + hash(vec2(frame, 1.0)) * 800.0) + noise(dot2 * 1.7 + hash(vec2(frame, 7.0)) * 500.0) - 1.0;
  c += speck * grain * (0.35 + 0.65 * (1.0 - abs(grey * 2.0 - 0.9)));
  color = vec4(c, 1.0);
}`
