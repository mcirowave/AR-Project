import { defineConfig, Plugin } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import fs from 'fs';

/**
 * Vite transform plugin: patches mind-ar@1.2.5's bundled dist file to replace
 * deprecated Three.js r151 encoding constants with r152+ color-space names.
 *
 * This runs in the Vite plugin pipeline for BOTH:
 *  - `vite build`  (rolldown processes files through plugin transforms)
 *  - `vite dev`    (Vite serves modules through the plugin transform pipeline)
 *
 * The separate problem for dev mode — mind-ar bundles TensorFlow.js which has
 * `async import(e,t){}` (a class method literally named `import`, a reserved
 * keyword). Browsers refuse to parse this in a raw ES module.
 * Solution: pre-patch the file on disk before Vite ever serves it.
 */

const MINDAR_PATH = 'node_modules/mind-ar/dist/mindar-image-three.prod.js';

function patchMindarOnDisk(): void {
  try {
    const original = fs.readFileSync(MINDAR_PATH, 'utf8');
    if (!original.includes('sRGBEncoding') && !original.includes('async import(')) {
      return; // Already patched or no need
    }
    const patched = original
      .replace(/\bsRGBEncoding\b/g, 'SRGBColorSpace')
      .replace(/\bLinearEncoding\b/g, 'LinearSRGBColorSpace')
      .replace(/\.outputEncoding\s*=/g, '.outputColorSpace =')
      // Rename the reserved-keyword method `async import(` → `async _import(` so
      // browsers can parse the file as a raw ES module without SyntaxError.
      .replace(/\basync import\(/g, 'async _import(')
      // Also patch any call sites: .import( → ._import(
      .replace(/\.import\(/g, '._import(');
    fs.writeFileSync(MINDAR_PATH, patched, 'utf8');
    console.log('[vite-mindar-patch] Patched mind-ar dist file ✓');
  } catch (e) {
    console.warn('[vite-mindar-patch] Could not patch mind-ar:', e);
  }
}

// Patch at config load time (runs before dev server or build starts)
patchMindarOnDisk();

function threeShimPlugin(): Plugin {
  return {
    name: 'three-compat-shim',
    // Transform runs in both dev and build for any remaining occurrences
    transform(code, id) {
      if (id.includes('mindar-image-three.prod.js') && (code.includes('sRGBEncoding') || code.includes('outputEncoding'))) {
        return code
          .replace(/\bsRGBEncoding\b/g, 'SRGBColorSpace')
          .replace(/\bLinearEncoding\b/g, 'LinearSRGBColorSpace')
          .replace(/\.outputEncoding\s*=/g, '.outputColorSpace =');
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [basicSsl(), threeShimPlugin()],
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: 'dist',
    target: 'esnext',
    rollupOptions: {
      external: (id: string) => ['fs', 'buffer', 'util'].includes(id),
    },
  },
  optimizeDeps: {
    // Do NOT exclude mind-ar — let Rolldown pre-bundle it so the already-patched
    // file gets properly transpiled and the reserved keyword is no longer an issue.
    // exclude: ['mind-ar'],   ← removed intentionally
  },
  assetsInclude: ['**/*.mind', '**/*.mp4'],
});
