// Escalada, içar-se na borda e natação. O controlador posiciona o personagem diretamente
// (como o Passo do Vazio) e valida tudo com raios contra o cenário.
import { clamp } from '../core/Rng.js';
import { gainProgress } from '../cultivation/Cultivation.js';

const CHEST = 1.15; // altura do raio de contato com a parede
const WALL_GAP = 0.42; // distância do corpo à parede
const CLIMB_UP = 1.5;
const CLIMB_SIDE = 1.7;
const MANTLE_MAX = 2.3; // borda mais alta que dá para alcançar com as mãos
const SWIM_DEPTH = 1.25; // profundidade (nos pés) a partir da qual o personagem nada
const SWIM_SPEED = 2.5;
const SWIM_FAST = 3.8;

export class Traversal {
  constructor(player) {
    this.player = player;
    this.game = player.game;
    this.climb = null;
    this.mantle = null;
    this.swim = null;
  }

  get physics() {
    return this.game.physics;
  }

  get exclude() {
    return this.player.ch.collider;
  }

  forwardOf(yaw) {
    return { x: Math.sin(yaw), z: Math.cos(yaw) };
  }

  /** Parede escalável à frente (raio na altura do peito). */
  wallAhead(pos, dir, reach = 0.9) {
    const hit = this.physics.rayHit({ x: pos.x, y: pos.y + CHEST, z: pos.z }, { x: dir.x, y: 0, z: dir.z }, reach, this.exclude);
    if (!hit || Math.abs(hit.normal.y) > 0.5) return null;
    const n = Math.hypot(hit.normal.x, hit.normal.z) || 1;
    return { ...hit, nx: hit.normal.x / n, nz: hit.normal.z / n, climbable: this.game.arena.climbable.has(hit.collider.handle) };
  }

  /** Topo da borda à frente: altura da superfície onde dá para subir, ou null. */
  ledgeTop(pos, dir, maxUp = MANTLE_MAX) {
    const probe = { x: pos.x + dir.x * 0.65, y: pos.y + maxUp + 0.4, z: pos.z + dir.z * 0.65 };
    const hit = this.physics.rayHit(probe, { x: 0, y: -1, z: 0 }, maxUp + 0.4, this.exclude);
    if (!hit || hit.normal.y < 0.7) return null;
    const rise = hit.point.y - pos.y;
    if (rise < 0.35 || rise > maxUp) return null;
    // Precisa haver espaço para o corpo em pé em cima da borda.
    const head = this.physics.rayDistance({ x: probe.x, y: hit.point.y + 0.05, z: probe.z }, { x: 0, y: 1, z: 0 }, 1.7, this.exclude);
    if (head < 1.6) return null;
    return { x: probe.x, y: hit.point.y, z: probe.z };
  }

  // -------------------------------------------------------------------- Entrada

  /** Pular perto de parede: transpor (borda baixa) ou agarrar (parede escalável). */
  tryStartFromJump() {
    const pl = this.player;
    const dir = this.forwardOf(pl.yaw);
    const wall = this.wallAhead(pl.pos, dir, 0.9);
    if (!wall) return false;
    const top = this.ledgeTop(pl.pos, dir, 1.6);
    if (top) return this.startMantle(top, 0.5);
    if (!wall.climbable) return false;
    return this.startClimb(wall);
  }

  /** No ar indo contra a parede: agarra automaticamente. */
  tryGrabInAir(mag) {
    const pl = this.player;
    if (mag < 0.4 || pl.folego < 5) return false;
    const dir = this.forwardOf(pl.yaw);
    const wall = this.wallAhead(pl.pos, dir, 0.7);
    if (!wall) return false;
    const top = this.ledgeTop(pl.pos, dir, 1.9);
    if (top) return this.startMantle(top, 0.5);
    return wall.climbable ? this.startClimb(wall) : false;
  }

  startClimb(wall) {
    const pl = this.player;
    this.climb = { nx: wall.nx, nz: wall.nz, phase: 0, side: 0, moved: 0 };
    pl.yaw = Math.atan2(-wall.nx, -wall.nz);
    pl.pos.x = wall.point.x + wall.nx * WALL_GAP;
    pl.pos.z = wall.point.z + wall.nz * WALL_GAP;
    pl.vy = 0;
    pl.attack = null;
    pl.setState('escalada');
    this.game.audio.play('golpe');
    return true;
  }

  startMantle(top, duration = 0.6) {
    const pl = this.player;
    this.climb = null;
    this.mantle = { from: pl.pos.clone(), to: { ...top }, t: 0, duration };
    pl.vy = 0;
    pl.attack = null;
    pl.setState('manto');
    return true;
  }

  // -------------------------------------------------------------------- Escalada

