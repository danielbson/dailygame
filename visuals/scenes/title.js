import { createBlackCat } from "../bank/cat.js";

/** Title-screen mascot — always-visible spinning black cat. */
export function buildTitleScene() {
  const base = createBlackCat();
  base.scale.setScalar(2.05);

  return {
    base,
    items: {},
    fitRoots: [base],
  };
}
