// Poses procedurais: rotações euler [x, y, z] por articulação. X positivo leva o membro para trás.
// Aplicadas aos corpos NEXUS pelo NexusRig (src/render/NexusRig.js). Convenções:
//   ua/fa/th negativos = para a frente · sh positivo = dobra o joelho · chest x positivo = inclina à frente
//   drop = descida do quadril em metros · punho 0 aberto, 1 fechado.

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ease = {
  inOut: (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); },
  out: (x) => { const t = clamp01(x); return 1 - (1 - t) ** 3; },
  in: (x) => { const t = clamp01(x); return t * t * t; },
  // Passa um pouco do alvo e volta: dá peso ao impacto.
  back: (x) => { const t = clamp01(x); const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
const mix = (a, b, t) => a.map((v, i) => v + ((b[i] ?? 0) - v) * t);

/** Mistura duas poses (todas as chaves), t 0..1. */
export function blendPose(a, b, t) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[k];
    const vb = b[k];
    if (Array.isArray(va) || Array.isArray(vb)) out[k] = mix(va ?? [0, 0, 0], vb ?? [0, 0, 0], t);
    else out[k] = (va ?? 0) + ((vb ?? 0) - (va ?? 0)) * t;
  }
  return out;
}

// ---------------------------------------------------------------- Parado

/** Parado: respiração, troca lenta de peso entre as pernas e olhar que varre o entorno. */
export function poseIdle(t, armado = true) {
  const breath = Math.sin(t * 1.9);
  const shift = Math.sin(t * 0.55); // troca de peso
  const look = Math.sin(t * 0.37) * 0.25;
  const base = {
    pelvis: [0, 0.05, shift * 0.035],
    spine: [0.02 + breath * 0.012, -0.04, -shift * 0.03],
    chest: [breath * 0.025, -0.06, -shift * 0.02],
    neck: [-breath * 0.01, look * 0.4, 0],
    head: [-0.04, look * 0.6, shift * 0.02],
    thL: [-0.08, 0.05, 0.06 - shift * 0.035], shL: [0.12 + Math.max(0, shift) * 0.08, 0, 0],
    thR: [0.06, -0.05, -0.06 - shift * 0.035], shR: [0.1 + Math.max(0, -shift) * 0.08, 0, 0],
    drop: -0.025 - Math.abs(shift) * 0.01 + breath * 0.004,
  };
  if (armado) {
    // Guarda baixa: espada à frente do quadril, mão livre relaxada.
    Object.assign(base, {
      uaR: [-0.32 + breath * 0.02, 0.15, -0.22], faR: [-0.95, 0, 0], haR: [0, 0, -0.1],
      uaL: [0.05 + breath * 0.015, 0, 0.16], faL: [-0.35, 0, 0], punhoL: 0.45,
    });
  } else {
    Object.assign(base, {
      uaR: [0.04, 0, -0.14 - breath * 0.01], faR: [-0.3, 0, 0], uaL: [0.04, 0, 0.14 + breath * 0.01], faL: [-0.3, 0, 0],
      punhoL: 0.4, punhoR: 0.4,
    });
  }
  return base;
}

// ---------------------------------------------------------------- Locomoção

/**
 * Ciclo de caminhada/corrida. phase em radianos (avança com a distância percorrida);
 * k = 0 andando devagar … 1 correndo. A perna que balança dobra o joelho; a de apoio estende.
 */
export function poseRun(phase, k = 1, armado = false) {
  k = clamp01(k);
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const thighAmp = 0.45 + 0.5 * k;
  const kneeSwing = 0.75 + 1.05 * k;
  const armAmp = 0.35 + 0.55 * k;
  const elbow = -0.35 - 0.95 * k;
  const lean = 0.06 + 0.28 * k;
  // Joelho: dobra no balanço (perna indo à frente) e flexiona levemente no apoio.
  const kneeL = 0.1 + Math.max(0, c) * kneeSwing + Math.max(0, -c) * 0.12 * k;
  const kneeR = 0.1 + Math.max(0, -c) * kneeSwing + Math.max(0, c) * 0.12 * k;
  // Extensão do quadril maior no impulso (perna atrás) durante a corrida.
  const thL = -s * thighAmp + (s < 0 ? -s * 0.15 * k : 0);
  const thR = s * thighAmp + (s > 0 ? s * 0.15 * k : 0);
  const bob = 0.02 + 0.045 * k;
  const p = {
    pelvis: [0, s * (0.12 + 0.06 * k), 0],
    spine: [lean * 0.5, -s * 0.1, 0],
    chest: [lean * 0.5, -s * (0.16 + 0.08 * k), 0],
    neck: [-lean * 0.3, s * 0.06, 0],
    head: [-lean * 0.3, s * 0.08, 0],
    thL: [thL, 0, 0.03], shL: [kneeL, 0, 0],
    thR: [thR, 0, -0.03], shR: [kneeR, 0, 0],
    uaL: [s * armAmp, 0, 0.1 + 0.05 * k], faL: [elbow, 0, 0],
    uaR: [-s * armAmp, 0, -0.1 - 0.05 * k], faR: [elbow, 0, 0],
    drop: -Math.abs(s) * bob - 0.02 - 0.05 * k,
    punhoL: 0.55 + 0.3 * k, punhoR: 0.55 + 0.3 * k,
  };
  if (armado) {
    // A espada vai baixa e para trás; o braço armado balança menos.
    p.uaR = [-s * armAmp * 0.3 - 0.05 + 0.15 * k, 0.1, -0.22];
    p.faR = [-1.05 - 0.25 * k, 0, 0]; // antebraço dobrado: a ponta da lâmina não toca o chão
    p.punhoR = 1;
  }
  return p;
}

// ---------------------------------------------------------------- Salto e pouso

/** Impulso do salto (k: 0 → 1 nos primeiros instantes). */
export function poseJumpStart(k) {
  const e = ease.out(k);
  return {
    chest: [0.2 - e * 0.35, 0, 0], head: [-0.1, 0, 0],
    thL: [-0.5 + e * 0.35, 0, 0.06], shL: [0.9 - e * 0.8, 0, 0], thR: [-0.2 + e * 0.6, 0, -0.06], shR: [0.6 - e * 0.4, 0, 0],
    uaL: [0.6 - e * 1.6, 0, 0.25], uaR: [0.6 - e * 1.6, 0, -0.25], faL: [-0.5, 0, 0], faR: [-0.5, 0, 0],
    drop: -0.2 + e * 0.2,
  };
}

/** No ar: subindo recolhe as pernas; caindo estende e abre os braços para equilibrar. */
export function poseAir(vy) {
  const up = clamp01(vy / 8);
  const down = clamp01(-vy / 10);
  return {
    chest: [0.12 * up - 0.05 * down, 0, 0], head: [-0.1 * up + 0.08 * down, 0, 0],
    thL: [-0.9 * up - 0.35 * down - 0.2, 0, 0.08], shL: [1.3 * up + 0.35 * down + 0.2, 0, 0],
    thR: [-0.2 * up + 0.15 * down, 0, -0.08], shR: [0.9 * up + 0.3 * down + 0.15, 0, 0],
    uaL: [-0.5 * up - 0.2 * down, 0, 0.45 + 0.5 * down], faL: [-0.6, 0, 0],
    uaR: [-0.6 * up - 0.2 * down, 0, -0.45 - 0.5 * down], faR: [-0.7, 0, 0],
    punhoL: 0.5, punhoR: 0.6,
  };
}

/** Pouso amortecido: k vai de 1 (impacto) a 0 (recuperado). */
export function poseLand(k, forca = 1) {
  const e = ease.inOut(k) * forca;
  return {
    chest: [0.35 * e, 0, 0], head: [-0.2 * e, 0, 0],
    thL: [-0.75 * e, 0, 0.08], shL: [1.35 * e, 0, 0], thR: [-0.55 * e, 0, -0.08], shR: [1.15 * e, 0, 0],
    uaL: [-0.3 * e, 0, 0.35 * e + 0.1], uaR: [-0.3 * e, 0, -0.35 * e - 0.1], faL: [-0.6, 0, 0], faR: [-0.6, 0, 0],
    drop: -0.3 * e,
  };
}

// ---------------------------------------------------------------- Defesa, esquiva, meditação

