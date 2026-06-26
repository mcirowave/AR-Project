/**
 * card.ts
 * Builds the rounded video card mesh using Three.js geometry.
 *
 * Produces a THREE.Group containing:
 *   1. Front face  — ShapeGeometry with VideoTexture
 *   2. Base/border — ExtrudeGeometry with dark metallic material
 */

import * as THREE from 'three';

// Card dimensions (in MindAR world units, 1 unit ≈ width of target image)
export const CARD_WIDTH = 1.0;
export const CARD_HEIGHT = 0.58;
const CORNER_RADIUS = 0.06;
const EXTRUDE_DEPTH = 0.018;

// ─── Shape builder ────────────────────────────────────────────────────────────

function buildRoundedRectShape(
  w: number,
  h: number,
  r: number,
): THREE.Shape {
  const x = -w / 2;
  const y = -h / 2;
  const shape = new THREE.Shape();

  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  return shape;
}

// ─── UV remapping ─────────────────────────────────────────────────────────────

/**
 * Remap ShapeGeometry UVs from bounding-box space to [0,1] UV space
 * so the video texture fills the entire face correctly.
 */
function remapUVs(geometry: THREE.ShapeGeometry): void {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!;
  const uvAttr = geometry.attributes.uv as THREE.BufferAttribute;
  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const rangeX = bb.max.x - bb.min.x;
  const rangeY = bb.max.y - bb.min.y;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvAttr.setXY(
      i,
      (x - bb.min.x) / rangeX,
      (y - bb.min.y) / rangeY,
    );
  }
  uvAttr.needsUpdate = true;
}

// ─── Public factory ───────────────────────────────────────────────────────────

export interface VideoCardResult {
  group: THREE.Group;
  videoTexture: THREE.VideoTexture;
}

export function createVideoCard(videoEl: HTMLVideoElement): VideoCardResult {
  const shape = buildRoundedRectShape(CARD_WIDTH, CARD_HEIGHT, CORNER_RADIUS);

  // ── 1. Front face (ShapeGeometry + VideoTexture) ──────────────────────────
  const faceGeo = new THREE.ShapeGeometry(shape, 32);
  remapUVs(faceGeo);

  const videoTexture = new THREE.VideoTexture(videoEl);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;

  const faceMat = new THREE.MeshBasicMaterial({
    map: videoTexture,
    side: THREE.FrontSide,
    toneMapped: false,
  });

  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  // Float just in front of the extruded base's front bevel (EXTRUDE_DEPTH + bevelThickness + offset)
  faceMesh.position.z = EXTRUDE_DEPTH + 0.004 + 0.0005;

  // ── 2. Base / border (ExtrudeGeometry, dark metallic) ─────────────────────
  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: EXTRUDE_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 4,
  };

  const baseGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x0a0f14,
    metalness: 0.85,
    roughness: 0.25,
    envMapIntensity: 1.2,
  });

  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.z = 0;

  // ── 3. Group ──────────────────────────────────────────────────────────────
  const group = new THREE.Group();
  group.add(baseMesh);
  group.add(faceMesh);
  group.visible = false; // hidden until holo intro completes

  return { group, videoTexture };
}

// ─── Holo border ──────────────────────────────────────────────────────────────

export interface HoloFrame {
  mesh: THREE.LineSegments;
  material: THREE.LineBasicMaterial;
}

export function createHoloFrame(): HoloFrame {
  const w = CARD_WIDTH + 0.02;
  const h = CARD_HEIGHT + 0.02;
  const d = EXTRUDE_DEPTH + 0.01;

  // Build a box wireframe manually for clean edges
  const vertices = new Float32Array([
    // Front face
    -w/2, -h/2, d,   w/2, -h/2, d,
     w/2, -h/2, d,   w/2,  h/2, d,
     w/2,  h/2, d,  -w/2,  h/2, d,
    -w/2,  h/2, d,  -w/2, -h/2, d,
    // Back face
    -w/2, -h/2, 0,   w/2, -h/2, 0,
     w/2, -h/2, 0,   w/2,  h/2, 0,
     w/2,  h/2, 0,  -w/2,  h/2, 0,
    -w/2,  h/2, 0,  -w/2, -h/2, 0,
    // Connecting edges
    -w/2, -h/2, d,  -w/2, -h/2, 0,
     w/2, -h/2, d,   w/2, -h/2, 0,
     w/2,  h/2, d,   w/2,  h/2, 0,
    -w/2,  h/2, d,  -w/2,  h/2, 0,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));

  const material = new THREE.LineBasicMaterial({
    color: 0x78dcff,
    transparent: true,
    opacity: 0,
    linewidth: 1,
    depthTest: false,
  });

  const mesh = new THREE.LineSegments(geo, material);
  mesh.visible = false;

  return { mesh, material };
}
