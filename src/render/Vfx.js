// Efeitos visuais com pool: partículas voxel instanciadas, rastros de golpe, anéis e números de dano.
import * as THREE from 'three';

export class Vfx {
  constructor(scene, camera, layer, capacity = 400) {
    this.scene = scene;
    this.camera = camera;
    this.layer = layer; // elemento DOM para números de dano
    this.capacity = capacity;
    this.reduced = false;
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false }),
      capacity,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.parts = [];
    this.free = [];
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < capacity; i++) {
      this.mesh.setMatrixAt(i, hidden); // instâncias começam invisíveis
      this.parts.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0.1, grav: 0 });
      this.free.push(i);
      this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    this.m4 = new THREE.Matrix4();
    this.color = new THREE.Color();
    this.transients = []; // meshes temporários (rastros, anéis, telegraphs)
    this.numbers = [];
    this.numberPool = [];
  }

  burst(pos, color, count = 12, speed = 4, { size = 0.12, life = 0.6, up = 1, grav = 9 } = {}) {
    const n = this.reduced ? Math.ceil(count / 3) : count;
    this.color.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.free.pop();
      if (i === undefined) return;
      const pt = this.parts[i];
      pt.alive = true;
      pt.p.set(pos.x, pos.y, pos.z);
      pt.v.set((Math.random() - 0.5) * 2, Math.random() * up, (Math.random() - 0.5) * 2).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      pt.life = pt.max = life * (0.6 + Math.random() * 0.6);
      pt.size = size * (0.6 + Math.random() * 0.8);
      pt.grav = grav;
      this.mesh.setColorAt(i, this.color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  /** Fluxo contínuo (Qi subindo durante a meditação, cura etc.). */
  rise(pos, color, radius = 0.8, count = 2) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const p = { x: pos.x + Math.cos(a) * radius, y: pos.y + Math.random() * 0.4, z: pos.z + Math.sin(a) * radius };
      this.burst(p, color, 1, 1.4, { size: 0.08, life: 1.1, up: 4, grav: -1.5 });
    }
  }

  /** Arco do golpe de espada. */
  slash(origin, yaw, color = 0xe8f6ff, arc = 2.2, radius = 1.8, tilt = 0) {
    const geo = new THREE.RingGeometry(radius - 0.35, radius, 18, 1, -arc / 2, arc);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(origin.x, origin.y, origin.z);
    m.rotation.set(-Math.PI / 2 + tilt, 0, 0);
    const holder = new THREE.Group();
    holder.position.copy(m.position);
    m.position.set(0, 0, 0);
    holder.rotation.y = yaw + Math.PI / 2;
    holder.add(m);
    this.addTransient(holder, 0.22, (o, k) => { mat.opacity = 0.85 * k; o.scale.setScalar(1 + (1 - k) * 0.25); }, [geo, mat]);
  }

  /**
   * Rastro de golpe no plano certo. inclinacao gira o plano em volta da direção do golpe:
   * 0 = horizontal, π/2 = vertical (sobe/desce), ±π/4 = diagonal. sentido 1/-1 inverte a varredura.
   */
  slashArc(origin, yaw, { raio = 1.8, arco = 2.2, inclinacao = 0, cor = 0xe8f6ff, largura = 0.35, sentido = 1, duracao = 0.24 } = {}) {
    const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new THREE.Vector3(-f.z, 0, f.x);
    const up = new THREE.Vector3(0, 1, 0);
    const y = right.clone().multiplyScalar(Math.cos(inclinacao) * sentido).addScaledVector(up, Math.sin(inclinacao));
    const z = new THREE.Vector3().crossVectors(f, y);
    const basis = new THREE.Matrix4().makeBasis(f, y, z);
    const geo = new THREE.RingGeometry(raio - largura, raio, 20, 1, -arco / 2, arco);
    // Cores do rastro: mais intensas na ponta do golpe (fim da varredura).
    const cols = [];
    const pos = geo.attributes.position;
    const c = new THREE.Color(cor);
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getY(i), pos.getX(i));
      const k = 0.35 + 0.65 * ((a + arco / 2) / arco);
      cols.push(c.r * k, c.g * k, c.b * k);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(geo, mat);
    m.quaternion.setFromRotationMatrix(basis);
    m.position.set(origin.x, origin.y, origin.z);
    this.addTransient(m, duracao, (o, k) => { mat.opacity = 0.9 * k; o.scale.setScalar(1 + (1 - k) * 0.18); }, [geo, mat]);
  }

  /** Círculo no chão: aviso (telegraph) ou explosão. */
  ring(pos, radius, color, duration, { fill = false, grow = false } = {}) {
    const geo = fill ? new THREE.CircleGeometry(radius, 32) : new THREE.RingGeometry(radius * 0.86, radius, 40);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: fill ? 0.35 : 0.9, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, pos.y + 0.07, pos.z);
    const base = mat.opacity;
    this.addTransient(m, duration, (o, k) => {
      if (grow) o.scale.setScalar(1 - k + 0.05);
      else mat.opacity = base * Math.min(1, k * 2);
    }, [geo, mat]);
    return m;
  }

  addTransient(obj, duration, tick, disposables = []) {
    this.scene.add(obj);
    this.transients.push({ obj, t: duration, max: duration, tick, disposables });
  }

  damageNumber(pos, text, kind = 'dano') {
    const el = this.numberPool.pop() ?? document.createElement('div');
    el.className = `numero numero-${kind}`;
    el.textContent = text;
    this.layer.appendChild(el);
    this.numbers.push({ el, pos: new THREE.Vector3(pos.x, pos.y, pos.z), t: 0.9, dx: (Math.random() - 0.5) * 30 });
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.capacity; i++) {
      const pt = this.parts[i];
      if (!pt.alive) continue;
      any = true;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.alive = false;
        this.free.push(i);
        this.m4.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this.m4);
        continue;
      }
      pt.v.y -= pt.grav * dt;
      pt.p.addScaledVector(pt.v, dt);
      const s = pt.size * (pt.life / pt.max);
      this.m4.makeScale(s, s, s).setPosition(pt.p);
      this.mesh.setMatrixAt(i, this.m4);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;

    for (let i = this.transients.length - 1; i >= 0; i--) {
      const tr = this.transients[i];
      tr.t -= dt;
      if (tr.t <= 0) {
        this.scene.remove(tr.obj);
        tr.disposables.forEach((d) => d.dispose());
        this.transients.splice(i, 1);
      } else tr.tick(tr.obj, tr.t / tr.max, dt);
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const v = new THREE.Vector3();
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.t -= dt;
      n.pos.y += dt * 1.2;
      if (n.t <= 0) {
        n.el.remove();
        this.numberPool.push(n.el);
        this.numbers.splice(i, 1);
        continue;
      }
      v.copy(n.pos).project(this.camera);
      const visible = v.z < 1;
      n.el.style.display = visible ? 'block' : 'none';
      n.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w + n.dx}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
      n.el.style.opacity = Math.min(1, n.t * 2.5);
    }
  }
}
