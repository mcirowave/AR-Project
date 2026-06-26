# How to Change AR Target (.mind) and Video (.mp4) Assets

Follow these steps to update the target tracking image or the video overlay in your WebAR application.

---

## 1. Changing the Target Image (`.mind` file)

MindAR requires compiled target files (`.mind`) to track images.

### Step A: Compile the New Target Image
1. Go to the online **[MindAR Image Target Compiler](https://hiukim.github.io/mind-ar-js-doc/tools/compile/)**.
2. Upload your new target image (e.g., a card, poster, or cover).
3. Click **Export** to download the compiled `.mind` file (e.g., `new-target.mind`).

### Step B: Add the File to Your Project
1. Copy the downloaded `.mind` file into the `public/` directory of your project.

### Step C: Update the Code
1. Open **[src/tracker.ts](file:///c:/AR%20wala%20project/src/tracker.ts)**.
2. Locate the `initMindAR` function and change the `imageTargetSrc` property to point to your new file:

```typescript
export function initMindAR(container: HTMLElement): MindARInstance {
  mindarInstance = new MindARThree({
    container,
    imageTargetSrc: '/new-target.mind', // <-- Change this filename
    filterMinCF: 0.01,
    filterBeta: 0.05,
    ...
```

---

## 2. Changing the Video Overlay (`.mp4` file)

### Step A: Add the Video File
1. Copy your new `.mp4` video into the `public/` directory (e.g., `public/new-video.mp4`).

### Step B: Update the Code
1. Open **[src/main.ts](file:///c:/AR%20wala%20project/src/main.ts)**.
2. Near the top of the file, update the source path of `videoEl`:

```typescript
const videoEl = document.createElement('video');
videoEl.src = '/new-video.mp4'; // <-- Change this filename
videoEl.playsInline = true;
videoEl.muted = true;
...
```

---

## 3. Changing the 3D Model Overlay (`.glb` file)

### Step A: Add the GLB File
1. Copy your new `.glb` (or `.gltf`) file into the `public/` directory (e.g., `public/my-new-model.glb`).

### Step B: Update the Code
1. Open **[src/main.ts](file:///c:/AR%20wala%20project/src/main.ts)**.
2. Search for `gltfLoader.load` and change the source file path:

```typescript
const gltfLoader = new GLTFLoader();
gltfLoader.load(
  '/my-new-model.glb', // <-- Change this filename
  (gltf) => {
    ...
```

*Note: The project has a built-in auto-scaling algorithm that automatically rescales and centers any GLB model to fit 70% of your target card width, so you don't need to manually configure scaling sizes in code!*

---

## 4. Crucial: Adjusting the Aspect Ratio (If Card Size Changes)

If your new target image has different dimensions (e.g., it is a square or a taller rectangle instead of the default `1.0 : 0.58` ratio), you must adjust the 3D card meshes to prevent the video from stretching or squishing.

1. Open **[src/card.ts](file:///c:/AR%20wala%20project/src/card.ts)**.
2. Update the `CARD_WIDTH` and `CARD_HEIGHT` constants (which are in normalized units relative to the target image):

```typescript
// Example: If your target image is a square (1:1 ratio):
export const CARD_WIDTH = 1.0;
export const CARD_HEIGHT = 1.0; // <-- Change this to match your target aspect ratio
```
