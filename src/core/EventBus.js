// Barramento de eventos tipados. Cada evento recebe id sequencial, tick da simulação e entidade.
export class EventBus {
  constructor() {
    this.listeners = new Map();
    this.nextId = 1;
    this.tick = 0;
    this.history = [];
    this.historyLimit = 200;
  }

  on(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
    return () => this.listeners.get(type).delete(fn);
  }

  emit(type, entity, payload = {}) {
    const event = { id: this.nextId++, type, tick: this.tick, entity, payload };
    this.history.push(event);
    if (this.history.length > this.historyLimit) this.history.shift();
    const set = this.listeners.get(type);
    if (set) for (const fn of set) fn(event);
    const any = this.listeners.get('*');
    if (any) for (const fn of any) fn(event);
    return event;
  }
}