export function poseDefend(t = 0) {
  const b = Math.sin(t * 3) * 0.01;
  return {
    pelvis: [0, 0.25, 0], spine: [0.08, 0.15, 0], chest: [0.08, 0.2, 0], head: [-0.05, -0.35, 0],
    uaR: [-1.25, 0.85, -0.25], faR: [-0.55, 0, 0], haR: [0, 0, -0.3],
    uaL: [-1.1, -0.45, 0.45], faL: [-1.45, 0, 0], punhoL: 0.9,
    thL: [-0.45, 0, 0.12], shL: [0.6, 0, 0], thR: [0.3, 0, -0.12], shR: [0.45, 0, 0], drop: -0.13 + b,
  };
}

/** Esquiva: mergulho baixo com passada longa; t em segundos dentro da esquiva (0,32 s). */
export function poseDash(t) {
  const k = clamp01(t / 0.32);
  const dive = Math.sin(k * Math.PI);
  return {
    spine: [0.35 * dive, 0, 0], chest: [0.3 * dive, 0, 0], head: [-0.35 * dive, 0, 0],
    uaL: [0.9 * dive, 0, 0.35], faL: [-0.5, 0, 0], uaR: [0.7 * dive, 0, -0.35], faR: [-0.6, 0, 0],
    thL: [-1.0 * dive, 0, 0.05], shL: [1.1 * dive, 0, 0], thR: [0.7 * dive, 0, -0.05], shR: [0.5 + 0.4 * dive, 0, 0],
    drop: -0.28 * dive,
  };
}

export function poseMeditate(t) {
  const breath = Math.sin(t * 1.2);
  return {
    spine: [0.03 + breath * 0.02, 0, 0], chest: [-0.03 + breath * 0.03, 0, 0], neck: [0.05, 0, 0], head: [0.08 - breath * 0.02, 0, 0],
    uaL: [-0.45, 0, 0.32], faL: [-1.25, 0.6, 0], uaR: [-0.45, 0, -0.32], faR: [-1.25, -0.6, 0],
    thL: [-1.5, 0, 0.75], shL: [2.4, 0, 0], thR: [-1.5, 0, -0.75], shR: [2.4, 0, 0], ftL: [0.2, 0, 0.6], ftR: [0.2, 0, -0.6],
    drop: -0.62 + 0.03 + breath * 0.012, // levita de leve com a respiração
    punhoL: 0.15, punhoR: 0.15,
  };
}

// ---------------------------------------------------------------- Técnicas

/**
 * Técnicas: p = progresso do preparo (0..1), r = progresso da liberação/recuperação (0..1).
 * Cada tipo tem gesto próprio.
 */
export function poseCast(kind, p, r = 0) {
  const w = ease.inOut(p);
  const hit = ease.out(r * 2.5) * (1 - ease.inOut((r - 0.5) * 2) * 0.6);
  switch (kind) {
    case 'cura':
      return {
        chest: [-0.15 * w, 0, 0], head: [-0.35 * w, 0, 0],
        uaL: [-2.4 * w, 0, 0.35 + 0.3 * hit], faL: [-0.25, 0, 0], uaR: [-2.4 * w, 0, -0.35 - 0.3 * hit], faR: [-0.25, 0, 0],
        thL: [-0.1, 0, 0.08], thR: [0.05, 0, -0.08], drop: -0.03, punhoL: 0, punhoR: 0,
      };
    case 'leque': // Lanças de Gelo: os dois braços abrem em leque à frente
      return {
        chest: [0.1 * hit, 0.4 * w * (1 - hit), 0], head: [0, -0.2 * w, 0],
        uaR: [-0.5 - 0.9 * hit, 0.4 * w - 0.6 * hit, -0.3 - 0.5 * hit], faR: [-1.2 + 1.1 * hit, 0, 0],
        uaL: [-0.5 - 0.9 * hit, -0.4 * w + 0.6 * hit, 0.3 + 0.5 * hit], faL: [-1.2 + 1.1 * hit, 0, 0],
        thL: [-0.4, 0, 0.1], shL: [0.5, 0, 0], thR: [0.3, 0, -0.1], shR: [0.35, 0, 0], drop: -0.1, punhoL: 0, punhoR: 0,
      };
    case 'campo': // Vórtice: ergue as mãos acima da cabeça e crava o vórtice à frente
      return {
        chest: [-0.2 * w + 0.4 * hit, 0, 0], head: [-0.3 * w + 0.2 * hit, 0, 0],
        uaL: [-2.6 * w + 1.3 * hit, 0, 0.25], uaR: [-2.6 * w + 1.3 * hit, 0, -0.25], faL: [-0.5, 0, 0], faR: [-0.5, 0, 0],
        thL: [-0.45 * hit, 0, 0.1], shL: [0.7 * hit, 0, 0], thR: [0.35 * hit, 0, -0.1], shR: [0.4 * hit, 0, 0],
        drop: -0.15 * hit, punhoL: 0.2, punhoR: 0.2,
      };
    case 'projetil': // Corte de Qi: o braço armado corta o ar e lança a meia-lua
      return blendPose(poseStrike('reverso', 'preparo', w), poseStrike('reverso', 'ativo', 1), clamp01(r * 3));
    default: {
      const push = Math.max(w * 0.3, hit);
      return {
        chest: [0.05, -0.5 + push * 0.8, 0], head: [0, 0.3 - push * 0.6, 0],
        uaR: [-0.6 - push * 0.9, 0.2, -0.3], faR: [-1.1 + push * 1.0, 0, 0],
        uaL: [-0.4 - push * 1.0, -0.2, 0.3], faL: [-0.6 + push * 0.5, 0, 0],
        thL: [-0.4, 0, 0.1], shL: [0.4, 0, 0], thR: [0.3, 0, -0.1], shR: [0.2, 0, 0], drop: -0.08, punhoL: 0,
      };
    }
  }
}

// ---------------------------------------------------------------- Golpes de espada

const GUARD = {
  pelvis: [0, 0.15, 0], spine: [0.04, -0.08, 0], chest: [0.05, -0.12, 0], head: [-0.03, 0.15, 0],
  uaR: [-0.45, 0.1, -0.25], faR: [-1.0, 0, 0], uaL: [-0.35, 0, 0.35], faL: [-1.2, 0, 0],
  thL: [-0.35, 0, 0.07], shL: [0.42, 0, 0], thR: [0.25, 0, -0.07], shR: [0.32, 0, 0], drop: -0.07, punhoL: 0.7,
};

