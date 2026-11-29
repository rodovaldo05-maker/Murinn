// Vila viva: oficinas (alquimia e forja), banca do mercador, pontos de coleta que renascem e
// aldeões com rotina (andam de dia entre a praça e o trabalho, vão para casa à noite).
import * as THREE from 'three';
import recipes from '../data/recipes.json';
import { Actor } from '../game/Actor.js';
import { SKINS } from '../render/Outfits.js';
import { poseAceno, poseFalar, poseIdle, poseMartelar, poseRun } from '../animation/Poses.js';
import { createRng } from '../core/Rng.js';

const lambert = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const COLETA = recipes.coleta;

/** Personagem não combatente com rota (ou parado no posto de trabalho). */
class Villager extends Actor {
  constructor(game, { nome, roupa, perfil = 'padrao', pele = SKINS.clara, rota = null, posto, casa, oficio = null }) {
    super(game, { name: nome, team: 'npc', body: { perfil, roupa, pele }, pos: { x: posto[0], y: 0.2, z: posto[1] }, hpMax: 100 });
    this.rota = rota;
    this.posto = posto;
    this.casa = casa;
    this.oficio = oficio;
    this.alvo = 0;
    this.espera = Math.random() * 3;
    this.emCasa = false;
    this.rig.setWeapon(null);
  }

  update(dt) {
    this.animT += dt;
    const g = this.game;
    const noite = g.dayTime < 0.22 || g.dayTime >= 0.8;
    let destino = null;
    if (noite) destino = this.casa;
    else if (this.rota) destino = this.rota[this.alvo];
    else destino = this.posto;
    let vx = 0;
    let vz = 0;
    const dx = destino[0] - this.pos.x;
    const dz = destino[1] - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.4 && this.espera <= 0) {
      vx = (dx / d) * 1.6;
      vz = (dz / d) * 1.6;
      this.faceTowards(destino[0], destino[1], dt, 5);
    } else {
      this.espera -= dt;
      if (this.espera <= 0 && !noite && this.rota) {
        this.alvo = (this.alvo + 1) % this.rota.length;
        this.espera = 2 + Math.random() * 4;
      }
      // Parado perto do discípulo: vira para ele.
      if (g.distanceTo(this) < 3.5) this.faceTowards(g.player.pos.x, g.player.pos.z, dt, 4);
    }
    // À noite some dentro de casa e volta de manhã.
    const chegou = noite && d < 0.6;
    if (chegou !== this.emCasa) {
      this.emCasa = chegou;
      this.rig.root.visible = !chegou;
    }
    this.speedNow = this.physicsMove(dt, vx, vz);
    this.runPhase += this.speedNow * dt * 2.6;
  }

  animate(dt) {
    let pose;
    const g = this.game;
    const perto = g.distanceTo(this) < 4.5;
    // Acena quando o discípulo chega perto e gesticula enquanto ele fica por ali (o mercador
    // fala com quem está na banca; a loja aberta mantém a conversa).
    if (perto && !this.vendoJogador) this.acenoT = 1.4;
    this.vendoJogador = perto;
    this.acenoT = Math.max(0, (this.acenoT ?? 0) - dt);
    if ((this.speedNow ?? 0) > 0.3) pose = poseRun(this.runPhase, 0.1);
    else if (this.acenoT > 0) pose = poseAceno(this.animT);
    else if (perto && (this.oficio !== 'forja' || g.menuOpen)) pose = poseFalar(this.animT);
    else if (this.oficio === 'forja' && this.game.dayTime > 0.25 && this.game.dayTime < 0.75) pose = poseMartelar(this.animT, 0.9);
    else pose = poseIdle(this.animT, false);
    this.rig.apply(pose, dt, 10);
  }
}

export class Village {
  constructor(game) {
    this.game = game;
    this.arena = game.arena;
    this.scene = game.renderer.scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.interactables = [];
    this.nodes = [];
    this.npcs = [];
    this.buildStations();
    this.buildNodes();
    this.buildNpcs();
  }

  /** Registra algo com que o jogador pode interagir. */
  add(obj) {
    this.interactables.push(obj);
    return obj;
  }

