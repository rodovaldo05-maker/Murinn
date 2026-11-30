// Orquestra simulação (passo fixo de 1/60 s), renderização interpolada, regras e salvamento.
import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { preloadNexus } from '../render/NexusRig.js';
import { Renderer } from '../render/Renderer.js';
import { Vfx } from '../render/Vfx.js';
import { Arena } from '../world/Arena.js';
import { CameraRig } from '../camera/CameraRig.js';
import { InputRouter } from '../input/InputRouter.js';
import { EventBus } from '../core/EventBus.js';
import { createRng } from '../core/Rng.js';
import { AudioBus } from '../audio/AudioBus.js';
import { Player } from './Player.js';
import { Enemy } from './Enemy.js';
import { Dummy, ReflexDummy } from './Actor.js';
import { Combat } from './Combat.js';
import { Village } from '../world/Village.js';
import { Beast } from './Beast.js';
import recipes from '../data/recipes.json';
import { comprar, vender } from '../inventory/Crafting.js';
import { QUESTS, advance, claim, createQuestState } from './Quests.js';
import { CAMINHOS, addXp, createTrainingState, migrateTraining, tituloNivel } from './TrainingPaths.js';
import {
  attemptBreakthrough, breakthroughChance, createCultivationState, decayRepetitions, gainProgress, realmName,
} from '../cultivation/Cultivation.js';
import { ITEMS, addItem, countItem, createInventory, equip, removeItem, unequip } from '../inventory/Inventory.js';
import * as Save from '../persistence/SaveManager.js';
import skills from '../data/skills.json';
import { ESTILOS, defaultLoadoutState, migrateLoadout } from './Loadout.js';

const STEP = 1 / 60;
const MAX_SUBSTEPS = 4;

export class Game {
  static async create(canvas, ui) {
    const [physics] = await Promise.all([PhysicsWorld.create(), preloadNexus()]);
    return new Game(canvas, ui, physics);
  }

