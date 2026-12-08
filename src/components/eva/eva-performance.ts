/** Presentation-only budgets. Assessment questions and saves never depend on WebGL. */
export type EvaQuality = "balanced" | "economy" | "still";
export type EvaDeviceHints = { memoryGB?: number; cores?: number; saveData?: boolean };
export const EVA_ASSET_BUDGET = { maxTriangles: 30000, maxDrawCalls: 64, maxTextureSize: 1024, maxDownloadBytes: 2 * 1024 * 1024 } as const;
export function evaPortraitCamera(aspect: number) { return { height: 2.95, distance: Math.max(5.8, 2.1 / Math.max(.1, aspect)) }; }

export function evaInitialQuality(hints: EvaDeviceHints): EvaQuality {
  if (hints.saveData || (hints.memoryGB !== undefined && hints.memoryGB <= 1)) return "still";
  if (hints.memoryGB === undefined || hints.cores === undefined || hints.memoryGB <= 4 || hints.cores <= 4) return "economy";
  return "balanced";
}

export function evaRenderBudget(quality: EvaQuality, width: number, height: number, deviceRatio: number) {
  const maxPixels = quality === "balanced" ? 450000 : 230000;
  const ratio = Number.isFinite(deviceRatio) && deviceRatio > 0 ? deviceRatio : 1;
  const area = Math.max(1, width) * Math.max(1, height);
  return {
    fps: quality === "balanced" ? 30 : quality === "economy" ? 24 : 0,
    pixelRatio: Math.min(ratio, quality === "balanced" ? 1.25 : 1, Math.sqrt(maxPixels / area)),
  };
}

/** Only sustained poor cadence/cost lowers quality; a one-off save or shader compile doesn't. */
export class EvaFrameGovernor {
  private warmup = 8;
  private samples = 0;
  private slow = 0;
  constructor(public quality: EvaQuality) {}
  reset() { this.warmup = 8; this.samples = this.slow = 0; }
  sample(intervalMs: number, renderMs: number): EvaQuality {
    if (this.quality === "still" || !Number.isFinite(intervalMs) || intervalMs <= 0) return this.quality;
    if (this.warmup-- > 0) return this.quality;
    this.samples++;
    if (intervalMs > (this.quality === "balanced" ? 60 : 85) || renderMs > 24) this.slow++;
    if (this.samples >= 48) {
      if (this.slow / this.samples > .6) this.quality = this.quality === "balanced" ? "economy" : "still";
      this.reset();
    }
    return this.quality;
  }
}
