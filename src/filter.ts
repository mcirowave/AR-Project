/**
 * filter.ts
 * One Euro Filter for 3D pose smoothing.
 * Filters position (x,y,z) and quaternion (x,y,z,w) independently.
 */

import * as THREE from 'three';

// ─── Low-pass filter ─────────────────────────────────────────────────────────

class LowPassFilter {
  private y: number | null = null;
  private dy: number = 0;

  filter(x: number, alpha: number): number {
    if (this.y === null) {
      this.y = x;
      return x;
    }
    const dAlpha = alpha; // same alpha for derivative
    this.dy = dAlpha * (x - this.y) + (1 - dAlpha) * this.dy;
    this.y = alpha * x + (1 - alpha) * this.y;
    return this.y;
  }

  get lastValue(): number {
    return this.y ?? 0;
  }

  reset(): void {
    this.y = null;
    this.dy = 0;
  }
}

// ─── One Euro Filter (scalar) ─────────────────────────────────────────────────

class OneEuroFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xFilter = new LowPassFilter();
  private dxFilter = new LowPassFilter();
  private lastTimestamp: number | null = null;

  constructor(minCutoff = 1.0, beta = 0.007, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(x: number, timestamp: number): number {
    let dt = 0.016; // default ~60fps
    if (this.lastTimestamp !== null) {
      dt = Math.max((timestamp - this.lastTimestamp) / 1000, 1e-6);
    }
    this.lastTimestamp = timestamp;

    // Derivative estimate
    const dAlpha = this.alpha(this.dCutoff, dt);
    const dx = this.lastTimestamp !== null
      ? (x - this.xFilter.lastValue) / dt
      : 0;
    const dxHat = this.dxFilter.filter(dx, dAlpha);

    // Adaptive cutoff
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    return this.xFilter.filter(x, this.alpha(cutoff, dt));
  }

  reset(): void {
    this.xFilter.reset();
    this.dxFilter.reset();
    this.lastTimestamp = null;
  }
}

// ─── PoseFilter: filters a 3D position + quaternion ──────────────────────────

export class PoseFilter {
  private filters: OneEuroFilter[];

  constructor(minCutoff = 1.0, beta = 0.007, dCutoff = 1.0) {
    // 7 channels: px, py, pz, qx, qy, qz, qw
    this.filters = Array.from({ length: 7 }, () =>
      new OneEuroFilter(minCutoff, beta, dCutoff),
    );
  }

  /**
   * Update filtered pose in place.
   * @param position - THREE.Vector3 (modified in place)
   * @param quaternion - THREE.Quaternion (modified in place)
   * @param timestamp - performance.now() ms
   */
  update(
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
    timestamp: number,
  ): void {
    position.x = this.filters[0].filter(position.x, timestamp);
    position.y = this.filters[1].filter(position.y, timestamp);
    position.z = this.filters[2].filter(position.z, timestamp);

    // Normalize quaternion to prevent drift before filtering
    quaternion.normalize();

    const fx = this.filters[3].filter(quaternion.x, timestamp);
    const fy = this.filters[4].filter(quaternion.y, timestamp);
    const fz = this.filters[5].filter(quaternion.z, timestamp);
    const fw = this.filters[6].filter(quaternion.w, timestamp);

    quaternion.set(fx, fy, fz, fw).normalize();
  }

  reset(): void {
    this.filters.forEach(f => f.reset());
  }
}
