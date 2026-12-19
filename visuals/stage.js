import * as THREE from "three";
import { createGroundShadow } from "./bank/shadow.js";
import { buildScene } from "./scenes/index.js";

/**
 * Shared low-poly / pixelated stage used by every daily scene.
 * Returns { reveal(modelId), dispose() } — same contract as the old mountPlate.
 *
 * options.pixelScale — CSS px per buffer pixel (default 3.2). Lower = sharper.
 * options.shadow — ground blob (default true).
 * options.pad — frustum padding around fit bounds (default 1.08).
 * options.viewDir — camera look direction (default game angle).
 * options.pivotY — vertical stage offset (default -0.28).
 * options.tiltDeg — base X tilt in degrees (default 8).
 */
export function mountStage(container, sceneId, options = {}) {
  const pixelScale = options.pixelScale ?? 3.2;
  const showShadow = options.shadow !== false;
  const PAD = options.pad ?? 1.08;
  const built = buildScene(sceneId);
  const {
    base,
    items = {},
    behindItems = {},
    fitRoots = [base],
  } = built;

  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 40);
  const viewDir = new THREE.Vector3(
    ...(Array.isArray(options.viewDir) ? options.viewDir : [0.2, 0.8, 1.4])
  ).normalize();

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: "low-power",
    logarithmicDepthBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.autoClear = false;
  renderer.domElement.className = "plate-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const key = new THREE.DirectionalLight(0xfff2e0, 0.95);
  key.position.set(2.2, 4.2, 3.8);
  const fill = new THREE.DirectionalLight(0xdde2ea, 0.35);
  fill.position.set(-3.0, 1.4, -1.2);
  const rimLight = new THREE.DirectionalLight(0xffe8d0, 0.35);
  rimLight.position.set(0.2, 0.6, 4.5);
  scene.add(key, fill, rimLight);

  const spin = new THREE.Group();
  spin.add(base);
  for (const item of Object.values(items)) spin.add(item);

  const pivot = new THREE.Group();
  const baseTiltX = THREE.MathUtils.degToRad(options.tiltDeg ?? 8);
  pivot.rotation.set(baseTiltX, 0, 0);
  pivot.position.y = options.pivotY ?? -0.28;
  pivot.add(spin);
  scene.add(pivot);

  const behindSpin = new THREE.Group();
  behindSpin.rotation.x = baseTiltX * 0.4;
  for (const item of Object.values(behindItems)) behindSpin.add(item);
  scene.add(behindSpin);

  const shadow = createGroundShadow();
  shadow.visible = showShadow;
  scene.add(shadow);

  const revealable = { ...items, ...behindItems };
  for (const item of Object.values(revealable)) item.visible = false;

  const popping = new Map();
  const POP = 24;
  const hasBehind = Object.keys(behindItems).length > 0;

  const viewExt = { maxX: 0, maxY: 0 };
  const corner = new THREE.Vector3();
  const fitMeshes = [];
  const collectMeshes = (root) => {
    root?.traverse((child) => {
      if (child.isMesh && child.geometry?.attributes?.position) fitMeshes.push(child);
    });
  };

  const behindList = Object.values(behindItems);

  const measureExtents = () => {
    fitMeshes.length = 0;
    for (const root of fitRoots) collectMeshes(root);
    viewExt.maxX = 0;
    viewExt.maxY = 0;

    const savedY = spin.rotation.y;
    const savedBehindYs = behindList.map((item) => item.rotation.y);
    camera.position.copy(viewDir).multiplyScalar(12);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);

    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      spin.rotation.y = angle;
      for (let b = 0; b < behindList.length; b++) {
        behindList[b].rotation.y = savedBehindYs[b] + angle;
      }
      pivot.updateMatrixWorld(true);
      behindSpin.updateMatrixWorld(true);
      for (const mesh of fitMeshes) {
        const attr = mesh.geometry.attributes.position;
        for (let v = 0; v < attr.count; v++) {
          corner.fromBufferAttribute(attr, v);
          corner.applyMatrix4(mesh.matrixWorld);
          corner.applyMatrix4(camera.matrixWorldInverse);
          viewExt.maxX = Math.max(viewExt.maxX, Math.abs(corner.x));
          viewExt.maxY = Math.max(viewExt.maxY, Math.abs(corner.y));
        }
      }
    }
    spin.rotation.y = savedY;
    for (let b = 0; b < behindList.length; b++) {
      behindList[b].rotation.y = savedBehindYs[b];
    }
    pivot.updateMatrixWorld(true);
    behindSpin.updateMatrixWorld(true);

    if (viewExt.maxX < 0.2) viewExt.maxX = 1.4;
    if (viewExt.maxY < 0.2) viewExt.maxY = 1.1;
  };

  const frameView = () => {
    const a = Math.max(0.2, camera.aspect || 1);
    const needX = viewExt.maxX * PAD;
    const needY = viewExt.maxY * PAD;
    let half;
    if (a >= 1) {
      half = Math.max(needY, needX / a);
      camera.left = -half * a;
      camera.right = half * a;
      camera.top = half;
      camera.bottom = -half;
    } else {
      half = Math.max(needX, needY * a);
      camera.left = -half;
      camera.right = half;
      camera.top = half / a;
      camera.bottom = -half / a;
    }
    camera.position.copy(viewDir).multiplyScalar(12);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };

  measureExtents();

  const syncSize = () => {
    const cssW = Math.max(1, container.clientWidth || container.offsetWidth);
    const cssH = Math.max(1, container.clientHeight || container.offsetHeight);
    const bufW = Math.max(96, Math.round(cssW / pixelScale));
    const bufH = Math.max(96, Math.round(cssH / pixelScale));
    renderer.setSize(bufW, bufH, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = cssW / cssH;
    frameView();
  };

  syncSize();
  const resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(container);

  let frame = 0;
  let raf = 0;

  const tick = () => {
    frame += 1;
    spin.rotation.y += 0.01;
    base?.userData?.update?.(frame);
    // Behind props (e.g. coffee) rotate on their local Y, staying put.
    if (hasBehind) {
      for (const item of behindList) item.rotation.y += 0.014;
    }
    pivot.rotation.x = baseTiltX + Math.sin(frame * 0.004) * 0.025;
    pivot.rotation.z = Math.sin(frame * 0.003) * 0.015;

    for (const [item, pop] of popping) {
      const t = Math.min(1, (frame - pop.start) / POP);
      const s = 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
      item.scale.setScalar(pop.scale * Math.max(0.001, s));
      if (t === 1) popping.delete(item);
    }

    renderer.clear();

    if (hasBehind) {
      const behindOn = Object.fromEntries(
        Object.entries(behindItems).map(([id, obj]) => [id, obj.visible])
      );
      pivot.visible = false;
      shadow.visible = false;
      behindSpin.visible = true;
      for (const [id, obj] of Object.entries(behindItems)) obj.visible = behindOn[id];
      renderer.render(scene, camera);

      renderer.clearDepth();
      behindSpin.visible = false;
      pivot.visible = true;
      shadow.visible = showShadow;
      renderer.render(scene, camera);

      behindSpin.visible = true;
      for (const [id, obj] of Object.entries(behindItems)) obj.visible = behindOn[id];
    } else {
      pivot.visible = true;
      shadow.visible = showShadow;
      behindSpin.visible = false;
      renderer.render(scene, camera);
    }

    raf = requestAnimationFrame(tick);
  };

  tick();

  const reveal = (name) => {
    const item = revealable[name];
    if (!item || item.visible) return;
    item.visible = true;
    popping.set(item, { start: frame, scale: item.scale.x });
    item.scale.setScalar(0.001);
  };

  const refit = () => {
    measureExtents();
    frameView();
  };

  // Async props (e.g. title meme cat) rebuild after mount — reframe when ready.
  if (base?.userData?.ready && typeof base.userData.ready.then === "function") {
    base.userData.ready.then(refit);
  }

  const dispose = () => {
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    scene.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        } else {
          if (child.material.map) child.material.map.dispose();
          child.material.dispose();
        }
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };

  return { reveal, dispose, refit };
}
