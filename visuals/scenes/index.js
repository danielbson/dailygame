import { buildBreakfastScene } from "./breakfast.js";
import { buildDogsScene } from "./dogs.js";
import { buildSeniorsScene } from "./seniors.js";
import { buildTitleScene } from "./title.js";

const BUILDERS = {
  breakfast: buildBreakfastScene,
  dogs: buildDogsScene,
  seniors: buildSeniorsScene,
  title: buildTitleScene,
};

/** Resolve a puzzle `scene` id into a built scene graph. Falls back to breakfast. */
export function buildScene(sceneId) {
  const build = BUILDERS[sceneId] ?? BUILDERS.breakfast;
  return build();
}

export const SCENE_IDS = Object.keys(BUILDERS);
