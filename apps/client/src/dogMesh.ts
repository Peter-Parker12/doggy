import * as THREE from 'three';
import { SIZE_CLASSES, type Breed } from '@dog/shared';
// The characters are the village maps' models (one skinned, vertex-coloured mesh each), so every map looks the same.
import { makeDog, makeMan, type Rig } from '../../village/src/rig';
import { newPose, poseDog, poseMan, type DogPose, type ManMode } from '../../village/src/anim';

const villageMat = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
const sharedMat = villageMat();
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;


export interface DogView {
  group: THREE.Group;
  model: THREE.Group;
  legs: THREE.Mesh[];
  tail: THREE.Mesh;
  mats: THREE.MeshLambertMaterial[];
  label: THREE.Sprite;
  hpBg: THREE.Sprite;
  hpFg: THREE.Sprite;
  hpWidth: number;
  walkPhase: number;
  scale: number;
  /** The village rig and its pose state (dogs: pose, people: man). */
  rig?: Rig;
  pose?: DogPose;
  man?: { mode: ManMode; t: number; phase: number; speed: number };
}

export interface DogLook {
  label: string;
  labelColor?: string;
  showHp?: boolean;
}

export const TEMPERAMENT_COLOR: Record<string, string> = {
  friendly: '#7be495',
  neutral: '#ffffff',
  territorial: '#ffb454',
  aggressive: '#ff6b6b',
};

function colorFor(id: string): THREE.Color {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return new THREE.Color().setHSL((h % 360) / 360, 0.45, 0.55);
}

const labelTex = new Map<string, THREE.Texture>();
function nameSprite(text: string, color: string): THREE.Sprite {
  const cached = labelTex.get(`${text}|${color}`);
  if (cached) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached, depthTest: false, transparent: true }));
    s.scale.set(2.4, 0.4, 1);
    s.renderOrder = 10;
    return s;
  }
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.font = 'bold 30px system-ui, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,.65)';
  g.strokeText(text, 192, 40);
  g.fillStyle = color;
  g.fillText(text, 192, 40);
  const tex = new THREE.CanvasTexture(c);
  labelTex.set(`${text}|${color}`, tex);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(2.4, 0.4, 1);
  s.renderOrder = 10;
  return s;
}

function barSprite(color: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, transparent: true }));
  s.renderOrder = 11;
  return s;
}

/**
 * Placeholder dog built from boxes (CHR-3 replaces this with the glTF rig).
 * Model faces +z. Dimensions are for a 1.0-scale (medium) dog, ~0.5 m at the shoulder.
 */
export function createDogMesh(breed: Breed, look: DogLook): DogView {
  const scale = SIZE_CLASSES[breed.sizeClass].modelScale;
  const furColor = new THREE.Color(colorFor(breed.id));
  const mat = villageMat(); // one per dog: the spawn shield fades it
  const rig = makeDog(mat, { fur: hex(furColor.getHex()), belly: `#${furColor.clone().lerp(new THREE.Color('#fff4dc'), 0.6).getHexString()}`, accent: `#${furColor.clone().multiplyScalar(0.6).getHexString()}`, collar: look.labelColor ?? '#d5402b', scale });
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  model.add(rig.group);
  rig.group.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  const tail = new THREE.Mesh(new THREE.BufferGeometry());
  const legs: THREE.Mesh[] = [];
  const coat = mat, dark = mat;

  const top = 1.05 * scale + 0.35;
  const sprite = nameSprite(look.label, look.labelColor ?? '#ffffff');
  sprite.position.y = top;
  group.add(sprite);

  const hpWidth = 1.0;
  const hpBg = barSprite(0x1b1b1b);
  const hpFg = barSprite(0xe5484d);
  hpBg.scale.set(hpWidth + 0.06, 0.12, 1);
  hpBg.position.y = top - 0.32;
  hpFg.scale.set(hpWidth, 0.08, 1);
  hpFg.position.y = top - 0.32;
  hpBg.visible = hpFg.visible = !!look.showHp;
  group.add(hpBg, hpFg);

  return { group, model, legs, tail, mats: [mat], label: sprite, hpBg, hpFg, hpWidth, walkPhase: 0, scale, rig, pose: newPose() };
}

export function setHpBar(v: DogView, frac: number, alwaysShow: boolean) {
  const f = Math.max(0, Math.min(1, frac));
  const visible = alwaysShow || f < 0.999;
  v.hpBg.visible = v.hpFg.visible = visible;
  v.hpFg.scale.x = Math.max(0.001, v.hpWidth * f);
  v.hpFg.position.x = -(v.hpWidth * (1 - f)) / 2;
  (v.hpFg.material as THREE.SpriteMaterial).color.set(f > 0.5 ? 0x4cc16a : f > 0.25 ? 0xf5a524 : 0xe5484d);
}

