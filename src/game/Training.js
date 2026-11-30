// Treino em três caminhos (data/training.json):
//   Físico   — flexão, agachamento, kata, postura do cavalo (+ corrida)
//   Corporal — têmpera de ferro, banho de ervas (+ golpes no boneco)
//   Alma     — contemplação, visualização do lótus (+ boneco de reflexos)
// Uma repetição só conta depois do ciclo completo; interromper no meio não conta.
// Cada repetição dá experiência ao caminho (níveis com bônus próprios) e um pouco de cultivo.
import { gainProgress } from '../cultivation/Cultivation.js';
import { countItem, removeItem } from '../inventory/Inventory.js';
import {
  attackPulse, fistPose, poseAgachamento, poseBanho, poseCavalo, poseContemplacao, poseFlexao, poseLotus, poseMonkGuard, poseTempera,
} from '../animation/Poses.js';
import { CAMINHOS, EXERCICIOS } from './TrainingPaths.js';

export const TREINOS = EXERCICIOS;
const KATA = ['jab', 'direto', 'chute_baixo', 'chute_alto'];
const VELOCIDADE = { kata: 30, tempera: 22, cavalo: 10, contemplacao: 6, lotus: 8, banho: 9 };

/** Motivo pelo qual o exercício não pode começar agora (ou null). */
export function bloqueioExercicio(def, pl, inv) {
  if (pl.folego < (def.folego ?? 0)) return 'Fôlego insuficiente: descanse um pouco';
  if (def.qi && pl.qi < def.qi) return 'Qi insuficiente: medite para recuperar';
  if (def.vida && pl.hp - def.vida < pl.hpMax * 0.25) return 'Vida baixa demais para a têmpera';
  if (def.item && countItem(inv, def.item[0]) < def.item[1]) return 'Faltam Ervas Espirituais (colete na vila)';
  return null;
}

export class Training {
  constructor(player) {
    this.player = player;
    this.game = player.game;
    this.tipo = null;
    this.t = 0;
    this.tempo = 0;
    this.reps = 0;
    this.runAcc = 0;
  }

  get ativo() {
    return this.tipo !== null;
  }

  get poseSpeed() {
    return VELOCIDADE[this.tipo] ?? 14;
  }

  start(tipo) {
    const pl = this.player;
    const def = TREINOS[tipo];
    if (!def) return false;
    if (pl.busy || !pl.ch.grounded || pl.state === 'meditando') return false;
    const motivo = bloqueioExercicio(def, pl, this.game.state.inventario);
    if (motivo) {
      this.game.toast(motivo);
      return false;
    }
    if (tipo !== 'kata' && pl.postura === 'arma') pl.setPostura('nada'); // guarda a arma para o exercício
    this.tipo = tipo;
    this.t = 0;
    this.tempo = 0;
    this.reps = 0;
    pl.setState('treinando');
    this.game.toast(`${CAMINHOS[def.caminho].nome} · ${def.nome} — mova-se para parar`);
    return true;
  }

  stop(msg = null) {
    const pl = this.player;
    if (!this.tipo) return;
    const def = TREINOS[this.tipo];
    // Repetição pela metade não conta (regra do Projeto Mestre).
    if (this.t > def.ciclo * 0.3) msg ??= 'Repetição incompleta não conta';
    if (this.reps > 0) msg = `${def.nome}: ${this.reps} repetições${msg ? ` · ${msg}` : ''}`;
    if (msg) this.game.toast(msg);
    this.tipo = null;
    this.t = 0;
    if (pl.state === 'treinando') pl.setState('livre');
  }

