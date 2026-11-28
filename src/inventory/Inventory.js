// Inventário e equipamento com operações atômicas (valida tudo antes de alterar).
import itemsData from '../data/items.json';

export const ITEMS = itemsData.itens;
export const SLOTS = itemsData.slots;
export const CAPACITY = 30;

export function createInventory() {
  const inv = { pilhas: [], equipado: {} };
  for (const [id, qtd] of itemsData.inventarioInicial) addItem(inv, id, qtd);
  inv.equipado = { ...itemsData.equipamentoInicial };
  return inv;
}

export function countItem(inv, id) {
  return inv.pilhas.filter((p) => p.id === id).reduce((s, p) => s + p.qtd, 0);
}

export function addItem(inv, id, qtd = 1) {
  if (!ITEMS[id]) throw new Error(`item desconhecido: ${id}`);
  if (qtd <= 0) return false;
  const pilha = inv.pilhas.find((p) => p.id === id);
  if (pilha) {
    pilha.qtd += qtd;
    return true;
  }
  if (inv.pilhas.length >= CAPACITY) return false;
  inv.pilhas.push({ id, qtd });
  return true;
}

export function removeItem(inv, id, qtd = 1) {
  if (countItem(inv, id) < qtd) return false;
  const pilha = inv.pilhas.find((p) => p.id === id);
  pilha.qtd -= qtd;
  if (pilha.qtd <= 0) inv.pilhas.splice(inv.pilhas.indexOf(pilha), 1);
  return true;
}

/** Equipa um item da mochila; o item anterior do slot volta para a mochila. */
export function equip(inv, id) {
  const item = ITEMS[id];
  if (!item?.slot) return { ok: false, motivo: 'nao_equipavel' };
  if (countItem(inv, id) < 1) return { ok: false, motivo: 'ausente' };
  const anterior = inv.equipado[item.slot];
  if (anterior) {
    const pilhaSome = countItem(inv, id) === 1;
    const anteriorTemPilha = inv.pilhas.some((p) => p.id === anterior);
    if (!pilhaSome && !anteriorTemPilha && inv.pilhas.length >= CAPACITY) {
      return { ok: false, motivo: 'mochila_cheia' };
    }
  }
  removeItem(inv, id, 1);
  if (anterior) addItem(inv, anterior, 1);
  inv.equipado[item.slot] = id;
  return { ok: true, anterior };
}

export function unequip(inv, slot) {
  const id = inv.equipado[slot];
  if (!id) return { ok: false, motivo: 'vazio' };
  if (!addItem(inv, id, 1)) return { ok: false, motivo: 'mochila_cheia' };
  delete inv.equipado[slot];
  return { ok: true };
}

export function equipmentBonus(inv) {
  const total = { ataque: 0, defesa: 0, qiMax: 0, agilidade: 0, alcance: 0 };
  for (const id of Object.values(inv.equipado)) {
    const bonus = ITEMS[id]?.bonus ?? {};
    for (const [k, v] of Object.entries(bonus)) total[k] = (total[k] ?? 0) + v;
  }
  return total;
}
