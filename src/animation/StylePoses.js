// Poses dos estilos de luta: punhos (Tigre, Garça, Urso), sabre, lança e selos de mão.
// Mesmas convenções de Poses.js: euler [x, y, z] por articulação, x negativo leva o membro à frente,
// sh positivo dobra o joelho, drop = descida do quadril em metros. A arma fica na mão R.
import {
  blendPose, ease, poseCast, poseChuteTornado, poseCorteQi, poseDash, poseElbow, poseEstocadaRelampago, poseGiroLamina, poseGuard,
  poseKick, poseKnee, poseMonkGuard, posePalmPush, posePunch, poseRoundhouse, poseUppercut, registerStrikes, strikeKeys,
} from './Poses.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (k, a, b) => clamp01((k - a) / (b - a));
const TAU = Math.PI * 2;

// ================================================================ Punhos (golpes físicos)

/** Ombrada: gira o ombro à frente, tronco baixo e avança com a perna da frente. */
export function poseOmbrada(e) {
  const p = poseMonkGuard();
  return {
    ...p,
    pelvis: [0, 0.55 * e, 0], spine: [0.3 * e, 0.3 * e, 0], chest: [0.25 * e, 0.45 * e, 0.1 * e], head: [-0.25 * e, -0.6 * e, 0],
    uaL: [-0.25, 0, 0.15 + 0.15 * e], faL: [-2.0, 0, 0], uaR: [-0.9, 0, -0.2], faR: [-1.6, 0, 0],
    thL: [-0.4 - 0.6 * e, 0, 0.06], shL: [0.4 + 0.5 * e, 0, 0], thR: [0.2 + 0.55 * e, 0, -0.06], shR: [0.3, 0, 0],
    drop: -0.05 - 0.2 * e, punhoL: 1, punhoR: 1,
  };
}

/** Rasteira: agacha sobre uma perna e varre a outra rente ao chão enquanto o corpo gira. */
export function poseRasteira(e, k) {
  const baixa = ease.inOut(seg(k, 0, 0.3)) * (1 - ease.inOut(seg(k, 0.8, 1)));
  const varre = ease.inOut(seg(k, 0.15, 0.75));
  return blendPose(poseMonkGuard(), {
    pelvis: [0, -1.4 * varre, 0], spine: [0.45, 0.2, 0], chest: [0.3, 0.2, 0], head: [-0.4, 0.3, 0],
    uaL: [-0.6, 0, 0.6], faL: [-0.4, 0, 0], uaR: [-1.1, 0, -0.3], faR: [-0.3, 0, 0], haR: [0.6, 0, 0],
    thR: [-1.5, 0, -0.25], shR: [2.25, 0, 0], ftR: [0.4, 0, 0],
    thL: [-0.25, 0, 1.0 + 0.4 * e], shL: [0.05, 0, 0], ftL: [-0.5, 0, 0],
    drop: -0.58, punhoL: 0.3, punhoR: 0.3,
  }, baixa);
}

/** Chute giratório de costas: uma volta completa do quadril e a perna estendida para trás no impacto. */
export function poseChuteGiratorio(e, k) {
  const volta = ease.inOut(seg(k, 0, 0.7)) * TAU;
  const p = poseMonkGuard();
  return {
    ...p,
    pelvis: [0, volta, 0], spine: [0.35 * e, 0, 0], chest: [0.25 * e, 0, 0.1 * e], head: [-0.2 * e, -Math.min(1.2, volta) * 0.4, 0],
    thL: [1.35 * e, 0, 0.1], shL: [0.4 * (1 - e) + 0.05, 0, 0], ftL: [0.5 * e, 0, 0],
    thR: [-0.15, 0, -0.06], shR: [0.35, 0, 0],
    uaL: [-0.6, 0, 0.5 + 0.4 * e], faL: [-1.2, 0, 0], uaR: [-0.6, 0, -0.5 - 0.4 * e], faR: [-1.2, 0, 0],
    drop: -0.08, punhoL: 1, punhoR: 1,
  };
}

/** Pisão: ergue o joelho bem alto e crava o pé no chão com o peso do corpo. */
export function posePisao(k) {
  const ergue = ease.out(seg(k, 0, 0.45)) * (1 - ease.in(seg(k, 0.45, 0.6)));
  const crava = ease.back(seg(k, 0.45, 0.62)) * (1 - ease.inOut(seg(k, 0.75, 1)));
  const p = poseMonkGuard();
  return {
    ...p,
    spine: [0.1 * crava - 0.1 * ergue, 0, 0], chest: [0.2 * crava - 0.1 * ergue, 0, 0], head: [0.15 * crava, 0, 0],
    thL: [-1.5 * ergue - 0.55 * crava, 0, 0.12], shL: [1.7 * ergue + 0.6 * crava, 0, 0], ftL: [0.3 * ergue, 0, 0],
    thR: [-0.15 - 0.55 * crava, 0, -0.12], shR: [0.25 + 0.95 * crava, 0, 0],
    uaL: [-0.4 + 0.3 * crava, 0, 0.6 + 0.3 * crava], faL: [-1.0, 0, 0], uaR: [-0.4 + 0.3 * crava, 0, -0.6 - 0.3 * crava], faR: [-1.0, 0, 0],
    drop: 0.05 * ergue - 0.3 * crava, punhoL: 1, punhoR: 1,
  };
}

