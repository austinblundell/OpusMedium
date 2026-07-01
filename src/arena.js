import * as THREE from 'three';
import { COURT } from './config.js';
import { makeCourtTexture } from './textures.js';

export function buildArena(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // --- Court floor ---
  const { texture, totalLenM, totalWidM } = makeCourtTexture();
  const floorMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.42,
    metalness: 0.0,
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(totalLenM, totalWidM),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Glossy clear-coat sheen plane just above the wood for reflection feel
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(totalLenM, totalWidM),
    new THREE.MeshStandardMaterial({
      color: 0xffffff, transparent: true, opacity: 0.04,
      roughness: 0.42, metalness: 0.25,
    })
  );
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.y = 0.002;
  group.add(sheen);

  // --- Raised platform / apron under the court ---
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(totalLenM + 1, 0.5, totalWidM + 1),
    new THREE.MeshStandardMaterial({ color: 0x14161d, roughness: 0.9 })
  );
  base.position.y = -0.26;
  base.receiveShadow = true;
  group.add(base);

  // --- Stands surrounding the court ---
  buildStands(group, totalLenM, totalWidM);

  // --- Dark arena void backdrop + jumbotron glow ---
  const jumbo = new THREE.Mesh(
    new THREE.BoxGeometry(6, 3, 6),
    new THREE.MeshStandardMaterial({
      color: 0x05070c, emissive: 0x1b3050, emissiveIntensity: 0.6, roughness: 0.6,
    })
  );
  jumbo.position.set(0, 17, 0);
  group.add(jumbo);
  // Jumbotron screens
  for (const [rx, rz] of [[0, Math.PI / 2], [Math.PI / 2, 0]]) {
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 2.6),
      new THREE.MeshBasicMaterial({ color: 0x2a4a7a })
    );
    screen.position.set(0, 17, 0);
    screen.rotation.y = rz;
    screen.translateZ(3.05);
    group.add(screen);
  }

  return group;
}

function buildStands(group, lenM, widM) {
  const tiers = 14;
  const rise = 0.62;
  const depth = 0.95;
  const rowMat = new THREE.MeshStandardMaterial({ color: 0x1b2130, roughness: 0.85 });

  const crowdColors = [
    0xc94f3d, 0x3d6fc9, 0xd8b23a, 0x4aa06a, 0x8a4bc9,
    0xd57b32, 0xcccccc, 0x2f3a4d, 0xd44c7a,
  ];

  // Build one continuous ring of stepped seating using four sides.
  const sides = [
    { len: lenM + 2, horiz: true, z: widM / 2 + 1, dir: 1 },
    { len: lenM + 2, horiz: true, z: -(widM / 2 + 1), dir: -1 },
    { len: widM + 2, horiz: false, x: lenM / 2 + 1, dir: 1 },
    { len: widM + 2, horiz: false, x: -(lenM / 2 + 1), dir: -1 },
  ];

  const crowdGeo = new THREE.BoxGeometry(0.34, 0.5, 0.34);

  for (const s of sides) {
    for (let t = 0; t < tiers; t++) {
      const y = rise * t + rise / 2;
      const offset = depth * t;
      const stepGeo = new THREE.BoxGeometry(
        s.horiz ? s.len : depth,
        rise,
        s.horiz ? depth : s.len
      );
      const step = new THREE.Mesh(stepGeo, rowMat);
      if (s.horiz) {
        step.position.set(0, y, s.z + s.dir * offset);
      } else {
        step.position.set(s.x + s.dir * offset, y, 0);
      }
      step.receiveShadow = true;
      group.add(step);

      // Crowd — instanced coloured blocks on every other tier
      if (t % 1 === 0) {
        const count = Math.floor(s.len / 0.55);
        const inst = new THREE.InstancedMesh(crowdGeo, rowMat.clone(), count);
        inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        const dummy = new THREE.Object3D();
        const colorAttr = [];
        for (let i = 0; i < count; i++) {
          const along = -s.len / 2 + 0.3 + i * 0.55 + (Math.random() - 0.5) * 0.12;
          const px = s.horiz ? along : s.x + s.dir * offset;
          const pz = s.horiz ? s.z + s.dir * offset : along;
          dummy.position.set(px, y + 0.42, pz);
          dummy.scale.setScalar(0.8 + Math.random() * 0.5);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          const col = new THREE.Color(crowdColors[(Math.random() * crowdColors.length) | 0]);
          inst.setColorAt(i, col);
          colorAttr.push(col);
        }
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        group.add(inst);
      }
    }
  }
}
