// Laboratório de Corpos: compara biotipos, trajes, peles, poses e vistas dos corpos NEXUS.
import * as THREE from 'three';
import './lab.css';
import { NexusRig, OUTFITS, PROFILES, SKINS, preloadNexus } from '../render/NexusRig.js';
import { poseAparo, poseChuteTornado, poseCorteQi, poseEstocadaRelampago, poseGiroLamina, poseLevantar, posePeleBronze, poseSacar, poseUsarItem, poseSismico, poseColherErvas, poseMartelar, poseMachadar, poseMexer, poseAceno, poseFalar, fistPose, poseFlexao, poseAgachamento, attackPulse, blendPose, ease, poseAir, poseDash, poseDead, poseHurt, poseJumpStart, poseLand, poseCast, poseDefend, poseIdle, poseKick, poseKnee, poseMeditate, poseMonkBlock, poseMonkGuard, poseMonkPalm, posePunch, poseRun, poseStrike, poseUppercut, poseCavalo, poseTempera, poseBanho, poseContemplacao, poseLotus } from '../animation/Poses.js';
import { VoidStep } from '../game/VoidStep.js';
import * as Save from '../persistence/SaveManager.js';
import skillsData from '../data/skills.json';
import { fistStylePose, poseSeloDisparo, poseSeloGuarda, poseTecnica, poseInvestida } from '../animation/StylePoses.js';

const canvas = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17141c);
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
scene.add(new THREE.HemisphereLight(0xfff4e0, 0x2a2430, 1.4));
const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
key.position.set(-2.5, 4, 3);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -3;
key.shadow.camera.right = 3;
key.shadow.camera.top = 3;
key.shadow.camera.bottom = -1;
scene.add(key);
const back = new THREE.DirectionalLight(0x9fb8ff, 0.9);
back.position.set(2, 2.5, -3);
scene.add(back);

// Palco: disco de pedra com anel dourado.
const stage = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.08, 8), new THREE.MeshLambertMaterial({ color: 0x2c2832, flatShading: true }));
stage.position.y = -0.04;
stage.receiveShadow = true;
scene.add(stage);
const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.015, 4, 48), new THREE.MeshBasicMaterial({ color: 0xd4a23a }));
ring.rotation.x = Math.PI / 2;
scene.add(ring);

