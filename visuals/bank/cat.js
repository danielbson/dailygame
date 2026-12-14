import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import maxwellUrl from "./assets/maxwell-cat.jpg";

/**
 * Prop bank — title mascot cat.
 * Stable ids: black-cat
 *
 * Prefers a real GLB from image→3D (drop at assets/maxwell-cat.glb).
 * Falls back to the keyed Maxwell photo card if the GLB isn't there yet.
 */

const GLB_URL = new URL("./assets/maxwell-cat.glb", import.meta.url).href;

function clearGroup(group) {
  while (group.children.length) {
    const ch = group.children[0];
    group.remove(ch);
    ch.traverse?.((obj) => {
      obj.geometry?.dispose?.();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.map?.dispose?.();
          m.dispose?.();
        }
      }
    });
    ch.geometry?.dispose?.();
  }
}

/** Opaque-pixel centroid in UV space (0–1), origin top-left of canvas. */
function opaqueCentroid(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const { data } = canvas.getContext("2d").getImageData(0, 0, w, h);
  let sumX = 0;
  let sumY = 0;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        sumX += x;
        sumY += y;
        n += 1;
      }
    }
  }
  if (!n) return { u: 0.5, v: 0.5 };
  return { u: sumX / n / w, v: sumY / n / h };
}

/**
 * Scale to a target height and center in the stage.
 * Uses opaque-pixel mass (not AABB) so a big-headed cat isn't optically high,
 * and does NOT ground to y=0 (that left empty space under the feet).
 */
function centerInView(group, canvas) {
  group.position.set(0, 0, 0);
  group.rotation.set(0, 0, 0);
  group.scale.set(1, 1, 1);
  group.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const targetH = 1.7;
  const s = targetH / Math.max(size.y, 0.001);
  group.scale.setScalar(s);

  group.updateMatrixWorld(true);
  box.setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());

  // AABB center first
  group.position.x -= center.x;
  group.position.y -= center.y;
  group.position.z -= center.z;

  // Then nudge so the opaque visual mass sits on the crosshair
  if (canvas) {
    const { u, v } = opaqueCentroid(canvas);
    // v=0 at top of image; plane local Y goes up, so image-top = +height/2
    const massLocalY = size.y * s * (0.5 - v);
    const massLocalX = size.x * s * (u - 0.5);
    group.position.x -= massLocalX;
    group.position.y -= massLocalY;
  }
}

function keyWhiteBackground(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, w, h);
  const { data } = imageData;

  const idx = (x, y) => (y * w + x) * 4;
  const isWhite = (i) => data[i] > 230 && data[i + 1] > 230 && data[i + 2] > 230;

  const seen = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (seen[p] || !isWhite(idx(x, y))) return;
    seen[p] = 1;
    stack.push(p);
  };

  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }

  while (stack.length) {
    const p = stack.pop();
    const x = p % w;
    const y = (p / w) | 0;
    data[p * 4 + 3] = 0;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = idx(x, y);
      if (data[i + 3] === 0) continue;
      if (data[i] > 210 && data[i + 1] > 210 && data[i + 2] > 210) {
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (data[idx(x + dx, y + dy) + 3] === 0) {
            data[i + 3] = 0;
            break;
          }
        }
      }
    }
  }

  // Only strip soft ground-shadow in the bottom band — never the lit forehead.
  const shadowBand = Math.floor(h * 0.78);
  for (let y = shadowBand; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = idx(x, y);
      if (data[i + 3] === 0) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (r + g + b) / 3;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      // Soft gray blob under feet — not solid fur, not beige eyes
      if (lum > 40 && lum < 200 && chroma < 25) data[i + 3] = 0;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return cropToOpaque(canvas, 4);
}

/** Trim transparent padding so the plane tightly fits the cat. */
function cropToOpaque(src, pad = 4) {
  const w = src.width;
  const h = src.height;
  const { data } = src.getContext("2d").getImageData(0, 0, w, h);
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return src;

  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  out.getContext("2d").drawImage(src, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

function mountPhotoCard(group, img) {
  const canvas = keyWhiteBackground(img);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const aspect = canvas.width / canvas.height;
  const height = 1.7;
  const width = height * aspect;

  clearGroup(group);

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.2,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  front.position.z = 0.07;
  group.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat.clone());
  back.position.z = -0.07;
  back.rotation.y = Math.PI;
  group.add(back);

  centerInView(group, canvas);
}

function mountGlb(group, scene) {
  clearGroup(group);

  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = false;
    if (!obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
    }
  });

  group.add(scene);
  centerInView(group, null);
}

function loadGlb(group) {
  return new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      GLB_URL,
      (gltf) => {
        mountGlb(group, gltf.scene);
        resolve(true);
      },
      undefined,
      () => resolve(false)
    );
  });
}

function loadPhotoFallback(group) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      mountPhotoCard(group, img);
      resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = maxwellUrl;
  });
}

/**
 * Title mascot: GLB character if present, else photo card.
 * Drop your Meshy (etc.) export at:
 *   visuals/bank/assets/maxwell-cat.glb
 */
export function createBlackCat() {
  const cat = new THREE.Group();
  let resolveReady = null;
  cat.userData.ready = new Promise((resolve) => {
    resolveReady = resolve;
  });

  const stub = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.35, 0.4),
    new THREE.MeshLambertMaterial({ color: 0x0e0e12, flatShading: true })
  );
  stub.position.y = 0.68;
  cat.add(stub);

  (async () => {
    const gotGlb = await loadGlb(cat);
    if (!gotGlb) {
      console.info(
        "[cat] No maxwell-cat.glb yet — using photo card. Drop a GLB at visuals/bank/assets/maxwell-cat.glb"
      );
      await loadPhotoFallback(cat);
    }
    resolveReady?.();
  })();

  return cat;
}
