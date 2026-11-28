// Corpos exportados do NEXUS Corpo-base (GLB) usados pelos chefes. Mesma interface do BodyRig:
// root, apply(pose), setWeapon, flash, dispose. As malhas do NEXUS são preservadas; só recebem
// cores por região, cabelo e olhos.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Shape, bodyMaterial, buildWeapon, shade } from './Shape.js';
import { OUTFITS, SKINS } from './BodyRig.js';

const TEMPLATES = {};
const BASE_GREY = new THREE.Color(0xc1c9d0); // cor neutra com que o NEXUS exporta o manequim
const TARGET_HEIGHT = 1.8;

/** Carrega os modelos uma vez (chamar antes de criar chefes). */
export async function preloadNexus(ids = ['musculoso', 'largo', 'padrao', 'feminino']) {
  const loader = new GLTFLoader();
  await Promise.all(ids.filter((id) => !TEMPLATES[id]).map(async (id) => {
    const gltf = await loader.loadAsync(`models/nexus_${id}.glb`);
    TEMPLATES[id] = gltf.scene;
  }));
}

// Osso do NEXUS -> nome de articulação usado pelas poses do jogo.
const MAP = {
  pelvis: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head',
  clL: 'lCl', uaL: 'lSh', faL: 'lEl', haL: 'lHand', thL: 'lHip', shL: 'lKnee', ftL: 'lAnk',
  clR: 'rCl', uaR: 'rSh', faR: 'rEl', haR: 'rHand', thR: 'rHip', shR: 'rKnee', ftR: 'rAnk',
};
const JOINTS = Object.keys(MAP);
const ZERO = [0, 0, 0];

// Região de cor de cada osso do NEXUS.
const REGION = {
  head: 'skin', neck: 'skin', chest: 'robe', spine2: 'robe', spine: 'robe', hips: 'sash',
  lCl: 'robe', rCl: 'robe', lSh: 'robe', rSh: 'robe', lEl: 'wrap', rEl: 'wrap',
  lHand: 'skin', rHand: 'skin', lThumb: 'skin', rThumb: 'skin', lFing: 'skin', rFing: 'skin', lFing2: 'skin', rFing2: 'skin', lGrip: 'skin', rGrip: 'skin',
  lHip: 'pants', rHip: 'pants', lKnee: 'pants', rKnee: 'pants', lAnk: 'boots', rAnk: 'boots', lToe: 'boots', rToe: 'boots',
};

