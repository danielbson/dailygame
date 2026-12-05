import * as THREE from "three";

/**
 * Solid cream plate — opaque primitives so the lip never shows through.
 */
function createPlateMesh() {
  const plate = new THREE.Group();

  const wellMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    flatShading: true,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
  });
  const rimMat = new THREE.MeshLambertMaterial({
    color: 0xfaf7f2,
    flatShading: true,
    emissive: 0xf7f4ef,
    emissiveIntensity: 0.15,
  });
  const outerMat = new THREE.MeshLambertMaterial({
    color: 0xf6f2ec,
    flatShading: true,
    emissive: 0xf3efe9,
    emissiveIntensity: 0.12,
  });
  const underMat = new THREE.MeshLambertMaterial({
    color: 0xf2ede6,
    flatShading: true,
  });

  // Solid base puck — shallower overall height.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.24, 0.06, 40), underMat);
  base.position.y = 0.0;
  plate.add(base);

  // Inner well floor (sits on the base).
  const well = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.03, 40), wellMat);
  well.position.y = 0.035;
  plate.add(well);

  // Raised lip — slightly lower still.
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.055, 10, 48), rimMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.08;
  plate.add(lip);

  // Outer wall band under the lip for thickness from the front.
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.24, 0.07, 40), outerMat);
  wall.position.y = 0.02;
  plate.add(wall);

  const center = new THREE.Box3().setFromObject(plate).getCenter(new THREE.Vector3());
  plate.position.sub(center);
  return plate;
}

/**
 * Solid croissant — overlapping spheres with a continuous pastry bake gradient.
 */
function createCroissant() {
  const croissant = new THREE.Group();

  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 0.04, 0.14),
    new THREE.Vector3(-0.28, 0.06, 0.02),
    new THREE.Vector3(-0.18, 0.09, -0.14),
    new THREE.Vector3(0.0, 0.1, -0.2),
    new THREE.Vector3(0.18, 0.09, -0.14),
    new THREE.Vector3(0.28, 0.06, 0.02),
    new THREE.Vector3(0.12, 0.04, 0.14),
  ]);

  const radiusAt = (t) => 0.062 + 0.145 * Math.pow(Math.sin(Math.PI * t), 0.8);
  const sectionTs = [0.18, 0.34, 0.5, 0.66, 0.82];

  const pale = new THREE.Color(0xedc078);
  const golden = new THREE.Color(0xe2a04c);
  const toasted = new THREE.Color(0xd08138);
  // Lighter than the body so grooves read as flaky highlights.
  const crease = new THREE.Color(0xf3d7a4);
  const color = new THREE.Color();

  // Dense samples = smooth bake gradient instead of 3 hard color blocks.
  const count = 48;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = spine.getPointAt(t);
    const tan = spine.getTangentAt(t).normalize();

    let nearest = 1;
    for (const st of sectionTs) nearest = Math.min(nearest, Math.abs(t - st));
    const creaseAmt = Math.exp(-Math.pow(nearest / 0.042, 2));

    // Soft all-over bake variation — no tip/mid/tip color blocks.
    color.copy(golden);
    color.lerp(pale, 0.2 + 0.15 * Math.sin(t * Math.PI));
    color.lerp(toasted, 0.12 + 0.08 * Math.sin(t * Math.PI * 2.5));
    color.offsetHSL(
      0.012 * Math.sin(t * Math.PI * 5),
      0.04 * Math.sin(t * Math.PI * 8),
      0.025 * Math.cos(t * Math.PI * 3.5)
    );
    color.lerp(crease, creaseAmt * 0.7);

    const mat = new THREE.MeshLambertMaterial({
      color: color.clone(),
      flatShading: false,
    });

    const r = radiusAt(t) * (1 - 0.12 * creaseAmt);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    ball.position.copy(p);
    ball.scale.set(1.05, 0.9, 1.15);
    ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    croissant.add(ball);
  }

  // Front-left rim of the plate.
  croissant.position.set(-0.5, 0.1, 0.42);
  croissant.rotation.set(0.15, -0.55, 0.08);
  croissant.scale.setScalar(1.18);
  return croissant;
}

/**
 * Bagel + cream cheese schmear — same chunky flat-shaded language as the croissant.
 */
