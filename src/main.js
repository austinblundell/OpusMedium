import * as THREE from 'three';
import { createRenderer, createScene, createCamera, addLights, createComposer } from './scene.js';
import { buildArena } from './arena.js';
import { buildHoop } from './hoop.js';
import { Ball } from './ball.js';
import { Character } from './character.js';
import { Input } from './input.js';
import { HUD } from './hud.js';
import { Sfx } from './audio.js';
import { COURT, PLAYER, BALL, GAME, COLORS } from './config.js';

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene');
const renderer = createRenderer(canvas);
const scene = createScene();
const camera = createCamera();
addLights(scene);
const composer = createComposer(renderer, scene, camera);

const hud = new HUD();
const input = new Input(canvas);
const sfx = new Sfx();

// Loading sequence (all procedural, so just a quick staged reveal)
const progressBar = document.getElementById('progress-bar');
const loadingText = document.getElementById('loading-text');
const loadSteps = [
  'Laying the hardwood…',
  'Raising the stands…',
  'Hanging the nets…',
  'Filling the seats…',
  'Tip-off ready.',
];

let arena, hoops, ball, player, defender;

function buildWorld() {
  arena = buildArena(scene);
  hoops = [buildHoop(scene, 1), buildHoop(scene, -1)];
  ball = new Ball(scene);
  player = new Character(scene, COLORS.homeJersey, COLORS.skin, 23);
  defender = new Character(scene, COLORS.awayJersey, 0x6b452c, 7);
  defender.pos.set(4, 0, 0);

  ball.onScore = handleScore;
  ball.onBounce = handleBounce;
}

// Staged loading feel
let step = 0;
function advanceLoad() {
  loadingText.textContent = loadSteps[Math.min(step, loadSteps.length - 1)];
  progressBar.style.width = `${((step + 1) / loadSteps.length) * 100}%`;
  step++;
  if (step === 1) buildWorld();      // build after first paint
  if (step <= loadSteps.length) {
    setTimeout(advanceLoad, 380);
  } else {
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('menu').classList.remove('hidden');
  }
}
requestAnimationFrame(() => setTimeout(advanceLoad, 200));

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
const State = {
  running: false,
  scoreHome: 0,
  scoreAway: 0,
  quarter: 1,
  gameClock: GAME.QUARTER_SECONDS,
  shotClock: GAME.SHOT_CLOCK,
  phase: 'live',          // 'live' | 'inflight' | 'cpu'
  shotTimer: 0,
  cpuTimer: 0,
  dribblePhase: 0,
  charge: 0,
  charging: false,
  camMode: 0,
  camModes: ['BROADCAST', 'SIDELINE', 'ORBIT'],
  targetHoop: hoops ? hoops[0] : null,
  possessionScored: false,
};

document.getElementById('play-btn').addEventListener('click', () => {
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  sfx.resume();
  sfx.whistle();
  input.requestLock();
  State.running = true;
  resetToTopOfKey();
});

// Re-lock pointer on click if lost
canvas.addEventListener('click', () => {
  if (State.running && !input.locked) input.requestLock();
});

// ---------------------------------------------------------------------------
// Gameplay helpers
// ---------------------------------------------------------------------------
function resetToTopOfKey() {
  // Place player near top of the key of the hoop they attack (+x by default)
  player.pos.set(4.5, 0, (Math.random() - 0.5) * 4);
  player.vel.set(0, 0, 0);
  player.facing = Math.PI / 2;   // toward +x
  ball.held = true;
  State.phase = 'live';
  State.shotClock = GAME.SHOT_CLOCK;
  State.possessionScored = false;
  defender.pos.set(9, 0, player.pos.z);
}

function pickTargetHoop() {
  // Choose the hoop most in front of the camera view direction.
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  fwd.y = 0; fwd.normalize();
  let best = hoops[0], bestDot = -Infinity;
  for (const h of hoops) {
    const to = new THREE.Vector3().subVectors(h.rimCenter, player.pos);
    to.y = 0; to.normalize();
    const d = to.dot(fwd);
    if (d > bestDot) { bestDot = d; best = h; }
  }
  return best;
}

