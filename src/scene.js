import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0e18);
  scene.fog = new THREE.Fog(0x0a0e18, 40, 95);
  return scene;
}

export function createCamera() {
  const cam = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / window.innerHeight,
    0.1,
    300
  );
  cam.position.set(0, 8, 16);
  return cam;
}

export function addLights(scene) {
  // Soft arena ambient
  const hemi = new THREE.HemisphereLight(0xbcd0ff, 0x2a2018, 0.38);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xffffff, 0.12);
  scene.add(ambient);

  // Key "jumbotron" light casting court shadows
  const key = new THREE.DirectionalLight(0xfff4e0, 1.05);
  key.position.set(6, 26, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 70;
  const d = 22;
  key.shadow.camera.left = -d;
  key.shadow.camera.right = d;
  key.shadow.camera.top = d;
  key.shadow.camera.bottom = -d;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  // Fill from opposite side
  const fill = new THREE.DirectionalLight(0xdce8ff, 0.35);
  fill.position.set(-12, 18, -8);
  scene.add(fill);

  // Warm rim spotlights over each hoop for drama
  [-1, 1].forEach((s) => {
    const spot = new THREE.SpotLight(0xffe6bf, 42, 40, Math.PI / 5.5, 0.7, 1.7);
    spot.position.set(s * 8, 14, 0);
    const target = new THREE.Object3D();
    target.position.set(s * 12.75, 3, 0);
    scene.add(target);
    spot.target = target;
    scene.add(spot);
  });

  return { key };
}

export function createComposer(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.26,   // strength
    0.6,    // radius
    0.92    // threshold
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return composer;
}