function createBagel() {
  const bagel = new THREE.Group();

  const dough = new THREE.MeshLambertMaterial({ color: 0xc99655, flatShading: true });
  const crust = new THREE.MeshLambertMaterial({ color: 0xb07a3a, flatShading: true });
  const toast = new THREE.MeshLambertMaterial({ color: 0x9a652c, flatShading: true });
  const cream = new THREE.MeshLambertMaterial({ color: 0xfff8ef, flatShading: true });
  const creamDeep = new THREE.MeshLambertMaterial({ color: 0xf0e6d4, flatShading: true });

  // Dough ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.065, 10, 22), dough);
  ring.rotation.x = Math.PI / 2;
  bagel.add(ring);

  // Slightly toasted outer crust
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.055, 8, 18), crust);
  outer.rotation.x = Math.PI / 2;
  outer.position.y = 0.01;
  outer.scale.set(1.05, 1.05, 0.85);
  bagel.add(outer);

  // Toasted patches around the ring
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), toast);
    patch.position.set(Math.cos(a) * 0.15, 0.045, Math.sin(a) * 0.15);
    patch.scale.set(1.2, 0.45, 0.9);
    bagel.add(patch);
  }

  // Cream cheese — continuous annular smear with height swells (no sphere blobs)
  const smearShape = new THREE.Shape();
  smearShape.absarc(0, 0, 0.2, 0, Math.PI * 2, false);
  const smearHole = new THREE.Path();
  smearHole.absarc(0, 0, 0.075, 0, Math.PI * 2, true);
  smearShape.holes.push(smearHole);
  const smearGeo = new THREE.ExtrudeGeometry(smearShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 28,
  });
  smearGeo.rotateX(-Math.PI / 2);

  // Lift top surface into soft sea-wave undulation around the ring
  const pos = smearGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.008) continue;
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const theta = Math.atan2(z, x);
    const wave =
      0.022 * Math.sin(theta * 3) +
      0.012 * Math.sin(theta * 5 + 0.7) +
      0.006 * Math.sin(theta * 2 - 0.4);
    pos.setY(i, y + Math.max(0, wave));
  }
  pos.needsUpdate = true;
  smearGeo.computeVertexNormals();

  const smear = new THREE.Mesh(smearGeo, cream);
  smear.position.y = 0.05;
  bagel.add(smear);

  // Slight deeper under-layer for soft thickness (flat, keeps silhouette round)
  const underShape = new THREE.Shape();
  underShape.absarc(0, 0, 0.198, 0, Math.PI * 2, false);
  const underHole = new THREE.Path();
  underHole.absarc(0, 0, 0.078, 0, Math.PI * 2, true);
  underShape.holes.push(underHole);
  const underGeo = new THREE.ExtrudeGeometry(underShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 20,
  });
  underGeo.rotateX(-Math.PI / 2);
  const under = new THREE.Mesh(underGeo, creamDeep);
  under.position.y = 0.046;
  bagel.add(under);

  // Back-right rim of the plate.
  bagel.position.set(0.5, 0.1, -0.42);
  bagel.rotation.set(0.08, 0.45, -0.1);
  bagel.scale.setScalar(1.75);
  return bagel;
}

/**
 * Coffee cup — hollow open-top mug so the brew reads clearly from above.
 */
function createCoffee() {
  const coffee = new THREE.Group();

  const side = new THREE.MeshLambertMaterial({ color: 0xe8e0d4, flatShading: true });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xf5f0e8, flatShading: true });
  const brew = new THREE.MeshLambertMaterial({
    color: 0x4a2a18,
    flatShading: true,
    emissive: 0x3a1e10,
    emissiveIntensity: 0.35,
  });
  const foam = new THREE.MeshLambertMaterial({ color: 0xd4b896, flatShading: true });
  const handleMat = new THREE.MeshLambertMaterial({ color: 0xefe8dc, flatShading: true });

  // Hollow cup via lathe (open top — brew can sit inside and be visible)
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.175, 0.04),
    new THREE.Vector2(0.21, 0.3),
    new THREE.Vector2(0.23, 0.34),
    new THREE.Vector2(0.2, 0.34),
    new THREE.Vector2(0.185, 0.3),
    new THREE.Vector2(0.15, 0.05),
    new THREE.Vector2(0.0, 0.05),
  ];
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 16), side);
  coffee.add(shell);

  // Thick rim lip
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.03, 6, 16), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.34;
  coffee.add(rim);

  // Brew surface — dark disc filling the open top
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 14), brew);
  liquid.position.y = 0.28;
  coffee.add(liquid);

  // Soft foam highlights on the brew
  const foamBlob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 5), foam);
  foamBlob.position.set(0.04, 0.31, -0.02);
  foamBlob.scale.set(1.4, 0.35, 1.1);
  coffee.add(foamBlob);
  const foamBlob2 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), foam);
  foamBlob2.position.set(-0.05, 0.305, 0.03);
  foamBlob2.scale.set(1.2, 0.3, 1.0);
  coffee.add(foamBlob2);

  // Vertical C-handle attached at top + bottom of the cup wall
  const handleCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0.2, 0.29, 0),
    new THREE.Vector3(0.36, 0.29, 0),
    new THREE.Vector3(0.36, 0.08, 0),
    new THREE.Vector3(0.195, 0.08, 0)
  );
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 14, 0.032, 7, false),
    handleMat
  );
  coffee.add(handle);

  return coffee;
}