// Quatro chaves por golpe: guarda → antecipação → impacto → acompanhamento.
const STRIKES = {
  horizontal: {
    wind: { ...GUARD, pelvis: [0, 0.35, 0], spine: [0.02, 0.45, 0], chest: [0, 0.55, 0], head: [0, -0.6, 0], uaR: [-1.3, 1.0, -0.9], faR: [-0.75, 0, 0], uaL: [-0.6, -0.3, 0.5], thL: [-0.2, 0, 0.07], shL: [0.35, 0, 0], thR: [0.35, 0, -0.07], drop: -0.1 },
    hit: { ...GUARD, pelvis: [0, -0.35, 0], spine: [0.08, -0.35, 0], chest: [0.1, -0.45, 0], head: [0, 0.55, 0], uaR: [-1.45, -0.8, -0.15], faR: [-0.08, 0, 0], uaL: [0.35, 0, 0.5], faL: [-0.6, 0, 0], thL: [-0.8, 0, 0.08], shL: [0.75, 0, 0], thR: [0.5, 0, -0.08], shR: [0.22, 0, 0], drop: -0.17 },
    follow: { ...GUARD, pelvis: [0, -0.45, 0], spine: [0.06, -0.5, 0], chest: [0.06, -0.6, 0], head: [0, 0.6, 0], uaR: [-1.05, -1.3, 0.2], faR: [-0.45, 0, 0], uaL: [0.3, 0, 0.45], thL: [-0.7, 0, 0.08], shL: [0.7, 0, 0], thR: [0.45, 0, -0.08], drop: -0.14 },
  },
  reverso: {
    wind: { ...GUARD, pelvis: [0, -0.35, 0], spine: [0.03, -0.45, 0], chest: [0.02, -0.55, 0], head: [0, 0.55, 0], uaR: [-1.5, -1.0, 0.2], faR: [-1.35, 0, 0], drop: -0.1 },
    hit: { ...GUARD, pelvis: [0, 0.35, 0], spine: [0.07, 0.4, 0], chest: [0.08, 0.5, 0], head: [0, -0.5, 0], uaR: [-1.4, 1.0, -0.9], faR: [-0.08, 0, 0], uaL: [-0.2, 0, 0.6], thL: [-0.65, 0, 0.08], shL: [0.6, 0, 0], thR: [0.5, 0, -0.08], drop: -0.16 },
    follow: { ...GUARD, pelvis: [0, 0.45, 0], spine: [0.05, 0.5, 0], chest: [0.05, 0.6, 0], head: [0, -0.55, 0], uaR: [-1.0, 1.3, -1.1], faR: [-0.4, 0, 0], thL: [-0.6, 0, 0.08], shL: [0.55, 0, 0], drop: -0.13 },
  },
  // De baixo para cima: lâmina baixa atrás do quadril sobe em diagonal até acima da cabeça.
  ascendente: {
    wind: { ...GUARD, pelvis: [0, 0.3, 0], spine: [0.2, 0.3, 0], chest: [0.2, 0.4, 0], head: [-0.1, -0.3, 0], uaR: [0.35, 0.35, -0.45], faR: [-0.45, 0, 0], uaL: [-0.5, 0, 0.55], thL: [-0.5, 0, 0.08], shL: [0.9, 0, 0], thR: [0.3, 0, -0.08], shR: [0.7, 0, 0], drop: -0.24 },
    hit: { ...GUARD, pelvis: [0, -0.25, 0], spine: [-0.1, -0.25, 0], chest: [-0.15, -0.35, 0], head: [-0.25, 0.25, 0], uaR: [-2.65, -0.35, -0.25], faR: [-0.15, 0, 0], uaL: [0.2, 0, 0.6], faL: [-0.7, 0, 0], thL: [-0.55, 0, 0.08], shL: [0.4, 0, 0], thR: [0.35, 0, -0.08], shR: [0.15, 0, 0], drop: -0.02 },
    follow: { ...GUARD, pelvis: [0, -0.3, 0], spine: [-0.12, -0.3, 0], chest: [-0.18, -0.4, 0], head: [-0.3, 0.3, 0], uaR: [-2.95, -0.6, 0.15], faR: [-0.35, 0, 0], uaL: [0.15, 0, 0.6], thL: [-0.5, 0, 0.08], shL: [0.35, 0, 0], drop: -0.03 },
  },
  // De cima para baixo: ergue a lâmina com as duas mãos atrás da cabeça e desce com o peso do corpo.
  descendente: {
    wind: { ...GUARD, pelvis: [0, 0.1, 0], spine: [-0.15, 0.05, 0], chest: [-0.2, 0.05, 0], head: [-0.2, 0, 0], uaR: [-2.9, 0.25, -0.25], faR: [-1.55, 0, 0], uaL: [-2.7, -0.2, 0.3], faL: [-1.4, 0, 0], thL: [-0.25, 0, 0.07], shL: [0.3, 0, 0], thR: [0.25, 0, -0.07], drop: -0.03, punhoL: 0.9 },
    hit: { ...GUARD, pelvis: [0, -0.05, 0], spine: [0.3, 0, 0], chest: [0.35, -0.05, 0], head: [0.1, 0, 0], uaR: [-1.15, 0, -0.08], faR: [-0.05, 0, 0], uaL: [-1.05, -0.35, 0.15], faL: [-0.45, 0, 0], thL: [-0.9, 0, 0.08], shL: [0.85, 0, 0], thR: [0.55, 0, -0.08], shR: [0.3, 0, 0], drop: -0.25, punhoL: 0.9 },
    follow: { ...GUARD, spine: [0.4, 0, 0], chest: [0.45, -0.05, 0], uaR: [-0.65, 0, -0.1], faR: [-0.1, 0, 0], uaL: [-0.6, -0.3, 0.15], faL: [-0.5, 0, 0], thL: [-0.85, 0, 0.08], shL: [0.85, 0, 0], thR: [0.5, 0, -0.08], drop: -0.27, punhoL: 0.9 },
  },
  estocada: {
    wind: { ...GUARD, pelvis: [0, 0.3, 0], spine: [-0.02, 0.3, 0], chest: [-0.05, 0.35, 0], uaR: [0.35, 0, -0.3], faR: [-1.85, 0, 0], uaL: [-0.9, 0, 0.3], faL: [-0.4, 0, 0], thL: [-0.25, 0, 0.07], thR: [0.4, 0, -0.07], shR: [0.45, 0, 0], drop: -0.13 },
    hit: { ...GUARD, pelvis: [0, -0.2, 0], spine: [0.12, -0.15, 0], chest: [0.15, -0.2, 0], head: [-0.15, 0.2, 0], uaR: [-1.6, 0, -0.05], faR: [0, 0, 0], uaL: [0.75, 0, 0.4], faL: [-0.3, 0, 0], thL: [-1.1, 0, 0.07], shL: [1.0, 0, 0], thR: [0.8, 0, -0.07], shR: [0.1, 0, 0], drop: -0.26 },
    follow: { ...GUARD, pelvis: [0, -0.15, 0], spine: [0.1, -0.1, 0], chest: [0.1, -0.15, 0], uaR: [-1.45, 0, -0.1], faR: [-0.25, 0, 0], uaL: [0.6, 0, 0.4], thL: [-0.95, 0, 0.07], shL: [0.9, 0, 0], thR: [0.7, 0, -0.07], drop: -0.22 },
  },
};

/** Golpe de espada: preparo (antecipação), ativo (impacto com leve excesso) e recuperação. */
export function poseStrike(golpe, phase, p) {
  const K = STRIKES[golpe] ?? STRIKES.horizontal;
  const G = K.guard ?? GUARD; // cada arma tem a sua guarda (sabre, lança)
  if (phase === 'preparo') return blendPose(G, K.wind, ease.inOut(p));
  if (phase === 'ativo') return blendPose(K.wind, K.hit, ease.back(p));
  // Recuperação: 35% acompanhando o golpe, depois volta à guarda.
  if (p < 0.35) return blendPose(K.hit, K.follow, ease.out(p / 0.35));
  return blendPose(K.follow, G, ease.inOut((p - 0.35) / 0.65));
}

/** Registra golpes de outras armas (sabre, lança) no mesmo formato de quatro chaves. */
export function registerStrikes(extra) {
  Object.assign(STRIKES, extra);
}

/** Chaves de um golpe registrado (para técnicas que reaproveitam o impacto). */
export function strikeKeys(golpe) {
  return STRIKES[golpe] ?? STRIKES.horizontal;
}

export { GUARD as poseGuard };

// ---------------------------------------------------------------- Dano e queda

/** Recuo ao ser atingido: k de 0 (impacto) a 1 (recuperado); lado -1/1 inclina para o lado do golpe. */
export function poseHurt(k = 0, lado = 0) {
  const e = 1 - ease.out(k);
  return {
    spine: [-0.25 * e, 0, 0.12 * lado * e], chest: [-0.3 * e, 0.15 * lado * e, 0.1 * lado * e], head: [0.35 * e, 0, 0],
    uaL: [0.5 * e, 0, 0.5 * e + 0.1], uaR: [0.5 * e, 0, -0.5 * e - 0.1], faL: [-0.5, 0, 0], faR: [-0.5, 0, 0],
    thL: [0.15 * e, 0, 0.06], shL: [0.3 * e, 0, 0], thR: [-0.25 * e, 0, -0.06], shR: [0.35 * e, 0, 0], drop: -0.08 * e,
  };
}

/** Queda: os joelhos cedem e o corpo tomba para trás. t em segundos desde a morte. */
export function poseDead(t = 2) {
  const buckle = ease.out(t / 0.3);
  const fall = ease.in((t - 0.2) / 0.5);
  return {
    pelvis: [-1.45 * fall, 0, 0.1 * fall], spine: [0.3 * buckle * (1 - fall), 0, 0], chest: [0.25 * buckle * (1 - fall) + 0.1 * fall, 0, 0],
    head: [0.2 * fall, 0.4 * fall, 0],
    uaL: [-0.4 * buckle - 2.2 * fall, 0, 0.3 + 0.3 * fall], uaR: [-0.4 * buckle - 2.2 * fall, 0, -0.3 - 0.3 * fall], faL: [-0.4, 0, 0], faR: [-0.6, 0, 0],
    thL: [-0.6 * buckle * (1 - fall) + 0.2 * fall, 0, 0.12], shL: [1.2 * buckle * (1 - fall) + 0.2 * fall, 0, 0],
    thR: [-0.4 * buckle * (1 - fall) + 0.1 * fall, 0, -0.12], shR: [1.0 * buckle * (1 - fall) + 0.3 * fall, 0, 0],
    drop: -0.35 * buckle * (1 - fall) - 0.75 * fall, punhoL: 0.2, punhoR: 0.2,
  };
}

