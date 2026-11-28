// Jogador: locomoção, combo de espada, defesa, esquiva, técnicas, meditação, fôlego e Qi.
import { Actor } from './Actor.js';
import { VoidStep } from './VoidStep.js';
import { Traversal } from './Traversal.js';
import { NexusRig, SKINS } from '../render/NexusRig.js';
import { attackPulse, blendPose, ease, poseClimb, poseMantle, poseSwim, poseTread, poseJumpStart, poseLand, poseMonkBlock, poseMonkGuard, poseMonkPalm, posePunch, poseUppercut, poseAir, poseCast, poseDash, poseDead, poseDefend, poseHurt, poseIdle, poseMeditate, poseRun, poseStrike } from '../animation/Poses.js';
import skills from '../data/skills.json';
import { derivedStats } from '../cultivation/Cultivation.js';
import { equipmentBonus } from '../inventory/Inventory.js';
import { clamp } from '../core/Rng.js';

const COMBO_ARMA = skills.ataqueBasico.combo;
const COMBO_MAOS = skills.ataqueDesarmado.combo;
const WALK = 4.2;
const SPRINT = 7.2;
const JUMP = 8.2;

export function playerBody(game) {
  const c = game.state.config;
  return { perfil: c.biotipo ?? 'padrao', roupa: c.traje ?? 'heroi', pele: SKINS[c.pele ?? 'clara'] };
}

export class Player extends Actor {
  constructor(game, pos) {
    super(game, { name: 'Discípulo', team: 'jogador', body: playerBody(game), pos, hpMax: 100 });
    this.qi = 80;
    this.folego = 100;
    this.folegoDelay = 0;
    this.sprinting = false;
    this.cooldowns = {};
    this.itemCooldowns = {};
    this.comboIdx = 0;
    this.comboWindow = 0;
    this.attack = null;
    this.cast = null;
    this.dash = null;
    this.meditateT = 0;
    this.traversal = new Traversal(this);
    this.recalcStats();
    this.hp = this.stats.vidaMax;
    this.qi = this.stats.qiMax;
  }

  recalcStats() {
    const base = derivedStats(this.game.state.cultivo);
    const bonus = equipmentBonus(this.game.state.inventario);
    this.stats = {
      ...base,
      ataque: base.ataque + bonus.ataque,
      defesa: base.defesa + bonus.defesa,
      qiMax: base.qiMax + bonus.qiMax,
      agilidade: base.agilidade + bonus.agilidade,
      alcance: bonus.alcance,
    };
    this.hpMax = this.stats.vidaMax;
    this.hp = Math.min(this.hp, this.hpMax);
    this.qi = Math.min(this.qi ?? 0, this.stats.qiMax);
    this.ataque = this.stats.ataque;
    this.defesa = this.stats.defesa;
    this.rig.setWeapon(this.game.state.inventario.equipado.arma);
  }

  /** Reconstrói o corpo após trocar biotipo, traje ou pele nas configurações. */
  rebuildBody() {
    const scene = this.game.renderer.scene;
    const old = this.rig;
    this.rig = new NexusRig(playerBody(this.game));
    this.rig.root.position.copy(old.root.position);
    this.rig.root.rotation.copy(old.root.rotation);
    scene.remove(old.root);
    old.dispose();
    scene.add(this.rig.root);
    this.rig.setWeapon(this.game.state.inventario.equipado.arma);
  }

  get armed() {
    return !!this.game.state.inventario.equipado.arma;
  }

  get busy() {
    return ['ataque', 'esquiva', 'tecnica', 'atingido', 'morto', 'vazio', 'escalada', 'manto', 'nadando'].includes(this.state);
  }

