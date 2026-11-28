// Renderizador, luzes, céu e presets de qualidade.
import * as THREE from 'three';

export const QUALITY = {
  baixo: { pixelRatio: 0.75, shadows: false, shadowSize: 512, particles: 200 },
  medio: { pixelRatio: 1, shadows: true, shadowSize: 1024, particles: 400 },
  alto: { pixelRatio: 1.5, shadows: true, shadowSize: 2048, particles: 700 },
};

export class Renderer {
  constructor(canvas, quality = 'medio') {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9cc7e0);
    this.scene.fog = new THREE.Fog(0x9cc7e0, 40, 110);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

    this.hemi = new THREE.HemisphereLight(0xdbeeff, 0x4a5a30, 1.1);
    this.scene.add(this.hemi);
    this.sunDir = new THREE.Vector3(-20, 35, 15).normalize();
    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.9);
    this.sun.position.set(-20, 35, 15);
    this.sun.shadow.camera.left = -30;
    this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30;
    this.sun.shadow.camera.bottom = -30;
    this.sun.shadow.camera.far = 90;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.buildSky();

    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
    this.setQuality(quality);
    this.resize();
  }

  buildSky() {
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, flatShading: true });
    this.clouds = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 4, 1.5, 3 + Math.random() * 2), cloudMat);
        b.position.set(k * 3 - 4, Math.random(), Math.random() * 2);
        c.add(b);
      }
      const a = (i / 14) * Math.PI * 2;
      c.position.set(Math.cos(a) * 70, 28 + Math.random() * 8, Math.sin(a) * 70);
      this.clouds.add(c);
    }
    this.scene.add(this.clouds);
  }

  setQuality(name) {
    this.qualityName = name;
    this.quality = QUALITY[name] ?? QUALITY.medio;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * this.quality.pixelRatio);
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.sun.castShadow = this.quality.shadows;
    this.sun.shadow.mapSize.set(this.quality.shadowSize, this.quality.shadowSize);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Ciclo de dia e noite. f em [0, 1): 0,25 amanhecer · 0,5 meio-dia · 0,75 pôr do sol · 0 meia-noite.
   * Devolve a claridade (0 noite … 1 dia) para o restante do jogo.
   */
  setDayTime(f) {
    const ang = (f - 0.25) * Math.PI * 2;
    const elev = Math.sin(ang);
    const day = Math.min(1, Math.max(0, elev * 3 + 0.35));
    const dusk = Math.max(0, 1 - Math.abs(elev) * 4) * (elev > -0.2 ? 1 : 0);
    const sky = new THREE.Color(0x0b1026).lerp(new THREE.Color(0x9cc7e0), day).lerp(new THREE.Color(0xf0a070), dusk * 0.45);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    this.sun.intensity = 0.15 + 1.75 * day;
    this.sun.color.setHex(0xfff1d6).lerp(new THREE.Color(0xffb070), dusk * 0.6);
    this.hemi.intensity = 0.45 + 0.65 * day;
    this.hemi.color.setHex(0xdbeeff).lerp(new THREE.Color(0x6a7cc0), 1 - day);
    // De noite a luz vem da lua, do lado oposto.
    const src = elev >= 0 ? 1 : -1;
    this.sunDir.set(-Math.cos(ang) * 0.8 * src, Math.max(0.35, Math.abs(elev)), 0.45).normalize();
    this.daylight = day;
    return day;
  }

  /** A sombra acompanha o jogador para manter resolução útil. */
  follow(pos, t) {
    this.sun.position.set(pos.x + this.sunDir.x * 40, this.sunDir.y * 40, pos.z + this.sunDir.z * 40);
    this.sun.target.position.set(pos.x, 0, pos.z);
    this.clouds.rotation.y = t * 0.005;
  }

  render() {
    if (!this.lost) this.renderer.render(this.scene, this.camera);
  }
}
