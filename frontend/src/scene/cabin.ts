import * as THREE from 'three';
import type { AssetSpec } from './assetSpec.js';
import { createAmbientBarMaterial, createTrimMaterial } from './materials.js';

/**
 * 舱室装配把手：换配只动 rig 三方法，几何全参数化（BoxGeometry 组合体），
 * 不加载任何外部模型文件。
 *
 * 几何体只按 catalog 已知变体 id 构建（6 个真变体 id），三方法对未知 id
 * 一律 warn + no-op；rig 自身不负责释放——调用方 owns disposal
 * （切场景整场重建时由调用方 dispose renderer 并丢弃引用）。
 */
export interface CabinRig {
  /** 按座椅变体 id 切换（seat-standard / seat-sport…）；未知 id 只告警不抛。 */
  setSeat(id: string): void;
  /** 按内饰变体 id 换内饰面板材质；未知 id 只告警不抛。 */
  setTrim(id: string): void;
  /** 按氛围灯变体 id 切灯条组，colorHex 为主色调；未知 id 只告警不抛。 */
  setAmbient(id: string, colorHex: string): void;
  /** 舱室根节点：外层拿来做包围盒自动取景与整体显隐。 */
  readonly root: THREE.Group;
}

// ---- 布局常量（米量级；舱室内净宽 ~2.8 / 深 ~3.0 / 高 ~1.5）----
const SHELL_WIDTH = 3.0;
const SHELL_DEPTH = 3.2;
const SHELL_HEIGHT = 1.5;

const SEAT_MATERIAL = new THREE.MeshStandardMaterial({
  color: '#3d424b',
  roughness: 0.9,
  metalness: 0.0,
});
const SPORT_SEAT_MATERIAL = new THREE.MeshStandardMaterial({
  color: '#2c3038',
  roughness: 0.6,
  metalness: 0.05,
});
const SPORT_ACCENT_MATERIAL = new THREE.MeshStandardMaterial({
  color: '#c0392b',
  roughness: 0.5,
  metalness: 0.0,
});

function makeBox(
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
}

/** 壳体：地板 + 侧墙 + 后墙 + 顶棚 + 后缘 45° 切角柱（圆角近似）。 */
function buildShell(root: THREE.Group): void {
  const shellMaterial = new THREE.MeshStandardMaterial({
    color: '#c8ccd4',
    roughness: 0.6,
    metalness: 0.05,
  });
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: '#3f444d',
    roughness: 0.85,
    metalness: 0.0,
  });

  const floor = makeBox(SHELL_WIDTH, 0.12, SHELL_DEPTH, floorMaterial);
  floor.position.set(0, -0.06, 0);

  const wallLeft = makeBox(0.1, SHELL_HEIGHT, SHELL_DEPTH, shellMaterial);
  wallLeft.position.set(-1.45, SHELL_HEIGHT / 2, 0);
  const wallRight = wallLeft.clone();
  wallRight.position.x = 1.45;

  const wallRear = makeBox(SHELL_WIDTH, SHELL_HEIGHT, 0.1, shellMaterial);
  wallRear.position.set(0, SHELL_HEIGHT / 2, -1.55);

  const roof = makeBox(SHELL_WIDTH, 0.1, SHELL_DEPTH, shellMaterial);
  roof.position.set(0, SHELL_HEIGHT + 0.05, 0);

  // 圆角近似：后舱两根竖向棱用 45° 旋转小方柱倒角（前缘开放式，不倒角）
  const chamferGeometry = new THREE.BoxGeometry(0.14, SHELL_HEIGHT, 0.14);
  for (const x of [-1.4, 1.4]) {
    const chamfer = new THREE.Mesh(chamferGeometry, shellMaterial);
    chamfer.position.set(x, SHELL_HEIGHT / 2, -1.5);
    chamfer.rotation.y = Math.PI / 4;
    root.add(chamfer);
  }

  root.add(floor, wallLeft, wallRight, wallRear, roof);
}