export class NexusRig {
  constructor(opt = {}) {
    const id = opt.perfil ?? 'musculoso';
    const tpl = TEMPLATES[id];
    if (!tpl) throw new Error(`modelo NEXUS não carregado: ${id}`);
    this.O = { ...OUTFITS[opt.roupa ?? 'mestre'], ...(opt.cores ?? {}) };
    this.skin = opt.pele ?? SKINS.morena;
    this.root = new THREE.Group();
    this.model = tpl.clone(true);
    this.root.add(this.model);

    // Escala para 1,80 m (vezes a escala do personagem).
    const box = new THREE.Box3().setFromObject(this.model);
    const k = (TARGET_HEIGHT / (box.max.y - box.min.y)) * (opt.scale ?? 1);
    this.model.scale.setScalar(k);
    this.model.position.y = -box.min.y * k;

    this.bones = {};
    this.model.traverse((o) => { if (o.name in REGION || o.name === 'tilt') this.bones[o.name] = o; });
    this.joints = Object.fromEntries(JOINTS.map((j) => [j, this.bones[MAP[j]]]));
    this.current = Object.fromEntries(JOINTS.map((j) => [j, new THREE.Euler()]));

    // Materiais por região: a cor do traje multiplica o sombreado original do NEXUS.
    const colors = { skin: this.skin, robe: this.O.robe, sash: this.O.sash, wrap: this.O.trim, pants: this.O.pants, boots: this.O.boots };
    this.materials = {};
    for (const [region, hex] of Object.entries(colors)) {
      const m = bodyMaterial(0xfff0d8, 0.32);
      const c = new THREE.Color(hex);
      m.color.setRGB(c.r / BASE_GREY.r, c.g / BASE_GREY.g, c.b / BASE_GREY.b);
      this.materials[region] = m;
    }
    this.meshes = [];
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      let p = o.parent;
      while (p && !(p.name in REGION)) p = p.parent;
      o.material = this.materials[REGION[p?.name] ?? 'robe'];
      o.castShadow = true;
      this.meshes.push(o);
    });

    this.hipsBaseY = this.bones.hips.position.y;
    this.unitToWorld = k * this.bones.tilt.scale.y; // metros por unidade local dos ossos
    this.hipY = this.hipsBaseY * this.unitToWorld;
    this.addIdentity();
    this.grip = { L: 0.3, R: 0.3 };
    this.handR = new THREE.Group();
    this.bones.rGrip.add(this.handR);
    this.handR.scale.setScalar(1 / this.unitToWorld); // a arma é modelada em metros
    this.weapon = null;
  }

  /** Cabelo, olhos e faixa: o mínimo para dar identidade sem mudar o corpo do NEXUS. */
  addIdentity() {
    const O = this.O;
    const head = new Shape();
    const h = 0.56; // headSize do NEXUS
    const f = h * 0.47;
    for (const sx of [-1, 1]) {
      head.box(sx * 0.13, h * 0.55, f + 0.01, 0.13, 0.06, 0.02, 0xf4f0e8, { ao: 0, bevel: 0.2 });
      head.box(sx * 0.12, h * 0.55, f + 0.022, 0.065, 0.065, 0.012, O.eye, { ao: 0, bevel: 0.2 });
      head.box(sx * 0.13, h * 0.66, f + 0.02, 0.15, 0.035, 0.02, O.hair, { rot: [0, 0, sx * 0.15], bevel: 0.2 });
    }
    head.box(0, h * 0.3, f + 0.01, 0.12, 0.025, 0.02, shade(this.skin, 0.7), { ao: 0 });
    head.box(0, h * 0.96, -0.01, h * 1.06, h * 0.2, h * 1.0, O.hair, { bevel: 0.25 });
    head.box(0, h * 0.62, -h * 0.47, h * 1.04, h * 0.7, h * 0.12, O.hair, { bevel: 0.25 });
    head.box(0, h * 1.14, -h * 0.08, 0.2, 0.18, 0.2, O.hair, { bevel: 0.35 });
    head.box(0, h * 1.16, -h * 0.08, 0.34, 0.03, 0.04, O.trim);
    if (O.barba) head.box(0, h * 0.12, f * 0.75, h * 0.7, h * 0.3, h * 0.3, O.hair, { taper: [1, 0.55] });
    const hm = new THREE.Mesh(head.geometry(), bodyMaterial());
    hm.castShadow = true;
    this.bones.head.add(hm);
    this.meshes.push(hm);
    this.extraMaterial = hm.material;
  }

  setWeapon(kind) {
    if (this.weapon) this.handR.remove(this.weapon);
    this.weapon = kind ? buildWeapon(kind) : null;
    if (this.weapon) {
      this.weapon.position.set(0, 0, 0);
      this.handR.add(this.weapon);
    }
  }

  apply(pose, dt, speed = 14) {
    const k = 1 - Math.exp(-speed * dt);
    for (const name of JOINTS) {
      let t = pose[name] ?? ZERO;
      if (name === 'spine' && !pose.spine && pose.chest) t = [pose.chest[0] * 0.45, pose.chest[1] * 0.4, pose.chest[2] * 0.4];
      if (name === 'chest' && pose.chest && !pose.spine) t = [pose.chest[0] * 0.55, pose.chest[1] * 0.6, pose.chest[2] * 0.6];
      if (name === 'neck' && !pose.neck && pose.head) t = [pose.head[0] * 0.4, pose.head[1] * 0.4, 0];
      if (name === 'head' && pose.head && !pose.neck) t = [pose.head[0] * 0.6, pose.head[1] * 0.6, 0];
      if ((name === 'ftL' || name === 'ftR') && !pose[name]) {
        const s = name === 'ftL' ? 'L' : 'R';
        const th = pose[`th${s}`] ?? ZERO;
        const sh = pose[`sh${s}`] ?? ZERO;
        t = [Math.max(-0.9, Math.min(0.9, -((th[0] ?? 0) + (sh[0] ?? 0)))), 0, 0];
      }
      if (name === 'clL' || name === 'clR') t = ZERO;
      const cur = this.current[name];
      cur.x += ((t[0] ?? 0) - cur.x) * k;
      cur.y += ((t[1] ?? 0) - cur.y) * k;
      cur.z += ((t[2] ?? 0) - cur.z) * k;
      this.joints[name].rotation.copy(cur);
    }
    for (const L of ['l', 'r']) {
      const key = L === 'l' ? 'L' : 'R';
      const want = pose[`punho${key}`] ?? (key === 'R' && this.weapon ? 1 : 0.35);
      this.grip[key] += (want - this.grip[key]) * k;
      this.bones[`${L}Fing`].rotation.x = -this.grip[key] * 1.4;
      this.bones[`${L}Fing2`].rotation.x = -this.grip[key] * 1.5;
    }
    const drop = (pose.drop ?? 0) * (this.hipY / 0.92);
    const want = this.hipsBaseY + drop / this.unitToWorld;
    this.bones.hips.position.y += (want - this.bones.hips.position.y) * k;
  }

  flash(color = 0xffffff, on = true) {
    for (const m of [...Object.values(this.materials), this.extraMaterial]) m.emissive.setHex(on ? color : 0);
  }

  dispose() {
    for (const m of [...Object.values(this.materials), this.extraMaterial]) m.dispose();
  }
}