/** Agarrão e projeção: estende os braços, agarra, ergue acima do ombro e arremessa por cima. */
export function poseProjecao(k) {
  const alcanca = ease.out(seg(k, 0, 0.3));
  const ergue = ease.inOut(seg(k, 0.3, 0.6));
  const joga = ease.back(seg(k, 0.6, 0.8));
  const volta = ease.inOut(seg(k, 0.85, 1));
  const g = poseMonkGuard();
  const agarra = { ...g, spine: [0.3, 0, 0], chest: [0.2, 0, 0], uaL: [-1.4, 0, 0.1], faL: [-0.5, 0, 0], uaR: [-1.4, 0, -0.1], faR: [-0.5, 0, 0], thL: [-0.7, 0, 0.1], shL: [0.8, 0, 0], thR: [0.3, 0, -0.1], shR: [0.5, 0, 0], drop: -0.22, punhoL: 0.9, punhoR: 0.9 };
  const alto = { ...agarra, spine: [-0.25, 0, 0], chest: [-0.35, 0.3, 0], head: [-0.3, 0, 0], uaL: [-2.8, 0, 0.3], faL: [-0.8, 0, 0], uaR: [-2.8, 0, -0.3], faR: [-0.8, 0, 0], thL: [-0.3, 0, 0.14], shL: [0.5, 0, 0], thR: [0.1, 0, -0.14], shR: [0.45, 0, 0], drop: -0.12 };
  const solta = { ...agarra, pelvis: [0, -0.7, 0], spine: [0.55, -0.3, 0], chest: [0.45, -0.5, 0], head: [0.2, 0.4, 0], uaL: [-0.6, 0, 0.5], faL: [-0.2, 0, 0], uaR: [-0.6, 0, -0.5], faR: [-0.2, 0, 0], thL: [-1.0, 0, 0.1], shL: [1.0, 0, 0], thR: [0.6, 0, -0.1], shR: [0.3, 0, 0], drop: -0.3, punhoL: 0.2, punhoR: 0.2 };
  let pose = blendPose(g, agarra, alcanca);
  pose = blendPose(pose, alto, ergue);
  pose = blendPose(pose, solta, joga);
  return blendPose(pose, g, volta);
}

/** Cotovelada descendente: ergue o cotovelo acima da cabeça e crava para baixo. */
export function poseCotoveladaDesc(e, k) {
  const ergue = ease.out(seg(k, 0, 0.4));
  const p = poseMonkGuard();
  const desce = e;
  return {
    ...p,
    spine: [0.35 * desce - 0.1 * ergue, 0, 0], chest: [0.35 * desce - 0.15 * ergue, -0.2, 0], head: [0.1 * desce, 0, 0],
    uaL: [-2.7 * ergue * (1 - desce) - 0.9 * desce, 0, 0.35], faL: [-2.1, 0, 0],
    thL: [-0.6 * desce - 0.3, 0, 0.08], shL: [0.7 * desce + 0.3, 0, 0], thR: [0.35 * desce + 0.15, 0, -0.08], shR: [0.4, 0, 0],
    drop: -0.2 * desce - 0.03, punhoL: 1, punhoR: 1,
  };
}

/** Garra Rasgante: as duas mãos em garra rasgam em X à frente do peito. */
export function poseGarra(k) {
  const arma = ease.inOut(seg(k, 0, 0.55));
  const rasga = ease.back(seg(k, 0.55, 0.75)) * (1 - ease.inOut(seg(k, 0.82, 1)));
  const base = poseMonkGuard();
  const alto = { ...base, chest: [-0.15, 0, 0], uaL: [-2.5, 0, 0.6], faL: [-0.7, 0, 0], uaR: [-2.5, 0, -0.6], faR: [-0.7, 0, 0], thL: [-0.3, 0, 0.1], shL: [0.4, 0, 0], drop: -0.05, punhoL: 0.5, punhoR: 0.5 };
  const baixo = { ...base, spine: [0.3, 0, 0], chest: [0.3, 0, 0], uaL: [-0.6, -0.4, -0.2], faL: [-0.2, 0, 0], uaR: [-0.6, 0.4, 0.2], faR: [-0.2, 0, 0], thL: [-0.85, 0, 0.1], shL: [0.85, 0, 0], thR: [0.5, 0, -0.1], drop: -0.25, punhoL: 0.5, punhoR: 0.5 };
  return blendPose(blendPose(base, alto, arma), baixo, rasga);
}

