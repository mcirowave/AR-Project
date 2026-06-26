/**
 * main.ts
 * Entry point: scene setup, render loop, AR event handling.
 *
 * Flow:
 *   1. Init MindAR + Three.js (renderer/scene/camera from MindAR)
 *   2. Create video element + VideoTexture card
 *   3. Create holo border frame
 *   4. Start MindAR camera → hide cover
 *   5. Set render loop AFTER start() — so ours overrides MindAR's.
 *      MindAR tracking runs in a Web Worker independently of the render loop.
 *   6. targetFound  → holo 1200ms → show video card
 *   7. targetLost   → hide card, pause video, show scanner
 */

import * as THREE from 'three';
// @ts-expect-error — mind-ar has no official TypeScript types
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { createVideoCard, createHoloFrame } from './card';
import { initMindAR, createAnchor, resetFilter } from './tracker';
import { hideCover, showScanner, hideScanner } from './ui';

// ─── Video element ────────────────────────────────────────────────────────────

const videoEl = document.createElement('video');
videoEl.src = '/building-vizualizer.mp4';
videoEl.playsInline = true;
videoEl.muted = true;
videoEl.loop = true;
videoEl.crossOrigin = 'anonymous';
videoEl.preload = 'auto';

// Hide video element offscreen/invisible but keep in DOM so browser plays it
videoEl.style.position = 'fixed';
videoEl.style.top = '0';
videoEl.style.left = '0';
videoEl.style.width = '0px';
videoEl.style.height = '0px';
videoEl.style.opacity = '0';
videoEl.style.pointerEvents = 'none';
document.body.appendChild(videoEl);

// Debug video events
videoEl.addEventListener('error', (e) => {
  console.error('[WebAR Debug] Video error event:', e, 'Error details:', videoEl.error);
});
videoEl.addEventListener('loadedmetadata', () => {
  console.log('[WebAR Debug] Video loaded metadata:', videoEl.videoWidth, 'x', videoEl.videoHeight);
});
videoEl.addEventListener('play', () => {
  console.log('[WebAR Debug] Video play event fired.');
});
videoEl.addEventListener('playing', () => {
  console.log('[WebAR Debug] Video is playing.');
});

// Force video play on any body click to bypass browser media autoplay policies
document.body.addEventListener('click', () => {
  console.log('[WebAR Debug] Body clicked, forcing video play...');
  videoEl.play()
    .then(() => console.log('[WebAR Debug] Force video play succeeded.'))
    .catch((err) => console.error('[WebAR Debug] Force video play failed:', err));
}, { once: true });

// ─── MindAR init ──────────────────────────────────────────────────────────────

const container = document.getElementById('ar-container') as HTMLElement;
const mindar = initMindAR(container);

// MindARThree exposes renderer, scene, camera directly
const { renderer, scene, camera } = mindar as {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
};

// ─── Lighting ─────────────────────────────────────────────────────────────────

const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0x78dcff, 1.2);
dirLight.position.set(0, 1, 2);
scene.add(dirLight);

// ─── Mode State ───────────────────────────────────────────────────────────────

type Mode = 'video' | 'model';
let mode: Mode = 'video';

let mixer: THREE.AnimationMixer | null = null;
const clock = new THREE.Clock();
let modelGroup: THREE.Group | null = null;

// ─── Card + holo ──────────────────────────────────────────────────────────────

const { group: cardGroup, videoTexture } = createVideoCard(videoEl);
const { mesh: holoMesh, material: holoMat } = createHoloFrame();

// ─── Anchor ───────────────────────────────────────────────────────────────────

const anchor = createAnchor(mindar as Parameters<typeof createAnchor>[0]);
anchor.group.add(cardGroup);
anchor.group.add(holoMesh);

// ─── GLTF/GLB Model Loader ───────────────────────────────────────────────────

const gltfLoader = new GLTFLoader();
gltfLoader.load(
  '/hsn.glb',
  (gltf) => {
    modelGroup = gltf.scene;

    // Apply basic visibility settings
    modelGroup.visible = false;

    // ── Auto-Scale & Center 3D Model ─────────────────────────────────────────
    const box = new THREE.Box3().setFromObject(modelGroup);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);

    console.log('[WebAR Debug] GLB Raw Bounding Box size:', size.clone(), 'center:', center.clone());

    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 0) {
      // Scale model so its largest dimension is 0.7 units relative to target card width (1.0)
      const targetScale = 0.7 / maxDim;
      modelGroup.scale.set(targetScale, targetScale, targetScale);

      // Rotate around X-axis so it stands vertical on the card
      modelGroup.rotation.x = Math.PI / 2;

      // Center horizontally on the card
      modelGroup.position.x = -center.x * targetScale;
      modelGroup.position.y = -center.z * targetScale; // raw Z axis maps to Y axis on card
      
      // Place the base exactly on the card surface (Z-forward is out of card)
      modelGroup.position.z = -box.min.y * targetScale + 0.01;
      
      console.log('[WebAR Debug] GLB Model auto-scaled to:', targetScale, 'position:', modelGroup.position.clone());
    } else {
      // Fallback manual scaling in case bounding box is empty/invalid
      modelGroup.rotation.x = Math.PI / 2;
      modelGroup.scale.set(0.2, 0.2, 0.2);
      modelGroup.position.set(0, 0, 0.05);
      console.warn('[WebAR Debug] GLB Model bounding box was empty, applied manual fallback.');
    }

    anchor.group.add(modelGroup);

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelGroup);
      const action = mixer.clipAction(gltf.animations[0]);
      action.play();
      console.log('[WebAR Debug] GLB animations registered.');
    }
    console.log('[WebAR Debug] GLB model loaded successfully.');
  },
  (xhr) => {
    if (xhr.total > 0) {
      console.log(`[WebAR Debug] Loading model: ${Math.round((xhr.loaded / xhr.total) * 100)}%`);
    }
  },
  (err) => {
    console.error('[WebAR] GLTF Loader error:', err);
  }
);

