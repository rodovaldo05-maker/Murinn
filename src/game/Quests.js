// Missões de teste com contadores reais e recompensa atômica (só entrega se couber na mochila).
import { addItem, CAPACITY } from '../inventory/Inventory.js';

export const QUESTS = [
  { id: 'treino_patio', nome: 'Treino no Pátio', desc: 'Acerte o boneco de treino 25 vezes.', evento: 'boneco', meta: 25, recompensa: [['recurso_ervas', 3]] },
  { id: 'meditacao', nome: 'Respiração do Dantian', desc: 'Medite por 30 segundos.', evento: 'meditar', meta: 30, recompensa: [['consumivel_pilula_qi', 2]] },
  { id: 'bandidos', nome: 'Limpar a Estrada', desc: 'Derrote 3 bandidos a leste do pátio.', evento: 'bandido', meta: 3, recompensa: [['consumivel_pilula_cura', 2], ['item_pedras_espirituais', 50]] },
  { id: 'tecnicas', nome: 'Domínio das Técnicas', desc: 'Acerte inimigos com técnicas 15 vezes.', evento: 'tecnica', meta: 15, recompensa: [['consumivel_elixir', 1]] },
  { id: 'chefe', nome: 'O Mestre Lâmina Rubra', desc: 'Derrote o chefe no círculo de pedra a noroeste do pátio.', evento: 'chefe', meta: 1, recompensa: [['consumivel_pilula_ruptura', 1], ['item_pedras_espirituais', 100]] },
  { id: 'escalada', nome: 'O Penhasco do Eremita', desc: 'Escale o penhasco a noroeste até o topo.', evento: 'penhasco', meta: 1, recompensa: [['recurso_cristais', 3], ['consumivel_pilula_qi', 1]] },
  { id: 'natacao', nome: 'Travessia do Lago', desc: 'Nade 40 metros no lago a leste do pátio.', evento: 'nadar', meta: 40, recompensa: [['consumivel_alimento', 2], ['consumivel_elixir', 1]] },
  { id: 'flexoes', nome: 'Corpo de Ferro', desc: 'Faça 20 flexões completas (Treinar, sem arma).', evento: 'flexao', meta: 20, recompensa: [['consumivel_alimento', 2]] },
  { id: 'agachamentos', nome: 'Pernas de Pedra', desc: 'Faça 20 agachamentos completos.', evento: 'agachamento', meta: 20, recompensa: [['consumivel_pilula_cura', 2]] },
  { id: 'kata', nome: 'Kata do Discípulo', desc: 'Complete 5 katas de punhos.', evento: 'kata', meta: 5, recompensa: [['talisma_protecao', 1]] },
  { id: 'reflexos', nome: 'Reflexos de Garça', desc: 'Defenda ou esquive 10 golpes do boneco de reflexos (faixa vermelha).', evento: 'reflexos', meta: 10, recompensa: [['consumivel_elixir', 1], ['talisma_fogo', 2]] },
  { id: 'corrida', nome: 'Vento nos Pés', desc: 'Corra 300 metros.', evento: 'corrida', meta: 300, recompensa: [['consumivel_pilula_qi', 2]] },
  { id: 'caminho_fisico', nome: 'O Caminho do Esforço', desc: 'Alcance o nível 3 do Treinamento Físico (Treinar → Físico).', evento: 'nivel_fisico', meta: 2, recompensa: [['consumivel_alimento', 3]] },
  { id: 'caminho_corporal', nome: 'Pele de Ferro', desc: 'Alcance o nível 2 do Treinamento Corporal (Têmpera de Ferro, Banho de Ervas ou o boneco).', evento: 'nivel_corporal', meta: 1, recompensa: [['recurso_ervas', 4], ['consumivel_pilula_cura', 1]] },
  { id: 'caminho_alma', nome: 'Mente Serena', desc: 'Alcance o nível 2 do Treino da Alma (Contemplação, Lótus ou boneco de reflexos).', evento: 'nivel_alma', meta: 1, recompensa: [['consumivel_pilula_qi', 2]] },
  { id: 'coleta', nome: 'Mãos da Terra', desc: 'Colete 12 materiais (ervas, minério ou madeira).', evento: 'coletar', meta: 12, recompensa: [['item_pedras_espirituais', 40]] },
  { id: 'alquimia', nome: 'Aprendiz de Alquimista', desc: 'Fabrique 3 vezes no Caldeirão de Alquimia (ao lado do pagoda).', evento: 'alquimia', meta: 3, recompensa: [['recurso_cristais', 3]] },
  { id: 'forja', nome: 'O Primeiro Martelo', desc: 'Forje uma peça na Forja da vila.', evento: 'forja', meta: 1, recompensa: [['recurso_minerio', 4], ['item_pedras_espirituais', 30]] },
  { id: 'comercio', nome: 'Pechincha', desc: 'Compre algo com o Mercador Wen na vila.', evento: 'compra', meta: 1, recompensa: [['consumivel_alimento', 2]] },
  { id: 'contrato', nome: 'Laço Espiritual', desc: 'Conquiste um Corcel de Chifre: aproxime-se andando (sem correr) e ofereça Pãezinhos no Vapor até a confiança chegar a 100%.', evento: 'besta', meta: 1, recompensa: [['consumivel_alimento', 3], ['recurso_cristais', 2]] },
  { id: 'cavalgada', nome: 'Vento no Galope', desc: 'Cavalgue 200 metros no seu corcel.', evento: 'montaria', meta: 200, recompensa: [['consumivel_pilula_qi', 2]] },
  { id: 'ruptura', nome: 'Primeira Ruptura', desc: 'Alcance o reino Despertar do Qi.', evento: 'reino', meta: 1, recompensa: [['artefato_anel', 1]] },
];

export function createQuestState() {
  return Object.fromEntries(QUESTS.map((q) => [q.id, { progresso: 0, concluida: false, entregue: false }]));
}

/** Avança missões do evento. Devolve as missões concluídas agora. */
export function advance(state, evento, qtd = 1) {
  const done = [];
  for (const q of QUESTS) {
    const s = state[q.id];
    if (q.evento !== evento || s.concluida) continue;
    s.progresso = Math.min(q.meta, s.progresso + qtd);
    if (s.progresso >= q.meta) {
      s.concluida = true;
      done.push(q);
    }
  }
  return done;
}

export function claim(state, inv, questId) {
  const q = QUESTS.find((x) => x.id === questId);
  const s = state[questId];
  if (!q || !s.concluida || s.entregue) return { ok: false, motivo: 'indisponivel' };
  const novas = q.recompensa.filter(([id]) => !inv.pilhas.some((p) => p.id === id)).length;
  if (inv.pilhas.length + novas > CAPACITY) return { ok: false, motivo: 'mochila_cheia' };
  for (const [id, qtd] of q.recompensa) addItem(inv, id, qtd);
  s.entregue = true;
  return { ok: true, recompensa: q.recompensa };
}
