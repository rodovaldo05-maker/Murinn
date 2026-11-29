// Besta espiritual: Corcel de Chifre (quadrúpede voxel). Selvagem, pasta e foge de quem chega
// correndo; com calma e alimento ganha confiança até aceitar o contrato. Contratada, segue o
// discípulo e pode ser montada.
import * as THREE from 'three';
import { Shape, bodyMaterial } from '../render/Shape.js';
import { clamp } from '../core/Rng.js';

const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

export const BESTA = {
  nome: 'Corcel de Chifre Espiritual',
  velocidade: 8.5,
  galope: 13,
  salto: 9,
  confiancaPorOferta: 34,
  custoQiContrato: 30,
};

/** Modelo voxel com articulações: pescoço, cabeça, 4 pernas (coxa + canela), cauda. */
function buildCorcel(cores) {
  const root = new THREE.Group();
  const mat = bodyMaterial(0xfff0d8, 0.3);
  const j = {};
  const add = (parent, shape) => {
    const m = new THREE.Mesh(shape.geometry(), mat);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const group = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const { pelo, crina, casco, chifre, sela } = cores;
  j.corpo = group(root, 0, 1.25, 0);
  const tronco = new Shape();
  tronco.box(0, 0, 0, 0.62, 0.6, 1.5, pelo, { taper: [0.95, 1] });
  tronco.box(0, -0.12, 0.05, 0.58, 0.3, 1.3, pelo, { ao: 0.25 });
  // Sela (aparece quando contratado).
  const selaS = new Shape();
  selaS.box(0, 0.33, 0.05, 0.66, 0.1, 0.62, sela, { bevel: 0.3 });
  selaS.box(0, 0.42, -0.2, 0.5, 0.12, 0.12, sela, { bevel: 0.3 });
  selaS.box(0, 0.1, 0.05, 0.7, 0.36, 0.08, 0xd4a23a, { bevel: 0.2 });
  add(j.corpo, tronco);
  j.sela = add(j.corpo, selaS);
  j.sela.visible = false;
  j.pescoco = group(j.corpo, 0, 0.2, 0.68);
  const pesc = new Shape();
  pesc.box(0, 0.32, 0.12, 0.34, 0.7, 0.4, pelo, { rot: [0.5, 0, 0], taper: [0.85, 1] });
  pesc.box(0, 0.42, -0.02, 0.12, 0.72, 0.2, crina, { rot: [0.5, 0, 0] });
  add(j.pescoco, pesc);
  j.cabeca = group(j.pescoco, 0, 0.66, 0.36);
  const cab = new Shape();
  cab.box(0, 0, 0.18, 0.3, 0.3, 0.6, pelo, { taper: [1, 0.85] });
  cab.box(0, -0.06, 0.5, 0.24, 0.22, 0.14, pelo);
  for (const sx of [-1, 1]) {
    cab.box(sx * 0.155, 0.05, 0.25, 0.02, 0.07, 0.07, 0x111111, { ao: 0 });
    cab.box(sx * 0.1, 0.2, -0.02, 0.07, 0.16, 0.06, pelo, { rot: [-0.2, 0, sx * 0.3] });
  }
  cab.box(0, 0.24, 0.12, 0.07, 0.42, 0.07, chifre, { rot: [-0.55, 0, 0], taper: [0.2, 1], ao: 0 });
  add(j.cabeca, cab);
  j.cauda = group(j.corpo, 0, 0.18, -0.76);
  const cauda = new Shape();
  cauda.box(0, -0.32, -0.12, 0.14, 0.7, 0.14, crina, { rot: [0.35, 0, 0], taper: [0.5, 1] });
  add(j.cauda, cauda);
  j.pernas = [];
  for (const [x, z, frente] of [[0.2, 0.55, 1], [-0.2, 0.55, 1], [0.2, -0.55, 0], [-0.2, -0.55, 0]]) {
    const coxa = group(j.corpo, x, -0.15, z);
    const sc = new Shape();
    sc.box(0, -0.28, 0, 0.18, 0.6, 0.22, pelo, { taper: [1.2, 0.8] });
    add(coxa, sc);
    const canela = group(coxa, 0, -0.56, 0);
    const sp = new Shape();
    sp.box(0, -0.25, 0, 0.12, 0.52, 0.13, pelo, { taper: [1, 0.85] });
    sp.box(0, -0.53, 0.02, 0.15, 0.08, 0.17, casco, { ao: 0 });
    add(canela, sp);
    j.pernas.push({ coxa, canela, frente, lado: x > 0 ? 1 : -1 });
  }
  return { root, j, mat };
}

export class Beast {
  constructor(game, pos, { contratada = false, nome = BESTA.nome } = {}) {
    this.game = game;
    this.nome = nome;
    this.pos = new THREE.Vector3(pos[0], 0.2, pos[1]);
    this.prevPos = this.pos.clone();
    this.yaw = Math.random() * Math.PI * 2;
    this.prevYaw = this.yaw;
    this.home = new THREE.Vector3(pos[0], 0, pos[1]);
    this.ch = game.physics.createCharacter(this.pos, 0.45, 0.35);
    const m = buildCorcel({ pelo: 0xe8e0d0, crina: 0x3a5a8a, casco: 0x2a2a30, chifre: 0x9fe0ff, sela: 0x7a1518 });
    this.rig = m;
    game.renderer.scene.add(m.root);
    this.vy = 0;
    this.speedNow = 0;
    this.fase = 0;
    this.t = Math.random() * 10;
    this.estado = 'pastando';
    this.estadoT = 0;
    this.alvo = null;
    this.confianca = 0;
    this.contratada = false;
    this.montada = false;
    if (contratada) this.contratar(true);
  }

  contratar(silencioso = false) {
    this.contratada = true;
    this.confianca = 100;
    this.rig.j.sela.visible = true;
    this.estado = 'seguindo';
    if (!silencioso) {
      this.game.vfx.ring(this.pos, 1.6, 0x9fe0ff, 0.9);
      for (let k = 0; k < 6; k++) this.game.vfx.rise(this.pos, 0x9fe0ff, 0.9, 4);
      this.game.audio.play('ruptura');
    }
  }

  get center() {
    return { x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z };
  }

  /** Passo físico da besta (sem jogador montado). */
  move(dt, vx, vz) {
    this.prevPos.copy(this.pos);
    this.prevYaw = this.yaw;
    this.vy -= 22 * dt;
    if (this.ch.grounded && this.vy < 0) this.vy = -2;
    // Não entra no lago.
    if ((vx || vz) && this.game.arena.waterAt(this.pos.x + vx * 0.5, this.pos.z + vz * 0.5)) {
      vx = 0;
      vz = 0;
    }
    const r = this.game.physics.moveCharacter(this.ch, vx * dt, this.vy * dt, vz * dt);
    this.pos.set(r.x, r.y, r.z);
    if (this.pos.y < -5) this.teleport(this.home.x, this.home.z);
    this.speedNow = Math.hypot(r.moved.x, r.moved.z) / dt;
    this.fase += this.speedNow * dt * 1.9;
  }

  teleport(x, z) {
    const y = this.game.physics.groundHeight(x, z, 20, this.ch.collider) ?? 0;
    this.game.physics.teleportCharacter(this.ch, x, y + 0.1, z);
    this.pos.set(x, y + 0.1, z);
    this.prevPos.copy(this.pos);
  }

  face(x, z, dt, k = 6) {
    const want = Math.atan2(x - this.pos.x, z - this.pos.z);
    let d = want - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * (1 - Math.exp(-k * dt));
  }

  update(dt) {
    this.t += dt;
    this.estadoT += dt;
    if (this.montada) return; // o jogador controla a posição (ver Player.updateMounted)
    const p = this.game.player;
    const dx = p.pos.x - this.pos.x;
    const dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    let vx = 0;
    let vz = 0;
    if (this.contratada) {
      // Segue a 3–4 m, a trote; corre quando fica para trás; teleporta se ficar muito longe.
      if (dist > 40) this.teleport(p.pos.x - Math.sin(p.yaw) * 3, p.pos.z - Math.cos(p.yaw) * 3);
      else if (dist > 3.5) {
        const v = dist > 9 ? BESTA.galope : 4.5;
        vx = (dx / dist) * v;
        vz = (dz / dist) * v;
        this.face(p.pos.x, p.pos.z, dt);
      }
      this.estado = dist > 3.5 ? 'seguindo' : 'pastando';
    } else {
      // Selvagem: foge de quem chega correndo, estranha quem chega perto demais sem confiança.
      const assusta = dist < 9 && (p.sprinting && p.speedNow > 5 || p.state === 'ataque' || p.state === 'tecnica');
      if (assusta && this.estado !== 'fugindo') {
        this.estado = 'fugindo';
        this.estadoT = 0;
        this.confianca = Math.max(0, this.confianca - 20);
      }
      if (this.estado === 'fugindo') {
        vx = (-dx / (dist || 1)) * BESTA.galope;
        vz = (-dz / (dist || 1)) * BESTA.galope;
        this.face(this.pos.x - dx, this.pos.z - dz, dt, 8);
        if (this.estadoT > 2.5 && dist > 14) this.estado = 'pastando';
      } else {
        // Pasta e vagueia perto do campo onde vive.
        if (!this.alvo || this.estadoT > 6) {
          this.alvo = { x: this.home.x + (Math.random() - 0.5) * 12, z: this.home.z + (Math.random() - 0.5) * 12 };
          this.estadoT = 0;
          this.estado = Math.random() < 0.5 ? 'pastando' : 'andando';
        }
        if (this.estado === 'andando') {
          const ax = this.alvo.x - this.pos.x;
          const az = this.alvo.z - this.pos.z;
          const d = Math.hypot(ax, az);
          if (d > 0.6) {
            vx = (ax / d) * 2.2;
            vz = (az / d) * 2.2;
            this.face(this.alvo.x, this.alvo.z, dt, 3);
          } else this.estado = 'pastando';
        }
        if (dist < 5) this.face(p.pos.x, p.pos.z, dt, 2); // observa quem se aproxima
      }
    }
    this.move(dt, vx, vz);
  }

  /** Oferece alimento: confiança sobe; no máximo, contrato (custa Qi). */
  oferecer() {
    const g = this.game;
    if (this.contratada) return;
    if (!g.countItem('consumivel_alimento')) {
      g.toast('Você precisa de Pãezinhos no Vapor para oferecer');
      return;
    }
    g.removeItemCount('consumivel_alimento', 1);
    this.confianca = Math.min(100, this.confianca + BESTA.confiancaPorOferta);
    this.estado = 'pastando';
    g.vfx.burst(this.center, 0xffd27a, 10, 2, { size: 0.1, life: 0.6, up: 3 });
    g.audio.play('item');
    if (this.confianca >= 100) {
      if (g.player.qi < BESTA.custoQiContrato) {
        g.toast(`Confiança plena. Junte ${BESTA.custoQiContrato} de Qi para selar o contrato`);
        return;
      }
      g.player.qi -= BESTA.custoQiContrato;
      this.contratar();
      g.onBeastContract(this);
    } else g.toast(`${this.nome}: confiança ${Math.round(this.confianca)}%`);
  }

  /** Pose procedural: trote em pares diagonais, galope, pastar, cabeça e cauda. */
  animate(dt, alpha) {
    const j = this.rig.j;
    this.rig.root.position.lerpVectors(this.prevPos, this.pos, alpha);
    let dy = this.yaw - this.prevYaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.rig.root.rotation.y = this.prevYaw + dy * alpha;
    const v = this.speedNow;
    const k = clamp(v / BESTA.galope, 0, 1);
    const galope = v > 10;
    const pastar = v < 0.3 && this.estado === 'pastando' && !this.montada;
    const ph = this.fase;
    for (const leg of j.pernas) {
      // Trote: pares diagonais (frente-esquerda com trás-direita). Galope: pares dianteiro/traseiro.
      const off = galope ? (leg.frente ? 0 : Math.PI * 0.85) + (leg.lado > 0 ? 0.3 : 0) : (leg.frente === (leg.lado > 0 ? 1 : 0) ? 0 : Math.PI);
      const s = Math.sin(ph + off);
      const amp = v > 0.3 ? 0.35 + 0.35 * k : 0;
      leg.coxa.rotation.x += ((s * amp) - leg.coxa.rotation.x) * Math.min(1, dt * 14);
      const dobra = v > 0.3 ? Math.max(0, Math.cos(ph + off)) * (0.6 + 0.6 * k) * (leg.frente ? -1 : 1) : 0;
      leg.canela.rotation.x += (dobra - leg.canela.rotation.x) * Math.min(1, dt * 14);
    }
    const bob = v > 0.3 ? Math.abs(Math.sin(ph)) * (0.04 + 0.08 * k) : Math.sin(this.t * 1.5) * 0.01;
    j.corpo.position.y = 1.25 + bob - (pastar ? 0.02 : 0);
    j.corpo.rotation.x = galope ? Math.sin(ph) * 0.08 : 0;
    const pescoco = pastar ? 1.05 + Math.sin(this.t * 2) * 0.05 : -0.1 * k + Math.sin(ph) * 0.06 * k;
    j.pescoco.rotation.x += (pescoco - j.pescoco.rotation.x) * Math.min(1, dt * 5);
    j.cabeca.rotation.x = pastar ? 0.3 : 0;
    j.cauda.rotation.x = 0.2 + 0.4 * k;
    j.cauda.rotation.z = Math.sin(this.t * 3) * 0.25;
  }

  /** Ponto da sela no mundo (onde o jogador senta). */
  saddle() {
    return { x: this.pos.x, y: this.pos.y + 1.0, z: this.pos.z };
  }
}