  update(dt, input, cam) {
    this.stateT += dt;
    this.animT += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.comboWindow = Math.max(0, this.comboWindow - dt);
    for (const k of Object.keys(this.cooldowns)) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    for (const k of Object.keys(this.itemCooldowns)) this.itemCooldowns[k] = Math.max(0, this.itemCooldowns[k] - dt);
    this.tickStatuses(dt);

    const mv = input.moveVector();
    const f = cam.forward();
    // Direção no mundo relativa à câmera (direita = perpendicular da frente).
    let wx = f.x * mv.y - f.z * mv.x;
    let wz = f.z * mv.y + f.x * mv.x;
    const mag = Math.hypot(mv.x, mv.y);

    if (this.state === 'morto') {
      if (this.voidStep) {
        this.voidStep.finish();
        this.voidStep = null;
      }
      this.traversal.climb = null;
      this.traversal.mantle = null;
      this.traversal.swim = null;
      this.physicsMove(dt, 0, 0);
      return;
    }

    // Passo do Vazio: o VoidStep controla posição e pose; só a própria técnica (descer) e pílulas valem.
    if (this.state === 'vazio' && this.voidStep) {
      for (let i = 1; i <= 6; i++) if (input.consume(`tec${i}`) && this.game.state.barra[i - 1] === 'passo_vazio') this.voidStep.requestLand();
      if (input.consume('pocao1')) this.game.useItem('consumivel_pilula_cura');
      if (input.consume('pocao2')) this.game.useItem('consumivel_pilula_qi');
      const dir = mag > 0.15 ? { x: wx / mag, z: wz / mag } : { x: 0, z: 0 };
      this.speedNow = 0;
      if (!this.voidStep.update(dt, dir, input)) {
        this.voidStep = null;
        this.vy = 0;
        this.setState('livre');
      }
      return;
    }

    // Escalada, içar na borda e natação têm controle próprio de posição.
    if (this.state === 'manto') {
      this.speedNow = 0;
      this.traversal.updateMantle(dt);
      return;
    }
    if (this.state === 'escalada') {
      this.speedNow = 0;
      this.traversal.updateClimb(dt, mv, input);
      return;
    }
    if (this.state === 'nadando') {
      if (input.consume('pocao1')) this.game.useItem('consumivel_pilula_cura');
      if (input.consume('pocao2')) this.game.useItem('consumivel_pilula_qi');
      this.traversal.updateSwim(dt, wx, wz, mag, input);
      return;
    }
    if (this.state !== 'vazio' && this.traversal.checkWater()) return;

    if (input.consume('correr')) this.sprinting = !this.sprinting;
    if (input.consume('meditar')) this.toggleMeditation();

    // Meditação: qualquer movimento ou ação interrompe.
    if (this.state === 'meditando') {
      if (mag > 0.3 || input.consume('atacar') || input.consume('pular') || input.consume('esquivar')) {
        this.setState('livre');
        this.game.toast('Meditação interrompida');
      } else {
        this.meditateT += dt;
        this.game.onMeditate(dt);
        this.qi = Math.min(this.stats.qiMax, this.qi + 12 * dt);
        this.hp = Math.min(this.hpMax, this.hp + 3 * dt);
        this.physicsMove(dt, 0, 0);
        return;
      }
    }

    // Entradas de ação (com buffer de 120 ms do InputRouter).
    if (!this.busy || this.canCancel()) {
      if (input.consume('esquivar')) this.startDash(wx, wz, mag);
      else if (input.consume('atacar')) this.startAttack();
      else {
        for (let i = 1; i <= 6; i++) {
          if (input.consume(`tec${i}`)) {
            this.tryCast(this.game.state.barra[i - 1]);
            break;
          }
        }
      }
    }
    if (input.consume('pocao1')) this.game.useItem('consumivel_pilula_cura');
    if (input.consume('pocao2')) this.game.useItem('consumivel_pilula_qi');

    const defending = input.isHeld('defender') && !this.busy && this.ch.grounded;
    if (defending && this.state !== 'defesa') this.setState('defesa');
    if (!defending && this.state === 'defesa') this.setState('livre');

    let speed = 0;
    let vx = 0;
    let vz = 0;
    switch (this.state) {
      case 'ataque': this.updateAttack(dt, wx, wz, mag); break;
      case 'tecnica': this.updateCast(dt); break;
      case 'esquiva': {
        const d = this.dash;
        const k = 1 - this.stateT / 0.32;
        vx = d.x * 15 * Math.max(0.2, k);
        vz = d.z * 15 * Math.max(0.2, k);
        if (this.stateT >= 0.32) this.setState('livre');
        break;
      }
      case 'atingido':
        if (this.stateT >= 0.3) this.setState('livre');
        break;
      default: {
        const canSprint = this.sprinting && this.folego > 0 && mag > 0.5 && this.state !== 'defesa';
        speed = (this.state === 'defesa' ? WALK * 0.35 : canSprint ? SPRINT : WALK) * mag * this.speedFactor();
        speed *= 1 + (this.stats.agilidade - 10) * 0.01;
        if (canSprint) this.spendFolego(18 * dt);
        if (mag > 0.05) {
          wx /= mag;
          wz /= mag;
          vx = wx * speed;
          vz = wz * speed;
          if (this.state !== 'defesa') this.faceTowards(this.pos.x + wx, this.pos.z + wz, dt);
        }
        if (cam.lockTarget && this.state === 'defesa') this.faceTowards(cam.lockTarget.x, cam.lockTarget.z, dt);
        if (this.state !== 'defesa' && input.consume('pular') && !this.traversal.tryStartFromJump() && this.ch.grounded) {
          this.vy = JUMP;
          this.jumpT = 0;
          this.game.events.emit('Jump', this.id);
        }
      }
    }

    const vyBefore = this.vy;
    const wasGrounded = this.ch.grounded;
    const moved = this.physicsMove(dt, vx, vz);
    // No ar indo contra uma parede escalável: agarra (ou se iça, se a borda estiver ao alcance).
    if (!this.ch.grounded && this.state === 'livre' && this.vy < 3 && this.traversal.tryGrabInAir(mag)) return;
    // Passadas mais longas na corrida: a fase avança menos por metro.
    this.runPhase += moved * dt * (2.7 - 0.6 * clamp((moved - 1) / 6.2, 0, 1));
    this.jumpT = (this.jumpT ?? 9) + dt;
    this.landT = Math.max(0, (this.landT ?? 0) - dt);
    if (!wasGrounded && this.ch.grounded && vyBefore < -4) {
      // Pouso amortecido proporcional à velocidade de queda.
      this.landT = 0.3;
      this.landForce = clamp(-vyBefore / 16, 0.35, 1);
    }

    // Regeneração natural.
    this.folegoDelay = Math.max(0, this.folegoDelay - dt);
    if (this.folegoDelay === 0 && !(this.sprinting && mag > 0.5)) this.folego = Math.min(this.stats.folegoMax, this.folego + 28 * dt);
    this.qi = Math.min(this.stats.qiMax, this.qi + 2 * dt);
    this.speedNow = moved;
  }

