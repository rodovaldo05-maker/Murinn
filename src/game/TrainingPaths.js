// Caminhos de treino (Físico, Corporal, Alma): cada um com experiência, níveis e bônus próprios.
import data from '../data/training.json';

export const CAMINHOS = data.caminhos;
export const EXERCICIOS = data.exercicios;
export const EXTERNOS = data.externos;

export function createTrainingState() {
  return Object.fromEntries(Object.keys(CAMINHOS).map((k) => [k, { nivel: 1, xp: 0 }]));
}

export function migrateTraining(t) {
  const base = createTrainingState();
  for (const k of Object.keys(base)) if (t?.[k]) base[k] = { nivel: t[k].nivel ?? 1, xp: t[k].xp ?? 0 };
  return base;
}

export function maxNivel(caminho) {
  return CAMINHOS[caminho].niveis.length;
}

export function xpParaProximo(nivel) {
  return Math.round(data.xp.base * Math.pow(data.xp.crescimento, nivel - 1));
}

export function tituloNivel(caminho, nivel) {
  return CAMINHOS[caminho].niveis[Math.min(nivel, maxNivel(caminho)) - 1];
}

/** Soma experiência; devolve os níveis alcançados agora (para avisos). No nível máximo, para. */
export function addXp(state, caminho, xp) {
  const s = state[caminho];
  const subiu = [];
  if (!s || xp <= 0) return subiu;
  if (s.nivel >= maxNivel(caminho)) return subiu;
  s.xp += xp;
  while (s.nivel < maxNivel(caminho) && s.xp >= xpParaProximo(s.nivel)) {
    s.xp -= xpParaProximo(s.nivel);
    s.nivel += 1;
    subiu.push(s.nivel);
  }
  if (s.nivel >= maxNivel(caminho)) s.xp = 0;
  return subiu;
}

/** Bônus acumulados de todos os caminhos (nível 1 não dá bônus). */
export function bonusTreino(state) {
  const total = {};
  for (const [k, c] of Object.entries(CAMINHOS)) {
    const n = (state?.[k]?.nivel ?? 1) - 1;
    for (const [attr, v] of Object.entries(c.bonusPorNivel)) total[attr] = (total[attr] ?? 0) + v * n;
  }
  return total;
}
