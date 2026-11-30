import { describe, expect, it } from 'vitest';
import skills from '../src/data/skills.json';
import {
  botoesDaPostura, comboAtual, compativel, conjuntoAtual, defaultLoadoutState, equiparTecnica, ESTILOS, migrateLoadout, removerTecnica,
} from '../src/game/Loadout.js';

const com = (st, extra) => ({ ...st, inventario: { equipado: { arma: 'arma_espada_reta' } }, ...extra });
const tecs = (b) => b.slots.map((s) => s?.tecnica).filter(Boolean);

describe('posturas, estilos e conjuntos', () => {
  it('cada postura mostra seus próprios botões', () => {
    const st = defaultLoadoutState();
    expect(tecs(botoesDaPostura(com(st, { postura: 'arma' })))).toContain('corte_qi');
    expect(tecs(botoesDaPostura(com(st, { postura: 'punhos' })))).toContain('cem_punhos');
    expect(tecs(botoesDaPostura(com(st, { postura: 'selo' })))).toContain('passo_vazio');
    const nada = botoesDaPostura(com(st, { postura: 'nada' }));
    expect(nada.slots.every((s) => s.acao)).toBe(true);
    expect(nada.defesa).toBeNull();
  });

  it('punhos só têm técnicas físicas; magia fica no selo', () => {
    for (const [id, t] of Object.entries(skills.tecnicas)) {
      if (t.estilo === 'punho') expect(t.elemento, id).toBe('fisico');
      if (['projetil', 'leque', 'campo', 'cura', 'voo', 'teleporte'].includes(t.tipo) && !['espada', 'sabre', 'lanca'].includes(t.estilo)) expect(t.estilo, id).toBe('selo');
    }
  });

  it('o estilo de luta muda combo e técnicas', () => {
    const st = defaultLoadoutState();
    const golpes = (estilo) => comboAtual(com(st, { postura: 'punhos', estiloPunho: estilo })).map((g) => g.golpe);
    expect(golpes('tigre')).toContain('ombrada');
    expect(golpes('garca')).toContain('rasteira');
    expect(golpes('urso')).toContain('projecao');
    expect(tecs(botoesDaPostura(com(st, { postura: 'punhos', estiloPunho: 'urso' })))).toContain('agarrao_urso');
    expect(compativel('chute_tornado', 'punho_tigre')).toBe(false);
    expect(compativel('chute_tornado', 'punho_garca')).toBe(true);
  });

  it('cada classe de arma tem estilo e combo próprios', () => {
    const st = defaultLoadoutState();
    const lanca = com(st, { postura: 'arma', inventario: { equipado: { arma: 'arma_lanca' } } });
    expect(conjuntoAtual(lanca)).toBe('lanca');
    expect(comboAtual(lanca).map((g) => g.golpe)).toContain('ln_varredura');
    expect(tecs(botoesDaPostura(lanca))).toContain('varredura_dragao');
    expect(conjuntoAtual(com(st, { postura: 'arma', inventario: { equipado: { arma: 'arma_lamina_jade' } } }))).toBe('sabre');
    expect(compativel('corte_qi', 'lanca')).toBe(false);
    for (const e of Object.values(ESTILOS.armas)) expect(e.combo.length).toBeGreaterThanOrEqual(4);
  });

  it('técnicas de defesa e esquiva vão para os botões próprios', () => {
    const st = defaultLoadoutState();
    expect(botoesDaPostura(com(st, { postura: 'arma' })).esquiva).toBe('estocada_relampago');
    const r = equiparTecnica(st, 'espada', 'espelho_lamina', 0);
    expect(r.botao).toBe('defesa');
    expect(st.conjuntos.espada.slots[0]).toBe('corte_qi');
  });

  it('equipar troca de slot sem duplicar e remover esvazia', () => {
    const st = defaultLoadoutState();
    equiparTecnica(st, 'espada', 'corte_qi', 2);
    expect(st.conjuntos.espada.slots.filter((x) => x === 'corte_qi')).toHaveLength(1);
    removerTecnica(st, 'espada', 2);
    expect(st.conjuntos.espada.slots[2]).toBeNull();
  });

  it('migra save antigo: conjuntos novos e selo na barra', () => {
    const barra = ['#maos', '#arma', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', null, null, null];
    const st = migrateLoadout({ barra, conjuntos: { espada: { slots: ['lancas_gelo'] }, punhos: {} } });
    expect(st.barra).toContain('#selo');
    expect(st.barra[13]).toBe('#selo');
    expect(st.conjuntos.punho_tigre.slots).toHaveLength(4);
    expect(st.conjuntos.espada.slots).toContain('corte_qi');
    expect(st.estiloPunho).toBe('tigre');
  });

  it('todas as técnicas dos conjuntos iniciais existem e são compatíveis', () => {
    const st = defaultLoadoutState();
    for (const [c, conj] of Object.entries(st.conjuntos)) {
      for (const id of [...conj.slots, conj.defesa, conj.esquiva].filter(Boolean)) expect(compativel(id, c), `${c}:${id}`).toBe(true);
    }
  });
});
