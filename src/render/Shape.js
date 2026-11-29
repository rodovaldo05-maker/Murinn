// Construtor de volumes voxel chanfrados (cabelo, rosto, armas) e material com luz de contorno.
import * as THREE from 'three';

// ---------------------------------------------------------------- Geometria
const _c = new THREE.Color();

/** Caixa chanfrada (44 triângulos), centrada na origem. */
function chamferBox(w, h, d, c) {
  const hx = w / 2;
  const hy = h / 2;
  const hz = d / 2;
  c = Math.min(c, hx * 0.45, hy * 0.45, hz * 0.45);
  const P = (sx, sy, sz, face) => {
    if (face === 0) return [sx * hx, sy * (hy - c), sz * (hz - c)];
    if (face === 1) return [sx * (hx - c), sy * hy, sz * (hz - c)];
    return [sx * (hx - c), sy * (hy - c), sz * hz];
  };
  const tris = [];
  const quad = (a, b, cc, dd) => { tris.push([a, b, cc], [a, cc, dd]); };
  for (const s of [-1, 1]) {
    quad(P(s, 1, 1, 0), P(s, -1, 1, 0), P(s, -1, -1, 0), P(s, 1, -1, 0));
    quad(P(1, s, 1, 1), P(-1, s, 1, 1), P(-1, s, -1, 1), P(1, s, -1, 1));
    quad(P(1, 1, s, 2), P(-1, 1, s, 2), P(-1, -1, s, 2), P(1, -1, s, 2));
  }
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      quad(P(a, b, 1, 0), P(a, b, -1, 0), P(a, b, -1, 1), P(a, b, 1, 1)); // arestas em z
      quad(P(1, a, b, 1), P(-1, a, b, 1), P(-1, a, b, 2), P(1, a, b, 2)); // arestas em x
      quad(P(a, 1, b, 0), P(a, -1, b, 0), P(a, -1, b, 2), P(a, 1, b, 2)); // arestas em y
      for (const e of [-1, 1]) tris.push([P(a, b, e, 0), P(a, b, e, 1), P(a, b, e, 2)]);
    }
  }
  // Corrige a orientação de cada triângulo para fora (a forma é convexa e centrada).
  const out = [];
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  for (const [a, b, cc] of tris) {
    v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    v2.set(cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]);
    const n = v1.cross(v2);
    const cx = a[0] + b[0] + cc[0];
    const cy = a[1] + b[1] + cc[1];
    const cz = a[2] + b[2] + cc[2];
    if (n.x * cx + n.y * cy + n.z * cz < 0) out.push(...a, ...cc, ...b);
    else out.push(...a, ...b, ...cc);
  }
  return out;
}

/**
 * Acumula volumes de um osso e gera uma geometria única (posição, normal, cor).
 * Opções: bevel (fração), rot [x,y,z], taper [topo, base] (afina em x/z), ao (escurece a base).
 */
export class Shape {
  /** @param {number} girth multiplica larguras e afastamentos em x/z (corpo mais encorpado sem distorcer juntas). */
  constructor(girth = 1) {
    this.pos = [];
    this.col = [];
    this.girth = girth;
  }

  box(x, y, z, w, h, d, color, o = {}) {
    const g = this.girth;
    x *= g;
    z *= g;
    w *= g;
    d *= g;
    if (w <= 0 || h <= 0 || d <= 0) return this;
    const raw = chamferBox(w, h, d, Math.min(w, h, d) * (o.bevel ?? 0.22));
    const [tTop, tBot] = o.taper ?? [1, 1];
    const [tzTop, tzBot] = o.taperZ ?? o.taper ?? [1, 1];
    const e = o.rot ? new THREE.Euler(...o.rot) : null;
    const v = new THREE.Vector3();
    _c.set(color);
    const ao = o.ao ?? 0.16;
    for (let i = 0; i < raw.length; i += 3) {
      const t = (raw[i + 1] + h / 2) / h; // 0 na base, 1 no topo
      const sx = tBot + (tTop - tBot) * t;
      const sz = tzBot + (tzTop - tzBot) * t;
      v.set(raw[i] * sx, raw[i + 1], raw[i + 2] * sz);
      if (o.shiftTop) {
        v.x += o.shiftTop[0] * t;
        v.z += o.shiftTop[1] * t;
      }
      if (e) v.applyEuler(e);
      this.pos.push(v.x + x, v.y + y, v.z + z);
      const k = 1 - ao + ao * t;
      this.col.push(_c.r * k, _c.g * k, _c.b * k);
    }
    return this;
  }