  canCancel() {
    // Ataque pode ser cancelado em esquiva durante a recuperação.
    return this.state === 'ataque' && this.attack?.phase === 'recuperacao';
  }

  spendFolego(v) {
    this.folego = Math.max(0, this.folego - v);
    this.folegoDelay = 0.6;
    if (this.folego === 0) this.sprinting = false;
  }

  toggleMeditation() {
    if (this.state === 'meditando') {
      this.setState('livre');
      return;
    }
    if (this.busy || !this.ch.grounded) return;
    if (this.game.nearestEnemyDistance() < 8) {
      this.game.toast('Inimigos por perto: impossível meditar');
      return;
    }
    this.setState('meditando');
    this.meditateT = 0;
    this.game.toast('Meditando — mova-se para sair');
  }

  startDash(wx, wz, mag) {
    if (this.folego < 20 || !this.ch.grounded) return;
    this.spendFolego(25);
    let dx = wx;
    let dz = wz;
    if (mag < 0.1) {
      dx = -Math.sin(this.yaw);
      dz = -Math.cos(this.yaw);
    } else {
      dx /= mag;
      dz /= mag;
    }
    this.dash = { x: dx, z: dz };
    this.yaw = Math.atan2(dx, dz) + (mag < 0.1 ? Math.PI : 0);
    this.invuln = 0.28; // quadros de invencibilidade
    this.attack = null;
    this.setState('esquiva');
    this.game.vfx.burst({ x: this.pos.x, y: 0.2, z: this.pos.z }, 0xdddddd, 10, 3, { size: 0.15, life: 0.4 });
  }

  startAttack() {
    if (this.state === 'ataque' && this.attack.phase !== 'recuperacao') {
      this.attack.queued = true;
      return;
    }
    const COMBO = this.armed ? COMBO_ARMA : COMBO_MAOS;
    const idx = this.comboWindow > 0 ? (this.comboIdx + 1) % COMBO.length : 0;
    this.comboIdx = idx;
    const lock = this.game.cameraRig.lockTarget ?? this.game.autoTarget(4);
    if (lock) this.yaw = Math.atan2(lock.x - this.pos.x, lock.z - this.pos.z);
    this.attack = { idx, data: COMBO[idx], phase: 'preparo', t: 0, attackId: null, queued: false };
    this.setState('ataque');
  }

