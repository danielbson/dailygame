import {
  DOG_MAT_TOP_Y,
  createDogMat,
  createDogMaltese,
  createDogPomeranian,
  createDogShiba,
  createDogCorgi,
  createDogGolden,
} from "../bank/dogs.js";

/** Texas dog names — rectangular mat base; each name maps to a distinct breed. */
export function buildDogsScene() {
  const base = createDogMat();
  base.position.y = -0.05;
  const ground = base.position.y;
  const floor = DOG_MAT_TOP_Y + ground;

  // Mat is 2.6 × 1.8 (X: ±1.3, Z: ±0.9). Shiba and Corgi tuck in toward the
  // back-left and back-right edges so all five read as one tight pack.
  const layouts = {
    "dog-maltese": { factory: createDogMaltese, pos: [-0.45, 0.52], y: floor, rot: 0.2, scale: 1.48 },
    "dog-pomeranian": { factory: createDogPomeranian, pos: [0.42, 0.62], y: floor, rot: -0.25, scale: 1.52 },
    "dog-shiba": { factory: createDogShiba, pos: [-1.02, -0.22], y: floor, rot: 0.45, scale: 1.38 },
    "dog-corgi": { factory: createDogCorgi, pos: [0.98, -0.3], y: floor, rot: -0.55, scale: 1.42 },
    "dog-golden": { factory: createDogGolden, pos: [0.0, -0.3], y: floor, rot: 0.1, scale: 1.68 },
  };

  const items = {};
  for (const [id, { factory, pos, y, rot, scale }] of Object.entries(layouts)) {
    const dog = factory();
    dog.position.set(pos[0], y, pos[1]);
    dog.rotation.y = rot;
    dog.scale.setScalar(scale);
    items[id] = dog;
  }

  return {
    base,
    items,
    fitRoots: [base, items["dog-golden"], items["dog-shiba"], items["dog-corgi"]],
  };
}
