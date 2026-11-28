// Corpo humanoide voxel anatômico: blocos chanfrados, proporções por perfil (Padrão, Feminino,
// Musculoso, Largo — medidas do corpo-base NEXUS), mãos com dedos, rosto, roupas em camadas.
// Cada osso tem uma única malha mesclada com cores por vértice: poucas chamadas de desenho por corpo.
import * as THREE from 'three';
import { Shape, bodyMaterial, buildWeapon, shade } from './Shape.js';

export { buildWeapon };

// ---------------------------------------------------------------- Perfis de proporção (NEXUS)
export const PROFILES = {
  padrao: { nome: 'Padrão', chest: [1, 1], waist: [1, 1], shoulder: 1, arm: 1, forearm: 1, hand: 1, hip: 1, thigh: 1, calf: 1, foot: 1, neck: 1, height: 1, muscle: 0.45, fat: 0, female: false },
  feminino: { nome: 'Feminino', chest: [0.84, 0.88], waist: [0.72, 0.84], shoulder: 0.84, arm: 0.84, forearm: 0.85, hand: 0.88, hip: 1.13, thigh: 0.98, calf: 0.9, foot: 0.92, neck: 0.8, height: 0.98, muscle: 0.28, fat: 0, female: true },
  musculoso: { nome: 'Musculoso', chest: [1.18, 1.15], waist: [1.07, 1.1], shoulder: 1.14, arm: 1.2, forearm: 1.22, hand: 1.15, hip: 1.09, thigh: 1.2, calf: 1.17, foot: 1.08, neck: 1.2, height: 1.03, muscle: 0.97, fat: 0, female: false },
  largo: { nome: 'Largo', chest: [1.3, 1.26], waist: [1.42, 1.5], shoulder: 1.2, arm: 1.22, forearm: 1.26, hand: 1.2, hip: 1.3, thigh: 1.3, calf: 1.18, foot: 1.16, neck: 1.38, height: 1.02, muscle: 0.55, fat: 1, female: false },
};

export const SKINS = { clara: 0xe2b48c, morena: 0xc68b5e, escura: 0x8a5a3c, palida: 0xeccfb4 };

export const OUTFITS = {
  heroi: { nome: 'Discípulo', tipo: 'tunica', robe: 0x1d1a20, robe2: 0x2c2832, trim: 0xd4a23a, sash: 0x9e1f22, pants: 0x232026, boots: 0x15121a, wrap: 0xcdbf9f, hair: 0x15121a, eye: 0x3a2416, cabelo: 'coque' },
  bandido: { nome: 'Bandido', tipo: 'colete', robe: 0x5b3a26, robe2: 0x3e2a1c, trim: 0x8a6a3a, sash: 0x7a1518, pants: 0x3a2c22, boots: 0x1e1610, wrap: 0x9a8a70, hair: 0x2a1c14, eye: 0x2a1c14, cabelo: 'bandana' },
  mestre: { nome: 'Mestre Lâmina Rubra', tipo: 'manto', robe: 0x3a0f14, robe2: 0x1a0a0c, trim: 0xd4a23a, sash: 0x111111, pants: 0x1a0c0e, boots: 0x0e0e0e, wrap: 0x8a7050, hair: 0xd8d8d8, eye: 0x7a1010, cabelo: 'longo', barba: true, ombreiras: true },
  monge: { nome: 'Monge Carmesim', tipo: 'monge', robe: 0xb92b40, robe2: 0xe8dcc0, trim: 0xe7b66a, sash: 0xe7b66a, pants: 0x221d24, boots: 0x15121a, wrap: 0xe8dcc0, hair: 0x15121a, eye: 0x3a2416, cabelo: 'raspado' },
  base: { nome: 'Corpo base', tipo: 'nenhuma', robe: 0, robe2: 0, trim: 0, sash: 0, pants: 0, boots: 0, wrap: 0, hair: 0x2a2228, eye: 0x2a2228, cabelo: 'curto', neutro: true },
};

// ---------------------------------------------------------------- Corpo
const JOINTS = ['pelvis', 'spine', 'chest', 'neck', 'head', 'clL', 'clR', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];

