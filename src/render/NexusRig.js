// Corpo de todos os personagens: modelos do NEXUS Corpo-base (GLB exportado do arquivo do usuário).
// Adaptações: mãos trocadas pelo formato do MURIM (palma, 4 dedos em duas falanges, polegar),
// rosto com olhos, sobrancelhas, nariz e boca rentes ao rosto, cabelo, blusa preta no corpo feminino
// sem roupa, faixa e painéis de tecido conforme o traje, cores por região do corpo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Shape, bodyMaterial, buildProp, buildWeapon, shade } from './Shape.js';
import { OUTFITS, PROFILES, SKINS } from './Outfits.js';

export { OUTFITS, PROFILES, SKINS };

const TEMPLATES = {};
const BASE_GREY = new THREE.Color(0xc1c9d0); // cor neutra com que o NEXUS exporta o manequim
const TARGET_HEIGHT = 1.8;
const HEAD = 0.56; // headSize do NEXUS (unidades locais do osso da cabeça)

/** Carrega os modelos uma vez antes de criar personagens. */
export async function preloadNexus(ids = Object.keys(PROFILES)) {
  const loader = new GLTFLoader();
  await Promise.all(ids.filter((id) => !TEMPLATES[id]).map(async (id) => {
    const gltf = await loader.loadAsync(`models/nexus_${id}.glb`);
    TEMPLATES[id] = gltf.scene;
  }));
}

// Articulação das poses do jogo -> osso do NEXUS.
const MAP = {
  pelvis: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head',
  clL: 'lCl', uaL: 'lSh', faL: 'lEl', haL: 'lHand', thL: 'lHip', shL: 'lKnee', ftL: 'lAnk',
  clR: 'rCl', uaR: 'rSh', faR: 'rEl', haR: 'rHand', thR: 'rHip', shR: 'rKnee', ftR: 'rAnk',
};
const JOINTS = Object.keys(MAP);
const ZERO = [0, 0, 0];
const BONES = new Set(['tilt', 'hips', 'spine', 'spine2', 'chest', 'neck', 'head',
  ...['l', 'r'].flatMap((s) => ['Cl', 'Sh', 'El', 'Hand', 'Thumb', 'Fing', 'Fing2', 'Grip', 'Hip', 'Knee', 'Ank', 'Toe'].map((b) => s + b))]);

/** Região de cor de cada osso conforme o tipo de traje. */
function regionOf(bone, tipo, female = false) {
  const torsoNu = tipo === 'monge' || tipo === 'nenhuma';
  // Corpo feminino sem roupa no tronco usa blusa preta.
  if (female && (torsoNu || tipo === 'colete') && /^(chest|spine|spine2)$/.test(bone)) return 'blouse';
  if (bone === 'head' || bone === 'neck') return 'skin';
  if (/Hand|Thumb|Fing|Grip/.test(bone)) return 'skin';
  if (bone === 'hips') return 'sash';
  if (/Ank|Toe/.test(bone)) return 'boots';
  if (/Hip|Knee/.test(bone)) return 'pants';
  if (/El/.test(bone)) return tipo === 'monge' ? 'wrap' : tipo === 'colete' ? 'skin' : 'robe';
  if (/Sh|Cl/.test(bone)) return torsoNu || tipo === 'colete' ? 'skin' : 'robe';
  return torsoNu ? 'skin' : 'robe'; // chest, spine, spine2
}

