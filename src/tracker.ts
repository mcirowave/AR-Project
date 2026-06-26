/**
 * tracker.ts
 * MindARThree initialisation and anchor management.
 * Applies One Euro Filter to the anchor's world matrix every frame.
 */

import * as THREE from 'three';
// @ts-expect-error — mind-ar ships its own JS dist, no official TS types
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import { PoseFilter } from './filter';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MindARInstance {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  start: () => Promise<void>;
  stop: () => void;
  addAnchor: (index: number) => MindARAnchor;
}

export interface MindARAnchor {
  group: THREE.Group;
  onTargetFound: (() => void) | null;
  onTargetLost: (() => void) | null;
  onTargetUpdate?: (() => void) | null;
}

// ─── State ────────────────────────────────────────────────────────────────────

let mindarInstance: MindARInstance | null = null;
let anchorRef: MindARAnchor | null = null;
const poseFilter = new PoseFilter(1.5, 0.03, 1.0);

// Scratch objects to avoid GC pressure in hot loop
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

// ─── Init ──────────────────────────────────────────────────────────────────────

export function initMindAR(container: HTMLElement): MindARInstance {
  mindarInstance = new MindARThree({
    container,
    imageTargetSrc: '/id.mind',
    filterMinCF: 0.01,
    filterBeta: 0.05,
    missTolerance: 5,
    warmupTolerance: 5,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
  }) as MindARInstance;

  return mindarInstance;
}

// ─── Anchor ───────────────────────────────────────────────────────────────────

export function createAnchor(mindar: MindARInstance): MindARAnchor {
  anchorRef = mindar.addAnchor(0);
  anchorRef.onTargetUpdate = () => {
    applyPoseFilter();
  };
  return anchorRef;
}

// ─── Filter application on target update ──────────────────────────────────────

/**
 * Decomposes the anchor group's current matrix, filters the pose (position & rotation),
 * recomposes, and recursively updates world matrices of the group and all its children.
 * Called automatically by MindAR's onTargetUpdate event.
 */
export function applyPoseFilter(): void {
  if (!anchorRef) return;
  const group = anchorRef.group;

  // Only filter if the group is actually visible (target is tracked)
  if (!group.visible) return;

  // Decompose the raw local matrix set by MindAR
  group.matrix.decompose(_pos, _quat, _scale);

  // Apply the One Euro Filter to the position and quaternion
  poseFilter.update(_pos, _quat, performance.now());

  // Recompose the smoothed pose back into the group's local matrix
  group.matrix.compose(_pos, _quat, _scale);

  // Force update the world matrices of the group and all children (e.g. video card)
  group.updateMatrixWorld(true);
}

export function resetFilter(): void {
  poseFilter.reset();
}