  update(dt, input, mag) {
    const pl = this.player;
    const def = TREINOS[this.tipo];
    if (mag > 0.3 || input.consume('atacar') || input.consume('pular') || input.consume('esquivar') || input.consume('defender')) {
      this.stop();
      return;
    }
    this.t += dt;
    this.tempo += dt;
    if (this.t >= def.ciclo) {
      this.t -= def.ciclo;
      this.completeRep(def);
    }
    if (def.folego) pl.folegoDelay = 0.6;
    // Efeitos visuais próprios de cada caminho.
    const g = this.game;
    if (this.tipo === 'banho' && Math.random() < 0.3) g.vfx.rise(pl.pos, 0x9fe8c8, 0.6, 1);
    if (this.tipo === 'lotus' && Math.random() < 0.4) g.vfx.rise(pl.pos, 0xf4a8d8, 0.5 + Math.sin(this.t * 2) * 0.3, 1);
    if (this.tipo === 'contemplacao' && Math.random() < 0.15) g.vfx.rise(pl.pos, 0x9fb8ff, 1.6, 1);
  }

  completeRep(def) {
    const pl = this.player;
    const g = this.game;
    const c = g.state.cultivo;
    // Custo pago só quando a repetição se completa.
    const motivo = bloqueioExercicio(def, pl, g.state.inventario);
    if (motivo) {
      this.stop(motivo);
      return;
    }
    this.reps++;
    if (def.folego) pl.spendFolego(def.folego);
    if (def.qi) pl.qi -= def.qi;
    if (def.vida) {
      pl.hp -= def.vida;
      g.vfx.burst({ x: pl.pos.x, y: pl.pos.y + 1.3, z: pl.pos.z }, 0xd8a24a, 6, 2, { size: 0.08, life: 0.3 });
      g.audio.play('impacto');
    }
    if (def.item) removeItem(g.state.inventario, def.item[0], def.item[1]);
    // Fadiga reduz a qualidade; repetir sem descanso rende menos (retornos decrescentes).
    const qualidade = Math.max(0.4, 1 - c.fadiga / 120);
    gainProgress(c, `treino_${this.tipo}`, def.progresso * g.trainBoost, { qualidade }, g.time);
    if (def.caminho !== 'alma') c.fadiga = Math.min(100, c.fadiga + def.folego / 4);
    else c.fadiga = Math.max(0, c.fadiga - 2); // a alma em repouso alivia a fadiga
    g.gainTraining(def.caminho, def.xp * qualidade);
    g.questEvent(def.evento);
    g.vfx.damageNumber({ x: pl.pos.x, y: pl.pos.y + 2.1, z: pl.pos.z }, `${def.nome} ${this.reps}`, 'info');
    g.checkStageChange();
    if (pl.folego < (def.folego ?? 0)) this.stop('Exausto: recupere o fôlego');
  }

  /** Corrida (caminho Físico): a cada 10 m percorridos correndo, ganho de treino. */
  trackRun(moved, dt) {
    const pl = this.player;
    if (!pl.sprinting || !pl.ch.grounded || moved < 4) return;
    this.runAcc += moved * dt;
    if (this.runAcc >= 10) {
      this.runAcc -= 10;
      const g = this.game;
      gainProgress(g.state.cultivo, 'treino_corrida', 1.0 * g.trainBoost, {}, g.time);
      g.gainTraining('fisico', 6);
      g.questEvent('corrida', 10);
      g.checkStageChange();
    }
  }

  pose() {
    const def = TREINOS[this.tipo];
    if (!def) return poseMonkGuard();
    const k = this.t / def.ciclo;
    switch (this.tipo) {
      case 'flexao': return poseFlexao(k);
      case 'agachamento': return poseAgachamento(k);
      case 'cavalo': return poseCavalo(k, this.tempo);
      case 'tempera': return poseTempera(k);
      case 'banho': return poseBanho(k, this.tempo);
      case 'contemplacao': return poseContemplacao(this.tempo);
      case 'lotus': return poseLotus(k, this.tempo);
      default: {
        // Kata: sequência fixa de quatro golpes no ar.
        const passo = def.ciclo / KATA.length;
        const i = Math.min(KATA.length - 1, Math.floor(this.t / passo));
        const local = this.t - i * passo;
        return fistPose(KATA[i], attackPulse(local, passo * 0.5, passo * 0.8), local / passo);
      }
    }
  }
}
