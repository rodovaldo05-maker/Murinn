// Humanoide voxel articulado: hierarquia de pivôs anatômicos e poses procedurais com blend.
import * as THREE from 'three';

const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

const JOINTS = ['pelvis', 'chest', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'];

export const PALETTES = {
  heroi: { robe: 0x1d1a20, trim: 0xd4a23a, sash: 0x9e1f22, skin: 0xd9a57a, hair: 0x15121a, pants: 0x232026, boots: 0x15121a },
  bandido: { robe: 0x5b3a26, trim: 0x8a6a3a, sash: 0x3b2a1e, skin: 0xc58b62, hair: 0x2a1c14, pants: 0x3a2c22, boots: 0x1e1610 },
  mestre: { robe: 0x3a0f14, trim: 0xd4a23a, sash: 0x111111, skin: 0xb07a55, hair: 0xd8d8d8, pants: 0x1a0c0e, boots: 0x0e0e0e },
};

export class VoxelRig {
  constructor(palette = PALETTES.heroi, scale = 1) {
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const M = Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, mat(v)]));
    this.materials = M;

    this.root = new THREE.Group();
    this.root.scale.setScalar(scale);
    const j = {};
    j.pelvis = new THREE.Group();
    j.pelvis.position.y = 0.92;
    this.root.add(j.pelvis);
    j.pelvis.add(box(0.42, 0.22, 0.26, M.pants, 0, 0, 0));
    j.pelvis.add(box(0.46, 0.1, 0.3, M.sash, 0, 0.12, 0));

    j.chest = new THREE.Group();
    j.chest.position.y = 0.14;
    j.pelvis.add(j.chest);
    j.chest.add(box(0.5, 0.5, 0.3, M.robe, 0, 0.27, 0));
    j.chest.add(box(0.12, 0.46, 0.02, M.trim, 0.06, 0.27, 0.16)); // gola cruzada
    j.chest.add(box(0.2, 0.04, 0.02, M.trim, -0.02, 0.06, 0.16));

    j.head = new THREE.Group();
    j.head.position.y = 0.56;
    j.chest.add(j.head);
    j.head.add(box(0.1, 0.08, 0.1, M.skin, 0, 0.02, 0));
    j.head.add(box(0.3, 0.3, 0.3, M.skin, 0, 0.2, 0));
    j.head.add(box(0.32, 0.1, 0.32, M.hair, 0, 0.36, -0.01));
    j.head.add(box(0.32, 0.2, 0.06, M.hair, 0, 0.26, -0.14));
    j.head.add(box(0.12, 0.12, 0.12, M.hair, 0, 0.46, -0.04)); // coque
    j.head.add(box(0.05, 0.04, 0.02, M.hair, -0.07, 0.22, 0.155)); // olhos
    j.head.add(box(0.05, 0.04, 0.02, M.hair, 0.07, 0.22, 0.155));

    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const ua = new THREE.Group();
      ua.position.set(0.32 * s, 0.48, 0);
      j.chest.add(ua);
      ua.add(box(0.16, 0.32, 0.16, M.robe, 0, -0.14, 0));
      ua.add(box(0.18, 0.06, 0.18, M.trim, 0, -0.03, 0));
      const fa = new THREE.Group();
      fa.position.y = -0.3;
      ua.add(fa);
      fa.add(box(0.15, 0.28, 0.15, M.robe, 0, -0.13, 0));
      fa.add(box(0.13, 0.12, 0.13, M.skin, 0, -0.32, 0)); // mão
      j[`ua${side}`] = ua;
      j[`fa${side}`] = fa;

      const th = new THREE.Group();
      th.position.set(0.12 * s, -0.08, 0);
      j.pelvis.add(th);
      th.add(box(0.18, 0.42, 0.2, M.pants, 0, -0.2, 0));
      const sh = new THREE.Group();
      sh.position.y = -0.42;
      th.add(sh);
      sh.add(box(0.16, 0.38, 0.18, M.pants, 0, -0.18, 0));
      sh.add(box(0.18, 0.1, 0.28, M.boots, 0, -0.38, 0.04));
      j[`th${side}`] = th;
      j[`sh${side}`] = sh;
    }
    // Faixas da túnica caindo da cintura (painéis articulados simples).
    this.skirt = box(0.46, 0.3, 0.04, M.robe, 0, -0.2, 0.15);
    j.pelvis.add(this.skirt);
    this.skirtBack = box(0.46, 0.34, 0.04, M.robe, 0, -0.22, -0.15);
    j.pelvis.add(this.skirtBack);

    this.handR = new THREE.Group();
    this.handR.position.set(0, -0.32, 0);
    j.faR.add(this.handR);
    this.joints = j;
    this.current = Object.fromEntries(JOINTS.map((k) => [k, new THREE.Euler()]));
    this.pelvisY = 0.92;
    this.pelvisYTarget = 0.92;
    this.weapon = null;
  }

  setWeapon(kind) {
    if (this.weapon) this.handR.remove(this.weapon);
    this.weapon = buildWeapon(kind);
    if (this.weapon) this.handR.add(this.weapon);
  }

  /** Aplica a pose alvo com suavização independente de FPS. */
  apply(pose, dt, speed = 14) {
    const k = 1 - Math.exp(-speed * dt);
    for (const name of JOINTS) {
      const target = pose[name] ?? ZERO;
      const cur = this.current[name];
      cur.x += ((target[0] ?? 0) - cur.x) * k;
      cur.y += ((target[1] ?? 0) - cur.y) * k;
      cur.z += ((target[2] ?? 0) - cur.z) * k;
      this.joints[name].rotation.copy(cur);
    }
    this.pelvisYTarget = 0.92 + (pose.drop ?? 0);
    this.pelvisY += (this.pelvisYTarget - this.pelvisY) * k;
    this.joints.pelvis.position.y = this.pelvisY;
  }

  flash(color = 0xffffff, on = true) {
    for (const m of Object.values(this.materials)) {
      m.emissive?.setHex(on ? color : 0x000000);
    }
  }
}

