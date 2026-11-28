// Garante dano único por (ataque, alvo), inclusive com janelas ativas de vários ticks.
export class HitRegistry {
  constructor() {
    this.hits = new Map(); // attackId -> Set(targetId)
    this.nextAttackId = 1;
  }

  newAttack() {
    const id = this.nextAttackId++;
    this.hits.set(id, new Set());
    return id;
  }

  /** Retorna true apenas na primeira vez que o par é registrado. */
  tryHit(attackId, targetId) {
    const set = this.hits.get(attackId);
    if (!set || set.has(targetId)) return false;
    set.add(targetId);
    return true;
  }

  release(attackId) {
    this.hits.delete(attackId);
  }

  get open() {
    return this.hits.size;
  }
}

/** Dano = potência × escala de ataque × execução, com mitigação limitada pela defesa. */
export function computeDamage(potencia, ataque, defesa, { execucao = 1, defendendo = false } = {}) {
  const escala = 1 + ataque / 40;
  const bruto = potencia * escala * execucao;
  const mitigacao = Math.min(0.6, defesa / (defesa + 40));
  let dano = bruto * (1 - mitigacao);
  if (defendendo) dano *= 0.3;
  return Math.max(1, Math.round(dano));
}
