export type UnionMode = 'conector' | 'auto-juntar' | 'sin-union';

export type SupportMode = 'abajo' | 'atras' | 'ninguno';

import type { FontCategory } from './fontsDatabase';

export interface FontOption {
  id: string;
  name: string;
  family: string;
  category: FontCategory | 'custom';
  label: string;
  urls: string[];
  isCustom?: boolean;
}

export interface TopperParams {
  texto: string;
  anchoTotalMm: number;
  grosorTopperMm: number;
  espaciadoLetrasMm: number;
  unionModo: UnionMode;
  alturaConectorMm: number;
  soporteModo: SupportMode;
  largoSoporteMm: number;
  cantidadSoportes: number; // 0 = auto
  profundidadAtrasMm: number; // default 30 mm (width/height fixed 3x3mm)
  cantidadSoportesAtras: number; // default 2
  fondoActivo: boolean;
  fondoOffsetMm: number; // default 3.0 mm
  grosorFondoMm: number; // default 2.0 mm
}

export interface TopperMetrics {
  anchoMm: number;
  altoTextoMm: number;
  altoTotalMm: number;
  grosorTotalMm: number;
  islasCount: number;
  missingChars: string[];
  triangleCount: number;
}

export interface TopperBuildResult {
  /** Text geometry oriented upright in Three.js viewer */
  viewerTextGeometry: THREE.BufferGeometry;
  /** Background geometry oriented upright in viewer (null when fondoActivo is false) */
  viewerBaseGeometry: THREE.BufferGeometry | null;
  /** Independent stake geometries oriented upright in viewer */
  viewerStakeGeometries: THREE.BufferGeometry[];
  /** Text geometry oriented flat on print bed Z=0 */
  exportTextGeometry: THREE.BufferGeometry;
  /** Background geometry oriented flat on print bed Z=0 (null when fondoActivo is false) */
  exportBaseGeometry: THREE.BufferGeometry | null;
  /** Independent stake geometries oriented flat on print bed Z=0 */
  exportStakeGeometries: THREE.BufferGeometry[];
  metrics: TopperMetrics;
}

import type * as THREE from 'three';

