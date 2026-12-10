import * as THREE from "three";

/**
 * Prop bank — seniors / leisure.
 * Stable ids: park-bench, watering-can, book, tv, sneakers, toy-blocks
 *
 * Park bench seat top sits at PARK_BENCH_SEAT_Y after createParkBench().
 */

export const PARK_BENCH_SEAT_Y = 0.46;

function mat(color, emissive = color, emissiveIntensity = 0.12) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

/** Park bench — planked seat/back + iron frame (not a solid brown slab). Feet on y=0. */
export function createParkBench() {
  const bench = new THREE.Group();
  const woodLight = mat(0xd0a880, 0xb89060, 0.16);
  const woodMid = mat(0xc09060, 0xa07848, 0.14);
  const woodDeep = mat(0xa87848, 0x8a5e38, 0.12);
  const iron = mat(0x3a3a42, 0x2a2a30, 0.08);
  const ironHi = mat(0x505058, 0x3a3a42, 0.1);

  // Seat: four separate planks with visible gaps (top ≈ PARK_BENCH_SEAT_Y).
  const seatWoods = [woodLight, woodMid, woodDeep, woodMid];
  [-0.2, -0.07, 0.07, 0.2].forEach((z, i) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 0.095), seatWoods[i]);
    plank.position.set(0, 0.435, z);
    bench.add(plank);

    // Tiny bolt heads on each plank end
    for (const x of [-0.68, 0.68]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6), ironHi);
      bolt.position.set(x, 0.462, z);
      bench.add(bolt);
    }
  });

  // Under-seat rails + stretcher
  for (const z of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.035, 0.04), iron);
    rail.position.set(0, 0.395, z);
    bench.add(rail);
  }
  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.03, 0.03), iron);
  stretcher.position.set(0, 0.18, 0);
  bench.add(stretcher);

  // Backrest: horizontal slats with air gaps, slight recline
  const backWoods = [woodMid, woodLight, woodDeep, woodMid];
  [0.56, 0.68, 0.8, 0.92].forEach((y, i) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.065, 0.04), backWoods[i]);
    slat.position.set(0, y, -0.26);
    slat.rotation.x = -0.14;
    bench.add(slat);
  });

  // Cast-iron end frames
  for (const x of [-0.74, 0.74]) {
    // Legs
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), iron);
    frontLeg.position.set(x, 0.21, 0.2);
    bench.add(frontLeg);
    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), iron);
    backLeg.position.set(x, 0.21, -0.22);
    bench.add(backLeg);

    // Foot pads
    for (const z of [0.2, -0.22]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.1), ironHi);
      foot.position.set(x, 0.015, z);
      bench.add(foot);
    }

    // Side seat support
    const seatBeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.48), iron);
    seatBeam.position.set(x, 0.4, 0);
    bench.add(seatBeam);

    // Back post
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), iron);
    post.position.set(x, 0.72, -0.26);
    post.rotation.x = -0.1;
    bench.add(post);

    // Armrest + scrolled front upright
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.42), ironHi);
    arm.position.set(x, 0.56, 0.0);
    bench.add(arm);

    const armFront = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 8), iron);
    armFront.position.set(x, 0.48, 0.2);
    bench.add(armFront);

    const armKnob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), ironHi);
    armKnob.position.set(x, 0.58, 0.2);
    bench.add(armKnob);

    // Curved brace under arm (read as scroll with overlapping spheres)
    const brace = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), iron);
    brace.scale.set(0.55, 0.9, 1.4);
    brace.position.set(x, 0.48, 0.02);
    bench.add(brace);
  }

  // Ground feet at y=0; keep XZ centered. Seat top ≈ PARK_BENCH_SEAT_Y.
  const box = new THREE.Box3().setFromObject(bench);
  const center = box.getCenter(new THREE.Vector3());
  bench.position.x -= center.x;
  bench.position.y -= box.min.y;
  bench.position.z -= center.z;
  return bench;
}

