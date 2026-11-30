// Resolução de golpes, técnicas, projéteis e campos. Dano só no tick autorizado e uma vez por alvo.
import * as THREE from 'three';
import { HitRegistry, computeDamage } from '../combat/HitRegistry.js';
import skills from '../data/skills.json';

export class Combat {
  constructor(game) {
    this.game = game;
    this.hits = new HitRegistry();
    this.projectiles = [];
    this.fields = [];
  }

  targetsOf(attacker) {
    const g = this.game;
    if (attacker.team === 'jogador') return [...g.enemies.filter((e) => e.alive), ...g.dummies];
    return g.player.alive ? [g.player] : [];
  }

  meleeSweep(attacker, attackId, { dano, alcance, arco, fonte, knock = 2.5, estado = null, arremesso = 0 }) {
    for (const t of this.targetsOf(attacker)) {
      const dx = t.pos.x - attacker.pos.x;
      const dz = t.pos.z - attacker.pos.z;
      const dist = Math.hypot(dx, dz) - t.radius;
      if (dist > alcance || Math.abs(t.pos.y - attacker.pos.y) > 1.6) continue;
      let ang = Math.atan2(dx, dz) - attacker.yaw;
      ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      if (Math.abs(ang) > arco / 2 && dist > 0.4) continue;
      if (!this.hits.tryHit(attackId, t.id)) continue;
      // Arremesso: o alvo voa por cima do atacante e cai atrás dele.
      const from = arremesso ? { x: attacker.pos.x + Math.sin(attacker.yaw) * 3, z: attacker.pos.z + Math.cos(attacker.yaw) * 3 } : null;
      this.applyHit(attacker, t, dano, { fonte, knock: arremesso || knock, estado, from });
    }
  }

  /** Agarrão: prende o alvo mais próximo à frente e o projeta (atordoado) para trás do atacante. */
  grab(attacker, s, id) {
    let alvo = null;
    let melhor = Infinity;
    for (const t of this.targetsOf(attacker)) {
      const dx = t.pos.x - attacker.pos.x;
      const dz = t.pos.z - attacker.pos.z;
      const dist = Math.hypot(dx, dz) - t.radius;
      let ang = Math.atan2(dx, dz) - attacker.yaw;
      ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      if (dist <= s.alcance && Math.abs(ang) < 1.1 && dist < melhor) {
        alvo = t;
        melhor = dist;
      }
    }
    if (!alvo) {
      this.game.vfx.damageNumber(attacker.center, 'Errou', 'info');
      return false;
    }
    const attackId = this.hits.newAttack();
    this.hits.tryHit(attackId, alvo.id);
    const from = { x: attacker.pos.x + Math.sin(attacker.yaw) * 3, z: attacker.pos.z + Math.cos(attacker.yaw) * 3 };
    this.applyHit(attacker, alvo, s.dano, { fonte: id, knock: s.arremesso, estado: s.estado, from });
    this.hits.release(attackId);
    this.game.vfx.burst({ x: alvo.pos.x, y: 0.2, z: alvo.pos.z }, 0xc9b28a, 14, 3, { size: 0.16, life: 0.5 });
    this.game.cameraRig.shake = 0.15;
    return true;
  }

  areaHit(attacker, attackId, center, radius, dano, opts = {}) {
    for (const t of this.targetsOf(attacker)) {
      const d = Math.hypot(t.pos.x - center.x, t.pos.z - center.z) - t.radius;
      if (d <= radius && this.hits.tryHit(attackId, t.id)) this.applyHit(attacker, t, dano, { ...opts, from: center });
    }
  }