function releaseShot() {
  const target = pickTargetHoop();
  const release = new THREE.Vector3(player.pos.x, PLAYER.HAND_HEIGHT + player.y, player.pos.z);

  // Aim slightly past the front of the rim toward the centre
  const aim = target.rimCenter.clone();

  const flat = new THREE.Vector3(aim.x - release.x, 0, aim.z - release.z);
  const d = flat.length();
  const dy = aim.y - release.y;
  const isThree = d > COURT.THREE_RADIUS - 0.4;

  // Timing quality from the shot meter (perfect band ~0.72..0.84)
  const perfectCenter = 0.78;
  const timingErr = Math.abs(State.charge - perfectCenter);
  const quality = Math.max(0, 1 - timingErr / 0.4);   // 1 = perfect

  // Defender contest raises difficulty
  const defDist = Math.hypot(defender.pos.x - player.pos.x, defender.pos.z - player.pos.z);
  const contest = THREE.MathUtils.clamp(1 - (defDist - 1.2) / 2.2, 0, 1);

  // Distance difficulty
  const distFactor = THREE.MathUtils.clamp(d / 9, 0.2, 1.4);

  // Launch angle — higher arc for longer shots
  const theta = THREE.MathUtils.degToRad(48 + Math.min(14, d * 1.1));
  const cos = Math.cos(theta), tan = Math.tan(theta);
  const denom = 2 * cos * cos * (d * tan - dy);
  let speed = denom > 0 ? Math.sqrt(Math.abs(9.81 * d * d / denom)) : 7;

  // Error: perfect timing + open = accurate. Errors scale speed & lateral aim.
  const errMag = (1 - quality) * (0.10 + distFactor * 0.05) + contest * 0.05 * distFactor;
  const speedErr = (Math.random() * 2 - 1) * errMag;
  speed *= 1 + speedErr;

  // If charge under-held/over-held, systematic short/long
  speed *= 1 + (State.charge - perfectCenter) * 0.18;

  const dir = flat.clone().normalize();
  // Lateral aim error
  const lateral = (Math.random() * 2 - 1) * errMag * 0.9;
  const perp = new THREE.Vector3(-dir.z, 0, dir.x);
  dir.addScaledVector(perp, lateral).normalize();

  const vel = new THREE.Vector3(
    dir.x * speed * cos,
    speed * Math.sin(theta),
    dir.z * speed * cos
  );

  ball.setHeldPosition(release);
  ball.shoot(vel, new THREE.Vector3(-6, 0, 0), player.pos.clone(), isThree);

  State.phase = 'inflight';
  State.shotTimer = 0;
  State.targetHoop = target;
  player.armRaise = 1;
}

function handleScore(points, hoopIndex, hoop) {
  if (State.phase === 'cpu') return;
  State.scoreHome += points;
  State.possessionScored = true;
  hud.setScore(State.scoreHome, State.scoreAway);
  sfx.swish();
  sfx.horn();
  hud.announceText(points === 3 ? 'THREE! 🔥' : 'BUCKET!', '#ffd060');
  flashNet(hoop);
  // Reset shot clock; give CPU a chance to answer, then back to you.
  State.phase = 'cpu';
  State.cpuTimer = 1.4;
}

function handleBounce(type, speed) {
  if (type === 'floor') sfx.bounce(THREE.MathUtils.clamp(speed / 6, 0.3, 1.4));
  else if (type === 'rim') sfx.rim();
  else if (type === 'board') sfx.rim();
}

function flashNet(hoop) {
  const t0 = performance.now();
  const orig = hoop.rimCenter.y;
  // little net wobble by nudging node positions — handled in animateNet
  hoop._flash = t0;
}

function runCpuPossession(dt) {
  State.cpuTimer -= dt;
  // Move defender toward its offensive spot for flavour
  const cpuTarget = new THREE.Vector3(-8, 0, Math.sin(performance.now() / 400) * 3);
  moveCharacterToward(defender, cpuTarget, dt, 5);
  defender.armRaise = 0;
  defender.update(dt);

  if (State.cpuTimer <= 0) {
    // Resolve CPU possession outcome
    const make = Math.random();
    if (make < 0.44) {
      const three = Math.random() < 0.3;
      const pts = three ? 3 : 2;
      State.scoreAway += pts;
      hud.setScore(State.scoreHome, State.scoreAway);
      hud.announceText('CPU SCORES', '#6fb4ff');
      sfx.swish();
    } else {
      hud.announceText('CPU MISS — YOUR BALL', '#c4d2e8');
    }
    resetToTopOfKey();
  }
}

