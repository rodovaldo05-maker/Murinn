// Arena de teste: pátio de pedra, rampas, escadas, plataformas, casas, pagode e floresta.
// Cada peça visual sólida tem colisor simplificado correspondente.
import * as THREE from 'three';
import { createRng } from '../core/Rng.js';

const lambert = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const MAT = {
  grama: lambert(0x4f7a3a), gramaEscura: lambert(0x3f6630), pedra: lambert(0x8a8a86), pedraEscura: lambert(0x5d5d5a),
  madeira: lambert(0x6b4428), madeiraEscura: lambert(0x3e2716), telha: lambert(0x23262c), vermelho: lambert(0x8e1d20),
  ouro: lambert(0xd4a23a), folha: lambert(0x2f6b34), folhaClara: lambert(0x3f8a3f), tronco: lambert(0x4a3020),
  papel: lambert(0xf0d9a0), agua: new THREE.MeshLambertMaterial({ color: 0x3f8fb8, transparent: true, opacity: 0.8 }),
};

export const ARENA_SIZE = 90;
// Lago fundo para natação (alinhado às placas de 6 m do chão).
export const LAKE = { minX: 15, maxX: 33, minZ: -3, maxZ: 9, surface: -0.3, floor: -2.6 };
// Penhasco escalável com recompensa no topo.
export const CLIFF = { x: -35, z: -37, w: 14, d: 8, h: 8 };