export class BodyRig {
  /**
   * @param {object} opt perfil (chave de PROFILES), roupa (chave de OUTFITS), pele (hex), scale
   */
  constructor(opt = {}) {
    this.profileId = opt.perfil ?? 'padrao';
    this.outfitId = opt.roupa ?? 'heroi';
    this.A = PROFILES[this.profileId];
    this.O = { ...OUTFITS[this.outfitId], ...(opt.cores ?? {}) };
    this.skin = this.O.neutro ? 0xc1c9d0 : opt.pele ?? SKINS.clara;
    this.material = bodyMaterial(this.O.neutro ? 0xffffff : 0xfff0d8, this.O.neutro ? 0.25 : 0.38);
    this.outline = opt.contorno ?? false;
    // Espessura: corpos mais encorpados que as medidas finas do NEXUS (só larguras, sem esticar ossos).
    this.girth = opt.girth ?? 1.24;
    this.root = new THREE.Group();
    this.root.scale.setScalar(opt.scale ?? 1);
    this.joints = {};
    this.shapes = {};
    this.meshes = [];
    this.build();
    this.current = Object.fromEntries(JOINTS.map((k) => [k, new THREE.Euler()]));
    this.grip = { L: 0.3, R: 0.3 };
    this.pelvisY = this.hipY;
    this.weapon = null;
  }

  // Dimensões em metros do perfil Padrão, escaladas pelo perfil escolhido.
  dims() {
    const A = this.A;
    const H = A.height;
    return {
      H,
      ankle: 0.085 * H,
      shin: 0.42 * H,
      thigh: 0.43 * H,
      hipX: 0.092 * A.hip,
      waist: 0.11 * H,
      spine: 0.15 * H,
      chestH: 0.3 * H,
      shoulderX: 0.19 * A.shoulder,
      neck: 0.075 * H,
      ua: 0.285 * H,
      fa: 0.255 * H,
      hand: 0.085 * A.hand,
      finger: 0.085 * A.hand,
      head: A.female ? 0.238 : 0.248,
    };
  }

  group(name, parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.name = name;
    (parent ?? this.root).add(g);
    this.joints[name] = g;
    this.shapes[name] = new Shape(name === 'head' ? 1.04 : this.girth);
    return g;
  }

  build() {
    const D = this.dims();
    this.D = D;
    const A = this.A;
    const m = A.muscle;
    const fat = A.fat ?? 0;
    const S = this.skin;
    const Sd = shade(S, 0.9);
    const Sl = shade(S, 1.06);
    this.hipY = D.ankle + D.shin + D.thigh;

    // Esqueleto ---------------------------------------------------------------
    const pelvis = this.group('pelvis', this.root, 0, this.hipY, 0);
    const spine = this.group('spine', pelvis, 0, D.waist, 0);
    const chest = this.group('chest', spine, 0, D.spine, 0);
    const neck = this.group('neck', chest, 0, D.chestH, 0);
    const head = this.group('head', neck, 0, D.neck, 0);
    for (const s of [1, -1]) {
      const L = s > 0 ? 'L' : 'R';
      const G = this.girth;
      const cl = this.group(`cl${L}`, chest, s * 0.06 * G, D.chestH - 0.05, 0);
      const ua = this.group(`ua${L}`, cl, s * (D.shoulderX - 0.06) * G, 0, 0);
      const fa = this.group(`fa${L}`, ua, 0, -D.ua, 0);
      const ha = this.group(`ha${L}`, fa, 0, -D.fa, 0);
      const th = this.group(`th${L}`, pelvis, s * D.hipX * G, 0, 0);
      const sh = this.group(`sh${L}`, th, 0, -D.thigh, 0);
      this.group(`ft${L}`, sh, 0, -D.shin, 0);
      // Dedos: falange proximal (4 dedos juntos), distal e polegar.
      const fp = this.group(`dp${L}`, ha, 0, -D.hand, 0.0);
      this.group(`dd${L}`, fp, 0, -D.finger * 0.5, 0);
      this.group(`po${L}`, ha, s * -0.035 * A.hand * G, -0.025, 0.04 * A.hand * G);
      void ua; void sh;
    }

    this.buildBody(D, A, m, fat, S, Sd, Sl);
    if (this.O.tipo !== 'nenhuma') this.buildClothes(D, A, m, fat);
    this.buildFace(D, A, S, Sd);
    this.buildHair(D, A);

    // Converte cada forma em uma malha por osso.
    for (const [name, shape] of Object.entries(this.shapes)) {
      if (shape.empty) continue;
      const mesh = new THREE.Mesh(shape.geometry(), this.material);
      mesh.castShadow = true;
      mesh.name = `malha_${name}`;
      this.joints[name].add(mesh);
      this.meshes.push(mesh);
    }
    if (this.outline) this.addOutline(this.meshes);
    // Mão direita: encaixe da arma no centro da palma.
    this.handR = new THREE.Group();
    this.handR.position.set(0, -D.hand * 0.75, 0.01);
    this.joints.haR.add(this.handR);
  }

