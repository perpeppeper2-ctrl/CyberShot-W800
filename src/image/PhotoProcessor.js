// Photo processing pipeline: exposure -> W800-inspired color -> flash -> CCD character.
// Pure ImageData-like objects ({data,width,height}) so Node tests need no DOM.
import { clamp } from '../utils/ImageUtils.js';
import { applyExposure } from './ExposureEngine.js';
import { applySonyColor, resolveSonyConfig } from './SonyColorEngine.js';
import { applyCCD } from './CCDCharacterEngine.js';
import { applyFlash } from '../flash/FlashSimulation.js';

// Defaults preserved from the approved CyberShot W800 interface.
export const DEFAULT_ADJUSTMENTS = Object.freeze({
  brightness: 0,
  contrast: 103,
  saturation: 104,
  warmth: 1,
  sharpness: 12,
});

export const ADJUSTMENT_SPECS = Object.freeze({
  brightness: { label: 'Brightness', min: -30, max: 30, step: 1, fallback: 0 },
  contrast: { label: 'Contrast', min: 70, max: 135, step: 1, fallback: 103 },
  saturation: { label: 'Saturation', min: 60, max: 140, step: 1, fallback: 104 },
  warmth: { label: 'Warmth', min: -20, max: 20, step: 1, fallback: 1 },
  sharpness: { label: 'Sharpness', min: 0, max: 100, step: 1, fallback: 12 },
});

export const ADJUSTMENT_PRESETS = Object.freeze({
  authentic: DEFAULT_ADJUSTMENTS,
  vivid: Object.freeze({ brightness: 0, contrast: 112, saturation: 124, warmth: 3, sharpness: 22 }),
  soft: Object.freeze({ brightness: 3, contrast: 96, saturation: 94, warmth: 5, sharpness: 4 }),
  neutral: Object.freeze({ brightness: 0, contrast: 100, saturation: 100, warmth: 0, sharpness: 0 }),
});

export function normalizeAdjustments(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const out = {};
  for (const [key, spec] of Object.entries(ADJUSTMENT_SPECS)) {
    const n = Number(source[key]);
    out[key] = Number.isFinite(n) ? clamp(n, spec.min, spec.max) : spec.fallback;
  }
  return out;
}

export function adjustmentsAreDefault(adjustments = {}) {
  const a = normalizeAdjustments(adjustments);
  return Object.keys(DEFAULT_ADJUSTMENTS).every((k) => a[k] === DEFAULT_ADJUSTMENTS[k]);
}

/**
 * Processes pixels in place and returns the same imageData.
 * options: adjustments, highlights, shadows, toneMapping, whiteBalance, rgbGain, tint,
 *          ccd { enabled, strength, grain, chromaNoise, seed }, flashPlan
 */
export function processImageData(imageData, options = {}) {
  const adj = normalizeAdjustments(options.adjustments || {});
  applyExposure(imageData, {
    brightness: adj.brightness,
    contrast: adj.contrast,
    highlights: options.highlights ?? 0,
    shadows: options.shadows ?? 0,
    toneMapping: options.toneMapping !== false,
  });

  applySonyColor(
    imageData,
    resolveSonyConfig({
      whiteBalance: options.whiteBalance || 'auto',
      rgbGain: options.rgbGain || null,
      warmth: adj.warmth,
      tint: options.tint ?? 0,
      saturation: adj.saturation,
    }),
  );
  applyFlash(imageData, options.flashPlan || null);

  const ccd = options.ccd || {};
  applyCCD(imageData, {
    enabled: ccd.enabled !== false,
    seed: ccd.seed ?? 0x800,
    ccdStrength: ccd.strength ?? ccd.ccdStrength ?? 100,
    grain: ccd.grain ?? 30,
    chromaNoise: ccd.chromaNoise ?? 22,
    sharpness: adj.sharpness,
  });
  return imageData;
}
