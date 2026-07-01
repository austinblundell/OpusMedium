import * as THREE from 'three';
import { BALL, PHYS, COURT } from './config.js';
import { makeBallTexture } from './textures.js';

export class Ball {
  constructor(scene) {
    const tex = makeBallTexture();
    const mat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.75, metalness: 0.02,
      bumpMap: tex, bumpScale: 0.006,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL.RADIUS, 40, 32), mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);

    // Contact shadow blob under the ball for grounded feel
    this.blob = new THREE.Mesh(
      new THREE.CircleGeometry(BALL.RADIUS * 1.6, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
    );
    this.blob.rotation.x = -Math.PI / 2;
    scene.add(this.blob);

    this.pos = new THREE.Vector3(0, BALL.RADIUS, 0);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3();
    this.held = true;
    this.lastShotPos = new THREE.Vector3();
    this.lastShotWasThree = false;

    // Scoring state machine per hoop
    this.aboveRim = [false, false];
    this.onScore = null;   // (points, hoopIndex) => {}
    this.onBounce = null;  // (type, speed) => {}
    this.rimCooldown = 0;

    this._tmp = new THREE.Vector3();
  }

  setHeldPosition(p) {
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    this.mesh.position.copy(p);
    this._syncBlob();
  }

  shoot(velocity, backspin, fromPos, wasThree) {
    this.vel.copy(velocity);
    this.spin.set(backspin.x, backspin.y, backspin.z);
    this.held = false;
    this.lastShotPos.copy(fromPos);
    this.lastShotWasThree = wasThree;
    this.aboveRim = [this.pos.x > 0 ? false : false, false];
  }

  update(dt, hoops) {
    this._syncBlob();
    if (this.held) return;
    if (this.rimCooldown > 0) this.rimCooldown -= dt;

    const steps = PHYS.SUBSTEPS;
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this._integrate(h, hoops);
    }

    // Spin visual
    this.mesh.position.copy(this.pos);
    if (this.spin.lengthSq() > 0.0001) {
      this.mesh.rotateX(this.spin.x * dt);
      this.mesh.rotateZ(this.spin.z * dt);
    }
    this.spin.multiplyScalar(0.995);
  }

  _integrate(h, hoops) {
    // Gravity
    this.vel.y += PHYS.GRAVITY * h;
    // Air drag (quadratic-ish)
    const speed = this.vel.length();
    if (speed > 0) {
      const drag = BALL.AIR_DRAG * speed;
      this._tmp.copy(this.vel).multiplyScalar(-drag * h);
      this.vel.add(this._tmp);
    }
    // Integrate position
    this.pos.addScaledVector(this.vel, h);

    // Collisions
    this._collideFloor();
    for (let hi = 0; hi < hoops.length; hi++) {
      this._collideRim(hoops[hi], hi);
      this._collideBackboard(hoops[hi]);
      this._checkScore(hoops[hi], hi);
    }
    this._collideWalls();
  }

  _collideFloor() {
    const r = BALL.RADIUS;
    if (this.pos.y < r) {
      this.pos.y = r;
      if (this.vel.y < 0) {
        const impact = -this.vel.y;
        this.vel.y = impact * BALL.RESTITUTION;
        // horizontal friction / rolling
        this.vel.x *= BALL.FRICTION + 0.35;
        this.vel.z *= BALL.FRICTION + 0.35;
        // induce spin from horizontal motion
        this.spin.x = this.vel.z / r;
        this.spin.z = -this.vel.x / r;
        if (impact > 0.6 && this.onBounce) this.onBounce('floor', impact);
        if (this.vel.y < 0.35) this.vel.y = 0;
      }
    }
  }

  _collideRim(hoop, hi) {
    const C = hoop.rimCenter;
    const R = hoop.rimRadius;
    const contact = BALL.RADIUS + hoop.rimTube;

    // Only worth testing near rim height
    if (Math.abs(this.pos.y - C.y) > contact + 0.05) return;

    // nearest point on rim ring in xz
    const dx = this.pos.x - C.x;
    const dz = this.pos.z - C.z;
    const horiz = Math.hypot(dx, dz);
    if (horiz < 1e-4) return;
    const nx = (dx / horiz) * R;
    const nz = (dz / horiz) * R;
    const ringPt = this._tmp.set(C.x + nx, C.y, C.z + nz);

    const diff = new THREE.Vector3().subVectors(this.pos, ringPt);
    const dist = diff.length();
    if (dist < contact && dist > 1e-5) {
      const n = diff.multiplyScalar(1 / dist);
      // push out
      this.pos.copy(ringPt).addScaledVector(n, contact);
      // reflect velocity
      const vn = this.vel.dot(n);
      if (vn < 0) {
        this.vel.addScaledVector(n, -(1 + BALL.RESTITUTION * 0.72) * vn);
        // rims steal energy
        this.vel.multiplyScalar(0.86);
        if (this.onBounce) this.onBounce('rim', Math.abs(vn));
      }
    }
  }

  _collideBackboard(hoop) {
    const bx = hoop.backboardX;
    const s = hoop.sign;
    const r = BALL.RADIUS;
    const faceX = bx - s * 0.026;                 // front face of board
    const withinY = Math.abs(this.pos.y - hoop.boardCenterY) < hoop.boardH / 2;
    const withinZ = Math.abs(this.pos.z) < hoop.boardW / 2;
    if (!withinY || !withinZ) return;

    // ball approaching board from the court side
    if (s > 0) {
      if (this.pos.x + r > faceX && this.pos.x < bx + 0.2) {
        this.pos.x = faceX - r;
        if (this.vel.x > 0) { this.vel.x = -this.vel.x * BALL.RESTITUTION * 0.8; this._boardHit(); }
      }
    } else {
      if (this.pos.x - r < faceX && this.pos.x > bx - 0.2) {
        this.pos.x = faceX + r;
        if (this.vel.x < 0) { this.vel.x = -this.vel.x * BALL.RESTITUTION * 0.8; this._boardHit(); }
      }
    }
  }

  _boardHit() {
    this.vel.multiplyScalar(0.9);
    if (this.onBounce) this.onBounce('board', 1);
  }

  _checkScore(hoop, hi) {
    const C = hoop.rimCenter;
    const horiz = Math.hypot(this.pos.x - C.x, this.pos.z - C.z);
    const above = this.pos.y > C.y + 0.02;
    if (above && horiz < hoop.rimRadius * 1.4) {
      this.aboveRim[hi] = true;
    }
    // Crossing downward through the rim plane, inside the ring, moving down
    if (this.aboveRim[hi] && this.pos.y < C.y - 0.02 && this.vel.y < 0 &&
        horiz < hoop.rimRadius * 0.92 && this.rimCooldown <= 0) {
      this.aboveRim[hi] = false;
      this.rimCooldown = 1.2;
      const points = this.lastShotWasThree ? 3 : 2;
      if (this.onScore) this.onScore(points, hi, hoop);
    }
    if (this.pos.y < C.y - 0.4) this.aboveRim[hi] = false;
  }

  _collideWalls() {
    // Keep ball roughly within arena apron so it never vanishes
    const limX = COURT.LENGTH / 2 + COURT.BORDER + 1.5;
    const limZ = COURT.WIDTH / 2 + COURT.BORDER + 1.5;
    if (Math.abs(this.pos.x) > limX) {
      this.pos.x = Math.sign(this.pos.x) * limX;
      this.vel.x *= -0.4;
    }
    if (Math.abs(this.pos.z) > limZ) {
      this.pos.z = Math.sign(this.pos.z) * limZ;
      this.vel.z *= -0.4;
    }
  }

  _syncBlob() {
    this.blob.position.set(this.pos.x, 0.006, this.pos.z);
    const height = Math.max(0, this.pos.y - BALL.RADIUS);
    const s = THREE.MathUtils.clamp(1 - height * 0.12, 0.35, 1);
    this.blob.scale.setScalar(s);
    this.blob.material.opacity = 0.32 * s;
  }

  isResting() {
    return !this.held && this.pos.y <= BALL.RADIUS + 0.02 && this.vel.lengthSq() < 0.25;
  }
}
