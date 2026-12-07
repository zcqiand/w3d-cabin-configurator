import * as THREE from 'three';

// ch1 最小可跑场景：canvas + 场景 + 一盏灯 + 一个 mesh + resize 回路。
// 场景三件套：scene 装内容、camera 定视角、renderer 画到屏幕。
// 选 WebGLRenderer：three 0.187.0 上最稳的主路线；WebGPU 双轨回填点在
// src/render/rendererFactory.ts 接缝（Task 5 落地），届时只动那个文件。
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a1a2e');

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
camera.position.set(3, 2.5, 3);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector<HTMLDivElement>('#app')!.appendChild(renderer.domElement);

// MeshStandardMaterial 依赖光照显形：单盏平行光（keyLight）即可
// 拉开明暗面，立方体有体积感。
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#4a9eda' }),
);
scene.add(cube);

const keyLight = new THREE.DirectionalLight('#ffffff', 1.2);
keyLight.position.set(3, 5, 2);
scene.add(keyLight);

renderer.setAnimationLoop((timeMs) => {
  // 用时钟秒数而非帧差算转速：帧率波动不会改变旋转快慢
  const t = timeMs / 1000;
  cube.rotation.y = t * 0.6;
  cube.rotation.x = t * 0.6 * 0.5;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
