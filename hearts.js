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
    bevelSegments: 2,
    curveSegments: 12,
  });
  geometry.center();

  const material = new THREE.MeshLambertMaterial({
    color: filled ? 0xffffff : 0x1a1418,
    emissive: filled ? 0xf4f0ea : 0x1a1418,
    emissiveIntensity: filled ? 0.4 : 0.12,
    flatShading: true,
  });

  const heart = new THREE.Group();
  heart.add(new THREE.Mesh(geometry, material));

  if (filled) {
    const rim = new THREE.Mesh(
      geometry.clone(),
      new THREE.MeshBasicMaterial({
        color: 0x1a1418,
        side: THREE.BackSide,
        flatShading: true,
      })
    );
    rim.scale.setScalar(1.1);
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

  const heart = createHeartMesh(filled);
  const bounds = new THREE.Box3().setFromObject(heart);
  const height = bounds.max.y - bounds.min.y;
  // Tip planted — Y spin turns front face → back → front around the bottom.
  heart.position.y = -bounds.min.y;

  const pivot = new THREE.Group();
  pivot.add(heart);
  scene.add(pivot);

  const half = height * 0.72;
  const lookY = height * 0.48;

  const syncSize = () => {
    const cssW = Math.max(1, container.clientWidth || 40);
    const cssH = Math.max(1, container.clientHeight || 40);
    renderer.setSize(Math.max(48, Math.round(cssW)), Math.max(48, Math.round(cssH)), false);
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

  syncSize();
  const resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(container);

  return {
    pivot,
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
  const hearts = slots.map((slot) =>
    createHeartSlot(slot, slot.dataset.filled === "true")
  );

  // Shared clock: all hearts spin 360° on Y together (front → back → front).
  const PERIOD = 280;
  const SPIN = 110;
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
      h.pivot.rotation.set(0, rotY, 0);
      h.render();
    }
    raf = requestAnimationFrame(tick);
  };
  tick();

  return () => {
    cancelAnimationFrame(raf);
    hearts.forEach((h) => h.dispose());
  };
}
