// Jogador: locomoção, combo de espada, defesa, esquiva, técnicas, meditação, fôlego e Qi.
import { Actor } from './Actor.js';
import { VoidStep } from './VoidStep.js';
import { Traversal } from './Traversal.js';
import { Training } from './Training.js';
import { BESTA } from './Beast.js';
import recipes from '../data/recipes.json';
import { RECEITAS, cancelar, concluir, iniciar } from '../inventory/Crafting.js';
import { CAPACITY, ITEMS, addItem } from '../inventory/Inventory.js';
import { gainProgress } from '../cultivation/Cultivation.js';
import { botoesDaPostura, classeArma, comboAtual, conjuntoAtual, estiloDoConjunto } from './Loadout.js';
import { fistStylePose, poseAparoPunho, poseGuardaArma, poseInvestida, poseRajada, poseSeloDisparo, poseSeloGuarda, poseSeloTecnica, poseTecnica } from '../animation/StylePoses.js';
import { NexusRig, SKINS } from '../render/NexusRig.js';
import { poseMontado, poseAparo, poseChuteTornado, poseCorteQi, poseEstocadaRelampago, poseGiroLamina, poseLevantar, posePeleBronze, poseSacar, poseUsarItem, poseColherErvas, poseMartelar, poseMachadar, poseMexer, attackPulse, blendPose, ease, fistPose, poseKick, poseClimb, poseMantle, poseSwim, poseTread, poseJumpStart, poseLand, poseMonkBlock, poseMonkGuard, poseMonkPalm, posePunch, poseUppercut, poseAir, poseCast, poseDash, poseDead, poseDefend, poseHurt, poseIdle, poseMeditate, poseRun, poseStrike } from '../animation/Poses.js';
import skills from '../data/skills.json';
import { derivedStats } from '../cultivation/Cultivation.js';
import { equipmentBonus } from '../inventory/Inventory.js';
import { bonusTreino } from './TrainingPaths.js';
import { clamp } from '../core/Rng.js';

const WALK = 4.2;
const SPRINT = 7.2;
const JUMP = 8.2;