const ZERO = [0, 0, 0];

function buildWeapon(kind) {
  const g = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xc8ccd4, flatShading: true });
  const gold = new THREE.MeshLambertMaterial({ color: 0xd4a23a, flatShading: true });
  const wrap = new THREE.MeshLambertMaterial({ color: 0x7a1518, flatShading: true });
  const wood = new THREE.MeshLambertMaterial({ color: 0x3a2416, flatShading: true });
  const add = (w, h, d, m, y, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(0, y, z);
    mesh.castShadow = true;
    g.add(mesh);
  };
  if (kind === 'arma_lanca') {
    add(0.05, 1.9, 0.05, wood, 0.55);
    add(0.09, 0.22, 0.03, steel, 1.6);
    add(0.08, 0.1, 0.08, wrap, 1.42);
  } else if (kind === 'arma_sabre') {
    add(0.05, 0.22, 0.05, wrap, 0.05);
    add(0.2, 0.04, 0.08, gold, 0.18);
    add(0.04, 0.9, 0.11, steel, 0.65, 0.02);
    add(0.04, 0.2, 0.08, steel, 1.12, 0.05);
  } else {
    add(0.05, 0.22, 0.05, wrap, 0.05);
    add(0.22, 0.04, 0.08, gold, 0.18);
    add(0.035, 0.95, 0.07, steel, 0.68);
    add(0.02, 0.1, 0.04, steel, 1.2);
  }
  // A lâmina prolonga o antebraço, inclinada para a frente: aponta adiante na guarda e no golpe.
  g.rotation.x = Math.PI - 0.6;
  return g;
}

// Poses -------------------------------------------------------------------------------------------
// Cada pose devolve rotações euler [x, y, z] por articulação. X positivo leva o membro para trás.