  buildBody(D, A, m, fat, S, Sd, Sl) {
    const sh = this.shapes;
    const nude = this.O.tipo === 'nenhuma' || this.O.tipo === 'monge';
    // Pelve e glúteos
    sh.pelvis.box(0, 0.02, 0, 0.3 * A.hip, 0.17, 0.19 * A.hip, S)
      .box(0, -0.035, -0.07 * A.hip, 0.27 * A.hip, 0.13, 0.08, Sd, { bevel: 0.3 });
    // Abdômen e cintura (barriga para o perfil Largo)
    sh.spine.box(0, D.waist * 0.25, 0, 0.26 * A.waist[0], D.waist * 1.3 + 0.03, 0.17 * A.waist[1], S, { taper: [1.08, 0.98] });
    if (fat > 0) sh.spine.box(0, D.waist * 0.2, 0.06, 0.24 * A.waist[0], 0.18, 0.12 * A.waist[1], S, { bevel: 0.4, taper: [0.9, 0.85] });
    // Tórax: caixa torácica, dorsais em V, peitorais, abdômen definido, trapézio
    const cw = 0.33 * A.chest[0];
    const cd = 0.2 * A.chest[1];
    sh.chest.box(0, D.chestH * 0.42, 0, cw, D.chestH * 0.88, cd, S, { taper: [1, 0.82 + 0.08 * (1 - m)] });
    if (nude || this.O.tipo === 'colete') {
      const pecH = 0.1 + 0.02 * m;
      for (const s of [-1, 1]) {
        if (A.female) {
          sh.chest.box(s * 0.065, D.chestH * 0.58, cd / 2 + 0.03, 0.11, 0.1, 0.07, S, { bevel: 0.35 });
        } else {
          sh.chest.box(s * cw * 0.24, D.chestH * 0.66, cd / 2 + 0.006, cw * 0.44, pecH, 0.025 + 0.02 * m, Sl, { bevel: 0.3 });
          // Abdômen em seis blocos
          for (let r = 0; r < 3; r++) {
            sh.chest.box(s * 0.04, D.chestH * 0.38 - r * 0.07, cd / 2 - 0.004, 0.065, 0.055, 0.012 + 0.012 * m, Sl, { bevel: 0.35 });
          }
        }
      }
      // Clavícula
      sh.chest.box(0, D.chestH * 0.9, cd * 0.35, cw * 0.8, 0.025, 0.03, Sl, { bevel: 0.4 });
    }
    // Trapézio e dorsais
    sh.chest.box(0, D.chestH * 0.92, -0.02, cw * (0.55 + 0.15 * m), 0.08 + 0.04 * m, cd * 0.7, S, { taper: [0.6, 1] });
    sh.chest.box(0, D.chestH * 0.55, -cd / 2 + 0.01, cw * (0.95 + 0.1 * m), D.chestH * 0.5, 0.04, Sd, { taper: [1, 0.7] });

    // Pescoço com esternocleidomastoideo
    const nw = 0.085 * A.neck;
    sh.neck.box(0, D.neck * 0.45, 0, nw, D.neck * 1.3, nw * 1.05, S, { taper: [0.92, 1.05] });

    // Braços
    for (const L of ['L', 'R']) {
      const s = L === 'L' ? 1 : -1;
      const aw = 0.085 * A.arm;
      const fw = 0.075 * A.forearm;
      // Deltoide arredondado e cabeça do úmero (cobre a junta do ombro)
      sh[`ua${L}`].box(0, -0.02, 0, aw * (1.35 + 0.3 * m), 0.12 + 0.03 * m, aw * (1.25 + 0.25 * m), S, { bevel: 0.38, taper: [0.9, 1] });
      sh[`ua${L}`].box(0, -D.ua * 0.5, 0, aw, D.ua * 0.95, aw * 0.95, S, { taper: [1.05, 0.85] });
      // Bíceps e tríceps
      sh[`ua${L}`].box(0, -D.ua * 0.48, aw * 0.38, aw * 0.75, D.ua * 0.5, aw * (0.25 + 0.3 * m), Sl, { bevel: 0.4 });
      sh[`ua${L}`].box(0, -D.ua * 0.42, -aw * 0.38, aw * 0.8, D.ua * 0.55, aw * (0.2 + 0.2 * m), Sd, { bevel: 0.4 });
      // Cotovelo e antebraço (mais largo perto do cotovelo)
      sh[`fa${L}`].box(0, -0.005, 0, aw * 0.92, 0.07, aw * 0.92, Sd, { bevel: 0.4 });
      sh[`fa${L}`].box(0, -D.fa * 0.48, 0, fw, D.fa * 0.98, fw * 0.92, S, { taper: [1.12 + 0.1 * m, 0.78] });
      // Mão: palma, nós dos dedos
      const hw = 0.07 * A.hand;
      sh[`ha${L}`].box(0, -D.hand * 0.45, 0, hw, D.hand, hw * 0.45, S, { taper: [0.9, 1.05] });
      sh[`ha${L}`].box(0, -D.hand * 0.95, 0.002, hw * 1.02, 0.018, hw * 0.48, Sd, { bevel: 0.4 });
      // Quatro dedos (proximal + distal), polegar
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * hw * 0.25;
        const len = D.finger * (f === 0 || f === 3 ? 0.42 : 0.5);
        sh[`dp${L}`].box(fx * s, -len / 2, 0, hw * 0.21, len, hw * 0.36, S, { bevel: 0.35 });
        sh[`dd${L}`].box(fx * s, -len * 0.45, 0, hw * 0.19, len * 0.9, hw * 0.33, Sl, { bevel: 0.4, taper: [1, 0.85] });
      }
      sh[`po${L}`].box(0, -0.03, 0.01, hw * 0.24, 0.07 * A.hand, hw * 0.3, S, { bevel: 0.4, rot: [0.5, 0, s * 0.5] });
    }