/**
 * Bacon-egg-and-cheese on a buttermilk biscuit — fillings nested in the gap.
 */
function createBec() {
  const bec = new THREE.Group();

  const dough = new THREE.MeshLambertMaterial({ color: 0xf0d090, flatShading: true });
  const toast = new THREE.MeshLambertMaterial({ color: 0xdca050, flatShading: true });
  const crumb = new THREE.MeshLambertMaterial({ color: 0xf7e2b8, flatShading: true });
  const cheese = new THREE.MeshLambertMaterial({
    color: 0xffd24a,
    flatShading: true,
    emissive: 0xc09010,
    emissiveIntensity: 0.15,
  });
  const eggWhite = new THREE.MeshLambertMaterial({ color: 0xfff8ee, flatShading: true });
  const eggYolk = new THREE.MeshLambertMaterial({
    color: 0xf0b429,
    flatShading: true,
    emissive: 0xc07810,
    emissiveIntensity: 0.2,
  });
  const bacon = new THREE.MeshLambertMaterial({ color: 0xc44528, flatShading: true });
  const baconFat = new THREE.MeshLambertMaterial({ color: 0xf0c4a8, flatShading: true });

  const addBiscuitHalf = (y, isTop) => {
    // Round body — flatter so the sandwich gap stays open
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 9), isTop ? toast : dough);
    body.scale.set(1.22, 0.34, 1.22);
    body.position.y = y;
    bec.add(body);

    // Scalloped biscuit rim
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const nub = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 7, 5),
        i % 2 ? toast : dough
      );
      nub.position.set(
        Math.cos(a) * 0.135,
        y + (isTop ? 0.008 : -0.008),
        Math.sin(a) * 0.135
      );
      nub.scale.set(1.15, 0.35, 1.15);
      bec.add(nub);
    }

    // Cut-face crumb so the half reads as biscuit, not a closed cookie
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 14), crumb);
    face.position.y = isTop ? y - 0.04 : y + 0.04;
    bec.add(face);
  };

  // Open gap between halves so the stacked fillings stay visible
  addBiscuitHalf(0.02, false);
  addBiscuitHalf(0.2, true);

  // Cheese — sits in the gap, slight rim peek only
  const slice = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.24), cheese);
  slice.position.set(0.02, 0.095, 0.02);
  slice.rotation.set(0.04, 0.12, 0.05);
  bec.add(slice);

  // Folded egg — thick layer nested under the cheese, barely at the rim
  const folded = new THREE.Mesh(new THREE.SphereGeometry(0.1, 9, 7), eggWhite);
  folded.position.set(-0.02, 0.11, 0.0);
  folded.scale.set(1.45, 0.38, 1.3);
  bec.add(folded);
  const yolkBit = new THREE.Mesh(new THREE.SphereGeometry(0.04, 7, 6), eggYolk);
  yolkBit.position.set(0.02, 0.125, 0.02);
  yolkBit.scale.set(1.25, 0.42, 1.1);
  bec.add(yolkBit);

  // Bacon — thicker wavy strips so the red reads clearly in the gap
  for (let s = 0; s < 3; s++) {
    const zBase = -0.045 + s * 0.045;
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.022, 0.055),
        i % 2 ? baconFat : bacon
      );
      strip.position.set(
        (t - 0.5) * 0.26,
        0.118 + Math.sin(t * Math.PI + s * 0.4) * 0.014,
        zBase
      );
      strip.rotation.z = Math.sin(t * Math.PI * 2) * 0.28;
      strip.rotation.y = 0.1 - s * 0.08;
      bec.add(strip);
    }
  }

  // Front-right rim — scale matched to bagel / croissant presence.
  bec.position.set(0.48, 0.08, 0.44);
  bec.rotation.set(0.12, -0.4, 0.05);
  bec.scale.setScalar(1.75);
  return bec;
}

/**
 * Sunny-side-up eggs — chunky white + yolk, same flat-shaded language.
 */