// ------------------------------------------------------------------------------------------------
// Golpes marciais portados do Monge Dragão (physicalPunch, uppercut, elbowPose, kneePose, kickPose,
// defesa e palma). No arquivo original o braço "R" fica no lado +x, que aqui é o lado L:
// os lados são espelhados e os sinais mantidos.

/** Pulso de golpe: 0 → 1 → 0 centrado no instante de impacto. */
export function attackPulse(t, hit, span = 0.24) {
  const k = Math.min(1, Math.max(0, (t - (hit - span * 0.65)) / span));
  return Math.sin(k * Math.PI);
}

const DROP = 0.62; // converte a altura do quadril do monge (1,48) para este corpo

/** Base da guarda marcial: pés afastados, mãos na altura do queixo. */
export function poseMonkGuard() {
  return {
    uaR: [-0.35, 0, -0.17], faR: [-0.95, 0, 0], uaL: [-0.53, 0, 0.12], faL: [-0.85, 0, 0],
    thR: [-0.28, 0, -0.04], shR: [0.32, 0, 0], thL: [0.16, 0, 0.04], shL: [0.26, 0, 0], drop: -0.03,
  };
}

/** Soco (jab/direto). esquerdo: braço "L" do original (o direito aqui). */
export function posePunch(esquerdo, e, pesado = false) {
  const p = poseMonkGuard();
  const s = esquerdo ? -1 : 1;
  const arm = esquerdo ? 'R' : 'L';
  const guard = esquerdo ? 'L' : 'R';
  p[`ua${arm}`] = [-0.6 - e * (pesado ? 1.1 : 0.92), s * (0.15 - e * 0.22), -s * (0.08 + Math.sin(e * Math.PI) * 0.1)];
  p[`fa${arm}`] = [-1.45 + e * 1.3, 0, 0];
  p[`ua${guard}`] = [-0.56, 0, s * 0.12];
  p[`fa${guard}`] = [-1.1, 0, 0];
  p.chest = [0, s * (0.2 - e * 0.46), 0];
  p.pelvis = [0, -s * 0.12 + s * e * 0.18, 0];
  p.punhoL = 1;
  p.punhoR = 1;
  return p;
}

export function poseUppercut(e) {
  const p = poseMonkGuard();
  p.uaL = [-0.8 - e * 1.7, 0, 0.1];
  p.faL = [-1.5 + e * 1.1, 0, 0];
  p.uaR = [-0.6, 0, 0];
  p.faR = [-1.25, 0, 0];
  p.chest = [-e * 0.13, -0.2 + e * 0.45, 0];
  p.punhoL = 1;
  p.punhoR = 1;
  return p;
}

export function poseElbow(esquerdo, e) {
  const p = poseMonkGuard();
  const s = esquerdo ? -1 : 1;
  const arm = esquerdo ? 'R' : 'L';
  p[`ua${arm}`] = [-1.05, -s * e * 0.7, -s * (0.55 + e * 0.35)];
  p[`fa${arm}`] = [-1.8, 0, 0];
  p.chest = [0, -s * 0.36 * e, 0];
  p.punhoL = 1;
  p.punhoR = 1;
  return p;
}

export function poseKnee(esquerdo, e) {
  const p = poseMonkGuard();
  const leg = esquerdo ? 'R' : 'L';
  p[`th${leg}`] = [-0.5 - e * 0.75, 0, 0];
  p[`sh${leg}`] = [1.5, 0, 0];
  p[`ft${leg}`] = [0.25, 0, 0];
  p.uaL = [-1.0, 0, 0.1];
  p.uaR = [-1.0, 0, -0.1];
  p.faL = [-0.8, 0, 0];
  p.faR = [-0.8, 0, 0];
  p.chest = [0.08, 0, 0];
  return p;
}

export function poseKick(esquerdo, e, alto = false) {
  // Chute frontal: perna de apoio flexiona, quadril avança, tronco inclina para trás, guarda alta.
  const p = poseMonkGuard();
  const leg = esquerdo ? 'R' : 'L';
  const apoio = esquerdo ? 'L' : 'R';
  const s = esquerdo ? 1 : -1;
  const chamber = Math.min(1, e * 1.6);
  p[`th${leg}`] = [-(alto ? 1.65 : 0.95) * e - 0.35 * chamber * (1 - e), 0, 0];
  p[`sh${leg}`] = [1.4 * chamber * (1 - e) + 0.08, 0, 0];
  p[`ft${leg}`] = [alto ? -0.3 : 0.2, 0, 0];
  p[`th${apoio}`] = [0.1, 0, s * 0.05];
  p[`sh${apoio}`] = [0.35, 0, 0];
  p.pelvis = [-0.1 * e, s * 0.2 * e, 0];
  p.chest = [-(alto ? 0.3 : 0.15) * e, -s * 0.15 * e, 0];
  p.uaL = [-0.9, 0, 0.25 + 0.3 * e];
  p.uaR = [-0.9, 0, -0.25 - 0.3 * e];
  p.faL = [-1.3, 0, 0];
  p.faR = [-1.3, 0, 0];
  p.drop = -0.06;
  p.punhoL = 1;
  p.punhoR = 1;
  return p;
}

/** Chute alto giratório (finalizador): o quadril gira e a perna varre de lado na altura da cabeça. */
export function poseRoundhouse(e) {
  const p = poseMonkGuard();
  const turn = ease.inOut(e);
  p.pelvis = [0, -1.1 * turn, 0];
  p.spine = [0, 0.25 * turn, 0];
  p.chest = [-0.15 * turn, 0.35 * turn, -0.35 * turn];
  p.head = [0, 0.6 * turn, 0.2 * turn];
  p.thL = [-0.9 * e, 0, 1.25 * e];
  p.shL = [0.9 * (1 - e) + 0.1, 0, 0];
  p.ftL = [-0.2, 0, 0];
  p.thR = [0.05, 0, -0.08];
  p.shR = [0.3, 0, 0];
  p.uaL = [-0.5, 0, 0.9 * turn + 0.2];
  p.uaR = [-1.0, 0, -0.5];
  p.faL = [-0.6, 0, 0];
  p.faR = [-1.4, 0, 0];
  p.drop = -0.05;
  p.punhoL = 1;
  p.punhoR = 1;
  return p;
}

/** Empurrão de palma (postura sem arma). */
export function posePalmPush(e) {
  const p = poseMonkGuard();
  p.uaL = [-0.6 - 0.9 * e, 0, 0.12];
  p.faL = [-1.3 + 1.2 * e, 0, 0];
  p.haL = [-0.6 * e, 0, 0];
  p.chest = [0.1 * e, -0.3 * e, 0];
  p.thR = [-0.45 * e - 0.25, 0, -0.05];
  p.shR = [0.5, 0, 0];
  p.punhoL = 0.05;
  return p;
}

// ------------------------------------------------------------------------------------------------
// Treinamento físico (ciclo completo: descida, fundo, subida, retorno).

/**
 * Flexão: k 0..1 no ciclo. Prancha reta inclinada ~24° (cabeça acima dos pés): o corpo gira no
 * quadril, pés no chão, braços na vertical sob os ombros; no fundo os cotovelos dobram e o tronco desce.
 */
