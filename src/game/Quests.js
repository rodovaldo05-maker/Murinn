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