/** Cabeçada: puxa o tronco para trás e golpeia com a testa, mãos agarrando à frente. */
export function poseCabecada(k) {
  const recua = ease.inOut(seg(k, 0, 0.55)) * (1 - ease.back(seg(k, 0.55, 0.7)));
  const bate = ease.back(seg(k, 0.55, 0.7)) * (1 - ease.inOut(seg(k, 0.8, 1)));
  const p = poseMonkGuard();
  return {
    ...p,
    spine: [-0.3 * recua + 0.45 * bate, 0, 0], chest: [-0.25 * recua + 0.35 * bate, 0, 0], neck: [-0.2 * recua + 0.3 * bate, 0, 0], head: [-0.2 * recua + 0.35 * bate, 0, 0],
    uaL: [-1.3, 0, 0.2], faL: [-0.6, 0, 0], uaR: [-1.3, 0, -0.2], faR: [-0.6, 0, 0],
    thL: [-0.3 - 0.5 * bate, 0, 0.08], shL: [0.35 + 0.4 * bate, 0, 0], drop: -0.05 - 0.1 * bate, punhoL: 0.9, punhoR: 0.9,
  };
}

/** Chute do Machado: perna sobe esticada acima da cabeça e desce como um machado. */
export function poseChuteMachado(k) {
  const sobe = ease.out(seg(k, 0, 0.6));
  const desce = ease.in(seg(k, 0.6, 0.78));
  const volta = ease.inOut(seg(k, 0.82, 1));
  const p = poseMonkGuard();
  const ang = -2.6 * sobe + 2.0 * desce;
  return blendPose({
    ...p,
    chest: [-0.3 * sobe + 0.4 * desce, 0, 0], spine: [-0.15 * sobe + 0.2 * desce, 0, 0],
    thL: [ang, 0, 0.1], shL: [0.05 + 0.3 * desce, 0, 0], ftL: [-0.3, 0, 0],
    thR: [0.1, 0, -0.08], shR: [0.3 + 0.4 * desce, 0, 0],
    uaL: [-0.6, 0, 0.6], faL: [-1.2, 0, 0], uaR: [-0.6, 0, -0.6], faR: [-1.2, 0, 0],
    drop: 0.06 * sobe - 0.2 * desce, punhoL: 1, punhoR: 1,
  }, p, volta);
}

/** Golpes do combo de punhos (todos os estilos). e = pulso do impacto, k = progresso do golpe. */
export function fistStylePose(golpe, e, k) {
  switch (golpe) {
    case 'ombrada': return poseOmbrada(e);
    case 'chute_frontal': return poseKick(true, e, true);
    case 'rasteira': return poseRasteira(e, k);
    case 'chute_giratorio': return poseChuteGiratorio(e, k);
    case 'pisao': return posePisao(k);
    case 'projecao': return poseProjecao(k);
    case 'cotovelada_desc': return poseCotoveladaDesc(e, k);
    case 'jab': return posePunch(false, e);
    case 'direto': return posePunch(true, e, true);
    case 'cotovelada': return poseElbow(true, e);
    case 'gancho': return poseUppercut(e);
    case 'chute_baixo': return poseKick(false, e, false);
    case 'chute_alto': return poseRoundhouse(Math.max(e, k < 0.5 ? ease.inOut(k * 2) * 0.9 : e));
    case 'joelhada': return poseKnee(false, e);
    case 'empurrao': return posePalmPush(e);
    default: return null;
  }
}

/** Guarda de antebraço: braços verticais diante do rosto, pronto para desviar e contra-atacar. */
export function poseAparoPunho(k) {
  const e = ease.out(seg(k, 0, 0.3));
  const p = poseMonkGuard();
  return blendPose(p, { ...p, chest: [0.05, 0.25, 0], uaL: [-1.4, -0.3, 0.2], faL: [-1.9, 0, 0], uaR: [-1.0, 0.3, -0.2], faR: [-1.7, 0, 0], thL: [-0.45, 0, 0.1], shL: [0.55, 0, 0], drop: -0.12, punhoL: 1, punhoR: 1 }, e);
}

// ================================================================ Sabre

const SABRE = {
  ...poseGuard, pelvis: [0, 0.3, 0], spine: [0.08, 0.15, 0], chest: [0.08, 0.2, 0], head: [0, -0.2, 0],
  uaR: [-0.25, 0.2, -0.45], faR: [-0.7, 0, 0], uaL: [-0.6, 0, 0.3], faL: [-1.4, 0, 0], punhoL: 0.9,
  thL: [-0.5, 0, 0.1], shL: [0.6, 0, 0], thR: [0.35, 0, -0.12], shR: [0.45, 0, 0], drop: -0.13,
};

