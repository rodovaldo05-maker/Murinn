// Posturas e conjuntos de técnicas.
// A postura ("o que o personagem segura") vem da barra de itens: arma, mãos (punhos) ou nada.
// Cada postura de combate tem 4 técnicas ao redor do botão de ataque e, opcionalmente,
// uma técnica de defesa e uma de esquiva que substituem os botões fixos.
import skills from '../data/skills.json';
import itemsData from '../data/items.json';

export const POSTURAS = ['arma', 'punhos', 'nada'];
export const SLOTS_TECNICA = 4;
export const SLOTS_BARRA = 16; // duas páginas de 8

/** Estilo de técnica aceito por cada postura (técnicas "geral" valem nas duas). */
export const ESTILO_DA_POSTURA = { arma: 'espada', punhos: 'punho' };
export const CONJUNTO_DA_POSTURA = { arma: 'espada', punhos: 'punhos' };

export function defaultLoadoutState() {
  return {
    postura: 'arma',
    conjuntos: JSON.parse(JSON.stringify(skills.conjuntosIniciais)),
    barra: [...itemsData.barraInicial],
    pesos: false,
  };
}

/** Completa um save antigo com os campos novos (migração sem perder o que já existe). */
export function migrateLoadout(state) {
  const d = defaultLoadoutState();
  state.postura ??= d.postura;
  state.conjuntos ??= d.conjuntos;
  state.barra = Array.isArray(state.barra) && state.barra.length === SLOTS_BARRA && state.barra.some((x) => typeof x === 'string' && x.startsWith('#'))
    ? state.barra
    : d.barra;
  state.pesos ??= false;
  return state;
}

export function compativel(tecnicaId, postura) {
  const t = skills.tecnicas[tecnicaId];
  if (!t) return false;
  return t.estilo === 'geral' || t.estilo === ESTILO_DA_POSTURA[postura];
}

/**
 * Botões da postura atual: 4 técnicas + defesa + esquiva. Na postura "nada" aparecem as ações
 * básicas (sem técnicas) e a defesa/esquiva comuns.
 */
export function botoesDaPostura(state) {
  const postura = state.postura;
  if (postura === 'nada') {
    return { slots: skills.acoesBasicas.map((a) => ({ acao: a })), defesa: null, esquiva: null };
  }
  const c = state.conjuntos[CONJUNTO_DA_POSTURA[postura]] ?? { slots: [] };
  const slots = [];
  for (let i = 0; i < SLOTS_TECNICA; i++) {
    const id = c.slots?.[i];
    slots.push(id && compativel(id, postura) ? { tecnica: id } : null);
  }
  const defesa = c.defesa && compativel(c.defesa, postura) ? c.defesa : null;
  const esquiva = c.esquiva && compativel(c.esquiva, postura) ? c.esquiva : null;
  return { slots, defesa, esquiva };
}

/**
 * Equipa uma técnica no conjunto. Técnicas de defesa e de esquiva vão para os botões próprios;
 * as demais vão para o slot indicado (e saem de outro slot onde já estivessem).
 */
export function equiparTecnica(state, conjunto, tecnicaId, slot) {
  const t = skills.tecnicas[tecnicaId];
  const postura = conjunto === 'espada' ? 'arma' : 'punhos';
  if (!t || !compativel(tecnicaId, postura)) return { ok: false, motivo: 'incompativel' };
  const c = state.conjuntos[conjunto];
  if (t.categoria === 'defesa') {
    c.defesa = c.defesa === tecnicaId ? null : tecnicaId;
    return { ok: true, botao: 'defesa' };
  }
  if (t.categoria === 'esquiva') {
    c.esquiva = c.esquiva === tecnicaId ? null : tecnicaId;
    return { ok: true, botao: 'esquiva' };
  }
  const prev = c.slots.indexOf(tecnicaId);
  if (prev >= 0) c.slots[prev] = c.slots[slot] ?? null;
  c.slots[slot] = tecnicaId;
  return { ok: true, botao: slot };
}

export function removerTecnica(state, conjunto, slot) {
  const c = state.conjuntos[conjunto];
  if (slot === 'defesa' || slot === 'esquiva') c[slot] = null;
  else c.slots[slot] = null;
}