export class Arena {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.obstacles = []; // para o minimapa: {x, z, w, d, cor}
    this.dummySpots = [[-6, 10], [-3, 12], [0, 13], [3, 12], [6, 10]];
    this.enemySpots = [[18, -14], [22, -8], [14, -20]];
    this.bossSpot = [-20, -22];
    this.spawn = [0, 0];
    this.climbable = new Set(); // handles de colisores escaláveis
    this.water = [LAKE];
    this.build();
  }

  solid(w, h, d, mat, x, y, z, { rotY = 0, minimap = null, collide = true, climb = false } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    if (collide) {
      const q = new THREE.Quaternion().setFromEuler(mesh.rotation);
      const col = this.physics.addBox({ x, y, z }, { x: w / 2, y: h / 2, z: d / 2 }, { x: q.x, y: q.y, z: q.z, w: q.w });
      if (climb) this.climbable.add(col.handle);
    }
    if (minimap) this.obstacles.push({ x, z, w, d, rotY, cor: minimap });
    return mesh;
  }

  build() {
    // Chão: um único colisor grande; visual em placas de cores alternadas (leitura voxel).
    const H = ARENA_SIZE / 2;
    const L = LAKE;
    const ground = (x0, x1, z0, z1) => this.physics.addBox({ x: (x0 + x1) / 2, y: -2, z: (z0 + z1) / 2 }, { x: (x1 - x0) / 2, y: 2, z: (z1 - z0) / 2 });
    ground(-H, L.minX, -H, H);
    ground(L.maxX, H, -H, H);
    ground(L.minX, L.maxX, -H, L.minZ);
    ground(L.minX, L.maxX, L.maxZ, H);
    this.physics.addBox({ x: (L.minX + L.maxX) / 2, y: L.floor - 0.5, z: (L.minZ + L.maxZ) / 2 }, { x: (L.maxX - L.minX) / 2, y: 0.5, z: (L.maxZ - L.minZ) / 2 });
    const tile = 6;
    const geo = new THREE.BoxGeometry(tile, 0.2, tile);
    const n = ARENA_SIZE / tile;
    const grama = new THREE.InstancedMesh(geo, MAT.grama, n * n);
    const rng = createRng(7);
    const m4 = new THREE.Matrix4();
    const cor = new THREE.Color();
    let i = 0;
    for (let gx = 0; gx < n; gx++) {
      for (let gz = 0; gz < n; gz++) {
        const x = -ARENA_SIZE / 2 + tile / 2 + gx * tile;
        const z = -ARENA_SIZE / 2 + tile / 2 + gz * tile;
        const naAgua = x > LAKE.minX && x < LAKE.maxX && z > LAKE.minZ && z < LAKE.maxZ;
        m4.makeTranslation(x, naAgua ? -50 : -0.1, z); // placas da cava ficam fora de vista
        grama.setMatrixAt(i, m4);
        cor.setHex(0x4f7a3a).offsetHSL(0, 0, (rng.next() - 0.5) * 0.06);
        grama.setColorAt(i, cor);
        i++;
      }
    }
    grama.receiveShadow = true;
    this.group.add(grama);

    // Pátio de treino central em pedra.
    const patio = new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 22), MAT.pedra);
    patio.position.set(0, 0.03, 4);
    patio.receiveShadow = true;
    this.group.add(patio);
    for (let k = -11; k <= 11; k += 2.2) {
      this.solid(0.6, 0.5, 0.6, MAT.pedraEscura, k, 0.25, -7, { collide: false });
    }

    // Muralha baixa ao redor (limite do mundo).
    const h = ARENA_SIZE / 2;
    this.solid(ARENA_SIZE, 3, 1, MAT.pedraEscura, 0, 1.5, -h, { minimap: '#3a3a3a' });
    this.solid(ARENA_SIZE, 3, 1, MAT.pedraEscura, 0, 1.5, h, { minimap: '#3a3a3a' });
    this.solid(1, 3, ARENA_SIZE, MAT.pedraEscura, -h, 1.5, 0, { minimap: '#3a3a3a' });
    this.solid(1, 3, ARENA_SIZE, MAT.pedraEscura, h, 1.5, 0, { minimap: '#3a3a3a' });

    this.buildPlatform();
    this.buildStairs(6, -16); // mirante ao norte do pátio (longe da margem do lago)
    this.buildPagoda(0, 30);
    this.buildHouse(-24, 8, 0.2);
    this.buildHouse(-26, 22, -0.3);
    this.buildHouse(26, 20, 0.5);
    this.buildLake();
    this.buildCliff();
    this.buildForest();
    this.buildLanterns();
    this.buildBossRing();
  }

  buildPlatform() {
    // Plataforma elevada a oeste com rampa de 25° (sobe) e borda para testar quedas.
    this.solid(8, 2, 8, MAT.pedra, -14, 1, -6, { minimap: '#777', climb: true });
    const len = 6;
    const ang = Math.atan2(2, len);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, Math.hypot(len, 2)), MAT.madeira);
    ramp.position.set(-14, 1, -6 + 4 + len / 2);
    ramp.rotation.x = ang;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    this.group.add(ramp);
    const q = new THREE.Quaternion().setFromEuler(ramp.rotation);
    this.physics.addBox(ramp.position, { x: 1.5, y: 0.15, z: Math.hypot(len, 2) / 2 }, { x: q.x, y: q.y, z: q.z, w: q.w });
    this.obstacles.push({ x: -14, z: -6 + 4 + len / 2, w: 3, d: len, rotY: 0, cor: '#6b4428' });
    // Rampa íngreme (55°) que não deve ser escalável.
    const steep = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 3), MAT.pedraEscura);
    steep.position.set(-18.72, 1, -6);
    steep.rotation.set(0, 0, (55 * Math.PI) / 180);
    steep.castShadow = true;
    this.group.add(steep);
    const qs = new THREE.Quaternion().setFromEuler(steep.rotation);
    this.physics.addBox(steep.position, { x: 1.25, y: 0.15, z: 1.5 }, { x: qs.x, y: qs.y, z: qs.z, w: qs.w });
  }

  buildStairs(x, z) {
    // Escada de 6 degraus de 0,3 m até um mirante.
    for (let s = 0; s < 6; s++) {
      this.solid(3, 0.3 * (s + 1), 0.6, MAT.pedra, x, 0.15 * (s + 1), z - s * 0.6, { minimap: s === 0 ? '#888' : null });
    }
    this.solid(4, 1.8, 4, MAT.pedra, x, 0.9, z - 3.6 - 2, { minimap: '#888', climb: true });
    this.solid(0.4, 1, 0.4, MAT.vermelho, x - 1.8, 2.3, z - 7.4);
    this.solid(0.4, 1, 0.4, MAT.vermelho, x + 1.8, 2.3, z - 7.4);
  }

  buildPagoda(x, z) {
    let y = 0;
    const floors = [[9, 2.6], [7, 2.2], [5, 2]];
    this.solid(11, 0.8, 11, MAT.pedra, x, 0.4, z, { minimap: '#5a5a5a' });
    y = 0.8;
    floors.forEach(([w, hgt], idx) => {
      this.solid(w - 1.2, hgt, w - 1.2, idx % 2 ? MAT.madeiraEscura : MAT.vermelho, x, y + hgt / 2, z, { collide: idx === 0 });
      const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, 1.4, 4, 1), MAT.telha);
      roof.position.set(x, y + hgt + 0.6, z);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      this.group.add(roof);
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.3), MAT.ouro);
        tip.position.set(x + dx * w * 0.55, y + hgt + 0.3, z + dz * w * 0.55);
        this.group.add(tip);
      }
      y += hgt + 1.1;
    });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2, 6), MAT.ouro);
    spire.position.set(x, y + 0.6, z);
    this.group.add(spire);
    // Portão monumental (paifang) diante do pagode.
    this.solid(0.6, 5, 0.6, MAT.vermelho, x - 3, 2.5, z - 9, { minimap: '#8e1d20' });
    this.solid(0.6, 5, 0.6, MAT.vermelho, x + 3, 2.5, z - 9, { minimap: '#8e1d20' });
    this.solid(8, 0.5, 1, MAT.telha, x, 5.2, z - 9, { collide: false });
    this.solid(6.6, 0.4, 0.5, MAT.ouro, x, 4.6, z - 9, { collide: false });
  }

  buildHouse(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);
    const add = (w, hh, d, mat, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    };
    add(7, 0.4, 5, MAT.pedra, 0, 0.2, 0);
    add(6, 3, 4, MAT.papel, 0, 1.9, 0);
    for (const px of [-3, 3]) for (const pz of [-2, 2]) add(0.35, 3.2, 0.35, MAT.madeiraEscura, px, 1.9, pz);
    add(1.2, 2.2, 0.1, MAT.madeiraEscura, 0, 1.5, 2.05);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 5.2, 1.8, 4, 1), MAT.telha);
    roof.position.set(0, 4.3, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.25, 1, 0.9);
    roof.castShadow = true;
    g.add(roof);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0));
    this.physics.addBox({ x, y: 1.7, z }, { x: 3.4, y: 1.7, z: 2.4 }, { x: q.x, y: q.y, z: q.z, w: q.w });
    this.obstacles.push({ x, z, w: 7, d: 5, rotY, cor: '#23262c' });
  }

  buildLake() {
    const L = LAKE;
    const cx = (L.minX + L.maxX) / 2;
    const cz = (L.minZ + L.maxZ) / 2;
    const w = L.maxX - L.minX;
    const d = L.maxZ - L.minZ;
    const depth = -L.floor;
    // Fundo de areia, paredes de pedra e superfície translúcida.
    const sand = lambert(0xc9b27a);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), sand);
    floor.position.set(cx, L.floor + 0.05, cz);
    floor.receiveShadow = true;
    this.group.add(floor);
    for (const [px, pz, sw, sd] of [[L.minX, cz, 0.3, d], [L.maxX, cz, 0.3, d], [cx, L.minZ, w, 0.3], [cx, L.maxZ, w, 0.3]]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(sw, depth, sd), MAT.pedraEscura);
      wall.position.set(px, -depth / 2, pz);
      this.group.add(wall);
    }
    const agua = new THREE.MeshLambertMaterial({ color: 0x2f7fb0, transparent: true, opacity: 0.72, depthWrite: false });
    const water = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), agua);
    water.position.set(cx, L.surface, cz);
    this.group.add(water);
    this.water = [L];
    this.waterMesh = water;
    // Rampa de areia a oeste (entrada e saída a pé).
    const run = 6;
    const ang = Math.atan2(depth, run);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(run, depth), 0.4, d), sand);
    ramp.position.set(L.minX + run / 2, -depth / 2 - 0.2, cz);
    ramp.rotation.z = -ang;
    ramp.receiveShadow = true;
    this.group.add(ramp);
    const q = new THREE.Quaternion().setFromEuler(ramp.rotation);
    this.physics.addBox(ramp.position, { x: Math.hypot(run, depth) / 2, y: 0.2, z: d / 2 }, { x: q.x, y: q.y, z: q.z, w: q.w });
    // Pedras na margem (com vãos para sair da água).
    for (const [x, z] of [[L.maxX + 0.6, -1], [L.maxX + 0.6, 6], [22, L.maxZ + 0.6], [29, L.maxZ + 0.6], [24, L.minZ - 0.6], [31, L.minZ - 0.6]]) {
      this.solid(1.1, 0.7, 1.1, MAT.pedraEscura, x, 0.35, z, { climb: true });
    }
    this.obstacles.push({ x: cx, z: cz, w, d, rotY: 0, cor: '#3f8fb8', agua: true });
  }

  buildCliff() {
    const C = CLIFF;
    const rocha = lambert(0x76705f);
    const rochaEsc = lambert(0x5c5749);
    // Bloco principal escalável e saliências que quebram a silhueta.
    this.solid(C.w, C.h, C.d, rocha, C.x, C.h / 2, C.z, { minimap: '#6b6455', climb: true });
    this.solid(4, C.h * 0.6, 3, rochaEsc, C.x - 3, C.h * 0.3, C.z + C.d / 2 + 1.2, { climb: true });
    this.solid(3, C.h * 0.35, 2.5, rocha, C.x + 4, C.h * 0.175, C.z + C.d / 2 + 1, { climb: true });
    // Topo gramado com cristais espirituais (recompensa da missão de escalada).
    const topo = new THREE.Mesh(new THREE.BoxGeometry(C.w, 0.2, C.d), MAT.grama);
    topo.position.set(C.x, C.h + 0.1, C.z);
    this.group.add(topo);
    const crystal = new THREE.MeshBasicMaterial({ color: 0x7fe8ff });
    for (const [dx, dz, h] of [[0, 0, 1.1], [0.5, 0.3, 0.7], [-0.4, 0.4, 0.8]]) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), crystal);
      c.position.set(C.x + dx, C.h + 0.2 + h * 0.5, C.z + dz);
      c.scale.set(1, h * 2.5, 1);
      this.group.add(c);
    }
    this.cliffTop = { x: C.x, y: C.h, z: C.z, w: C.w, d: C.d };
  }

  /** Volume de água que contém (x, z), ou null. */
  waterAt(x, z) {
    for (const w of this.water) if (x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ) return w;
    return null;
  }

  buildForest() {
    const rng = createRng(42);
    const trunkGeo = new THREE.BoxGeometry(0.5, 3, 0.5);
    const leafGeo = new THREE.BoxGeometry(1, 1, 1);
    let placed = 0;
    for (let k = 0; k < 400 && placed < 60; k++) {
      const x = rng.range(-42, 42);
      const z = rng.range(-42, 42);
      // Mantém livres o pátio, a vila, o pagode e as áreas de combate.
      if (Math.abs(x) < 16 && z > -12 && z < 38) continue;
      if (x < -18 && x > -32 && z > 2 && z < 28) continue;
      if (x > 18 && x < 32 && z > -4 && z < 26) continue;
      if (x > 8 && x < 30 && z < -2 && z > -28) continue;
      if (x < -10 && x > -32 && z < -12 && z > -32) continue;
      if (x < -24 && z < -29) continue; // penhasco
      if (x > 1 && x < 11 && z < -11 && z > -26) continue; // mirante
      if (x < -8 && x > -22 && z < 4 && z > -12) continue;
      const s = rng.range(0.8, 1.4);
      const trunk = new THREE.Mesh(trunkGeo, MAT.tronco);
      trunk.position.set(x, 1.5 * s, z);
      trunk.scale.setScalar(s);
      trunk.castShadow = true;
      this.group.add(trunk);
      for (let layer = 0; layer < 3; layer++) {
        const leaf = new THREE.Mesh(leafGeo, layer % 2 ? MAT.folhaClara : MAT.folha);
        const size = (2.6 - layer * 0.7) * s;
        leaf.scale.set(size, 1.1 * s, size);
        leaf.position.set(x, (2.8 + layer * 1.0) * s, z);
        leaf.castShadow = true;
        this.group.add(leaf);
      }
      this.physics.addCylinder({ x, y: 1.5 * s, z }, 0.35 * s, 1.5 * s);
      this.obstacles.push({ x, z, w: 1.6 * s, d: 1.6 * s, rotY: 0, cor: '#2f6b34', arvore: true });
      placed++;
    }
  }

  buildLanterns() {
    this.lanterns = [];
    for (const [x, z] of [[-11, -5], [11, -5], [-11, 14], [11, 14], [-3, 21], [3, 21]]) {
      this.solid(0.3, 2.2, 0.3, MAT.madeiraEscura, x, 1.1, z);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.6), new THREE.MeshBasicMaterial({ color: 0xff8a3a }));
      lamp.position.set(x, 2.5, z);
      this.group.add(lamp);
      this.lanterns.push(lamp);
    }
  }

  buildBossRing() {
    const [x, z] = this.bossSpot;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.12, 8), MAT.pedraEscura);
    ring.position.set(x, 0.06, z);
    ring.receiveShadow = true;
    this.group.add(ring);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      this.solid(0.7, 2.4, 0.7, k % 2 ? MAT.vermelho : MAT.pedraEscura, x + Math.cos(a) * 7.4, 1.2, z + Math.sin(a) * 7.4, { minimap: '#8e1d20' });
    }
  }

  update(t) {
    if (this.waterMesh) this.waterMesh.position.y = LAKE.surface + Math.sin(t * 1.5) * 0.02;
    this.lanterns?.forEach((l, i) => { l.rotation.y = Math.sin(t + i) * 0.15; });
  }
}
