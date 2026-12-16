// Exposure, tone mapping and highlight/shadow processing via a 256-entry LUT.
import { clamp, smoothstep } from '../utils/ImageUtils.js';

export const EXPOSURE_DEFAULTS = Object.freeze({
  brightness: 0, // -30..30 (UI slider)
  contrast: 103, // 70..135 (%)
  highlights: 0, // -100..100 (negative recovers highlights)
  shadows: 0, // -100..100 (positive lifts shadows)
  toneMapping: true,
});

export function normalizeExposure(params = {}) {
  const contrast = Number(params.contrast);
  return {
    brightness: clamp(Number(params.brightness) || 0, -30, 30),
    contrast: clamp(Number.isFinite(contrast) ? contrast : 103, 70, 135),
    highlights: clamp(Number(params.highlights) || 0, -100, 100),
    shadows: clamp(Number(params.shadows) || 0, -100, 100),
    toneMapping: params.toneMapping !== false,
  };
}

/** Soft shoulder that keeps 0->0 and 1->1 while rolling off the top highlights. */
function shoulder(x) {
  const knee = 0.8;
  if (x <= knee) return x;
  const t = (x - knee) / (1 - knee);
  if (t <= 1) return knee + (1 - knee) * (2 * t - t * t);
  return 1;
}

export function buildToneLut(params = {}) {
  const p = normalizeExposure(params);
  const gain = Math.pow(2, (p.brightness / 30) * 0.8);
  const contrast = p.contrast / 100;
  const hl = p.highlights / 100;
  const sh = p.shadows / 100;
  const lut = new Uint8ClampedArray(256);

  for (let i = 0; i < 256; i++) {
    let x = (i / 255) * gain;
    if (p.toneMapping) x = shoulder(x);

    if (sh !== 0) x += sh * 0.22 * Math.pow(1 - x, 2);
    if (hl !== 0) {
      const mask = smoothstep(0.5, 1, clamp(x, 0, 1));
      x += hl * 0.24 * mask * (hl > 0 ? 1 - x : x);
    }
    x = 0.5 + (x - 0.5) * contrast;
    lut[i] = Math.round(clamp(x, 0, 1) * 255);
  }
  return lut;
}

/** Applies exposure/tone LUT in place on {data, width, height}. Returns imageData. */
export function applyExposure(imageData, params = {}) {
  const lut = buildToneLut(params);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = lut[d[i]];
    d[i + 1] = lut[d[i + 1]];
    d[i + 2] = lut[d[i + 2]];
  }
  return imageData;
}

export function meterLuminance(imageData) {
  const d = imageData.data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < d.length; i += 4 * 4) {
    sum += d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
    count += 1;
  }
  return count ? sum / count / 255 : 0;
}

/** Suggested EV correction (clamped ±1 EV) to bring mean luma toward target. */
export function autoExposureEV(imageData, target = 0.45) {
  const mean = meterLuminance(imageData);
  if (mean <= 0.004) return 0;
  return clamp(Math.log2(target / mean), -1, 1);
}

/** Applies an EV correction in place (exposure only, neutral tone parameters). */
export function applyExposureEV(imageData, ev = 0) {
  const clamped = clamp(Number(ev) || 0, -2, 2);
  const d = imageData.data;
  // 1 EV = 2x linear gain approximated in display space with a gentle highlight shoulder.
  const gain = Math.pow(2, clamped);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = clamp(Math.round(d[i] * gain), 0, 255);
    d[i + 1] = clamp(Math.round(d[i + 1] * gain), 0, 255);
    d[i + 2] = clamp(Math.round(d[i + 2] * gain), 0, 255);
  }
  return imageData;
}
