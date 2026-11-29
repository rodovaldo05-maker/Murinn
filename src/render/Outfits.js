// Perfis de proporção (medidas do corpo-base NEXUS), peles e trajes.
export const PROFILES = {
  padrao: { nome: 'Padrão', chest: [1, 1], waist: [1, 1], shoulder: 1, arm: 1, forearm: 1, hand: 1, hip: 1, thigh: 1, calf: 1, foot: 1, neck: 1, height: 1, muscle: 0.45, fat: 0, female: false },
  feminino: { nome: 'Feminino', chest: [0.84, 0.88], waist: [0.72, 0.84], shoulder: 0.84, arm: 0.84, forearm: 0.85, hand: 0.88, hip: 1.13, thigh: 0.98, calf: 0.9, foot: 0.92, neck: 0.8, height: 0.98, muscle: 0.28, fat: 0, female: true },
  musculoso: { nome: 'Musculoso', chest: [1.18, 1.15], waist: [1.07, 1.1], shoulder: 1.14, arm: 1.2, forearm: 1.22, hand: 1.15, hip: 1.09, thigh: 1.2, calf: 1.17, foot: 1.08, neck: 1.2, height: 1.03, muscle: 0.97, fat: 0, female: false },
  largo: { nome: 'Largo', chest: [1.3, 1.26], waist: [1.42, 1.5], shoulder: 1.2, arm: 1.22, forearm: 1.26, hand: 1.2, hip: 1.3, thigh: 1.3, calf: 1.18, foot: 1.16, neck: 1.38, height: 1.02, muscle: 0.55, fat: 1, female: false },
};

export const SKINS = { clara: 0xe2b48c, morena: 0xc68b5e, escura: 0x8a5a3c, palida: 0xeccfb4 };

export const OUTFITS = {
  heroi: { nome: 'Discípulo', tipo: 'tunica', robe: 0x1d1a20, robe2: 0x2c2832, trim: 0xd4a23a, sash: 0x9e1f22, pants: 0x232026, boots: 0x15121a, wrap: 0xcdbf9f, hair: 0x15121a, eye: 0x3a2416, cabelo: 'coque' },
  bandido: { nome: 'Bandido', tipo: 'colete', robe: 0x5b3a26, robe2: 0x3e2a1c, trim: 0x8a6a3a, sash: 0x7a1518, pants: 0x3a2c22, boots: 0x1e1610, wrap: 0x9a8a70, hair: 0x2a1c14, eye: 0x2a1c14, cabelo: 'bandana' },
  mestre: { nome: 'Mestre Lâmina Rubra', tipo: 'manto', robe: 0x3a0f14, robe2: 0x1a0a0c, trim: 0xd4a23a, sash: 0x111111, pants: 0x1a0c0e, boots: 0x0e0e0e, wrap: 0x8a7050, hair: 0xd8d8d8, eye: 0x7a1010, cabelo: 'longo', barba: true, ombreiras: true },
  monge: { nome: 'Monge Carmesim', tipo: 'monge', robe: 0xb92b40, robe2: 0xe8dcc0, trim: 0xe7b66a, sash: 0xe7b66a, pants: 0x221d24, boots: 0x15121a, wrap: 0xe8dcc0, hair: 0x15121a, eye: 0x3a2416, cabelo: 'raspado' },
  aldeao: { nome: 'Aldeão', tipo: 'tunica', robe: 0x6a7a5a, robe2: 0x4a5a3a, trim: 0xb8a070, sash: 0x5a4030, pants: 0x4a3e30, boots: 0x2a2018, wrap: 0xb8a888, hair: 0x2a1c14, eye: 0x2a1c14, cabelo: 'curto' },
  aldea: { nome: 'Aldeã', tipo: 'tunica', robe: 0x8a4a5a, robe2: 0x6a3a4a, trim: 0xe0c080, sash: 0x3a5a7a, pants: 0x4a3040, boots: 0x2a1820, wrap: 0xd0c0a0, hair: 0x1a1010, eye: 0x2a1c14, cabelo: 'coque' },
  mercador: { nome: 'Mercador', tipo: 'manto', robe: 0x2a4a7a, robe2: 0x1a3060, trim: 0xd4a23a, sash: 0xd4a23a, pants: 0x1a2030, boots: 0x111111, wrap: 0xd4a23a, hair: 0x555555, eye: 0x2a1c14, cabelo: 'longo', barba: true },
  ferreiro: { nome: 'Ferreiro', tipo: 'colete', robe: 0x3a2a20, robe2: 0x2a1e18, trim: 0x8a6a4a, sash: 0x7a1518, pants: 0x2a2420, boots: 0x111111, wrap: 0x6a5a4a, hair: 0x1a1210, eye: 0x2a1c14, cabelo: 'bandana' },
  base: { nome: 'Corpo base', tipo: 'nenhuma', robe: 0, robe2: 0, trim: 0, sash: 0, pants: 0, boots: 0, wrap: 0, hair: 0x2a2228, eye: 0x2a2228, cabelo: 'curto', neutro: true },
};