function addItemSafe(inv, id, qtd) {
  const novo = !inv.pilhas.some((p) => p.id === id);
  if (novo && inv.pilhas.length >= CAPACITY) return false;
  return addItem(inv, id, qtd);
}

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
    this.training = new Training(this);
    this.recalcStats();
    this.hp = this.stats.vidaMax;
    this.qi = this.stats.qiMax;
  }

  recalcStats() {
    const base = derivedStats(this.game.state.cultivo);
    const bonus = equipmentBonus(this.game.state.inventario);
    const tr = bonusTreino(this.game.state.treino);
    this.stats = {
      ...base,
      ataque: base.ataque + bonus.ataque + tr.ataque,
      defesa: base.defesa + bonus.defesa + tr.defesa,
      qiMax: base.qiMax + bonus.qiMax + tr.qiMax,
      agilidade: base.agilidade + bonus.agilidade + tr.agilidade,
      vidaMax: base.vidaMax + tr.vidaMax,
      folegoMax: base.folegoMax + tr.folegoMax,
      regenQi: 2 + tr.regenQi,
      alcance: bonus.alcance,
    };
    this.danoTecnica = tr.danoTecnica;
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
    this.weaponInHand = undefined; // reaplica mão/costas no corpo novo
  }

  /** Postura atual: 'arma' (segurando a arma equipada), 'punhos', 'selo' ou 'nada'. */
  get postura() {
    const p = this.game.state.postura;
    return p === 'arma' && !this.game.state.inventario.equipado.arma ? 'nada' : p;
  }

  get armed() {
    return this.postura === 'arma';
  }

  /** Classe da arma em punho (espada, sabre, lança). */
  get classeArma() {
    return classeArma(this.game.state.inventario.equipado.arma);
  }

  /** Estado com a postura efetiva (para Loadout). */
  get loadoutState() {
    return { ...this.game.state, postura: this.postura };
  }

  /** Botões ao redor do ataque para a postura atual. */
  get botoes() {
    return botoesDaPostura(this.loadoutState);
  }

  /** Troca de postura com a animação de sacar/guardar a arma. */
  setPostura(p) {
    if (p === 'arma' && !this.game.state.inventario.equipado.arma) {
      this.game.toast('Nenhuma arma equipada');
      return;
    }
    if (this.game.state.postura === p) return;
    const sacando = p === 'arma' || this.game.state.postura === 'arma';
    this.game.state.postura = p;
    this.comboWindow = 0;
    if (sacando && !this.busy && this.state !== 'meditando') {
      this.setState('sacar');
      this.game.audio.play('golpe');
    }
    const c = conjuntoAtual({ ...this.game.state, postura: p });
    this.game.toast(c ? estiloDoConjunto(c).nome : 'Mãos livres');
  }

  /** Botão de guardar/sacar: alterna entre a arma e as mãos livres. */
  toggleSacar() {
    this.setPostura(this.postura === 'arma' ? 'nada' : 'arma');
  }

  /** Arma na mão só quando pode lutar com ela; no resto, vai para as costas. */
  /** Objeto na mão conforme a ação (ferramenta de coleta/ofício, item em uso). */
  syncProps() {
    let r = null;
    if (this.state === 'coletando') r = { minerio: 'picareta', madeira: 'machado' }[this.task?.node.coleta] ?? null;
    else if (this.state === 'fabricando') r = this.task?.estacao === 'forja' ? 'martelo' : 'concha';
    this.rig.setProp('R', r);
    const l = this.state === 'usandoItem' && this.itemUse && !(this.itemUse.feito) ? this.itemUse.prop : null;
    this.rig.setProp('L', l);
  }

  syncWeaponHolster() {
    // Na bainha durante as ações que ocupam as mãos; ao sacar, chega à mão na metade do gesto.
    const naMao = this.armed && !['nadando', 'escalada', 'manto', 'meditando', 'coletando', 'fabricando', 'treinando', 'montado'].includes(this.state)
      && !(this.state === 'sacar' && this.stateT < 0.2);
    if (this.weaponInHand !== naMao) {
      this.weaponInHand = naMao;
      this.rig.holster?.(!naMao);
    }
  }

  get busy() {
    return ['ataque', 'esquiva', 'tecnica', 'atingido', 'morto', 'vazio', 'escalada', 'manto', 'nadando', 'investida', 'sacar', 'coletando', 'fabricando', 'usandoItem', 'aparo', 'bronze', 'renascendo'].includes(this.state);
  }

  update(dt, input, cam) {
    this.stateT += dt;
    this.animT += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.parryT = Math.max(0, (this.parryT ?? 0) - dt);
    this.shieldT = Math.max(0, (this.shieldT ?? 0) - dt);
    if (this.regen?.t > 0) {
      this.regen.t -= dt;
      this.hp = Math.min(this.hpMax, this.hp + this.regen.rate * dt);
    }
    this.syncWeaponHolster();
    this.syncProps();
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
      if (this.task) this.interruptTask();
      if (this.mounted) this.dismount(true);
      this.traversal.climb = null;
      this.traversal.mantle = null;
      this.traversal.swim = null;
      this.physicsMove(dt, 0, 0);
      return;
    }

    // Passo do Vazio: o VoidStep controla posição e pose; só a própria técnica (descer) e pílulas valem.
    if (this.state === 'vazio' && this.voidStep) {
      const b = this.botoes;
      for (let i = 1; i <= 4; i++) {
        const slot = b.slots[i - 1];
        if (input.consume(`hab${i}`) && (slot?.tecnica === 'passo_vazio' || slot?.acao?.tecnica === 'passo_vazio')) this.voidStep.requestLand();
      }
      this.useHotbarInputs(input, true);
      const dir = mag > 0.15 ? { x: wx / mag, z: wz / mag } : { x: 0, z: 0 };
      this.speedNow = 0;
      if (!this.voidStep.update(dt, dir, input)) {
        this.voidStep = null;
        this.vy = 0;
        this.setState('livre');
      }
      return;
    }

    if (this.state === 'montado') {
      this.updateMounted(dt, input, wx, wz, mag);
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
      this.useHotbarInputs(input, true);
      this.traversal.updateSwim(dt, wx, wz, mag, input);
      return;
    }
    if (this.state !== 'vazio' && this.traversal.checkWater()) return;
    // Exercício em andamento: o Training conta as repetições; mover-se ou agir encerra.
    // Coleta e fabricação: canalizadas; mover-se, agir ou ser atingido interrompe.
    if (this.state === 'coletando' || this.state === 'fabricando') {
      this.updateTask(dt, input, mag);
      this.speedNow = 0;
      this.physicsMove(dt, 0, 0);
      return;
    }
    if (this.state === 'treinando') {
      this.training.update(dt, input, mag);
      this.speedNow = 0;
      this.physicsMove(dt, 0, 0);
      return;
    }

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
    const botoes = this.botoes;
    if (input.consume('sacar')) this.toggleSacar();
    this.useHotbarInputs(input, false);
    // Toque durante o preparo/impacto do golpe: guarda para encadear o próximo do combo.
    if (this.state === 'ataque' && this.attack && this.attack.phase !== 'recuperacao' && input.consume('atacar')) this.attack.queued = true;
    if (!this.busy || this.canCancel()) {
      if (input.consume('esquivar')) {
        // Técnica de esquiva equipada (ex.: Estocada Relâmpago) substitui a esquiva comum.
        if (botoes.esquiva) this.tryCast(botoes.esquiva, { wx, wz, mag });
        else this.startDash(wx, wz, mag);
      } else if (input.consume('atacar')) this.startAttack();
      else {
        for (let i = 1; i <= 4; i++) {
          if (input.consume(`hab${i}`)) {
            this.useSlot(botoes.slots[i - 1]);
            break;
          }
        }
      }
    }
    // Técnica de defesa equipada: dispara ao apertar Defender (aparo ou escudo).
    if (botoes.defesa && input.consume('defender')) this.tryDefenseTechnique(botoes.defesa);

    const defending = input.isHeld('defender') && !this.busy && this.ch.grounded && !this.defenseUsedThisPress;
    if (!input.isHeld('defender')) this.defenseUsedThisPress = false;
    if (defending && this.state !== 'defesa') this.setState('defesa');
    if (!defending && this.state === 'defesa') this.setState('livre');

    let speed = 0;
    let vx = 0;
    let vz = 0;
    switch (this.state) {
      case 'ataque': this.updateAttack(dt, wx, wz, mag); break;
      case 'tecnica': this.updateCast(dt); break;
      case 'sacar':
        if (this.stateT >= 0.45) this.setState('livre');
        break;
      case 'usandoItem': this.updateItemUse(); break;
      case 'aparo':
        if (this.stateT >= Math.max(0.35, (skills.tecnicas[this.parryTech]?.janela ?? 0.35) + 0.15)) this.setState('livre');
        break;
      case 'bronze':
        if (this.stateT >= 0.55) this.setState('livre');
        break;
      case 'renascendo':
        if (this.stateT >= 1.1) this.setState('livre');
        break;
      case 'investida': {
        const d = this.lunge;
        vx = d.x * d.speed;
        vz = d.z * d.speed;
        if (d.dano > 0) this.game.combat.meleeSweep(this, d.attackId, { dano: d.dano, alcance: d.s?.estilo === 'lanca' ? 2.6 : 1.7, arco: 2.6, fonte: d.id, knock: d.s?.empurrao ?? 2.5 });
        const corRastro = d.s?.elemento === 'fisico' ? 0xf4efe4 : parseInt((d.s?.cor ?? '#ffe45a').slice(1), 16);
        if (Math.random() < 0.6) this.game.vfx.burst(this.center, corRastro, 2, 1.5, { size: 0.1, life: 0.25, grav: 0 });
        if (this.stateT >= d.duracao) {
          this.game.combat.hits.release(d.attackId);
          // Investida com impacto final (Corte Parte-Montanha): golpe em área onde aterrissa.
          const imp = d.s?.impacto;
          if (imp) {
            const g = this.game;
            const c = { x: this.pos.x + Math.sin(this.yaw) * imp.distancia, y: this.pos.y, z: this.pos.z + Math.cos(this.yaw) * imp.distancia };
            const id = g.combat.hits.newAttack();
            g.combat.areaHit(this, id, c, imp.raio, imp.dano, { fonte: d.id, knock: 6, estado: d.s.estado, cor: 0xffe1a8 });
            g.combat.hits.release(id);
            g.vfx.ring(c, imp.raio, 0xffe1a8, 0.4, { grow: true });
            g.vfx.burst({ x: c.x, y: c.y + 0.1, z: c.z }, 0xc9b28a, 18, 5, { size: 0.18, life: 0.6, up: 1.5 });
            g.cameraRig.shake = 0.3;
            g.audio.play('impacto');
          }
          this.setState('livre');
        }
        break;
      }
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
    this.training.trackRun(moved, dt);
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
    this.qi = Math.min(this.stats.qiMax, this.qi + this.stats.regenQi * dt);
    this.speedNow = moved;
  }

  canCancel() {
    // Ataque pode ser cancelado em esquiva durante a recuperação.
    return this.state === 'ataque' && this.attack?.phase === 'recuperacao';
  }

  speedFactor() {
    return super.speedFactor() * (this.game.state.pesos ? 0.85 : 1);
  }

  renderSync(alpha, dt) {
    super.renderSync(alpha, dt);
    if (this.state === 'montado') this.rig.root.position.y += 1.05; // na sela
    if (this.shieldT > 0) this.rig.flash(0x4a2a00, true);
    else if (this.parryT > 0) this.rig.flash(0x1f3a5a, true);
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
    const COMBO = comboAtual(this.loadoutState);
    // Continua o combo se ainda está atacando (toque na recuperação) ou logo depois de terminar.
    const continuando = this.state === 'ataque' || this.comboWindow > 0;
    const idx = continuando && this.comboLen === COMBO.length ? (this.comboIdx + 1) % COMBO.length : 0;
    this.comboLen = COMBO.length;
    // Disparos de Ki gastam um pouco de Qi; sem Qi, o selo não dispara.
    if (COMBO[idx].custoQi) {
      if (this.qi < COMBO[idx].custoQi) {
        this.game.toast('Qi insuficiente');
        return;
      }
      this.qi -= COMBO[idx].custoQi;
    }
    this.comboWindow = 0;
    this.comboIdx = idx;
    const lock = this.game.cameraRig.lockTarget ?? this.game.autoTarget(4);
    if (lock) this.yaw = Math.atan2(lock.x - this.pos.x, lock.z - this.pos.z);
    this.attack = { idx, data: COMBO[idx], phase: 'preparo', t: 0, attackId: null, queued: false };
    this.setState('ataque');
  }

  /** Rastro, som e passo de cada golpe (espada: plano do corte; punhos: rastro curto no membro). */
  strikeEffects(d) {
    const g = this.game;
    const v = d.vfx;
    if (d.projetil) {
      // Selo: a palma dispara uma esfera de Ki.
      const pr = d.projetil;
      const fwd = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
      const lado = d.golpe === 'selo_e' ? -1 : d.golpe === 'selo_d' ? 1 : 0;
      const origin = { x: this.pos.x + fwd.x * 0.7 + fwd.z * 0.18 * lado, y: this.pos.y + 1.25, z: this.pos.z + fwd.z * 0.7 - fwd.x * 0.18 * lado };
      g.combat.spawnProjectile(this, origin, fwd, { ...pr, fonte: `golpe_${d.golpe}` }, parseInt(pr.cor.slice(1), 16), pr.forma);
      g.vfx.burst(origin, parseInt(pr.cor.slice(1), 16), 6, 2, { size: 0.08, life: 0.25, grav: 0 });
      g.audio.play('tecnica');
      return;
    }
    if (d.tremor) {
      g.vfx.ring(this.pos, d.alcance, 0xc9b28a, 0.35, { grow: true });
      g.vfx.burst({ x: this.pos.x, y: this.pos.y + 0.1, z: this.pos.z }, 0xc9b28a, 10, 3, { size: 0.15, life: 0.45, up: 1 });
      g.cameraRig.shake = 0.15;
    }
    if (this.armed) {
      g.vfx.slashArc({ x: this.pos.x, y: this.pos.y + (v?.altura ?? 1.15), z: this.pos.z }, this.yaw, {
        raio: d.alcance + this.stats.alcance, arco: v?.arco ?? 2.2, inclinacao: v?.inclinacao ?? 0, sentido: v?.sentido ?? 1, cor: 0xe8f6ff,
      });
      const passo = d.passo ?? (d.golpe === 'estocada' ? 5 : d.golpe === 'descendente' ? 4 : 3);
      this.push.x += Math.sin(this.yaw) * passo;
      this.push.z += Math.cos(this.yaw) * passo;
    } else {
      // Golpes físicos: rastro branco curto no membro (sem cor de Qi).
      const chute = d.golpe.startsWith('chute') || d.golpe === 'rasteira';
      const ALT = { chute_baixo: 0.55, rasteira: 0.25, chute_alto: 1.45, chute_giratorio: 1.2, chute_frontal: 0.95, gancho: 1.3, joelhada: 0.9, pisao: 0.2, cotovelada_desc: 1.3 };
      const altura = ALT[d.golpe] ?? 1.25;
      const inclinacao = d.golpe === 'gancho' ? 1.2 : d.golpe === 'chute_alto' ? 0.15 : d.golpe === 'cotovelada_desc' ? -1.3 : 0;
      if (d.golpe !== 'pisao' && d.golpe !== 'projecao') {
        g.vfx.slashArc({ x: this.pos.x, y: this.pos.y + altura, z: this.pos.z }, this.yaw, {
          raio: d.alcance, arco: d.arco > 6 ? 6.1 : chute ? 1.6 : 0.7, inclinacao, sentido: d.golpe === 'chute_alto' ? -1 : 1, cor: 0xf4efe4, largura: 0.22, duracao: 0.16,
        });
      }
      const passo = d.passo ?? 2.5;
      this.push.x += Math.sin(this.yaw) * passo;
      this.push.z += Math.cos(this.yaw) * passo;
    }
    g.audio.play('golpe');
  }

  updateAttack(dt, wx, wz, mag) {
    const a = this.attack;
    a.t += dt;
    const d = a.data;
    if (a.phase === 'preparo' && a.t >= d.preparo) {
      a.phase = 'ativo';
      a.t = 0;
      a.attackId = this.game.combat.hits.newAttack();
      this.strikeEffects(d);
    }
    // Golpes giratórios (sabre, lança): o corpo dá uma volta durante o preparo e o impacto.
    if (d.girar && a.phase !== 'recuperacao') this.yaw += (dt * Math.PI * 2) / (d.preparo + d.ativo);
    if (a.phase === 'ativo' && !d.projetil) {
      this.game.combat.meleeSweep(this, a.attackId, {
        dano: d.dano, alcance: d.alcance + (this.armed ? this.stats.alcance : 0), arco: d.arco, fonte: `golpe_${d.golpe}`,
        knock: d.empurrao ?? (d.lancar ? 4 : 2.5), estado: d.estado, arremesso: d.arremesso,
      });
    }
    if (a.phase === 'ativo') {
      if (a.t >= d.ativo) {
        a.phase = 'recuperacao';
        a.t = 0;
        this.game.combat.hits.release(a.attackId);
      }
    }
    if (a.phase === 'recuperacao') {
      // Toque guardado ou botão mantido pressionado: encadeia o próximo golpe do combo.
      if ((a.queued || this.game.input.isHeld('atacar')) && a.t >= d.recuperacao * 0.3) {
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

  /** Usa um botão ao redor do ataque: técnica equipada ou ação básica. */
  useSlot(slot) {
    if (!slot) return;
    if (slot.tecnica) return this.tryCast(slot.tecnica);
    const a = slot.acao;
    if (a.tecnica) return this.tryCast(a.tecnica);
    if (a.acao === 'meditar') return this.toggleMeditation();
    if (a.acao === 'correr') {
      this.sprinting = !this.sprinting;
      return this.game.toast(this.sprinting ? 'Correndo' : 'Andando');
    }
    if (a.acao === 'sacar') return this.toggleSacar();
    if (a.acao === 'treinar') {
      if (this.state === 'treinando') return this.training.stop();
      return this.game.ui.toggleTrainingChooser();
    }
  }

  /** Teclas/botões da barra de itens (item1..item8 = página atual). */
  useHotbarInputs(input, soConsumiveis) {
    for (let i = 1; i <= 8; i++) {
      if (input.consume(`item${i}`)) this.game.useHotbar(this.game.ui.hotbarPage * 8 + i - 1, soConsumiveis);
    }
  }

  /** Gesto de cada item: tipo de animação, objeto na mão esquerda, instante do efeito e duração. */
  static GESTOS = {
    consumivel_pilula_cura: ['pilula', 'pilula', 0.4, 0.6],
    consumivel_pilula_qi: ['pilula', 'pilula_qi', 0.4, 0.6],
    consumivel_pilula_ruptura: ['pilula', 'pilula_ruptura', 0.4, 0.6],
    consumivel_elixir: ['beber', 'frasco', 0.5, 0.85],
    consumivel_antidoto: ['beber', 'frasco', 0.5, 0.85],
    consumivel_alimento: ['comer', 'pao', 0.6, 0.95],
    talisma_fogo: ['arremesso', 'talisma_fogo', 0.55, 0.65],
    talisma_cura: ['talisma', 'talisma_cura', 0.45, 0.7],
    talisma_protecao: ['talisma', 'talisma_protecao', 0.45, 0.7],
  };

  /** Começa o gesto de usar um item; devolve false se o efeito deve ser imediato. */
  startUseItem(id) {
    if (!['livre', 'defesa'].includes(this.state) || !this.ch.grounded) return false;
    const g = Player.GESTOS[id] ?? ['pilula', 'pilula', 0.4, 0.6];
    if (g[0] === 'arremesso') {
      const alvo = this.game.cameraRig.lockTarget ?? this.game.autoTarget(14);
      if (alvo) this.yaw = Math.atan2(alvo.x - this.pos.x, alvo.z - this.pos.z);
    }
    this.itemUse = { id, tipo: g[0], prop: g[1], evento: g[2], dur: g[3], feito: false };
    this.setState('usandoItem');
    return true;
  }

  updateItemUse() {
    const u = this.itemUse;
    const k = this.stateT / u.dur;
    if (!u.feito && k >= u.evento) {
      u.feito = true;
      this.game.applyItem(u.id);
      if (u.tipo !== 'arremesso') this.rig.setProp('L', null); // consumido
    }
    if (u.tipo === 'arremesso' && u.feito) this.rig.setProp('L', null);
    if (k >= 1) {
      this.itemUse = null;
      this.setState('livre');
    }
  }

  /** Defesa substituída por técnica: aparo (janela de reflexo) ou escudo (pele de bronze). */
  tryDefenseTechnique(id) {
    const s = skills.tecnicas[id];
    if ((this.cooldowns[id] ?? 0) > 0 || this.busy) return;
    if (this.qi < s.custoQi) {
      this.game.toast('Qi insuficiente');
      return;
    }
    this.qi -= s.custoQi;
    this.cooldowns[id] = s.recarga;
    if (s.tipo === 'aparo') {
      this.parryAnim = s.anim ?? 'aparo';
      this.parryT = s.janela;
      this.parryTech = id;
      this.setState('aparo');
      this.game.vfx.burst(this.center, 0xbfe6ff, 10, 2, { size: 0.1, life: 0.3, grav: 0 });
      this.game.audio.play('bloqueio');
    } else if (s.tipo === 'escudo') {
      this.shieldAnim = s.anim ?? null;
      this.applyShield(s.duracao, s.reducao, parseInt((s.cor ?? '#d8a24a').slice(1), 16));
      this.defenseUsedThisPress = true;
      this.setState('bronze');
      this.game.toast(s.nome);
    }
  }

  applyShield(duracao, reducao, cor) {
    this.shieldT = duracao;
    this.shieldRed = reducao;
    this.game.vfx.ring(this.pos, 1.2, cor, 0.5);
    for (let k = 0; k < 4; k++) this.game.vfx.rise(this.pos, cor, 0.7, 4);
    this.game.audio.play('tecnica');
  }

  /** Aparo bem-sucedido: anula o golpe e contra-ataca. */
  onParry(attacker) {
    const s = skills.tecnicas[this.parryTech];
    this.parryT = 0;
    this.game.toast('Aparo perfeito!');
    this.game.vfx.burst(this.center, 0xffffff, 18, 5, { size: 0.12, life: 0.35 });
    this.game.audio.play('bloqueio');
    this.yaw = Math.atan2(attacker.pos.x - this.pos.x, attacker.pos.z - this.pos.z);
    const id = this.game.combat.hits.newAttack();
    this.game.combat.hits.tryHit(id, attacker.id);
    this.game.combat.applyHit(this, attacker, s.dano, { fonte: this.parryTech, knock: 4 });
    this.game.combat.hits.release(id);
    if (attacker.setState && attacker.alive) attacker.setState('atingido');
  }

  tryCast(skillId, ctx = null) {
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
    if (s.tipo === 'investida') {
      // Investida: atravessa os inimigos à frente com quadros de invencibilidade.
      let dx = Math.sin(this.yaw);
      let dz = Math.cos(this.yaw);
      if (ctx && ctx.mag > 0.2) {
        dx = ctx.wx / ctx.mag;
        dz = ctx.wz / ctx.mag;
        if (!lock) this.yaw = Math.atan2(dx, dz);
      }
      if (lock) {
        dx = Math.sin(this.yaw);
        dz = Math.cos(this.yaw);
      }
      this.lunge = { x: dx, z: dz, speed: s.distancia / s.duracao, duracao: s.duracao, dano: s.dano, id: skillId, s, attackId: this.game.combat.hits.newAttack() };
      this.invuln = s.duracao + 0.05;
      this.setState('investida');
      const cor = parseInt((s.cor ?? '#ffe45a').slice(1), 16);
      if (s.elemento === 'fisico') this.game.vfx.burst({ x: this.pos.x, y: this.pos.y + 0.15, z: this.pos.z }, 0xc9b28a, 10, 3, { size: 0.15, life: 0.4 });
      else this.game.vfx.slash({ x: this.pos.x, y: this.pos.y + 1.1, z: this.pos.z }, this.yaw, cor, 0.6, 2.5, 0);
      this.game.audio.play('tecnica');
      return;
    }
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

  updateCast(dt) {
    const c = this.cast;
    const d = c.data;
    // Giro: o corpo dá uma volta completa até liberar o golpe circular.
    if (d.giro && this.stateT <= d.preparo + 0.12) this.yaw += (dt * Math.PI * 2) / (d.preparo + 0.12);
    // Tornado de Lâminas: o corpo gira sem parar enquanto os golpes saem.
    if (d.circular) this.yaw += dt * Math.PI * 2 / Math.max(0.2, d.intervalo * 1.6);
    if (!c.released && this.stateT >= d.preparo) {
      c.released = true;
      if (d.tipo !== 'rajada') this.game.combat.releaseSkill(this, c.id);
    }
    // Rajada: vários golpes curtos, cada um é um ataque distinto (dano uma vez por alvo por golpe).
    if (d.tipo === 'rajada' && c.released) {
      c.golpes ??= 0;
      const due = Math.floor((this.stateT - d.preparo) / d.intervalo) + 1;
      while (c.golpes < Math.min(due, d.golpes)) {
        c.golpes++;
        const id = this.game.combat.hits.newAttack();
        this.game.combat.meleeSweep(this, id, { dano: d.dano * (c.golpes === d.golpes ? 2 : 1), alcance: d.alcance, arco: d.circular ? 6.3 : 1.8, fonte: c.id });
        this.game.combat.hits.release(id);
        const cor = parseInt((d.cor ?? '#ffd27a').slice(1), 16);
        if (d.circular) this.game.vfx.slash({ x: this.pos.x, y: this.pos.y + 1.1, z: this.pos.z }, this.yaw, cor, Math.PI * 2 - 0.1, d.alcance, 0);
        else this.game.vfx.slash({ x: this.pos.x, y: this.pos.y + 1.2, z: this.pos.z }, this.yaw + (c.golpes % 2 ? 0.25 : -0.25), cor, d.anim === 'rajada_punhos' ? 0.5 : 0.25, d.alcance, 0);
        this.game.audio.play('impacto');
      }
    }
    if (this.stateT >= c.data.preparo + c.data.recuperacao) {
      this.setState('livre');
      this.cast = null;
    }
  }

  /** Monta na besta contratada: o colisor dela sai de cena e o discípulo conduz. */
  mount(beast) {
    if (this.busy || !this.ch.grounded) return;
    if (this.postura === 'arma') this.setPostura('nada');
    this.mounted = beast;
    beast.montada = true;
    beast.ch.collider.setEnabled(false);
    this.physicsMoveTo(beast.pos);
    this.yaw = beast.yaw;
    this.sprinting = false;
    this.setState('montado');
    this.game.toast('Montado: Correr galopa · Pular salta · Interagir desmonta');
  }

  dismount(silencioso = false) {
    const b = this.mounted;
    if (!b) return;
    this.mounted = null;
    b.montada = false;
    b.ch.collider.setEnabled(true);
    // A besta fica ao lado; o discípulo desce à esquerda.
    const lx = this.pos.x - Math.cos(this.yaw) * 1.2;
    const lz = this.pos.z + Math.sin(this.yaw) * 1.2;
    b.teleport(this.pos.x, this.pos.z);
    this.physicsMoveTo({ x: lx, y: this.pos.y, z: lz });
    if (this.state === 'montado') this.setState('livre');
    if (!silencioso) this.game.audio.play('golpe');
  }

  physicsMoveTo(p) {
    this.game.physics.teleportCharacter(this.ch, p.x, p.y, p.z);
    this.pos.set(p.x, p.y, p.z);
    this.prevPos.copy(this.pos);
  }

  updateMounted(dt, input, wx, wz, mag) {
    const b = this.mounted;
    if (input.consume('correr')) this.sprinting = !this.sprinting;
    if (input.consume('atacar') || input.consume('esquivar')) this.game.toast('Desmonte para lutar');
    for (let i = 1; i <= 4; i++) input.consume(`hab${i}`);
    this.useHotbarInputs(input, true);
    const v = (this.sprinting ? BESTA.galope : BESTA.velocidade) * mag;
    let vx = 0;
    let vz = 0;
    if (mag > 0.05) {
      vx = (wx / mag) * v;
      vz = (wz / mag) * v;
      this.faceTowards(this.pos.x + wx, this.pos.z + wz, dt, 5);
    }
    if (input.consume('pular') && this.ch.grounded) this.vy = BESTA.salto;
    const moved = this.physicsMove(dt, vx, vz);
    this.speedNow = moved;
    // A besta acompanha o discípulo (posição, direção e passada).
    b.prevPos.copy(b.pos);
    b.prevYaw = b.yaw;
    b.pos.copy(this.pos);
    b.yaw = this.yaw;
    b.speedNow = moved;
    b.fase += moved * dt * 1.9;
    this.rideDist = (this.rideDist ?? 0) + moved * dt;
    if (this.rideDist >= 10) {
      this.rideDist -= 10;
      this.game.questEvent('montaria', 10);
      gainProgress(this.game.state.cultivo, 'besta_montaria', 0.8 * this.game.trainBoost, {}, this.game.time);
    }
    // Água funda: desmonta (a besta não nada).
    const w = this.game.arena.waterAt(this.pos.x, this.pos.z);
    if (w && w.surface - this.pos.y > 0.6) {
      this.dismount(true);
      this.game.toast('A besta não entra na água funda');
    }
  }

  startGather(node) {
    if (this.busy) return;
    if (this.postura === 'arma') this.setPostura('nada');
    this.task = { tipo: 'coleta', node, t: 0, dur: recipes.coleta[node.coleta].duracao };
    this.setState('coletando');
  }

  /** Começa a fabricar numa estação: os insumos saem da mochila agora (reserva). */
  startCraft(id) {
    if (this.busy) return false;
    const r = iniciar(this.game.state.inventario, id);
    if (!r.ok) {
      this.game.toast('Faltam materiais');
      return false;
    }
    if (this.postura === 'arma') this.setPostura('nada');
    this.task = { tipo: 'fabrica', estacao: RECEITAS[id].estacao, pedido: r.pedido, t: 0, dur: r.pedido.duracao };
    this.setState('fabricando');
    return true;
  }

  /** Progresso da tarefa atual (para a barra na HUD). */
  get taskInfo() {
    const t = this.task;
    if (!t || (this.state !== 'coletando' && this.state !== 'fabricando')) return null;
    const nome = t.tipo === 'coleta' ? recipes.coleta[t.node.coleta].nome : ITEMS[RECEITAS[t.pedido.id].produto[0]].nome;
    return { rotulo: t.tipo === 'coleta' ? `Coletando ${nome}` : `Fabricando ${nome}`, k: t.t / t.dur };
  }

  interruptTask(msg) {
    const t = this.task;
    if (!t) return;
    if (t.tipo === 'fabrica') {
      cancelar(this.game.state.inventario, t.pedido);
      this.game.toast(msg ?? 'Fabricação interrompida: materiais devolvidos');
    } else if (msg) this.game.toast(msg);
    this.task = null;
    if (this.state === 'coletando' || this.state === 'fabricando') this.setState('livre');
  }

  updateTask(dt, input, mag) {
    const t = this.task;
    if (mag > 0.3 || input.consume('atacar') || input.consume('pular') || input.consume('esquivar')) {
      this.interruptTask(t.tipo === 'coleta' ? 'Coleta interrompida' : undefined);
      return;
    }
    t.t += dt;
    const g = this.game;
    if (t.tipo === 'fabrica' && Math.random() < 0.3) {
      const c = t.estacao === 'forja' ? 0xff9a3a : 0x9dffb0;
      g.vfx.burst({ x: this.pos.x + Math.sin(this.yaw) * 0.8, y: this.pos.y + 1, z: this.pos.z + Math.cos(this.yaw) * 0.8 }, c, 2, 2, { size: 0.08, life: 0.4, up: 2 });
    }
    if (t.t < t.dur) return;
    const inv = g.state.inventario;
    if (t.tipo === 'coleta') {
      const def = recipes.coleta[t.node.coleta];
      const qtd = def.qtd[0] + Math.floor(g.rng.next() * (def.qtd[1] - def.qtd[0] + 1));
      const ganhos = [];
      if (addItemSafe(inv, def.item, qtd)) ganhos.push(`${ITEMS[def.item].nome} ×${qtd}`);
      if (def.extra && g.rng.next() < def.extra[1] && addItemSafe(inv, def.extra[0], 1)) ganhos.push(`${ITEMS[def.extra[0]].nome} ×1`);
      g.village.harvest(t.node);
      g.toast(ganhos.length ? `+ ${ganhos.join(', ')}` : 'Mochila cheia');
      g.audio.play('item');
      g.questEvent('coletar', qtd);
      gainProgress(g.state.cultivo, `profissao_${def.profissao}`, 1.2 * g.trainBoost, {}, g.time);
    } else {
      const r = concluir(inv, t.pedido);
      if (r.ok) {
        const [item, qtd] = r.produto;
        g.toast(`Pronto: ${ITEMS[item].nome} ×${qtd}`);
        g.audio.play('ruptura');
        g.vfx.burst(this.center, t.estacao === 'forja' ? 0xffd24a : 0x9dff8a, 20, 3, { size: 0.12, life: 0.7, up: 3 });
        g.questEvent(t.estacao);
        gainProgress(g.state.cultivo, `profissao_${t.estacao}`, 2.5 * g.trainBoost, { desafio: 1.1 }, g.time);
      } else g.toast('Mochila cheia: materiais devolvidos');
    }
    g.checkStageChange();
    this.task = null;
    this.setState('livre');
  }

  onHit(attacker, dano) {
    if (this.state === 'coletando' || this.state === 'fabricando') this.interruptTask();
    if (this.state === 'usandoItem' && !this.itemUse?.feito) {
      this.itemUse = null; // o item só é gasto no instante do gesto
      this.rig.setProp('L', null);
    }
    if (this.state === 'meditando') this.setState('livre');
    if (this.state === 'treinando') this.training.stop('Treino interrompido');
    if (!['defesa', 'morto', 'vazio', 'escalada', 'manto', 'nadando', 'investida', 'montado'].includes(this.state) && !(this.shieldT > 0)) {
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
    this.setState('renascendo');
    this.respawnAtSafety();
    for (let k = 0; k < 5; k++) this.game.vfx.rise(this.pos, 0xffe8a0, 0.8, 4);
  }

  animate(dt) {
    let pose;
    let speed = 16;
    const p = this.attack;
    switch (this.state) {
      case 'morto': pose = poseDead(this.stateT); speed = 10; break;
      case 'meditando': pose = poseMeditate(this.animT); speed = 6; break;
      case 'coletando': {
        const tipo = this.task?.node.coleta;
        pose = tipo === 'erva' ? poseColherErvas(this.stateT) : tipo === 'minerio' ? poseMartelar(this.stateT, 0.7, true) : poseMachadar(this.stateT);
        speed = 18;
        break;
      }
      case 'fabricando':
        pose = this.task?.estacao === 'forja' ? poseMartelar(this.stateT, 0.6) : poseMexer(this.stateT);
        speed = 16;
        break;
      case 'treinando':
        pose = this.training.pose();
        speed = this.training.poseSpeed;
        break;
      case 'montado':
        pose = poseMontado(this.animT, clamp((this.speedNow ?? 0) / BESTA.galope, 0, 1), this.mounted?.fase ?? 0);
        speed = 12;
        break;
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
      case 'sacar':
        // Mão ao cabo nas costas e arco até a guarda (sacar) ou o caminho inverso (guardar).
        pose = poseSacar(clamp(this.stateT / 0.45, 0, 1), !this.armed);
        speed = 24;
        break;
      case 'investida':
        pose = poseInvestida(this.lunge?.s?.anim, clamp(this.stateT / (this.lunge?.duracao || 0.24), 0, 1));
        speed = 32;
        break;
      case 'usandoItem':
        pose = poseUsarItem(this.itemUse?.tipo, clamp(this.stateT / (this.itemUse?.dur || 0.6), 0, 1), this.armed);
        speed = 22;
        break;
      case 'aparo':
        pose = this.parryAnim === 'aparo_punho' ? poseAparoPunho(clamp(this.stateT / 0.5, 0, 1)) : poseAparo(clamp(this.stateT / 0.5, 0, 1));
        speed = 30;
        break;
      case 'bronze':
        pose = this.shieldAnim === 'selo' ? poseSeloTecnica('cura', clamp(this.stateT / 0.3, 0, 1), clamp((this.stateT - 0.3) / 0.25, 0, 1))
          : this.shieldAnim === 'roda_haste' ? poseRajada('tornado', 0, (this.stateT * 4) % 1)
            : posePeleBronze(clamp(this.stateT / 0.55, 0, 1));
        speed = 24;
        break;
      case 'renascendo':
        pose = poseLevantar(clamp(this.stateT / 1.1, 0, 1));
        speed = 12;
        break;
      case 'tecnica': {
        const prep = this.cast?.data.preparo || 0.1;
        const k = clamp(this.stateT / prep, 0, 1);
        const r = clamp((this.stateT - prep) / (this.cast?.data.recuperacao || 0.3), 0, 1);
        const d = this.cast?.data;
        if (d?.tipo === 'rajada') {
          // Rajadas: socos alternados, estocadas de espada/lança ou giros de sabre no ritmo dos golpes.
          const local = ((this.stateT - prep) % d.intervalo) / d.intervalo;
          pose = poseRajada(d.anim, this.cast.golpes ?? 0, this.stateT < prep ? 0 : local);
          speed = 36;
          break;
        }
        const total = clamp(this.stateT / (prep + (d?.recuperacao || 0.3)), 0, 1);
        const especial = d?.anim ? poseTecnica(d.anim, d.tipo, k, r, total) : null;
        if (especial) {
          pose = especial;
          speed = 28;
          break;
        }
        if (d?.giro) {
          const total = clamp(this.stateT / (prep + d.recuperacao), 0, 1);
          pose = d.chute ? poseChuteTornado(total) : poseGiroLamina(total);
          speed = 30;
          break;
        }
        if (d?.tipo === 'projetil') {
          pose = poseCorteQi(k, r);
          speed = 28;
          break;
        }
        // Palma Flamejante usa a palma dupla do Monge Dragão.
        pose = this.cast?.data.tipo === 'area_frontal' ? poseMonkPalm(k < 1 ? k * 0.3 : 0.3 + Math.min(1, (this.stateT - prep) / 0.12) * 0.7) : poseCast(this.cast?.data.tipo, k, r);
        speed = 22;
        break;
      }
      case 'ataque': {
        const dur = p.phase === 'preparo' ? p.data.preparo : p.phase === 'ativo' ? p.data.ativo : p.data.recuperacao;
        if (this.armed) pose = poseStrike(p.data.golpe, p.phase, clamp(p.t / dur, 0, 1));
        else if (p.data.projetil) {
          // Selo: a palma avança e volta (pulso centrado no disparo).
          const total = p.phase === 'preparo' ? p.t : p.phase === 'ativo' ? p.data.preparo + p.t : p.data.preparo + p.data.ativo + p.t;
          const e = attackPulse(total, p.data.preparo, (p.data.preparo + p.data.ativo) * 1.8);
          pose = poseSeloDisparo(p.data.golpe === 'selo_e' ? 'e' : 'd', e, p.data.golpe === 'selo_duplo');
        } else {
          // Tempo total do golpe e pulso centrado no início da fase ativa (attackPulse do monge).
          const total = p.phase === 'preparo' ? p.t : p.phase === 'ativo' ? p.data.preparo + p.t : p.data.preparo + p.data.ativo + p.t;
          const e = attackPulse(total, p.data.preparo + p.data.ativo * 0.5, (p.data.preparo + p.data.ativo) * 1.6);
          const k = total / (p.data.preparo + p.data.ativo + p.data.recuperacao);
          pose = fistStylePose(p.data.golpe, e, k) ?? fistPose(p.data.golpe, e, k);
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
          const postura = this.postura;
          pose = postura === 'selo' ? poseSeloGuarda(this.animT)
            : this.armed ? (this.classeArma === 'espada' ? poseIdle(this.animT, true) : poseGuardaArma(this.classeArma, this.animT))
              : nearFight || postura === 'punhos' ? poseMonkGuard() : poseIdle(this.animT, false);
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