/** 标准座椅：座垫 + 8° 微倾靠背 + 独立头枕。座椅朝 +z（前舱开口方向）。 */
function buildStandardSeat(): THREE.Group {
  const seat = new THREE.Group();

  const pedestal = makeBox(0.6, 0.28, 0.55, SEAT_MATERIAL);
  pedestal.position.set(0, 0.14, 0.45);

  const cushion = makeBox(0.92, 0.18, 0.78, SEAT_MATERIAL);
  cushion.position.set(0, 0.37, 0.45);

  const backrestPivot = new THREE.Group();
  backrestPivot.position.set(0, 0.42, 0.1); // 靠背在乘坐者背后（-z 侧）
  backrestPivot.rotation.x = -0.14; // 上端向 -z 后仰
  const backrest = makeBox(0.92, 0.95, 0.16, SEAT_MATERIAL);
  backrest.position.y = 0.475;
  const headrest = makeBox(0.46, 0.24, 0.14, SEAT_MATERIAL);
  headrest.position.y = 1.1;
  backrestPivot.add(backrest, headrest);

  seat.add(pedestal, cushion, backrestPivot);
  return seat;
}

/** 运动座椅：坐姿更低 + 一体式头枕 + 躯干/大腿侧向护翼 + 红色饰条。 */
function buildSportSeat(): THREE.Group {
  const seat = new THREE.Group();

  const pedestal = makeBox(0.6, 0.22, 0.55, SPORT_SEAT_MATERIAL);
  pedestal.position.set(0, 0.11, 0.45);

  const cushion = makeBox(0.92, 0.15, 0.72, SPORT_SEAT_MATERIAL);
  cushion.position.set(0, 0.295, 0.45);
  const thighBolsterGeometry = new THREE.BoxGeometry(0.12, 0.1, 0.72);
  const bolsterLeft = new THREE.Mesh(thighBolsterGeometry, SPORT_SEAT_MATERIAL);
  bolsterLeft.position.set(-0.47, 0.345, 0.45);
  const bolsterRight = new THREE.Mesh(thighBolsterGeometry, SPORT_SEAT_MATERIAL);
  bolsterRight.position.set(0.47, 0.345, 0.45);

  const backrestPivot = new THREE.Group();
  backrestPivot.position.set(0, 0.36, 0.12);
  backrestPivot.rotation.x = -0.06; // 更立直的包裹姿态
  const backrest = makeBox(0.88, 0.95, 0.18, SPORT_SEAT_MATERIAL);
  backrest.position.y = 0.475;
  const torsoBolsterGeometry = new THREE.BoxGeometry(0.14, 0.7, 0.24);
  const torsoLeft = new THREE.Mesh(torsoBolsterGeometry, SPORT_SEAT_MATERIAL);
  torsoLeft.position.set(-0.44, 0.6, 0);
  const torsoRight = new THREE.Mesh(torsoBolsterGeometry, SPORT_SEAT_MATERIAL);
  torsoRight.position.set(0.44, 0.6, 0);
  const headrest = makeBox(0.4, 0.26, 0.16, SPORT_SEAT_MATERIAL);
  headrest.position.y = 1.05;
  const accentStrip = makeBox(0.6, 0.03, 0.02, SPORT_ACCENT_MATERIAL);
  accentStrip.position.set(0, 0.85, 0.1); // 靠背正面（朝舱内 +z 面）装饰条
  backrestPivot.add(backrest, torsoLeft, torsoRight, headrest, accentStrip);

  seat.add(pedestal, cushion, bolsterLeft, bolsterRight, backrestPivot);
  return seat;
}

/** 内饰面板清单：两侧下墙板 + 后墙板 + 前控制台，材质随 trim 变体切换。 */
function buildTrimPanels(initialMaterial: THREE.Material): {
  group: THREE.Group;
  panels: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const panels: THREE.Mesh[] = [];

  const panelGeometrySide = new THREE.BoxGeometry(0.05, 0.6, 1.6);
  for (const x of [-1.37, 1.37]) {
    const panel = new THREE.Mesh(panelGeometrySide, initialMaterial);
    panel.position.set(x, 0.35, 0.2);
    panels.push(panel);
    group.add(panel);
  }

  const rearPanel = makeBox(1.6, 0.7, 0.05, initialMaterial);
  rearPanel.position.set(0, 0.45, -1.47);
  panels.push(rearPanel);
  group.add(rearPanel);

  const consolePanel = makeBox(0.85, 0.35, 0.5, initialMaterial);
  consolePanel.position.set(0, 0.175, 1.0); // 仪表台：座椅前方，靠近前舱开口
  panels.push(consolePanel);
  group.add(consolePanel);

  return { group, panels };
}