  applyHit(attacker, target, potencia, { fonte = 'golpe', estado = null, knock = 0, from = null, cor = null } = {}) {
    const g = this.game;
    if (target.invuln > 0) {
      g.vfx.damageNumber(target.center, 'Esquiva', 'info');
      return;
    }
    if (target.parryT > 0 && target.onParry) {
      target.onParry(attacker);
      return;
    }
    const bloqueio = target.isBlocking?.(attacker) ?? false;
    // Treino da Alma aumenta o dano das técnicas do jogador.
    if (attacker.danoTecnica && !fonte.startsWith('golpe')) potencia *= 1 + attacker.danoTecnica;
    let dano = computeDamage(potencia, attacker.ataque, target.defesa, { defendendo: bloqueio });
    if (target.shieldT > 0) dano = Math.max(1, Math.round(dano * (1 - target.shieldRed)));
    if (bloqueio) {
      target.spendFolego(12 + dano);
      g.vfx.burst(target.center, 0xffe08a, 10, 4, { size: 0.1, life: 0.3 });
      g.audio.play('bloqueio');
    } else {
      g.vfx.burst(target.center, cor ?? 0xffffff, 8, 4, { size: 0.12, life: 0.35 });
      g.audio.play('impacto');
    }
    target.takeDamage(dano);
    if (estado && target.alive) target.addStatus(estado);
    const kind = target.team === 'jogador' ? 'recebido' : bloqueio ? 'bloqueio' : 'dano';
    g.vfx.damageNumber({ x: target.center.x, y: target.center.y + 0.9, z: target.center.z }, String(dano), kind);

    if (knock > 0 && target.push) {
      const o = from ?? attacker.pos;
      const dx = target.pos.x - o.x;
      const dz = target.pos.z - o.z;
      const d = Math.hypot(dx, dz) || 1;
      const k = bloqueio ? knock * 0.4 : knock;
      target.push.x += (dx / d) * k;
      target.push.z += (dz / d) * k;
    }
    target.onHit?.(attacker, dano);
    g.events.emit('HitConfirmed', attacker.id, { alvo: target.id, dano, fonte, bloqueio });
    if (attacker === g.player) g.onPlayerHitLanded(target, dano, fonte);
  }

  applyRawDamage(target, dano, fonte) {
    target.takeDamage(dano);
    this.game.vfx.damageNumber({ x: target.center.x, y: target.center.y + 0.9, z: target.center.z }, String(dano), fonte);
  }