export function createWateringCan() {
  const can = new THREE.Group();
  const metal = mat(0x6a9e72, 0x4e7e56, 0.18);
  const dark = mat(0x4e7e56, 0x3a6242, 0.1);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.28, 10), metal);
  body.position.y = 0.14;
  can.add(body);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.28, 6), dark);
  spout.rotation.z = Math.PI / 2.4;
  spout.position.set(0.22, 0.2, 0);
  can.add(spout);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 12, Math.PI), dark);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.14, 0.22, 0);
  can.add(handle);

  return can;
}

function makeOneBook(coverColor, coverDeep, y, yaw = 0, x = 0, z = 0) {
  const book = new THREE.Group();
  const cover = mat(coverColor, coverDeep, 0.16);
  const pages = mat(0xf5f0e8, 0xe8e0d4, 0.2);

  const block = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.36), pages);
  book.add(block);

  const front = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.012, 0.37), cover);
  front.position.y = 0.034;
  book.add(front);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.012, 0.37), cover);
  back.position.y = -0.034;
  book.add(back);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.066, 0.37), cover);
  spine.position.x = -0.145;
  book.add(spine);

  book.position.set(x, y, z);
  book.rotation.y = yaw;
  return book;
}

/** Two hardcover books stacked on the seat. */
export function createBook() {
  const stack = new THREE.Group();
  stack.add(makeOneBook(0x3a5f8a, 0x2a4a6e, 0, 0.08));
  stack.add(makeOneBook(0x8a3a3a, 0x6e2a2a, 0.072, -0.18, 0.02, 0.015));
  return stack;
}

/** Compact set meant to sit on the bench seat (short feet, not a tall stand). */
export function createTv() {
  const tv = new THREE.Group();
  const plastic = mat(0x3a3a40, 0x2a2a30, 0.1);
  const screen = mat(0x6a9ec8, 0x3a6a98, 0.25);
  const stand = mat(0x2a2a30, 0x1a1a20, 0.08);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.1), plastic);
  body.position.y = 0.2;
  tv.add(body);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.02), screen);
  glass.position.set(0, 0.2, 0.06);
  tv.add(glass);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.05, 6), stand);
  neck.position.y = 0.05;
  tv.add(neck);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 10), stand);
  base.position.y = 0.015;
  tv.add(base);

  return tv;
}

/**
 * Rounded Dunk / Converse silhouette — curved volumes, toe bumper,
 * cupsole foxing, swoosh-ish stripe, tongue + laces.
 */