// ================================================================ Lança (duas mãos na haste)

const LANCA = {
  pelvis: [0, 0.55, 0], spine: [0.05, 0.2, 0], chest: [0.05, 0.25, 0], head: [0, -0.7, 0],
  uaR: [-0.25, 0.3, -0.35], faR: [-1.35, 0, 0], uaL: [-1.05, -0.35, 0.35], faL: [-0.45, 0, 0], punhoL: 0.9, punhoR: 1,
  thL: [-0.5, 0, 0.12], shL: [0.55, 0, 0], thR: [0.4, 0, -0.12], shR: [0.4, 0, 0], drop: -0.14,
};

registerStrikes({
  // Diagonal pesado: lâmina sobre o ombro direito desce até o quadril esquerdo.
  sb_diagonal: {
    guard: SABRE,
    wind: { ...SABRE, pelvis: [0, 0.5, 0], spine: [-0.05, 0.4, 0], chest: [-0.1, 0.55, 0], head: [0, -0.5, 0], uaR: [-2.6, 0.7, -0.7], faR: [-1.3, 0, 0], uaL: [-0.9, -0.3, 0.5], thL: [-0.3, 0, 0.1], shL: [0.4, 0, 0], drop: -0.08 },
    hit: { ...SABRE, pelvis: [0, -0.45, 0], spine: [0.35, -0.4, 0], chest: [0.35, -0.55, 0.15], head: [0.1, 0.5, 0], uaR: [-0.8, -0.9, 0.15], faR: [-0.1, 0, 0], uaL: [0.3, 0, 0.6], faL: [-0.6, 0, 0], thL: [-1.0, 0, 0.1], shL: [0.95, 0, 0], thR: [0.6, 0, -0.1], shR: [0.25, 0, 0], drop: -0.27 },
    follow: { ...SABRE, pelvis: [0, -0.55, 0], spine: [0.4, -0.5, 0], chest: [0.4, -0.65, 0.15], head: [0.1, 0.6, 0], uaR: [-0.45, -1.2, 0.3], faR: [-0.3, 0, 0], uaL: [0.3, 0, 0.6], thL: [-0.95, 0, 0.1], shL: [0.9, 0, 0], thR: [0.55, 0, -0.1], drop: -0.25 },
  },
  // Revés ascendente: do quadril esquerdo, baixo, até o alto à direita.
  sb_baixo: {
    guard: SABRE,
    wind: { ...SABRE, pelvis: [0, -0.5, 0], spine: [0.35, -0.4, 0], chest: [0.3, -0.55, 0], head: [-0.1, 0.5, 0], uaR: [-0.35, -1.0, 0.25], faR: [-0.9, 0, 0], thL: [-0.8, 0, 0.1], shL: [1.1, 0, 0], thR: [0.3, 0, -0.1], shR: [0.8, 0, 0], drop: -0.32 },
    hit: { ...SABRE, pelvis: [0, 0.5, 0], spine: [-0.15, 0.45, 0], chest: [-0.2, 0.6, -0.1], head: [-0.3, -0.5, 0], uaR: [-2.5, 0.9, -0.8], faR: [-0.1, 0, 0], uaL: [0.2, 0, 0.7], faL: [-0.6, 0, 0], thL: [-0.5, 0, 0.1], shL: [0.4, 0, 0], thR: [0.35, 0, -0.1], shR: [0.2, 0, 0], drop: -0.04 },
    follow: { ...SABRE, pelvis: [0, 0.6, 0], spine: [-0.2, 0.5, 0], chest: [-0.25, 0.7, -0.1], head: [-0.3, -0.6, 0], uaR: [-2.9, 1.2, -0.6], faR: [-0.35, 0, 0], uaL: [0.2, 0, 0.7], thL: [-0.45, 0, 0.1], shL: [0.4, 0, 0], drop: -0.05 },
  },
  // Giro horizontal: braço estendido para fora, o corpo dá uma volta (o jogador gira).
  sb_giro: {
    guard: SABRE,
    wind: { ...SABRE, pelvis: [0, 0.6, 0], spine: [0.1, 0.5, 0], chest: [0.1, 0.6, 0], head: [0, -0.6, 0], uaR: [-1.4, 1.1, -1.0], faR: [-0.5, 0, 0], uaL: [-0.4, 0, 0.9], drop: -0.22 },
    hit: { ...SABRE, pelvis: [0, 0, 0], spine: [0.2, 0, 0.15], chest: [0.15, 0, 0.2], head: [-0.2, 0, -0.15], uaR: [-1.5, 0, -1.45], faR: [-0.05, 0, 0], uaL: [-0.4, 0, 1.0], faL: [-0.5, 0, 0], thL: [-0.7, 0, 0.25], shL: [0.9, 0, 0], thR: [-0.2, 0, -0.35], shR: [0.7, 0, 0], drop: -0.3 },
    follow: { ...SABRE, pelvis: [0, -0.4, 0], spine: [0.15, -0.3, 0.1], chest: [0.1, -0.4, 0.1], head: [0, 0.4, 0], uaR: [-1.3, -1.0, -0.6], faR: [-0.2, 0, 0], uaL: [-0.3, 0, 0.8], thL: [-0.6, 0, 0.2], shL: [0.8, 0, 0], drop: -0.25 },
  },
  // Esmagar: salto curto com a lâmina nas duas mãos acima da cabeça e queda com o peso do corpo.
  sb_esmagar: {
    guard: SABRE,
    wind: { ...SABRE, pelvis: [0, 0.05, 0], spine: [-0.25, 0, 0], chest: [-0.3, 0, 0], head: [-0.3, 0, 0], uaR: [-3.0, 0.2, -0.2], faR: [-1.5, 0, 0], uaL: [-2.9, -0.2, 0.25], faL: [-1.4, 0, 0], thL: [-0.9, 0, 0.1], shL: [1.4, 0, 0], thR: [-0.3, 0, -0.1], shR: [1.0, 0, 0], drop: 0.3 },
    hit: { ...SABRE, pelvis: [0, 0, 0], spine: [0.55, 0, 0], chest: [0.5, 0, 0], head: [0.15, 0, 0], uaR: [-1.0, 0, -0.08], faR: [-0.05, 0, 0], uaL: [-0.95, -0.35, 0.15], faL: [-0.45, 0, 0], thL: [-1.3, 0, 0.12], shL: [1.5, 0, 0], thR: [0.2, 0, -0.1], shR: [1.6, 0, 0], drop: -0.55 },
    follow: { ...SABRE, spine: [0.55, 0, 0], chest: [0.5, 0, 0], uaR: [-0.8, 0, -0.1], faR: [-0.1, 0, 0], uaL: [-0.8, -0.3, 0.15], faL: [-0.5, 0, 0], thL: [-1.3, 0, 0.12], shL: [1.5, 0, 0], thR: [0.2, 0, -0.1], shR: [1.6, 0, 0], drop: -0.55 },
  },
  // Lança: estocada média — a mão de trás empurra a haste pela mão da frente.
  ln_estocada: {
    guard: LANCA,
    wind: { ...LANCA, pelvis: [0, 0.75, 0], chest: [-0.05, 0.4, 0], uaR: [0.45, 0.3, -0.35], faR: [-1.6, 0, 0], uaL: [-0.8, -0.3, 0.35], faL: [-0.8, 0, 0], thL: [-0.3, 0, 0.1], shR: [0.55, 0, 0], drop: -0.16 },
    hit: { ...LANCA, pelvis: [0, 0.15, 0], spine: [0.2, 0.05, 0], chest: [0.2, 0.05, 0], head: [-0.2, -0.1, 0], uaR: [-1.55, 0, -0.05], faR: [-0.05, 0, 0], uaL: [-1.5, 0, 0.05], faL: [-0.1, 0, 0], thL: [-1.05, 0, 0.1], shL: [1.0, 0, 0], thR: [0.75, 0, -0.1], shR: [0.1, 0, 0], drop: -0.27 },
    follow: { ...LANCA, pelvis: [0, 0.2, 0], spine: [0.15, 0.05, 0], chest: [0.15, 0.1, 0], uaR: [-1.4, 0, -0.1], faR: [-0.25, 0, 0], uaL: [-1.35, 0, 0.1], faL: [-0.2, 0, 0], thL: [-0.95, 0, 0.1], shL: [0.9, 0, 0], thR: [0.65, 0, -0.1], drop: -0.24 },
  },
  // Estocada alta: ponta sobe na altura da cabeça do adversário.
  ln_alta: {
    guard: LANCA,
    wind: { ...LANCA, pelvis: [0, 0.7, 0], chest: [-0.15, 0.4, 0], uaR: [0.2, 0.3, -0.5], faR: [-2.0, 0, 0], uaL: [-1.3, -0.2, 0.35], faL: [-0.7, 0, 0], drop: -0.2 },
    hit: { ...LANCA, pelvis: [0, 0.1, 0], spine: [0.05, 0, 0], chest: [-0.1, 0, 0], head: [-0.35, 0, 0], uaR: [-2.1, 0, -0.1], faR: [-0.05, 0, 0], uaL: [-2.0, 0, 0.05], faL: [-0.1, 0, 0], thL: [-0.9, 0, 0.1], shL: [0.8, 0, 0], thR: [0.7, 0, -0.1], shR: [0.05, 0, 0], ftR: [-0.4, 0, 0], drop: -0.15 },
    follow: { ...LANCA, pelvis: [0, 0.2, 0], chest: [-0.05, 0.1, 0], uaR: [-1.9, 0, -0.15], faR: [-0.3, 0, 0], uaL: [-1.8, 0, 0.1], faL: [-0.3, 0, 0], thL: [-0.85, 0, 0.1], shL: [0.8, 0, 0], drop: -0.17 },
  },
  // Varredura baixa: a haste varre rente às canelas da direita para a esquerda.
  ln_varredura: {
    guard: LANCA,
    wind: { ...LANCA, pelvis: [0, 0.9, 0], spine: [0.3, 0.4, 0], chest: [0.3, 0.6, 0], head: [-0.2, -0.9, 0], uaR: [-0.6, 1.0, -0.8], faR: [-0.5, 0, 0], uaL: [-0.9, 0.4, 0.2], faL: [-0.3, 0, 0], thL: [-0.9, 0, 0.15], shL: [1.3, 0, 0], thR: [0.3, 0, -0.15], shR: [1.0, 0, 0], drop: -0.38 },
    hit: { ...LANCA, pelvis: [0, -0.4, 0], spine: [0.45, -0.4, 0], chest: [0.4, -0.6, 0], head: [-0.3, 0.6, 0], uaR: [-0.85, -1.0, -0.15], faR: [-0.1, 0, 0], uaL: [-0.8, -0.9, 0.4], faL: [-0.2, 0, 0], thL: [-1.0, 0, 0.2], shL: [1.4, 0, 0], thR: [0.35, 0, -0.2], shR: [1.1, 0, 0], drop: -0.45 },
    follow: { ...LANCA, pelvis: [0, -0.6, 0], spine: [0.4, -0.55, 0], chest: [0.35, -0.75, 0], head: [-0.2, 0.7, 0], uaR: [-0.7, -1.3, 0.1], faR: [-0.2, 0, 0], uaL: [-0.6, -1.1, 0.5], thL: [-0.95, 0, 0.2], shL: [1.3, 0, 0], thR: [0.3, 0, -0.2], shR: [1.0, 0, 0], drop: -0.42 },
  },
  // Giro da haste: a lança roda acima da cabeça (o jogador gira) e desce em arco.
  ln_giro: {
    guard: LANCA,
    wind: { ...LANCA, pelvis: [0, 0.3, 0], chest: [-0.2, 0.3, 0], head: [-0.2, -0.3, 0], uaR: [-2.7, 0.3, -0.5], faR: [-0.6, 0, 0], uaL: [-2.6, -0.3, 0.6], faL: [-0.6, 0, 0], drop: -0.1 },
    hit: { ...LANCA, pelvis: [0, 0, 0], spine: [0.15, 0, 0.1], chest: [0.1, 0, 0.15], head: [0, 0, -0.1], uaR: [-1.6, -0.4, -1.2], faR: [-0.1, 0, 0], uaL: [-1.3, 0.4, 0.9], faL: [-0.3, 0, 0], thL: [-0.7, 0, 0.25], shL: [0.9, 0, 0], thR: [-0.2, 0, -0.3], shR: [0.7, 0, 0], drop: -0.28 },
    follow: { ...LANCA, pelvis: [0, -0.3, 0], spine: [0.2, -0.2, 0], chest: [0.15, -0.3, 0], uaR: [-1.2, -0.8, -0.6], faR: [-0.3, 0, 0], uaL: [-1.1, -0.4, 0.5], faL: [-0.3, 0, 0], thL: [-0.6, 0, 0.2], shL: [0.8, 0, 0], drop: -0.24 },
  },
  // Investida longa: corpo quase horizontal, as duas mãos levam a ponta ao alvo.
  ln_investida: {
    guard: LANCA,
    wind: { ...LANCA, pelvis: [0, 0.8, 0], spine: [-0.05, 0.4, 0], chest: [-0.1, 0.5, 0], uaR: [0.5, 0.3, -0.35], faR: [-1.5, 0, 0], uaL: [-0.7, -0.4, 0.4], faL: [-1.0, 0, 0], thL: [-0.3, 0, 0.1], shL: [0.9, 0, 0], thR: [0.3, 0, -0.1], shR: [0.9, 0, 0], drop: -0.3 },
    hit: { ...LANCA, pelvis: [0.15, 0.05, 0], spine: [0.4, 0, 0], chest: [0.3, 0, 0], head: [-0.55, 0, 0], uaR: [-1.7, 0, -0.05], faR: [0, 0, 0], uaL: [-1.65, 0, 0.05], faL: [-0.05, 0, 0], thL: [-1.3, 0, 0.08], shL: [1.3, 0, 0], thR: [0.95, 0, -0.08], shR: [0.15, 0, 0], ftR: [-0.4, 0, 0], drop: -0.4 },
    follow: { ...LANCA, pelvis: [0.1, 0.1, 0], spine: [0.35, 0, 0], chest: [0.25, 0.05, 0], head: [-0.45, 0, 0], uaR: [-1.55, 0, -0.1], faR: [-0.2, 0, 0], uaL: [-1.5, 0, 0.1], faL: [-0.2, 0, 0], thL: [-1.2, 0, 0.08], shL: [1.2, 0, 0], thR: [0.85, 0, -0.08], drop: -0.37 },
  },
});

