import {
  createPlate,
  createCroissant,
  createBagel,
  createCoffee,
  createBec,
  createEggs,
} from "../bank/food.js";

/** NYC breakfast — plate base, foods pop on correct guesses. */
export function buildBreakfastScene() {
  const base = createPlate();

  const croissant = createCroissant();
  croissant.position.set(-0.5, 0.1, 0.42);
  croissant.rotation.set(0.15, -0.55, 0.08);
  croissant.scale.setScalar(1.18);

  const bagel = createBagel();
  bagel.position.set(0.5, 0.1, -0.42);
  bagel.rotation.set(0.08, 0.45, -0.1);
  bagel.scale.setScalar(1.75);

  const bec = createBec();
  bec.position.set(0.48, 0.08, 0.44);
  bec.rotation.set(0.12, -0.4, 0.05);
  bec.scale.setScalar(1.75);

  const eggs = createEggs();
  eggs.position.set(-0.42, 0.09, -0.36);
  eggs.rotation.set(0.1, 0.35, -0.05);
  eggs.scale.setScalar(1.95);

  // Coffee tucked just behind the plate rim (behind pass keeps it under the plate).
  const coffee = createCoffee();
  coffee.position.set(0.42, 0.36, -0.72);
  coffee.scale.setScalar(1.5);

  return {
    base,
    items: { croissant, bagel, bec, eggs },
    behindItems: { coffee },
    fitRoots: [base, coffee],
  };
}
