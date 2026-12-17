import { geometry } from './lab-geometry.js';

const vertexSource = `#version 300 es
void main() {
  vec2 position = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(position * 2. - 1., 0., 1.);
}
`;

const fragmentSource = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform mat3 uRotation;
uniform vec3 uShape;
uniform vec3 uMovingLight;
uniform float uEntrance;
out vec4 fragment;

${geometry}

vec3 normalAt(vec3 point) {
  vec2 stepSize = vec2(.003, -.003);
  return normalize(
    stepSize.xyy * surface(point + stepSize.xyy) +
    stepSize.yyx * surface(point + stepSize.yyx) +
    stepSize.yxy * surface(point + stepSize.yxy) +
    stepSize.xxx * surface(point + stepSize.xxx)
  );
}

vec3 material(vec3 normal, vec3 eye, vec3 worldNormal) {
  vec3 key = normalize(vec3(-.72, .8, .87));
  vec3 wrap = normalize(vec3(.84, .23, -.42));
  float facing = max(dot(normal, eye), 0.);
  float rim = pow(1. - facing, 3.);
  float diffuse = max(dot(worldNormal, key), 0.);
  float bounce = max(-worldNormal.y, 0.);
  float edge = max(dot(worldNormal, wrap), 0.);
  float sheen = pow(max(dot(worldNormal, normalize(key + uRotation * eye)), 0.), 18.);
  float moving = smoothstep(.91, .997, dot(normal, uMovingLight));

  vec3 dark = vec3(.24, .085, .20);
  vec3 lit = vec3(.52, .31, .29) * pow(diffuse, .85);
  vec3 reflected = vec3(.13, .045, .084) * bounce + vec3(.22, .09, .18) * edge;
  vec3 outline = vec3(.27, .12, .17) * rim * (.38 + .62 * edge);
  vec3 highlights = vec3(.22, .17, .135) * sheen + vec3(.21, .16, .15) * moving;
  return dark + lit + reflected + outline + highlights;
}

vec4 unveil(vec3 color, vec2 screen, float facing) {
  if (uEntrance >= 1.) return vec4(color, 1.);
  float angle = fract(atan(screen.x, screen.y) / 6.2831853 + 1.);
  float traced = 1. - smoothstep(uEntrance * 2.12 - .065, uEntrance * 2.12, angle);
  float rim = pow(1. - facing, 2.8);
  float line = rim * traced * (1. - smoothstep(.50, .92, uEntrance));
  float volume = smoothstep(.24, .92, uEntrance);
  return vec4(mix(color, vec3(1., .70, .79), line * .78), max(volume, line));
}

void main() {
  float side = min(uSize.x, uSize.y);
  vec2 screen = (gl_FragCoord.xy * 2. - uSize) * (1.40 / side);
  mat3 inverseRotation = transpose(uRotation);
  vec3 eye = inverseRotation * vec3(0., 0., 4.65);
  vec3 ray = inverseRotation * normalize(vec3(screen, -4.65));

  // Only march inside a sphere that encloses every shape at every orientation.
  float along = dot(eye, ray);
  float discriminant = along * along - dot(eye, eye) + 1.33 * 1.33;
  if (discriminant <= 0.) discard;
  float reach = sqrt(discriminant);
  float depth = -along - reach;
  float end = -along + reach;
  float nearestDistance = 1.;
  float nearestDepth = depth;
  bool hit = false;

  for (int step = 0; step < 64; step++) {
    float distance = surface(eye + depth * ray);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestDepth = depth;
    }
    if (distance < .0018) { hit = true; break; }
    depth += distance * .97;
    if (depth > end) break;
  }

  // A thin coverage band softens grazing edges without multisampling the whole canvas.
  float edgeWidth = clamp(1.9 / side, .0032, .009);
  if (!hit && nearestDistance >= edgeWidth) discard;
  vec3 point = eye + (hit ? depth : nearestDepth) * ray;
  vec3 normal = normalAt(point);
  fragment = unveil(material(normal, -ray, uRotation * normal), screen, max(dot(normal, -ray), 0.));
  if (!hit) fragment.a *= 1. - smoothstep(.0018, edgeWidth, nearestDistance);
}
`;

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const message = gl.getShaderInfoLog(shader);
  gl.deleteShader(shader);
  throw new Error(message || 'No se pudo compilar la escena WebGL2.');
}

function link(gl) {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  let fragment;
  try {
    fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message || 'No se pudo enlazar la escena WebGL2.');
  } finally {
    gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
  }
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: false, powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true
  });
  if (!gl || gl.isContextLost()) return null;

  const program = link(gl);
  const position = new Float32Array(9);
  const uniforms = Object.fromEntries(
    ['uSize', 'uRotation', 'uShape', 'uMovingLight', 'uEntrance']
      .map((name) => [name, gl.getUniformLocation(program, name)])
  );
  gl.useProgram(program);
  gl.clearColor(0, 0, 0, 0);

  return {
    resize(cssWidth, cssHeight, ratio) {
      const density = Math.min(ratio || 1, 1.5, 680 / Math.max(cssWidth, cssHeight, 1));
      const width = Math.max(1, Math.round(cssWidth * density));
      const height = Math.max(1, Math.round(cssHeight * density));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.uSize, width, height);
    },
    draw(weights, yaw, pitch, light, entry) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cx = Math.cos(pitch), sx = Math.sin(pitch);
      // X pitch followed by Y yaw is uploaded as a column-major model rotation.
      position[0] = cy; position[1] = 0; position[2] = -sy;
      position[3] = sy * sx; position[4] = cx; position[5] = cy * sx;
      position[6] = sy * cx; position[7] = -sx; position[8] = cy * cx;
      gl.uniformMatrix3fv(uniforms.uRotation, false, position);
      gl.uniform3fv(uniforms.uShape, weights);
      const lift = .36 + .29 * Math.sin(light * .75);
      const orbit = Math.sqrt(1 - lift * lift);
      gl.uniform3f(uniforms.uMovingLight, Math.cos(light) * orbit, lift, Math.sin(light) * orbit);
      gl.uniform1f(uniforms.uEntrance, entry);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