  releaseSkill(caster, id) {
    const s = skills.tecnicas[id];
    const g = this.game;
    const fwd = { x: Math.sin(caster.yaw), z: Math.cos(caster.yaw) };
    const origin = { x: caster.pos.x + fwd.x * 0.6, y: caster.pos.y + 1.1, z: caster.pos.z + fwd.z * 0.6 };
    const cor = new THREE.Color(s.cor).getHex();
    g.audio.play('tecnica');
    g.events.emit('TechniqueReleased', caster.id, { skillId: id });

    switch (s.tipo) {
      case 'projetil':
        this.spawnProjectile(caster, origin, fwd, { ...s, fonte: id }, cor, s.forma ?? 'crescente');
        break;
      case 'agarrao':
        this.grab(caster, s, id);
        break;
      case 'leque':
        for (let i = 0; i < s.quantidade; i++) {
          const a = caster.yaw + (i - (s.quantidade - 1) / 2) * s.abertura;
          this.spawnProjectile(caster, origin, { x: Math.sin(a), z: Math.cos(a) }, { ...s, fonte: id }, cor, s.forma ?? 'lanca');
        }
        break;
      case 'area_frontal': {
        const c = { x: caster.pos.x + fwd.x * s.distancia, y: caster.pos.y, z: caster.pos.z + fwd.z * s.distancia };
        const attackId = this.hits.newAttack();
        this.areaHit(caster, attackId, c, s.raio, s.dano, { fonte: id, estado: s.estado, knock: 6, cor });
        this.hits.release(attackId);
        if (s.fisico) {
          // Golpe físico: só impacto e poeira, sem luz de Qi.
          g.vfx.burst({ x: c.x, y: caster.pos.y + 1.0, z: c.z }, 0xffffff, 12, 4, { size: 0.1, life: 0.3 });
          g.vfx.burst({ x: c.x, y: caster.pos.y + 0.15, z: c.z }, 0xc9b28a, 10, 2.5, { size: 0.16, life: 0.5, up: 0.5 });
          g.cameraRig.shake = 0.12;
          g.audio.play('impacto');
        } else {
          g.vfx.ring(c, s.raio, cor, 0.5, { fill: true });
          for (let k = 0; k < 4; k++) g.vfx.burst({ x: c.x, y: 0.6 + k * 0.3, z: c.z }, k % 2 ? 0xffd24a : cor, 16, 6, { size: 0.22, life: 0.7, up: 2, grav: -2 });
          g.cameraRig.shake = 0.18;
        }
        break;
      }
      case 'area_circular': {
        // Giro da Lâmina / Chute Tornado: golpe em volta do corpo.
        const attackId = this.hits.newAttack();
        this.areaHit(caster, attackId, caster.pos, s.raio, s.dano, { fonte: id, knock: 5, cor, estado: s.estado });
        this.hits.release(attackId);
        if (s.tremor) {
          // Pisão: onda de choque no chão.
          g.vfx.ring(caster.pos, s.raio, 0xc9b28a, 0.45, { grow: true });
          for (let k = 0; k < 3; k++) g.vfx.burst({ x: caster.pos.x, y: caster.pos.y + 0.1, z: caster.pos.z }, 0xc9b28a, 14, 5, { size: 0.18, life: 0.6, up: 1.5 });
          g.cameraRig.shake = 0.3;
        } else {
          g.vfx.slash({ x: caster.pos.x, y: caster.pos.y + (s.baixo ? 0.35 : s.chute ? 0.7 : 1.1), z: caster.pos.z }, caster.yaw, cor, Math.PI * 2 - 0.1, s.raio, 0);
          g.vfx.burst(caster.center, cor, 16, 5, { size: 0.12, life: 0.4, up: 0.4, grav: 0 });
          g.cameraRig.shake = 0.12;
        }
        break;
      }
      case 'campo': {
        const c = { x: caster.pos.x + fwd.x * s.distancia, y: caster.pos.y, z: caster.pos.z + fwd.z * s.distancia };
        const geo = new THREE.TorusGeometry(s.raio * 0.6, 0.18, 6, 24);
        const mat = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.8 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(c.x, 0.6, c.z);
        g.renderer.scene.add(mesh);
        g.vfx.ring(c, s.raio, cor, s.duracao);
        this.fields.push({ caster, s, c, t: 0, pulse: 0, mesh, geo, mat, id });
        break;
      }
      case 'cura':
        caster.hp = Math.min(caster.hpMax, caster.hp + s.cura);
        g.vfx.damageNumber({ x: caster.center.x, y: caster.center.y + 1, z: caster.center.z }, `+${s.cura}`, 'cura');
        g.vfx.ring(caster.pos, 1.6, cor, 0.8);
        for (let k = 0; k < 6; k++) g.vfx.rise(caster.pos, cor, 0.9, 3);
        break;
      case 'teleporte': {
        // Valida o destino: para antes de paredes (raio na altura do peito e dos joelhos).
        const ex = caster.ch.collider;
        const d1 = g.physics.rayDistance({ x: caster.pos.x, y: caster.pos.y + 1.2, z: caster.pos.z }, { x: fwd.x, y: 0, z: fwd.z }, s.distancia, ex);
        const d2 = g.physics.rayDistance({ x: caster.pos.x, y: caster.pos.y + 0.45, z: caster.pos.z }, { x: fwd.x, y: 0, z: fwd.z }, s.distancia, ex);
        const dist = Math.max(0, Math.min(d1, d2) - 0.6);
        g.vfx.burst(caster.center, cor, 24, 5, { size: 0.16, life: 0.5 });
        if (dist > 0.5) {
          const nx = caster.pos.x + fwd.x * dist;
          const nz = caster.pos.z + fwd.z * dist;
          const gy = g.physics.groundHeight(nx, nz, caster.pos.y + 1.5, ex) ?? caster.pos.y;
          g.physics.teleportCharacter(caster.ch, nx, gy + 0.05, nz);
          caster.pos.set(nx, gy + 0.05, nz);
          caster.prevPos.copy(caster.pos);
          caster.invuln = 0.2;
          g.vfx.burst(caster.center, cor, 24, 5, { size: 0.16, life: 0.5 });
        } else {
          g.toast('Destino bloqueado');
        }
        break;
      }
      default:
        break;
    }
  }