const POSES = {
  a: { nome: 'Pose A', f: () => ({ uaL: [0, 0, 0.32], uaR: [0, 0, -0.32] }) },
  t: { nome: 'Pose T', f: () => ({ uaL: [0, 0, 1.57], uaR: [0, 0, -1.57], punhoL: 0, punhoR: 0 }) },
  parado: { nome: 'Parado', f: (t) => poseIdle(t) },
  andar: { nome: 'Andar', f: (t) => poseRun(t * 8.5, 0.35, true) },
  correr: { nome: 'Correr', f: (t) => poseRun(t * 13, 1, true) },
  salto: { nome: 'Salto e pouso', f: (t) => { const c = t % 1.6; if (c < 0.14) return poseJumpStart(c / 0.14); if (c < 1.0) return poseAir(8.2 - 22 * (c - 0.14)); const k = 1 - (c - 1.0) / 0.3; return k > 0 ? blendPose(poseIdle(t), poseLand(1, 0.9), ease.inOut(k)) : poseIdle(t); } },
  esquiva: { nome: 'Esquiva', f: (t) => poseDash((t % 0.9) * 0.6) },
  dano: { nome: 'Dano recebido', f: (t) => poseHurt((t % 1.1) / 0.45, 1) },
  queda: { nome: 'Queda', f: (t) => poseDead(t % 2.6) },
  golpe: { nome: 'Golpe', f: (t) => { const p = (t * 0.9) % 1; return p < 0.4 ? poseStrike('horizontal', 'preparo', p / 0.4) : p < 0.55 ? poseStrike('horizontal', 'ativo', (p - 0.4) / 0.15) : poseStrike('horizontal', 'recuperacao', (p - 0.55) / 0.45); } },
  defesa: { nome: 'Defesa', f: () => poseDefend() },
  palma: { nome: 'Palma', f: (t) => poseCast('palma', (t * 0.8) % 1) },
  meditar: { nome: 'Meditar', f: (t) => poseMeditate(t) },
  sacar: { nome: 'Sacar espada', f: (t) => poseSacar(Math.min(1, (t % 1.4) / 0.45)) },
  corteQi: { nome: 'Corte de Qi', f: (t) => { const c = t % 1.4; return poseCorteQi(Math.min(1, c / 0.35), Math.max(0, (c - 0.35) / 0.5)); } },
  giroLamina: { nome: 'Giro da Lâmina', f: (t) => poseGiroLamina((t % 1.2) / 0.6) },
  estocadaRel: { nome: 'Estocada Relâmpago', f: (t) => poseEstocadaRelampago((t % 1) / 0.5) },
  aparo: { nome: 'Espelho (aparo)', f: (t) => poseAparo((t % 1.4) / 0.5) },
  chuteTornado: { nome: 'Chute Tornado', f: (t) => poseChuteTornado((t % 1.3) / 0.6) },
  peleBronze: { nome: 'Pele de Bronze', f: (t) => posePeleBronze((t % 1.5) / 0.6) },
  pilula: { nome: 'Pílula', prop: { L: 'pilula' }, f: (t) => poseUsarItem('pilula', (t % 1.2) / 0.6, true) },
  beber: { nome: 'Beber elixir', prop: { L: 'frasco' }, f: (t) => poseUsarItem('beber', (t % 1.4) / 0.85, true) },
  comer: { nome: 'Comer', prop: { L: 'pao' }, f: (t) => poseUsarItem('comer', (t % 1.4) / 0.95, false) },
  talisma: { nome: 'Erguer talismã', prop: { L: 'talisma_protecao' }, f: (t) => poseUsarItem('talisma', (t % 1.2) / 0.7, true) },
  arremesso: { nome: 'Arremessar talismã', prop: { L: 'talisma_fogo' }, f: (t) => poseUsarItem('arremesso', (t % 1.2) / 0.65, true) },
  colher: { nome: 'Colher ervas', f: (t) => poseColherErvas(t) },
  minerar: { nome: 'Minerar', prop: { R: 'picareta' }, f: (t) => poseMartelar(t, 0.7, true) },
  lenha: { nome: 'Cortar lenha', prop: { R: 'machado' }, f: (t) => poseMachadar(t) },
  forjar: { nome: 'Forjar', prop: { R: 'martelo' }, f: (t) => poseMartelar(t, 0.6) },
  alquimia: { nome: 'Mexer caldeirão', prop: { R: 'concha' }, f: (t) => poseMexer(t) },
  levantar: { nome: 'Renascer', f: (t) => poseLevantar((t % 1.8) / 1.1) },
  sismico: { nome: 'Golpe sísmico', f: (t) => { const c = t % 2; return c < 1 ? poseSismico('preparo', c) : poseSismico('impacto', (c - 1) / 0.3); } },
  aceno: { nome: 'Acenar', f: (t) => poseAceno(t) },
  falar: { nome: 'Conversar', f: (t) => poseFalar(t) },
  comboEspada: { nome: 'Combo de espada', f: (t) => comboPose(SWORD, t, true) },
  comboPunhos: { nome: 'Combo de punhos', f: (t) => comboPose(FISTS, t, false) },
  flexao: { nome: 'Flexão', f: (t) => poseFlexao((t % 1.3) / 1.3) },
  agachamento: { nome: 'Agachamento', f: (t) => poseAgachamento((t % 1.2) / 1.2) },
  cavalo: { nome: 'Postura do Cavalo', f: (t) => poseCavalo((t % 2.5) / 2.5, t) },
  tempera: { nome: 'Têmpera de Ferro', f: (t) => poseTempera((t % 1.6) / 1.6) },
  banho: { nome: 'Banho de Ervas', f: (t) => poseBanho((t % 3) / 3, t) },
  contemplacao: { nome: 'Contemplação', f: (t) => poseContemplacao(t) },
  lotus: { nome: 'Visualização do Lótus', f: (t) => poseLotus((t % 2.6) / 2.6, t) },
  socos: { nome: 'Socos (monge)', f: (t) => { const c = t % 1.8; const i = Math.floor(c / 0.45); const e = attackPulse(c - i * 0.45, 0.2, 0.3); return [posePunch(false, e), posePunch(true, e, true), poseUppercut(e), poseKick(false, e, true)][i]; } },
  joelhada: { nome: 'Joelhada (monge)', f: (t) => poseKnee(false, attackPulse(t % 0.8, 0.35, 0.4)) },
  palmaMonge: { nome: 'Palma (monge)', f: (t) => poseMonkPalm(Math.min(1, (t % 1.4) / 0.5)) },
  guarda: { nome: 'Guarda (monge)', f: () => poseMonkGuard() },
  bloqueio: { nome: 'Bloqueio (monge)', f: () => poseMonkBlock() },
  vazio: { nome: 'Passo do Vazio', f: (t) => voidPose(t) },
};
// Ciclo do Passo do Vazio no laboratório: as poses do VoidStep sem mover o corpo.
const voidFake = Object.assign(Object.create(VoidStep.prototype), { count: 0, player: { yaw: 0 } });
const VOID_SEQ = [['activate', 0.213], ['leap', 0.933], ['land', 0.16], ['support', 0.3], ['prepare', 0.16], ['leap', 0.933], ['land', 0.16], ['stomp', 0.32], ['fall', 0.35], ['recover', 0.367]];
const VOID_TOTAL = VOID_SEQ.reduce((n, [, d]) => n + d, 0);
function voidPose(t) {
  let c = t % VOID_TOTAL;
  for (const [phase, d] of VOID_SEQ) {
    if (c < d) {
      voidFake.phase = phase;
      voidFake.age = c;
      voidFake.count = Math.floor(t / VOID_TOTAL);
      voidFake.leap = { duration: d, dir: { length: () => 1, x: 0, z: 1 } };
      return voidFake.pose();
    }
    c -= d;
  }
  return {};
}