// ─── Toggle Mode Button Listener ──────────────────────────────────────────────

const toggleBtn = document.getElementById('toggle-mode-btn') as HTMLButtonElement;
if (toggleBtn) {
  toggleBtn.addEventListener('click', () => {
    if (mode === 'video') {
      mode = 'model';
      toggleBtn.textContent = 'MODE: 3D MODEL';
      console.log('[WebAR] Mode switched to 3D Model.');

      if (phase === 'video') {
        cardGroup.visible = false;
        videoEl.pause();
        if (modelGroup) modelGroup.visible = true;
      }
    } else {
      mode = 'video';
      toggleBtn.textContent = 'MODE: VIDEO';
      console.log('[WebAR] Mode switched to Video Card.');

      if (phase === 'video') {
        if (modelGroup) modelGroup.visible = false;
        cardGroup.visible = true;
        videoEl.play().catch(() => {});
      }
    }
  });
}

// Expose variables to window for console debugging
(window as any)._scene = scene;
(window as any)._camera = camera;
(window as any)._anchor = anchor;
(window as any)._cardGroup = cardGroup;
(window as any)._holoMesh = holoMesh;

// ─── Phase state ──────────────────────────────────────────────────────────────

type Phase = 'idle' | 'holo' | 'video';
let phase: Phase = 'idle';
let holoStartTime = 0;
const HOLO_DURATION_MS = 1200;
let holoOpacity = 0;

// ─── Target events ────────────────────────────────────────────────────────────

anchor.onTargetFound = () => {
  hideScanner();
  resetFilter();

  // Start holo phase
  phase = 'holo';
  holoStartTime = performance.now();
  holoOpacity = 0;
  holoMesh.visible = true;
  holoMat.opacity = 0;
  cardGroup.visible = false;
  if (modelGroup) modelGroup.visible = false;

  // Pre-play video if in video mode
  if (mode === 'video') {
    videoEl.currentTime = 0;
    videoEl.play().catch(() => {});
  }
};

anchor.onTargetLost = () => {
  phase = 'idle';
  cardGroup.visible = false;
  if (modelGroup) modelGroup.visible = false;
  holoMesh.visible = false;
  holoMat.opacity = 0;

  videoEl.pause();
  showScanner();
};

// ─── Start AR — render loop set AFTER start() ─────────────────────────────────
//
// Critical: MindAR's start() internally calls renderer.setAnimationLoop().
// If we set ours BEFORE start(), MindAR silently overwrites it, so our holo /
// video logic never runs. Setting it AFTER start() means our loop wins.
// MindAR's image tracking runs in a Web Worker independently of the render loop,
// so anchor matrices are still updated correctly.

(mindar as MindARThree)
  .start()
  .then(() => {
    hideCover();
    showScanner();

    // ── Our render loop (overrides MindAR's render-only loop) ─────────────────
    renderer.setAnimationLoop(() => {
      const now = performance.now();
      const delta = clock.getDelta();

      // ── Holo phase ────────────────────────────────────────────────────────
      if (phase === 'holo') {
        const elapsed = now - holoStartTime;
        const progress = Math.min(elapsed / HOLO_DURATION_MS, 1.0);

        if (progress < 0.25) {
          // Fade in
          holoOpacity = THREE.MathUtils.lerp(holoOpacity, 1.0, 0.12);
        } else if (progress < 0.75) {
          // Pulse
          holoOpacity = 0.5 + 0.5 * Math.sin(now * 0.008);
        } else {
          // Fade out
          holoOpacity = THREE.MathUtils.lerp(holoOpacity, 0.0, 0.1);
        }

        holoMat.opacity = Math.max(0, Math.min(1, holoOpacity));
        holoMat.needsUpdate = true;

        if (elapsed >= HOLO_DURATION_MS) {
          phase = 'video';
          holoMesh.visible = false;
          holoMat.opacity = 0;
          
          if (mode === 'video') {
            cardGroup.visible = true;
          } else {
            if (modelGroup) modelGroup.visible = true;
          }
        }
      }

      // ── Video / Model update ──────────────────────────────────────────────
      if (phase === 'video') {
        if (mode === 'video') {
          videoTexture.needsUpdate = true;
        } else if (mixer) {
          mixer.update(delta);
        }
      }

      renderer.render(scene, camera);
    });
  })
  .catch((err: unknown) => {
    console.error('[WebAR] Failed to start MindAR:', err);
  });