export function poseIdle(t) {
  const b = Math.sin(t * 2) * 0.03;
  return {
    chest: [b, 0, 0], head: [-b, 0, 0],
    uaL: [0.1, 0, 0.18], faL: [-0.35, 0, 0], uaR: [-0.25, 0, -0.18], faR: [-0.9, 0, 0],
    thL: [0, 0, 0.04], thR: [0, 0, -0.04], shL: [0.05, 0, 0], shR: [0.05, 0, 0],
  };
}

export function poseRun(phase, intensity = 1) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const a = 0.85 * intensity;
  return {
    pelvis: [0, s * 0.12, 0], chest: [-0.18 * intensity, -s * 0.18, 0], head: [0.1, s * 0.12, 0],
    uaL: [s * a, 0, 0.12], faL: [-0.7, 0, 0], uaR: [-s * a * 0.6 - 0.2, 0, -0.12], faR: [-1.0, 0, 0],
    thL: [-s * a, 0, 0], shL: [Math.max(0, c) * 1.2 * intensity, 0, 0],
    thR: [s * a, 0, 0], shR: [Math.max(0, -c) * 1.2 * intensity, 0, 0],
    drop: -Math.abs(c) * 0.05 * intensity,
  };
}

export function poseAir(vy) {
  const k = vy > 0 ? 1 : 0.6;
  return {
    chest: [-0.1, 0, 0], uaL: [-0.4 * k, 0, 0.9], faL: [-0.5, 0, 0], uaR: [-0.6, 0, -0.7], faR: [-0.9, 0, 0],
    thL: [-1.0 * k, 0, 0.1], shL: [1.4 * k, 0, 0], thR: [-0.3, 0, -0.1], shR: [0.6, 0, 0],
  };
}

export function poseDefend() {
  return {
    chest: [0.05, 0.4, 0], head: [0, -0.35, 0],
    uaR: [-1.3, 0.9, -0.2], faR: [-0.6, 0, 0], uaL: [-1.2, -0.5, 0.4], faL: [-1.4, 0, 0],
    thL: [-0.35, 0, 0.1], shL: [0.5, 0, 0], thR: [0.25, 0, -0.1], shR: [0.35, 0, 0], drop: -0.1,
  };
}

export function poseDash(t) {
  return {
    chest: [-0.6, 0, 0], head: [0.4, 0, 0],
    uaL: [0.9, 0, 0.4], faL: [-0.4, 0, 0], uaR: [0.9, 0, -0.4], faR: [-0.4, 0, 0],
    thL: [-0.9, 0, 0], shL: [1.2, 0, 0], thR: [0.6, 0, 0], shR: [0.6, 0, 0], drop: -0.2 + 0 * t,
  };
}

export function poseMeditate(t) {
  const b = Math.sin(t * 1.4) * 0.03;
  return {
    chest: [b, 0, 0], head: [0.1, 0, 0],
    uaL: [-0.5, 0, 0.35], faL: [-1.2, 0.6, 0], uaR: [-0.5, 0, -0.35], faR: [-1.2, -0.6, 0],
    thL: [-1.5, 0, 0.75], shL: [2.4, 0, 0], thR: [-1.5, 0, -0.75], shR: [2.4, 0, 0], drop: -0.62,
  };
}

export function poseCast(kind, p) {
  // p: 0..1 do preparo até a liberação
  if (kind === 'cura') {
    return { chest: [-0.1, 0, 0], uaL: [-2.6, 0, 0.3], faL: [-0.2, 0, 0], uaR: [-2.6, 0, -0.3], faR: [-0.2, 0, 0], head: [-0.3, 0, 0] };
  }
  const push = Math.min(1, p * 1.4);
  return {
    chest: [0.05, -0.5 + push * 0.8, 0], head: [0, 0.3 - push * 0.6, 0],
    uaR: [-0.6 - push * 0.9, 0.2, -0.3], faR: [-1.1 + push * 1.0, 0, 0],
    uaL: [-0.4 - push * 1.0, -0.2, 0.3], faL: [-0.6 + push * 0.5, 0, 0],
    thL: [-0.4, 0, 0.1], shL: [0.4, 0, 0], thR: [0.3, 0, -0.1], shR: [0.2, 0, 0], drop: -0.08,
  };
}

