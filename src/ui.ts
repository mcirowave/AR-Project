/**
 * ui.ts
 * Scanner UI overlay management — show/hide scanner, cover fade, HUD updates.
 */

const scannerEl = document.getElementById('scanner-ui') as HTMLDivElement;
const coverEl = document.getElementById('cover') as HTMLDivElement;
const hudStatus = document.getElementById('hud-status') as HTMLSpanElement;

// ─── Cover ────────────────────────────────────────────────────────────────────

/**
 * Fade out the black cover once AR is initialised.
 */
export function hideCover(): void {
  coverEl.classList.add('hidden');
  setTimeout(() => {
    coverEl.style.display = 'none';
  }, 900);
}

// ─── Scanner ──────────────────────────────────────────────────────────────────

let scannerVisible = true;

export function showScanner(): void {
  if (scannerVisible) return;
  scannerVisible = true;
  scannerEl.classList.remove('hidden');
  setHudStatus('Scanning…', false);
}

export function hideScanner(): void {
  if (!scannerVisible) return;
  scannerVisible = false;
  scannerEl.classList.add('hidden');
  setHudStatus('Tracking', true);
}

// ─── HUD ──────────────────────────────────────────────────────────────────────

export function setHudStatus(text: string, active: boolean): void {
  hudStatus.textContent = text;
  hudStatus.classList.toggle('active', active);
}

// Initialise default state
showScanner();
setHudStatus('Scanning…', false);
