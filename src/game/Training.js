// Treinamento físico: flexão, agachamento e kata. Uma repetição só conta depois do ciclo
// completo (descida, fundo, subida e retorno); interromper no meio não conta.
// Corrida conta a distância percorrida correndo.
import skills from '../data/skills.json';
import { gainProgress } from '../cultivation/Cultivation.js';
import { attackPulse, fistPose, poseAgachamento, poseFlexao, poseMonkGuard } from '../animation/Poses.js';

export const TREINOS = skills.treinos;
const KATA = ['jab', 'direto', 'chute_baixo', 'chute_alto'];

export class Training {
  constructor(player) {
    this.player = player;
    this.game = player.game;
    this.tipo = null;
    this.t = 0;
    this.reps = 0;
    this.runAcc = 0;
  }

  get ativo() {
    return this.tipo !== null;
  }

  start(tipo) {
    const pl = this.player;
    const def = TREINOS[tipo];
    if (!def) return false;
    if (pl.busy || !pl.ch.grounded || pl.state === 'meditando') return false;
    if (tipo !== 'kata' && pl.postura === 'arma') pl.setPostura('nada'); // guarda a arma para o exercício
    if (pl.folego < def.folego) {
      this.game.toast('Fôlego insuficiente: descanse um pouco');
      return false;
    }
    this.tipo = tipo;
    this.t = 0;
    this.reps = 0;
    pl.setState('treinando');
    this.game.toast(`${def.nome} — mova-se para parar`);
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
    if (this.t >= def.ciclo) {
      this.t -= def.ciclo;
      this.completeRep(def);
    }
    pl.folegoDelay = 0.6;
  }

  completeRep(def) {
    const pl = this.player;
    const g = this.game;
    const c = g.state.cultivo;
    this.reps++;
    pl.spendFolego(def.folego);
    // Fadiga reduz a qualidade; repetir sem descanso rende menos (retornos decrescentes).
    const qualidade = Math.max(0.4, 1 - c.fadiga / 120);
    gainProgress(c, `treino_${this.tipo}`, def.progresso * g.trainBoost, { qualidade }, g.time);
    c.fadiga = Math.min(100, c.fadiga + (this.tipo === 'kata' ? 2 : 1.2));
    g.questEvent(def.evento);
    g.vfx.damageNumber({ x: pl.pos.x, y: pl.pos.y + 2.1, z: pl.pos.z }, `${def.nome} ${this.reps}`, 'info');
    g.checkStageChange();
    if (pl.folego < def.folego) this.stop('Exausto: recupere o fôlego');
  }

  /** Corrida: a cada 10 m percorridos correndo, ganho de treino. */
  trackRun(moved, dt) {
    const pl = this.player;
    if (!pl.sprinting || !pl.ch.grounded || moved < 4) return;
    this.runAcc += moved * dt;
    if (this.runAcc >= 10) {
      this.runAcc -= 10;
      const g = this.game;
      gainProgress(g.state.cultivo, 'treino_corrida', 1.0 * g.trainBoost, {}, g.time);
      g.questEvent('corrida', 10);
      g.checkStageChange();
    }
  }

  pose() {
    const def = TREINOS[this.tipo];
    if (!def) return poseMonkGuard();
    const k = this.t / def.ciclo;
    if (this.tipo === 'flexao') return poseFlexao(k);
    if (this.tipo === 'agachamento') return poseAgachamento(k);
    // Kata: sequência fixa de quatro golpes no ar.
    const passo = def.ciclo / KATA.length;
    const i = Math.min(KATA.length - 1, Math.floor(this.t / passo));
    const local = this.t - i * passo;
    return fistPose(KATA[i], attackPulse(local, passo * 0.5, passo * 0.8), local / passo);
  }
}