export function poseFlexao(k) {
  const down = Math.sin(Math.min(1, k) * Math.PI);
  const tilt = 1.15 + 0.2 * down; // inclinação do corpo (rad a partir da vertical)
  return {
    pelvis: [tilt, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [-0.35, 0, 0], head: [-0.25, 0, 0],
    uaL: [-tilt + 0.75 * down, 0, 0.22 + 0.4 * down], faL: [-1.45 * down, 0, 0], haL: [1.0 - 0.3 * down, 0, 0],
    uaR: [-tilt + 0.75 * down, 0, -0.22 - 0.4 * down], faR: [-1.45 * down, 0, 0], haR: [1.0 - 0.3 * down, 0, 0],
    thL: [0, 0, 0.04], shL: [0, 0, 0], thR: [0, 0, -0.04], shR: [0, 0, 0],
    drop: -0.47 - 0.17 * down, punhoL: 0, punhoR: 0,
  };
}

/** Agachamento: coxas paralelas ao chão no fundo, braços estendidos à frente para equilibrar. */
export function poseAgachamento(k) {
  const down = Math.sin(Math.min(1, k) * Math.PI);
  return {
    spine: [0.25 * down, 0, 0], chest: [0.2 * down, 0, 0], head: [-0.3 * down, 0, 0],
    uaL: [-1.5 * down - 0.1, 0, 0.12], faL: [-0.1, 0, 0], uaR: [-1.5 * down - 0.1, 0, -0.12], faR: [-0.1, 0, 0],
    thL: [-1.45 * down, 0, 0.14], shL: [2.05 * down, 0, 0], thR: [-1.45 * down, 0, -0.14], shR: [2.05 * down, 0, 0],
    drop: -0.44 * down, punhoL: 0.6, punhoR: 0.6,
  };
}

/** Defesa de mãos cruzadas do monge. */
export function poseMonkBlock() {
  return {
    uaR: [-0.8, 0.2, -0.45], uaL: [-0.8, -0.2, 0.45], faR: [-1.5, 0, 0], faL: [-1.5, 0, 0],
    thR: [-0.28, 0, -0.06], shR: [0.4, 0, 0], thL: [0.2, 0, 0.06], shL: [0.35, 0, 0],
    drop: (1.28 - 1.48) * DROP, punhoL: 0.9, punhoR: 0.9,
  };
}

/** Palma dupla do monge (empurra o Qi com as mãos abertas). e: 0 preparo → 1 extensão. */
export function poseMonkPalm(e) {
  return {
    uaR: [-0.55 - e * 0.92, 0, -0.24 + e * 0.15], uaL: [-0.55 - e * 0.92, 0, 0.24 - e * 0.15],
    faR: [-1.25 + e * 1.1, 0, 0], faL: [-1.25 + e * 1.1, 0, 0], haR: [0, 0.6, 0], haL: [0, -0.6, 0],
    chest: [-0.04, 0, 0], thR: [-0.3, 0, -0.06], shR: [0.36, 0, 0], thL: [0.2, 0, 0.06], shL: [0.3, 0, 0],
    drop: (1.38 - 1.48) * DROP, punhoL: 0.1, punhoR: 0.1,
  };
}

// ------------------------------------------------------------------------------------------------
// Escalada e natação.

/**
 * Escalada: braço e perna de lados opostos alcançam juntos (como numa parede real).
 * phase avança com a distância escalada; side = -1..1 para deslocamento lateral.
 */
export function poseClimb(phase, t = 0, side = 0) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const breath = Math.sin(t * 2) * 0.02;
  return {
    pelvis: [0.08, 0, side * 0.1], spine: [0.12 + breath, 0, 0], chest: [0.1, 0, -side * 0.08], neck: [-0.25, side * 0.3, 0], head: [-0.35, side * 0.3, 0],
    // Braços acima da cabeça: um estica para cima enquanto o outro puxa.
    uaL: [-2.55 - 0.45 * s, 0, 0.35 + Math.max(0, side) * 0.35], faL: [-0.35 - 0.65 * Math.max(0, -s), 0, 0],
    uaR: [-2.55 + 0.45 * s, 0, -0.35 - Math.max(0, -side) * 0.35], faR: [-0.35 - 0.65 * Math.max(0, s), 0, 0],
    // Pernas: a perna oposta ao braço que sobe também sobe.
    thL: [-0.55 + 0.45 * s, 0, 0.18], shL: [1.0 - 0.5 * s + 0.2 * Math.abs(c), 0, 0], ftL: [0.4, 0, 0],
    thR: [-0.55 - 0.45 * s, 0, -0.18], shR: [1.0 + 0.5 * s + 0.2 * Math.abs(c), 0, 0], ftR: [0.4, 0, 0],
    drop: -0.05, punhoL: 0.9, punhoR: 0.9,
  };
}

/** Içar-se na borda: k 0..1 (mãos na borda → empurrão com joelho → em pé). */
export function poseMantle(k) {
  const pull = ease.inOut(k / 0.45);
  const stand = ease.inOut((k - 0.55) / 0.45);
  const hang = {
    spine: [0.15, 0, 0], chest: [0.1, 0, 0], head: [-0.4, 0, 0],
    uaL: [-2.7, 0, 0.3], faL: [-0.3, 0, 0], uaR: [-2.7, 0, -0.3], faR: [-0.3, 0, 0],
    thL: [-0.3, 0, 0.1], shL: [0.6, 0, 0], thR: [-0.1, 0, -0.1], shR: [0.4, 0, 0], drop: 0, punhoL: 0.9, punhoR: 0.9,
  };
  const push = {
    spine: [0.5, 0, 0], chest: [0.45, 0, 0], head: [-0.3, 0, 0],
    uaL: [-0.5, 0, 0.35], faL: [-0.9, 0, 0], uaR: [-0.5, 0, -0.35], faR: [-0.9, 0, 0],
    thL: [-1.5, 0, 0.12], shL: [2.0, 0, 0], thR: [-0.4, 0, -0.1], shR: [1.0, 0, 0], drop: -0.35, punhoL: 0.3, punhoR: 0.3,
  };
  return blendPose(blendPose(hang, push, pull), poseIdle(0), stand);
}

/** Nado crawl na superfície: corpo deitado, braçadas alternadas e batida de pernas. */
export function poseSwim(phase, k = 1, mergulho = 0) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const kick = Math.sin(phase * 2.5);
  return {
    pelvis: [1.3 + 0.25 * mergulho, s * 0.22, 0], spine: [-0.05, 0, 0], chest: [-0.05, -s * 0.15, 0],
    neck: [-0.5 + 0.3 * mergulho, -s * 0.25, 0], head: [-0.45 + 0.3 * mergulho, -s * 0.2, 0],
    // Braçada: vai à frente da cabeça (≈ -π) e puxa até a coxa (≈ 0); recupera por fora da água.
    uaL: [-1.6 - 1.45 * c, 0, 0.25 + 0.55 * Math.max(0, s)], faL: [-0.15 - 0.7 * Math.max(0, -s), 0, 0],
    uaR: [-1.6 + 1.45 * c, 0, -0.25 - 0.55 * Math.max(0, -s)], faR: [-0.15 - 0.7 * Math.max(0, s), 0, 0],
    thL: [0.25 * kick * k, 0, 0.06], shL: [0.25 + 0.2 * Math.max(0, kick), 0, 0], ftL: [-0.6, 0, 0],
    thR: [-0.25 * kick * k, 0, -0.06], shR: [0.25 + 0.2 * Math.max(0, -kick), 0, 0], ftR: [-0.6, 0, 0],
    drop: 0, punhoL: 0.15, punhoR: 0.15,
  };
}

/** Flutuar parado: tronco em pé, braços fazendo o "oito" e pernas pedalando. */
export function poseTread(t) {
  const a = Math.sin(t * 4);
  const b = Math.sin(t * 3);
  const c = Math.cos(t * 3);
  return {
    pelvis: [0.2, 0, 0], spine: [0.05, 0, 0], head: [-0.1, 0, 0],
    uaL: [-0.45, 0.3 * a, 0.95 + 0.25 * a], faL: [-0.55, 0, 0], uaR: [-0.45, -0.3 * a, -0.95 - 0.25 * a], faR: [-0.55, 0, 0],
    thL: [-0.65 + 0.45 * b, 0, 0.12], shL: [1.0 + 0.45 * c, 0, 0], thR: [-0.65 - 0.45 * b, 0, -0.12], shR: [1.0 - 0.45 * c, 0, 0],
    drop: 0, punhoL: 0, punhoR: 0,
  };
}

/** Pose de cada golpe de mãos/pés pelo nome (e = pulso do golpe, k = progresso total 0..1). */
export function fistPose(golpe, e, k = 0) {
  switch (golpe) {
    case 'jab': return posePunch(false, e);
    case 'direto': return posePunch(true, e, true);
    case 'cotovelada': return poseElbow(true, e);
    case 'chute_baixo': return poseKick(false, e, false);
    case 'gancho': return poseUppercut(e);
    case 'chute_alto': return poseRoundhouse(Math.max(e, k < 0.5 ? ease.inOut(k * 2) * 0.9 : e));
    case 'joelhada': return poseKnee(false, e);
    case 'empurrao': return posePalmPush(e);
    default: return posePunch(false, e);
  }
}

