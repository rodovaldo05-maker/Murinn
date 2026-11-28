// Base de personagens: cápsula física, rig voxel, vida, estados alterados e interpolação visual.
import * as THREE from 'three';
import { NexusRig } from '../render/NexusRig.js';
import skills from '../data/skills.json';

const GRAVITY = 22;
let nextActorId = 1;

export class Actor {
  constructor(game, { name, team, body = {}, scale = 1, pos, hpMax, defesa = 0, ataque = 10 }) {
    this.game = game;
    this.id = `${team}_${nextActorId++}`;
    this.name = name;
    this.team = team;
    this.scale = scale;
    this.radius = 0.38 * scale;
    this.rig = new NexusRig({ ...body, scale });
    game.renderer.scene.add(this.rig.root);
    this.ch = game.physics.createCharacter(pos, 0.35 * scale, 0.55 * scale);
    this.pos = new THREE.Vector3(pos.x, pos.y, pos.z);
    this.prevPos = this.pos.clone();
    this.yaw = 0;
    this.prevYaw = 0;
    this.vy = 0;
    this.push = new THREE.Vector3();
    this.hpMax = hpMax;
    this.hp = hpMax;
    this.defesa = defesa;
    this.ataque = ataque;
    this.statuses = new Map();
    this.alive = true;
    this.state = 'livre';
    this.stateT = 0;
    this.flashT = 0;
    this.animT = Math.random() * 10;
    this.runPhase = 0;
    this.invuln = 0;
  }

  get center() {
    return { x: this.pos.x, y: this.pos.y + 1.0 * this.scale, z: this.pos.z };
  }

  setState(s) {
    this.state = s;
    this.stateT = 0;
  }

  speedFactor() {
    return this.statuses.has('congelamento') ? skills.estados.congelamento.lentidao : 1;
  }

  /** Move com gravidade; devolve deslocamento horizontal efetivo. */
  physicsMove(dt, vx, vz) {
    this.prevPos.copy(this.pos);
    this.prevYaw = this.yaw;
    this.vy -= GRAVITY * dt;
    if (this.ch.grounded && this.vy < 0) this.vy = -2;
    const pushDecay = Math.exp(-6 * dt);
    const dx = (vx + this.push.x) * dt;
    const dz = (vz + this.push.z) * dt;
    this.push.multiplyScalar(pushDecay);
    const r = this.game.physics.moveCharacter(this.ch, dx, this.vy * dt, dz);
    if (this.ch.grounded && this.vy < 0) this.vy = -2;
    this.pos.set(r.x, r.y, r.z);
    if (this.pos.y < -10) this.respawnAtSafety();
    return Math.hypot(r.moved.x, r.moved.z) / dt;
  }

  respawnAtSafety() {
    const [x, z] = this.game.arena.spawn;
    this.game.physics.teleportCharacter(this.ch, x, 1, z);
    this.pos.set(x, 1, z);
    this.vy = 0;
  }

  faceTowards(x, z, dt, speed = 12) {
    const desired = Math.atan2(x - this.pos.x, z - this.pos.z);
    let d = desired - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * (1 - Math.exp(-speed * dt));
  }

  addStatus(id) {
    const def = skills.estados[id];
    if (!def) return;
    this.statuses.set(id, { t: def.duracao, acc: 0 });
  }

  tickStatuses(dt) {
    for (const [id, s] of this.statuses) {
      s.t -= dt;
      const def = skills.estados[id];
      if (def.danoPorSegundo) {
        s.acc += dt;
        if (s.acc >= 1) {
          s.acc -= 1;
          this.game.combat.applyRawDamage(this, def.danoPorSegundo, id);
        }
      }
      if (s.t <= 0) this.statuses.delete(id);
    }
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.flashT = 0.12;
    if (this.hp <= 0 && this.alive) this.die();
  }

  die() {
    this.alive = false;
    this.setState('morto');
    this.statuses.clear();
  }

  renderSync(alpha, dt) {
    this.rig.root.position.lerpVectors(this.prevPos, this.pos, alpha);
    let dy = this.yaw - this.prevYaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.rig.root.rotation.y = this.prevYaw + dy * alpha;
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.rig.flash(0x662222, true);
    } else if (this.statuses.has('congelamento')) this.rig.flash(0x224466, true);
    else if (this.statuses.has('queimadura')) this.rig.flash(0x552200, true);
    else this.rig.flash(0, false);
  }
}