/** Golpes de espada: interpolação preparo → ativo → recuperação conforme o tipo. */
export function poseStrike(golpe, phase, p) {
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const keys = STRIKES[golpe];
  let from;
  let to;
  let t;
  if (phase === 'preparo') { from = keys.guarda; to = keys.preparo; t = p; } else if (phase === 'ativo') { from = keys.preparo; to = keys.golpe; t = p; } else { from = keys.golpe; to = keys.guarda; t = p * p; }
  const out = {};
  for (const k of Object.keys(keys.guarda)) out[k] = lerp(from[k], to[k], t);
  out.drop = phase === 'ativo' ? -0.12 : -0.06;
  return out;
}

const guardaBase = {
  chest: [0, 0, 0], head: [0, 0, 0], uaR: [-0.3, 0, -0.2], faR: [-0.9, 0, 0], uaL: [-0.2, 0, 0.3], faL: [-0.8, 0, 0],
  thL: [-0.3, 0, 0.08], shL: [0.35, 0, 0], thR: [0.2, 0, -0.08], shR: [0.25, 0, 0],
};

const STRIKES = {
  horizontal: {
    guarda: guardaBase,
    preparo: { ...guardaBase, chest: [0, 0.9, 0], head: [0, -0.7, 0], uaR: [-1.4, 1.1, -0.9], faR: [-0.6, 0, 0], uaL: [-0.6, 0, 0.6] },
    golpe: { ...guardaBase, chest: [0.1, -0.8, 0], head: [0, 0.6, 0], uaR: [-1.5, -0.9, -0.2], faR: [-0.1, 0, 0], uaL: [0.3, 0, 0.5], thL: [-0.6, 0, 0.1], shL: [0.5, 0, 0], thR: [0.5, 0, -0.1] },
  },
  reverso: {
    guarda: guardaBase,
    preparo: { ...guardaBase, chest: [0, -0.8, 0], head: [0, 0.6, 0], uaR: [-1.5, -1.0, -0.3], faR: [-1.2, 0, 0] },
    golpe: { ...guardaBase, chest: [0.05, 0.9, 0], head: [0, -0.6, 0], uaR: [-1.4, 1.0, -0.8], faR: [-0.1, 0, 0], thL: [-0.5, 0, 0.1], shL: [0.45, 0, 0] },
  },
  estocada: {
    guarda: guardaBase,
    preparo: { ...guardaBase, chest: [0.15, 0.5, 0], uaR: [0.4, 0, -0.3], faR: [-1.7, 0, 0], thL: [-0.2, 0, 0.1], thR: [0.4, 0, -0.1] },
    golpe: { ...guardaBase, chest: [-0.2, -0.3, 0], head: [0.2, 0.2, 0], uaR: [-1.6, 0, -0.1], faR: [0, 0, 0], uaL: [0.6, 0, 0.4], thL: [-1.0, 0, 0.1], shL: [0.9, 0, 0], thR: [0.7, 0, -0.1], shR: [0.1, 0, 0] },
  },
};

export function poseHurt() {
  return { chest: [0.45, 0, 0], head: [0.3, 0, 0], uaL: [0.5, 0, 0.5], uaR: [0.5, 0, -0.5], faL: [-0.4, 0, 0], faR: [-0.4, 0, 0], thL: [0.2, 0, 0], thR: [-0.2, 0, 0] };
}

export function poseDead() {
  return { pelvis: [-1.45, 0, 0], chest: [0.1, 0, 0], uaL: [-2.8, 0, 0.3], uaR: [-2.8, 0, -0.3], thL: [0.2, 0, 0.1], thR: [0.1, 0, -0.1], drop: -0.75 };
}