export const poseGuardaSabre = SABRE;
export const poseGuardaLanca = LANCA;

/** Guarda parada de cada arma, com respiração. */
export function poseGuardaArma(classe, t) {
  const b = Math.sin(t * 1.6) * 0.02;
  const base = classe === 'lanca' ? LANCA : SABRE;
  return { ...base, chest: [base.chest[0] + b, base.chest[1], base.chest[2]], drop: base.drop + b * 0.3 };
}

// ================================================================ Selos de mão

/** Mãos unidas em selo diante do peito (postura de selo parada). */
export function poseSeloGuarda(t = 0) {
  const b = Math.sin(t * 1.5);
  return {
    spine: [0.02, 0.1, 0], chest: [0.02 + b * 0.02, 0.1, 0], head: [-0.02, -0.1, 0],
    uaL: [-0.85, -0.3, 0.3], faL: [-1.75, 0, 0], haL: [-0.3, 0, -0.4], uaR: [-0.85, 0.3, -0.3], faR: [-1.75, 0, 0], haR: [-0.3, 0, 0.4],
    thL: [-0.25, 0, 0.1], shL: [0.3, 0, 0], thR: [0.2, 0, -0.1], shR: [0.25, 0, 0], drop: -0.05 + b * 0.006, punhoL: 0.55, punhoR: 0.55,
  };
}

