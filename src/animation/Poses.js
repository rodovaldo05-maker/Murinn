// Poses procedurais: rotações euler [x, y, z] por articulação. X positivo leva o membro para trás.
// Aplicadas aos corpos NEXUS pelo NexusRig (src/render/NexusRig.js).


export function poseIdle(t) {
  const b = Math.sin(t * 2) * 0.03;
  return {
    chest: [b, 0, 0], head: [-b, 0, 0],
    uaL: [0.1, 0, 0.18], faL: [-0.35, 0, 0], uaR: [-0.25, 0, -0.18], faR: [-0.9, 0, 0],
    thL: [0, 0, 0.04], thR: [0, 0, -0.04], shL: [0.05, 0, 0], shR: [0.05, 0, 0],
  };
}

export function poseRun(phase, intensity = 1) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const a = 0.85 * intensity;
  return {
    pelvis: [0, s * 0.12, 0], chest: [-0.18 * intensity, -s * 0.18, 0], head: [0.1, s * 0.12, 0],
    uaL: [s * a, 0, 0.12], faL: [-0.7, 0, 0], uaR: [-s * a * 0.6 - 0.2, 0, -0.12], faR: [-1.0, 0, 0],
    thL: [-s * a, 0, 0], shL: [Math.max(0, c) * 1.2 * intensity, 0, 0],
    thR: [s * a, 0, 0], shR: [Math.max(0, -c) * 1.2 * intensity, 0, 0],
    drop: -Math.abs(c) * 0.05 * intensity,
  };
}

export function poseAir(vy) {
  const k = vy > 0 ? 1 : 0.6;
  return {
    chest: [-0.1, 0, 0], uaL: [-0.4 * k, 0, 0.9], faL: [-0.5, 0, 0], uaR: [-0.6, 0, -0.7], faR: [-0.9, 0, 0],
    thL: [-1.0 * k, 0, 0.1], shL: [1.4 * k, 0, 0], thR: [-0.3, 0, -0.1], shR: [0.6, 0, 0],
  };
}

export function poseDefend() {
  return {
    chest: [0.05, 0.4, 0], head: [0, -0.35, 0],
    uaR: [-1.3, 0.9, -0.2], faR: [-0.6, 0, 0], uaL: [-1.2, -0.5, 0.4], faL: [-1.4, 0, 0],
    thL: [-0.35, 0, 0.1], shL: [0.5, 0, 0], thR: [0.25, 0, -0.1], shR: [0.35, 0, 0], drop: -0.1,
  };
}

export function poseDash(t) {
  return {
    chest: [-0.6, 0, 0], head: [0.4, 0, 0],
    uaL: [0.9, 0, 0.4], faL: [-0.4, 0, 0], uaR: [0.9, 0, -0.4], faR: [-0.4, 0, 0],
    thL: [-0.9, 0, 0], shL: [1.2, 0, 0], thR: [0.6, 0, 0], shR: [0.6, 0, 0], drop: -0.2 + 0 * t,
  };
}

export function poseMeditate(t) {
  const b = Math.sin(t * 1.4) * 0.03;
  return {
    chest: [b, 0, 0], head: [0.1, 0, 0],
    uaL: [-0.5, 0, 0.35], faL: [-1.2, 0.6, 0], uaR: [-0.5, 0, -0.35], faR: [-1.2, -0.6, 0],
    thL: [-1.5, 0, 0.75], shL: [2.4, 0, 0], thR: [-1.5, 0, -0.75], shR: [2.4, 0, 0], drop: -0.62,
    punhoL: 0.15, punhoR: 0.15,
  };
}

export function poseCast(kind, p) {
  // p: 0..1 do preparo até a liberação
  if (kind === 'cura') {
    return { chest: [-0.1, 0, 0], uaL: [-2.6, 0, 0.3], faL: [-0.2, 0, 0], uaR: [-2.6, 0, -0.3], faR: [-0.2, 0, 0], head: [-0.3, 0, 0], punhoL: 0, punhoR: 0 };
  }
  const push = Math.min(1, p * 1.4);
  return {
    chest: [0.05, -0.5 + push * 0.8, 0], head: [0, 0.3 - push * 0.6, 0],
    uaR: [-0.6 - push * 0.9, 0.2, -0.3], faR: [-1.1 + push * 1.0, 0, 0],
    uaL: [-0.4 - push * 1.0, -0.2, 0.3], faL: [-0.6 + push * 0.5, 0, 0],
    thL: [-0.4, 0, 0.1], shL: [0.4, 0, 0], thR: [0.3, 0, -0.1], shR: [0.2, 0, 0], drop: -0.08,
    punhoL: 0, // palma aberta ao liberar o Qi
  };
}