// ------------------------------------------------------------------------------------------------
// Profissões: coleta e ofícios. t em segundos dentro da ação.

/** Colher ervas: ajoelhado, mãos alternadas puxando as plantas. */
export function poseColherErvas(t) {
  const s = Math.sin(t * 6);
  return {
    spine: [0.45, 0, 0], chest: [0.35, 0, 0], head: [0.2, 0, 0],
    uaL: [-0.9 - 0.25 * s, 0, 0.2], faL: [-0.4 - 0.3 * Math.max(0, s), 0, 0],
    uaR: [-0.9 + 0.25 * s, 0, -0.2], faR: [-0.4 - 0.3 * Math.max(0, -s), 0, 0],
    thL: [-1.6, 0, 0.15], shL: [2.3, 0, 0], thR: [-0.2, 0, -0.1], shR: [2.2, 0, 0], ftR: [-0.6, 0, 0],
    drop: -0.55, punhoL: 0.7, punhoR: 0.7,
  };
}

/** Golpe repetido de cima para baixo (picareta, martelo da forja). periodo em segundos. */
export function poseMartelar(t, periodo = 0.7, baixo = false) {
  const k = (t % periodo) / periodo;
  const ergue = k < 0.6 ? ease.inOut(k / 0.6) : 1 - ease.in((k - 0.6) / 0.4);
  return {
    spine: [baixo ? 0.3 : 0.15, 0, 0], chest: [0.1 + 0.25 * (1 - ergue), -0.1, 0], head: [0.15, 0, 0],
    uaR: [-0.6 - 2.1 * ergue, 0, -0.15], faR: [-0.3 - 1.0 * ergue, 0, 0],
    uaL: [-0.6 - 1.9 * ergue, 0, 0.2], faL: [-0.4 - 0.9 * ergue, 0, 0],
    thL: [-0.45, 0, 0.1], shL: [0.55, 0, 0], thR: [0.3, 0, -0.1], shR: [0.35, 0, 0],
    drop: -0.12, punhoL: 1, punhoR: 1,
  };
}

/** Cortar lenha: golpes laterais alternando o tronco. */
export function poseMachadar(t) {
  const k = (t % 0.8) / 0.8;
  const e = k < 0.55 ? ease.inOut(k / 0.55) : 1 - ease.in((k - 0.55) / 0.45);
  return {
    pelvis: [0, 0.3 * e, 0], spine: [0.15, 0.35 * e - 0.2, 0], chest: [0.1, 0.5 * e - 0.4, 0],
    uaR: [-1.4, 1.0 * e - 0.6, -0.3 - 0.5 * e], faR: [-0.3, 0, 0], uaL: [-1.3, 0.9 * e - 0.6, 0.1], faL: [-0.5, 0, 0],
    thL: [-0.35, 0, 0.12], shL: [0.45, 0, 0], thR: [0.3, 0, -0.12], shR: [0.3, 0, 0], drop: -0.1, punhoL: 1, punhoR: 1,
  };
}

/** Mexer o caldeirão: braços em círculo à frente, leve balanço do tronco. */
export function poseMexer(t) {
  const a = t * 3.2;
  return {
    spine: [0.2, Math.sin(a) * 0.12, 0], chest: [0.15, Math.sin(a) * 0.15, 0], head: [0.3, 0, 0],
    uaR: [-1.1 + Math.sin(a) * 0.25, Math.cos(a) * 0.35, -0.2], faR: [-0.7 + Math.cos(a) * 0.2, 0, 0],
    uaL: [-0.9 - Math.sin(a) * 0.15, -0.2, 0.25], faL: [-1.2, 0, 0],
    thL: [-0.15, 0, 0.08], thR: [0.1, 0, -0.08], drop: -0.03, punhoR: 1, punhoL: 0.3,
  };
}

// ------------------------------------------------------------------------------------------------
// Animações próprias por ação. k = progresso 0..1 da ação.

const seg = (k, a, b) => clamp01((k - a) / (b - a));

/** Sacar a espada das costas (guardar = caminho inverso). */
export function poseSacar(k, guardando = false) {
  const t = guardando ? 1 - k : k;
  // 0–0.45: mão sobe ao cabo atrás do ombro · 0.45–1: puxa em arco até a guarda.
  const alcance = ease.inOut(seg(t, 0, 0.45));
  const puxa = ease.out(seg(t, 0.45, 1));
  const atras = { ...poseIdle(0, false), uaR: [-2.7, 0.5, -0.5], faR: [-1.7, 0, 0], chest: [0, 0.3, 0], head: [0, 0.35, 0], punhoR: 1 };
  return blendPose(blendPose(poseIdle(0, false), atras, alcance), poseIdle(0, true), puxa);
}

/** Corte de Qi: ergue a lâmina em diagonal, carrega o Qi e corta liberando a meia-lua. */
export function poseCorteQi(p, r) {
  const carga = ease.inOut(p);
  const corte = ease.back(clamp01(r * 3));
  const ergue = {
    pelvis: [0, 0.3, 0], spine: [-0.1, 0.3, 0], chest: [-0.15, 0.45, 0], head: [-0.1, -0.35, 0],
    uaR: [-2.8, 0.6, -0.5], faR: [-0.9, 0, 0], uaL: [-1.2, -0.3, 0.6], faL: [-0.6, 0, 0], punhoL: 0.1,
    thL: [-0.35, 0, 0.1], shL: [0.4, 0, 0], thR: [0.35, 0, -0.1], shR: [0.3, 0, 0], drop: -0.08,
  };
  const corta = {
    pelvis: [0, -0.35, 0], spine: [0.25, -0.35, 0], chest: [0.3, -0.5, 0], head: [-0.15, 0.4, 0],
    uaR: [-0.5, -0.9, 0.2], faR: [-0.1, 0, 0], uaL: [0.3, 0, 0.7], faL: [-0.5, 0, 0], punhoL: 0.1,
    thL: [-1.0, 0, 0.1], shL: [0.95, 0, 0], thR: [0.65, 0, -0.1], shR: [0.25, 0, 0], drop: -0.26,
  };
  return blendPose(blendPose(GUARD, ergue, carga), corta, corte);
}

/** Giro da Lâmina: braço armado estendido para fora, corpo baixo e inclinado durante a volta. */
export function poseGiroLamina(k) {
  const abre = ease.out(seg(k, 0, 0.3));
  const fecha = ease.inOut(seg(k, 0.75, 1));
  const giro = {
    pelvis: [0, 0, 0], spine: [0.2, 0, 0.15], chest: [0.15, 0, 0.2], head: [-0.2, 0, -0.15],
    uaR: [-1.5, 0, -1.45], faR: [-0.05, 0, 0], uaL: [-0.4, 0, 1.0], faL: [-0.5, 0, 0], punhoL: 0.3,
    thL: [-0.7, 0, 0.25], shL: [0.9, 0, 0], thR: [-0.2, 0, -0.35], shR: [0.7, 0, 0], drop: -0.3,
  };
  return blendPose(blendPose(GUARD, giro, abre), GUARD, fecha);
}

/** Chute Tornado: impulso, salto girando com a perna estendida e aterrissagem. */
export function poseChuteTornado(k) {
  const agacha = ease.inOut(seg(k, 0, 0.2)) * (1 - ease.out(seg(k, 0.2, 0.32)));
  const voo = Math.sin(seg(k, 0.2, 0.85) * Math.PI);
  const pousa = ease.inOut(seg(k, 0.8, 1));
  const prep = { spine: [0.3, 0, 0], thL: [-0.9, 0, 0.1], shL: [1.4, 0, 0], thR: [-0.7, 0, -0.1], shR: [1.2, 0, 0], uaL: [0.5, 0, 0.4], uaR: [0.5, 0, -0.4], drop: -0.35 };
  const aereo = {
    pelvis: [0, 0, 0.25], spine: [-0.1, 0, 0.2], chest: [-0.15, 0, 0.3], head: [0, 0, -0.3],
    thL: [-0.4, 0, 1.45], shL: [0.05, 0, 0], ftL: [-0.3, 0, 0], thR: [-1.4, 0, -0.1], shR: [2.1, 0, 0],
    uaL: [-0.3, 0, 1.3], faL: [-0.4, 0, 0], uaR: [-1.2, 0, -0.6], faR: [-1.4, 0, 0], drop: 0.55, punhoL: 1, punhoR: 1,
  };
  return blendPose(blendPose(blendPose(poseMonkGuard(), prep, agacha), aereo, voo), poseMonkGuard(), pousa * (1 - voo));
}

