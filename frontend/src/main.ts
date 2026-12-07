import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRenderer } from './render/rendererFactory.js';
import { DEFAULT_CATALOG_DOCUMENT, toAssetSpec } from './scene/assetSpec.js';
import { buildCabin } from './scene/cabin.js';

// ---- 挂载点（显式判空，不用非空断言）----
const app = document.querySelector<HTMLDivElement>('#app');
if (app === null) {
  throw new Error('初始化失败：index.html 缺少 #app 挂载点');
}

// ---- 渲染器（唯一创建口：rendererFactory 接缝，WebGPU 双轨回填只动那一个文件）----
const canvas = document.createElement('canvas');
app.appendChild(canvas);
const renderer = createRenderer(canvas);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

// ---- 场景与相机 ----
const scene = new THREE.Scene();
scene.background = new THREE.Color('#14141f');

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);

// ---- 灯光：环境光打底 + 平行光主灯 + 冷色补光，PBR 材质才立得起来 ----
scene.add(new THREE.AmbientLight('#ffffff', 0.55));
const keyLight = new THREE.DirectionalLight('#fff4e6', 1.4);
keyLight.position.set(2.5, 4.5, 2.0);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight('#a8c4ff', 0.35);
fillLight.position.set(-3.0, 2.5, -1.5);
scene.add(fillLight);

// ---- 舱室资产：本任务接静态默认 catalog（与 backend/data/catalog.json 一致）；
// Task 7 换成真 fetch('/api/catalog')，场景与报价同一份目录数据 ----
const assetSpec = toAssetSpec(DEFAULT_CATALOG_DOCUMENT);
const rig = buildCabin(scene, assetSpec);

// ---- ch7 自动取景：包围盒定目标点，相机从前舱开口方向斜上 45° 望进舱内 ----
const bbox = new THREE.Box3().setFromObject(rig.root);
const center = bbox.getCenter(new THREE.Vector3());
const size = bbox.getSize(new THREE.Vector3());
const maxDim = Math.max(size.x, size.y, size.z);
const distance = maxDim * 1.35;
camera.position.set(
  center.x + distance * 0.55,
  center.y + distance * 0.45,
  center.z + distance * 0.85,
);
camera.lookAt(center);

// ---- OrbitControls：左键旋转 / 右键平移 / 滚轮缩放，阻尼让手感不生硬 ----
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(center);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxDistance = maxDim * 4;
controls.minDistance = maxDim * 0.4;
controls.update();

// ---- resize 回路 ----
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---- requestAnimationFrame 渲染循环：damping 需要每帧 controls.update ----
function tick(): void {
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