export class NexusRig {
  constructor(opt = {}) {
    this.profileId = opt.perfil ?? 'padrao';
    const tpl = TEMPLATES[this.profileId];
    if (!tpl) throw new Error(`modelo NEXUS não carregado: ${this.profileId}`);
    this.A = PROFILES[this.profileId];
    this.O = { ...OUTFITS[opt.roupa ?? 'heroi'], ...(opt.cores ?? {}) };
    this.skin = this.O.neutro ? 0xc1c9d0 : opt.pele ?? SKINS.clara;
    this.root = new THREE.Group();
    this.model = tpl.clone(true);
    this.root.add(this.model);

    // Escala para 1,80 m (vezes a escala do personagem) com os pés no chão.
    const box = new THREE.Box3().setFromObject(this.model);
    const k = (TARGET_HEIGHT / (box.max.y - box.min.y)) * (opt.scale ?? 1);
    this.model.scale.setScalar(k);
    this.model.position.y = -box.min.y * k;

    this.bones = {};
    this.model.traverse((o) => { if (BONES.has(o.name)) this.bones[o.name] = o; });
    this.joints = Object.fromEntries(JOINTS.map((j) => [j, this.bones[MAP[j]]]));
    this.current = Object.fromEntries(JOINTS.map((j) => [j, new THREE.Euler()]));
    this.unitToWorld = k * this.bones.tilt.scale.y;
    this.hipsBaseY = this.bones.hips.position.y;
    this.hipY = this.hipsBaseY * this.unitToWorld;

    // Materiais por região: a cor do traje multiplica o sombreado original do NEXUS.
    const O = this.O;
    const neutral = O.neutro;
    const colors = neutral
      ? { skin: 0xc1c9d0, robe: 0xc1c9d0, sash: 0xc1c9d0, wrap: 0xc1c9d0, pants: 0xc1c9d0, boots: 0xc1c9d0, blouse: 0x3a3e44 }
      : { skin: this.skin, robe: O.robe, sash: O.sash, wrap: O.trim, pants: O.pants, boots: O.boots, blouse: 0x17151b };
    this.colors = colors;
    this.materials = {};
    for (const [region, hex] of Object.entries(colors)) {
      const m = bodyMaterial(0xfff0d8, neutral ? 0.22 : 0.32);
      const c = new THREE.Color(hex);
      m.color.setRGB(c.r / BASE_GREY.r, c.g / BASE_GREY.g, c.b / BASE_GREY.b);
      this.materials[region] = m;
    }
    // Volumes próprios (mãos, rosto, cabelo, roupa) usam cores reais por vértice.
    this.extraMaterial = bodyMaterial(0xfff0d8, neutral ? 0.22 : 0.32);

    this.meshes = [];
    this.replaceHands();
    this.model.traverse((o) => {
      if (!o.isMesh || o.userData.murim) return;
      let p = o.parent;
      while (p && !BONES.has(p.name)) p = p.parent;
      o.material = this.materials[regionOf(p?.name ?? 'chest', O.tipo, this.A.female)];
      o.castShadow = true;
    });
    this.addJointCaps();
    this.addFace();
    this.addHair();
    this.addClothes();

    this.grip = { L: 0.3, R: 0.3 };
    // Encaixe da arma no centro do punho fechado (à frente da palma, entre palma e dedos).
    this.handR = this.metricGroup(this.bones.rHand);
    this.handR.position.set(0, -0.09 * this.A.hand * 0.74 / this.unitToWorld, 0.04 / this.unitToWorld);
    this.weapon = null;
  }

  /** Grupo filho com escala em metros (os ossos do NEXUS usam unidades próprias). */
  metricGroup(parent) {
    const g = new THREE.Group();
    g.scale.setScalar(1 / this.unitToWorld);
    parent.add(g);
    return g;
  }

  addShape(parent, shape, metric = false) {
    if (shape.empty) return null;
    const mesh = new THREE.Mesh(shape.geometry(), this.extraMaterial);
    mesh.castShadow = true;
    mesh.userData.murim = true;
    (metric ? this.metricGroup(parent) : parent).add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** Remove as mãos do NEXUS e monta as do MURIM nos mesmos ossos (os dedos continuam fechando). */
  replaceHands() {
    const S = this.O.neutro ? 0xc1c9d0 : this.skin;
    const Sd = shade(S, 0.9);
    const Sl = shade(S, 1.06);
    for (const side of ['l', 'r']) {
      for (const b of ['Hand', 'Thumb', 'Fing', 'Fing2', 'Grip']) {
        const bone = this.bones[side + b];
        for (const child of [...bone.children]) if (!BONES.has(child.name)) bone.remove(child);
      }
      const s = side === 'l' ? 1 : -1;
      const hand = 0.09 * this.A.hand; // comprimento da palma (m), igual ao do NEXUS
      const hw = 0.085 * this.A.hand * 1.5; // largura no volume dos antebraços do NEXUS
      const palm = new Shape();
      palm.box(0, 0.012, 0, hw * 0.98, 0.05, hw * 0.6, S, { bevel: 0.35 }); // punho
      palm.box(0, -hand * 0.48, 0, hw, hand, hw * 0.46, S, { taper: [0.92, 1.05] });
      palm.box(0, -hand * 0.97, 0.002, hw * 1.03, 0.018, hw * 0.5, Sd, { bevel: 0.4 }); // nós dos dedos
      this.addShape(this.bones[`${side}Hand`], palm, true);
      // Falanges proximais no osso Fing, distais no Fing2 (a 4 cm), polegar no Thumb.
      const prox = new Shape();
      const dist = new Shape();
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * hw * 0.25 * s;
        const len = f === 0 || f === 3 ? 0.036 : 0.042;
        prox.box(fx, -len / 2, 0, hw * 0.22, len + 0.004, hw * 0.38, S, { bevel: 0.35 });
        dist.box(fx, -len * 0.42, 0, hw * 0.2, len * 0.85, hw * 0.34, Sl, { bevel: 0.4, taper: [1, 0.82] });
      }
      // O osso Fing do NEXUS fica a -0,18 unidades (≈ ponta da palma); Fing2 a -0,08 dele.
      this.addShape(this.bones[`${side}Fing`], prox, true);
      this.addShape(this.bones[`${side}Fing2`], dist, true);
      const thumb = new Shape();
      thumb.box(0, -0.026, 0, hw * 0.26, 0.07 * this.A.hand, hw * 0.3, S, { bevel: 0.4, rot: [0.45, 0, s * 0.45] });
      this.addShape(this.bones[`${side}Thumb`], thumb, true);
    }
  }