/** Procedural pose from server state: anim clip name + status (DESIGN.md 5.2). */
export function animateDog(v: DogView, speed: number, dt: number, t: number, anim = 'idle', status = 'alive') {
  const k = Math.min(1, dt * 14);
  v.walkPhase += dt * (4 + speed * 1.4);
  const downed = status === 'downed';
  if (v.rig && v.pose) {
    const p = v.pose, mode = downed ? 'dazed' : anim === 'bite' ? 'lunge' : anim === 'pee' ? 'pee' : anim === 'eat' ? 'eat' : anim === 'growl_guard' ? 'growl' : anim === 'sleep' ? 'sleep' : speed > 0.35 ? 'move' : 'idle';
    if (p.mode !== mode) { p.mode = mode; p.t = 0; }
    p.speed = speed; p.bark = anim === 'bark' ? 0.22 : 0; poseDog(v.rig, p, dt);
  }
  const targetRotZ = downed ? Math.PI / 2 : 0;
  v.model.rotation.z += (targetRotZ - v.model.rotation.z) * k;
  v.model.position.y += ((downed ? 0.25 * v.scale : 0) - v.model.position.y) * k;

  // Spawn shield / respawn invulnerability: pulsing translucency.
  const ghost = status === 'invulnerable';
  for (const m of v.mats) {
    m.transparent = ghost || downed;
    m.opacity = ghost ? 0.5 + 0.2 * Math.sin(t * 10) : downed ? 0.7 : 1;
  }
}

// ---------------------------------------------------------------- humans

const ROLE_STYLE: Record<string, { shirt: number; pants: number; hat?: number; label: string }> = {
  mailman: { shirt: 0x2f5fa8, pants: 0x25364f, hat: 0x2f5fa8, label: '#8ec5ff' },
  thief: { shirt: 0x222226, pants: 0x1a1a1d, hat: 0x222226, label: '#ff8a8a' },
  tourist: { shirt: 0xff7a2f, pants: 0xe8dcb5, hat: 0xf3e3a1, label: '#ffd9a0' },
  vendor: { shirt: 0xf4f1e8, pants: 0x3b3b3b, hat: 0xd9302c, label: '#ffe58a' },
  owner: { shirt: 0x3f9e52, pants: 0x4a4a62, label: '#9be8a6' },
  neighbor: { shirt: 0x8a8a8a, pants: 0x4a5568, label: '#ffffff' },
  monk: { shirt: 0xe39a1a, pants: 0xc7781a, label: '#ffd27a' },
  student: { shirt: 0xf2f2ee, pants: 0x2f3e66, label: '#a9c4ff' },
  driver: { shirt: 0x2f9e5a, pants: 0x3a3f4a, hat: 0x1b6b3a, label: '#8be8ac' },
};
const SKIN = [0xf1c8a0, 0xd9a273, 0xa8744a, 0x7a4e2d];

/** A simple box-built person (~1.75 m). Reuses DogView: legs = [legL, legR, armL, armR]. */
const humanMats = new Map<string, THREE.MeshLambertMaterial>();
const stdMat = (color: number, rough = 0.9) => {
  const k = `${color}|${rough}`;
  let m = humanMats.get(k);
  if (!m) humanMats.set(k, (m = new THREE.MeshLambertMaterial({ color })));
  return m;
};
const humanGeos = new Map<string, THREE.BufferGeometry>();
const boxGeo = (w: number, h: number, d: number, limb = false) => {
  const k = `${w}|${h}|${d}|${limb}`;
  let g = humanGeos.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    if (limb) g.translate(0, -h / 2, 0);
    humanGeos.set(k, g);
  }
  return g;
};
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

export function createHumanMesh(id: string, role: string, name: string): DogView {
  const st = ROLE_STYLE[role] ?? ROLE_STYLE.neighbor;
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const shirtColor = role === 'neighbor' ? new THREE.Color().setHSL((h % 360) / 360, 0.5, 0.5) : new THREE.Color(st.shirt);
  const skin = stdMat(SKIN[h % SKIN.length], 0.8);
  const shirt = stdMat(shirtColor.getHex());
  const pants = stdMat(st.pants);
  const hair = stdMat([0x2a1d14, 0x5a3a1e, 0xc9a45a, 0x1a1a1a][(h >> 3) % 4], 1);

  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);
  const hat: 'non' | 'cap' | undefined = role === 'vendor' ? 'non' : st.hat ? 'cap' : undefined;
  const rig = makeMan(sharedMat, { shirt: hex(shirtColor.getHex()), pants: hex(st.pants), skin: hex(SKIN[h % SKIN.length]), hair: hex([0x2a1d14, 0x5a3a1e, 0xc9a45a, 0x1a1a1a][(h >> 3) % 4]), hat: hat ?? 'none' });
  model.add(rig.group);
  rig.group.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  const tail = new THREE.Mesh(new THREE.BufferGeometry());

  const sprite = nameSprite(name, st.label);
  sprite.position.y = 2.2;
  group.add(sprite);
  const hpBg = barSprite(0x000000);
  const hpFg = barSprite(0x000000);
  hpBg.visible = hpFg.visible = false;
  group.add(hpBg, hpFg);
  return { group, model, legs: [], tail, mats: [], rig, man: { mode: 'idle', t: 0, phase: Math.random() * 6, speed: 0 }, label: sprite, hpBg, hpFg, hpWidth: 1, walkPhase: Math.random() * 6, scale: 1.75 };
}

export function animateHuman(v: DogView, speed: number, dt: number, anim: string) {
  if (!v.rig || !v.man) return;
  const m = v.man, mode: ManMode = anim === 'talk' ? 'laugh' : speed > 0.15 ? 'walk' : 'idle';
  if (m.mode !== mode) { m.mode = mode; m.t = 0; }
  m.speed = speed; poseMan(v.rig, m, dt);
}