  updateAttack(dt, wx, wz, mag) {
    const a = this.attack;
    a.t += dt;
    const d = a.data;
    if (a.phase === 'preparo' && a.t >= d.preparo) {
      a.phase = 'ativo';
      a.t = 0;
      a.attackId = this.game.combat.hits.newAttack();
      const golpe = d.golpe;
      if (!this.armed) {
        // Golpe de mão: rastro curto dourado na altura do punho (estilo Monge Dragão).
        this.game.vfx.slash({ x: this.pos.x, y: this.pos.y + 1.25, z: this.pos.z }, this.yaw, 0xffd27a, 0.6, d.alcance, golpe === 'gancho' ? 1.2 : 0);
        this.game.audio.play('golpe');
        this.push.x += Math.sin(this.yaw) * 2.5;
        this.push.z += Math.cos(this.yaw) * 2.5;
      }
      const tilt = golpe === 'estocada' ? 0 : golpe === 'reverso' ? 0.25 : -0.2;
      const arc = golpe === 'estocada' ? 0.7 : 2.4;
      if (this.armed) {
        this.game.vfx.slash({ x: this.pos.x, y: this.pos.y + 1.15, z: this.pos.z }, this.yaw, 0xe8f6ff, arc, d.alcance + this.stats.alcance, tilt);
        this.game.audio.play('golpe');
        // Passo à frente durante o golpe.
        this.push.x += Math.sin(this.yaw) * 3.5;
        this.push.z += Math.cos(this.yaw) * 3.5;
      }
    }
    if (a.phase === 'ativo') {
      this.game.combat.meleeSweep(this, a.attackId, {
        dano: d.dano, alcance: d.alcance + this.stats.alcance, arco: d.arco, fonte: `golpe_${d.golpe}`,
      });
      if (a.t >= d.ativo) {
        a.phase = 'recuperacao';
        a.t = 0;
        this.game.combat.hits.release(a.attackId);
      }
    }
    if (a.phase === 'recuperacao') {
      if (a.queued && a.t >= d.recuperacao * 0.3) {
        this.comboWindow = 1;
        this.startAttack();
        return;
      }
      if (a.t >= d.recuperacao) {
        this.comboWindow = skills.ataqueBasico.janelaCombo;
        this.setState('livre');
        this.attack = null;
      }
    }
  }

  tryCast(skillId) {
    const s = skills.tecnicas[skillId];
    if (!s) return;
    if (s.tipo === 'voo' && this.voidStep) {
      this.voidStep.requestLand();
      return;
    }
    if (this.state === 'vazio') return;
    if ((this.cooldowns[skillId] ?? 0) > 0) return;
    if (s.tipo === 'voo' && !this.ch.grounded) {
      this.game.toast('Toque o solo antes do Passo do Vazio');
      return;
    }
    if (this.qi < s.custoQi) {
      this.game.toast('Qi insuficiente');
      return;
    }
    this.qi -= s.custoQi;
    this.cooldowns[skillId] = s.recarga;
    const lock = this.game.cameraRig.lockTarget ?? this.game.autoTarget(14);
    if (lock && s.tipo !== 'teleporte' && s.tipo !== 'cura') this.yaw = Math.atan2(lock.x - this.pos.x, lock.z - this.pos.z);
    this.attack = null;
    if (s.tipo === 'voo') {
      this.voidStep = new VoidStep(this);
      this.setState('vazio');
      this.game.events.emit('TechniqueStarted', this.id, { skillId });
      return;
    }
    this.cast = { id: skillId, data: s, released: false };
    this.setState('tecnica');
    this.game.events.emit('TechniqueStarted', this.id, { skillId });
  }

  updateCast() {
    const c = this.cast;
    if (!c.released && this.stateT >= c.data.preparo) {
      c.released = true;
      this.game.combat.releaseSkill(this, c.id);
    }
    if (this.stateT >= c.data.preparo + c.data.recuperacao) {
      this.setState('livre');
      this.cast = null;
    }
  }