/** Boneco de treino: estático, recupera vida, conta golpes para treino e missões. */
export class Dummy {
  constructor(game, x, z) {
    this.game = game;
    this.id = `boneco_${nextActorId++}`;
    this.name = 'Boneco de Treino';
    this.team = 'boneco';
    this.alive = true;
    this.radius = 0.45;
    this.scale = 1;
    this.hpMax = 9999;
    this.hp = 9999;
    this.defesa = 0;
    this.statuses = new Map();
    this.pos = new THREE.Vector3(x, 0, z);
    this.push = new THREE.Vector3();
    this.wobble = 0;
    const wood = new THREE.MeshLambertMaterial({ color: 0x7a4a26, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x3e2716, flatShading: true });
    this.mesh = new THREE.Group();
    const add = (w, h, d, m, y, x2 = 0, rz = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x2, y, 0);
      b.rotation.z = rz;
      b.castShadow = true;
      this.mesh.add(b);
    };
    add(0.5, 1.9, 0.5, wood, 0.95);
    add(0.3, 0.3, 0.3, dark, 2.0);
    add(1.1, 0.14, 0.14, dark, 1.4, 0, 0.3);
    add(0.9, 0.14, 0.14, dark, 1.0, 0, -0.3);
    add(0.7, 0.12, 0.7, dark, 0.06);
    this.mesh.position.copy(this.pos);
    game.renderer.scene.add(this.mesh);
    game.physics.addCylinder({ x, y: 1, z }, 0.3, 1);
  }

  get center() {
    return { x: this.pos.x, y: 1.2, z: this.pos.z };
  }

  addStatus() {}

  takeDamage(amount) {
    this.wobble = Math.min(0.5, 0.15 + amount / 80);
  }

  update(dt) {
    this.mesh.rotation.z = Math.sin(this.wobble * 40) * this.wobble * 0.4;
    this.wobble = Math.max(0, this.wobble - dt);
  }
}

/**
 * Boneco de reflexos: quando o discípulo fica perto e de frente, ele avisa (braços acendem em
 * vermelho) e golpeia. Defender, aparar, esquivar ou sair do alcance no tempo certo conta como
 * reflexo; levar o golpe causa dano leve.
 */
export class ReflexDummy extends Dummy {
  constructor(game, x, z) {
    super(game, x, z);
    this.name = 'Boneco de Reflexos';
    this.estado = 'ocioso';
    this.timer = 2;
    this.acertos = 0;
    const armMat = new THREE.MeshLambertMaterial({ color: 0x5a3a20, flatShading: true });
    this.armMat = armMat;
    this.arms = new THREE.Group();
    this.arms.position.y = 1.35;
    for (const [len, y, rz] of [[1.5, 0.1, 0.25], [1.2, -0.3, -0.2]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.16), armMat);
      b.position.y = y;
      b.rotation.z = rz;
      b.castShadow = true;
      this.arms.add(b);
    }
    this.mesh.add(this.arms);
    // Faixa vermelha marca o boneco de reflexos.
    const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), new THREE.MeshLambertMaterial({ color: 0x9e1f22 }));
    faixa.position.y = 1.7;
    this.mesh.add(faixa);
  }

  update(dt) {
    super.update(dt);
    const g = this.game;
    const p = g.player;
    const dx = p.pos.x - this.pos.x;
    const dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const perto = p.alive && dist < 2.6 && Math.abs(p.pos.y - this.pos.y) < 1;
    this.timer -= dt;
    if (this.estado === 'ocioso') {
      this.arms.rotation.y += dt * 0.6;
      if (perto && this.timer <= 0) {
        this.estado = 'aviso';
        this.timer = 0.5;
        this.alvoYaw = Math.atan2(dx, dz);
      } else if (!perto) this.timer = Math.max(this.timer, 1.2);
    } else if (this.estado === 'aviso') {
      // Gira os braços na direção do discípulo e acende em vermelho (telegraph).
      const want = this.alvoYaw + Math.PI / 2;
      this.arms.rotation.y += (want - this.arms.rotation.y) * Math.min(1, dt * 10);
      this.armMat.emissive.setHex(Math.floor(this.timer * 14) % 2 ? 0x881111 : 0x330000);
      if (this.timer <= 0) this.golpe(perto, dist);
    } else if (this.estado === 'golpe') {
      this.arms.rotation.y += dt * 14;
      if (this.timer <= 0) {
        this.estado = 'ocioso';
        this.timer = 1.4 + Math.random() * 0.9;
        this.armMat.emissive.setHex(0);
      }
    }
  }

  golpe(perto, dist) {
    const g = this.game;
    const p = g.player;
    this.estado = 'golpe';
    this.timer = 0.25;
    g.audio.play('golpe');
    if (!perto && dist > 2.6) return;
    const defendeu = (p.state === 'defesa' && p.isBlocking(this)) || p.invuln > 0 || p.parryT > 0 || p.state === 'esquiva' || dist > 2.4;
    if (defendeu) {
      this.acertos++;
      g.vfx.burst(p.center, 0xffd24a, 12, 3, { size: 0.1, life: 0.4 });
      g.vfx.damageNumber({ x: p.pos.x, y: p.pos.y + 2.1, z: p.pos.z }, 'Reflexo!', 'cura');
      g.onReflexSuccess();
    } else {
      g.combat.applyRawDamage(p, 4, 'recebido');
      p.onHit(this, 4);
    }
  }
}