const SWORD = skillsData.ataqueBasico.combo;
const FISTS = skillsData.ataqueDesarmado.combo;
/** Toca um combo inteiro em loop: preparo → ativo → recuperação de cada golpe. */
function comboPose(combo, t, armado) {
  const total = combo.reduce((n, g) => n + g.preparo + g.ativo + g.recuperacao, 0) + 0.4;
  let c = t % total;
  for (const g of combo) {
    const d = g.preparo + g.ativo + g.recuperacao;
    if (c < d) {
      if (!armado) return fistPose(g.golpe, attackPulse(c, g.preparo + g.ativo * 0.5, (g.preparo + g.ativo) * 1.6), c / d);
      if (c < g.preparo) return poseStrike(g.golpe, 'preparo', c / g.preparo);
      if (c < g.preparo + g.ativo) return poseStrike(g.golpe, 'ativo', (c - g.preparo) / g.ativo);
      return poseStrike(g.golpe, 'recuperacao', (c - g.preparo - g.ativo) / g.recuperacao);
    }
    c -= d;
  }
  return poseIdle(t, armado);
}

const EST = skillsData.estilos;
/** Combo de um estilo em loop (punhos, sabre, lança, selo). */
function comboEstilo(combo, t, tipo) {
  const total = combo.reduce((n, g) => n + g.preparo + g.ativo + g.recuperacao, 0) + 0.4;
  let c = t % total;
  for (const g of combo) {
    const d = g.preparo + g.ativo + g.recuperacao;
    if (c < d) {
      const e = attackPulse(c, g.preparo + g.ativo * 0.5, (g.preparo + g.ativo) * 1.6);
      if (tipo === 'punho') return fistStylePose(g.golpe, e, c / d) ?? fistPose(g.golpe, e, c / d);
      if (tipo === 'selo') return poseSeloDisparo(g.golpe === 'selo_e' ? 'e' : 'd', e, g.golpe === 'selo_duplo');
      if (c < g.preparo) return poseStrike(g.golpe, 'preparo', c / g.preparo);
      if (c < g.preparo + g.ativo) return poseStrike(g.golpe, 'ativo', (c - g.preparo) / g.ativo);
      return poseStrike(g.golpe, 'recuperacao', (c - g.preparo - g.ativo) / g.recuperacao);
    }
    c -= d;
  }
  return tipo === 'selo' ? poseSeloGuarda(t) : poseMonkGuard();
}
function tecnicaLoop(id, t) {
  const s = skillsData.tecnicas[id];
  const dur = s.tipo === 'investida' ? s.duracao + 0.4 : s.preparo + s.recuperacao + 0.4;
  const c = t % dur;
  if (s.tipo === 'investida') return poseInvestida(s.anim, Math.min(1, c / s.duracao));
  const k = Math.min(1, c / Math.max(0.01, s.preparo));
  const r = Math.min(1, Math.max(0, (c - s.preparo) / s.recuperacao));
  return poseTecnica(s.anim, s.tipo, k, r, Math.min(1, c / (s.preparo + s.recuperacao))) ?? poseMonkGuard();
}
for (const [id, e] of Object.entries(EST.punhos)) POSES[`combo_${id}`] = { nome: `Combo ${e.nome}`, desarmada: true, f: (t) => comboEstilo(e.combo, t, 'punho') };
POSES.combo_sabre = { nome: 'Combo do Sabre', arma: 'arma_sabre', f: (t) => comboEstilo(EST.armas.sabre.combo, t, 'arma') };
POSES.combo_lanca = { nome: 'Combo da Lança', arma: 'arma_lanca', f: (t) => comboEstilo(EST.armas.lanca.combo, t, 'arma') };
POSES.combo_selo = { nome: 'Disparos de Ki (selo)', desarmada: true, f: (t) => comboEstilo(EST.selo.combo, t, 'selo') };
for (const id of ['garra_tigre', 'ombrada_tigre', 'rasteira_lua', 'joelhada_voadora', 'chute_machado', 'agarrao_urso', 'pisao_sismico', 'cabecada', 'esfera_ki', 'selo_chama']) {
  POSES[`t_${id}`] = { nome: skillsData.tecnicas[id].nome, desarmada: true, f: (t) => tecnicaLoop(id, t) };
}
for (const [id, arma] of [['parte_montanha', 'arma_sabre'], ['varredura_dragao', 'arma_lanca'], ['lanca_cometa', 'arma_lanca'], ['investida_serpente', 'arma_lanca'], ['corte_ceu', 'arma_espada_reta']]) {
  POSES[`t_${id}`] = { nome: skillsData.tecnicas[id].nome, arma, f: (t) => tecnicaLoop(id, t) };
}

