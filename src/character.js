import * as THREE from 'three';
import { PLAYER, PHYS, COURT } from './config.js';

// Build a stylised articulated humanoid from primitives.
export function makeHumanoid(jerseyColor, skinColor, number = 23) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const jersey = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.55 });
  const shorts = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.6 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.4 });

  const H = PLAYER.HEIGHT;

  // Proportions (fractions of height)
  const legLen = H * 0.48;
  const torsoLen = H * 0.30;
  const headR = H * 0.075;

  // Hips pivot group
  const root = new THREE.Group();
  g.add(root);

  // Torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(H * 0.11, torsoLen * 0.7, 6, 12),
    jersey
  );
  torso.position.y = legLen + torsoLen / 2;
  torso.castShadow = true;
  root.add(torso);

  // Number on back/front
  const numTex = makeNumberTexture(number);
  const numMat = new THREE.MeshBasicMaterial({ map: numTex, transparent: true });
  const numPlaneF = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), numMat);
  numPlaneF.position.set(0, legLen + torsoLen * 0.55, H * 0.115);
  root.add(numPlaneF);
  const numPlaneB = numPlaneF.clone();
  numPlaneB.position.z = -H * 0.115;
  numPlaneB.rotation.y = Math.PI;
  root.add(numPlaneB);

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.035, H * 0.04, H * 0.05, 8), skin);
  neck.position.y = legLen + torsoLen + H * 0.02;
  root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 16), skin);
  head.position.y = legLen + torsoLen + H * 0.09;
  head.castShadow = true;
  root.add(head);
  // Simple hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.02, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.9 })
  );
  hair.position.copy(head.position);
  hair.position.y += headR * 0.12;
  root.add(hair);

  // Arms — pivot at shoulder
  const armLen = H * 0.44;
  const mkArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * H * 0.135, legLen + torsoLen * 0.95, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(H * 0.035, armLen * 0.85, 4, 8), skin);
    upper.position.y = -armLen / 2;
    upper.castShadow = true;
    pivot.add(upper);
    const hand = new THREE.Object3D();
    hand.position.y = -armLen;
    pivot.add(hand);
    root.add(pivot);
    return { pivot, hand };
  };
  const lArm = mkArm(-1);
  const rArm = mkArm(1);

  // Legs — pivot at hip
  const mkLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * H * 0.06, legLen, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(H * 0.05, legLen * 0.85, 4, 8), shorts);
    upper.position.y = -legLen / 2;
    upper.castShadow = true;
    pivot.add(upper);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(H * 0.07, H * 0.03, H * 0.14), shoe);
    foot.position.set(0, -legLen + H * 0.015, H * 0.03);
    pivot.add(foot);
    root.add(pivot);
    return { pivot };
  };
  const lLeg = mkLeg(-1);
  const rLeg = mkLeg(1);

  // Shorts block over hip
  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(H * 0.22, H * 0.14, H * 0.14), shorts);
  hipMesh.position.y = legLen + H * 0.02;
  root.add(hipMesh);

  return {
    group: g,
    root,
    parts: { torso, head, lArm, rArm, lLeg, rLeg },
    dims: { armLen, legLen, torsoLen, H },
  };
}

function makeNumberTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------------------
// Player controller — movement, jump, and procedural animation.
// ---------------------------------------------------------------------------
export class Character {
  constructor(scene, jerseyColor, skinColor, number) {
    this.model = makeHumanoid(jerseyColor, skinColor, number);
    scene.add(this.model.group);

    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3();
    this.facing = 0;               // yaw
    this.y = 0;                    // vertical offset (jump)
    this.vy = 0;
    this.grounded = true;
    this.stridePhase = 0;
    this.armRaise = 0;             // 0 = down, 1 = shooting pose
    this.speed = 0;
  }

  get handWorld() {
    // Right hand world position (release point)
    const v = new THREE.Vector3();
    this.model.parts.rArm.hand.getWorldPosition(v);
    return v;
  }

  moveTowardVelocity(targetVel, dt, accel) {
    this.vel.x = THREE.MathUtils.damp(this.vel.x, targetVel.x, accel, dt);
    this.vel.z = THREE.MathUtils.damp(this.vel.z, targetVel.z, accel, dt);
    this.pos.addScaledVector(this.vel, dt);

    // Clamp to court apron
    const lim = COURT.LENGTH / 2 + COURT.BORDER - 0.5;
    const limZ = COURT.WIDTH / 2 + COURT.BORDER - 0.5;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -lim, lim);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -limZ, limZ);

    this.speed = Math.hypot(this.vel.x, this.vel.z);
    if (this.speed > 0.4) {
      this.facing = Math.atan2(this.vel.x, this.vel.z);
    }
  }

  jump(v) {
    if (this.grounded) {
      this.vy = v;
      this.grounded = false;
    }
  }

  update(dt) {
    // Vertical / jump physics
    if (!this.grounded) {
      this.vy += PHYS.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.grounded = true; }
    }

    const g = this.model.group;
    g.position.set(this.pos.x, this.y, this.pos.z);
    g.rotation.y = this.facing;

    // Procedural run cycle
    const p = this.model.parts;
    const moving = this.speed > 0.4 && this.grounded;
    const cadence = 2.2 + this.speed * 0.9;
    if (moving) this.stridePhase += dt * cadence;
    const swing = moving ? Math.sin(this.stridePhase) * Math.min(1, this.speed / 5) * 0.9 : 0;
    const swing2 = moving ? Math.sin(this.stridePhase + Math.PI) * Math.min(1, this.speed / 5) * 0.9 : 0;

    p.lLeg.pivot.rotation.x = swing;
    p.rLeg.pivot.rotation.x = swing2;

    // Arms: blend between running swing and shooting raise
    const raise = this.armRaise;
    p.rArm.pivot.rotation.x = THREE.MathUtils.lerp(swing2 * 0.7, -Math.PI * 0.95, raise);
    p.lArm.pivot.rotation.x = THREE.MathUtils.lerp(swing * 0.7, -Math.PI * 0.55, raise);
    p.rArm.pivot.rotation.z = THREE.MathUtils.lerp(0, -0.15, raise);
    p.lArm.pivot.rotation.z = THREE.MathUtils.lerp(0, 0.2, raise);

    // Jump tuck
    const tuck = this.grounded ? 0 : 0.3;
    p.lLeg.pivot.rotation.x += tuck;
    p.rLeg.pivot.rotation.x += tuck;

    // Slight body bob
    this.model.root.position.y = moving ? Math.abs(Math.sin(this.stridePhase)) * 0.04 : 0;
  }
}
