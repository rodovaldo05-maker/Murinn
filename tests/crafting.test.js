import { describe, expect, it } from 'vitest';
import { cancelar, comprar, concluir, iniciar, vender } from '../src/inventory/Crafting.js';
import { CAPACITY, countItem, createInventory } from '../src/inventory/Inventory.js';

const total = (inv) => inv.pilhas.reduce((n, p) => n + p.qtd, 0);

describe('fabricação transacional', () => {
  it('reserva ao começar e entrega ao concluir', () => {
    const inv = createInventory();
    const ervas = countItem(inv, 'recurso_ervas');
    const pilulas = countItem(inv, 'consumivel_pilula_cura');
    const r = iniciar(inv, 'rc_pilula_cura');
    expect(r.ok).toBe(true);
    expect(countItem(inv, 'recurso_ervas')).toBe(ervas - 2);
    concluir(inv, r.pedido);
    expect(countItem(inv, 'consumivel_pilula_cura')).toBe(pilulas + 2);
  });

  it('interromper devolve exatamente os insumos', () => {
    const inv = createInventory();
    const antes = total(inv);
    const r = iniciar(inv, 'rc_elixir');
    cancelar(inv, r.pedido);
    expect(total(inv)).toBe(antes);
    cancelar(inv, r.pedido); // cancelar duas vezes não duplica
    expect(total(inv)).toBe(antes);
  });

  it('sem insumos não começa', () => {
    const inv = createInventory();
    expect(iniciar(inv, 'rc_lamina_jade').ok).toBe(false);
  });

  it('mochila cheia devolve os insumos em vez de perder', () => {
    const inv = createInventory();
    const r = iniciar(inv, 'rc_elmo');
    expect(r.ok).toBe(true);
    inv.pilhas = inv.pilhas.filter((p) => p.id !== 'armadura_elmo');
    while (inv.pilhas.length < CAPACITY) inv.pilhas.push({ id: 'recurso_madeira', qtd: 1 });
    const minerio = countItem(inv, 'recurso_minerio');
    expect(concluir(inv, r.pedido).ok).toBe(false);
    expect(countItem(inv, 'recurso_minerio')).toBe(minerio + 3);
  });

  it('comprar e vender conservam pedras e estoque', () => {
    const inv = createInventory();
    const loja = { talisma_fogo: 1 };
    const pedras = countItem(inv, 'item_pedras_espirituais');
    expect(comprar(inv, loja, 'talisma_fogo', 18).ok).toBe(true);
    expect(countItem(inv, 'item_pedras_espirituais')).toBe(pedras - 18);
    expect(comprar(inv, loja, 'talisma_fogo', 18).motivo).toBe('sem_estoque');
    vender(inv, 'recurso_ervas', 2);
    expect(countItem(inv, 'item_pedras_espirituais')).toBe(pedras - 16);
  });
});