  updateClimb(dt, mv, input) {
    const pl = this.player;
    const c = this.climb;
    pl.prevPos.copy(pl.pos);
    pl.prevYaw = pl.yaw;
    if (input.consume('pular')) {
      // Salto de parede: afasta e sobe.
      pl.vy = 6.5;
      pl.push.x += c.nx * 5;
      pl.push.z += c.nz * 5;
      pl.yaw = Math.atan2(c.nx, c.nz);
      return this.endClimb();
    }
    if (input.consume('esquivar') || input.consume('defender')) return this.endClimb();
    const moving = Math.hypot(mv.x, mv.y) > 0.15;
    pl.spendFolego((moving ? 9 : 3.5) * dt);
    if (pl.folego <= 0) {
      this.game.toast('Sem fôlego: você se soltou');
      return this.endClimb();
    }
    const f = { x: -c.nx, z: -c.nz };
    const right = { x: -f.z, z: f.x };
    const up = mv.y * CLIMB_UP * dt;
    const side = mv.x * CLIMB_SIDE * dt;
    const next = pl.pos.clone();
    next.y += up;
    next.x += right.x * side;
    next.z += right.z * side;
    const wall = this.wallAhead(next, f, 1.0);
    if (!wall || !wall.climbable) {
      // Acabou a parede: no alto, tenta subir na borda; de lado ou embaixo, fica onde está.
      if (mv.y > 0.2) {
        const top = this.ledgeTop(pl.pos, f, MANTLE_MAX);
        if (top) return this.startMantle(top, 0.6);
      }
    } else {
      pl.pos.set(wall.point.x + wall.nx * WALL_GAP, next.y, wall.point.z + wall.nz * WALL_GAP);
      c.nx = wall.nx;
      c.nz = wall.nz;
      pl.yaw = Math.atan2(-wall.nx, -wall.nz);
      const d = Math.abs(up) + Math.abs(side);
      c.phase += d * 5.5;
      c.moved += d;
      c.side += (clamp(mv.x, -1, 1) - c.side) * Math.min(1, dt * 8);
      if (d > 0) gainProgress(this.game.state.cultivo, 'treino_escalada', d * 0.6 * this.game.trainBoost, { desafio: 1.1, peso: d / 2 }, this.game.time);
      this.game.questEvent('escalada_m', d);
    }
    // Chegou ao chão descendo: solta.
    const ground = this.physics.groundHeight(pl.pos.x, pl.pos.z, pl.pos.y + 0.3, this.exclude);
    if (mv.y < -0.2 && ground !== null && pl.pos.y - ground < 0.12) return this.endClimb();
    this.physics.teleportCharacter(pl.ch, pl.pos.x, pl.pos.y, pl.pos.z);
    return true;
  }

  endClimb() {
    const pl = this.player;
    this.climb = null;
    pl.setState('livre');
    return false;
  }

  // -------------------------------------------------------------------- Içar na borda

  updateMantle(dt) {
    const pl = this.player;
    const m = this.mantle;
    pl.prevPos.copy(pl.pos);
    m.t += dt;
    const k = clamp(m.t / m.duration, 0, 1);
    // Primeiro sobe junto à parede, depois avança sobre a borda.
    const rise = clamp(k / 0.6, 0, 1);
    const fwd = clamp((k - 0.45) / 0.55, 0, 1);
    const ease = (x) => x * x * (3 - 2 * x);
    pl.pos.set(
      m.from.x + (m.to.x - m.from.x) * ease(fwd),
      m.from.y + (m.to.y + 0.03 - m.from.y) * ease(rise),
      m.from.z + (m.to.z - m.from.z) * ease(fwd),
    );
    this.physics.teleportCharacter(pl.ch, pl.pos.x, pl.pos.y, pl.pos.z);
    if (k >= 1) {
      this.mantle = null;
      this.swim = null;
      pl.vy = 0;
      pl.setState('livre');
      if (this.game.arena.cliffTop && Math.abs(pl.pos.y - this.game.arena.cliffTop.y) < 0.4) this.game.questEvent('penhasco');
      return false;
    }
    return true;
  }

  // -------------------------------------------------------------------- Natação

  /** Verifica se o personagem deve começar a nadar. */
  checkWater() {
    const pl = this.player;
    const w = this.game.arena.waterAt(pl.pos.x, pl.pos.z);
    if (!w) return false;
    const depth = w.surface - pl.pos.y;
    if (depth < SWIM_DEPTH) return false;
    this.swim = { water: w, phase: 0, t: 0, airWarned: false, dist: 0, rippleT: 0, under: false };
    pl.attack = null;
    pl.cast = null;
    pl.sprinting = false;
    pl.setState('nadando');
    this.game.vfx.burst({ x: pl.pos.x, y: w.surface + 0.1, z: pl.pos.z }, 0xcfe8ff, 24, 4, { size: 0.14, life: 0.7, up: 3 });
    this.game.audio.play('impacto');
    return true;
  }

