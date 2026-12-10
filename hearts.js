import * as THREE from "three";

function createHeartMesh(filled) {
  // Soft tip — mildly pointed (between sharp V and full U).
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.52);
  shape.bezierCurveTo(-0.14, -0.38, -0.55, -0.15, -0.55, 0.14);
  shape.bezierCurveTo(-0.55, 0.4, -0.28, 0.55, 0, 0.28);
  shape.bezierCurveTo(0.28, 0.55, 0.55, 0.4, 0.55, 0.14);
  shape.bezierCurveTo(0.55, -0.15, 0.14, -0.38, 0, -0.52);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 1,
    // Fewer segments → chunkier silhouette that reads at low res.
    curveSegments: 5,
  });
  geometry.center();

  const material = new THREE.MeshLambertMaterial({
    color: filled ? 0xffffff : 0x1a1418,
    emissive: filled ? 0xf4f0ea : 0x1a1418,
    emissiveIntensity: filled ? 0.4 : 0.12,
    flatShading: true,
  });

  const heart = new THREE.Group();
  const body = new THREE.Mesh(geometry, material);
  body.renderOrder = 1;
  heart.add(body);

  if (filled) {
    // Slightly inflated back-face shell — enough to hold at low res, not chunky.
    const rim = new THREE.Mesh(
      geometry.clone(),
      new THREE.MeshBasicMaterial({
        color: 0x1a1418,
        side: THREE.BackSide,
        flatShading: true,
      })
    );
    rim.scale.setScalar(1.16);
    rim.renderOrder = 0;
    heart.add(rim);
  }

  return heart;
}

function createHeartSlot(container, filled) {
  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.domElement.className = "heart-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 1.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.7);
  key.position.set(2, 3, 2);
  scene.add(key);

  // Build both looks up front so losing a heart is a visibility swap, not a rebuild.
  const looks = [true, false].map((isFilled) => {
    const heart = createHeartMesh(isFilled);
    const bounds = new THREE.Box3().setFromObject(heart);
    const height = bounds.max.y - bounds.min.y;
    // Tip planted — Y spin turns front face → back → front around the bottom.
    heart.position.y = -bounds.min.y;

    const pivot = new THREE.Group();
    pivot.add(heart);
    scene.add(pivot);
    return { filled: isFilled, pivot, half: height * 0.72, lookY: height * 0.48 };
  });
  let look = looks[0];

  const syncSize = () => {
    const { half, lookY } = look;
    const cssW = Math.max(1, container.clientWidth || 40);
    const cssH = Math.max(1, container.clientHeight || 40);
    // Same crunch as the plate, but a bit denser so the outline can hold.
    const pixelScale = 2.6;
    const bufW = Math.max(22, Math.round(cssW / pixelScale));
    const bufH = Math.max(22, Math.round(cssH / pixelScale));
    renderer.setSize(bufW, bufH, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    const a = cssW / cssH;
    if (a >= 1) {
      camera.left = -half * a;
      camera.right = half * a;
      camera.top = half;
      camera.bottom = -half;
    } else {
      camera.left = -half;
      camera.right = half;
      camera.top = half / a;
      camera.bottom = -half / a;
    }
    camera.position.set(0.1, lookY + 0.3, 1.55);
    camera.lookAt(0, lookY, 0);
    camera.updateProjectionMatrix();
  };

  const setFilled = (value) => {
    look = looks.find((l) => l.filled === value);
    for (const l of looks) l.pivot.visible = l === look;
    syncSize();
  };

  setFilled(filled);
  const resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(container);

  return {
    setFilled,
    setPose: (rotY, scale) => {
      for (const l of looks) {
        l.pivot.rotation.set(0, rotY, 0);
        l.pivot.scale.setScalar(scale);
      }
    },
    render: () => renderer.render(scene, camera),
    dispose: () => {
      resizeObserver.disconnect();
      scene.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

export function mountLives(container) {
  const slots = [...container.querySelectorAll(".life-slot")];
  const hearts = slots.map((slot) => ({
    slot,
    view: createHeartSlot(slot, slot.dataset.filled === "true"),
    lostAt: -Infinity,
  }));

  // Shared clock: all hearts spin 360° on Y together (front → back → front).
  const PERIOD = 280;
  const SPIN = 110;
  // A heart that was just lost does its own fast double spin with a bump.
  const LOSS = 40;
  let frame = 0;
  let raf = 0;

  const tick = () => {
    frame += 1;
    const local = frame % PERIOD;
    let rotY = 0;
    if (local < SPIN) {
      rotY = (local / SPIN) * Math.PI * 2;
    }
    for (const h of hearts) {
      const sinceLoss = frame - h.lostAt;
      if (sinceLoss < LOSS) {
        const t = sinceLoss / LOSS;
        const eased = 1 - Math.pow(1 - t, 3);
        h.view.setPose(eased * Math.PI * 4, 1 + 0.15 * Math.sin(t * Math.PI));
      } else {
        h.view.setPose(rotY, 1);
      }
      h.view.render();
    }
    raf = requestAnimationFrame(tick);
  };
  tick();

  /** Show `remaining` filled hearts, emptying from the right. */
  const setRemaining = (remaining) => {
    hearts.forEach((h, i) => {
      const filled = i < remaining;
      if (h.slot.dataset.filled === String(filled)) return;
      h.slot.dataset.filled = String(filled);
      h.view.setFilled(filled);
      if (!filled) h.lostAt = frame;
    });
    container.setAttribute("aria-label", `${remaining} of ${hearts.length} lives remaining`);
  };

  return {
    setRemaining,
    dispose: () => {
      cancelAnimationFrame(raf);
      hearts.forEach((h) => h.view.dispose());
    },
  };
}
