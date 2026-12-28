import * as THREE from 'three';
import { Batch, makeMaterials } from '../../../village/src/build';
import { benThanh, bitexco, buuDien, ducBa, landmark81, opera } from '../../../village/src/landmarks';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GEO_LANDMARKS, MODEL_ORIGIN } from '@dog/shared';

/**
 * The city itself: HCM_Map_Full.glb (terrain, river, streets, parks, ~17,000 buildings, landmarks, bridges),
 * 1 unit = 1 metre. It is placed so that the game's (0, 0) (the spawn) is where the model has it, and tuned to
 * be walked on: the model lifts its streets 1 m above the ground and arches its bridges, so both are flattened.
 */

/** Meshes of the model that are laid flat on the ground, with the height they should end up at. */
const FLAT_HEIGHT: Record<string, { y: number; offset: number }> = {
  SideStreets_575b62: { y: 0.06, offset: -4 },
  Flat_575b62: { y: 0.08, offset: -5 },
  Flat_7fa66a: { y: 0.03, offset: -2 },
  Flat_4d93b8: { y: 0.04, offset: -3 },
};
/** The model's own streets and facades are replaced by the OpenStreetMap street plan and boxes fitted to it. */
const HIDDEN = new Set(['SideStreets_575b62', 'Flat_575b62', 'Buildings_win', 'Buildings_glass', 'Buildings_shop', 'Buildings_roof']);
const BRIDGES = new Set(['BaSonBridge', 'ThuThiemBridge', 'SaigonBridge']);

/** Squashes everything up to the deck (y <= 14.5) onto the road, and lowers the towers and cables by the same height. */
const flattenY = (y: number) => (y <= 14.5 ? y * 0.005 : y - 14.43);

/** The village maps' own landmark models (same builders as Hẻm Sài Gòn), drawn facing +z at the origin. */
const VILLAGE_LANDMARKS: Record<string, (b: Batch, glow: Batch) => void> = {
  ben_thanh: (b, g) => benThanh(b, g, 0, 0, 0),
  cathedral: (b, g) => ducBa(b, g, 0, 0, 0),
  post_office: (b, g) => buuDien(b, g, 0, 0, 0),
  bitexco: (b, g) => bitexco(b, g, 0, 0),
  landmark81: (b, g) => landmark81(b, g, 0, 0),
  opera: (b, g) => opera(b, g, 0, 0, 0),
};
let landmarkMats: ReturnType<typeof makeMaterials> | null = null;
/** A scaled copy of one, fitted to the real footprint and height of the landmark it replaces. */
function villageLandmark(id: string, hx: number, hz: number, height: number): THREE.Group | null {
  const build = VILLAGE_LANDMARKS[id];
  if (!build) return null;
  const b = new Batch();
  build(b, new Batch());
  const group = new THREE.Group();
  landmarkMats ??= makeMaterials(false);
  for (const m of b.meshes(landmarkMats)) group.add(m);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  if (size.x < 0.1 || size.z < 0.1 || size.y < 0.1) return null;
  const sx = (2 * hx) / size.x;
  const sz = (2 * hz) / size.z;
  const s = Math.min(sx, sz, height / size.y); // one scale for all three axes, so nothing is stretched; it fits inside the footprint and the real height
  const out = new THREE.Group();
  group.position.set(-mid.x, -box.min.y, -mid.z); // centred on its footprint, feet on the ground
  out.add(group);
  out.scale.setScalar(s);
  return out;
}

export async function loadCityModel(url: string, onProgress?: (f: number) => void): Promise<THREE.Group> {
  const gltf = await new GLTFLoader().loadAsync(url, (e) => {
    if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
  });
  const root = gltf.scene;
  root.position.set(-MODEL_ORIGIN.x, 0, -MODEL_ORIGIN.z);

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (HIDDEN.has(mesh.name)) {
      mesh.visible = false;
      return;
    }
    mesh.castShadow = false; // one merged mesh per facade type: too big to draw into the shadow map every frame
    mesh.receiveShadow = true;
    const flat = FLAT_HEIGHT[mesh.name];
    // The two street meshes share one material: give each its own so that each gets its own depth offset.
    if (flat && !Array.isArray(mesh.material)) mesh.material = mesh.material.clone();
    // The glTF loader makes PBR (Standard) materials; the city uses cheaper diffuse-only ones, as everything else does.
    const lambert = (m: THREE.Material): THREE.Material => {
      const sm = m as THREE.MeshStandardMaterial;
      if (!(sm as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) return m;
      const l = new THREE.MeshLambertMaterial({ color: sm.color, map: sm.map, side: sm.side, transparent: sm.transparent, opacity: sm.opacity, vertexColors: sm.vertexColors, alphaTest: sm.alphaTest, name: sm.name });
      sm.dispose();
      return l;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(lambert) : lambert(mesh.material);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const sm = m as THREE.MeshLambertMaterial;
      if (sm.map) sm.map.anisotropy = 4;
    }
    if (flat) {
      // Their own y is constant: move the mesh down to the target height.
      const pos = mesh.geometry.getAttribute('position');
      mesh.position.y = flat.y - pos.getY(0);
      for (const m of mats) {
        m.polygonOffset = true;
        m.polygonOffsetFactor = flat.offset;
        m.polygonOffsetUnits = flat.offset;
      }
    }
    if (mesh.name === 'River_Saigon') mesh.position.y = 2.8; // surface from -3 to just below the banks
    let n: THREE.Object3D | null = mesh;
    while (n && !BRIDGES.has(n.name)) n = n.parent;
    if (n) {
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, flattenY(pos.getY(i)));
      pos.needsUpdate = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
  });
  // Landmarks are turned about their centre to face their street (the same turn is applied to their colliders).
  root.updateMatrixWorld(true);
  for (const g of GEO_LANDMARKS) {
    if (!g.node || !g.turn) continue;
    const node = root.getObjectByName(g.node);
    if (!node) continue;
    // The village maps' own model of it, if there is one, takes the place of the city model's.
    const vl = villageLandmark(g.id, g.hx, g.hz, g.height);
    if (vl) {
      node.visible = false;
      vl.position.set(g.x + MODEL_ORIGIN.x, 0, g.z + MODEL_ORIGIN.z);
      vl.rotation.y = g.turn;
      root.add(vl);
      continue;
    }
    const pivot = new THREE.Group();
    pivot.position.set(g.x + MODEL_ORIGIN.x, 0, g.z + MODEL_ORIGIN.z);
    root.add(pivot);
    pivot.updateMatrixWorld(true);
    pivot.attach(node); // keeps the node where it is, now as a child of the pivot
    pivot.rotation.y = g.turn; // a turn of t about +y is the same as rot += t in the game's footprint convention
  }
  return root;
}
