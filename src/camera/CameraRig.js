// Câmera orbital em terceira pessoa com colisão por raio e travamento de alvo.
import * as THREE from 'three';
import { clamp } from '../core/Rng.js';

export class CameraRig {
  constructor(camera, physics) {
    this.camera = camera;
    this.physics = physics;
    this.yaw = Math.PI; // olhando para +Z (frente do jogador)
    this.pitch = 0.32;
    this.distance = 6;
    this.currentDistance = 6;
    this.target = new THREE.Vector3();
    this.lockTarget = null;
    this.shake = 0;
  }

  update(dt, focus, look, excludeCollider) {
    this.yaw -= look.x * 0.004;
    this.pitch = clamp(this.pitch + look.y * 0.003, -0.35, 1.2);

    if (this.lockTarget) {
      const dx = this.lockTarget.x - focus.x;
      const dz = this.lockTarget.z - focus.z;
      const desired = Math.atan2(-dx, -dz);
      let diff = desired - this.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.yaw += diff * (1 - Math.exp(-6 * dt));
    }

    const k = 1 - Math.exp(-14 * dt);
    this.target.x += (focus.x - this.target.x) * k;
    this.target.y += (focus.y + 1.55 - this.target.y) * k;
    this.target.z += (focus.z - this.target.z) * k;

    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    const hit = this.physics.rayDistance(this.target, dir, this.distance, excludeCollider);
    const want = Math.max(1.2, hit - 0.3);
    // Aproxima rápido ao colidir, afasta devagar.
    const kd = want < this.currentDistance ? 1 - Math.exp(-25 * dt) : 1 - Math.exp(-4 * dt);
    this.currentDistance += (want - this.currentDistance) * kd;

    this.camera.position.copy(this.target).addScaledVector(dir, this.currentDistance);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    this.camera.lookAt(this.target);
  }

  /** Direção "frente" no plano XZ conforme a câmera. */
  forward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }
}
