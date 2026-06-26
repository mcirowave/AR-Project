# How the Dynamic 3D Model Switcher Works

I have unified both experiences (Video Card overlay and 3D GLB Model overlay) into your main application. You no longer need to rename any files!

A sleek, glassmorphic **MODE toggle button** has been added in the top-right corner of the screen.

---

## How to Use It
1. Open the page in your browser (`https://localhost:5173/`).
2. Scan the card.
3. Click/tap **"MODE: VIDEO"** in the top-right corner.
4. The overlay will instantly transition from the video card to your **3D GLB Model** (`hsn.glb`) in real-time, playing any skeletal animations it has!
5. Click **"MODE: 3D MODEL"** to switch back to the video card.

---

## Technical Setup (Under the Hood)

Both components are pre-loaded in **[src/main.ts](file:///c:/AR%20wala%20project/src/main.ts)**:

1. **Loader Integration**: We import `GLTFLoader` and load `/hsn.glb` asynchronously from the `public/` directory:
   ```typescript
   import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
   ```
2. **Mesh Alignment**: The model is automatically rotated 90 degrees around the X-axis to stand upright on the tracker card, scaled down to `0.2` (relative to the card width `1.0`), and positioned just above the surface.
3. **Animations**: A `THREE.AnimationMixer` is configured to run the model's animations and updates inside the render loop:
   ```typescript
   const delta = clock.getDelta();
   if (mixer) mixer.update(delta);
   ```
4. **Visibility Management**: Toggling the button dynamically hides one mesh, pauses its playback (video or mixer updates), and shows/plays the other.