function createEggs() {
  const eggs = new THREE.Group();

  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xfff8ee, flatShading: true });
  const whiteEdge = new THREE.MeshLambertMaterial({ color: 0xf0e6d6, flatShading: true });
  const yolkMat = new THREE.MeshLambertMaterial({
    color: 0xf0a820,
    flatShading: true,
    emissive: 0xc07810,
    emissiveIntensity: 0.2,
  });
  const yolkDeep = new THREE.MeshLambertMaterial({ color: 0xd88818, flatShading: true });

  const addFriedEgg = (ox, oz, scale, rotY) => {
    const egg = new THREE.Group();

    // Irregular white from overlapping flattened spheres
    const blobs = [
      [0, 0, 0.11, 1.3, 0.28, 1.15],
      [0.07, 0.03, 0.08, 1.1, 0.25, 1.0],
      [-0.06, -0.04, 0.075, 1.05, 0.22, 1.15],
      [0.02, -0.07, 0.06, 1.2, 0.2, 0.95],
      [-0.05, 0.05, 0.055, 1.0, 0.2, 1.1],
    ];
    for (const [x, z, r, sx, sy, sz] of blobs) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), whiteMat);
      blob.position.set(x, 0.02, z);
      blob.scale.set(sx, sy, sz);
      egg.add(blob);
    }

    // Slightly thicker rim patches so the white reads from the side
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 12), whiteEdge);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.015;
    rim.scale.set(1.15, 1.0, 1.05);
    egg.add(rim);

    // Yolk dome
    const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), yolkMat);
    yolk.position.set(0.01, 0.045, 0);
    yolk.scale.set(1.15, 0.7, 1.1);
    egg.add(yolk);
    const yolkCore = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), yolkDeep);
    yolkCore.position.set(0.015, 0.055, 0.005);
    yolkCore.scale.set(1.0, 0.55, 1.0);
    egg.add(yolkCore);

    egg.position.set(ox, 0, oz);
    egg.rotation.y = rotY;
    egg.scale.setScalar(scale);
    eggs.add(egg);
  };

  // Outer egg on the rim; companion egg nearby and a bit smaller.
  addFriedEgg(-0.1, -0.1, 1.3, 0.35);
  addFriedEgg(0.06, 0.02, 1.12, -0.45);

  // Back-left of the plate — inner egg fills the middle.
  eggs.position.set(-0.42, 0.09, -0.36);
  eggs.rotation.set(0.1, 0.35, -0.05);
  eggs.scale.setScalar(1.95);
  return eggs;
}

function createGroundShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  // Compact falloff — sits under the plate, clear margin to canvas edges.
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 42);
  gradient.addColorStop(0, "rgba(55, 42, 32, 0.22)");
  gradient.addColorStop(0.5, "rgba(55, 42, 32, 0.09)");
  gradient.addColorStop(1, "rgba(55, 42, 32, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.55;
  return mesh;
}