  get empty() {
    return this.pos.length === 0;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export const shade = (hex, k) => {
  _c.set(hex).multiplyScalar(k);
  return _c.getHex();
};

/** Material Lambert com cores por vértice e luz de contorno (fresnel) para destacar o volume. */
export function bodyMaterial(rim = 0xfff0d8, rimStrength = 0.38) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = { value: new THREE.Color(rim) };
    shader.uniforms.rimStrength = { value: rimStrength };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 rimColor;\nuniform float rimStrength;\nvoid main() {')
      .replace('#include <dithering_fragment>', `
        float rimK = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
        gl_FragColor.rgb += rimColor * pow(rimK, 3.0) * rimStrength;
        #include <dithering_fragment>`);
  };
  m.customProgramCacheKey = () => 'murim-rim';
  return m;
}

export function buildWeapon(kind) {
  const g = new THREE.Group();
  const s = new Shape();
  const steel = 0xc8ccd4;
  const gold = 0xd4a23a;
  const wrap = 0x7a1518;
  const wood = 0x3a2416;
  if (kind === 'arma_lanca') {
    s.box(0, 0.55, 0, 0.04, 1.9, 0.04, wood, { bevel: 0.3 });
    s.box(0, 1.6, 0, 0.08, 0.24, 0.025, steel, { taper: [0.1, 1], bevel: 0.1 });
    s.box(0, 1.46, 0, 0.07, 0.04, 0.07, gold);
    s.box(0, 1.38, 0, 0.06, 0.12, 0.06, wrap, { taper: [1, 1.6] });
  } else if (kind === 'arma_sabre') {
    s.box(0, 0.04, 0, 0.042, 0.2, 0.042, wrap, { bevel: 0.3 });
    s.box(0, 0.16, 0, 0.18, 0.035, 0.08, gold, { bevel: 0.3 });
    s.box(0, 0.62, 0.012, 0.025, 0.86, 0.1, steel, { taper: [1, 0.9], bevel: 0.1, shiftTop: [0, 0.04] });
    s.box(0, 1.08, 0.05, 0.022, 0.14, 0.07, steel, { taper: [0.2, 1], bevel: 0.1 });
  } else {
    s.box(0, 0.04, 0, 0.04, 0.2, 0.04, wrap, { bevel: 0.3 });
    s.box(0, -0.075, 0, 0.055, 0.035, 0.055, gold, { bevel: 0.3 });
    s.box(0, 0.16, 0, 0.2, 0.035, 0.075, gold, { bevel: 0.3 });
    s.box(0, 0.64, 0, 0.022, 0.9, 0.065, steel, { bevel: 0.1 });
    s.box(0, 1.15, 0, 0.02, 0.12, 0.065, steel, { taper: [0.1, 1], bevel: 0.1 });
    s.box(0, 0.64, 0, 0.026, 0.8, 0.012, 0xe8ecf2, { bevel: 0.1, ao: 0 });
  }
  const mesh = new THREE.Mesh(s.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.castShadow = true;
  g.add(mesh);
  // A lâmina prolonga o antebraço, inclinada para a frente: aponta adiante na guarda e no golpe.
  g.rotation.x = Math.PI - 0.6;
  return g;
}

/**
 * Objetos de mão para ações: ferramentas (cabo ao longo de +y, como as armas) e itens pequenos
 * (centrados na palma). Medidas em metros.
 */
export function buildProp(kind) {
  const s = new Shape();
  const madeira = 0x6b4428;
  const ferro = 0x8a8e96;
  switch (kind) {
    case 'picareta':
      s.box(0, 0.3, 0, 0.04, 0.75, 0.04, madeira, { bevel: 0.3 });
      s.box(0, 0.66, 0, 0.06, 0.07, 0.07, ferro);
      s.box(0, 0.66, 0.15, 0.04, 0.05, 0.28, ferro, { taper: [0.4, 1], rot: [0.25, 0, 0] });
      s.box(0, 0.66, -0.15, 0.04, 0.05, 0.28, ferro, { taper: [0.4, 1], rot: [-0.25, 0, 0] });
      break;
    case 'machado':
      s.box(0, 0.3, 0, 0.04, 0.72, 0.04, madeira, { bevel: 0.3 });
      s.box(0, 0.6, 0.08, 0.025, 0.18, 0.16, ferro, { taper: [1, 0.6] });
      s.box(0, 0.6, 0.165, 0.03, 0.22, 0.02, 0xd0d4dc);
      break;
    case 'martelo':
      s.box(0, 0.2, 0, 0.035, 0.48, 0.035, madeira, { bevel: 0.3 });
      s.box(0, 0.45, 0, 0.09, 0.09, 0.2, 0x3a3a40, { bevel: 0.15 });
      break;
    case 'concha':
      s.box(0, 0.3, 0, 0.025, 0.7, 0.025, madeira, { bevel: 0.3 });
      s.box(0, 0.66, 0.05, 0.1, 0.05, 0.12, 0x8a5a2a, { bevel: 0.35 });
      break;
    case 'frasco':
      s.box(0, 0, 0, 0.06, 0.09, 0.06, 0x9fe8c8, { bevel: 0.3, ao: 0 });
      s.box(0, 0.06, 0, 0.025, 0.04, 0.025, 0x6b4428);
      break;
    case 'pao':
      s.box(0, 0, 0, 0.08, 0.06, 0.08, 0xf0e2c0, { bevel: 0.45 });
      break;
    case 'talisma_fogo':
    case 'talisma_cura':
    case 'talisma_protecao': {
      const cor = { talisma_fogo: 0xd0302a, talisma_cura: 0x3a9a4a, talisma_protecao: 0xd4a23a }[kind];
      s.box(0, -0.06, 0, 0.07, 0.16, 0.008, 0xf0d9a0, { bevel: 0.1, ao: 0 });
      s.box(0, -0.05, 0.006, 0.03, 0.1, 0.004, cor, { bevel: 0.1, ao: 0 });
      break;
    }
    default: { // pílula
      const cor = { pilula_qi: 0x3a9ae0, pilula_ruptura: 0xffd24a }[kind] ?? 0xd0302a;
      s.box(0, 0, 0, 0.035, 0.035, 0.035, cor, { bevel: 0.45, ao: 0 });
    }
  }
  const mesh = new THREE.Mesh(s.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.castShadow = true;
  return mesh;
}
