import {
  PARK_BENCH_SEAT_Y,
  createParkBench,
  createWateringCan,
  createBook,
  createTv,
  createSneakers,
  createToyBlocks,
} from "../bank/seniors.js";

/** Seniors' favorite activities — bench base + activity props (no clipping). */
export function buildSeniorsScene() {
  const base = createParkBench();
  base.position.y = -0.05;

  // Seat plank tops after grounding + base offset.
  const seatTop = PARK_BENCH_SEAT_Y + base.position.y;

  // Near the sneakers; spout faces away (spout is +X in local space).
  // Nudged right so the can stays inside the stage framing while spinning.
  const wateringCan = createWateringCan();
  wateringCan.position.set(-0.15, base.position.y, 0.48);
  wateringCan.rotation.y = Math.PI; // spout points left, away from the shoes
  wateringCan.scale.setScalar(1.0);

  // Two-book stack on the seat planks, left side.
  const book = createBook();
  book.position.set(-0.35, seatTop + 0.02, 0.05);
  book.rotation.set(0.02, 0.4, 0.03);
  book.scale.setScalar(1.2);

  // TV on the seat planks, right side.
  const tv = createTv();
  tv.position.set(0.38, seatTop, 0.0);
  tv.rotation.y = -0.4;
  tv.scale.setScalar(0.92);

  // Neat parallel pair, closer to the bench; shifted right with the can.
  const sneakers = createSneakers();
  sneakers.position.set(0.4, base.position.y, 0.42);
  sneakers.rotation.y = 0;
  sneakers.scale.setScalar(1.15);

  // More block towers behind the backrest.
  const toyBlocks = createToyBlocks();
  toyBlocks.position.set(0.0, base.position.y, -0.58);
  toyBlocks.rotation.y = -0.1;
  toyBlocks.scale.setScalar(1.1);

  return {
    base,
    items: {
      "watering-can": wateringCan,
      book,
      tv,
      sneakers,
      "toy-blocks": toyBlocks,
    },
    fitRoots: [base, toyBlocks],
  };
}
