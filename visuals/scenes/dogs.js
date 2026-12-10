import {
  createDogBed,
  createDogSpaniel,
  createDogLab,
  createDogHusky,
  createDogBeagle,
  createDogCorgi,
} from "../bank/dogs.js";

/** Texas dog names — bed base; each name maps to a distinct breed stand-in. */
export function buildDogsScene() {
  const base = createDogBed();
  base.position.y = -0.05;

  const layouts = [
    { factory: createDogSpaniel, pos: [-0.35, 0.12, 0.2], rot: 0.5, scale: 1.05 },
    { factory: createDogLab, pos: [0.35, 0.12, 0.15], rot: -0.45, scale: 1.0 },
    { factory: createDogHusky, pos: [0.05, 0.14, -0.25], rot: 0.15, scale: 1.05 },
    { factory: createDogBeagle, pos: [-0.4, 0.1, -0.25], rot: 0.9, scale: 0.95 },
    { factory: createDogCorgi, pos: [0.4, 0.08, -0.2], rot: -0.8, scale: 1.1 },
  ];

  const ids = ["dog-spaniel", "dog-lab", "dog-husky", "dog-beagle", "dog-corgi"];
  const items = {};

  layouts.forEach((layout, i) => {
    const dog = layout.factory();
    dog.position.set(...layout.pos);
    dog.rotation.y = layout.rot;
    dog.scale.setScalar(layout.scale);
    items[ids[i]] = dog;
  });

  return {
    base,
    items,
    fitRoots: [base],
  };
}