interface AmbientStripSet {
  singleGroup: THREE.Group;
  singleMaterial: THREE.MeshBasicMaterial;
  rgbGroup: THREE.Group;
  rgbSegmentMaterials: THREE.MeshBasicMaterial[];
  rgbAccentMaterials: THREE.MeshBasicMaterial[];
}

/** 氛围灯条：单色 = 一体长条 ×3（双侧+后墙）；RGB = 每条切 3 彩段 + 脚部双色饰条。 */
function buildAmbientStrips(): AmbientStripSet {
  const stripGeometrySide = new THREE.BoxGeometry(0.07, 0.06, 2.35);
  const stripGeometryRear = new THREE.BoxGeometry(2.5, 0.06, 0.07);

  const singleGroup = new THREE.Group();
  const singleMaterial = createAmbientBarMaterial('#ffb457');
  for (const x of [-1.36, 1.36]) {
    const strip = new THREE.Mesh(stripGeometrySide, singleMaterial);
    strip.position.set(x, 1.44, -0.175);
    singleGroup.add(strip);
  }
  const singleRear = new THREE.Mesh(stripGeometryRear, singleMaterial);
  singleRear.position.set(0, 1.44, -1.44);
  singleGroup.add(singleRear);

  const rgbGroup = new THREE.Group();
  const rgbSegmentMaterials: THREE.MeshBasicMaterial[] = [];
  // 每根长条切 3 段：段心 = 条起点 + (i + 0.5) * 段长
  const SEGMENTS_PER_RUN = 3;
  const sideRunLength = 2.35;
  const sideRunStartZ = -1.35; // 侧条沿 z 起点
  const sideSegmentLength = sideRunLength / SEGMENTS_PER_RUN;
  const segmentGeometry = new THREE.BoxGeometry(0.07, 0.06, sideSegmentLength);
  for (const x of [-1.36, 1.36]) {
    for (let i = 0; i < SEGMENTS_PER_RUN; i += 1) {
      const material = createAmbientBarMaterial('#ffffff');
      rgbSegmentMaterials.push(material);
      const segment = new THREE.Mesh(segmentGeometry, material);
      segment.position.set(
        x,
        1.44,
        sideRunStartZ + (i + 0.5) * sideSegmentLength,
      );
      rgbGroup.add(segment);
    }
  }
  const rearRunLength = 2.5;
  const rearSegmentLength = rearRunLength / SEGMENTS_PER_RUN;
  for (let i = 0; i < SEGMENTS_PER_RUN; i += 1) {
    const material = createAmbientBarMaterial('#ffffff');
    rgbSegmentMaterials.push(material);
    const segment = new THREE.Mesh(new THREE.BoxGeometry(rearSegmentLength, 0.06, 0.07), material);
    segment.position.set(
      -rearRunLength / 2 + (i + 0.5) * rearSegmentLength,
      1.44,
      -1.44,
    );
    rgbGroup.add(segment);
  }
  // 脚部饰条：colorHex 参数在此生效，主段则走变体色板
  const rgbAccentMaterials: THREE.MeshBasicMaterial[] = [];
  const accentGeometry = new THREE.BoxGeometry(0.07, 0.04, 0.5);
  for (const x of [-1.36, 1.36]) {
    const material = createAmbientBarMaterial('#ffb457');
    rgbAccentMaterials.push(material);
    const accent = new THREE.Mesh(accentGeometry, material);
    accent.position.set(x, 0.06, 1.0);
    rgbGroup.add(accent);
  }

  return { singleGroup, singleMaterial, rgbGroup, rgbSegmentMaterials, rgbAccentMaterials };
}

