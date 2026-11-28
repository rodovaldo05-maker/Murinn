// Salvamento offline versionado, com migração e checksum contra arquivo corrompido.
export const SAVE_VERSION = 1;
const KEY = 'murim.save.v1';
const BACKUP_KEY = 'murim.save.backup';

export function checksum(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function serialize(data) {
  const body = JSON.stringify({ schemaVersion: SAVE_VERSION, salvoEm: Date.now(), data });
  return JSON.stringify({ body, sum: checksum(body) });
}

export function deserialize(text) {
  const wrapper = JSON.parse(text);
  if (checksum(wrapper.body) !== wrapper.sum) throw new Error('checksum inválido');
  const parsed = JSON.parse(wrapper.body);
  return migrate(parsed);
}

// Migrações por versão. Versões futuras adicionam passos aqui sem apagar os anteriores.
export function migrate(parsed) {
  let { schemaVersion, data } = parsed;
  if (schemaVersion === 0) {
    data = { ...data, cultivo: { ...data.cultivo, estabilidade: data.cultivo?.estabilidade ?? 50 } };
    schemaVersion = 1;
  }
  if (schemaVersion !== SAVE_VERSION) throw new Error(`versão de save não suportada: ${schemaVersion}`);
  return data;
}

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function save(data) {
  const ls = storage();
  if (!ls) return false;
  try {
    const atual = ls.getItem(KEY);
    if (atual) ls.setItem(BACKUP_KEY, atual);
    ls.setItem(KEY, serialize(data));
    return true;
  } catch {
    return false;
  }
}

export function load() {
  const ls = storage();
  if (!ls) return null;
  for (const key of [KEY, BACKUP_KEY]) {
    const text = ls.getItem(key);
    if (!text) continue;
    try {
      return deserialize(text);
    } catch (err) {
      console.warn(`[save] ${key} ignorado:`, err.message);
    }
  }
  return null;
}

export function clearSave() {
  const ls = storage();
  ls?.removeItem(KEY);
  ls?.removeItem(BACKUP_KEY);
}