  /**
   * Tampões nas articulações: medem o segmento do NEXUS logo abaixo de cada junta e colocam um
   * volume chanfrado centrado no pivô, que cobre a fresta quando o membro dobra.
   */
  addJointCaps() {
    this.model.updateMatrixWorld(true);
    const inv = new THREE.Matrix4();
    const m = new THREE.Matrix4();
    const tmp = new THREE.Box3();
    const caps = [['Sh', 0.95], ['El', 0.98], ['Hip', 0.96], ['Knee', 1.0], ['Ank', 0.95]];
    for (const side of ['l', 'r']) {
      for (const [name, k] of caps) {
        const bone = this.bones[side + name];
        inv.copy(bone.matrixWorld).invert();
        const bb = new THREE.Box3();
        const visit = (o) => {
          for (const c of o.children) {
            if (BONES.has(c.name)) continue;
            if (c.isMesh && !c.userData.murim) {
              if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
              m.multiplyMatrices(inv, c.matrixWorld);
              tmp.copy(c.geometry.boundingBox).applyMatrix4(m);
              // Só a parte do segmento próxima da junta (até 0,35 unidade abaixo do pivô).
              if (tmp.max.y > -0.35) bb.union(tmp);
            }
            visit(c);
          }
        };
        visit(bone);
        if (bb.isEmpty()) continue;
        const size = bb.getSize(new THREE.Vector3());
        const w = size.x * k;
        const d = size.z * k;
        const h = Math.min(w, d) * 0.95;
        const region = regionOf(side + name, this.O.tipo, this.A.female);
        const s = new Shape();
        s.box((bb.min.x + bb.max.x) / 2, 0, (bb.min.z + bb.max.z) / 2, w, h, d, this.colors[region], { bevel: 0.42, ao: 0.08 });
        this.addShape(bone, s);
      }
    }
  }

  /** Rosto rente ao plano frontal da cabeça do NEXUS (frente em z = 0,47·h). */
  addFace() {
    const O = this.O;
    if (O.neutro) return;
    const h = HEAD;
    const f = h * 0.47;
    const s = new Shape();
    for (const sx of [-1, 1]) {
      s.box(sx * 0.125, h * 0.66, f + 0.012, 0.14, 0.032, 0.024, O.hair, { rot: [0, 0, sx * (this.A.female ? -0.08 : 0.1)], bevel: 0.25 });
      s.box(sx * 0.125, h * 0.53, f + 0.004, 0.12, 0.075, 0.012, 0xf4f0e8, { ao: 0, bevel: 0.2 });
      s.box(sx * 0.115, h * 0.525, f + 0.011, 0.06, 0.07, 0.008, O.eye, { ao: 0, bevel: 0.2 });
      s.box(sx * 0.1, h * 0.55, f + 0.016, 0.018, 0.018, 0.004, 0xffffff, { ao: 0, bevel: 0.1 });
    }
    // Nariz curto e boca fina, sem saltar do rosto.
    s.box(0, h * 0.41, f + 0.012, 0.055, 0.075, 0.028, shade(this.skin, 1.04), { taper: [0.75, 1.05], bevel: 0.3 });
    s.box(0, h * 0.27, f + 0.003, 0.1, 0.016, 0.006, shade(this.skin, 0.62), { ao: 0, bevel: 0.2 });
    if (this.A.female) s.box(0, h * 0.27, f + 0.004, 0.08, 0.02, 0.006, 0xa8505a, { ao: 0, bevel: 0.2 });
    if (O.barba) s.box(0, h * 0.14, f - 0.02, h * 0.62, h * 0.24, 0.08, O.hair, { taper: [1, 0.6] });
    this.addShape(this.bones.head, s);
  }