  onHit(attacker, dano) {
    if (this.state === 'meditando') this.setState('livre');
    if (!['defesa', 'morto', 'vazio', 'escalada', 'manto', 'nadando'].includes(this.state)) {
      this.attack = null;
      this.cast = null;
      this.setState('atingido');
    }
    // Lado do golpe em relação à frente do personagem (para o recuo inclinar para o lado certo).
    let a = Math.atan2(attacker.pos.x - this.pos.x, attacker.pos.z - this.pos.z) - this.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    this.hurtSide = Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.5);
    this.game.cameraRig.shake = Math.min(0.35, 0.08 + dano / 120);
  }

  isBlocking(attacker) {
    if (this.state !== 'defesa' || this.folego <= 0) return false;
    const ang = Math.atan2(attacker.pos.x - this.pos.x, attacker.pos.z - this.pos.z);
    let d = ang - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return Math.abs(d) < 1.1;
  }

  revive() {
    this.alive = true;
    this.hp = this.hpMax;
    this.qi = this.stats.qiMax;
    this.folego = this.stats.folegoMax;
    this.setState('livre');
    this.respawnAtSafety();
  }

  animate(dt) {
    let pose;
    let speed = 16;
    const p = this.attack;
    switch (this.state) {
      case 'morto': pose = poseDead(this.stateT); speed = 10; break;
      case 'meditando': pose = poseMeditate(this.animT); speed = 6; break;
      case 'escalada': {
        const c = this.traversal.climb;
        pose = poseClimb(c?.phase ?? 0, this.animT, c?.side ?? 0);
        speed = 14;
        break;
      }
      case 'manto': {
        const m = this.traversal.mantle;
        pose = poseMantle(m ? m.t / m.duration : 1);
        speed = 20;
        break;
      }
      case 'nadando': {
        const sw = this.traversal.swim;
        const v = this.speedNow ?? 0;
        pose = v > 0.5 ? poseSwim(sw?.phase ?? 0, clamp(v / 3.8, 0, 1), sw?.under ? 1 : 0) : poseTread(this.animT);
        speed = 8;
        break;
      }
      case 'vazio': pose = this.voidStep ? this.voidStep.pose() : poseIdle(this.animT, this.armed); speed = 18; break;
      case 'defesa': pose = this.armed ? poseDefend(this.animT) : poseMonkBlock(); speed = 22; break;
      case 'esquiva': pose = poseDash(this.stateT); speed = 24; break;
      case 'atingido': pose = poseHurt(this.stateT / 0.3, this.hurtSide ?? 0); speed = 28; break;
      case 'tecnica': {
        const prep = this.cast?.data.preparo || 0.1;
        const k = clamp(this.stateT / prep, 0, 1);
        const r = clamp((this.stateT - prep) / (this.cast?.data.recuperacao || 0.3), 0, 1);
        // Palma Flamejante usa a palma dupla do Monge Dragão.
        pose = this.cast?.data.tipo === 'area_frontal' ? poseMonkPalm(k < 1 ? k * 0.3 : 0.3 + Math.min(1, (this.stateT - prep) / 0.12) * 0.7) : poseCast(this.cast?.data.tipo, k, r);
        speed = 22;
        break;
      }
      case 'ataque': {
        const dur = p.phase === 'preparo' ? p.data.preparo : p.phase === 'ativo' ? p.data.ativo : p.data.recuperacao;
        if (this.armed) pose = poseStrike(p.data.golpe, p.phase, clamp(p.t / dur, 0, 1));
        else {
          // Tempo total do golpe e pulso centrado no início da fase ativa (attackPulse do monge).
          const total = p.phase === 'preparo' ? p.t : p.phase === 'ativo' ? p.data.preparo + p.t : p.data.preparo + p.data.ativo + p.t;
          const e = attackPulse(total, p.data.preparo + p.data.ativo * 0.5, (p.data.preparo + p.data.ativo) * 1.6);
          pose = p.data.golpe === 'jab' ? posePunch(false, e) : p.data.golpe === 'direto' ? posePunch(true, e, true) : poseUppercut(e);
        }
        speed = p.phase === 'ativo' ? 38 : 24;
        break;
      }
      default: {
        const v = this.speedNow ?? 0;
        if (!this.ch.grounded) {
          pose = this.jumpT < 0.14 ? poseJumpStart(this.jumpT / 0.14) : poseAir(this.vy);
          speed = 14;
        } else if (v > 0.4) {
          pose = poseRun(this.runPhase, clamp((v - 1) / 6.2, 0, 1), this.armed);
        } else {
          const nearFight = this.game.nearestEnemyDistance() < 10;
          pose = this.armed ? poseIdle(this.animT, true) : nearFight ? poseMonkGuard() : poseIdle(this.animT, false);
          speed = 10;
        }
        if (this.landT > 0 && this.ch.grounded) {
          // Amortece o pouso por cima da locomoção.
          const k = this.landT / 0.3;
          pose = blendPose(pose, poseLand(1, this.landForce ?? 0.6), ease.inOut(k) * (v > 0.4 ? 0.5 : 1));
          speed = 24;
        }
      }
    }
    this.rig.apply(pose, dt, speed);
  }
}