/**
 * 全参数化舱室：壳体/座椅/内饰/灯条全部 BoxGeometry 组合体，挂到 scene。
 * 初始状态取 assetSpec 各清单首项（缺清单保持上次状态）。
 */
export function buildCabin(scene: THREE.Scene, assetSpec: AssetSpec): CabinRig {
  const root = new THREE.Group();
  root.name = 'cabin';
  scene.add(root);

  buildShell(root);

  const seatStandard = buildStandardSeat();
  const seatSport = buildSportSeat();
  seatStandard.name = 'seat-standard';
  seatSport.name = 'seat-sport';
  seatSport.visible = false;
  root.add(seatStandard, seatSport);

  const fabricMaterial = createTrimMaterial('trim-fabric');
  const leatherMaterial = createTrimMaterial('trim-leather');
  const { group: trimGroup, panels: trimPanels } = buildTrimPanels(fabricMaterial);
  root.add(trimGroup);

  const strips = buildAmbientStrips();
  strips.rgbGroup.visible = false;
  root.add(strips.singleGroup, strips.rgbGroup);

  // 变体色板按 id 存档：setAmbient('…-rgb') 时彩段从色板取色
  const ambientColorsById = new Map<string, string[]>();
  for (const variant of assetSpec.ambientLights) {
    ambientColorsById.set(variant.id, variant.colors);
  }

  const seatById: Record<string, THREE.Group> = {
    'seat-standard': seatStandard,
    'seat-sport': seatSport,
  };
  let currentSeat: THREE.Group = seatStandard;
  let currentTrimMaterial: THREE.Material = fabricMaterial;

  const applyTrim = (): void => {
    for (const panel of trimPanels) {
      panel.material = currentTrimMaterial;
    }
  };

  const applyAmbient = (id: string, colorHex: string): void => {
    if (id === 'ambient-single') {
      strips.singleGroup.visible = true;
      strips.rgbGroup.visible = false;
      strips.singleMaterial.color.set(colorHex);
      return;
    }
    // RGB：主段循环变体色板（colorHex 顶掉第一段便于即时预览所选主色），
    // 脚部饰条一律 colorHex。
    const palette = ambientColorsById.get(id) ?? [];
    strips.singleGroup.visible = false;
    strips.rgbGroup.visible = true;
    strips.rgbSegmentMaterials.forEach((material, index) => {
      const paletteColor = palette[index % Math.max(palette.length, 1)];
      material.color.set(index === 0 ? colorHex : (paletteColor ?? colorHex));
    });
    for (const material of strips.rgbAccentMaterials) {
      material.color.set(colorHex);
    }
  };

  const rig: CabinRig = {
    setSeat(id: string): void {
      const target = seatById[id];
      if (target === undefined) {
        console.warn(`[cabin] unknown seat id: ${id}`);
        return;
      }
      currentSeat.visible = false;
      target.visible = true;
      currentSeat = target;
    },
    setTrim(id: string): void {
      const target = id === 'trim-fabric' ? fabricMaterial : id === 'trim-leather' ? leatherMaterial : undefined;
      if (target === undefined) {
        console.warn(`[cabin] unknown trim id: ${id}`);
        return;
      }
      currentTrimMaterial = target;
      applyTrim();
    },
    setAmbient(id: string, colorHex: string): void {
      if (id !== 'ambient-single' && id !== 'ambient-rgb') {
        console.warn(`[cabin] unknown ambient id: ${id}`);
        return;
      }
      applyAmbient(id, colorHex);
    },
    root,
  };

  // 初始配置：catalog 各清单首项（清单空则维持构建时默认）
  const defaultSeat = assetSpec.seats[0];
  if (defaultSeat !== undefined) {
    rig.setSeat(defaultSeat.id);
  }
  const defaultTrim = assetSpec.trims[0];
  if (defaultTrim !== undefined) {
    rig.setTrim(defaultTrim.id);
  } else {
    applyTrim();
  }
  const defaultAmbient = assetSpec.ambientLights[0];
  if (defaultAmbient !== undefined) {
    const firstColor = defaultAmbient.colors[0] ?? '#ffffff';
    rig.setAmbient(defaultAmbient.id, firstColor);
  }

  return rig;
}