export function mountPlate(container) {
  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 40);
  // Slightly higher display-case pitch.
  const viewDir = new THREE.Vector3(0.2, 0.8, 1.4).normalize();

  // Affine / low-res pipeline like the old planet GIF (N64 / PS1 crunch).
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: "low-power",
    logarithmicDepthBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  // Two-pass draw: coffee first, then plate/food with a depth clear so cup
  // never paints over plate items when they overlap on screen.
  renderer.autoClear = false;
  renderer.domElement.className = "plate-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  // Slightly lower ambient so plate lip / pastry shading can read.
  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const key = new THREE.DirectionalLight(0xfff2e0, 0.95);
  key.position.set(2.2, 4.2, 3.8);
  const fill = new THREE.DirectionalLight(0xdde2ea, 0.35);
  fill.position.set(-3.0, 1.4, -1.2);
  const rimLight = new THREE.DirectionalLight(0xffe8d0, 0.35);
  rimLight.position.set(0.2, 0.6, 4.5);
  scene.add(key, fill, rimLight);

  const plate = createPlateMesh();
  const croissant = createCroissant();
  const bagel = createBagel();
  const bec = createBec();
  const eggs = createEggs();
  const coffee = createCoffee();

  const spin = new THREE.Group();
  spin.add(plate);
  spin.add(croissant);
  spin.add(bagel);
  spin.add(bec);
  spin.add(eggs);

  const pivot = new THREE.Group();
  // Slight tip toward camera so the rim reads in depth.
  const baseTiltX = THREE.MathUtils.degToRad(8);
  pivot.rotation.set(baseTiltX, 0, 0);
  // Plate slightly low so coffee can sit just behind it.
  pivot.position.y = -0.28;
  pivot.add(spin);
  scene.add(pivot);

  // Coffee tucked just behind the plate rim (near, not floating high).
  const coffeeSpin = new THREE.Group();
  coffeeSpin.add(coffee);
  coffeeSpin.position.set(0.55, 0.12, -1.05);
  coffeeSpin.rotation.x = baseTiltX * 0.4;
  coffeeSpin.scale.setScalar(1.5);
  scene.add(coffeeSpin);

  const shadow = createGroundShadow();
  scene.add(shadow);

  // Food stays hidden until its answer is found, so the plate doesn't give
  // answers away. Names match `model` in puzzles.js.
  const items = { croissant, bagel, bec, eggs, coffee: coffeeSpin };
  for (const item of Object.values(items)) item.visible = false;
  const popping = new Map(); // item → { start frame, full-size scale }
  const POP = 24;

  // View-space contain fit from plate + coffee vertices.
  const viewExt = { maxX: 0, maxY: 0 };
  const corner = new THREE.Vector3();
  const fitMeshes = [];
  const collectMeshes = (root) => {
    root.traverse((child) => {
      if (child.isMesh && child.geometry?.attributes?.position) fitMeshes.push(child);
    });
  };
  collectMeshes(plate);
  collectMeshes(coffee);
  const savedY = spin.rotation.y;
  const savedCoffeeY = coffeeSpin.rotation.y;
  camera.position.copy(viewDir).multiplyScalar(12);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  for (let i = 0; i < 16; i++) {
    spin.rotation.y = (i / 16) * Math.PI * 2;
    coffeeSpin.rotation.y = (i / 16) * Math.PI * 2;
    pivot.updateMatrixWorld(true);
    coffeeSpin.updateMatrixWorld(true);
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
  coffeeSpin.rotation.y = savedCoffeeY;
  pivot.updateMatrixWorld(true);
  coffeeSpin.updateMatrixWorld(true);

  const PAD = 1.08;

  const framePlate = () => {
    const a = Math.max(0.2, camera.aspect || 1);
    const needX = viewExt.maxX * PAD;
    const needY = viewExt.maxY * PAD;
    // Smallest ortho half that still contains the plate on both axes.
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

  const syncSize = () => {
    const cssW = Math.max(1, container.clientWidth || container.offsetWidth);
    const cssH = Math.max(1, container.clientHeight || container.offsetHeight);
    // Internal buffer ~3–4× smaller → nearest upscale = 64-bit pixels.
    const pixelScale = 3.2;
    const bufW = Math.max(96, Math.round(cssW / pixelScale));
    const bufH = Math.max(96, Math.round(cssH / pixelScale));
    renderer.setSize(bufW, bufH, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = cssW / cssH;
    framePlate();
  };

  syncSize();
  const resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(container);

  let frame = 0;
  let raf = 0;

  const tick = () => {
    frame += 1;
    spin.rotation.y += 0.01;
    coffeeSpin.rotation.y -= 0.014;
    pivot.rotation.x = baseTiltX + Math.sin(frame * 0.004) * 0.025;
    pivot.rotation.z = Math.sin(frame * 0.003) * 0.015;
    for (const [item, pop] of popping) {
      const t = Math.min(1, (frame - pop.start) / POP);
      // Ease-out-back: overshoots a touch, then settles at full size.
      const s = 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
      item.scale.setScalar(pop.scale * Math.max(0.001, s));
      if (t === 1) popping.delete(item);
    }

    const coffeeOn = coffeeSpin.visible;
    renderer.clear();

    // Pass 1 — coffee only (sits behind the plate composition).
    pivot.visible = false;
    shadow.visible = false;
    coffeeSpin.visible = coffeeOn;
    renderer.render(scene, camera);

    // Pass 2 — plate + foods; fresh depth buffer so they always win overlaps.
    renderer.clearDepth();
    coffeeSpin.visible = false;
    pivot.visible = true;
    shadow.visible = true;
    renderer.render(scene, camera);

    coffeeSpin.visible = coffeeOn;
    raf = requestAnimationFrame(tick);
  };

  tick();

  /** Put a food item on the plate. Unknown names (no 3D model yet) are ignored. */
  const reveal = (name) => {
    const item = items[name];
    if (!item || item.visible) return;
    item.visible = true;
    popping.set(item, { start: frame, scale: item.scale.x });
    item.scale.setScalar(0.001);
  };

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

  return { reveal, dispose };
}
