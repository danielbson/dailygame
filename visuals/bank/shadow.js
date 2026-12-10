import * as THREE from "three";

/** Soft ground blob under the scene base (shared stage fixture). */
export function createGroundShadow(size = 1.2, y = -0.55) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}
