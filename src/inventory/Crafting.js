// Fabricação transacional: reserva os insumos ao começar, entrega o produto ao terminar e
// devolve tudo se o trabalho for interrompido. Nada é criado ou perdido no meio do caminho.
import recipes from '../data/recipes.json';
import { CAPACITY, addItem, countItem, removeItem } from './Inventory.js';

export const RECEITAS = recipes.receitas;
export const ESTACOES = recipes.estacoes;

export function podeFabricar(inv, id) {
  const r = RECEITAS[id];
  if (!r) return { ok: false, motivo: 'desconhecida' };
  for (const [item, qtd] of r.insumos) if (countItem(inv, item) < qtd) return { ok: false, motivo: 'insumos' };
  return { ok: true };
}

/** Começa: retira os insumos e devolve o "pedido" que guarda a reserva. */
export function iniciar(inv, id) {
  const ok = podeFabricar(inv, id);
  if (!ok.ok) return ok;
  const r = RECEITAS[id];
  for (const [item, qtd] of r.insumos) removeItem(inv, item, qtd);
  return { ok: true, pedido: { id, reservado: r.insumos.map(([i, q]) => [i, q]), t: 0, duracao: r.duracao } };
}

/** Conclui: entrega o produto. Sem espaço na mochila, devolve os insumos (nada se perde). */
export function concluir(inv, pedido) {
  const [item, qtd] = RECEITAS[pedido.id].produto;
  const novo = !inv.pilhas.some((p) => p.id === item);
  if (novo && inv.pilhas.length >= CAPACITY) {
    cancelar(inv, pedido);
    return { ok: false, motivo: 'mochila_cheia' };
  }
  addItem(inv, item, qtd);
  pedido.reservado = [];
  return { ok: true, produto: [item, qtd] };
}

/** Cancela: devolve exatamente o que foi reservado. */
export function cancelar(inv, pedido) {
  for (const [item, qtd] of pedido.reservado) addItem(inv, item, qtd);
  pedido.reservado = [];
}

/** Compra transacional: só retira as pedras se o item couber na mochila. */
export function comprar(inv, loja, id, preco) {
  const est = loja[id] ?? 0;
  if (est <= 0) return { ok: false, motivo: 'sem_estoque' };
  if (countItem(inv, 'item_pedras_espirituais') < preco) return { ok: false, motivo: 'sem_pedras' };
  const novo = !inv.pilhas.some((p) => p.id === id);
  if (novo && inv.pilhas.length >= CAPACITY) return { ok: false, motivo: 'mochila_cheia' };
  removeItem(inv, 'item_pedras_espirituais', preco);
  addItem(inv, id, 1);
  loja[id] = est - 1;
  return { ok: true };
}

export function vender(inv, id, preco) {
  if (countItem(inv, id) < 1) return { ok: false, motivo: 'ausente' };
  if (Object.values(inv.equipado).includes(id) && countItem(inv, id) < 1) return { ok: false, motivo: 'equipado' };
  removeItem(inv, id, 1);
  addItem(inv, 'item_pedras_espirituais', preco);
  return { ok: true };
}
