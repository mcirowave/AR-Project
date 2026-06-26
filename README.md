# WebAR Card Tracker

A WebAR image-tracking experience built with **Vite + TypeScript + Three.js + MindAR.js** (Three.js flavour).  
No A-Frame. No React. No external UI libraries.

---

## ✦ Project Structure

```
ar-card/
  src/
    main.ts        — Entry point, scene setup, render loop, phase FSM
    tracker.ts     — MindARThree init, anchor management, pose filter application
    card.ts        — Rounded video card mesh + holo wireframe border
    filter.ts      — One Euro Filter for 3D pose smoothing
    ui.ts          — Scanner UI overlay, cover fade, HUD status
  public/
    card.mind      ← YOUR compiled MindAR target file (see below)
    building-vizualizer.mp4  ← YOUR video asset
  index.html       — Fullscreen shell + embedded scanner CSS
  vite.config.ts   — HTTPS via @vitejs/plugin-basic-ssl
  tsconfig.json
```

---

## ✦ Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 18 |
| npm | ≥ 9 |

---

## ✦ Assets Required

### 1. `public/card.mind`
Compile your target image using the [MindAR Image Target Compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile):
1. Upload your card/poster image
2. Download the generated `.mind` file
3. Place it at `public/card.mind`

### 2. `public/building-vizualizer.mp4`
Place your video at `public/building-vizualizer.mp4`.  
Recommended: H.264, ≤ 1080p, 30fps, web-optimised (faststart).

---

## ✦ Development

```bash
npm install
npm run dev
```

> **HTTPS required** — The dev server uses a self-signed certificate via `@vitejs/plugin-basic-ssl`.  
> Accept the browser security warning (`Advanced → Proceed`) on first run.  
> Camera access requires HTTPS on all modern browsers.

Open the reported `https://localhost:5173` URL on your phone or desktop camera.

---

## ✦ Build

```bash
npm run build
# Output in dist/
```

Serve with any static HTTPS host (Vercel, Netlify, GitHub Pages with custom domain + HTTPS).

---

## ✦ Feature Overview

| Feature | Implementation |
|---------|---------------|
| Image tracking | MindAR.js (mind-ar npm, Three.js flavour) |
| Pose smoothing | One Euro Filter on position + quaternion |
| Card mesh | `ExtrudeGeometry` base + `ShapeGeometry` face w/ UV remap |
| Video texture | `THREE.VideoTexture`, `needsUpdate` per frame |
| Holo intro | `LineSegments` border, opacity pulse for 1200ms |
| Scanner UI | CSS-only Y2K corner brackets + animated scan line |
| HTTPS dev | `@vitejs/plugin-basic-ssl` |

---

## ✦ Customisation

| Parameter | Location | Default |
|-----------|----------|---------|
| Card width / height | `src/card.ts` `CARD_WIDTH` / `CARD_HEIGHT` | `1.0` / `0.58` |
| Corner radius | `src/card.ts` `CORNER_RADIUS` | `0.06` |
| Holo duration | `src/main.ts` `HOLO_DURATION_MS` | `1200` ms |
| Pose filter aggressiveness | `src/tracker.ts` `new PoseFilter(…)` | `minCutoff=1.0, beta=0.007` |
| MindAR tolerance | `src/tracker.ts` `initMindAR` options | `missTolerance=5, warmupTolerance=5` |
