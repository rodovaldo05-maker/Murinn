// Física com Rapier: colisores estáticos e personagens em cápsula cinemática.
import RAPIER from '@dimforge/rapier3d-compat';

export class PhysicsWorld {
  static async create() {
    await RAPIER.init();
    return new PhysicsWorld();
  }

  constructor() {
    this.R = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = 1 / 60;
  }

  /** Caixa estática. rot é um quaternion {x,y,z,w} opcional. */
  addBox(pos, half, rot = null) {
    const desc = this.R.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z);
    if (rot) desc.setRotation(rot);
    const body = this.world.createRigidBody(desc);
    return this.world.createCollider(this.R.ColliderDesc.cuboid(half.x, half.y, half.z), body);
  }

  addCylinder(pos, radius, halfHeight) {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z));
    return this.world.createCollider(this.R.ColliderDesc.cylinder(halfHeight, radius), body);
  }

  /** Personagem: cápsula cinemática com controlador (degraus, rampas até 45°, aderência ao chão). */
  createCharacter(pos, radius = 0.35, halfHeight = 0.55) {
    const body = this.world.createRigidBody(
      this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y + radius + halfHeight, pos.z),
    );
    const collider = this.world.createCollider(this.R.ColliderDesc.capsule(halfHeight, radius), body);
    const controller = this.world.createCharacterController(0.02);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((50 * Math.PI) / 180);
    controller.enableAutostep(0.45, 0.15, false);
    controller.enableSnapToGround(0.35);
    controller.setSlideEnabled(true);
    return { body, collider, controller, radius, halfHeight, grounded: false };
  }

  /** Move o personagem e devolve a nova posição dos pés. */
  moveCharacter(ch, dx, dy, dz) {
    ch.controller.computeColliderMovement(ch.collider, { x: dx, y: dy, z: dz });
    const m = ch.controller.computedMovement();
    const t = ch.body.translation();
    const next = { x: t.x + m.x, y: t.y + m.y, z: t.z + m.z };
    ch.body.setNextKinematicTranslation(next);
    ch.grounded = ch.controller.computedGrounded();
    return { x: next.x, y: next.y - ch.radius - ch.halfHeight, z: next.z, moved: m };
  }

  teleportCharacter(ch, x, yFeet, z) {
    const p = { x, y: yFeet + ch.radius + ch.halfHeight, z };
    ch.body.setTranslation(p, true);
    ch.body.setNextKinematicTranslation(p);
  }

  /** Raio contra cenário; devolve a distância do primeiro impacto (ou max). */
  rayDistance(origin, dir, max, excludeCollider = null) {
    const ray = new this.R.Ray(origin, dir);
    const hit = this.world.castRay(ray, max, true, undefined, undefined, excludeCollider ?? undefined);
    return hit ? hit.timeOfImpact ?? hit.toi : max;
  }

  /** Raio com colisor e normal da superfície atingida (para escalada e bordas). */
  rayHit(origin, dir, max, excludeCollider = null) {
    const ray = new this.R.Ray(origin, dir);
    const hit = this.world.castRayAndGetNormal(ray, max, true, undefined, undefined, excludeCollider ?? undefined);
    if (!hit) return null;
    const dist = hit.timeOfImpact ?? hit.toi;
    return {
      dist,
      collider: hit.collider,
      normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
      point: { x: origin.x + dir.x * dist, y: origin.y + dir.y * dist, z: origin.z + dir.z * dist },
    };
  }

  /** Altura do chão sob (x, z), ou null. */
  groundHeight(x, z, fromY = 30, exclude = null) {
    const d = this.rayDistance({ x, y: fromY, z }, { x: 0, y: -1, z: 0 }, 60, exclude);
    return d >= 60 ? null : fromY - d;
  }

  step() {
    this.world.step();
  }
}