  spawnProjectile(owner, origin, dir, s, cor, forma) {
    let geo;
    if (forma === 'lanca') {
      geo = new THREE.ConeGeometry(0.14, s.raio > 0.55 ? 1.6 : 0.9, 5);
      geo.rotateX(Math.PI / 2);
    } else if (forma === 'esfera' || forma === 'esfera_pequena') {
      geo = new THREE.IcosahedronGeometry(forma === 'esfera' ? Math.min(0.45, s.raio * 0.5) : 0.18, 1);
    } else if (forma === 'raio') {
      geo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5);
      geo.rotateX(Math.PI / 2);
    } else if (forma === 'vertical') {
      // Corte vertical de Qi: meia-lua em pé, alta como uma pessoa.
      geo = new THREE.TorusGeometry(1.1, 0.1, 4, 18, Math.PI);
      geo.rotateZ(-Math.PI / 2); // arco ")" de baixo a cima, curvado para a frente
      geo.rotateY(-Math.PI / 2);
    } else {
      geo = new THREE.TorusGeometry(0.7, 0.09, 4, 16, Math.PI);
      geo.rotateX(Math.PI / 2);
      geo.rotateY(Math.PI / 2);
    }
    const mat = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, origin.y, origin.z);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.game.renderer.scene.add(mesh);
    this.projectiles.push({
      owner, s, dir, mesh, geo, mat, cor, dist: 0, attackId: this.hits.newAttack(),
      pos: new THREE.Vector3(origin.x, origin.y, origin.z),
    });
  }

  update(dt) {
    const g = this.game;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const step = p.s.velocidade * dt;
      // Varredura contínua contra o cenário (evita atravessar paredes em alta velocidade).
      const wall = g.physics.rayDistance(p.pos, { x: p.dir.x, y: 0, z: p.dir.z }, step, p.owner.ch?.collider);
      p.pos.x += p.dir.x * Math.min(step, wall);
      p.pos.z += p.dir.z * Math.min(step, wall);
      p.dist += step;
      p.mesh.position.copy(p.pos);
      if (Math.random() < 0.5) g.vfx.burst(p.pos, p.cor, 1, 0.5, { size: 0.1, life: 0.3, grav: 0 });
      let dead = wall < step || p.dist >= p.s.alcance;
      for (const t of this.targetsOf(p.owner)) {
        const c = t.center;
        if (Math.hypot(c.x - p.pos.x, c.z - p.pos.z) <= p.s.raio + t.radius && Math.abs(c.y - p.pos.y) < 1.4) {
          if (this.hits.tryHit(p.attackId, t.id)) {
            this.applyHit(p.owner, t, p.s.dano, { fonte: p.s.fonte ?? 'projetil', estado: p.s.estado, knock: 1.5, cor: p.cor, from: p.pos });
            if (!p.s.perfura) dead = true;
          }
        }
      }
      if (dead) {
        g.vfx.burst(p.pos, p.cor, 10, 3, { size: 0.12, life: 0.4 });
        if (p.s.explosao) {
          // Esfera de Ki: explode ao tocar, atingindo quem estiver em volta.
          const id = this.hits.newAttack();
          this.areaHit(p.owner, id, p.pos, p.s.explosao, Math.round(p.s.dano * 0.6), { fonte: p.s.fonte, knock: 5, cor: p.cor });
          this.hits.release(id);
          g.vfx.ring(p.pos, p.s.explosao, p.cor, 0.35, { fill: true });
          g.cameraRig.shake = 0.12;
        }
        g.renderer.scene.remove(p.mesh);
        p.geo.dispose();
        p.mat.dispose();
        this.hits.release(p.attackId);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.t += dt;
      f.pulse -= dt;
      f.mesh.rotation.z += dt * 6;
      f.mesh.scale.setScalar(1 + Math.sin(f.t * 8) * 0.08);
      if (Math.random() < 0.8) g.vfx.rise(f.c, f.s.cor, f.s.raio * 0.7, 1);
      for (const t of this.targetsOf(f.caster)) {
        if (!t.push) continue;
        const dx = f.c.x - t.pos.x;
        const dz = f.c.z - t.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < f.s.raio + 1.5 && d > 0.4) {
          t.push.x += (dx / d) * f.s.puxao * dt * 4;
          t.push.z += (dz / d) * f.s.puxao * dt * 4;
        }
      }
      if (f.pulse <= 0) {
        f.pulse = f.s.intervalo;
        const id = this.hits.newAttack(); // cada pulso é um ataque distinto
        this.areaHit(f.caster, id, f.c, f.s.raio, f.s.danoPorPulso, { fonte: f.id, cor: 0x9b5cff });
        this.hits.release(id);
      }
      if (f.t >= f.s.duracao) {
        g.renderer.scene.remove(f.mesh);
        f.geo.dispose();
        f.mat.dispose();
        this.fields.splice(i, 1);
      }
    }
  }
}
