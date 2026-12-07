import * as THREE from 'three';

/**
 * 内饰 PBR 参数集——织物/真皮两套 MeshStandardMaterial 参数常量。
 * 参数是视觉基调，不承载业务语义：id → 参数的映射只认 catalog 里的 trim id。
 */
export interface TrimMaterialParams {
  /** 基色（sRGB 十六进制） */
  color: string;
  /** 粗糙度：织物吸光发哑，真皮略带漆面反射 */
  roughness: number;
  /** 金属度：内饰均近零，皮革留极低值模拟鞣制光泽 */
  metalness: number;
}

export const TRIM_MATERIAL_PARAMS: Readonly<Record<string, TrimMaterialParams>> = {
  'trim-fabric': { color: '#8d939e', roughness: 0.95, metalness: 0.0 },
  'trim-leather': { color: '#6b3f2a', roughness: 0.55, metalness: 0.08 },
};

/** 按 trim id 造一套内饰材质；未登记的 id 走中性兜底灰（调用方仍应拦未知 id）。 */
export function createTrimMaterial(trimId: string): THREE.MeshStandardMaterial {
  const params = TRIM_MATERIAL_PARAMS[trimId] ?? { color: '#808080', roughness: 0.8, metalness: 0.0 };
  return new THREE.MeshStandardMaterial({
    color: params.color,
    roughness: params.roughness,
    metalness: params.metalness,
  });
}

/**
 * 氛围灯条材质：MeshBasicMaterial 不受光照，自带「自发光」观感；
 * 关闭 toneMapping 映射让色值直出，RGB 彩段才不会被压灰。
 */
export function createAmbientBarMaterial(colorHex: string): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color: colorHex });
  material.toneMapped = false;
  return material;
}
