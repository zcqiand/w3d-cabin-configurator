import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRenderer } from './render/rendererFactory.js';
import { toAssetSpec } from './scene/assetSpec.js';
import { buildCabin, type CabinRig } from './scene/cabin.js';
import { QuoteError, fetchCatalog } from './config/quoteClient.js';
import { createConfigStore } from './config/store.js';
import type { CatalogDocument } from './scene/assetSpec.js';
import { createPanel } from './ui/panel.js';
import { createPriceView, type PriceView } from './ui/priceView.js';

// ---- 挂载点（显式判空，不用非空断言；起别名钉死非空型供函数体使用）----
const appOrNull = document.querySelector<HTMLDivElement>('#app');
if (appOrNull === null) {
  throw new Error('初始化失败：index.html 缺少 #app 挂载点');
}
const app: HTMLDivElement = appOrNull;

// ---- 重入状态：失败重试会整场重建，先回收上一场的渲染资源与循环 ----
let activeRenderer: THREE.WebGLRenderer | null = null;
let activePriceView: PriceView | null = null;
let frameHandle = 0;
let onResize: (() => void) | null = null;
let starting = false; // in-flight 守卫：双击「重试」不会并发跑第二个 start()

function teardownPreviousScene(): void {
  if (activePriceView !== null) {
    activePriceView.dispose(); // 清旧报价防抖定时器 + abort 在途请求，防渲染到已分离节点
    activePriceView = null;
  }
  if (frameHandle !== 0) {
    cancelAnimationFrame(frameHandle);
    frameHandle = 0;
  }
  if (onResize !== null) {
    window.removeEventListener('resize', onResize);
    onResize = null;
  }
  if (activeRenderer !== null) {
    activeRenderer.dispose();
    activeRenderer.forceContextLoss(); // 整场丢弃：显式释放 WebGL 上下文防句柄累积
    activeRenderer = null;
  }
}

function fatalMessage(err: unknown): string {
  if (err instanceof QuoteError) {
    // 5xx（含 vite proxy 断链 502）与 NETWORK 同话术：服务侧问题
    const serviceDown = err.code === 'NETWORK' || /^HTTP_5\d\d$/.test(err.code);
    return serviceDown ? '服务暂不可用，请稍后重试' : err.message;
  }
  return '加载失败，请检查网络后重试';
}

/** 全页错误态：catalog 拉取失败时整页降级，「重试」重新走完整启动流。 */
function showFatalError(message: string): void {
  teardownPreviousScene();
  app.innerHTML = '';
  const overlay = document.createElement('div');
  overlay.className = 'fatal-error';
  const text = document.createElement('p');
  text.className = 'fatal-error-text';
  text.textContent = message;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'fatal-error-retry';
  retry.textContent = '重试';
  retry.addEventListener('click', () => {
    void start().catch(logFatal);
  });
  overlay.append(text, retry);
  app.appendChild(overlay);
}

async function start(): Promise<void> {
  if (starting) return; // 上一场启动流仍在挂起（如 fetchCatalog 在途）：本次点击忽略
  starting = true;
  try {
    await bootOnce();
  } finally {
    starting = false;
  }
}

async function bootOnce(): Promise<void> {
  teardownPreviousScene();
  app.innerHTML = '';

  // ---- 拉真 catalog：失败即全页错误态（唯一数据源，不落本地兜底形状）----
  let catalog: CatalogDocument;
  try {
    catalog = await fetchCatalog();
  } catch (err) {
    showFatalError(fatalMessage(err));
    return;
  }

  // ---- 挂场景：createRenderer（WebGL 被禁等）/catalog 派生链路任何异常都不许静默白屏，
  //      全部收口到全页错误态（showFatalError 自带 teardown 回收半建好的场景）----
  try {
    mountScene(catalog);
  } catch (err) {
    showFatalError(fatalMessage(err));
  }
}

function mountScene(catalog: CatalogDocument): void {
  // ---- 渲染器（唯一创建口：rendererFactory 接缝，WebGPU 双轨回填只动那一个文件）----
  const canvas = document.createElement('canvas');
  app.appendChild(canvas);
  const renderer = createRenderer(canvas);
  activeRenderer = renderer;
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

  // ---- 舱室资产：真 catalog 单一数据源，场景与报价同一份目录数据 ----
  const assetSpec = toAssetSpec(catalog);
  const rig: CabinRig = buildCabin(scene, assetSpec);

  // ---- 配置状态机：面板选择 → 场景换配 + 防抖报价，单一 onChange 驱动 ----
  const store = createConfigStore(catalog);
  let ambientColorIndex = 0; // RGB 换色循环游标（选择变化时归零）

  function applyAmbientOfSelection(): void {
    const selection = store.getSelection();
    const option = catalog.groups.ambientLights.find((o) => o.id === selection.ambientLightId);
    const color = option?.colors[ambientColorIndex] ?? option?.colors[0] ?? '#ffffff';
    rig.setAmbient(selection.ambientLightId, color);
  }

  store.onChange(() => {
    const selection = store.getSelection();
    rig.setSeat(selection.seatId);
    rig.setTrim(selection.trimId);
    ambientColorIndex = 0;
    applyAmbientOfSelection();
    priceView.scheduleQuote(selection); // 报价只依赖三档 id，300ms 防抖合并连点
  });

  // ---- 面板 + 报价区 ----
  const panel = document.createElement('aside');
  panel.className = 'panel';
  const priceHost = document.createElement('div');
  priceHost.className = 'panel-price';
  const groupsHost = document.createElement('div');
  groupsHost.className = 'panel-groups';
  panel.append(priceHost, groupsHost);
  app.appendChild(panel);

  const priceView = createPriceView(priceHost);
  activePriceView = priceView; // 登记进模块态：下一场 teardown 时统一 dispose
  createPanel(groupsHost, catalog, store, {
    // disabled 按钮在面板层已拦下，这里只会收到合法选择；'incompatible'/'unknown' 静默忽略
    onSelect: (group, id) => {
      store.select(group, id);
    },
    // 换色只动场景色调，不改选择与报价，不触发 quote
    onCycleAmbient: () => {
      const selection = store.getSelection();
      const option = catalog.groups.ambientLights.find((o) => o.id === selection.ambientLightId);
      const palette = option?.colors ?? [];
      if (palette.length < 2) return;
      ambientColorIndex = (ambientColorIndex + 1) % palette.length;
      applyAmbientOfSelection();
    },
  });

  // 初始即同步一次场景与报价（面板/store 初值 = 各组第一项）
  const initial = store.getSelection();
  rig.setSeat(initial.seatId);
  rig.setTrim(initial.trimId);
  applyAmbientOfSelection();
  priceView.scheduleQuote(initial);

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

  // ---- resize 回路（重入时先摘旧监听）----
  onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  // ---- requestAnimationFrame 渲染循环：damping 需要每帧 controls.update ----
  function tick(): void {
    controls.update();
    renderer.render(scene, camera);
    frameHandle = requestAnimationFrame(tick);
  }
  frameHandle = requestAnimationFrame(tick);
}

/** start() 理论上不再 reject（bootOnce 已全程收口）；此处兜底防未处理 rejection。 */
function logFatal(err: unknown): void {
  console.error('start() 异常：', err);
}

void start().catch(logFatal);
