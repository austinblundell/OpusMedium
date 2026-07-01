import * as THREE from 'three';
import { COURT, HOOP, COLORS } from './config.js';

// Build a hoop at one end. sign = +1 (positive x end) or -1.
// Returns { group, rimCenter: Vector3, rimRadius, backboardX, sign }
export function buildHoop(scene, sign) {
  const group = new THREE.Group();

  const baseX = sign * (COURT.LENGTH / 2);
  const rimX = baseX - sign * 1.575;            // rim centre in from baseline
  const boardX = rimX + sign * HOOP.RIM_FROM_BOARD;
  const rimY = HOOP.RIM_HEIGHT;

  // --- Backboard ---
  const boardMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transparent: true, opacity: 0.28,
    roughness: 0.05, metalness: 0, transmission: 0.6,
    clearcoat: 1, side: THREE.DoubleSide,
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(HOOP.BOARD_THICK, HOOP.BOARD_H, HOOP.BOARD_W),
    boardMat
  );
  board.position.set(boardX, HOOP.BOARD_BOTTOM + HOOP.BOARD_H / 2, 0);
  group.add(board);

  // Backboard frame
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.6, metalness: 0.4 });
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(HOOP.BOARD_THICK + 0.02, HOOP.BOARD_H + 0.04, HOOP.BOARD_W + 0.04),
    new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.0 })
  );
  frame.position.copy(board.position);
  group.add(frame);
  // Painted shooter's square
  const square = new THREE.Mesh(
    new THREE.PlaneGeometry(0.59, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xd23a24, side: THREE.DoubleSide })
  );
  square.position.set(boardX - sign * (HOOP.BOARD_THICK / 2 + 0.002), rimY + 0.30, 0);
  square.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
  group.add(square);

  // --- Rim ---
  const rimMat = new THREE.MeshStandardMaterial({
    color: COLORS.rim, roughness: 0.35, metalness: 0.7,
    emissive: new THREE.Color(0x3a1400), emissiveIntensity: 0.4,
  });
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(HOOP.RIM_RADIUS, HOOP.RIM_TUBE, 16, 40),
    rimMat
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.set(rimX, rimY, 0);
  rim.castShadow = true;
  group.add(rim);

  // Connector plate rim -> board
  const conn = new THREE.Mesh(
    new THREE.BoxGeometry(HOOP.RIM_FROM_BOARD, 0.04, 0.12),
    rimMat
  );
  conn.position.set((rimX + boardX) / 2, rimY, 0);
  group.add(conn);

  // --- Net (line segments hanging from the rim) ---
  const net = buildNet(rimX, rimY, sign);
  group.add(net.mesh);

  // --- Pole / stanchion ---
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.5, metalness: 0.6 });
  const armY = HOOP.BOARD_BOTTOM + HOOP.BOARD_H / 2;
  const poleX = baseX + sign * 1.2;             // behind baseline
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, armY + 0.1, 16), poleMat);
  pole.position.set(poleX, (armY) / 2, 0);
  pole.castShadow = true;
  group.add(pole);
  // Padded base
  const padBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.9, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x0e2f6b, roughness: 0.8 })
  );
  padBase.position.set(poleX, 0.45, 0);
  padBase.castShadow = true;
  group.add(padBase);
  // Arm to backboard
  const armLen = Math.abs(poleX - boardX);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.16, 0.16), poleMat);
  arm.position.set((poleX + boardX) / 2, armY, 0);
  group.add(arm);

  scene.add(group);

  return {
    group,
    net,
    rimCenter: new THREE.Vector3(rimX, rimY, 0),
    rimRadius: HOOP.RIM_RADIUS,
    rimTube: HOOP.RIM_TUBE,
    backboardX: boardX,
    boardCenterY: HOOP.BOARD_BOTTOM + HOOP.BOARD_H / 2,
    boardH: HOOP.BOARD_H,
    boardW: HOOP.BOARD_W,
    sign,
  };
}

function buildNet(rimX, rimY, sign) {
  const segments = HOOP.NET_SEGMENTS;
  const rings = 6;
  const topR = HOOP.RIM_RADIUS * 0.95;
  const botR = HOOP.RIM_RADIUS * 0.45;
  const len = HOOP.NET_LENGTH;

  const positions = [];
  // vertical strands
  const nodes = [];
  for (let s = 0; s < segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    const strand = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const rad = topR + (botR - topR) * t;
      const x = rimX + Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const y = rimY - len * t;
      strand.push(new THREE.Vector3(x, y, z));
    }
    nodes.push(strand);
  }
  // Build line geometry: verticals + diagonals for a mesh feel
  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments;
    for (let r = 0; r < rings; r++) {
      // vertical
      positions.push(...nodes[s][r].toArray(), ...nodes[s][r + 1].toArray());
      // diagonal to neighbour
      positions.push(...nodes[s][r + 1].toArray(), ...nodes[next][r].toArray());
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.85 });
  const mesh = new THREE.LineSegments(geo, mat);

  return { mesh, nodes, rings, segments, rimX, rimY, restBasePositions: positions.slice() };
}