    // Pernas
    for (const L of ['L', 'R']) {
      const s = L === 'L' ? 1 : -1;
      const tw = 0.12 * A.thigh;
      const cw2 = 0.095 * A.calf;
      sh[`th${L}`].box(0, -0.02, 0, tw * 1.08, 0.1, tw * 1.1, S, { bevel: 0.4 });
      sh[`th${L}`].box(s * 0.005, -D.thigh * 0.5, 0.005, tw, D.thigh, tw * 1.02, S, { taper: [1.08, 0.78] });
      // Quadríceps e joelho
      sh[`th${L}`].box(0, -D.thigh * 0.45, tw * 0.42, tw * 0.75, D.thigh * 0.62, tw * (0.15 + 0.2 * m), Sl, { bevel: 0.45, taper: [1, 0.7] });
      sh[`sh${L}`].box(0, -0.01, 0.025, tw * 0.62, 0.07, tw * 0.45, Sl, { bevel: 0.4 });
      sh[`sh${L}`].box(0, -D.shin * 0.5, 0, cw2, D.shin, cw2 * 1.02, S, { taper: [1.05, 0.72] });
      // Panturrilha
      sh[`sh${L}`].box(0, -D.shin * 0.32, -cw2 * 0.32, cw2 * 0.85, D.shin * 0.42, cw2 * (0.35 + 0.3 * m), Sd, { bevel: 0.45, taper: [0.9, 0.7] });
      // Pé (tornozelo na origem)
      const fl = 0.24 * A.foot;
      sh[`ft${L}`].box(0, -D.ankle * 0.5, fl * 0.28, 0.095 * A.foot, D.ankle, fl, Sd, { taper: [0.85, 1], taperZ: [0.8, 1] });
    }
  }

  buildClothes(D, A, m, fat) {
    const O = this.O;
    const sh = this.shapes;
    const cw = 0.33 * A.chest[0] + 0.03;
    const cd = 0.2 * A.chest[1] + 0.03;
    const ww = 0.26 * A.waist[0] + 0.035;
    const wd = 0.17 * A.waist[1] + 0.035;
    const tipo = O.tipo;

    if (tipo === 'tunica' || tipo === 'manto' || tipo === 'colete') {
      const fechado = tipo !== 'colete';
      if (fechado) {
        // Túnica fechada com gola cruzada
        sh.chest.box(0, D.chestH * 0.4, 0, cw, D.chestH * 1.06, cd, O.robe, { taper: [1.02, 0.84] });
        sh.chest.box(0.035, D.chestH * 0.6, cd / 2 + 0.004, 0.05, D.chestH * 0.75, 0.012, O.trim, { rot: [0, 0, -0.55] });
        sh.chest.box(-0.04, D.chestH * 0.7, cd / 2 + 0.002, 0.04, D.chestH * 0.45, 0.01, O.robe2, { rot: [0, 0, 0.5] });
        sh.chest.box(0, D.chestH * 0.9, -0.005, cw * 0.62, 0.06, cd * 0.92, O.trim, { bevel: 0.3 });
      } else {
        // Colete aberto sobre o peito nu
        for (const s of [-1, 1]) {
          sh.chest.box(s * cw * 0.33, D.chestH * 0.47, 0.005, cw * 0.36, D.chestH * 0.95, cd, O.robe, { taper: [1, 0.9] });
          sh.chest.box(s * cw * 0.16, D.chestH * 0.5, cd / 2 + 0.003, 0.02, D.chestH * 0.9, 0.012, O.trim);
        }
        sh.chest.box(0, D.chestH * 0.55, -cd / 2 + 0.01, cw * 0.98, D.chestH * 0.9, 0.03, O.robe);
      }
      sh.spine.box(0, D.spine * 0.32, 0, ww, D.spine + D.waist * 0.9, wd, fechado ? O.robe : O.pants, { taper: [1.08, 1] });
      // Faixa da cintura com nó e pontas
      sh.pelvis.box(0, 0.08, 0, 0.3 * A.hip + 0.05, 0.08, 0.19 * A.hip + 0.05, O.sash, { bevel: 0.25 });
      sh.pelvis.box(0.09, 0.075, 0.12 * A.hip, 0.05, 0.05, 0.03, shade(O.sash, 1.15), { bevel: 0.4 });
      // Calça
      sh.pelvis.box(0, -0.01, 0, 0.3 * A.hip + 0.03, 0.15, 0.19 * A.hip + 0.03, O.pants);
      // Ombros e mangas (alargando no punho)
      for (const L of ['L', 'R']) {
        const aw = 0.085 * A.arm;
        if (fechado) {
          sh[`ua${L}`].box(0, -0.02, 0, aw * (1.45 + 0.3 * m), 0.13 + 0.03 * m, aw * (1.35 + 0.25 * m), O.robe, { bevel: 0.35 });
          sh[`ua${L}`].box(0, -D.ua * 0.5, 0, aw * 1.25, D.ua * 0.95, aw * 1.2, O.robe, { taper: [1.02, 1.08] });
          sh[`fa${L}`].box(0, -D.fa * 0.32, 0, aw * 1.25, D.fa * 0.6, aw * 1.22, O.robe, { taper: [1, 1.22] });
          sh[`fa${L}`].box(0, -D.fa * 0.62, 0, aw * 1.5, 0.035, aw * 1.45, O.trim, { bevel: 0.3 });
        }
        // Braçadeira de tecido no punho
        sh[`fa${L}`].box(0, -D.fa * 0.85, 0, 0.075 * A.forearm * 0.95, D.fa * 0.26, 0.075 * A.forearm * 0.9, O.wrap, { taper: [1.05, 0.95] });
        // Calça nas pernas e faixas na canela
        const tw = 0.12 * A.thigh + 0.03;
        sh[`th${L}`].box(0, -D.thigh * 0.5, 0, tw, D.thigh * 1.02, tw * 1.05, O.pants, { taper: [1.12, 0.92] });
        const cw2 = 0.095 * A.calf + 0.03;
        sh[`sh${L}`].box(0, -D.shin * 0.3, 0, cw2 * 1.05, D.shin * 0.6, cw2 * 1.08, O.pants, { taper: [1.0, 0.9] });
        sh[`sh${L}`].box(0, -D.shin * 0.75, 0, cw2 * 0.95, D.shin * 0.4, cw2, O.wrap, { taper: [0.95, 0.88] });
        // Botas
        const fl = 0.24 * A.foot + 0.02;
        sh[`ft${L}`].box(0, -D.ankle * 0.45, fl * 0.26, 0.105 * A.foot, D.ankle * 1.05, fl, O.boots, { taper: [0.88, 1], taperZ: [0.8, 1] });
        sh[`ft${L}`].box(0, -D.ankle * 0.92, fl * 0.26, 0.11 * A.foot, 0.02, fl * 1.02, shade(O.boots, 0.6), { bevel: 0.2 });
        sh[`sh${L}`].box(0, -D.shin * 0.93, 0, cw2 * 0.95, D.shin * 0.18, cw2 * 1.02, O.boots, { taper: [1.05, 1] });
      }
      // Painéis da túnica: frente e costas na pelve, laterais nas coxas (seguem as pernas).
      const pl = tipo === 'manto' ? D.thigh + D.shin * 0.7 : tipo === 'colete' ? D.thigh * 0.45 : D.thigh * 0.95;
      this.panels = [];
      for (const [z, nome] of [[1, 'frente'], [-1, 'costas']]) {
        const g = new THREE.Group();
        g.position.set(0, 0.02, z * (0.1 * A.hip + 0.03) * this.girth);
        g.name = `painel_${nome}`;
        this.joints.pelvis.add(g);
        const s = new Shape(this.girth);
        s.box(0, -pl / 2, 0, 0.2 * A.hip + 0.04, pl, 0.025, O.robe, { taper: [1, 1.12] });
        s.box(0, -pl + 0.02, z * 0.004, 0.2 * A.hip + 0.06, 0.035, 0.03, O.trim, { bevel: 0.3 });
        const mesh = new THREE.Mesh(s.geometry(), this.material);
        mesh.castShadow = true;
        g.add(mesh);
        this.meshes.push(mesh);
        this.panels.push({ g, z });
      }
      if (tipo === 'manto') {
        // Casaco longo: abas laterais presas às coxas, largas o bastante para fechar a silhueta.
        for (const L of ['L', 'R']) {
          const s = L === 'L' ? 1 : -1;
          sh[`th${L}`].box(s * 0.07 * A.thigh, -pl * 0.5 + 0.02, 0, 0.03, pl, 0.2 * A.thigh, O.robe2, { taper: [1, 1.15] });
        }
      }
    }

    if (tipo === 'monge') {
      // Faixa diagonal de tecido cru sobre o peito, cinto dourado, calça escura, braçadeiras de bronze.
      sh.chest.box(0, D.chestH * 0.5, 0.005, 0.07, D.chestH * 1.15, cd * 1.06, O.robe2, { rot: [0, 0, 0.62] });
      sh.chest.box(0, D.chestH * 0.5, 0.005, 0.02, D.chestH * 1.1, cd * 1.08, O.trim, { rot: [0, 0, 0.62] });
      sh.pelvis.box(0, 0.08, 0, 0.3 * A.hip + 0.05, 0.09, 0.19 * A.hip + 0.05, O.trim, { bevel: 0.25 });
      sh.pelvis.box(0, -0.01, 0, 0.3 * A.hip + 0.03, 0.15, 0.19 * A.hip + 0.03, O.pants);
      sh.spine.box(0, D.waist * 0.1, 0, ww - 0.025, D.waist, wd - 0.025, O.robe, { taper: [1, 1.05] });
      for (const L of ['L', 'R']) {
        const fw = 0.075 * A.forearm;
        for (let k = 0; k < 4; k++) sh[`fa${L}`].box(0, -D.fa * (0.55 + k * 0.11), 0, fw * 1.35, D.fa * 0.09, fw * 1.3, k % 2 ? O.trim : shade(O.trim, 0.75), { bevel: 0.3 });
        const tw = 0.12 * A.thigh + 0.035;
        sh[`th${L}`].box(0, -D.thigh * 0.5, 0, tw, D.thigh * 1.02, tw * 1.05, O.pants, { taper: [1.12, 0.95] });
        const cw2 = 0.095 * A.calf + 0.03;
        sh[`sh${L}`].box(0, -D.shin * 0.4, 0, cw2 * 1.05, D.shin * 0.8, cw2 * 1.08, O.pants, { taper: [1, 0.92] });
        sh[`sh${L}`].box(0, -D.shin * 0.88, 0, cw2 * 1.1, D.shin * 0.12, cw2 * 1.1, O.trim, { bevel: 0.3 });
        const fl = 0.24 * A.foot + 0.02;
        sh[`ft${L}`].box(0, -D.ankle * 0.45, fl * 0.26, 0.105 * A.foot, D.ankle * 1.05, fl, O.boots, { taper: [0.88, 1], taperZ: [0.8, 1] });
      }
      this.panels = [];
      const g = new THREE.Group();
      g.position.set(0, 0.03, (0.1 * A.hip + 0.03) * this.girth);
      this.joints.pelvis.add(g);
      const s = new Shape(this.girth);
      s.box(0, -D.thigh * 0.45, 0, 0.16 * A.hip, D.thigh * 0.9, 0.02, O.robe, { taper: [1, 1.15] });
      s.box(0, -D.thigh * 0.9, 0.004, 0.17 * A.hip, 0.03, 0.025, O.trim);
      const mesh = new THREE.Mesh(s.geometry(), this.material);
      mesh.castShadow = true;
      g.add(mesh);
      this.meshes.push(mesh);
      this.panels.push({ g, z: 1 });
    }

    if (O.ombreiras) {
      for (const L of ['L', 'R']) {
        const aw = 0.085 * A.arm;
        sh[`ua${L}`].box(0, 0.02, 0, aw * 2.1, 0.07, aw * 1.9, O.trim, { bevel: 0.3, taper: [0.75, 1] });
        sh[`ua${L}`].box(0, -0.05, 0, aw * 2.2, 0.06, aw * 2, shade(O.robe2, 1.5), { bevel: 0.3 });
      }
    }
    void m; void fat;
  }

  buildFace(D, A, S, Sd) {
    const h = D.head;
    const w = h * 0.86;
    const d = h * 0.95;
    const s = this.shapes.head;
    const O = this.O;
    // Crânio e mandíbula
    s.box(0, h * 0.55, 0, w, h * 0.82, d, S, { taper: [0.96, 1] });
    s.box(0, h * 0.18, 0.01, w * 0.88, h * 0.3, d * 0.9, S, { taper: [1, A.female ? 0.72 : 0.8], bevel: 0.3 });
    if (O.neutro) return;
    const f = d / 2;
    // Sobrancelhas, olhos (branco, íris, brilho), nariz, boca, orelhas
    for (const sx of [-1, 1]) {
      s.box(sx * w * 0.22, h * 0.62, f + 0.004, w * 0.24, h * 0.045, 0.02, O.hair, { rot: [0, 0, sx * (A.female ? -0.1 : 0.12)], bevel: 0.3 });
      s.box(sx * w * 0.21, h * 0.5, f - 0.004, w * 0.23, h * 0.12, 0.02, 0xf4f0e8, { bevel: 0.25, ao: 0 });
      s.box(sx * w * 0.18, h * 0.495, f + 0.003, w * 0.12, h * 0.12, 0.012, O.eye, { bevel: 0.25, ao: 0 });
      s.box(sx * w * 0.17, h * 0.515, f + 0.008, w * 0.03, h * 0.03, 0.006, 0xffffff, { bevel: 0.1, ao: 0 });
      s.box(sx * w * 0.5, h * 0.45, -0.005, 0.025, h * 0.2, h * 0.16, Sd, { bevel: 0.4 });
    }
    s.box(0, h * 0.4, f + 0.012, w * 0.11, h * 0.16, 0.035, shade(S, 1.04), { taper: [0.7, 1.1], bevel: 0.35 });
    s.box(0, h * 0.24, f - 0.002, w * 0.26, h * 0.035, 0.02, shade(S, A.female ? 0.75 : 0.7), { bevel: 0.3, ao: 0 });
    if (O.barba) {
      s.box(0, h * 0.12, f * 0.7, w * 0.7, h * 0.24, d * 0.35, O.hair, { taper: [1, 0.6] });
      s.box(0, h * -0.05, f * 0.75, w * 0.3, h * 0.22, d * 0.2, O.hair, { taper: [1, 0.4] });
    }
  }

  buildHair(D, A) {
    const h = D.head;
    const w = h * 0.86;
    const d = h * 0.95;
    const s = this.shapes.head;
    const O = this.O;
    const c = O.hair;
    switch (O.cabelo) {
      case 'raspado':
        s.box(0, h * 0.9, -0.005, w * 1.02, h * 0.16, d * 1.02, shade(this.skin, 0.85), { bevel: 0.35 });
        break;
      case 'curto':
        s.box(0, h * 0.92, -0.01, w * 1.06, h * 0.2, d * 1.06, c, { bevel: 0.35 });
        s.box(0, h * 0.65, -d * 0.42, w * 1.04, h * 0.45, d * 0.25, c, { bevel: 0.3 });
        break;
      case 'bandana':
        s.box(0, h * 0.86, -0.005, w * 1.08, h * 0.24, d * 1.08, O.sash, { bevel: 0.3 });
        s.box(0, h * 0.75, -d * 0.6, 0.05, 0.1, 0.06, O.sash, { rot: [0.6, 0, 0.3] });
        s.box(0, h * 0.58, -d * 0.46, w * 1.04, h * 0.3, d * 0.2, c, { bevel: 0.3 });
        break;
      case 'longo':
        s.box(0, h * 0.92, -0.01, w * 1.08, h * 0.2, d * 1.08, c, { bevel: 0.35 });
        s.box(0, h * 0.35, -d * 0.48, w * 1.05, h * 0.95, d * 0.22, c, { taper: [1, 1.1] });
        s.box(0, h * 1.08, -d * 0.1, h * 0.22, h * 0.2, h * 0.22, c, { bevel: 0.4 });
        s.box(0, h * 1.15, -d * 0.1, h * 0.36, 0.02, 0.025, O.trim);
        break;
      default: // coque com mechas
        s.box(0, h * 0.92, -0.01, w * 1.06, h * 0.22, d * 1.06, c, { bevel: 0.35 });
        s.box(0, h * 0.6, -d * 0.44, w * 1.04, h * 0.6, d * 0.22, c, { bevel: 0.3 });
        for (const sx of [-1, 1]) s.box(sx * w * 0.5, h * 0.66, -d * 0.08, w * 0.07, h * 0.42, d * 0.62, c, { bevel: 0.3, taper: [1, 0.6] });
        s.box(0, h * 1.1, -d * 0.12, h * 0.24, h * 0.22, h * 0.24, c, { bevel: 0.4 });
        s.box(0, h * 1.12, -d * 0.12, h * 0.42, 0.018, 0.022, O.trim, { rot: [0, 0.3, 0] });
        if (A.female) s.box(0, h * 0.2, -d * 0.62, h * 0.2, h * 0.8, h * 0.16, c, { taper: [1, 0.6] });
        break;
    }
  }

  /** Contorno de casco invertido: a mesma malha, empurrada pela normal e desenhada por trás. */
  addOutline(meshes) {
    if (!this.outlineMaterial) {
      const m = new THREE.MeshBasicMaterial({ color: 0x140f18, side: THREE.BackSide });
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * 0.016;');
      };
      m.customProgramCacheKey = () => 'murim-contorno';
      this.outlineMaterial = m;
    }
    for (const mesh of meshes) {
      const o = new THREE.Mesh(mesh.geometry, this.outlineMaterial);
      o.userData.contorno = true;
      mesh.parent.add(o);
      o.position.copy(mesh.position);
    }
  }

  setWeapon(kind) {
    if (this.weapon) this.handR.remove(this.weapon);
    this.weapon = kind ? buildWeapon(kind) : null;
    if (this.weapon) this.handR.add(this.weapon);
  }

  /**
   * Aplica a pose alvo com suavização independente de FPS.
   * Compatível com as poses antigas (pelvis, chest, head, ua, fa, th, sh, drop) e aceita
   * as articulações novas (spine, neck, ha, ft) e o fechamento das mãos (punhoL/punhoR, 0..1).
   */
  apply(pose, dt, speed = 14) {
    const k = 1 - Math.exp(-speed * dt);
    const target = (name) => {
      if (name === 'spine') return pose.spine ?? (pose.chest ? [pose.chest[0] * 0.45, pose.chest[1] * 0.4, pose.chest[2] * 0.4] : ZERO);
      if (name === 'chest') return pose.chest ? (pose.spine ? pose.chest : [pose.chest[0] * 0.55, pose.chest[1] * 0.6, pose.chest[2] * 0.6]) : ZERO;
      if (name === 'neck') return pose.neck ?? (pose.head ? [pose.head[0] * 0.4, pose.head[1] * 0.4, 0] : ZERO);
      if (name === 'head') return pose.head ? (pose.neck ? pose.head : [pose.head[0] * 0.6, pose.head[1] * 0.6, pose.head[2] ?? 0]) : ZERO;
      if (name === 'clL' || name === 'clR') {
        const ua = pose[name === 'clL' ? 'uaL' : 'uaR'] ?? ZERO;
        return [0, 0, Math.max(-0.25, Math.min(0.25, (ua[2] ?? 0) * 0.25)) + (ua[0] < -1.6 ? (name === 'clL' ? 0.12 : -0.12) : 0)];
      }
      if (name === 'ftL' || name === 'ftR') {
        if (pose[name]) return pose[name];
        // Mantém a sola paralela ao chão compensando coxa + canela.
        const side = name === 'ftL' ? 'L' : 'R';
        const th = pose[`th${side}`] ?? ZERO;
        const sh = pose[`sh${side}`] ?? ZERO;
        const pv = pose.pelvis ?? ZERO;
        return [Math.max(-0.9, Math.min(0.9, -((th[0] ?? 0) + (sh[0] ?? 0) + (pv[0] ?? 0)))), 0, 0];
      }
      return pose[name] ?? ZERO;
    };
    for (const name of JOINTS) {
      const t = target(name);
      const cur = this.current[name];
      cur.x += ((t[0] ?? 0) - cur.x) * k;
      cur.y += ((t[1] ?? 0) - cur.y) * k;
      cur.z += ((t[2] ?? 0) - cur.z) * k;
      this.joints[name].rotation.copy(cur);
    }
    // Mãos: fechadas segurando arma, abertas em técnicas de palma.
    for (const L of ['L', 'R']) {
      const want = pose[`punho${L}`] ?? (L === 'R' && this.weapon ? 1 : 0.35);
      this.grip[L] += (want - this.grip[L]) * k;
      const g = this.grip[L];
      this.joints[`dp${L}`].rotation.x = -g * 1.45;
      this.joints[`dd${L}`].rotation.x = -g * 1.6;
      this.joints[`po${L}`].rotation.set(-g * 0.6, 0, (L === 'L' ? -1 : 1) * g * 0.5);
    }
    // Painéis de tecido acompanham a perna que mais avança (frente) ou recua (costas).
    if (this.panels) {
      const thL = this.current.thL.x;
      const thR = this.current.thR.x;
      for (const p of this.panels) {
        const want = p.z > 0 ? Math.min(0, Math.min(thL, thR)) * 0.85 : Math.max(0, Math.max(thL, thR)) * 0.85;
        p.g.rotation.x += (want - p.g.rotation.x) * k;
      }
    }
    const drop = (pose.drop ?? 0) * (this.hipY / 0.92);
    this.pelvisY += (this.hipY + drop - this.pelvisY) * k;
    this.joints.pelvis.position.y = this.pelvisY;
  }

  flash(color = 0xffffff, on = true) {
    this.material.emissive.setHex(on ? color : 0x000000);
  }

  dispose() {
    for (const m of this.meshes) m.geometry.dispose();
    this.material.dispose();
    this.outlineMaterial?.dispose();
  }
}

const ZERO = [0, 0, 0];
