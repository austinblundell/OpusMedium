# 🏀 COURTSIDE — 3D NBA Basketball

A realistic, AAA-styled 3D basketball game that runs entirely in the browser.
Built with [Three.js](https://threejs.org/) — no build step, no server, no
external asset downloads. Everything (court, arena, players, ball, textures,
sound) is generated procedurally.

![Courtside](./assets/preview.png)

## ▶️ Play

Because the game uses ES modules, it must be served over HTTP (opening
`index.html` via `file://` will not work due to browser module/CORS rules).

```bash
# From the repo root, start any static server:
python3 -m http.server 8000
#   …or:  npx serve .

# then open:
http://localhost:8000
```

Click **ENTER THE ARENA**, then click the court once to lock the mouse.

## 🎮 Controls

| Input | Action |
| ----- | ------ |
| `W A S D` | Move (relative to camera) |
| `Mouse` | Aim / rotate camera |
| **Hold `LMB`** | Charge shot — release to shoot |
| `Space` | Jump |
| `Shift` | Sprint |
| `E` | Grab / reset the ball after a shot |
| `C` | Cycle camera (Broadcast → Sideline → Orbit) |

### Shooting

Hold the left mouse button to fill the **shot-power meter**. Release inside the
green "perfect release" band for the most accurate shot. Distance, a defender's
contest, and your release timing all affect whether the ball drops. Shots from
behind the arc are worth **3**, everything else **2**.

## ✨ Features

- **Regulation NBA court** — real dimensions (94' × 50'), painted lane,
  free-throw circles, three-point arc with corner straights, restricted area,
  center circle — all painted procedurally onto the hardwood.
- **Full physics** — gravity, air drag, and proper collision response off the
  floor, rim (modelled as a torus), and backboard, with a working scoring test
  through the hoop.
- **Articulated players** — procedurally animated humanoids with run cycles,
  jump tuck, and shooting/contest poses. You vs. a CPU defender.
- **Arena atmosphere** — tiered stands packed with an instanced crowd,
  jumbotron, dramatic spotlights, soft shadows, and bloom post-processing.
- **Live game** — quarter clock, 24-second shot clock, scoreboard, CPU that
  answers your baskets, plus procedural WebAudio sound (dribble, rim, swish,
  buzzer, whistle).

## 🗂️ Project structure

```
index.html          Entry point, import map, HUD markup
styles.css          HUD / menu styling
vendor/             Vendored Three.js build + postprocessing addons (self-contained)
src/
  main.js           Bootstrap, game loop, state machine, camera rigs
  config.js         All tunable constants + real NBA dimensions
  scene.js          Renderer, lights, bloom composer
  arena.js          Court floor, stands, crowd, jumbotron
  hoop.js           Backboard, rim, net, stanchion (+ physics data)
  ball.js           Basketball mesh & physics (collisions, scoring)
  character.js      Humanoid builder + movement/animation controller
  textures.js       Procedural court & basketball textures
  input.js          Keyboard + pointer-lock mouse input
  hud.js            Scoreboard / clock / shot-meter bindings
  audio.js          Procedural sound effects
```

## 🛠️ Tech

Pure client-side JavaScript + Three.js r160 (vendored locally under `vendor/`,
so the game works with no network access). Rendering uses `ACESFilmic` tone
mapping, PCF soft shadows, and an `UnrealBloomPass` for glow.
