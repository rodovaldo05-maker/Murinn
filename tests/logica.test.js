import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/Rng.js';
import {
  SESSION_CAP_FACTOR, attemptBreakthrough, createCultivationState, decayRepetitions, gainProgress, progressNeeded,
} from '../src/cultivation/Cultivation.js';
import { HitRegistry, computeDamage } from '../src/combat/HitRegistry.js';
import {
  CAPACITY, addItem, countItem, createInventory, equip, removeItem, unequip,
} from '../src/inventory/Inventory.js';
import { checksum, deserialize, migrate, serialize } from '../src/persistence/SaveManager.js';

describe('cultivo', () => {
  it('sobe de estágio ao completar o progresso', () => {
    const s = createCultivationState();
    for (let t = 0; t < 2000 && s.estagio === 1; t += 61) gainProgress(s, `fonte${t}`, 50, {}, t);
    expect(s.estagio).toBe(2);
  });

  it('aplica retornos decrescentes para a mesma fonte, com piso', () => {
    const s = createCultivationState();
    const primeiro = gainProgress(s, 'soco', 2, {}, 0);
    let ultimo = 0;
    // Cada chamada numa janela nova: só a penalidade por repetição atua (sem o limite por minuto).
    for (let i = 1; i <= 60; i++) ultimo = gainProgress(s, 'soco', 2, {}, i * 61);
    expect(ultimo).toBeLessThan(primeiro * 0.5);
    expect(ultimo).toBeGreaterThanOrEqual(primeiro * 0.39); // nunca cai abaixo de 40%
  });

  it('fonte contínua conta repetição por segundo, não por quadro', () => {
    const s = createCultivationState();
    for (let i = 0; i < 60; i++) gainProgress(s, 'meditacao', 3.2 / 60, { peso: 1 / 60 }, i / 60);
    expect(s.repeticoes.meditacao).toBeCloseTo(1, 5);
  });

  it('ritmo: meditar sobe o 1º estágio em menos de 30 s', () => {
    const s = createCultivationState();
    let t = 0;
    while (s.estagio === 1 && t < 120) {
      gainProgress(s, 'meditacao', 3.2 / 60, { peso: 1 / 60 }, t);
      decayRepetitions(s, 1 / 60);
      t += 1 / 60;
    }
    expect(t).toBeLessThan(30);
  });

  it('limita o ganho por janela de sessão (anti-spam)', () => {
    const s = createCultivationState();
    let total = 0;
    for (let i = 0; i < 500; i++) total += gainProgress(s, `f${i}`, 50, {}, 0);
    // O limite acompanha o custo do estágio atual (o maior da janela).
    expect(total).toBeLessThanOrEqual(progressNeeded(0, s.estagio) * SESSION_CAP_FACTOR + 1e-9);
    expect(total).toBeGreaterThan(0);
  });

  it('descanso restaura a novidade', () => {
    const s = createCultivationState();
    for (let i = 0; i < 20; i++) gainProgress(s, 'soco', 1, {}, 0);
    decayRepetitions(s, 120);
    expect(s.repeticoes.soco).toBeUndefined();
  });

  it('ruptura exige perfeição e a falha é recuperável', () => {
    const s = createCultivationState();
    expect(attemptBreakthrough(s, createRng(1)).motivo).toBe('requisito');
    s.estagio = 9;
    s.perfeicao = true;
    s.progresso = progressNeeded(0, 9);
    const falha = attemptBreakthrough(s, { next: () => 0.99 });
    expect(falha.ok).toBe(false);
    expect(s.reino).toBe(0);
    expect(s.progresso).toBeGreaterThan(0);
    expect(s.estabilidade).toBe(60);
    s.perfeicao = true;
    const sucesso = attemptBreakthrough(s, { next: () => 0 });
    expect(sucesso.ok).toBe(true);
    expect(s.reino).toBe(1);
    expect(s.estagio).toBe(1);
  });
});

describe('combate', () => {
  it('1000 ataques em vários ticks nunca causam dano duplicado', () => {
    const reg = new HitRegistry();
    let danos = 0;
    for (let a = 0; a < 1000; a++) {
      const id = reg.newAttack();
      for (let tick = 0; tick < 8; tick++) {
        for (const alvo of ['boneco1', 'boneco2']) if (reg.tryHit(id, alvo)) danos++;
      }
      reg.release(id);
    }
    expect(danos).toBe(2000);
    expect(reg.open).toBe(0);
  });

  it('defesa e mitigação reduzem o dano, que nunca é zero', () => {
    const normal = computeDamage(20, 10, 0);
    const blindado = computeDamage(20, 10, 40);
    const defendendo = computeDamage(20, 10, 0, { defendendo: true });
    expect(blindado).toBeLessThan(normal);
    expect(defendendo).toBeLessThan(normal);
    expect(computeDamage(1, 0, 9999)).toBe(1);
  });
});

describe('inventário', () => {
  it('não remove mais do que existe', () => {
    const inv = createInventory();
    const qtd = countItem(inv, 'consumivel_pilula_cura');
    expect(removeItem(inv, 'consumivel_pilula_cura', qtd + 1)).toBe(false);
    expect(countItem(inv, 'consumivel_pilula_cura')).toBe(qtd);
  });

  it('equipar troca o item e devolve o anterior', () => {
    const inv = createInventory();
    expect(inv.equipado.arma).toBe('arma_espada_reta');
    expect(equip(inv, 'arma_sabre').ok).toBe(true);
    expect(inv.equipado.arma).toBe('arma_sabre');
    expect(countItem(inv, 'arma_espada_reta')).toBe(1);
    expect(countItem(inv, 'arma_sabre')).toBe(0);
  });

  it('não desequipa com a mochila cheia', () => {
    const inv = createInventory();
    const ids = ['recurso_madeira', 'item_pergaminho_tecnica'];
    while (inv.pilhas.length < CAPACITY) {
      inv.pilhas.push({ id: ids[inv.pilhas.length % 2], qtd: 1, extra: inv.pilhas.length });
    }
    expect(unequip(inv, 'arma').ok).toBe(false);
    expect(inv.equipado.arma).toBe('arma_espada_reta');
    expect(addItem(inv, 'consumivel_antidoto', 1)).toBe(true); // empilha em pilha existente
  });
});

describe('save', () => {
  it('serializa, valida checksum e recupera', () => {
    const dados = { cultivo: { reino: 2 }, pos: [1, 2, 3] };
    expect(deserialize(serialize(dados))).toEqual(dados);
  });

  it('rejeita arquivo corrompido', () => {
    const texto = serialize({ a: 1 });
    const corrompido = texto.replace('"a\\":1', '"a\\":2');
    expect(() => deserialize(corrompido)).toThrow();
    expect(checksum('abc')).not.toBe(checksum('abd'));
  });

  it('migra a versão 0', () => {
    const data = migrate({ schemaVersion: 0, data: { cultivo: { reino: 1 } } });
    expect(data.cultivo.estabilidade).toBe(50);
  });
});