  updateSwim(dt, wx, wz, mag, input) {
    const pl = this.player;
    const s = this.swim;
    const w = s.water;
    s.t += dt;
    if (input.consume('correr')) pl.sprinting = !pl.sprinting;
    const fast = pl.sprinting && pl.folego > 0 && !s.under;
    const speed = (fast ? SWIM_FAST : SWIM_SPEED) * mag * pl.speedFactor();
    let vx = 0;
    let vz = 0;
    if (mag > 0.05) {
      vx = (wx / mag) * speed;
      vz = (wz / mag) * speed;
      pl.faceTowards(pl.pos.x + wx, pl.pos.z + wz, dt, 6);
    }
    // Altura: na superfície o corpo boia; Defender mergulha e Pular sobe.
    const surfaceY = w.surface - (mag > 0.2 ? 0.95 : 1.45);
    if (input.isHeld('defender')) s.target = Math.max(w.floor + 0.1, (s.target ?? surfaceY) - 1.4 * dt);
    else if (input.isHeld('pular')) s.target = Math.min(surfaceY, (s.target ?? surfaceY) + 2.2 * dt);
    else s.target = Math.min(surfaceY, (s.target ?? surfaceY) + 0.9 * dt); // volta à tona devagar
    const vy = clamp((s.target - pl.pos.y) * 4, -2.5, 2.5);
    pl.prevPos.copy(pl.pos);
    pl.prevYaw = pl.yaw;
    pl.vy = 0;
    const r = this.physics.moveCharacter(pl.ch, vx * dt, vy * dt, vz * dt);
    const moved = Math.hypot(r.moved.x, r.moved.z);
    pl.pos.set(r.x, r.y, r.z);
    s.phase += moved * 3.2 + dt * (mag > 0.2 ? 0 : 0.5);
    pl.speedNow = moved / dt;
    s.dist += moved;
    if (moved > 0) {
      gainProgress(this.game.state.cultivo, 'treino_natacao', moved * 0.4 * this.game.trainBoost, { desafio: 1, peso: moved / 3 }, this.game.time);
      this.game.questEvent('nadar', moved);
    }

    // Ar: fôlego sobe à tona e cai embaixo d'água; sem ar, afoga.
    s.under = pl.pos.y + 1.55 < w.surface;
    if (s.under) {
      pl.folego = Math.max(0, pl.folego - 9 * dt);
      pl.folegoDelay = 0.6;
      if (!s.airWarned) {
        s.airWarned = true;
        this.game.toast('Embaixo d\'água: o fôlego vira ar');
      }
      if (pl.folego <= 0) {
        s.drown = (s.drown ?? 0) + dt;
        if (s.drown >= 1) {
          s.drown = 0;
          this.game.combat.applyRawDamage(pl, 8, 'afogamento');
        }
      }
    } else {
      s.airWarned = false;
      if (fast && mag > 0.2) pl.spendFolego(10 * dt);
      else if (pl.folegoDelay <= 0) pl.folego = Math.min(pl.stats.folegoMax, pl.folego + 18 * dt);
      pl.folegoDelay = Math.max(0, pl.folegoDelay - dt);
      // Ondulações na superfície.
      s.rippleT -= dt;
      if (s.rippleT <= 0 && moved > 0.001) {
        s.rippleT = 0.12;
        this.game.vfx.burst({ x: pl.pos.x, y: w.surface + 0.05, z: pl.pos.z }, 0xdff2ff, 3, 1.2, { size: 0.09, life: 0.4, up: 1.2 });
      }
    }

    // Sair: borda baixa à frente (içar) ou pés apoiados na rampa.
    if (mag > 0.4 && !s.under) {
      const dir = this.forwardOf(pl.yaw);
      const wall = this.physics.rayHit({ x: pl.pos.x, y: w.surface - 0.2, z: pl.pos.z }, { x: dir.x, y: 0, z: dir.z }, 0.8, this.exclude);
      if (wall) {
        const top = this.ledgeTop(pl.pos, dir, 2.4);
        if (top) {
          this.startMantle(top, 0.75);
          return true;
        }
      }
    }
    const depth = w.surface - pl.pos.y;
    const inside = this.game.arena.waterAt(pl.pos.x, pl.pos.z);
    if (!inside || (depth < 1.0 && pl.ch.grounded)) {
      this.swim = null;
      pl.setState('livre');
      return false;
    }
    return true;
  }
}
