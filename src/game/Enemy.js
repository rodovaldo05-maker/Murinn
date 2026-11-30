// Inimigos com IA de estados: patrulha, perseguição, preparo telegrafado, golpe, recuperação.
import { Actor } from './Actor.js';
import { poseDead, poseHurt, poseIdle, poseRun, poseSismico, poseStrike } from '../animation/Poses.js';
import { SKINS } from '../render/NexusRig.js';
import { clamp } from '../core/Rng.js';

const TYPES = {
  bandido: {
    name: 'Bandido da Estrada', body: () => ({ perfil: Math.random() < 0.5 ? 'largo' : 'padrao', roupa: 'bandido', pele: Math.random() < 0.5 ? SKINS.morena : SKINS.clara }), scale: 1, hpMax: 90, ataque: 9, defesa: 2,
    velocidade: 3.6, visao: 13, alcance: 1.9, dano: 11, preparo: 0.55, recuperacao: 0.7, respawn: 9,
    progresso: 6, desafio: 1, arma: 'arma_sabre',
    saque: [['recurso_ervas', 1, 0.6], ['item_pedras_espirituais', 8, 1], ['consumivel_pilula_cura', 1, 0.25]],
  },
  chefe: {
    name: 'Mestre Bandido Lâmina Rubra', body: () => ({ perfil: 'musculoso', roupa: 'mestre', pele: SKINS.morena }), scale: 1.25, hpMax: 650, ataque: 16, defesa: 8,
    velocidade: 3.9, visao: 15, alcance: 2.5, dano: 18, preparo: 0.5, recuperacao: 0.6, respawn: 40,
    progresso: 40, desafio: 1.6, arma: 'arma_lanca', chefe: true,
    saque: [['consumivel_pilula_ruptura', 1, 1], ['item_pedras_espirituais', 80, 1], ['consumivel_elixir', 1, 1]],
  },
};

export class Enemy extends Actor {
  constructor(game, type, spawn) {
    const def = TYPES[type];
    super(game, {
      name: def.name, team: 'inimigo', body: def.body(), scale: def.scale,
      pos: { x: spawn[0], y: 0, z: spawn[1] }, hpMax: def.hpMax, defesa: def.defesa, ataque: def.ataque,
    });
    this.type = type;
    this.def = def;
    this.spawn = spawn;
    this.patrolTarget = null;
    this.attackId = null;
    this.patternIdx = 0;
    this.respawnT = 0;
    this.poise = 30;
    this.rig.setWeapon(def.arma);
    this.yaw = Math.random() * Math.PI * 2;
  }

  get enraged() {
    return this.def.chefe && this.hp < this.hpMax * 0.5;
  }