/** Golpes de espada: interpolação preparo → ativo → recuperação conforme o tipo. */
export function poseStrike(golpe, phase, p) {
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const keys = STRIKES[golpe];
  let from;
  let to;
  let t;
  if (phase === 'preparo') { from = keys.guarda; to = keys.preparo; t = p; } else if (phase === 'ativo') { from = keys.preparo; to = keys.golpe; t = p; } else { from = keys.golpe; to = keys.guarda; t = p * p; }
  const out = {};
  for (const k of Object.keys(keys.guarda)) out[k] = lerp(from[k], to[k], t);
  out.drop = phase === 'ativo' ? -0.12 : -0.06;
  return out;
}

const guardaBase = {
  chest: [0, 0, 0], head: [0, 0, 0], uaR: [-0.3, 0, -0.2], faR: [-0.9, 0, 0], uaL: [-0.2, 0, 0.3], faL: [-0.8, 0, 0],
  thL: [-0.3, 0, 0.08], shL: [0.35, 0, 0], thR: [0.2, 0, -0.08], shR: [0.25, 0, 0],
};

const STRIKES = {
  horizontal: {
    guarda: guardaBase,
    preparo: { ...guardaBase, chest: [0, 0.9, 0], head: [0, -0.7, 0], uaR: [-1.4, 1.1, -0.9], faR: [-0.6, 0, 0], uaL: [-0.6, 0, 0.6] },
    golpe: { ...guardaBase, chest: [0.1, -0.8, 0], head: [0, 0.6, 0], uaR: [-1.5, -0.9, -0.2], faR: [-0.1, 0, 0], uaL: [0.3, 0, 0.5], thL: [-0.6, 0, 0.1], shL: [0.5, 0, 0], thR: [0.5, 0, -0.1] },
  },
  reverso: {
    guarda: guardaBase,
    preparo: { ...guardaBase, chest: [0, -0.8, 0], head: [0, 0.6, 0], uaR: [-1.5, -1.0, -0.3], faR: [-1.2, 0, 0] },
    golpe: { ...guardaBase, chest: [0.05, 0.9, 0], head: [0, -0.6, 0], uaR: [-1.4, 1.0, -0.8], faR: [-0.1, 0, 0], thL: [-0.5, 0, 0.1], shL: [0.45, 0, 0] },
  },
  estocada: {
    guarda: guardaBase,
    preparo: { ...guardaBase, chest: [0.15, 0.5, 0], uaR: [0.4, 0, -0.3], faR: [-1.7, 0, 0], thL: [-0.2, 0, 0.1], thR: [0.4, 0, -0.1] },
    golpe: { ...guardaBase, chest: [-0.2, -0.3, 0], head: [0.2, 0.2, 0], uaR: [-1.6, 0, -0.1], faR: [0, 0, 0], uaL: [0.6, 0, 0.4], thL: [-1.0, 0, 0.1], shL: [0.9, 0, 0], thR: [0.7, 0, -0.1], shR: [0.1, 0, 0] },
  },
};

export function poseHurt() {
  return { chest: [0.45, 0, 0], head: [0.3, 0, 0], uaL: [0.5, 0, 0.5], uaR: [0.5, 0, -0.5], faL: [-0.4, 0, 0], faR: [-0.4, 0, 0], thL: [0.2, 0, 0], thR: [-0.2, 0, 0] };
}

export function poseDead() {
  return { pelvis: [-1.45, 0, 0], chest: [0.1, 0, 0], uaL: [-2.8, 0, 0.3], uaR: [-2.8, 0, -0.3], thL: [0.2, 0, 0.1], thR: [0.1, 0, -0.1], drop: -0.75 };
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
  const p = poseMonkGuard();
  const leg = esquerdo ? 'R' : 'L';
  p[`th${leg}`] = [-(alto ? 1.5 : 0.85) * e, 0, 0];
  p[`sh${leg}`] = [0.8 * (1 - e) + 0.12, 0, 0];
  p[`ft${leg}`] = [0.16, 0, 0];
  p.chest = [-e * 0.12, 0, 0];
  return p;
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