/** Selo erguido à altura do rosto, concentrando o Qi (preparo das técnicas de selo). */
function seloAlto() {
  return {
    spine: [-0.05, 0, 0], chest: [-0.1, 0, 0], head: [0.05, 0, 0],
    uaL: [-1.35, -0.3, 0.25], faL: [-1.6, 0, 0], haL: [-0.2, 0, -0.4], uaR: [-1.35, 0.3, -0.25], faR: [-1.6, 0, 0], haR: [-0.2, 0, 0.4],
    thL: [-0.35, 0, 0.12], shL: [0.45, 0, 0], thR: [0.3, 0, -0.12], shR: [0.35, 0, 0], drop: -0.1, punhoL: 0.6, punhoR: 0.6,
  };
}

/** Disparo de Ki: uma palma avança enquanto a outra mão segura o selo; lado alterna. duplo = as duas. */
export function poseSeloDisparo(lado, e, duplo = false) {
  const p = poseSeloGuarda();
  const s = lado === 'e' ? 'L' : 'R';
  const sg = s === 'L' ? 1 : -1;
  if (duplo) {
    return { ...p, chest: [0.1 * e, 0, 0], uaL: [-0.85 - 0.75 * e, -0.3 + 0.3 * e, 0.3 - 0.15 * e], faL: [-1.75 + 1.6 * e, 0, 0], haL: [-0.9 * e, 0, 0], uaR: [-0.85 - 0.75 * e, 0.3 - 0.3 * e, -0.3 + 0.15 * e], faR: [-1.75 + 1.6 * e, 0, 0], haR: [-0.9 * e, 0, 0], thL: [-0.5 * e - 0.25, 0, 0.1], shL: [0.55, 0, 0], drop: -0.05 - 0.08 * e, punhoL: 0.05, punhoR: 0.05 };
  }
  return {
    ...p,
    chest: [0.05 * e, -sg * 0.35 * e, 0], pelvis: [0, -sg * 0.15 * e, 0],
    [`ua${s}`]: [-0.7 - 0.85 * e, 0, sg * (0.25 - 0.1 * e)], [`fa${s}`]: [-1.6 + 1.5 * e, 0, 0], [`ha${s}`]: [-0.9 * e, 0, 0],
    [`punho${s}`]: 0.55 - 0.5 * e,
    thL: [-0.25 - 0.3 * e, 0, 0.1], shL: [0.3 + 0.2 * e, 0, 0],
  };
}