  update(dt) {
    this.stateT += dt;
    this.animT += dt;
    this.tickStatuses(dt);
    this.poise = Math.min(30, this.poise + 10 * dt);
    const player = this.game.player;
    let vx = 0;
    let vz = 0;
    const dist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    const fromSpawn = Math.hypot(this.spawn[0] - this.pos.x, this.spawn[1] - this.pos.z);
    const spd = this.def.velocidade * this.speedFactor() * (this.enraged ? 1.25 : 1);

    switch (this.state) {
      case 'morto':
        this.respawnT += dt;
        if (this.respawnT >= this.def.respawn) this.respawn();
        break;
      case 'livre': {
        if (player.alive && dist < this.def.visao && fromSpawn < 24) {
          this.setState('perseguir');
          break;
        }
        if (fromSpawn > 3 && (!this.patrolTarget || this.stateT > 6)) this.patrolTarget = { x: this.spawn[0], z: this.spawn[1] };
        if (!this.patrolTarget || this.stateT > 5) {
          this.patrolTarget = { x: this.spawn[0] + (Math.random() - 0.5) * 8, z: this.spawn[1] + (Math.random() - 0.5) * 8 };
          this.stateT = 0;
        }
        const dx = this.patrolTarget.x - this.pos.x;
        const dz = this.patrolTarget.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.5) {
          vx = (dx / d) * spd * 0.4;
          vz = (dz / d) * spd * 0.4;
          this.faceTowards(this.patrolTarget.x, this.patrolTarget.z, dt, 5);
        }
        break;
      }
      case 'perseguir': {
        if (!player.alive || dist > this.def.visao * 1.6 || fromSpawn > 26) {
          this.setState('livre');
          this.patrolTarget = { x: this.spawn[0], z: this.spawn[1] };
          break;
        }
        this.faceTowards(player.pos.x, player.pos.z, dt, 8);
        const reach = this.def.alcance * 0.85;
        if (dist > reach) {
          vx = ((player.pos.x - this.pos.x) / dist) * spd;
          vz = ((player.pos.z - this.pos.z) / dist) * spd;
        } else if (this.stateT > 0.25) {
          this.startWindup();
        }
        break;
      }
      case 'preparar':
        this.faceTowards(player.pos.x, player.pos.z, dt, 4);
        if (this.stateT >= this.windup) this.strike();
        break;
      case 'golpe':
        if (this.pattern === 'corte') {
          this.game.combat.meleeSweep(this, this.attackId, { dano: this.def.dano, alcance: this.def.alcance, arco: 1.8, fonte: 'inimigo' });
        }
        if (this.stateT >= 0.15) {
          this.game.combat.hits.release(this.attackId);
          this.setState('recuperar');
        }
        break;
      case 'recuperar':
        if (this.stateT >= this.def.recuperacao * (this.enraged ? 0.7 : 1)) this.setState('perseguir');
        break;
      case 'atingido':
        // Atordoado (rasteira, pisão, agarrão): fica cambaleando até o efeito passar.
        if (this.statuses.has('atordoamento')) {
          if (Math.random() < 0.15) this.game.vfx.burst({ x: this.pos.x, y: this.pos.y + 2.1 * this.scale, z: this.pos.z }, 0xffe45a, 1, 1.2, { size: 0.09, life: 0.4, grav: 0 });
          break;
        }
        if (this.stateT >= 0.35) this.setState('perseguir');
        break;
      default:
        this.setState('livre');
    }
    // Não entram no lago: param na margem.
    if ((vx || vz) && this.game.arena.waterAt(this.pos.x + vx * 0.4, this.pos.z + vz * 0.4)) {
      vx = 0;
      vz = 0;
    }
    this.speedNow = this.physicsMove(dt, vx, vz);
    this.runPhase += this.speedNow * dt * 2.6;
  }

  startWindup() {
    // O chefe alterna corte e golpe sísmico (área com aviso no chão).
    this.pattern = this.def.chefe && this.patternIdx % 3 === 2 ? 'sismico' : 'corte';
    this.patternIdx++;
    this.windup = this.pattern === 'sismico' ? 1.0 : this.def.preparo * (this.enraged ? 0.75 : 1);
    // Varia o golpe: cortes horizontais, revés, de baixo para cima e de cima para baixo.
    const golpes = ['horizontal', 'reverso', 'descendente', 'ascendente'];
    this.golpe = this.pattern === 'sismico' ? 'descendente' : golpes[Math.floor(Math.random() * golpes.length)];
    this.setState('preparar');
    if (this.pattern === 'sismico') {
      this.game.vfx.ring(this.pos, 4.5, 0xff2a2a, this.windup, { fill: true });
      this.game.vfx.ring(this.pos, 4.5, 0xff5a3a, this.windup);
    }
  }

  strike() {
    this.attackId = this.game.combat.hits.newAttack();
    this.setState('golpe');
    if (this.pattern === 'sismico') {
      this.game.combat.areaHit(this, this.attackId, this.pos, 4.5, this.def.dano * 1.6, { fonte: 'inimigo', knock: 9 });
      this.game.vfx.burst({ x: this.pos.x, y: 0.3, z: this.pos.z }, 0x8a6a4a, 40, 7, { size: 0.25, life: 0.8 });
      this.game.cameraRig.shake = 0.4;
    } else {
      const plano = { horizontal: [-0.15, -1], reverso: [0.25, 1], ascendente: [1.2, 1], descendente: [-1.37, 1] }[this.golpe] ?? [0, 1];
      this.game.vfx.slashArc({ x: this.pos.x, y: this.pos.y + 1.15 * this.scale, z: this.pos.z }, this.yaw, {
        raio: this.def.alcance, arco: 2.2, inclinacao: plano[0], sentido: plano[1], cor: 0xff9a7a,
      });
    }
  }

  onHit(attacker, dano) {
    if (this.state === 'morto') return;
    let a = Math.atan2(attacker.pos.x - this.pos.x, attacker.pos.z - this.pos.z) - this.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    this.hurtSide = Math.sign(Math.sin(a));
    this.poise -= dano;
    const posturaQuebrada = this.poise <= 0;
    if (posturaQuebrada) this.poise = 30;
    // O chefe só cambaleia com a postura quebrada; bandidos resistem apenas durante o preparo.
    const resiste = this.def.chefe ? !posturaQuebrada : this.state === 'preparar' && !posturaQuebrada;
    if (!resiste || (this.statuses.has('atordoamento') && !this.def.chefe)) this.setState('atingido');
  }

  renderSync(alpha, dt) {
    super.renderSync(alpha, dt);
    if (this.state === 'preparar' && this.pattern !== 'sismico') {
      this.rig.flash(0xaa1111, Math.floor(this.stateT * 12) % 2 === 0);
    }
  }

  die() {
    super.die();
    this.respawnT = 0;
    this.game.onEnemyKilled(this);
  }

  respawn() {
    this.alive = true;
    this.hp = this.hpMax;
    this.statuses.clear();
    this.game.physics.teleportCharacter(this.ch, this.spawn[0], 0.2, this.spawn[1]);
    this.pos.set(this.spawn[0], 0.2, this.spawn[1]);
    this.prevPos.copy(this.pos);
    this.setState('livre');
  }

  animate(dt) {
    let pose;
    switch (this.state) {
      case 'morto': pose = poseDead(this.respawnT); break;
      case 'atingido': pose = poseHurt(this.stateT / 0.35, this.hurtSide ?? 0); break;
      case 'preparar':
        pose = this.pattern === 'sismico' ? poseSismico('preparo', clamp(this.stateT / this.windup, 0, 1))
          : poseStrike(this.golpe ?? 'horizontal', 'preparo', clamp(this.stateT / this.windup, 0, 1));
        break;
      case 'golpe':
        pose = this.pattern === 'sismico' ? poseSismico('impacto', clamp(this.stateT / 0.15, 0, 1))
          : poseStrike(this.golpe ?? 'horizontal', 'ativo', clamp(this.stateT / 0.15, 0, 1));
        break;
      case 'recuperar':
        if (this.pattern === 'sismico') {
          pose = poseSismico('impacto', 1 - clamp(this.stateT / this.def.recuperacao, 0, 1) * 0.6);
          break;
        }
        pose = poseStrike(this.golpe ?? 'horizontal', 'recuperacao', clamp(this.stateT / this.def.recuperacao, 0, 1)); break;
      default:
        pose = (this.speedNow ?? 0) > 0.4 ? poseRun(this.runPhase, clamp((this.speedNow - 1) / 4, 0, 1), true) : poseIdle(this.animT, true);
    }
    const speed = { golpe: 36, preparar: 20, atingido: 28, morto: 10 }[this.state] ?? 14;
    this.rig.apply(pose, dt, speed);
  }
}
