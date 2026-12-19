import * as THREE from "three";

/**
 * Prop bank — dogs & mat.
 * Stable ids: dog-mat, dog-maltese, dog-pomeranian, dog-shiba, dog-corgi, dog-golden
 *
 * Abstract answers (pet names) map to distinct breeds so each correct guess
 * still pops a unique prop without spelling the name in 3D. Every breed has
 * its own silhouette (coat, ears, tail, leg length), not just a recolor.
 *
 * Dogs face +Z and stand on y = 0.
 */

function mat(color, emissive = color, emissiveIntensity = 0.12) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

function add(group, geometry, material, { pos = [0, 0, 0], scale, rot } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...pos);
  if (scale) mesh.scale.set(...scale);
  if (rot) mesh.rotation.set(...rot);
  group.add(mesh);
  return mesh;
}

const sphere = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
/** Faceted lump for fluffy coats. */
const fluff = (r) => new THREE.IcosahedronGeometry(r, 1);
/** Upright pointed ear. */
const pointyEar = (r, h) => new THREE.ConeGeometry(r, h, 4);

const NOSE = 0x1a1418;

function addEyes(dog, x, y, z, r = 0.022) {
  const eye = mat(NOSE, NOSE, 0.05);
  for (const side of [-1, 1]) add(dog, sphere(r, 5, 4), eye, { pos: [side * x, y, z] });
}

function addNose(dog, y, z, r = 0.028) {
  add(dog, sphere(r, 6, 5), mat(NOSE, NOSE, 0.05), { pos: [0, y, z] });
}

/**
 * One continuous tapered tube through `nodes` ({ p: [x,y,z], r, sx?, sy? }).
 * `sx` stretches the cross-section sideways, `sy` across the other axis
 * (vertical for a spine running along Z). Paths must stay out of the X axis
 * direction, which is used as the reference side vector.
 */