  constructor(canvas, ui, physics) {
    this.ui = ui;
    this.physics = physics;
    this.events = new EventBus();
    this.rng = createRng(Date.now() & 0xffff);
    this.state = this.loadState();
    this.renderer = new Renderer(canvas, this.state.config.qualidade);
    this.vfx = new Vfx(this.renderer.scene, this.renderer.camera, ui.numbersLayer, this.renderer.quality.particles);
    this.vfx.reduced = this.state.config.efeitosReduzidos;
    this.audio = new AudioBus();
    this.audio.setVolume(this.state.config.volume);
    this.input = new InputRouter(canvas);
    this.input.sensitivity = this.state.config.sensibilidade;
    this.arena = new Arena(this.renderer.scene, physics);
    this.cameraRig = new CameraRig(this.renderer.camera, physics);
    this.combat = new Combat(this);

    const [sx, sz] = this.state.pos ?? this.arena.spawn;
    this.player = new Player(this, { x: sx, y: 0.2, z: sz });
    // O boneco do meio é o de reflexos.
    this.dummies = this.arena.dummySpots.map(([x, z], i) => (i === 2 ? new ReflexDummy(this, x, z) : new Dummy(this, x, z)));
    this.enemies = [
      ...this.arena.enemySpots.map((s) => new Enemy(this, 'bandido', s)),
      new Enemy(this, 'chefe', this.arena.bossSpot),
    ];
    this.boss = this.enemies[this.enemies.length - 1];
    this.village = new Village(this);
    // Corcéis espirituais: um no campo a nordeste, outro no prado a noroeste da vila.
    // Uma besta contratada (save) aparece ao lado do discípulo.
    this.beasts = [];
    const contrato = this.state.besta?.contratada;
    this.beasts.push(new Beast(this, contrato ? [sx + 2, sz + 2] : [34, 32], { contratada: !!contrato }));
    this.beasts.push(new Beast(this, [-38, 38]));

    this.time = 0;
    this.dayTime = this.state.horaDoDia ?? 0.32; // começa de manhã
    this.acc = 0;
    this.last = performance.now();
    this.paused = false;
    this.menuOpen = false;
    this.saveTimer = 0;
    this.fps = 0;
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.lastStage = `${this.state.cultivo.reino}-${this.state.cultivo.estagio}`;

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.persist();
        this.audio.suspend();
      } else {
        this.audio.resume();
        this.last = performance.now();
        this.acc = 0;
      }
    });
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('pagehide', () => this.persist());
  }

  loadState() {
    const saved = Save.load();
    const config = { qualidade: 'medio', sensibilidade: 1, volume: 0.6, efeitosReduzidos: false, mostrarFps: false, biotipo: 'padrao', traje: 'heroi', pele: 'clara' };
    if (saved) {
      // O relógio da simulação recomeça em 0 a cada sessão.
      saved.cultivo.janela = { inicio: 0, ganho: 0 };
      // Saves anteriores às posturas ganham os talismãs e os pesos iniciais uma única vez.
      if (!saved.conjuntos) {
        for (const [id, qtd] of [['talisma_cura', 3], ['talisma_fogo', 4], ['talisma_protecao', 2], ['item_pesos_treino', 1]]) {
          if (!countItem(saved.inventario, id)) addItem(saved.inventario, id, qtd);
        }
      }
      return migrateLoadout({
        ...saved,
        config: { ...config, ...saved.config },
        afinidades: saved.afinidades ?? {},
        missoes: { ...createQuestState(), ...saved.missoes },
        treino: migrateTraining(saved.treino),
      });
    }
    return {
      cultivo: createCultivationState(),
      inventario: createInventory(),
      missoes: createQuestState(),
      treino: createTrainingState(),
      ...defaultLoadoutState(),
      afinidades: {},
      config,
      pos: null,
      loja: null,
    };
  }

  persist() {
    this.state.pos = [this.player.pos.x, this.player.pos.z];
    this.state.vitais = { hp: this.player.hp, qi: this.player.qi };
    this.state.horaDoDia = this.dayTime;
    return Save.save(this.state);
  }

  start() {
    if (this.state.vitais) {
      this.player.hp = Math.max(1, Math.min(this.player.hpMax, this.state.vitais.hp));
      this.player.qi = Math.min(this.player.stats.qiMax, this.state.vitais.qi);
    }
    const loop = (now) => {
      requestAnimationFrame(loop);
      this.frame(now);
    };
    requestAnimationFrame(loop);
  }

  frame(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.25) dt = 0.25; // retomada após suspensão: sem acelerar a simulação
    if (!this.paused && !this.menuOpen) {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= STEP && steps < MAX_SUBSTEPS) {
        this.tick(STEP);
        this.acc -= STEP;
        steps++;
      }
      if (steps === MAX_SUBSTEPS) this.acc = 0;
    }
    const alpha = this.menuOpen ? 1 : this.acc / STEP;
    this.renderFrame(dt, alpha);

    this.frameCount++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
    }
  }

  tick(dt) {
    this.time += dt;
    this.events.tick++;
    if (this.input.consume('travar')) this.toggleLock();
    const lock = this.lockEntity;
    if (lock && (!lock.alive || this.distanceTo(lock) > 20)) this.clearLock();
    if (this.input.consume('menu')) this.ui.openMenu('bolsa');

    this.player.update(dt, this.input, this.cameraRig);
    for (const e of this.enemies) e.update(dt);
    for (const d of this.dummies) d.update(dt);
    this.village.update(dt, this.time);
    for (const b of this.beasts) b.update(dt);
    // Interação ao alcance (coleta, oficinas, mercador, bestas).
    const livre = ['livre', 'defesa'].includes(this.player.state) && this.player.ch.grounded;
    this.interactTarget = this.player.state === 'montado'
      ? { rotulo: 'Desmontar', icone: 'besta_montaria', tipo: 'desmontar', pos: this.player.pos }
      : livre ? this.beastInteraction() ?? this.village.nearest(this.player.pos) : null;
    if (this.input.consume('interagir') && this.interactTarget) this.interact(this.interactTarget);
    this.tickShop(dt);
    this.combat.update(dt);
    this.physics.step();
    this.input.endTick(dt);
    decayRepetitions(this.state.cultivo, dt);
    // Mostra o cultivo ganho no último instante como "+N Qi" dourado sobre o discípulo.
    this.gainShowT = (this.gainShowT ?? 0) - dt;
    if (this.gainShowT <= 0) {
      this.gainShowT = 0.9;
      const total = this.state.cultivo.totalGanho ?? 0;
      const delta = total - (this.lastShownGain ?? total);
      this.lastShownGain = total;
      if (delta >= 0.5) {
        const p = this.player.pos;
        this.vfx.damageNumber({ x: p.x, y: p.y + 2.3, z: p.z }, `+${Math.round(delta)} Qi`, 'cultivo');
      }
    }

    if (!this.player.alive && this.player.state === 'morto' && !this.ui.deathShown) this.ui.showDeath();

    this.saveTimer += dt;
    if (this.saveTimer >= 20) {
      this.saveTimer = 0;
      this.persist();
    }
  }

  renderFrame(dt, alpha) {
    const look = this.input.takeLook();
    this.player.animate(dt);
    this.player.renderSync(alpha, dt);
    this.village.render(alpha, dt);
    for (const b of this.beasts) b.animate(dt, alpha);
    for (const e of this.enemies) {
      e.animate(dt);
      e.renderSync(alpha, dt);
    }
    // Câmera mais aberta durante o Passo do Vazio (como no Vorathys).
    const wantDist = this.player.state === 'vazio' ? 9 : this.player.state === 'montado' ? 8 : 6;
    this.cameraRig.distance += (wantDist - this.cameraRig.distance) * (1 - Math.exp(-4 * dt));
    this.cameraRig.update(dt, this.player.rig.root.position, look, this.player.ch.collider);
    // Dia de 8 minutos.
    if (!this.menuOpen) this.dayTime = (this.dayTime + dt / 480) % 1;
    this.renderer.setDayTime(this.dayTime);
    this.renderer.follow(this.player.pos, this.time);
    this.arena.update(this.time);
    if (this.player.state === 'meditando' && Math.random() < 0.6) this.vfx.rise(this.player.pos, 0x7fe8ff, 0.7, 1);
    this.vfx.update(dt);
    this.renderer.render();
    this.ui.update(dt);
  }

  // ---- Regras de jogo chamadas pelas entidades ----------------------------------------------

  distanceTo(a) {
    return Math.hypot(a.pos.x - this.player.pos.x, a.pos.z - this.player.pos.z);
  }

  nearestEnemyDistance() {
    let best = Infinity;
    for (const e of this.enemies) if (e.alive && (e.state === 'perseguir' || e.state === 'preparar' || e.state === 'golpe')) best = Math.min(best, this.distanceTo(e));
    return best;
  }

  /** Alvo mais próximo à frente do jogador (para assistência de mira). */
  autoTarget(range) {
    let best = null;
    let bestScore = Infinity;
    const p = this.player;
    for (const t of [...this.enemies.filter((e) => e.alive), ...this.dummies]) {
      const d = this.distanceTo(t);
      if (d > range) continue;
      let ang = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z) - p.yaw;
      ang = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
      if (ang > 1.3) continue;
      const score = d + ang * 3;
      if (score < bestScore) {
        bestScore = score;
        best = t.pos;
      }
    }
    return best;
  }

  toggleLock() {
    if (this.lockEntity) {
      this.clearLock();
      return;
    }
    let best = null;
    let bd = 18;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = this.distanceTo(e);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (best) {
      this.lockEntity = best;
      this.cameraRig.lockTarget = best.pos;
      this.ui.setTarget(best);
    } else this.toast('Nenhum inimigo por perto');
  }

  clearLock() {
    this.lockEntity = null;
    this.cameraRig.lockTarget = null;
  }

  onPlayerHitLanded(target, dano, fonte) {
    const c = this.state.cultivo;
    this.ui.setTarget(target);
    if (target instanceof Dummy) {
      gainProgress(c, 'treino_boneco', 1.6 * this.trainBoost, { desafio: 0.6 }, this.time);
      this.gainTraining('corporal', 2);
      this.questEvent('boneco');
    } else {
      gainProgress(c, `combate_${fonte}`, 3 * this.trainBoost, { desafio: target.def.desafio }, this.time);
    }
    if (!fonte.startsWith('golpe') && target instanceof Enemy) this.questEvent('tecnica');
    const sk = skills.tecnicas[fonte];
    if (sk) this.state.afinidades[sk.elemento] = Math.min(100, (this.state.afinidades[sk.elemento] ?? 0) + 0.5);
    this.checkStageChange();
  }

  /** Besta perto: montar (contratada) ou oferecer alimento (selvagem e calma). */
  beastInteraction() {
    const p = this.player;
    for (const b of this.beasts) {
      const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
      if (d > 2.8 || b.estado === 'fugindo') continue;
      if (b.contratada) return { rotulo: `Montar no ${b.nome}`, icone: 'besta_montaria', tipo: 'montar', besta: b, pos: b.pos };
      return { rotulo: `Oferecer alimento (confiança ${Math.round(b.confianca)}%)`, icone: 'besta_alimentacao', tipo: 'oferecer', besta: b, pos: b.pos };
    }
    return null;
  }

  onBeastContract(b) {
    this.state.besta = { contratada: true, nome: b.nome };
    this.toast(`Contrato selado com o ${b.nome}! Interaja com ele para montar`);
    this.questEvent('besta');
    gainProgress(this.state.cultivo, 'besta_contrato', 25, { desafio: 1.3 }, this.time);
    this.checkStageChange();
    this.persist();
  }

  removeItemCount(id, qtd) {
    return removeItem(this.state.inventario, id, qtd);
  }

  interact(it) {
    const p = this.player;
    if (it.tipo === 'desmontar') return p.dismount();
    if (it.tipo === 'montar') return p.mount(it.besta);
    if (it.tipo === 'oferecer') return it.besta.oferecer();
    p.faceTowards(it.pos.x, it.pos.z, 1, 100);
    if (it.tipo === 'coleta') p.startGather(it);
    else if (it.tipo === 'estacao') this.ui.menu.open('oficina', { estacao: it.estacao });
    else if (it.tipo === 'loja') this.ui.menu.open('loja');
  }

  /** Estoque do mercador: repõe aos poucos até o máximo. */
  get loja() {
    if (!this.state.loja) {
      this.state.loja = { estoque: Object.fromEntries(Object.entries(recipes.loja.estoque).map(([id, [, max]]) => [id, max])), repoe: recipes.loja.reposicao };
    }
    return this.state.loja;
  }

  tickShop(dt) {
    const l = this.loja;
    l.repoe -= dt;
    if (l.repoe > 0) return;
    l.repoe = recipes.loja.reposicao;
    for (const [id, [, max]] of Object.entries(recipes.loja.estoque)) l.estoque[id] = Math.min(max, (l.estoque[id] ?? 0) + Math.ceil(max / 4));
  }

  buy(id) {
    const preco = recipes.loja.estoque[id][0];
    const r = comprar(this.state.inventario, this.loja.estoque, id, preco);
    const msg = { sem_estoque: 'Esgotado', sem_pedras: 'Pedras espirituais insuficientes', mochila_cheia: 'Mochila cheia' };
    if (r.ok) {
      this.audio.play('item');
      this.questEvent('compra');
    } else this.toast(msg[r.motivo]);
    return r;
  }

  sell(id) {
    const preco = recipes.loja.venda[id];
    if (!preco) return { ok: false };
    const r = vender(this.state.inventario, id, preco);
    if (r.ok) this.audio.play('item');
    return r;
  }

  onReflexSuccess() {
    gainProgress(this.state.cultivo, 'treino_reflexos', 2.2 * this.trainBoost, { desafio: 1.2 }, this.time);
    this.gainTraining('alma', 9);
    this.questEvent('reflexos');
    this.checkStageChange();
  }

  /** Experiência de um caminho de treino (Físico, Corporal, Alma); avisa e aplica os bônus ao subir. */
  gainTraining(caminho, xp) {
    const subiu = addXp(this.state.treino, caminho, xp * this.trainBoost);
    if (!subiu.length) return;
    const nivel = subiu[subiu.length - 1];
    const c = CAMINHOS[caminho];
    const p = this.player;
    const antes = { hp: p.hpMax, qi: p.stats.qiMax };
    p.recalcStats();
    p.hp = Math.min(p.hpMax, p.hp + Math.max(0, p.hpMax - antes.hp));
    p.qi = Math.min(p.stats.qiMax, p.qi + Math.max(0, p.stats.qiMax - antes.qi));
    this.toast(`${c.nome}: nível ${nivel} — ${tituloNivel(caminho, nivel)}`);
    this.questEvent(`nivel_${caminho}`, subiu.length);
    const cor = parseInt(c.cor.slice(1), 16);
    this.vfx.ring(this.player.pos, 2, cor, 1, { grow: true });
    for (let i = 0; i < 4; i++) this.vfx.rise(this.player.pos, cor, 1, 6);
    this.audio.play('item');
  }

  onMeditate(dt) {
    const nearPagoda = Math.hypot(this.player.pos.x - 0, this.player.pos.z - 30) < 14;
    gainProgress(this.state.cultivo, 'meditacao', 3.2 * dt * this.trainBoost, { qualidade: nearPagoda ? 1.4 : 1, peso: dt }, this.time);
    this.questEvent('meditar', dt);
    this.checkStageChange();
  }

  onEnemyKilled(enemy) {
    const def = enemy.def;
    gainProgress(this.state.cultivo, `abate_${enemy.type}`, def.progresso, { desafio: def.desafio }, this.time);
    this.checkStageChange();
    const ganhos = [];
    for (const [id, qtd, chance] of def.saque) {
      if (this.rng.next() <= chance && addItem(this.state.inventario, id, qtd)) ganhos.push(`${ITEMS[id].nome} ×${qtd}`);
    }
    if (ganhos.length) {
      this.toast(`Saque: ${ganhos.join(', ')}`);
      this.audio.play('item');
    }
    this.vfx.burst(enemy.center, 0xd4a23a, 30, 5, { size: 0.15, life: 1, up: 3 });
    this.questEvent(def.chefe ? 'chefe' : 'bandido');
    if (this.lockEntity === enemy) this.clearLock();
    this.events.emit('EnemyDefeated', enemy.id, { tipo: enemy.type });
  }

  questEvent(evento, qtd = 1) {
    for (const q of advance(this.state.missoes, evento, qtd)) {
      this.toast(`Missão concluída: ${q.nome} — resgate a recompensa em Missões`);
      this.audio.play('item');
    }
  }

  claimQuest(id) {
    const r = claim(this.state.missoes, this.state.inventario, id);
    if (r.ok) {
      this.toast(`Recompensa: ${r.recompensa.map(([i, q]) => `${ITEMS[i].nome} ×${q}`).join(', ')}`);
      this.audio.play('item');
      this.persist();
    } else this.toast(r.motivo === 'mochila_cheia' ? 'Mochila cheia' : 'Recompensa indisponível');
    return r;
  }

  checkStageChange() {
    const c = this.state.cultivo;
    const key = `${c.reino}-${c.estagio}`;
    if (key !== this.lastStage) {
      this.lastStage = key;
      const pct = this.player.hp / this.player.hpMax;
      this.player.recalcStats();
      this.player.hp = Math.max(this.player.hp, pct * this.player.hpMax);
      this.toast(`Avanço! ${realmName(c)}`);
      this.vfx.ring(this.player.pos, 2.2, 0xffd24a, 1, { grow: false });
      for (let i = 0; i < 4; i++) this.vfx.rise(this.player.pos, 0xffd24a, 1, 6);
      this.audio.play('ruptura');
      this.events.emit('StageAdvanced', this.player.id, { reino: c.reino, estagio: c.estagio });
      this.persist();
    }
    if (c.perfeicao && !this.perfectionWarned) {
      this.perfectionWarned = true;
      this.toast('Perfeição alcançada: tente a Ruptura no painel de Cultivo');
    }
  }

  breakthroughInfo() {
    return { chance: breakthroughChance(this.state.cultivo), seguro: this.nearestEnemyDistance() > 15 };
  }

  /** Ruptura com tribulação visual. A falha é recuperável. */
  tryBreakthrough() {
    const c = this.state.cultivo;
    if (!c.perfeicao) return this.toast('Alcance a perfeição do 9º estágio primeiro');
    if (this.nearestEnemyDistance() < 15) return this.toast('Afaste-se dos inimigos antes da ruptura');
    const p = this.player.pos;
    for (let k = 0; k < 6; k++) {
      setTimeout(() => {
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.25, 18, 0.25), new THREE.MeshBasicMaterial({ color: 0xc8b0ff }));
        bolt.position.set(p.x + (Math.random() - 0.5) * 3, 9, p.z + (Math.random() - 0.5) * 3);
        this.vfx.addTransient(bolt, 0.18, () => {}, [bolt.geometry, bolt.material]);
        this.cameraRig.shake = 0.3;
        this.audio.play('impacto');
      }, k * 220);
    }
    setTimeout(() => {
      const before = c.reino;
      const r = attemptBreakthrough(c, this.rng);
      this.perfectionWarned = false;
      if (r.ok) {
        this.toast(`RUPTURA! Novo reino: ${realmName(c)}`);
        if (c.reino > before && c.reino >= 1) this.questEvent('reino');
        this.player.recalcStats();
        this.player.hp = this.player.hpMax;
        this.player.qi = this.player.stats.qiMax;
      } else {
        this.toast('A ruptura falhou. A fundação resistiu: estabilidade +10, tente novamente');
        this.player.takeDamage(Math.round(this.player.hpMax * 0.2));
      }
      this.checkStageChange();
      this.lastStage = `${c.reino}-${c.estagio}`;
      this.persist();
      this.ui.refreshMenu();
    }, 6 * 220 + 200);
  }

  /**
   * Usa um consumível. Em pé e livre, o discípulo faz o gesto do item (o efeito acontece no
   * instante certo do gesto); nadando, escalando ou no ar o efeito é imediato.
   */
  useItem(id) {
    const item = ITEMS[id];
    if (!item || item.tipo !== 'consumivel') return false;
    const p = this.player;
    if ((p.itemCooldowns[id] ?? 0) > 0) return false;
    if (!p.alive) return false;
    if (!countItem(this.state.inventario, id)) {
      this.toast(`Sem ${item.nome}`);
      return false;
    }
    p.itemCooldowns[id] = item.recarga ?? 1;
    if (p.startUseItem(id)) return true;
    return this.applyItem(id);
  }

  /** Consome o item e aplica o efeito (chamado no evento do gesto). */
  applyItem(id) {
    const item = ITEMS[id];
    if (!removeItem(this.state.inventario, id, 1)) {
      this.toast(`Sem ${item.nome}`);
      return false;
    }
    const e = item.efeito;
    const p = this.player;
    if (e.vida) p.hp = Math.min(p.hpMax, p.hp + e.vida);
    if (e.qi) p.qi = Math.min(p.stats.qiMax, p.qi + e.qi);
    if (e.folego) p.folego = p.stats.folegoMax;
    if (e.limparEstados) p.statuses.clear();
    if (e.estabilidade) this.state.cultivo.estabilidade = Math.min(100, this.state.cultivo.estabilidade + e.estabilidade);
    if (e.regeneracao) p.regen = { rate: e.regeneracao[0], t: e.regeneracao[1] };
    if (e.escudo) p.applyShield(e.escudo[0], e.escudo[1], 0x9fd4ff);
    if (e.arremesso) {
      // Talismã de fogo: arremessado contra o alvo (ou à frente), explode em queimadura.
      const alvo = this.cameraRig.lockTarget ?? this.autoTarget(14);
      if (alvo) p.yaw = Math.atan2(alvo.x - p.pos.x, alvo.z - p.pos.z);
      const dir = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
      const origem = { x: p.pos.x + dir.x * 0.6, y: p.pos.y + 1.3, z: p.pos.z + dir.z * 0.6 };
      const a = e.arremesso;
      this.combat.spawnProjectile(p, origem, dir, { dano: a.dano, velocidade: 15, alcance: 14, raio: a.raio * 0.4, estado: a.estado, perfura: false }, 0xff7a2a, 'lanca');
    }
    if (!e.arremesso) this.vfx.rise(p.pos, e.qi && !e.vida ? 0x4fb8ff : 0x9dff8a, 0.7, 6);
    this.audio.play('item');
    this.events.emit('ItemConsumed', p.id, { id });
    return true;
  }

  equipItem(id) {
    const r = equip(this.state.inventario, id);
    if (r.ok) {
      this.player.recalcStats();
      this.audio.play('ui');
    } else this.toast(r.motivo === 'mochila_cheia' ? 'Mochila cheia' : 'Não é possível equipar');
    return r;
  }

  unequipSlot(slot) {
    const r = unequip(this.state.inventario, slot);
    if (r.ok) this.player.recalcStats();
    else if (r.motivo === 'mochila_cheia') this.toast('Mochila cheia');
    return r;
  }

  /** Informação de exibição de um slot da barra de itens. */
  hotbarInfo(id) {
    if (!id) return null;
    if (id === '#maos') return { nome: `Punhos · ${ESTILOS.punhos[this.state.estiloPunho ?? 'tigre'].nome}`, icone: ESTILOS.punhos[this.state.estiloPunho ?? 'tigre'].icone };
    if (id === '#selo') return { nome: 'Selo de Mão (técnicas místicas)', icone: 'ui_selo' };
    if (id === '#arma') {
      const arma = this.state.inventario.equipado.arma;
      return arma ? { nome: ITEMS[arma].nome, icone: ITEMS[arma].icone } : { nome: 'Sem arma', icone: 'ui_atacar' };
    }
    const item = ITEMS[id];
    if (!item) return null;
    return { nome: item.nome, icone: item.icone, qtd: countItem(this.state.inventario, id), item };
  }

  /**
   * Toca um slot da barra: arma/mãos trocam a postura (tocar de novo solta), pesos de treino
   * alternam, consumíveis e talismãs são usados.
   */
  useHotbar(index, soConsumiveis = false) {
    const id = this.state.barra[index];
    if (!id) return false;
    const p = this.player;
    if (id === '#arma' || id === '#maos' || id === '#selo') {
      if (soConsumiveis) return false;
      const alvo = { '#arma': 'arma', '#maos': 'punhos', '#selo': 'selo' }[id];
      p.setPostura(p.postura === alvo ? 'nada' : alvo);
      return true;
    }
    const item = ITEMS[id];
    if (item?.tipo === 'treino') {
      if (!countItem(this.state.inventario, id)) return false;
      this.state.pesos = !this.state.pesos;
      this.toast(this.state.pesos ? 'Pesos de treino: cultivo +50%, movimento mais lento' : 'Pesos de treino retirados');
      return true;
    }
    return this.useItem(id);
  }

  /** Multiplicador de treino (pesos de treino). */
  get trainBoost() {
    return this.state.pesos ? 1.5 : 1;
  }

  /** Fixa ou retira um item da barra (primeiro espaço vazio). */
  toggleHotbarItem(id) {
    const barra = this.state.barra;
    const i = barra.indexOf(id);
    if (i >= 0) {
      barra[i] = null;
      return false;
    }
    const livre = barra.indexOf(null);
    if (livre < 0) {
      this.toast('Barra cheia: retire um item antes');
      return false;
    }
    barra[livre] = id;
    return true;
  }

  countItem(id) {
    return countItem(this.state.inventario, id);
  }

  respawnPlayer() {
    this.player.revive();
    this.ui.deathShown = false;
  }

  toast(msg) {
    this.ui.toast(msg);
  }

  setConfig(key, value) {
    this.state.config[key] = value;
    if (key === 'qualidade') this.renderer.setQuality(value);
    if (key === 'sensibilidade') this.input.sensitivity = value;
    if (key === 'volume') this.audio.setVolume(value);
    if (key === 'efeitosReduzidos') this.vfx.reduced = value;
    if (key === 'biotipo' || key === 'traje' || key === 'pele') this.player.rebuildBody();
    this.persist();
  }

  resetSave() {
    Save.clearSave();
    window.location.reload();
  }
}

export { QUESTS };
