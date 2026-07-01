import * as THREE from 'three';
import { COURT, COLORS } from './config.js';

// ---------------------------------------------------------------------------
// Procedurally paint a full NBA half-court-mirrored floor onto a canvas.
// ---------------------------------------------------------------------------
export function makeCourtTexture() {
  const PX = 72;                                  // pixels per metre
  const marginM = COURT.BORDER;
  const totalLenM = COURT.LENGTH + marginM * 2;
  const totalWidM = COURT.WIDTH + marginM * 2;
  const W = Math.round(totalLenM * PX);
  const H = Math.round(totalWidM * PX);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Court coords: x along length (-L/2..L/2), z along width (-Wd/2..Wd/2)
  const toX = (x) => (x + totalLenM / 2) * PX;
  const toY = (z) => (z + totalWidM / 2) * PX;
  const L = COURT.LENGTH, Wd = COURT.WIDTH;

  // --- Wood floor base with planks + grain ---
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#d8a869');
  grad.addColorStop(0.5, '#cf9a58');
  grad.addColorStop(1, '#c68f4f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Planks running along the length
  const plankH = 0.16 * PX;
  for (let y = 0; y < H; y += plankH) {
    ctx.fillStyle = (Math.floor(y / plankH) % 2 === 0)
      ? 'rgba(120,80,40,0.05)' : 'rgba(255,220,170,0.05)';
    ctx.fillRect(0, y, W, plankH);
    ctx.strokeStyle = 'rgba(90,55,25,0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  // Grain streaks
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 2600; i++) {
    const gx = Math.random() * W;
    const gy = Math.random() * H;
    const gl = 8 + Math.random() * 60;
    ctx.strokeStyle = Math.random() > 0.5 ? '#7a4d22' : '#f0ca90';
    ctx.lineWidth = 0.6 + Math.random();
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gl, gy); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const lineColor = '#f4f1e6';
  const lineW = COURT.LINE_W * PX;
  ctx.strokeStyle = lineColor;
  ctx.fillStyle = lineColor;
  ctx.lineWidth = lineW;
  ctx.lineJoin = 'round';

  // --- Boundary ---
  ctx.strokeRect(toX(-L / 2), toY(-Wd / 2), L * PX, Wd * PX);

  // --- Centre line + circle ---
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(-Wd / 2));
  ctx.lineTo(toX(0), toY(Wd / 2));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), COURT.CENTER_CIRCLE_R * PX, 0, Math.PI * 2);
  ctx.stroke();

  // --- Draw one end, mirror for the other ---
  const drawEnd = (sign) => {
    const baseX = sign * (L / 2);                 // baseline x
    const ftX = sign * (L / 2 - COURT.KEY_LENGTH); // free-throw line x
    const halfKey = COURT.KEY_WIDTH / 2;

    // Painted lane (the key)
    ctx.save();
    ctx.fillStyle = 'rgba(190,66,40,0.82)';
    ctx.fillRect(
      Math.min(toX(baseX), toX(ftX)),
      toY(-halfKey),
      Math.abs(toX(ftX) - toX(baseX)),
      COURT.KEY_WIDTH * PX
    );
    ctx.restore();

    // Key outline
    ctx.strokeStyle = lineColor;
    ctx.beginPath();
    ctx.moveTo(toX(baseX), toY(-halfKey));
    ctx.lineTo(toX(ftX), toY(-halfKey));
    ctx.lineTo(toX(ftX), toY(halfKey));
    ctx.lineTo(toX(baseX), toY(halfKey));
    ctx.stroke();

    // Free-throw circle
    const a0 = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
    ctx.beginPath();
    ctx.arc(toX(ftX), toY(0), COURT.FT_CIRCLE_R * PX,
      a0, a0 + Math.PI, sign < 0);
    ctx.stroke();
    // dashed back half
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(toX(ftX), toY(0), COURT.FT_CIRCLE_R * PX,
      a0 + Math.PI, a0 + Math.PI * 2, sign < 0);
    ctx.stroke();
    ctx.restore();

    // Hoop centre position
    const rimX = baseX - sign * (HOOP_RIM_OFFSET);
    // Restricted-area arc
    ctx.beginPath();
    ctx.arc(toX(rimX), toY(0), COURT.RESTRICTED_R * PX,
      a0, a0 + Math.PI, sign < 0);
    ctx.stroke();

    // Three-point line: straight corner sections + arc
    const cornerZ = COURT.THREE_SIDE_X;           // ~6.70m
    const R = COURT.THREE_RADIUS;
    // Where the arc meets the straight sections
    const dx = Math.sqrt(Math.max(0, R * R - cornerZ * cornerZ));
    const arcCenterX = rimX;
    ctx.beginPath();
    // top corner straight
    ctx.moveTo(toX(baseX), toY(-cornerZ));
    ctx.lineTo(toX(arcCenterX - sign * dx), toY(-cornerZ));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(baseX), toY(cornerZ));
    ctx.lineTo(toX(arcCenterX - sign * dx), toY(cornerZ));
    ctx.stroke();
    // arc
    const start = Math.atan2(-cornerZ, -sign * dx);
    const end = Math.atan2(cornerZ, -sign * dx);
    ctx.beginPath();
    ctx.arc(toX(arcCenterX), toY(0), R * PX, start, end, sign > 0);
    ctx.stroke();
  };

  const HOOP_RIM_OFFSET = 1.575;                  // rim centre ~1.575m in from baseline
  drawEnd(1);
  drawEnd(-1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return { texture: tex, aspect: W / H, totalLenM, totalWidM };
}

// ---------------------------------------------------------------------------
// Basketball surface: orange pebbled leather with seam lines.
// ---------------------------------------------------------------------------
export function makeBallTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(S * 0.4, S * 0.35, S * 0.1, S * 0.5, S * 0.5, S * 0.7);
  g.addColorStop(0, '#e8802f');
  g.addColorStop(1, '#c25c17');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Pebble noise
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(90,40,10,0.10)' : 'rgba(255,190,120,0.10)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + Math.random() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seam lines (map roughly onto a sphere UV)
  ctx.strokeStyle = '#1a1109';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(S / 2, 0); ctx.lineTo(S / 2, S); ctx.stroke();       // vertical seam
  ctx.beginPath(); ctx.moveTo(0, S / 2); ctx.lineTo(S, S / 2); ctx.stroke();       // horizontal seam
  // Curved seams
  ctx.beginPath(); ctx.arc(S * 0.0, S / 2, S * 0.5, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(S * 1.0, S / 2, S * 0.5, Math.PI / 2, Math.PI * 1.5); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