/** Técnica de selo: forma o selo no alto (preparo) e libera com o gesto do tipo (poseCast). */
export function poseSeloTecnica(kind, k, r) {
  const forma = blendPose(poseSeloGuarda(), seloAlto(), ease.inOut(k));
  if (k < 1) return forma;
  return blendPose(forma, poseCast(kind, 1, r), ease.out(clamp01(r * 4)));
}

// ================================================================ Técnicas (anim)

/** Investidas: k = progresso da investida (0..1). */
export function poseInvestida(anim, k) {
  const e = ease.out(seg(k, 0, 0.25)) * (1 - ease.inOut(seg(k, 0.8, 1)));
  const arco = Math.sin(clamp01(k) * Math.PI);
  switch (anim) {
    case 'ombrada': return poseOmbrada(e);
    case 'passo_baixo': return poseDash(k * 0.32);
    case 'joelhada_voadora': {
      const p = poseKnee(false, Math.min(1, e * 1.2));
      return { ...p, thR: [-0.9 * arco, 0, -0.1], shR: [1.6 * arco, 0, 0], uaL: [-2.0 * arco - 0.4, 0, 0.3], uaR: [-2.0 * arco - 0.4, 0, -0.3], faL: [-1.0, 0, 0], faR: [-1.0, 0, 0], drop: 0.55 * arco };
    }
    case 'salto': {
      const p = poseChuteTornado(0.5);
      return { ...p, pelvis: [0, 0, 0], thL: [-1.1, 0, 0.1], shL: [1.8, 0, 0], thR: [-0.6, 0, -0.1], shR: [1.4, 0, 0], uaL: [-0.6, 0, 1.2], uaR: [-0.6, 0, -1.2], drop: 0.6 * arco };
    }
    case 'salto_impacto': {
      const K = strikeKeys('sb_esmagar');
      const alto = { ...K.wind, drop: 0.7 * arco };
      return k < 0.75 ? blendPose(K.guard, alto, ease.out(seg(k, 0, 0.3))) : blendPose(alto, K.hit, ease.in(seg(k, 0.75, 1)));
    }
    case 'serpente': { const K = strikeKeys('ln_investida'); return blendPose(K.guard, K.hit, e); }
    case 'saque': { const K = strikeKeys('sb_diagonal'); return k < 0.3 ? blendPose(K.guard, K.wind, ease.out(k / 0.3)) : blendPose(K.wind, K.follow, ease.out(seg(k, 0.3, 0.7))); }
    default: return poseEstocadaRelampago(k);
  }
}