const VISTAS = { frente: ['Frente', 0], lado: ['Lado', Math.PI / 2], costas: ['Costas', Math.PI], tres: ['3/4', Math.PI / 4] };
const SKIN_NAMES = { clara: 'Clara', morena: 'Morena', escura: 'Escura', palida: 'Pálida' };

const saved = Save.load();
const st = {
  perfil: saved?.config?.biotipo ?? 'padrao', traje: saved?.config?.traje ?? 'heroi', pele: saved?.config?.pele ?? 'clara',
  pose: 'a', vista: 'tres', girar: false, juntas: false, comparar: false, nexus: false,
};
let bodies = [];
let yaw = VISTAS.tres[1];
let pitch = 0.08;
let dist = 4.2;
const jointDots = new THREE.Group();
scene.add(jointDots);

function rebuild() {
  for (const b of bodies) { scene.remove(b.root); b.dispose(); }
  const ids = st.comparar ? Object.keys(PROFILES) : [st.perfil];
  bodies = ids.map((perfil, i) => {
    const b = new NexusRig({ perfil, roupa: st.traje, pele: SKINS[st.pele] });
    b.weaponKind = st.traje === 'mestre' ? 'arma_lanca' : 'arma_espada_reta';
    if (st.traje !== 'base' && st.traje !== 'monge') b.setWeapon(b.weaponKind);
    b.root.position.x = st.comparar ? (i - (ids.length - 1) / 2) * 0.85 : 0;
    b.root.traverse((o) => { if (o.isMesh && !o.userData.contorno) o.castShadow = true; });
    scene.add(b.root);
    return b;
  });
  dist = st.comparar ? 6.2 : 4.2;
  stage.scale.setScalar(st.comparar ? 2.2 : 1);
  ring.scale.setScalar(st.comparar ? 2.2 : 1);
  buildJointDots();
  measure();
  renderButtons();
}

function buildJointDots() {
  jointDots.clear();
  jointDots.visible = st.juntas;
  const mat = new THREE.MeshBasicMaterial({ color: 0x5ff0d8, depthTest: false });
  const geo = new THREE.OctahedronGeometry(0.022);
  for (const b of bodies) {
    for (const [name, j] of Object.entries(b.joints)) {
      if (!j || /^(dp|dd|po)/.test(name)) continue;
      const dot = new THREE.Mesh(geo, mat);
      dot.renderOrder = 10;
      dot.userData.joint = j;
      jointDots.add(dot);
    }
  }
}

function measure() {
  const b = bodies[0];
  b.apply(POSES.a.f(0), 1, 1000);
  b.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(b.root);
  let tris = 0;
  for (const b2 of bodies) b2.root.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  const meshes = bodies.reduce((n, b2) => { let k = 0; b2.root.traverse((o) => { if (o.isMesh && !o.userData.contorno) k++; }); return n + k; }, 0);
  document.getElementById('medidas').innerHTML = `<b>${(box.max.y - box.min.y).toFixed(2)} m</b> altura · <b>${(box.max.x - box.min.x).toFixed(2)} m</b> ombro a ombro (pose A)<br>${meshes} malhas · ${Math.round(tris).toLocaleString('pt-BR')} triângulos · ${Object.keys(b.joints).length} articulações`;
}

