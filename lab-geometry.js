// Fields share object space, so orientation and the ray sampler stay identical during a morph.
export const geometry = `
float torus(vec2 axis, float radius, float tube) {
  return length(vec2(axis.x - radius, axis.y)) - tube;
}

float ring(vec3 point, vec3 axis, float radius, float tube) {
  float height = dot(point, axis);
  return torus(vec2(length(point - height * axis), height), radius, tube);
}

float rings(vec3 point) {
  // Disjoint radial ranges keep the three tori from intersecting as the piece turns.
  float outer = ring(point, vec3(.330, .494, .804), 1.055, .092);
  float middle = ring(point, vec3(-.539, .195, .819), .792, .088);
  float inner = ring(point, vec3(.229, -.676, .701), .514, .089);
  return min(outer, min(middle, inner));
}

float roundedCube(vec3 point) {
  vec3 d = abs(point) - vec3(.63);
  return length(max(d, 0.)) + min(max(d.x, max(d.y, d.z)), 0.) - .12;
}

float surface(vec3 point) {
  // A convex blend of distance fields opens and separates holes at the zero set.
  // No vertex or index correspondence is needed across changes in topology.
  float distance = 0.;
  if (uShape.x > 0.) distance += uShape.x * (length(point) - .98);
  if (uShape.y > 0.) distance += uShape.y * roundedCube(point);
  if (uShape.z > 0.) distance += uShape.z * rings(point);
  return distance;
}
`;

export function createMorph(shape = 0) {
  const weights = new Float32Array(3);
  const start = new Float32Array(3);
  let target = shape;
  let progress = 1;

  function finish() {
    progress = 1;
    weights.fill(0);
    weights[target] = 1;
  }
  finish();

  return {
    weights,
    get active() { return progress < 1; },
    select(shapeIndex, animate) {
      // Snapshot the weights that made the last frame, even during another morph.
      start.set(weights);
      target = shapeIndex;
      if (animate) progress = 0;
      else finish();
    },
    finish,
    advance(delta) {
      if (progress === 1) return;
      progress = Math.min(1, progress + delta / .76);
      if (progress === 1) {
        finish();
        return;
      }
      const eased = progress * progress * (3 - 2 * progress);
      for (let i = 0; i < weights.length; i++) {
        weights[i] = start[i] * (1 - eased) + (i === target ? eased : 0);
      }
    }
  };
}
