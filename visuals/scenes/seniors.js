import {
  createParkBench,
  createWateringCan,
  createBook,
  createTv,
  createSneakers,
  createToyBlocks,
} from "../bank/seniors.js";

/** Seniors' favorite activities — bench base + activity props. */
export function buildSeniorsScene() {
  const base = createParkBench();
  base.position.y = -0.1;

  const wateringCan = createWateringCan();
  wateringCan.position.set(-0.55, 0.05, 0.35);
  wateringCan.rotation.y = 0.4;
  wateringCan.scale.setScalar(1.15);

  const book = createBook();
  book.position.set(-0.15, 0.28, 0.05);
  book.rotation.set(0.1, 0.5, 0.05);
  book.scale.setScalar(1.35);

  const tv = createTv();
  tv.position.set(0.55, 0.02, -0.15);
  tv.rotation.y = -0.35;
  tv.scale.setScalar(1.05);

  const sneakers = createSneakers();
  sneakers.position.set(0.2, 0.02, 0.4);
  sneakers.rotation.y = 0.2;
  sneakers.scale.setScalar(1.2);

  const toyBlocks = createToyBlocks();
  toyBlocks.position.set(-0.45, 0.02, -0.25);
  toyBlocks.rotation.y = -0.3;
  toyBlocks.scale.setScalar(1.15);

  return {
    base,
    items: {
      "watering-can": wateringCan,
      book,
      tv,
      sneakers,
      "toy-blocks": toyBlocks,
    },
    fitRoots: [base],
  };
}
