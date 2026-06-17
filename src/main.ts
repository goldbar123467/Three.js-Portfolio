import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { AfterimagePass } from "three/examples/jsm/postprocessing/AfterimagePass.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { FilmPass } from "three/examples/jsm/postprocessing/FilmPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { VignetteShader } from "three/examples/jsm/shaders/VignetteShader.js";
import { createPhysicsPreview } from "./physics/preview";
import { createGrassField } from "./render/objects/grassField";
import { createSkyDome } from "./render/objects/skyDome";
import { createStudioController } from "./studio/controller";
import {
  type StudioPresetName,
  type StudioSettings,
  buildUniformSnapshot,
} from "./studio/settings";
import "./style.css";
import { createStudioPanel } from "./ui/studioPanel";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("Missing #app root.");
}

const shell = document.createElement("main");
shell.className = "studio-shell";
app.append(shell);

const scene = new THREE.Scene();
const fieldFog = new THREE.FogExp2("#46614f", 0.034);
scene.fog = fieldFog;

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 180);
camera.position.set(4.4, 2.4, 5.2);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.domElement.className = "scene-canvas";
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
shell.append(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.62, 0);
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 2.6;
controls.maxDistance = 12;
controls.update();

const sky = createSkyDome();
scene.add(sky.mesh);

const grass = createGrassField();
scene.add(grass.mesh);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(9.4, 96),
  new THREE.MeshStandardMaterial({
    color: "#223c2b",
    roughness: 0.96,
    metalness: 0,
  }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.018;
scene.add(ground);

const hemisphereLight = new THREE.HemisphereLight("#c7e7ff", "#243221", 1.2);
scene.add(hemisphereLight);

const sunLight = new THREE.DirectionalLight("#fff3c8", 3.2);
sunLight.position.set(4, 6, 2);
scene.add(sunLight);

const physicsPreview = createPhysicsPreview();
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(0.18, 32, 16),
  new THREE.MeshStandardMaterial({
    color: "#f1d46d",
    emissive: "#4c2f0a",
    emissiveIntensity: 0.25,
    roughness: 0.32,
    metalness: 0.08,
  }),
);
scene.add(orb);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.28,
  0.42,
  0.64,
);
composer.addPass(bloomPass);
const afterimagePass = new AfterimagePass(0.84);
composer.addPass(afterimagePass);
const filmPass = new FilmPass(0.08, false);
composer.addPass(filmPass);
const vignettePass = new ShaderPass(VignetteShader);
composer.addPass(vignettePass);
const fxaaPass = new ShaderPass(FXAAShader);
composer.addPass(fxaaPass);
composer.addPass(new OutputPass());

const studio = createStudioController();
const panel = createStudioPanel({
  root: shell,
  initialSettings: studio.getSettings(),
  onSettingsChange: (settings) => studio.setSettings(settings),
  onPreset: (preset) => studio.applyPreset(preset),
  onReset: () => studio.reset(),
  onExport: () => studio.exportSettings(),
  onPhysicsReset: () => physicsPreview.reset(),
});

studio.subscribe((settings) => {
  applyStudioSettings(settings);
  panel.sync(settings);
});
applyStudioSettings(studio.getSettings());

window.shaderStudio = {
  getSettings: () => studio.getSettings(),
  setSettings: (settings: Partial<StudioSettings>) => studio.setSettings(settings),
  applyPreset: (name: StudioPresetName) => studio.applyPreset(name),
  reset: () => studio.reset(),
  exportSettings: () => studio.exportSettings(),
  resetPhysics: () => physicsPreview.reset(),
};

const chip = document.createElement("div");
chip.className = "scene-chip";
chip.innerHTML = '<span class="status-dot"></span><span>Live shader uniforms and cannon-es physics preview</span>';
shell.append(chip);

const clock = new THREE.Clock();

renderer.domElement.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  chip.lastElementChild!.textContent = "WebGL context lost";
});

renderer.setAnimationLoop(() => {
  const deltaSeconds = Math.min(clock.getDelta(), 0.05);
  const elapsedSeconds = clock.elapsedTime;

  grass.material.uniforms.uTime.value = elapsedSeconds;
  sky.material.uniforms.uTime.value = elapsedSeconds;
  physicsPreview.step(deltaSeconds);
  orb.position.copy(physicsPreview.sphereBody.position);
  orb.quaternion.copy(physicsPreview.sphereBody.quaternion);

  controls.update();
  composer.render();
});

window.addEventListener("resize", resize);

function resize(): void {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  composer.setSize(width, height);
  bloomPass.setSize(width, height);
  afterimagePass.setSize(width, height);
  fxaaPass.material.uniforms.resolution.value.set(1 / width, 1 / height);
}

function applyStudioSettings(settings: StudioSettings): void {
  const snapshot = buildUniformSnapshot(settings);
  const sunDirection = getSunDirection(snapshot.sunElevationRadians, snapshot.sunAzimuthRadians);

  grass.material.uniforms.uGrassHeight.value = snapshot.grassHeight;
  grass.material.uniforms.uWindStrength.value = snapshot.windStrength;
  grass.material.uniforms.uWindSpeed.value = snapshot.windSpeed;
  grass.material.uniforms.uSunDirection.value.copy(sunDirection);

  sky.material.uniforms.uSunDirection.value.copy(sunDirection);
  sky.material.uniforms.uTurbidity.value = snapshot.skyTurbidity;
  sky.material.uniforms.uExposure.value = snapshot.exposure;
  sky.material.uniforms.uCloudCoverage.value = snapshot.cloudCoverage;
  sky.material.uniforms.uCloudDensity.value = snapshot.cloudDensity;
  sky.material.uniforms.uCloudSpeed.value = snapshot.cloudSpeed;
  sky.material.uniforms.uCloudScale.value = snapshot.cloudScale;

  bloomPass.strength = snapshot.bloomStrength;
  bloomPass.radius = snapshot.bloomRadius;
  bloomPass.threshold = snapshot.bloomThreshold;
  (filmPass.uniforms as Record<string, THREE.IUniform>).intensity.value = snapshot.filmIntensity;
  vignettePass.material.uniforms.darkness.value = snapshot.vignetteDarkness;
  vignettePass.material.uniforms.offset.value = snapshot.vignetteOffset;
  afterimagePass.uniforms.damp.value = snapshot.afterimageDamp;
  fxaaPass.material.uniforms.resolution.value.set(1 / window.innerWidth, 1 / window.innerHeight);

  sunLight.position.copy(sunDirection).multiplyScalar(12);
  sunLight.color.set(sunDirection.y < 0.22 ? "#ffb26a" : "#fff2c4");
  sunLight.intensity = THREE.MathUtils.lerp(1.8, 6.2, sunDirection.y);
  hemisphereLight.color.set(sunDirection.y < 0.22 ? "#9fc8ff" : "#c7e7ff");
  hemisphereLight.groundColor.set(sunDirection.y < 0.22 ? "#442c22" : "#243221");
  hemisphereLight.intensity = THREE.MathUtils.lerp(0.72, 1.55, sunDirection.y);
  fieldFog.density = THREE.MathUtils.lerp(0.038, 0.022, sunDirection.y);
  fieldFog.color.set(sunDirection.y < 0.22 ? "#76513e" : "#4d6656");
}

function getSunDirection(elevationRadians: number, azimuthRadians: number): THREE.Vector3 {
  const groundRadius = Math.cos(elevationRadians);

  return new THREE.Vector3(
    Math.sin(azimuthRadians) * groundRadius,
    Math.sin(elevationRadians),
    Math.cos(azimuthRadians) * groundRadius,
  ).normalize();
}
