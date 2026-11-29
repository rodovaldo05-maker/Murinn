// Regras puras de cultivo: reinos, estágios, ganho com retornos decrescentes e ruptura.
import realms from '../data/realms.json';
import { clamp } from '../core/Rng.js';

export const STAGES = realms.estagiosPorReino;
export const REALMS = realms.reinos;

// Ritmo de evolução (ajustável em data/realms.json → ritmo).
export const RITMO = realms.ritmo;
// Limite de ganho por janela de 60 s, para impedir progresso por spam.
const SESSION_WINDOW = 60;
export const SESSION_CAP_FACTOR = RITMO.limitePorMinuto; // estágios por janela

export function createCultivationState() {
  return {
    reino: 0,
    estagio: 1,
    progresso: 0,
    perfeicao: false,
    estabilidade: 50,
    fadiga: 0,
    compreensao: 0,
    repeticoes: {}, // fonte -> contagem recente (decai com o tempo)
    janela: { inicio: 0, ganho: 0 },
  };
}

export function progressNeeded(reino, estagio) {
  return Math.round(RITMO.custoBase * Math.pow(RITMO.crescimentoPorReino, reino) * (1 + RITMO.crescimentoPorEstagio * (estagio - 1)));
}

export function realmName(state) {
  const r = REALMS[state.reino];
  return `${r.nome} · ${state.estagio}º estágio${state.perfeicao ? ' (perfeição)' : ''}`;
}

export function derivedStats(state) {
  const { reino, estagio } = state;
  return {
    vidaMax: 100 + reino * 60 + (estagio - 1) * 8,
    qiMax: 80 + reino * 50 + (estagio - 1) * 6,
    folegoMax: 100 + reino * 10,
    ataque: 10 + reino * 6 + (estagio - 1),
    defesa: 2 + reino * 2,
    agilidade: 10 + reino,
  };
}

/**
 * Ganho = base × taxa × qualidade × desafio × recuperação × novidade, cada fator limitado.
 * factors.peso = quanto esta chamada conta como repetição (padrão 1). Fontes contínuas
 * (meditar, nadar, escalar) passam o tempo decorrido, contando 1 repetição por segundo.
 * Retorna o ganho efetivamente aplicado (0 quando bloqueado).
 */
export function gainProgress(state, source, base, factors = {}, now = 0) {
  if (base <= 0) return 0;
  const qualidade = clamp(factors.qualidade ?? 1, 0.2, 2);
  const desafio = clamp(factors.desafio ?? 1, 0.2, 2);
  const recuperacao = clamp(1 - state.fadiga / 150, 0.25, 1);
  const reps = state.repeticoes[source] ?? 0;
  const novidade = clamp(1 / (1 + reps * RITMO.penalidadeRepeticao), RITMO.novidadeMinima, 1);

  if (now - state.janela.inicio >= SESSION_WINDOW) state.janela = { inicio: now, ganho: 0 };
  const cap = progressNeeded(state.reino, state.estagio) * SESSION_CAP_FACTOR;
  const livre = Math.max(0, cap - state.janela.ganho);

  let ganho = Math.min(base * RITMO.taxa * qualidade * desafio * recuperacao * novidade, livre);
  if (state.perfeicao) ganho = 0; // na perfeição só a ruptura avança
  if (ganho <= 0) return 0;

  state.repeticoes[source] = reps + (factors.peso ?? 1);
  state.janela.ganho += ganho;
  state.totalGanho = (state.totalGanho ?? 0) + ganho;
  state.progresso += ganho;
  applyStageUps(state);
  return ganho;
}

function applyStageUps(state) {
  let need = progressNeeded(state.reino, state.estagio);
  while (state.progresso >= need) {
    if (state.estagio < STAGES) {
      state.progresso -= need;
      state.estagio += 1;
      need = progressNeeded(state.reino, state.estagio);
    } else {
      state.progresso = need;
      state.perfeicao = true;
      break;
    }
  }
}

// Repetições decaem com o tempo: descanso restaura a novidade.
export function decayRepetitions(state, dt) {
  for (const k of Object.keys(state.repeticoes)) {
    state.repeticoes[k] = Math.max(0, state.repeticoes[k] - dt * RITMO.recuperacaoRepeticao);
    if (state.repeticoes[k] === 0) delete state.repeticoes[k];
  }
  state.fadiga = Math.max(0, state.fadiga - dt * 2);
}

export function breakthroughChance(state) {
  return clamp(0.35 + state.estabilidade / 150, 0.1, 0.95);
}

/** Ruptura: exige perfeição. Falha é recuperável (perde 30% do estágio, ganha estabilidade). */
export function attemptBreakthrough(state, rng) {
  if (!state.perfeicao) return { ok: false, motivo: 'requisito' };
  if (state.reino >= REALMS.length - 1) return { ok: false, motivo: 'limite' };
  const chance = breakthroughChance(state);
  const roll = rng.next();
  if (roll < chance) {
    state.reino += 1;
    state.estagio = 1;
    state.progresso = 0;
    state.perfeicao = false;
    state.estabilidade = 50;
    state.repeticoes = {};
    return { ok: true, chance };
  }
  state.perfeicao = false;
  state.progresso = progressNeeded(state.reino, state.estagio) * 0.7;
  state.estabilidade = clamp(state.estabilidade + 10, 0, 100);
  state.fadiga = clamp(state.fadiga + 30, 0, 100);
  return { ok: false, motivo: 'falha', chance };
}
