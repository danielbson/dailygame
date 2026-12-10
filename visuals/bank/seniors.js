import * as THREE from "three";

/**
 * Prop bank — seniors / leisure.
 * Stable ids: park-bench, watering-can, book, tv, sneakers, toy-blocks
 */

function mat(color, emissive = color, emissiveIntensity = 0.12) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

/** Park bench — scene base for outdoor / leisure days. */
export function createParkBench() {
  const bench = new THREE.Group();
  const wood = mat(0xc4956a, 0xa87848, 0.16);
  const woodDeep = mat(0x8a5e38, 0x6e4828, 0.1);
  const iron = mat(0x3a3a42, 0x2a2a30, 0.08);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.45), wood);
  seat.position.y = 0.42;
  bench.add(seat);

  for (const z of [-0.12, 0.12]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.1), woodDeep);
    slat.position.set(0, 0.48, z);
    bench.add(slat);
  }

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.07), wood);
  back.position.set(0, 0.72, -0.2);
  back.rotation.x = -0.12;
  bench.add(back);

  for (const x of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), iron);
    leg.position.set(x, 0.21, 0.15);
    bench.add(leg);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), iron);
    legB.position.set(x, 0.21, -0.15);
    bench.add(legB);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), iron);
    arm.position.set(x, 0.55, 0);
    bench.add(arm);
  }

  const center = new THREE.Box3().setFromObject(bench).getCenter(new THREE.Vector3());
  bench.position.sub(center);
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

export function createBook() {
  const book = new THREE.Group();
  const cover = mat(0x3a5f8a, 0x2a4a6e, 0.16);
  const pages = mat(0xf5f0e8, 0xe8e0d4, 0.2);

  const block = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.36), pages);
  book.add(block);

  const front = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.012, 0.37), cover);
  front.position.y = 0.036;
  book.add(front);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.012, 0.37), cover);
  back.position.y = -0.036;
  book.add(back);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.072, 0.37), cover);
  spine.position.x = -0.145;
  book.add(spine);

  return book;
}

export function createTv() {
  const tv = new THREE.Group();
  const plastic = mat(0x3a3a40, 0x2a2a30, 0.1);
  const screen = mat(0x6a9ec8, 0x3a6a98, 0.25);
  const stand = mat(0x2a2a30, 0x1a1a20, 0.08);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.12), plastic);
  body.position.y = 0.28;
  tv.add(body);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.02), screen);
  glass.position.set(0, 0.28, 0.07);
  tv.add(glass);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 6), stand);
  neck.position.y = 0.08;
  tv.add(neck);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 10), stand);
  base.position.y = 0.02;
  tv.add(base);

  return tv;
}

export function createSneakers() {
  const pair = new THREE.Group();
  const upper = mat(0xe8eef4, 0xd0d8e0, 0.16);
  const sole = mat(0xf0c040, 0xd0a020, 0.14);
  const accent = mat(0x3a6aaa, 0x2a4a88, 0.12);

  const makeShoe = (x) => {
    const shoe = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), upper);
    body.scale.set(1.6, 0.7, 1.0);
    body.position.set(0, 0.08, 0);
    shoe.add(body);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), upper);
    toe.position.set(0.1, 0.07, 0);
    toe.scale.set(1.1, 0.65, 0.95);
    shoe.add(toe);

    const bottom = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.14), sole);
    bottom.position.set(0.02, 0.02, 0);
    shoe.add(bottom);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.12), accent);
    stripe.position.set(-0.02, 0.1, 0);
    shoe.add(stripe);

    shoe.position.x = x;
    shoe.rotation.y = x > 0 ? -0.25 : 0.25;
    pair.add(shoe);
  };

  makeShoe(-0.14);
  makeShoe(0.14);
  return pair;
}

export function createToyBlocks() {
  const pile = new THREE.Group();
  const colors = [0xe07060, 0x6a9e72, 0xf0c040, 0x6a8ec8, 0xd492c0];

  const placements = [
    [0, 0.06, 0, 0.12],
    [-0.1, 0.06, 0.08, 0.1],
    [0.1, 0.06, 0.06, 0.1],
    [-0.04, 0.16, -0.02, 0.1],
    [0.06, 0.16, 0.04, 0.09],
  ];

  placements.forEach(([x, y, z, s], i) => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), mat(colors[i], colors[i], 0.16));
    block.position.set(x, y, z);
    block.rotation.y = i * 0.35;
    pile.add(block);
  });

  return pile;
}
