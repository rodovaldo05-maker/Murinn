// Posturas, estilos e conjuntos de técnicas.
// A postura ("o que o personagem segura") vem da barra de itens:
//   arma   — a arma equipada; o estilo vem da classe da arma (espada, sabre, lança)
//   punhos — só golpes físicos; o estilo de luta escolhido (Tigre, Garça, Urso) muda combo e técnicas
//   selo   — mãos em selo: disparos de Ki, Passo do Vazio, técnicas místicas e elementais
//   nada   — mãos livres (ações básicas)
// Cada conjunto tem 4 técnicas ao redor do botão de ataque e, opcionalmente, uma técnica de
// defesa e uma de esquiva que substituem os botões fixos.
import skills from '../data/skills.json';
import itemsData from '../data/items.json';

export const POSTURAS = ['arma', 'punhos', 'selo', 'nada'];
export const SLOTS_TECNICA = 4;
export const SLOTS_BARRA = 16; // duas páginas de 8
export const ESTILOS = skills.estilos;
export const ESTILOS_PUNHO = Object.keys(ESTILOS.punhos);
export const CLASSES_ARMA = Object.keys(ESTILOS.armas);
const VERSAO_CONJUNTOS = 2;

/** Classe da arma (espada, sabre, lança) de um item. */
export function classeArma(itemId) {
  return itemsData.itens[itemId]?.classe ?? 'espada';
}

/** Conjunto (chave em state.conjuntos) para a postura atual. */
export function conjuntoAtual(state) {
  if (state.postura === 'arma') return classeArma(state.inventario?.equipado?.arma);
  if (state.postura === 'punhos') return `punho_${state.estiloPunho ?? 'tigre'}`;
  if (state.postura === 'selo') return 'selo';
  return null;
}

/** Definição de estilo (nome, combo, conjunto inicial) de um conjunto. */
export function estiloDoConjunto(conjunto) {
  if (conjunto === 'selo') return ESTILOS.selo;
  if (conjunto?.startsWith('punho_')) return ESTILOS.punhos[conjunto.slice(6)];
  return ESTILOS.armas[conjunto];
}

/** Todos os conjuntos iniciais. */
export function conjuntosIniciais() {
  const out = { selo: structuredClone(ESTILOS.selo.conjunto) };
  for (const [id, e] of Object.entries(ESTILOS.punhos)) out[`punho_${id}`] = structuredClone(e.conjunto);
  for (const [id, e] of Object.entries(ESTILOS.armas)) out[id] = structuredClone(e.conjunto);
  return out;
}

export function defaultLoadoutState() {
  return {
    postura: 'arma',
    estiloPunho: 'tigre',
    conjuntos: conjuntosIniciais(),
    conjuntosVersao: VERSAO_CONJUNTOS,
    barra: [...itemsData.barraInicial],
    pesos: false,
  };
}

/** Completa um save antigo com os campos novos (migração sem perder o que já existe). */
export function migrateLoadout(state) {
  const d = defaultLoadoutState();
  state.postura ??= d.postura;
  state.estiloPunho = ESTILOS_PUNHO.includes(state.estiloPunho) ? state.estiloPunho : 'tigre';
  // Conjuntos antigos (espada/punhos misturando magia) são substituídos pelos estilos novos.
  if (state.conjuntosVersao !== VERSAO_CONJUNTOS || !state.conjuntos) {
    state.conjuntos = d.conjuntos;
    state.conjuntosVersao = VERSAO_CONJUNTOS;
  }
  for (const [k, v] of Object.entries(d.conjuntos)) state.conjuntos[k] ??= v;
  state.barra = Array.isArray(state.barra) && state.barra.length === SLOTS_BARRA && state.barra.some((x) => typeof x === 'string' && x.startsWith('#'))
    ? state.barra
    : d.barra;
  // O Selo de Mão entra na barra de saves antigos (no primeiro espaço vazio, ou no lugar do último item).
  if (!state.barra.includes('#selo')) {
    const livre = state.barra.indexOf(null);
    state.barra[livre >= 0 ? livre : 2] = '#selo';
  }
  state.pesos ??= false;
  return state;
}

/** A técnica pode ser usada neste conjunto? */
export function compativel(tecnicaId, conjunto) {
  const t = skills.tecnicas[tecnicaId];
  if (!t || !conjunto) return false;
  if (conjunto.startsWith('punho_')) return t.estilo === 'punho' && (!t.estilos || t.estilos.includes(conjunto.slice(6)));
  return t.estilo === conjunto;
}

/** Combo do ataque básico na postura atual. */
export function comboAtual(state) {
  const c = conjuntoAtual(state);
  return c ? estiloDoConjunto(c).combo : skills.ataqueBasicoSemArma.combo;
}

/**
 * Botões da postura atual: 4 técnicas + defesa + esquiva. Na postura "nada" aparecem as ações
 * básicas (sem técnicas) e a defesa/esquiva comuns.
 */
export function botoesDaPostura(state) {
  const conjunto = conjuntoAtual(state);
  if (!conjunto) return { slots: skills.acoesBasicas.map((a) => ({ acao: a })), defesa: null, esquiva: null };
  const c = state.conjuntos[conjunto] ?? { slots: [] };
  const slots = [];
  for (let i = 0; i < SLOTS_TECNICA; i++) {
    const id = c.slots?.[i];
    slots.push(id && compativel(id, conjunto) ? { tecnica: id } : null);
  }
  const defesa = c.defesa && compativel(c.defesa, conjunto) ? c.defesa : null;
  const esquiva = c.esquiva && compativel(c.esquiva, conjunto) ? c.esquiva : null;
  return { slots, defesa, esquiva };
}

/**
 * Equipa uma técnica no conjunto. Técnicas de defesa e de esquiva vão para os botões próprios;
 * as demais vão para o slot indicado (e saem de outro slot onde já estivessem).
 */
export function equiparTecnica(state, conjunto, tecnicaId, slot) {
  const t = skills.tecnicas[tecnicaId];
  if (!t || !compativel(tecnicaId, conjunto)) return { ok: false, motivo: 'incompativel' };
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
