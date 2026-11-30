import { describe, expect, it } from 'vitest';
import { addXp, bonusTreino, createTrainingState, maxNivel, migrateTraining, xpParaProximo } from '../src/game/TrainingPaths.js';

describe('caminhos de treino', () => {
  it('três caminhos começam no nível 1, sem bônus', () => {
    const s = createTrainingState();
    expect(Object.keys(s)).toEqual(['fisico', 'corporal', 'alma']);
    expect(bonusTreino(s)).toEqual({ ataque: 0, folegoMax: 0, agilidade: 0, defesa: 0, vidaMax: 0, qiMax: 0, regenQi: 0, danoTecnica: 0 });
  });

  it('sobe de nível e guarda o excedente, sem afetar os outros caminhos', () => {
    const s = createTrainingState();
    const subiu = addXp(s, 'corporal', xpParaProximo(1) + xpParaProximo(2) + 5);
    expect(subiu).toEqual([2, 3]);
    expect(s.corporal).toEqual({ nivel: 3, xp: 5 });
    expect(s.fisico.nivel).toBe(1);
    expect(bonusTreino(s).defesa).toBe(4);
    expect(bonusTreino(s).vidaMax).toBe(30);
  });

  it('para no nível máximo de cada caminho', () => {
    const s = createTrainingState();
    addXp(s, 'corporal', 1e9);
    expect(s.corporal.nivel).toBe(maxNivel('corporal'));
    expect(addXp(s, 'corporal', 100)).toEqual([]);
    expect(s.corporal.xp).toBe(0);
  });

  it('migra save sem caminhos', () => {
    expect(migrateTraining(undefined).alma).toEqual({ nivel: 1, xp: 0 });
    expect(migrateTraining({ fisico: { nivel: 4, xp: 3 } }).fisico).toEqual({ nivel: 4, xp: 3 });
  });
});
