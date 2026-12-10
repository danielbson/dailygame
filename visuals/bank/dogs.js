import * as THREE from "three";

/**
 * Prop bank — dogs & bed.
 * Stable ids: dog-bed, dog-spaniel, dog-lab, dog-husky, dog-beagle, dog-corgi
 *
 * Abstract answers (pet names) map to distinct breed silhouettes so each
 * correct guess still pops a unique prop without spelling the name in 3D.
 */

function mat(color, emissive = color, emissiveIntensity = 0.12) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

/** Oval cushion / dog bed — scene base for pet days. */
export function createDogBed() {
  const bed = new THREE.Group();

  const outer = mat(0xc4785a, 0xa85e42, 0.18);
  const inner = mat(0xf2e4d4, 0xe8d8c4, 0.22);
  const rim = mat(0xb86a4e, 0x9a5238, 0.14);
  const bone = mat(0xfff6e8, 0xf0e6d6, 0.2);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.12, 20), outer);
  base.scale.set(1.15, 1, 0.95);
  bed.add(base);

  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.95, 0.1, 18), inner);
  cushion.position.y = 0.08;
  cushion.scale.set(1.12, 1, 0.92);
  bed.add(cushion);

  const wall = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.14, 8, 24), rim);
  wall.rotation.x = Math.PI / 2;
  wall.position.y = 0.14;
  wall.scale.set(1.12, 0.95, 1);
  bed.add(wall);

  // Decorative bone tag on the rim
  const tag = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), bone);
  shaft.rotation.z = Math.PI / 2;
  tag.add(shaft);
  for (const x of [-0.12, 0.12]) {
    for (const y of [-0.05, 0.05]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), bone);
      knob.position.set(x, y, 0);
      tag.add(knob);
    }
  }
  tag.position.set(0.7, 0.22, 0.55);
  tag.rotation.set(0.2, -0.4, 0.15);
  tag.scale.setScalar(0.85);
  bed.add(tag);

  const center = new THREE.Box3().setFromObject(bed).getCenter(new THREE.Vector3());
  bed.position.sub(center);
  return bed;
}

/**
 * Low-poly dog. `opts` tweaks coat / ears / snout / legs for breed feel.
 */
function createDogBody({
  coat = 0xc4a574,
  coatDeep = 0x9a7a4a,
  belly = 0xf0e4d0,
  ear = 0x8a6240,
  earScale = [1, 1.2, 0.35],
  earSpread = 0.16,
  snoutLen = 0.12,
  bodyScale = [1, 1, 1.05],
  legLen = 0.2,
  tailCurl = 0.35,
}) {
  const dog = new THREE.Group();
  const fur = mat(coat, coatDeep, 0.16);
  const furDeep = mat(coatDeep, coatDeep, 0.1);
  const pale = mat(belly, belly, 0.14);
  const nose = mat(0x1a1418, 0x1a1418, 0.05);
  const eye = mat(0x1a1418, 0x1a1418, 0.05);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), fur);
  torso.scale.set(...bodyScale);
  torso.position.set(0, 0.28 + legLen * 0.15, 0);
  dog.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), pale);
  chest.position.set(0, 0.22 + legLen * 0.15, 0.14);
  chest.scale.set(0.9, 0.7, 0.7);
  dog.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), fur);
  head.position.set(0, 0.48 + legLen * 0.1, 0.22);
  dog.add(head);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), pale);
  snout.position.set(0, 0.44 + legLen * 0.1, 0.22 + snoutLen);
  snout.scale.set(0.85, 0.7, 1.15);
  dog.add(snout);

  const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), nose);
  noseMesh.position.set(0, 0.45 + legLen * 0.1, 0.22 + snoutLen + 0.05);
  dog.add(noseMesh);

  for (const side of [-1, 1]) {
    const earMesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), mat(ear, ear, 0.1));
    earMesh.position.set(side * earSpread, 0.58 + legLen * 0.08, 0.18);
    earMesh.scale.set(...earScale);
    earMesh.rotation.z = side * 0.35;
    dog.add(earMesh);

    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 4), eye);
    eyeMesh.position.set(side * 0.06, 0.5 + legLen * 0.1, 0.32);
    dog.add(eyeMesh);
  }

  for (const [x, z] of [
    [-0.1, 0.1],
    [0.1, 0.1],
    [-0.1, -0.12],
    [0.1, -0.12],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, legLen, 6), furDeep);
    leg.position.set(x, legLen * 0.5, z);
    dog.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), pale);
    paw.position.set(x, 0.02, z + 0.01);
    paw.scale.set(1.1, 0.55, 1.2);
    dog.add(paw);
  }

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), fur);
  tail.position.set(0, 0.34 + legLen * 0.1, -0.24);
  tail.scale.set(0.7, 0.7, 1.6);
  tail.rotation.x = -tailCurl;
  dog.add(tail);

  return dog;
}

export function createDogSpaniel() {
  return createDogBody({
    coat: 0xb8895a,
    coatDeep: 0x8f6240,
    belly: 0xf3e6d2,
    ear: 0x6e4528,
    earScale: [0.9, 1.8, 0.4],
    earSpread: 0.14,
    snoutLen: 0.1,
    bodyScale: [1.05, 0.95, 1.1],
    legLen: 0.18,
    tailCurl: 0.5,
  });
}

export function createDogLab() {
  return createDogBody({
    coat: 0xd8b06a,
    coatDeep: 0xb89048,
    belly: 0xf0e0c4,
    ear: 0xb89048,
    earScale: [1, 1.05, 0.45],
    earSpread: 0.15,
    snoutLen: 0.14,
    bodyScale: [1.1, 1.05, 1.15],
    legLen: 0.24,
    tailCurl: 0.2,
  });
}

export function createDogHusky() {
  const dog = createDogBody({
    coat: 0xe8e4e0,
    coatDeep: 0xb8c0c8,
    belly: 0xffffff,
    ear: 0x8a9098,
    earScale: [0.95, 1.15, 0.4],
    earSpread: 0.15,
    snoutLen: 0.12,
    bodyScale: [1.05, 1.1, 1.1],
    legLen: 0.26,
    tailCurl: 0.55,
  });
  // Gray saddle patch
  const patch = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    mat(0x7a8490, 0x5a6470, 0.12)
  );
  patch.position.set(0, 0.36, -0.02);
  patch.scale.set(1.1, 0.7, 1.0);
  dog.add(patch);
  return dog;
}

export function createDogBeagle() {
  const dog = createDogBody({
    coat: 0xe8c49a,
    coatDeep: 0xc49862,
    belly: 0xfff6ea,
    ear: 0x5c3420,
    earScale: [0.95, 1.55, 0.35],
    earSpread: 0.15,
    snoutLen: 0.11,
    bodyScale: [1, 0.95, 1.05],
    legLen: 0.17,
    tailCurl: 0.15,
  });
  const saddle = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    mat(0x3a2818, 0x2a1810, 0.1)
  );
  saddle.position.set(0, 0.34, -0.04);
  saddle.scale.set(1.15, 0.65, 1.05);
  dog.add(saddle);
  return dog;
}

export function createDogCorgi() {
  return createDogBody({
    coat: 0xd4924a,
    coatDeep: 0xb07030,
    belly: 0xfff0dc,
    ear: 0xd4924a,
    earScale: [1.05, 1.25, 0.35],
    earSpread: 0.14,
    snoutLen: 0.08,
    bodyScale: [1.25, 0.85, 1.2],
    legLen: 0.1,
    tailCurl: 0.1,
  });
}
