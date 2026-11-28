// Passo do Vazio — portado do Vorathys (Armadura da Forja Abissal), 50% mais rápido.
// O cultivador salta em arcos entre plataformas de energia criadas no ar; cada arco termina num
// apoio real e a plataforma anterior se despedaça. Usar a técnica de novo (ou atacar) pisa a
// plataforma, quebra-a e cai com impacto em área.
import * as THREE from 'three';
import { clamp } from '../core/Rng.js';

export const SPEED = 1.5; // 50% mais rápido que o original
const T = (s) => s / SPEED;
// Para manter a mesma altura dos arcos com metade do tempo, a gravidade escala com SPEED².
const CFG = { stride: 8.5, gravity: 14 * SPEED * SPEED, initialHeight: 2.2, maxHeight: 10, platform: 2.15, prepare: T(0.24), airTime: T(1.4), initialAir: T(1.2), activate: T(0.32), land: T(0.24), stomp: T(0.48), recover: T(0.55) };
const LEAP_QI = 4;
const ARENA = 43;

const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

export class VoidStep {
  constructor(player) {
    this.player = player;
    this.game = player.game;
    this.phase = 'activate';
    this.age = 0;
    this.count = 0;
    this.stepHeight = 0;
    this.support = null;
    this.next = null;
    this.leap = null;
    this.landRequested = false;
    this.impactHeight = 0;
    this.trailT = 0;
    this.game.toast('Passo do Vazio — mova para saltar · Pular sobe · Defender desce · técnica ou ataque para descer');
  }

  get active() {
    return this.phase !== null;
  }

  setPhase(p) {
    this.phase = p;
    this.age = 0;
  }

  requestLand() {
    this.landRequested = true;
  }