export function createSneakers() {
  const pair = new THREE.Group();
  const canvas = mat(0x1c1c22, 0x101016, 0.1);
  const canvasSoft = mat(0x2a2a32, 0x1a1a22, 0.1);
  const toeCap = mat(0xf6f2ea, 0xe6e2da, 0.2);
  const midsole = mat(0xf3efe6, 0xe2ded4, 0.16);
  const outsole = mat(0x222228, 0x141418, 0.08);
  const stripe = mat(0xf6f2ea, 0xe6e2da, 0.14);
  const lace = mat(0xefebe2, 0xdfdbd2, 0.12);
  const tongue = mat(0x3a3a44, 0x2a2a34, 0.1);

  const makeShoe = (x, yaw) => {
    const shoe = new THREE.Group();

    // Rounded cupsole
    const sole = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 9), midsole);
    sole.scale.set(1.65, 0.32, 0.78);
    sole.position.set(0.03, 0.04, 0);
    shoe.add(sole);

    const foxing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 18), stripe);
    foxing.rotation.x = Math.PI / 2;
    foxing.position.set(0.03, 0.055, 0);
    foxing.scale.set(1.35, 0.78, 1);
    shoe.add(foxing);

    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), outsole);
    bottom.scale.set(1.55, 0.18, 0.72);
    bottom.position.set(0.03, 0.012, 0);
    shoe.add(bottom);

    // Soft upper body
    const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), canvas);
    vamp.scale.set(1.35, 0.72, 0.88);
    vamp.position.set(0.02, 0.11, 0);
    shoe.add(vamp);

    const quarter = new THREE.Mesh(new THREE.SphereGeometry(0.085, 11, 9), canvasSoft);
    quarter.scale.set(1.05, 0.85, 0.9);
    quarter.position.set(-0.07, 0.14, 0);
    shoe.add(quarter);

    // Padded collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.028, 8, 14), canvasSoft);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(-0.1, 0.18, 0);
    collar.scale.set(1, 0.85, 1.05);
    shoe.add(collar);

    // White toe bumper
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), toeCap);
    toe.scale.set(1.15, 0.85, 1.05);
    toe.position.set(0.16, 0.095, 0);
    shoe.add(toe);

    const toeCapBand = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 7, 14), toeCap);
    toeCapBand.rotation.y = Math.PI / 2;
    toeCapBand.position.set(0.12, 0.09, 0);
    toeCapBand.scale.set(0.7, 1, 1.05);
    shoe.add(toeCapBand);

    // Heel counter
    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), canvas);
    heel.scale.set(0.7, 1.1, 0.95);
    heel.position.set(-0.14, 0.13, 0);
    shoe.add(heel);

    // Side stripe / swoosh read
    for (const side of [-1, 1]) {
      const swoosh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), stripe);
      swoosh.scale.set(1.6, 0.28, 0.35);
      swoosh.position.set(0.02, 0.115, side * 0.085);
      swoosh.rotation.z = side * -0.35;
      swoosh.rotation.y = side * 0.2;
      shoe.add(swoosh);
    }

    // Tongue
    const tongueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), tongue);
    tongueMesh.scale.set(0.7, 1.2, 0.35);
    tongueMesh.position.set(0.0, 0.175, 0);
    tongueMesh.rotation.z = 0.35;
    shoe.add(tongueMesh);

    // Laces across the vamp
    for (let i = 0; i < 4; i++) {
      const lac = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 6), lace);
      lac.rotation.z = Math.PI / 2;
      lac.position.set(0.06 - i * 0.028, 0.155 + i * 0.008, 0);
      shoe.add(lac);
    }

    // Ankle patch
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10), stripe);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.1, 0.185, 0.075);
    shoe.add(badge);

    shoe.position.x = x;
    shoe.rotation.y = yaw;
    pair.add(shoe);
  };

  // Shoe-rack “11”: side-by-side, both toes toward the bench (−Z).
  makeShoe(-0.12, -Math.PI / 2);
  makeShoe(0.12, -Math.PI / 2);
  return pair;
}

/** Several toy-block towers — meant to sit behind the bench. */
export function createToyBlocks() {
  const pile = new THREE.Group();
  const colors = [0xe07060, 0x6a9e72, 0xf0c040, 0x6a8ec8, 0xd492c0, 0xe8a060, 0x90c0a0, 0xc070a0];

  const addStack = (ox, oz, blocks) => {
    blocks.forEach(([y, s, rot], i) => {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(s, s, s),
        mat(colors[(i + Math.round(ox * 10) + 8) % colors.length], colors[i % colors.length], 0.16)
      );
      block.position.set(ox + (i % 2) * 0.012, y, oz + ((i + 1) % 2) * -0.01);
      block.rotation.y = rot;
      pile.add(block);
    });
  };

  // Five towers of different heights behind the bench.
  addStack(-0.48, 0.04, [
    [0.06, 0.11, 0.12],
    [0.17, 0.105, -0.18],
    [0.275, 0.095, 0.22],
  ]);
  addStack(-0.22, -0.02, [
    [0.07, 0.13, 0.1],
    [0.2, 0.12, -0.2],
    [0.32, 0.11, 0.25],
    [0.43, 0.1, -0.15],
    [0.53, 0.09, 0.3],
  ]);
  addStack(0.05, -0.05, [
    [0.065, 0.12, -0.1],
    [0.185, 0.115, 0.2],
    [0.3, 0.105, -0.25],
    [0.41, 0.095, 0.15],
    [0.51, 0.09, -0.2],
    [0.6, 0.08, 0.1],
  ]);
  addStack(0.3, 0.0, [
    [0.06, 0.11, 0.15],
    [0.17, 0.105, -0.2],
    [0.275, 0.1, 0.25],
    [0.375, 0.09, -0.1],
  ]);
  addStack(0.52, 0.05, [
    [0.055, 0.1, -0.12],
    [0.155, 0.095, 0.2],
    [0.25, 0.09, -0.18],
    [0.34, 0.085, 0.15],
    [0.425, 0.08, -0.08],
  ]);

  return pile;
}