/** Estocada Relâmpago: corpo quase horizontal, lâmina à frente, perna de trás estendida. */
export function poseEstocadaRelampago(k) {
  const e = ease.out(seg(k, 0, 0.25)) * (1 - ease.inOut(seg(k, 0.8, 1)));
  const lunge = {
    pelvis: [0.15, -0.15, 0], spine: [0.35, -0.1, 0], chest: [0.3, -0.15, 0], head: [-0.55, 0.15, 0],
    uaR: [-1.75, 0, -0.05], faR: [0, 0, 0], uaL: [0.9, 0, 0.4], faL: [-0.2, 0, 0], punhoL: 0.1,
    thL: [-1.25, 0, 0.08], shL: [1.3, 0, 0], thR: [0.95, 0, -0.08], shR: [0.15, 0, 0], ftR: [-0.4, 0, 0], drop: -0.38,
  };
  return blendPose(GUARD, lunge, e);
}

/** Espelho da Lâmina: lâmina na vertical diante do corpo, pronta para desviar. */
export function poseAparo(k) {
  const e = ease.out(seg(k, 0, 0.3));
  const aparo = {
    pelvis: [0, 0.35, 0], spine: [0.05, 0.25, 0], chest: [0.05, 0.3, 0], head: [-0.05, -0.4, 0],
    uaR: [-1.25, 0.95, -0.15], faR: [-1.1, 0, 0], haR: [0, 0, 0.5], uaL: [-1.2, -0.4, 0.3], faL: [-1.6, 0, 0], punhoL: 0.2,
    thL: [-0.5, 0, 0.12], shL: [0.65, 0, 0], thR: [0.35, 0, -0.12], shR: [0.5, 0, 0], drop: -0.15,
  };
  return blendPose(GUARD, aparo, e);
}

/** Pele de Bronze: firma as pernas, punhos à cintura e tensiona o corpo. */
export function posePeleBronze(k) {
  const e = ease.out(seg(k, 0, 0.35));
  const tremor = Math.sin(k * 60) * 0.02 * (1 - seg(k, 0.6, 1));
  const firme = {
    spine: [-0.05 + tremor, 0, 0], chest: [-0.15, 0, 0], head: [0.1, 0, 0],
    uaL: [0.2, 0, 0.55], faL: [-2.0, 0, 0], uaR: [0.2, 0, -0.55], faR: [-2.0, 0, 0],
    thL: [-0.4, 0, 0.35], shL: [0.65, 0, 0], thR: [-0.4, 0, -0.35], shR: [0.65, 0, 0], drop: -0.22, punhoL: 1, punhoR: 1,
  };
  return blendPose(poseMonkGuard(), firme, e);
}

/**
 * Usar item (mão esquerda): pílula, beber, comer, erguer talismã ou arremessar.
 * k = progresso 0..1; a pose segue a base (com ou sem espada).
 */
export function poseUsarItem(tipo, k, armado) {
  const base = armado ? GUARD : poseIdle(0, false);
  let alvo;
  let e;
  switch (tipo) {
    case 'beber':
      e = Math.sin(Math.min(1, k / 0.85) * Math.PI);
      alvo = { uaL: [-1.9, 0.5, 0.25], faL: [-2.0, 0, 0], haL: [0.4, 0, 0], neck: [-0.3, 0, 0], head: [-0.45, 0, 0], chest: [-0.1, 0, 0], punhoL: 0.9 };
      break;
    case 'comer': {
      e = Math.sin(Math.min(1, k / 0.9) * Math.PI);
      const mordida = Math.abs(Math.sin(k * Math.PI * 4)) * 0.15;
      alvo = { uaL: [-1.6, 0.5, 0.2], faL: [-2.1 + mordida, 0, 0], head: [0.15 - mordida, 0, 0], chest: [0.1, 0, 0], punhoL: 0.8 };
      break;
    }
    case 'talisma':
      e = Math.sin(Math.min(1, k / 0.9) * Math.PI);
      alvo = { uaL: [-1.9, -0.3, 0.1], faL: [-0.5, 0, 0], haL: [-0.4, 0, 0], chest: [-0.12, -0.2, 0], head: [-0.2, 0.2, 0], punhoL: 0.5 };
      break;
    case 'arremesso': {
      const atras = ease.inOut(seg(k, 0, 0.45));
      const lanca = ease.back(seg(k, 0.45, 0.65));
      const volta = ease.inOut(seg(k, 0.7, 1));
      const recua = { pelvis: [0, -0.4, 0], chest: [-0.1, -0.5, 0], uaL: [-2.6, -0.3, 0.6], faL: [-1.4, 0, 0], thR: [-0.35, 0, -0.1], shR: [0.4, 0, 0], thL: [0.3, 0, 0.1], punhoL: 0.7 };
      const solta = { pelvis: [0, 0.45, 0], chest: [0.25, 0.55, 0], uaL: [-1.4, 0.4, 0.15], faL: [-0.1, 0, 0], haL: [0.6, 0, 0], thR: [0.35, 0, -0.1], thL: [-0.6, 0, 0.1], shL: [0.6, 0, 0], drop: -0.12, punhoL: 0 };
      return blendPose(blendPose(blendPose(base, recua, atras), solta, lanca), base, volta);
    }
    default: // pílula: leva à boca, inclina a cabeça e engole
      e = Math.sin(Math.min(1, k / 0.8) * Math.PI);
      alvo = { uaL: [-1.75, 0.55, 0.2], faL: [-2.15, 0, 0], neck: [-0.15, 0, 0], head: [-0.35 * seg(k, 0.4, 0.7), 0, 0], punhoL: 0.85 };
  }
  return blendPose(base, { ...base, ...alvo }, e);
}

/** Levantar-se ao renascer: de joelhos com a palma no chão até ficar em pé. */
export function poseLevantar(k) {
  const ajoelhado = {
    spine: [0.5, 0, 0], chest: [0.3, 0, 0], head: [0.3, 0, 0], uaL: [-0.7, 0, 0.2], faL: [-0.1, 0, 0], punhoL: 0,
    uaR: [0.2, 0, -0.2], thL: [-1.5, 0, 0.1], shL: [1.6, 0, 0], thR: [-0.2, 0, -0.1], shR: [2.2, 0, 0], ftR: [-0.6, 0, 0], drop: -0.55,
  };
  return blendPose(ajoelhado, poseIdle(0, false), ease.inOut(seg(k, 0.25, 1)));
}

/** Golpe sísmico do chefe: agacha, salta com a lança erguida (subida) e crava no chão. */
export function poseSismico(fase, k) {
  if (fase === 'preparo') {
    const agacha = ease.inOut(seg(k, 0, 0.45));
    const salta = ease.out(seg(k, 0.55, 1));
    const baixo = { spine: [0.35, 0, 0], thL: [-1.0, 0, 0.12], shL: [1.5, 0, 0], thR: [-0.9, 0, -0.12], shR: [1.4, 0, 0], uaR: [0.4, 0, -0.3], uaL: [0.4, 0, 0.3], drop: -0.4 };
    const alto = { spine: [-0.25, 0, 0], chest: [-0.2, 0, 0], head: [-0.2, 0, 0], uaR: [-2.9, 0.2, -0.2], faR: [-1.2, 0, 0], uaL: [-2.7, -0.2, 0.25], faL: [-1.2, 0, 0], thL: [-0.8, 0, 0.1], shL: [1.4, 0, 0], thR: [-0.2, 0, -0.1], shR: [0.9, 0, 0], drop: 0.45 };
    return blendPose(blendPose(GUARD, baixo, agacha), alto, salta);
  }
  // Impacto: ajoelhado, lança cravada à frente.
  const e = ease.back(clamp01(k * 2.5));
  const crava = { spine: [0.55, 0, 0], chest: [0.4, 0, 0], head: [0.1, 0, 0], uaR: [-1.1, 0, -0.1], faR: [-0.1, 0, 0], uaL: [-1.0, -0.3, 0.15], faL: [-0.3, 0, 0], thL: [-1.4, 0, 0.12], shL: [1.6, 0, 0], thR: [0.1, 0, -0.1], shR: [1.9, 0, 0], drop: -0.6 };
  return blendPose(GUARD, crava, e);
}