  platform(pos) {
    const g = this.game;
    const group = new THREE.Group();
    const n = 3;
    const unit = CFG.platform / n;
    const mats = [new THREE.MeshBasicMaterial({ color: 0x7a2cff, transparent: true, opacity: 0.85 }), new THREE.MeshBasicMaterial({ color: 0xc0283f, transparent: true, opacity: 0.85 })];
    const geo = new THREE.BoxGeometry(unit * 0.92, 0.08, unit * 0.92);
    const tiles = [];
    for (let x = 0; x < n; x++) {
      for (let z = 0; z < n; z++) {
        const m = new THREE.Mesh(geo, mats[(x + z) % 2]);
        m.position.set((x - 1) * unit, -0.04, (z - 1) * unit);
        group.add(m);
        tiles.push(m);
      }
    }
    const rune = new THREE.Mesh(new THREE.RingGeometry(CFG.platform * 0.55, CFG.platform * 0.62, 6), new THREE.MeshBasicMaterial({ color: 0xe0b0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.01;
    group.add(rune);
    group.position.set(pos.x, pos.y, pos.z);
    group.scale.setScalar(0.2);
    g.renderer.scene.add(group);
    g.audio.play('tecnica');
    return { group, tiles, geo, mats, rune, age: 0, cracks: 0 };
  }

  shatter(p, stomp = false) {
    if (!p) return;
    const g = this.game;
    g.renderer.scene.remove(p.group);
    for (const tile of p.tiles) {
      const shard = new THREE.Mesh(p.geo, tile.material);
      const wp = tile.getWorldPosition(new THREE.Vector3());
      shard.position.copy(wp);
      const v = new THREE.Vector3(tile.position.x * (stomp ? 4 : 3), stomp ? -2 : 0.5 + Math.random(), tile.position.z * (stomp ? 4 : 3));
      const spin = new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      g.vfx.addTransient(shard, 0.7, (o, k, dt) => {
        v.y -= 14 * dt;
        o.position.addScaledVector(v, dt);
        o.rotation.x += spin.x * dt;
        o.rotation.y += spin.y * dt;
        o.scale.setScalar(Math.max(0.05, k));
      });
    }
    g.vfx.ring(p.group.position, 1.3, stomp ? 0xc0283f : 0x9b5cff, 0.4);
    g.audio.play('impacto');
    // Os materiais são liberados depois que os fragmentos somem.
    setTimeout(() => { p.geo.dispose(); p.mats.forEach((m) => m.dispose()); p.rune.geometry.dispose(); p.rune.material.dispose(); }, 900);
  }

  /** Lança o próximo arco. dir: direção horizontal normalizada (ou nula no impulso inicial). */
  launch(dir, initial = false) {
    const pl = this.player;
    const g = this.game;
    const from = pl.pos.clone();
    const input = this.inputVertical;
    const vertical = initial ? CFG.initialHeight : clamp(this.stepHeight + input * 1.6, -1.8, 1.8);
    let to;
    if (initial) {
      to = new THREE.Vector3(from.x, from.y + vertical, from.z);
    } else {
      if (pl.qi < LEAP_QI) {
        g.toast('Qi insuficiente: descendo');
        this.requestLand();
        this.setPhase('stomp');
        return false;
      }
      // O arco para antes de paredes (raio na altura do peito).
      const horizontal = Math.hypot(dir.x, dir.z) > 0.01;
      const free = horizontal ? g.physics.rayDistance({ x: from.x, y: from.y + 1.2, z: from.z }, { x: dir.x, y: 0, z: dir.z }, CFG.stride, pl.ch.collider) : 0;
      const dist = horizontal ? Math.max(0, free - 0.8) : 0;
      if (horizontal && dist < 0.5) {
        this.setPhase('support');
        return false;
      }
      to = new THREE.Vector3(clamp(from.x + dir.x * dist, -ARENA, ARENA), from.y + vertical, clamp(from.z + dir.z * dist, -ARENA, ARENA));
      pl.qi -= LEAP_QI;
    }
    const ground = g.physics.groundHeight(to.x, to.z, to.y + 12, pl.ch.collider) ?? 0;
    to.y = clamp(to.y, ground + 0.8, ground + CFG.maxHeight);
    this.count++;
    this.stepHeight = 0;
    const duration = initial ? CFG.initialAir : CFG.airTime;
    const velocity = new THREE.Vector3((to.x - from.x) / duration, (to.y - from.y) / duration + 0.5 * CFG.gravity * duration, (to.z - from.z) / duration);
    this.leap = { from, to, duration, initial, velocity, dir: initial ? new THREE.Vector3() : new THREE.Vector3(dir.x, 0, dir.z) };
    if (!initial && to.distanceTo(from) < 0.08) {
      this.setPhase('support');
      return false;
    }
    this.shatter(this.support);
    this.support = null;
    this.next = null;
    if (!initial && Math.hypot(dir.x, dir.z) > 0.01) pl.yaw = Math.atan2(dir.x, dir.z);
    this.setPhase('leap');
    g.audio.play('golpe');
    return true;
  }

  /** Avança a simulação; devolve false quando o Passo do Vazio terminou. */
  update(dt, dir, input) {
    const pl = this.player;
    const g = this.game;
    this.age += dt;
    this.inputVertical = (input.isHeld('pular') ? 1 : 0) - (input.isHeld('defender') ? 1 : 0);
    if (input.consume('pular')) this.stepHeight = clamp(this.stepHeight + 1.6, -1.8, 1.8);
    if (input.consume('atacar')) this.requestLand();
    for (const p of [this.support, this.next]) {
      if (!p) continue;
      p.age += dt;
      p.group.scale.setScalar(Math.min(1, 0.2 + p.age * 6));
      p.rune.rotation.z += dt * 2;
      p.group.position.y += Math.sin(p.age * 3) * 0.0015;
    }
    pl.prevPos.copy(pl.pos);
    pl.prevYaw = pl.yaw;
    const moving = Math.hypot(dir.x, dir.z) > 0.15;

    switch (this.phase) {
      case 'activate':
        if (this.landRequested) return this.finish();
        if (this.age >= CFG.activate) this.launch(null, true);
        break;
      case 'leap': {
        const l = this.leap;
        const t = Math.min(this.age, l.duration);
        const u = t / l.duration;
        pl.pos.copy(l.from).addScaledVector(l.velocity, t);
        pl.pos.y -= 0.5 * CFG.gravity * t * t;
        if (!this.next && u >= (l.initial ? 0.28 : 0.43)) this.next = this.platform(l.to);
        this.trailT -= dt;
        if (this.trailT <= 0) {
          this.trailT = 0.04;
          g.vfx.burst({ x: pl.pos.x, y: pl.pos.y + 1, z: pl.pos.z }, this.count % 2 ? 0x9b5cff : 0xc0283f, 2, 0.6, { size: 0.12, life: 0.45, grav: 0 });
        }
        if (u >= 1) {
          pl.pos.copy(l.to);
          this.support = this.next ?? this.platform(l.to);
          this.next = null;
          this.setPhase('land');
          g.vfx.ring(pl.pos, 1.1, 0x9b5cff, 0.3);
        }
        break;
      }
      case 'land':
        if (this.age >= CFG.land) this.setPhase(this.landRequested ? 'stomp' : 'support');
        break;
      case 'support':
        if (this.landRequested) this.setPhase('stomp');
        else if (this.age >= 0.1 / SPEED && (moving || Math.abs(this.stepHeight) > 0.1 || this.inputVertical !== 0)) this.setPhase('prepare');
        break;
      case 'prepare':
        if (this.landRequested) this.setPhase('stomp');
        else if (this.age >= CFG.prepare) {
          const d = moving ? dir : { x: 0, z: 0 };
          if (!moving && Math.abs(this.stepHeight) < 0.1 && this.inputVertical === 0) this.setPhase('support');
          else if (!moving) this.launchVertical();
          else this.launch(d);
        }
        break;
      case 'stomp':
        if (!this.support) { this.vy = 0; this.setPhase('fall'); break; }
        if (this.age >= CFG.stomp) {
          this.shatter(this.support, true);
          this.support = null;
          this.impactHeight = pl.pos.y - (g.physics.groundHeight(pl.pos.x, pl.pos.z, pl.pos.y, pl.ch.collider) ?? 0);
          this.vy = -1.8;
          this.setPhase('fall');
        }
        break;
      case 'fall': {
        this.vy -= CFG.gravity * dt;
        pl.pos.y += this.vy * dt;
        const ground = g.physics.groundHeight(pl.pos.x, pl.pos.z, pl.pos.y + 1.5, pl.ch.collider) ?? 0;
        if (pl.pos.y <= ground) {
          pl.pos.y = ground;
          this.impact();
        }
        break;
      }
      case 'recover':
        if (this.age >= CFG.recover) return this.finish();
        break;
      default:
        break;
    }
    g.physics.teleportCharacter(pl.ch, pl.pos.x, pl.pos.y, pl.pos.z);
    return true;
  }

  /** Salto só na vertical (sobe ou desce sem andar). */
  launchVertical() {
    this.launch({ x: 0, z: 0 }, false);
  }

  impact() {
    const g = this.game;
    const pl = this.player;
    const force = clamp(this.impactHeight / 10, 0.15, 1);
    const id = g.combat.hits.newAttack();
    g.combat.areaHit(pl, id, pl.pos, 2.5 + force * 2.5, 12 + force * 30, { fonte: 'passo_vazio', knock: 6 + force * 6, cor: 0x9b5cff });
    g.combat.hits.release(id);
    g.vfx.ring(pl.pos, 2.5 + force * 2.5, 0x9b5cff, 0.6, { fill: true });
    g.vfx.ring(pl.pos, 2.5 + force * 2.5, 0xc0283f, 0.6);
    g.vfx.burst({ x: pl.pos.x, y: pl.pos.y + 0.1, z: pl.pos.z }, 0x9b5cff, 26, 3 + force * 4, { size: 0.16, life: 0.7 });
    g.cameraRig.shake = 0.2 + force * 0.3;
    g.audio.play('impacto');
    this.setPhase('recover');
  }

  finish() {
    this.shatter(this.support);
    this.shatter(this.next);
    this.support = null;
    this.next = null;
    this.phase = null;
    return false;
  }

  /** Pose atual no formato das poses do jogo (fórmulas originais do Vorathys, tempo acelerado). */
  pose() {
    const age = this.age * SPEED; // tempo no ritmo original
    const side = this.count % 2;
    const other = 1 - side;
    const p = { hips: [0.1, 0.1], knees: [0.2, 0.2], arms: [0.18, 0.18], elbows: [0.42, 0.42], armZ: [0.15, -0.15], lean: 0, roll: 0, crouch: 0, head: -0.045 };
    const lerp = (a, b, t) => a + (b - a) * t;
    switch (this.phase) {
      case 'activate':
      case 'prepare': {
        const u = ease(age / (this.phase === 'activate' ? 0.32 : 0.24));
        p.hips = [0.12 + u * 0.68, 0.12 + u * 0.68];
        p.knees = p.hips.map((x) => x * 2);
        p.crouch = 0.24 * u;
        p.lean = -0.1 * u;
        p.arms = [-0.45 * u, -0.45 * u];
        p.elbows = [0.45, 0.45];
        break;
      }
      case 'leap': {
        const l = this.leap;
        const u = clamp(this.age / l.duration, 0, 1);
        const tuck = Math.sin(Math.PI * u);
        const extend = ease((u - 0.65) / 0.35);
        const pl = this.player;
        const horizontal = l.dir.length();
        const fwd = { x: Math.sin(pl.yaw), z: Math.cos(pl.yaw) };
        const facing = horizontal > 0.1 ? (l.dir.x * fwd.x + l.dir.z * fwd.z) / horizontal : 0;
        const lateral = horizontal > 0.1 ? (l.dir.x * fwd.z - l.dir.z * fwd.x) / horizontal : 0;
        p.hips = [lerp(0.2, 0.3, extend), lerp(0.2, 0.3, extend)];
        p.knees = [0.18, 0.18];
        p.hips[side] += 0.95 * tuck;
        p.knees[side] += 1.15 * tuck;
        p.hips[other] -= 0.4 * tuck;
        p.knees[other] += 0.85 * tuck;
        p.lean = -0.44 * tuck * (horizontal > 0.1 ? facing : 0.3);
        p.roll = -0.16 * tuck * lateral;
        p.arms = [lerp(-0.6, 0.8, extend), lerp(-0.6, 0.8, extend)];
        p.arms[other] += 0.8 * tuck;
        p.elbows = [0.7, 0.7];
        p.armZ = [0.25, -0.25];
        p.crouch = 0.04 * extend;
        break;
      }
      case 'land': {
        const c = Math.sin(Math.PI * clamp(age / 0.24, 0, 1));
        p.hips = [0.28 + 0.6 * c, 0.28 + 0.6 * c];
        p.knees = p.hips.map((x) => x * 2);
        p.crouch = 0.25 * c;
        p.lean = -0.14 * c;
        p.arms = [0.55, 0.55];
        break;
      }
      case 'stomp': {
        const lift = Math.sin(Math.PI * clamp(age / 0.35, 0, 1));
        p.hips = [0.12, 0.12 + lift * 0.95];
        p.knees = [0.24, 0.24 + lift * 1.45];
        p.crouch = 0.1 * ease((age - 0.32) / 0.16);
        p.arms = [0.55, 0.55];
        p.elbows = [0.85, 0.85];
        p.lean = -0.08;
        break;
      }
      case 'fall':
        p.hips = [0.18, 0.18];
        p.knees = [0.26, 0.26];
        p.arms = [0.7, 0.7];
        p.elbows = [0.25, 0.25];
        p.armZ = [0.28, -0.28];
        p.lean = -0.1;
        break;
      case 'recover': {
        const u = 1 - ease(age / 0.55);
        p.hips = [0.9 * u, 0.9 * u];
        p.knees = [1.8 * u, 1.8 * u];
        p.crouch = 0.33 * u;
        p.arms = [0.3, 0.3];
        p.lean = -0.23 * u;
        break;
      }
      default:
        p.arms = [0.3, 0.3];
        p.hips = [0.12, 0.12];
        p.knees = [0.24, 0.24];
    }
    // Conversão para as articulações do jogo (flexão para a frente = rotação x negativa).
    return {
      chest: [-p.lean, 0, p.roll], head: [-p.head, 0, 0],
      thL: [-p.hips[0], 0, 0.05], thR: [-p.hips[1], 0, -0.05], shL: [p.knees[0], 0, 0], shR: [p.knees[1], 0, 0],
      uaL: [-p.arms[0], 0, p.armZ[0]], uaR: [-p.arms[1], 0, p.armZ[1]], faL: [-p.elbows[0], 0, 0], faR: [-p.elbows[1], 0, 0],
      drop: -p.crouch, punhoL: 0.4,
    };
  }
}
