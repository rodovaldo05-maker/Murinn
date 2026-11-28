import { describe, expect, it } from 'vitest';
import { botoesDaPostura, compativel, defaultLoadoutState, equiparTecnica, migrateLoadout, removerTecnica } from '../src/game/Loadout.js';

describe('posturas e conjuntos de técnicas', () => {
  it('cada postura mostra seus próprios botões', () => {
    const st = defaultLoadoutState();
    const espada = botoesDaPostura({ ...st, postura: 'arma' });
    const punhos = botoesDaPostura({ ...st, postura: 'punhos' });
    const nada = botoesDaPostura({ ...st, postura: 'nada' });
    expect(espada.slots.map((s) => s?.tecnica)).toContain('corte_qi');
    expect(punhos.slots.map((s) => s?.tecnica)).toContain('punhos_dragao');
    expect(nada.slots.every((s) => s.acao)).toBe(true); // só ações básicas, sem técnicas
    expect(nada.defesa).toBeNull();
    expect(nada.esquiva).toBeNull();
  });

  it('técnicas de defesa e esquiva vão para os botões próprios', () => {
    const st = defaultLoadoutState();
    expect(botoesDaPostura({ ...st, postura: 'arma' }).esquiva).toBe('estocada_relampago');
    expect(botoesDaPostura({ ...st, postura: 'punhos' }).defesa).toBe('pele_bronze');
    const r = equiparTecnica(st, 'espada', 'espelho_lamina', 0);
    expect(r.botao).toBe('defesa');
    expect(st.conjuntos.espada.slots[0]).toBe('corte_qi'); // o slot de ataque não muda
  });

  it('não aceita técnica de outro estilo', () => {
    const st = defaultLoadoutState();
    expect(compativel('punhos_dragao', 'arma')).toBe(false);
    expect(compativel('lancas_gelo', 'arma')).toBe(true); // geral
    expect(equiparTecnica(st, 'espada', 'punhos_dragao', 1).ok).toBe(false);
  });

  it('equipar troca de slot sem duplicar e remover esvazia', () => {
    const st = defaultLoadoutState();
    equiparTecnica(st, 'espada', 'corte_qi', 2);
    const slots = st.conjuntos.espada.slots;
    expect(slots.filter((x) => x === 'corte_qi')).toHaveLength(1);
    expect(slots[2]).toBe('corte_qi');
    removerTecnica(st, 'espada', 2);
    expect(st.conjuntos.espada.slots[2]).toBeNull();
  });

  it('migra save antigo com barra de técnicas', () => {
    const st = migrateLoadout({ barra: ['corte_qi', 'palma_flamejante'] });
    expect(st.barra).toHaveLength(16);
    expect(st.barra[0]).toBe('#maos');
    expect(st.postura).toBe('arma');
    expect(st.conjuntos.espada.slots).toHaveLength(4);
  });
});