function moveCharacterToward(ch, target, dt, speed) {
  const dir = new THREE.Vector3(target.x - ch.pos.x, 0, target.z - ch.pos.z);
  const dist = dir.length();
  const tv = dist > 0.1 ? dir.multiplyScalar(speed / dist) : dir.set(0, 0, 0);
  ch.moveTowardVelocity(tv, dt, PLAYER.ACCEL * 0.4);
}

// ---------------------------------------------------------------------------
// Per-frame update
// ---------------------------------------------------------------------------
function updateOffense(dt) {
  // --- Movement relative to camera yaw ---
  const yaw = input.yaw;
  const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const right = new THREE.Vector3(forward.z, 0, -forward.x);
  const move = new THREE.Vector3();
  if (input.isDown('KeyW')) move.add(forward);
  if (input.isDown('KeyS')) move.sub(forward);
  if (input.isDown('KeyD')) move.add(right);
  if (input.isDown('KeyA')) move.sub(right);

  const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
  const maxSpeed = sprint ? PLAYER.SPRINT_SPEED : PLAYER.WALK_SPEED;
  if (move.lengthSq() > 0) move.normalize().multiplyScalar(maxSpeed);

  // Can't move much while charging a shot (set feet)
  if (State.charging) move.multiplyScalar(0.25);
  player.moveTowardVelocity(move, dt, PLAYER.ACCEL);

  // Jump
  if (input.isDown('Space')) player.jump(PLAYER.JUMP_V);

  // Face the basket when charging
  if (State.charging) {
    const target = pickTargetHoop();
    player.facing = Math.atan2(target.rimCenter.x - player.pos.x, target.rimCenter.z - player.pos.z);
  }

  // --- Shot charging ---
  if (State.phase === 'live') {
    if (input.mouseDown && !State.charging) {
      State.charging = true;
      State.charge = 0;
    }
    if (State.charging) {
      State.charge = Math.min(1, State.charge + dt * 0.9);
      hud.showMeter(State.charge);
      player.armRaise = THREE.MathUtils.damp(player.armRaise, 1, 8, dt);
      if (!input.mouseDown) {
        // release!
        State.charging = false;
        hud.hideMeter();
        releaseShot();
      }
    } else {
      player.armRaise = THREE.MathUtils.damp(player.armRaise, 0, 8, dt);
    }
  }

  // --- Dribble (ball follows player while held) ---
  if (ball.held) {
    State.dribblePhase += dt * (6 + player.speed * 1.2);
    const handSide = new THREE.Vector3(Math.sin(player.facing + 0.4), 0, Math.cos(player.facing + 0.4));
    let by;
    if (State.charging || player.armRaise > 0.5) {
      by = PLAYER.HAND_HEIGHT * (0.7 + 0.3 * player.armRaise) + player.y;
    } else {
      const bounce = Math.abs(Math.sin(State.dribblePhase));
      by = BALL.RADIUS + bounce * (1.0 - Math.min(0.5, player.speed * 0.05));
    }
    const bx = player.pos.x + handSide.x * 0.45;
    const bz = player.pos.z + handSide.z * 0.45;
    ball.setHeldPosition(new THREE.Vector3(bx, by, bz));
    if (!State.charging && Math.sin(State.dribblePhase) > 0.96) {
      // bounce sound at the bottom of dribble
    }
  }

  // --- Shot clock ---
  if (State.phase === 'live') {
    State.shotClock -= dt;
    if (State.shotClock <= 0) {
      sfx.whistle();
      hud.announceText('SHOT CLOCK — TURNOVER', '#ff5b47');
      State.phase = 'cpu';
      State.cpuTimer = 1.2;
    }
  }
  hud.setShotClock(Math.max(0, State.shotClock));

  // --- In-flight resolution ---
  if (State.phase === 'inflight') {
    State.shotTimer += dt;
    player.armRaise = THREE.MathUtils.damp(player.armRaise, 0, 5, dt);
    if (!State.possessionScored && (ball.isResting() || State.shotTimer > 6)) {
      // Rebound to you — keep the flow going
      hud.announceText(State.shotTimer > 6 ? '' : 'REBOUND', '#c4d2e8');
      resetToTopOfKey();
    }
  }

  player.update(dt);

  // Defender AI: stay between player and basket, contest
  if (State.phase !== 'cpu') updateDefender(dt);
}