  addHair() {
    const O = this.O;
    const h = HEAD;
    const c = O.hair;
    const s = new Shape();
    switch (O.cabelo) {
      case 'raspado':
        break;
      case 'bandana':
        s.box(0, h * 0.86, -0.005, h * 1.06, h * 0.2, h * 1.0, O.sash, { bevel: 0.25 });
        s.box(0, h * 0.62, -h * 0.5, h * 1.02, h * 0.4, h * 0.08, c, { bevel: 0.25 });
        s.box(0.08, h * 0.8, -h * 0.55, 0.08, 0.16, 0.06, O.sash, { rot: [0.5, 0, 0.3] });
        break;
      case 'longo':
        s.box(0, h * 0.97, -0.01, h * 1.06, h * 0.16, h * 1.0, c, { bevel: 0.25 });
        s.box(0, h * 0.45, -h * 0.5, h * 1.04, h * 1.0, h * 0.1, c, { taper: [1, 1.08] });
        s.box(0, h * 1.12, -h * 0.08, 0.2, 0.17, 0.2, c, { bevel: 0.35 });
        s.box(0, h * 1.14, -h * 0.08, 0.34, 0.03, 0.04, O.trim);
        break;
      case 'curto':
        s.box(0, h * 0.97, -0.01, h * 1.06, h * 0.16, h * 1.0, c, { bevel: 0.25 });
        s.box(0, h * 0.7, -h * 0.5, h * 1.04, h * 0.5, h * 0.08, c, { bevel: 0.25 });
        break;
      default: // coque
        s.box(0, h * 0.97, -0.01, h * 1.06, h * 0.16, h * 1.0, c, { bevel: 0.25 });
        s.box(0, h * 0.66, -h * 0.5, h * 1.04, h * 0.6, h * 0.08, c, { bevel: 0.25 });
        for (const sx of [-1, 1]) s.box(sx * h * 0.515, h * 0.78, -h * 0.05, 0.025, h * 0.28, h * 0.3, c, { bevel: 0.3, taper: [1, 0.7] });
        s.box(0, h * 1.12, -h * 0.1, 0.2, 0.17, 0.2, c, { bevel: 0.35 });
        s.box(0, h * 1.14, -h * 0.1, 0.34, 0.03, 0.04, O.trim);
        if (this.A.female) s.box(0, h * 0.35, -h * 0.62, 0.14, 0.5, 0.1, c, { taper: [1, 0.55] });
        break;
    }
    this.addShape(this.bones.head, s);
  }

  /** Faixa da cintura e painéis de tecido. */
  addClothes() {
    const O = this.O;
    const A = this.A;
    const tipo = O.tipo;
    if (O.neutro) return;
    // Faixa na cintura com nó.
    const hipW = 0.78 * A.hip;
    const hipD = 0.44 * (0.3 + 0.7 * A.hip);
    const sash = new Shape();
    sash.box(0, 0.24, 0, hipW + 0.04, 0.12, hipD + 0.04, tipo === 'monge' ? O.trim : O.sash, { bevel: 0.25 });
    sash.box(0.16, 0.22, hipD / 2 + 0.035, 0.1, 0.09, 0.04, shade(tipo === 'monge' ? O.trim : O.sash, 1.15), { bevel: 0.35 });
    this.addShape(this.bones.hips, sash);
    // Painéis: frente e costas acompanham as coxas (ver apply).
    const comp = tipo === 'manto' ? 1.15 : tipo === 'tunica' ? 0.6 : tipo === 'monge' ? 0.62 : 0;
    this.panels = [];
    if (!comp) return;
    const lados = tipo === 'monge' ? [1] : [1, -1];
    for (const z of lados) {
      const g = new THREE.Group();
      g.position.set(0, 0.2, z * (hipD / 2 + 0.03));
      this.bones.hips.add(g);
      const s = new Shape();
      const cor = tipo === 'monge' ? O.robe : O.robe;
      s.box(0, -comp / 2, 0, hipW * 0.62, comp, 0.035, cor, { taper: [1, 1.12] });
      s.box(0, -comp + 0.02, z * 0.006, hipW * 0.66, 0.05, 0.04, O.trim, { bevel: 0.3 });
      this.addShape(g, s);
      this.panels.push({ g, z });
    }
  }