function options(id, entries, current, onPick) {
  const box = document.getElementById(id);
  box.innerHTML = '';
  for (const [k, label] of entries) {
    const btn = document.createElement('button');
    btn.textContent = label;
    btn.className = k === current ? 'ativo' : '';
    btn.onclick = () => onPick(k);
    box.appendChild(btn);
  }
}

function renderButtons() {
  options('perfis', Object.entries(PROFILES).map(([k, p]) => [k, p.nome]), st.comparar ? null : st.perfil, (k) => { st.perfil = k; st.comparar = false; document.getElementById('comparar').checked = false; rebuild(); });
  options('trajes', Object.entries(OUTFITS).map(([k, o]) => [k, o.nome]), st.traje, (k) => { st.traje = k; rebuild(); });
  options('peles', Object.entries(SKIN_NAMES), st.pele, (k) => { st.pele = k; rebuild(); });
  options('poses', Object.entries(POSES).map(([k, p]) => [k, p.nome]), st.pose, (k) => { st.pose = k; renderButtons(); });
  options('vistas', Object.entries(VISTAS).map(([k, v]) => [k, v[0]]), st.vista, (k) => { st.vista = k; yaw = VISTAS[k][1]; renderButtons(); });
}

for (const id of ['girar', 'juntas', 'comparar']) {
  document.getElementById(id).onchange = (e) => {
    st[id] = e.target.checked;
    if (id === 'comparar') rebuild();
    if (id === 'juntas') jointDots.visible = st.juntas;
  };
}

document.getElementById('usar').onclick = (e) => {
  const data = Save.load();
  if (!data) {
    e.target.textContent = 'Abra o jogo uma vez antes';
    return;
  }
  data.config = { ...data.config, biotipo: st.perfil, traje: st.traje === 'base' ? 'heroi' : st.traje, pele: st.pele };
  Save.save(data);
  e.target.textContent = 'Aplicado! Volte ao jogo';
};

// Órbita por arrasto e pinça.
const pointers = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (pointers.size === 1) {
    yaw -= (e.clientX - p.x) * 0.008;
    pitch = Math.max(-0.4, Math.min(1.1, pitch + (e.clientY - p.y) * 0.005));
  }
  p.x = e.clientX;
  p.y = e.clientY;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) dist = Math.max(1.6, Math.min(9, dist * (pinch / d)));
    pinch = d;
  }
});
const up = (e) => { pointers.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { dist = Math.max(1.6, Math.min(9, dist * (1 + e.deltaY * 0.001))); }, { passive: true });

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let t = 0;
const tmp = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (st.girar) yaw += dt * 0.5;
  if (st.yaw !== undefined) yaw = st.yaw;
  // st.t fixa o instante (capturas de teste); sem ele a pose avança com o relógio.
  const pose = POSES[st.pose].f(st.t ?? t);
  for (const b of bodies) b.apply(pose, dt, 12);
  const wide = camera.aspect < 1 ? 1.35 : 1;
  const ty = st.foco ?? (st.pose === 'meditar' ? 0.6 : 0.95);
  for (const b of bodies) {
    // Golpes do monge são desarmados: guarda a arma enquanto essas poses estão ativas.
    const P = POSES[st.pose];
    const desarmadas = ['socos', 'joelhada', 'palmaMonge', 'guarda', 'bloqueio', 'comboPunhos', 'flexao', 'agachamento', 'cavalo', 'tempera', 'banho', 'contemplacao', 'chuteTornado', 'peleBronze', 'comer', 'colher', 'minerar', 'lenha', 'forjar', 'alquimia', 'levantar', 'aceno', 'falar'];
    const want = st.traje === 'base' || st.traje === 'monge' || desarmadas.includes(st.pose) || P.desarmada || P.prop?.R ? null : P.arma ?? b.weaponKind;
    b.setProp('R', P.prop?.R ?? null);
    b.setProp('L', P.prop?.L ?? null);
    if (b.shownWeapon !== want) {
      b.setWeapon(want);
      b.shownWeapon = want;
    }
  }
  camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist * wide, ty + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist * wide);
  camera.lookAt(0, ty, 0);
  if (jointDots.visible) {
    for (const d of jointDots.children) d.position.copy(d.userData.joint.getWorldPosition(tmp));
  }
  renderer.render(scene, camera);
}

await preloadNexus();
rebuild();
frame();
window.__lab = { st, bodies: () => bodies, rebuild, zoom: (d) => { dist = d; } };