  buildStations() {
    const a = this.arena;
    // Caldeirão de alquimia ao lado do portão do pagoda.
    const cx = -9;
    const cz = 22;
    const cald = new THREE.Group();
    const bronze = lambert(0x8a5a2a);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 0.9, 8), bronze);
    pot.position.y = 0.75;
    cald.add(pot);
    for (const k of [0, 1, 2]) {
      const perna = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.14), bronze);
      const ang = (k / 3) * Math.PI * 2;
      perna.position.set(Math.cos(ang) * 0.45, 0.2, Math.sin(ang) * 0.45);
      cald.add(perna);
    }
    const liquido = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.05, 8), new THREE.MeshBasicMaterial({ color: 0x5aff9a }));
    liquido.position.y = 1.18;
    cald.add(liquido);
    cald.position.set(cx, 0, cz);
    cald.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.group.add(cald);
    this.game.physics.addCylinder({ x: cx, y: 0.6, z: cz }, 0.7, 0.6);
    this.caldron = { pos: new THREE.Vector3(cx, 1.2, cz), liquido };
    a.obstacles.push({ x: cx, z: cz, w: 1.5, d: 1.5, rotY: 0, cor: '#5aff9a' });
    this.add({ pos: new THREE.Vector3(cx, 0, cz), raio: 2.2, rotulo: 'Usar o Caldeirão de Alquimia', icone: 'profissao_alquimia', tipo: 'estacao', estacao: 'alquimia' });

    // Forja na vila: bigorna, fornalha acesa e um ferreiro.
    const fx = -29;
    const fz = 14;
    a.solid(1.6, 1.4, 1.6, lambert(0x4a4a48), fx - 1.6, 0.7, fz, { minimap: '#c0582a' });
    const brasa = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 0.2), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
    brasa.position.set(fx - 1.6, 0.55, fz + 0.81);
    this.group.add(brasa);
    this.brasa = brasa;
    a.solid(0.7, 0.55, 0.4, lambert(0x2a2a2e), fx + 0.4, 0.28, fz, {});
    a.solid(1.0, 0.18, 0.45, lambert(0x3a3a40), fx + 0.4, 0.62, fz, { collide: false });
    this.add({ pos: new THREE.Vector3(fx + 0.4, 0, fz + 1.2), raio: 2.2, rotulo: 'Usar a Forja', icone: 'profissao_forja', tipo: 'estacao', estacao: 'forja' });

    // Banca do mercador com toldo.
    const mx = -21;
    const mz = 14.5;
    a.solid(2.6, 0.9, 1.0, lambert(0x6b4428), mx, 0.45, mz, { minimap: '#d4a23a' });
    for (const sx of [-1.2, 1.2]) a.solid(0.15, 2.4, 0.15, lambert(0x3e2716), mx + sx, 1.2, mz - 0.4, { collide: false });
    const toldo = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 1.6), lambert(0x9e1f22));
    toldo.position.set(mx, 2.45, mz + 0.1);
    toldo.rotation.x = -0.25;
    this.group.add(toldo);
    for (const [dx, c] of [[-0.8, 0xc0392b], [-0.3, 0x2f9de0], [0.3, 0x9dff8a], [0.8, 0xf0d9a0]]) {
      const pote = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), lambert(c));
      pote.position.set(mx + dx, 1.04, mz);
      this.group.add(pote);
    }
    this.add({ pos: new THREE.Vector3(mx, 0, mz - 1.3), raio: 2.2, rotulo: 'Falar com o Mercador', icone: 'item_pedras_espirituais', tipo: 'loja' });
  }

  buildNodes() {
    const rng = createRng(91);
    const lugares = {
      // Ervas na orla da floresta e perto do lago; minério ao pé do penhasco e do círculo do chefe;
      // troncos caídos na floresta.
      erva: [[-15, 18], [14, 16], [-34, 2], [36, 14], [-8, 38], [12, -30], [34, -24], [-38, -16]],
      minerio: [[-41, -30], [-37, -30.8], [-12, -40], [-4, -38], [8, -38], [36, -38]], // longe do chefe
      madeira: [[20, 32], [-12, 40], [38, -6], [-40, 30], [30, -36]],
    };
    for (const [tipo, pontos] of Object.entries(lugares)) {
      for (const [x, z] of pontos) {
        const mesh = this.nodeMesh(tipo, rng);
        mesh.position.set(x, 0, z);
        this.group.add(mesh);
        const def = COLETA[tipo];
        const node = this.add({ pos: new THREE.Vector3(x, 0, z), raio: 1.8, rotulo: `Coletar: ${def.nome}`, icone: def.item, tipo: 'coleta', coleta: tipo, mesh, disponivel: true, renasce: 0 });
        this.nodes.push(node);
      }
    }
  }

  nodeMesh(tipo, rng) {
    const g = new THREE.Group();
    if (tipo === 'erva') {
      const verde = lambert(0x3f9a4a);
      for (let k = 0; k < 6; k++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5 + rng.next() * 0.3, 0.1), verde);
        f.position.set((rng.next() - 0.5) * 0.6, 0.3, (rng.next() - 0.5) * 0.6);
        f.rotation.z = (rng.next() - 0.5) * 0.6;
        g.add(f);
      }
      const flor = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: 0xffe07a }));
      flor.position.y = 0.7;
      g.add(flor);
    } else if (tipo === 'minerio') {
      const rocha = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), lambert(0x4a4a50));
      rocha.position.y = 0.45;
      rocha.scale.set(1.2, 0.8, 1);
      g.add(rocha);
      for (let k = 0; k < 4; k++) {
        const veio = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xd4a23a : 0x7fe8ff }));
        veio.position.set((rng.next() - 0.5) * 1.0, 0.45 + rng.next() * 0.4, (rng.next() - 0.5) * 0.8);
        g.add(veio);
      }
    } else {
      const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.2, 7), lambert(0x6a4024));
      tronco.rotation.z = Math.PI / 2;
      tronco.position.y = 0.3;
      g.add(tronco);
      const musgo = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.5), lambert(0x4f7a3a));
      musgo.position.set(0.3, 0.6, 0);
      g.add(musgo);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  buildNpcs() {
    const g = this.game;
    const n = (o) => this.npcs.push(new Villager(g, o));
    n({ nome: 'Mercador Wen', roupa: 'mercador', perfil: 'largo', pele: SKINS.morena, posto: [-21, 15.8], casa: [-24, 11] }); // atrás da banca
    n({ nome: 'Ferreira Bao', roupa: 'ferreiro', perfil: 'musculoso', pele: SKINS.morena, posto: [-27.3, 12.9], casa: [-26, 18.5], oficio: 'forja' });
    n({ nome: 'Aldeã Lian', roupa: 'aldea', perfil: 'feminino', pele: SKINS.clara, posto: [-20, 18], casa: [-26, 18.5], rota: [[-20, 18], [-10, 8], [-9, 20], [-22, 2]] });
    n({ nome: 'Aldeão Ming', roupa: 'aldeao', perfil: 'padrao', pele: SKINS.palida, posto: [-16, 4], casa: [-24, 11], rota: [[-16, 4], [-4, 2], [6, 8], [-12, 14]] });
    n({ nome: 'Aldeão Kai', roupa: 'aldeao', perfil: 'largo', pele: SKINS.escura, posto: [20, 24], casa: [26, 17], rota: [[20, 24], [12, 18], [24, 12], [30, 26]] });
    this.npcs[0].faceTowards(-21, 8, 1, 100);
  }

  /** Interação mais próxima ao alcance do jogador (para o aviso e o botão). */
  nearest(pos) {
    let best = null;
    let bd = Infinity;
    for (const it of this.interactables) {
      if (it.tipo === 'coleta' && !it.disponivel) continue;
      const d = Math.hypot(it.pos.x - pos.x, it.pos.z - pos.z);
      if (d < it.raio && d < bd && Math.abs(pos.y - it.pos.y) < 2) {
        bd = d;
        best = it;
      }
    }
    return best;
  }

  /** Esvazia um ponto de coleta; ele renasce depois do tempo da receita. */
  harvest(node) {
    node.disponivel = false;
    node.renasce = COLETA[node.coleta].renasce;
    node.mesh.visible = false;
  }

  update(dt, t) {
    for (const node of this.nodes) {
      if (node.disponivel) {
        node.mesh.rotation.y = Math.sin(t * 0.8 + node.pos.x) * 0.05;
        continue;
      }
      node.renasce -= dt;
      if (node.renasce <= 0) {
        node.disponivel = true;
        node.mesh.visible = true;
      }
    }
    for (const v of this.npcs) v.update(dt);
    this.caldron.liquido.material.color.setHSL(0.38 + Math.sin(t * 2) * 0.04, 1, 0.6);
    this.brasa.material.color.setHSL(0.06, 1, 0.5 + Math.sin(t * 7) * 0.08);
    if (Math.random() < 0.15) this.game.vfx.rise({ x: this.caldron.pos.x, y: 1.2, z: this.caldron.pos.z }, 0x9dffb0, 0.4, 1);
  }

  render(alpha, dt) {
    for (const v of this.npcs) {
      if (!v.rig.root.visible) continue;
      v.animate(dt);
      v.renderSync(alpha, dt);
    }
  }
}