/** Pose da técnica em execução (fora as rajadas, tratadas à parte). k = preparo 0..1, r = liberação 0..1, total = 0..1. */
export function poseTecnica(anim, tipo, k, r, total) {
  switch (anim) {
    case 'garra': return poseGarra(total);
    case 'chute_machado': return poseChuteMachado(total);
    case 'cabecada': return poseCabecada(total);
    case 'rasteira': return poseRasteira(1, total);
    case 'pisao': return posePisao(total);
    case 'agarrao': return poseProjecao(total);
    case 'varredura': {
      const K = strikeKeys('ln_varredura');
      return total < 0.3 ? blendPose(K.guard, K.wind, ease.inOut(total / 0.3)) : total < 0.8 ? K.hit : blendPose(K.hit, K.guard, ease.inOut(seg(total, 0.8, 1)));
    }
    case 'arremesso_lanca': {
      const K = strikeKeys('ln_alta');
      return k < 1 ? blendPose(K.guard, { ...K.wind, uaR: [0.6, 0.2, -0.5], faR: [-1.9, 0, 0] }, ease.inOut(k)) : blendPose(K.wind, { ...K.hit, uaR: [-2.4, 0, -0.1] }, ease.back(clamp01(r * 3)));
    }
    case 'corte_ceu': {
      const K = strikeKeys('descendente');
      return k < 1 ? blendPose(poseGuard, K.wind, ease.inOut(k)) : blendPose(K.hit, K.follow, ease.out(clamp01(r * 2)));
    }
    case 'corte_qi': return poseCorteQi(k, r);
    case 'giro_lamina': return poseGiroLamina(total);
    case 'giro_chute': return poseChuteTornado(total);
    case 'selo': return poseSeloTecnica(tipo, k, r);
    default: return null;
  }
}

/** Golpe de cada rajada: punhos alternados, estocadas de espada, de lança ou giros de sabre. */
export function poseRajada(anim, i, local) {
  const e = Math.sin(clamp01(local) * Math.PI);
  switch (anim) {
    case 'rajada_espada': { const K = strikeKeys('estocada'); return blendPose(K.wind, K.hit, e); }
    case 'rajada_lanca': { const K = strikeKeys(i % 2 ? 'ln_alta' : 'ln_estocada'); return blendPose(K.wind, K.hit, e); }
    case 'tornado': { const K = strikeKeys('sb_giro'); return blendPose(K.wind, K.hit, 0.6 + 0.4 * e); }
    default: return posePunch(i % 2 === 1, e, false);
  }
}