/** Conversa: gesticula com a mão aberta e balança a cabeça (NPCs). */
export function poseFalar(t) {
  const g = Math.sin(t * 3);
  return { ...poseIdle(t, false), uaR: [-0.9 - 0.25 * g, 0.4, -0.3], faR: [-1.1 + 0.3 * g, 0, 0], head: [0.05 * g, 0.1 * g, 0], punhoR: 0.1 };
}

/** Aceno de cumprimento (NPCs ao ver o discípulo chegar). */
export function poseAceno(t) {
  const g = Math.sin(t * 9);
  return { ...poseIdle(t, false), uaR: [-2.6, 0, -0.5 - 0.25 * g], faR: [-0.4, 0, 0], head: [-0.1, 0, 0.1], punhoR: 0 };
}

/** Montado: pernas abertas sobre a sela, rédeas nas mãos; inclina e acompanha o galope. */
export function poseMontado(t, k = 0, fase = 0) {
  const bob = Math.sin(fase * 2) * 0.06 * k;
  return {
    pelvis: [0.05 * k, 0, 0], spine: [0.1 + 0.25 * k + bob, 0, 0], chest: [0.05 + 0.15 * k, 0, 0], head: [-0.15 - 0.3 * k, 0, 0],
    uaL: [-0.85 - 0.2 * k, 0, 0.15], faL: [-0.9, 0, 0], uaR: [-0.85 - 0.2 * k, 0, -0.15], faR: [-0.9, 0, 0],
    thL: [-1.35, 0, 0.55], shL: [1.45, 0, 0], ftL: [0.2, 0, 0], thR: [-1.35, 0, -0.55], shR: [1.45, 0, 0], ftR: [0.2, 0, 0],
    drop: -0.05, punhoL: 1, punhoR: 1,
  };
}

// ---------------------------------------------------------------- Caminhos de treino

/** Postura do Cavalo: base larga e baixa sustentada; k 0..1 = descida, sustentação tremida, subida. */
export function poseCavalo(k, t = 0) {
  const desce = ease.inOut(k / 0.2) * (1 - ease.inOut((k - 0.85) / 0.15));
  const treme = Math.sin(t * 38) * 0.012 * desce * clamp01((k - 0.4) * 3);
  const resp = Math.sin(t * 2.2) * 0.02;
  return {
    spine: [-0.04, 0, 0], chest: [-0.05 + resp, 0, 0], head: [0.02, 0, 0],
    uaL: [-0.35 * desce, 0, 0.25], faL: [-1.7 * desce, 0, 0], uaR: [-0.35 * desce, 0, -0.25], faR: [-1.7 * desce, 0, 0],
    haL: [0, 0, 0], haR: [0, 0, 0],
    thL: [-1.05 * desce, -0.35 * desce, 0.55 * desce + 0.04], shL: [1.45 * desce, 0, 0], ftL: [-0.35 * desce, 0, -0.3 * desce],
    thR: [-1.05 * desce, 0.35 * desce, -0.55 * desce - 0.04], shR: [1.45 * desce, 0, 0], ftR: [-0.35 * desce, 0, 0.3 * desce],
    drop: -0.36 * desce + treme, punhoL: 0.95, punhoR: 0.95,
  };
}

/** Têmpera de Ferro: o punho direito golpeia o próprio peito/antebraço; k 0..1 no ciclo. */
export function poseTempera(k) {
  const lado = k < 0.5 ? 0 : 1; // primeira metade: peito; segunda: antebraço esquerdo
  const local = (k % 0.5) / 0.5;
  const arma = ease.inOut(local / 0.45);
  const bate = ease.out((local - 0.45) / 0.12) * (1 - ease.inOut((local - 0.6) / 0.4));
  const imp = bate * 0.08;
  if (lado === 0) {
    return {
      spine: [0.05 + imp, 0, 0], chest: [-0.12 * arma + imp * 2, 0.2 * arma, 0], head: [0.1, 0, 0],
      uaR: [-0.5 - 0.6 * arma + 0.6 * bate, 0, -0.5 * arma + 0.1], faR: [-1.9, 0, 0],
      uaL: [0.1, 0, 0.3], faL: [-0.5, 0, 0],
      thL: [-0.15, 0, 0.12], shL: [0.25, 0, 0], thR: [0.1, 0, -0.12], shR: [0.2, 0, 0],
      drop: -0.06, punhoL: 0.6, punhoR: 1,
    };
  }
  return {
    spine: [0.08, 0, 0], chest: [0.05, -0.15, 0], head: [0.35, 0.2, 0],
    uaL: [-1.0, 0.3, 0.25], faL: [-1.3, 0, 0],
    uaR: [-0.4 - 0.8 * arma + 0.5 * bate, 0, -0.35], faR: [-1.6 + 0.4 * bate, 0, 0],
    thL: [-0.2, 0, 0.12], shL: [0.3, 0, 0], thR: [0.1, 0, -0.12], shR: [0.25, 0, 0],
    drop: -0.08 - imp * 0.4, punhoL: 1, punhoR: 1,
  };
}

/** Banho de Ervas: agachado, as mãos levam a água medicinal aos ombros e ao rosto. */
export function poseBanho(k, t = 0) {
  const ciclo = (k * 2) % 1;
  const sobe = Math.sin(ciclo * Math.PI);
  const resp = Math.sin(t * 1.4) * 0.02;
  return {
    spine: [0.35 - 0.2 * sobe, 0, 0], chest: [0.15 - 0.15 * sobe + resp, 0, 0], neck: [0.1, 0, 0], head: [0.2 - 0.3 * sobe, 0, 0],
    uaL: [-0.6 - 1.6 * sobe, 0, 0.25 + 0.2 * sobe], faL: [-0.7 - 1.0 * sobe, 0, 0], haL: [-0.4, 0, 0],
    uaR: [-0.6 - 1.6 * sobe, 0, -0.25 - 0.2 * sobe], faR: [-0.7 - 1.0 * sobe, 0, 0], haR: [-0.4, 0, 0],
    thL: [-1.65, 0, 0.35], shL: [2.35, 0, 0], ftL: [0.6, 0, 0.2], thR: [-1.65, 0, -0.35], shR: [2.35, 0, 0], ftR: [0.6, 0, -0.2],
    drop: -0.5, punhoL: 0.2, punhoR: 0.2,
  };
}

/** Contemplação: de pé, mãos unidas diante do peito, cabeça erguida; oscila devagar com a respiração. */
export function poseContemplacao(t) {
  const b = Math.sin(t * 1.1);
  return {
    spine: [-0.02, 0, 0], chest: [-0.06 + b * 0.03, 0, 0], neck: [-0.05, 0, 0], head: [-0.1 - b * 0.03, Math.sin(t * 0.3) * 0.08, 0],
    uaL: [-0.75, -0.3, 0.32], faL: [-1.75, 0, 0], haL: [-0.3, 0, -0.4], uaR: [-0.75, 0.3, -0.32], faR: [-1.75, 0, 0], haR: [-0.3, 0, 0.4],
    thL: [-0.02, 0, 0.08], shL: [0.06, 0, 0], thR: [-0.02, 0, -0.08], shR: [0.06, 0, 0],
    drop: -0.02 + b * 0.008, punhoL: 0, punhoR: 0,
  };
}

/** Visualização do Lótus: sentado em lótus, as mãos sobem abrindo-se como pétalas e voltam ao centro. */
export function poseLotus(k, t = 0) {
  const base = poseMeditate(t);
  const abre = Math.sin(clamp01(k) * Math.PI);
  return {
    ...base,
    chest: [-0.08 - 0.08 * abre, 0, 0], head: [0.05 - 0.25 * abre, 0, 0],
    uaL: [-0.6 - 0.9 * abre, 0, 0.3 + 0.55 * abre], faL: [-1.4 + 0.7 * abre, 0.6 - 0.3 * abre, 0], haL: [0, 0, -0.5 * abre],
    uaR: [-0.6 - 0.9 * abre, 0, -0.3 - 0.55 * abre], faR: [-1.4 + 0.7 * abre, -0.6 + 0.3 * abre, 0], haR: [0, 0, 0.5 * abre],
    drop: base.drop + 0.04 * abre, punhoL: 0, punhoR: 0,
  };
}
