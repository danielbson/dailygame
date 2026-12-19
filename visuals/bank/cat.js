import * as THREE from "three";

/**
 * Prop bank — title mascot cat.
 * Stable ids: black-cat
 *
 * Sitting 3D low-poly black cat built with the same continuous `loft()`
 * language as the day 3 dogs. Faces +Z, centered for the spinning title stage.
 */

function mat(color, emissive = color, emissiveIntensity = 0.14) {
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
const pointyEar = (r, h) => new THREE.ConeGeometry(r, h, 4);

/** One continuous tapered tube through `nodes` ({ p: [x,y,z], r, sx?, sy? }). */
function loft(nodes, { radial = 7, steps = 4 } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    nodes.map((n) => new THREE.Vector3(...n.p)),
    false,
    "centripetal"
  );
  const rings = (nodes.length - 1) * steps + 1;
  const cols = radial + 1;
  const positions = [];
  const uvs = [];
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
    for (let j = 0; j < cols; j++) {
      const u = j / radial;
      const ang = u * Math.PI * 2;
      const c = Math.cos(ang) * r * sx;
      const s = Math.sin(ang) * r * sy;
      positions.push(
        p.x + side.x * c + across.x * s,
        p.y + side.y * c + across.y * s,
        p.z + side.z * c + across.z * s
      );
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = b + cols;
      indices.push(a, b, c, b, d, c);
    }
  }

  const start = curve.getPoint(0);
  const end = curve.getPoint(1);
  const startIdx = positions.length / 3;
  positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
  uvs.push(0.5, 0, 0.5, 1);
  const last = (rings - 1) * cols;
  for (let j = 0; j < radial; j++) {
    indices.push(startIdx, j + 1, j);
    indices.push(startIdx + 1, last + j, last + j + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Paint big golden cat eyes directly onto the head polygon's UV map (no separate eye meshes). */
function createCatFaceMat() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#282832";
  ctx.fillRect(0, 0, 128, 64);

  // On the vertical head loft, +Z (front center) is u = 0.75 (x = 96), eye height v ≈ 0.52 (y ≈ 31).
  for (const dx of [-10, 10]) {
    const cx = 96 + dx;
    const cy = 31;
    ctx.fillStyle = "#f0c040";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 5.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111116";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 1.9, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return new THREE.MeshLambertMaterial({
    map: tex,
    emissive: 0x1c1c26,
    emissiveIntensity: 0.16,
    flatShading: true,
  });
}

/** Sitting 3D black cat mascot for the title screen. */
export function createBlackCat() {
  const cat = new THREE.Group();
  // Charcoal-black so flat-shaded facets read clearly instead of turning into a flat silhouette.
  const fur = mat(0x282832, 0x1c1c26, 0.16);
  const deep = mat(0x1b1b24, 0x12121a, 0.1);
  const cream = mat(0xf6f2ea, 0xe8e2d8, 0.18);
  const pink = mat(0xe890a4, 0xd07088, 0.18);

  // Chubby seated blob body: wide base tapering inward toward the neck like the head.
  add(
    cat,
    loft([
      { p: [0, 0.03, -0.06], r: 0.16, sx: 1.14 },
      { p: [0, 0.13, -0.05], r: 0.17, sx: 1.08 },
      { p: [0, 0.24, -0.01], r: 0.14, sx: 0.95 },
      { p: [0, 0.34, 0.04], r: 0.112, sx: 0.88 },
      { p: [0, 0.41, 0.06], r: 0.088, sx: 0.86 },
    ]),
    fur
  );
  // White chest tuft.
  add(cat, sphere(0.072, 7, 5), cream, { pos: [0, 0.3, 0.135], scale: [0.95, 1.05, 0.58] });

  // Straight vertical front legs planted together + chubby tucked haunches.
  for (const sideX of [-1, 1]) {
    const lx = sideX * 0.058;
    add(
      cat,
      loft([
        { p: [lx, 0.32, 0.11], r: 0.048 },
        { p: [lx, 0.19, 0.12], r: 0.04 },
        { p: [lx, 0.08, 0.125], r: 0.035 },
        { p: [lx, 0.03, 0.128], r: 0.033 },
      ]),
      fur
    );
    add(cat, sphere(0.038, 6, 4), cream, {
      pos: [lx, 0.024, 0.148],
      scale: [1.05, 0.62, 1.25],
    });

    // Folded chubby haunch + paw beside the rump.
    add(
      cat,
      loft([
        { p: [lx * 0.75, 0.19, -0.1], r: 0.105 },
        { p: [sideX * 0.155, 0.11, -0.04], r: 0.085 },
        { p: [sideX * 0.14, 0.045, 0.04], r: 0.044 },
      ]),
      deep
    );
    add(cat, sphere(0.04, 6, 4), cream, {
      pos: [sideX * 0.14, 0.024, 0.065],
      scale: [1.1, 0.62, 1.25],
    });
  }

  // Pear/onigiri-shaped head with eyes painted directly onto the head polygon.
  add(
    cat,
    loft(
      [
        { p: [0, 0.38, 0.08], r: 0.11, sx: 1.15, sy: 0.9 },
        { p: [0, 0.46, 0.08], r: 0.21, sx: 1.16, sy: 0.95 },
        { p: [0, 0.56, 0.08], r: 0.19, sx: 1.08, sy: 0.94 },
        { p: [0, 0.65, 0.08], r: 0.145, sx: 1.0, sy: 0.9 },
        { p: [0, 0.71, 0.08], r: 0.06, sx: 0.95, sy: 0.85 },
      ],
      { radial: 10, steps: 4 }
    ),
    createCatFaceMat()
  );
  add(cat, sphere(0.06, 7, 5), fur, { pos: [0, 0.485, 0.25], scale: [1.2, 0.75, 0.82] });
  add(cat, sphere(0.022, 6, 5), pink, { pos: [0, 0.5, 0.292], scale: [1.15, 0.75, 0.8] });

  // Big, tall pointy ears relative to the head, still flush with the cheek/temple slope.
  for (const sideX of [-1, 1]) {
    add(cat, pointyEar(0.11, 0.38), fur, {
      pos: [sideX * 0.1, 0.74, 0.08],
      rot: [0.02, 0, sideX * 0.04],
    });
    add(cat, pointyEar(0.056, 0.2), pink, {
      pos: [sideX * 0.1, 0.75, 0.125],
      rot: [0.02, 0, sideX * 0.04],
    });
  }

  // Slender curled tail pivoted at the lower back so it sways gently.
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.07, -0.14);
  add(
    tailPivot,
    loft([
      { p: [0, 0, 0], r: 0.042 },
      { p: [0.13, 0, -0.1], r: 0.038 },
      { p: [0.25, 0.07, -0.04], r: 0.032 },
      { p: [0.28, 0.2, 0.05], r: 0.028 },
      { p: [0.24, 0.3, 0.08], r: 0.022 },
    ]),
    fur
  );
  cat.add(tailPivot);

  cat.userData.update = (frame) => {
    tailPivot.rotation.y = Math.sin(frame * 0.055) * 0.55;
    tailPivot.rotation.z = Math.sin(frame * 0.055 - 0.8) * 0.32;
  };

  // Center meshes inside an inner group so scaling `cat` in title.js stays centered.
  const box = new THREE.Box3().setFromObject(cat);
  const center = box.getCenter(new THREE.Vector3());
  const centered = new THREE.Group();
  while (cat.children.length) centered.add(cat.children[0]);
  centered.position.sub(center);
  cat.add(centered);
  return cat;
}