function updateDefender(dt) {
  const target = State.targetHoop || pickTargetHoop();
  // Point between player and the rim, biased toward player
  const mid = new THREE.Vector3(
    THREE.MathUtils.lerp(player.pos.x, target.rimCenter.x, 0.32),
    0,
    THREE.MathUtils.lerp(player.pos.z, target.rimCenter.z, 0.32)
  );
  moveCharacterToward(defender, mid, dt, PLAYER.WALK_SPEED * 0.92);
  defender.facing = Math.atan2(player.pos.x - defender.pos.x, player.pos.z - defender.pos.z);
  // Raise arm to contest when the player is charging & close
  const close = Math.hypot(defender.pos.x - player.pos.x, defender.pos.z - player.pos.z) < 2.2;
  defender.armRaise = THREE.MathUtils.damp(defender.armRaise, (State.charging && close) ? 1 : 0, 6, dt);
  defender.update(dt);
}

// ---------------------------------------------------------------------------
// Camera rigs
// ---------------------------------------------------------------------------
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
function updateCamera(dt) {
  const mode = State.camModes[State.camMode];
  const focus = ball && !ball.held && State.phase === 'inflight'
    ? ball.pos
    : new THREE.Vector3(player.pos.x, 1.2 + player.y, player.pos.z);

  if (mode === 'BROADCAST') {
    const yaw = input.yaw;
    const pitch = input.pitch;
    const dist = 6.5;
    const off = new THREE.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch) + 0.55,
      -Math.cos(yaw) * Math.cos(pitch)
    ).multiplyScalar(dist);
    camPos.set(player.pos.x + off.x, 1.5 + off.y * 2.2 + player.y, player.pos.z + off.z);
    camTarget.copy(focus).add(new THREE.Vector3(0, 0.6, 0));
  } else if (mode === 'SIDELINE') {
    camPos.set(0, 9, COURT.WIDTH / 2 + 7);
    camTarget.copy(focus);
  } else { // ORBIT
    const t = performance.now() / 4000;
    camPos.set(Math.sin(t) * 16, 7, Math.cos(t) * 16);
    camTarget.set(0, 2, 0);
  }

  const lerp = 1 - Math.pow(0.001, dt);
  camera.position.lerp(camPos, mode === 'BROADCAST' ? lerp : 0.05);
  camera.lookAt(camTarget);
}

// Net wobble animation after a make
function animateNets() {
  for (const h of hoops) {
    if (!h._flash) continue;
    const el = (performance.now() - h._flash) / 1000;
    if (el > 0.8) { h._flash = 0; continue; }
    const net = h.net;
    const pos = net.mesh.geometry.attributes.position;
    const base = net.restBasePositions;
    const amp = Math.sin(el * 30) * (1 - el / 0.8) * 0.03;
    for (let i = 1; i < pos.count; i++) {
      pos.array[i * 3 + 1] = base[i * 3 + 1] + amp * Math.sin(i);
    }
    pos.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.033, clock.getDelta());

  if (State.running && player && ball) {
    // Camera mode cycle
    if (input.consumePress('KeyC')) {
      State.camMode = (State.camMode + 1) % State.camModes.length;
      hud.setCamMode(State.camModes[State.camMode]);
    }
    // Manual reset
    if (input.consumePress('KeyE') && State.phase === 'inflight') {
      resetToTopOfKey();
    }

    // Game clock
    State.gameClock -= dt * GAME.CLOCK_SPEED;
    if (State.gameClock <= 0) {
      State.gameClock = GAME.QUARTER_SECONDS;
      State.quarter = State.quarter % 4 + 1;
      hud.setQuarter(State.quarter);
      sfx.horn();
    }
    hud.setClock(State.gameClock);

    if (State.phase === 'cpu') {
      runCpuPossession(dt);
      player.update(dt);
    } else {
      updateOffense(dt);
    }

    ball.update(dt, hoops);
    animateNets();
    updateCamera(dt);
  }

  composer.render();
}
loop();

// ---------------------------------------------------------------------------
// Resize
// ---------------------------------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