  /**
   * Objeto na mão durante uma ação (ferramenta na direita, item na esquerda). null remove.
   * Ferramentas usam a mesma pegada da arma; itens ficam na palma esquerda.
   */
  setProp(side, kind) {
    const key = side === 'R' ? 'propR' : 'propL';
    if (this[`${key}Kind`] === kind) return;
    this[`${key}Kind`] = kind;
    if (this[key]) {
      this[key].parent?.remove(this[key]);
      this[key].geometry.dispose();
      this[key] = null;
    }
    if (!kind) return;
    const mesh = buildProp(kind);
    if (side === 'R') {
      const dir = new THREE.Vector3(0.5, -0.72, 0.35).normalize();
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      mesh.position.copy(dir).multiplyScalar(-0.05);
      this.handR.add(mesh);
    } else {
      if (!this.handL) {
        this.handL = this.metricGroup(this.bones.lHand);
        this.handL.position.set(0, -0.09 * this.A.hand * 0.74 / this.unitToWorld, 0.045 / this.unitToWorld);
      }
      this.handL.add(mesh);
    }
    this[key] = mesh;
  }

  /**
   * Guarda a arma nas costas (bainha diagonal, cabo sobre o ombro direito) ou volta à mão.
   */
  holster(onBack) {
    this.onBack = onBack;
    if (!this.weapon) return;
    if (!this.backMount) {
      this.backMount = this.metricGroup(this.bones.chest);
      this.backMount.position.set(-0.16, 0.58, -0.3);
    }
    if (onBack) {
      this.backMount.add(this.weapon);
      this.weapon.quaternion.identity();
      this.weapon.rotation.set(0, 0, -2.62);
      this.weapon.position.set(0, 0, 0);
    } else {
      this.handR.add(this.weapon);
      this.weapon.quaternion.copy(this.weaponGrip.q);
      this.weapon.position.copy(this.weaponGrip.p);
    }
  }

  setWeapon(kind) {
    if (this.weapon) this.weapon.parent?.remove(this.weapon);
    this.weapon = kind ? buildWeapon(kind) : null;
    if (this.weapon) {
      // O cabo cruza o punho: a lâmina sai pelo lado do polegar (+x), seguindo o antebraço (-y)
      // e levemente para a frente da palma (+z); o pomo sai pelo lado do dedo mínimo.
      const dir = new THREE.Vector3(0.5, -0.72, 0.35).normalize();
      this.weapon.rotation.set(0, 0, 0);
      this.weapon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.weapon.position.copy(dir).multiplyScalar(-0.05); // centro do cabo no punho
      this.weaponGrip = { q: this.weapon.quaternion.clone(), p: this.weapon.position.clone() };
      this.handR.add(this.weapon);
      if (this.onBack) this.holster(true);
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
        const pv = pose.pelvis ?? ZERO;
        t = [Math.max(-0.9, Math.min(0.9, -((th[0] ?? 0) + (sh[0] ?? 0) + (pv[0] ?? 0)))), 0, 0];
      }
      if (name === 'clL' || name === 'clR') t = ZERO;
      const cur = this.current[name];
      cur.x += ((t[0] ?? 0) - cur.x) * k;
      cur.y += ((t[1] ?? 0) - cur.y) * k;
      cur.z += ((t[2] ?? 0) - cur.z) * k;
      this.joints[name].rotation.copy(cur);
    }
    for (const side of ['l', 'r']) {
      const key = side === 'l' ? 'L' : 'R';
      const want = pose[`punho${key}`] ?? (key === 'R' && this.weapon ? 1 : 0.35);
      this.grip[key] += (want - this.grip[key]) * k;
      const g = this.grip[key];
      this.bones[`${side}Fing`].rotation.x = -g * 1.45;
      this.bones[`${side}Fing2`].rotation.x = -g * 1.6;
      this.bones[`${side}Thumb`].rotation.set(-g * 0.6, 0, (side === 'l' ? -1 : 1) * g * 0.5);
    }
    if (this.panels) {
      const thL = this.current.thL.x;
      const thR = this.current.thR.x;
      for (const p of this.panels) {
        const want = p.z > 0 ? Math.min(0, Math.min(thL, thR)) * 0.85 : Math.max(0, Math.max(thL, thR)) * 0.85;
        p.g.rotation.x += (want - p.g.rotation.x) * k;
      }
    }
    const drop = (pose.drop ?? 0) * (this.hipY / 0.92);
    const want = this.hipsBaseY + drop / this.unitToWorld;
    this.bones.hips.position.y += (want - this.bones.hips.position.y) * k;
  }

  flash(color = 0xffffff, on = true) {
    for (const m of [...Object.values(this.materials), this.extraMaterial]) m.emissive.setHex(on ? color : 0);
  }

  dispose() {
    for (const m of this.meshes) if (m.userData.murim) m.geometry.dispose();
    for (const m of [...Object.values(this.materials), this.extraMaterial]) m.dispose();
  }
}