function loft(nodes, { radial = 7, steps = 4 } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    nodes.map((n) => new THREE.Vector3(...n.p)),
    false,
    "centripetal"
  );
  const rings = (nodes.length - 1) * steps + 1;
  const positions = [];
  const indices = [];
  const side = new THREE.Vector3();
  const across = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const seg = Math.min(nodes.length - 2, Math.floor(t * (nodes.length - 1)));
    const f = t * (nodes.length - 1) - seg;
    const a = nodes[seg];
    const b = nodes[seg + 1];
    const lerp = (key, fallback) =>
      THREE.MathUtils.lerp(a[key] ?? fallback, b[key] ?? fallback, f);
    const r = lerp("r", 0.05);
    const sx = lerp("sx", 1);
    const sy = lerp("sy", 1);

    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    side.copy(X).addScaledVector(tangent, -X.dot(tangent)).normalize();
    across.crossVectors(tangent, side);
    for (let j = 0; j < radial; j++) {
      const ang = (j / radial) * Math.PI * 2;
      const c = Math.cos(ang) * r * sx;
      const s = Math.sin(ang) * r * sy;
      positions.push(
        p.x + side.x * c + across.x * s,
        p.y + side.y * c + across.y * s,
        p.z + side.z * c + across.z * s
      );
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = a + radial;
      const d = b + radial;
      indices.push(a, b, c, b, d, c);
    }
  }

  const start = curve.getPoint(0);
  const end = curve.getPoint(1);
  const startIdx = positions.length / 3;
  positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
  const last = (rings - 1) * radial;
  for (let j = 0; j < radial; j++) {
    const next = (j + 1) % radial;
    indices.push(startIdx, next, j);
    indices.push(startIdx + 1, last + j, last + next);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Four legs that start thick inside the body and taper to the paw. Hind legs
 * bend back at the hock. `frontTop` / `backTop` are the body's centerline
 * height above each pair, so the leg tops stay buried in the torso.
 */
function addLegs(dog, legMat, pawMat, { x, front, back, frontTop, backTop = frontTop, thick }) {
  for (const sideX of [-1, 1]) {
    const lx = sideX * x;
    add(
      dog,
      loft([
        { p: [lx * 0.5, frontTop, front - 0.01], r: thick * 1.15 },
        { p: [lx, frontTop * 0.55, front + 0.01], r: thick * 0.7 },
        { p: [lx, frontTop * 0.22, front], r: thick * 0.5 },
        { p: [lx, 0.035, front + 0.01], r: thick * 0.48 },
      ]),
      legMat
    );
    add(
      dog,
      loft([
        { p: [lx * 0.5, backTop, back + 0.02], r: thick * 1.35 },
        { p: [lx, backTop * 0.62, back + 0.03], r: thick * 0.95 },
        { p: [lx, backTop * 0.3, back - 0.04], r: thick * 0.55 },
        { p: [lx, 0.035, back - 0.02], r: thick * 0.48 },
      ]),
      legMat
    );
    for (const z of [front + 0.025, back - 0.005]) {
      add(dog, sphere(thick * 0.62, 6, 4), pawMat, {
        pos: [lx, 0.025, z],
        scale: [1.05, 0.6, 1.3],
      });
    }
  }
}

/** Rectangular pet mat with piped edges and a paw-print corner — dog-day base. */
export const DOG_MAT_TOP_Y = 0.1;
const MAT_W = 2.6;
const MAT_D = 1.8;

export function createDogMat() {
  const group = new THREE.Group();
  const shell = mat(0xc4785a, 0xa85e42, 0.18);
  const panel = mat(0xf2e4d4, 0xe8d8c4, 0.22);
  const piping = mat(0xb06448, 0x96503a, 0.14);
  const print = mat(0xd9a088, 0xc48a72, 0.16);
  const bone = mat(0xfff6e8, 0xf0e6d6, 0.2);

  add(group, new THREE.BoxGeometry(MAT_W, 0.07, MAT_D), shell, { pos: [0, 0.035, 0] });
  add(group, new THREE.BoxGeometry(MAT_W - 0.24, 0.03, MAT_D - 0.24), panel, {
    pos: [0, 0.085, 0],
  });

  // Rounded piping along all four edges.
  const pipe = (len) => new THREE.CylinderGeometry(0.045, 0.045, len, 6);
  for (const side of [-1, 1]) {
    add(group, pipe(MAT_W), piping, {
      pos: [0, 0.07, side * (MAT_D / 2)],
      rot: [0, 0, Math.PI / 2],
    });
    add(group, pipe(MAT_D), piping, {
      pos: [side * (MAT_W / 2), 0.07, 0],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // Paw prints trailing across the front-right corner of the panel.
  const pawPrint = (x, z, rotY) => {
    const paw = new THREE.Group();
    add(paw, new THREE.CylinderGeometry(0.055, 0.06, 0.012, 7), print, {
      scale: [1, 1, 0.85],
    });
    for (const [tx, tz] of [
      [-0.06, 0.06],
      [-0.022, 0.085],
      [0.022, 0.085],
      [0.06, 0.06],
    ]) {
      add(paw, new THREE.CylinderGeometry(0.022, 0.022, 0.012, 6), print, { pos: [tx, 0, tz] });
    }
    paw.position.set(x, DOG_MAT_TOP_Y + 0.006, z);
    paw.rotation.y = rotY;
    group.add(paw);
  };
  pawPrint(0.98, 0.62, -0.5);
  pawPrint(0.76, 0.7, -0.3);

  // Bone toy resting on the back-right corner.
  const toy = new THREE.Group();
  add(toy, new THREE.CylinderGeometry(0.04, 0.04, 0.24, 6), bone, { rot: [0, 0, Math.PI / 2] });
  for (const x of [-0.13, 0.13]) {
    for (const z of [-0.045, 0.045]) {
      add(toy, sphere(0.048, 6, 5), bone, { pos: [x, 0, z] });
    }
  }
  toy.position.set(1.0, DOG_MAT_TOP_Y + 0.045, -0.64);
  toy.rotation.y = 0.6;
  group.add(toy);

  return group;
}

/** Small white lap dog: floor-length coat hides the legs, topknot with a pink bow. */
export function createDogMaltese() {
  const dog = new THREE.Group();
  const coat = mat(0xfbf8f2, 0xf0ebe2, 0.2);
  const shade = mat(0xe8e1d6, 0xddd5c8, 0.14);
  const bow = mat(0xf27aa4, 0xd85c88, 0.2);

  // Coat drapes to the floor like a skirt.
  add(dog, fluff(0.2), shade, { pos: [0, 0.14, 0], scale: [0.95, 0.7, 1.3] });
  for (const side of [-1, 1]) {
    add(dog, fluff(0.09), shade, { pos: [side * 0.12, 0.08, 0.1], scale: [0.9, 0.9, 1.2] });
    add(dog, fluff(0.09), shade, { pos: [side * 0.12, 0.08, -0.12], scale: [0.9, 0.9, 1.2] });
  }
  add(dog, fluff(0.17), coat, { pos: [0, 0.26, 0], scale: [1, 0.8, 1.35] });

  add(dog, fluff(0.115), coat, { pos: [0, 0.41, 0.17] });
  // Long ear fur falling past the jaw.
  for (const side of [-1, 1]) {
    add(dog, sphere(0.06, 6, 5), shade, {
      pos: [side * 0.1, 0.33, 0.16],
      scale: [0.6, 1.7, 0.7],
      rot: [0, 0, side * 0.12],
    });
  }
  add(dog, sphere(0.045), coat, { pos: [0, 0.385, 0.27], scale: [1, 0.8, 1] });
  addNose(dog, 0.395, 0.31, 0.022);
  addEyes(dog, 0.045, 0.43, 0.27, 0.024);

  // Topknot + bow.
  add(dog, sphere(0.045, 6, 5), coat, { pos: [0, 0.53, 0.15] });
  for (const side of [-1, 1]) {
    add(dog, new THREE.ConeGeometry(0.03, 0.06, 4), bow, {
      pos: [side * 0.035, 0.575, 0.15],
      rot: [0, 0, side * (Math.PI / 2)],
    });
  }
  add(dog, sphere(0.016, 5, 4), bow, { pos: [0, 0.575, 0.15] });

  // Plumed tail arching over the back.
  add(dog, fluff(0.06), coat, {
    pos: [0, 0.38, -0.18],
    scale: [0.8, 0.7, 1.7],
    rot: [0.9, 0, 0],
  });

  // Paw tips peeking out from under the coat.
  for (const side of [-1, 1]) {
    add(dog, sphere(0.03, 6, 4), coat, { pos: [side * 0.06, 0.02, 0.27], scale: [1, 0.6, 1.2] });
  }

  return dog;
}

/** Tiny orange puffball: huge neck ruff, little fox face, plume tail on the back. */
export function createDogPomeranian() {
  const dog = new THREE.Group();
  const coat = mat(0xf0a040, 0xd07e24, 0.2);
  const deep = mat(0xd07e24, 0xb06818, 0.14);
  const cream = mat(0xfbe0b0, 0xf0d098, 0.18);

  addLegs(dog, deep, cream, { x: 0.065, front: 0.08, back: -0.1, frontTop: 0.2, thick: 0.04 });
  add(dog, fluff(0.16), coat, { pos: [0, 0.22, -0.02], scale: [1, 0.95, 1.1] });

  // The ruff: a big fluffy collar the head sits in.
  add(dog, fluff(0.165), coat, { pos: [0, 0.32, 0.08], scale: [1.2, 1.05, 0.85] });
  add(dog, fluff(0.1), cream, { pos: [0, 0.26, 0.17], scale: [1, 1, 0.7] });

  add(dog, sphere(0.1), coat, { pos: [0, 0.4, 0.16] });
  add(dog, sphere(0.04), cream, { pos: [0, 0.38, 0.25], scale: [0.9, 0.8, 1.2] });
  addNose(dog, 0.385, 0.295, 0.02);
  addEyes(dog, 0.04, 0.42, 0.24, 0.02);

  for (const side of [-1, 1]) {
    add(dog, pointyEar(0.035, 0.07), deep, {
      pos: [side * 0.055, 0.495, 0.14],
      rot: [0, 0, -side * 0.25],
    });
  }

  add(dog, fluff(0.11), coat, { pos: [0, 0.36, -0.13], scale: [1.05, 0.8, 1.1] });

  return dog;
}

/** Fox-like red shiba: cream cheeks/chest, upright triangle ears, curled ring tail. */
export function createDogShiba() {
  const dog = new THREE.Group();
  const coat = mat(0xd9793a, 0xb05e28, 0.18);
  const deep = mat(0xb86430, 0x96501f, 0.12);
  const cream = mat(0xf7e6cc, 0xeedcbc, 0.2);

  addLegs(dog, coat, cream, {
    x: 0.07,
    front: 0.1,
    back: -0.2,
    frontTop: 0.3,
    backTop: 0.32,
    thick: 0.045,
  });
  add(
    dog,
    loft([
      { p: [0, 0.34, -0.31], r: 0.05 },
      { p: [0, 0.33, -0.23], r: 0.11, sx: 0.95 },
      { p: [0, 0.32, -0.08], r: 0.115, sx: 0.9, sy: 0.95 },
      { p: [0, 0.31, 0.08], r: 0.13, sx: 0.95, sy: 1.1 },
      { p: [0, 0.37, 0.19], r: 0.1 },
      { p: [0, 0.45, 0.25], r: 0.075 },
    ]),
    coat
  );
  add(dog, sphere(0.09), cream, { pos: [0, 0.31, 0.17], scale: [0.95, 1.1, 0.8] });
  add(dog, sphere(0.1), cream, { pos: [0, 0.24, 0], scale: [0.8, 0.45, 1.5] });

  add(dog, sphere(0.115, 10, 8), coat, { pos: [0, 0.48, 0.27], scale: [1.05, 0.95, 1] });
  for (const side of [-1, 1]) {
    add(dog, sphere(0.055), cream, { pos: [side * 0.06, 0.445, 0.31] });
  }
  add(
    dog,
    loft([
      { p: [0, 0.47, 0.3], r: 0.06 },
      { p: [0, 0.448, 0.38], r: 0.045, sx: 1.1, sy: 0.85 },
      { p: [0, 0.44, 0.42], r: 0.026 },
    ]),
    cream
  );
  addNose(dog, 0.448, 0.425, 0.022);
  addEyes(dog, 0.048, 0.51, 0.36, 0.019);

  for (const side of [-1, 1]) {
    add(dog, pointyEar(0.05, 0.1), coat, {
      pos: [side * 0.065, 0.6, 0.25],
      rot: [0, 0, -side * 0.15],
    });
    add(dog, pointyEar(0.028, 0.06), cream, {
      pos: [side * 0.065, 0.59, 0.275],
      rot: [0, 0, -side * 0.15],
    });
  }

  // Tail curled into a ring over the back.
  add(
    dog,
    loft([
      { p: [0, 0.35, -0.27], r: 0.04 },
      { p: [0, 0.43, -0.3], r: 0.035 },
    ]),
    deep
  );
  add(dog, new THREE.TorusGeometry(0.065, 0.032, 6, 10), deep, {
    pos: [0, 0.48, -0.24],
    rot: [0, Math.PI / 2, 0],
  });

  return dog;
}

/** Long, low corgi: stubby legs, big upright ears, white blaze and bib, no tail. */
export function createDogCorgi() {
  const dog = new THREE.Group();
  const coat = mat(0xe08a3c, 0xb86a28, 0.18);
  const white = mat(0xfff6ea, 0xf2e8d8, 0.2);

  addLegs(dog, coat, white, {
    x: 0.08,
    front: 0.2,
    back: -0.25,
    frontTop: 0.19,
    backTop: 0.2,
    thick: 0.05,
  });
  add(
    dog,
    loft([
      { p: [0, 0.21, -0.37], r: 0.05 },
      { p: [0, 0.21, -0.3], r: 0.12 },
      { p: [0, 0.2, -0.12], r: 0.12, sx: 0.95, sy: 0.95 },
      { p: [0, 0.2, 0.08], r: 0.125, sx: 0.95 },
      { p: [0, 0.21, 0.22], r: 0.12, sy: 1.05 },
      { p: [0, 0.29, 0.31], r: 0.09 },
      { p: [0, 0.35, 0.34], r: 0.07 },
    ]),
    coat
  );
  add(dog, sphere(0.1), white, { pos: [0, 0.18, 0.25], scale: [0.95, 1, 0.8] });
  // Fluffy rump where the tail would be.
  add(dog, fluff(0.08), coat, { pos: [0, 0.23, -0.34], scale: [1, 0.8, 0.6] });

  add(dog, sphere(0.125, 10, 8), coat, { pos: [0, 0.37, 0.36] });
  add(dog, sphere(0.05), white, { pos: [0, 0.42, 0.46], scale: [0.45, 1.1, 0.5] });
  add(
    dog,
    loft([
      { p: [0, 0.35, 0.4], r: 0.065 },
      { p: [0, 0.335, 0.47], r: 0.05, sy: 0.8 },
      { p: [0, 0.33, 0.5], r: 0.03 },
    ]),
    white
  );
  addNose(dog, 0.34, 0.505, 0.024);
  addEyes(dog, 0.05, 0.4, 0.46, 0.021);

  for (const side of [-1, 1]) {
    add(dog, pointyEar(0.065, 0.15), coat, {
      pos: [side * 0.08, 0.51, 0.33],
      rot: [0, 0, -side * 0.28],
    });
    add(dog, pointyEar(0.035, 0.09), white, {
      pos: [side * 0.077, 0.495, 0.355],
      rot: [0, 0, -side * 0.28],
    });
  }

  return dog;
}

/** Sitting golden retriever: upright chest, tucked hind legs, floppy ears, tongue out. */
export function createDogGolden() {
  const dog = new THREE.Group();
  const coat = mat(0xdca54e, 0xb57e30, 0.18);
  const deep = mat(0xb98436, 0x9a6a24, 0.12);
  const light = mat(0xf0cf8a, 0xe4bd70, 0.18);
  const tongue = mat(0xe86a7a, 0xd05060, 0.18);

  // Seated torso rising from rump on the floor up to the chest and neck.
  add(
    dog,
    loft([
      { p: [0, 0.08, -0.22], r: 0.07 },
      { p: [0, 0.15, -0.15], r: 0.15, sx: 1.05 },
      { p: [0, 0.28, -0.04], r: 0.145, sx: 0.95 },
      { p: [0, 0.42, 0.08], r: 0.155, sx: 0.95, sy: 1.05 },
      { p: [0, 0.54, 0.13], r: 0.11 },
      { p: [0, 0.63, 0.16], r: 0.085 },
    ]),
    coat
  );
  add(dog, fluff(0.11), light, { pos: [0, 0.39, 0.18], scale: [0.95, 1.15, 0.75] });

  // Straight front legs planted in front + folded hind legs tucked beside the rump.
  for (const sideX of [-1, 1]) {
    const lx = sideX * 0.08;
    add(
      dog,
      loft([
        { p: [lx * 0.55, 0.42, 0.1], r: 0.065 },
        { p: [lx, 0.26, 0.15], r: 0.045 },
        { p: [lx, 0.12, 0.16], r: 0.036 },
        { p: [lx, 0.035, 0.17], r: 0.034 },
      ]),
      coat
    );
    add(dog, sphere(0.04, 6, 4), light, {
      pos: [lx, 0.025, 0.19],
      scale: [1.05, 0.6, 1.3],
    });

    // Folded haunch + hind paw resting on the mat.
    add(
      dog,
      loft([
        { p: [lx * 0.7, 0.2, -0.14], r: 0.085 },
        { p: [sideX * 0.13, 0.12, -0.07], r: 0.072 },
        { p: [sideX * 0.12, 0.05, 0.01], r: 0.042 },
      ]),
      deep
    );
    add(dog, sphere(0.042, 6, 4), light, {
      pos: [sideX * 0.12, 0.025, 0.04],
      scale: [1.05, 0.6, 1.3],
    });
  }

  add(dog, sphere(0.13, 10, 8), coat, { pos: [0, 0.67, 0.18], scale: [1, 0.95, 1.05] });
  add(
    dog,
    loft([
      { p: [0, 0.65, 0.24], r: 0.07 },
      { p: [0, 0.625, 0.33], r: 0.058, sy: 0.85 },
      { p: [0, 0.62, 0.38], r: 0.04, sy: 0.8 },
    ]),
    light
  );
  addNose(dog, 0.635, 0.39, 0.03);
  add(dog, sphere(0.03, 6, 4), tongue, { pos: [0, 0.59, 0.36], scale: [0.8, 0.4, 1.1] });
  addEyes(dog, 0.055, 0.7, 0.295, 0.023);

  for (const side of [-1, 1]) {
    add(dog, sphere(0.07, 7, 5), deep, {
      pos: [side * 0.125, 0.63, 0.16],
      scale: [0.45, 1.3, 0.9],
      rot: [0, 0, side * 0.2],
    });
  }

  // Feathered tail resting along the mat behind the rump.
  add(
    dog,
    loft([
      { p: [0, 0.09, -0.22], r: 0.045 },
      { p: [0.05, 0.06, -0.34], r: 0.045, sx: 1.3 },
      { p: [0.12, 0.05, -0.44], r: 0.035, sx: 1.5 },
      { p: [0.17, 0.04, -0.49], r: 0.015 },
    ]),
    coat
  );

  return dog;
}
