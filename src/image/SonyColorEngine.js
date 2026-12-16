// W800-inspired color rendering. Software simulation only — parameters are
// engineering estimates for a compact-CCD look, not Sony sensor data or profiles.
import { clamp, smoothstep } from '../utils/ImageUtils.js';

export const WB_PRESETS = Object.freeze({
  auto: { label: 'WB AUTO', r: 1, g: 1, b: 1 },
  daylight: { label: 'DAYLIGHT', r: 1.025, g: 1.0, b: 0.975 },
  cloudy: { label: 'CLOUDY', r: 1.055, g: 1.005, b: 0.94 },
  incandescent: { label: 'TUNGSTEN', r: 0.9, g: 1.0, b: 1.16 },
  fluorescent: { label: 'FLUORESCENT', r: 0.97, g: 1.03, b: 1.04 },
});

export const AUTHENTIC_STYLE = Object.freeze({
  name: 'authentic',
  // Color-correction matrix; each row sums to 1 so neutral grays stay neutral.
  matrix: Object.freeze([
    1.035, -0.025, -0.010,
    -0.012, 1.022, -0.010,
    -0.005, -0.015, 1.020,
  ]),
  vibrance: 0.08,
  shadowTint: Object.freeze({ r: -0.006, g: 0.006, b: 0.010 }),
  highlightTint: Object.freeze({ r: 0.012, g: 0.006, b: -0.008 }),
});

// saturation is a percentage (100 = neutral); warmth/tint follow the editor ranges -20..20.
export function resolveSonyConfig({ whiteBalance = 'auto', rgbGain = null, warmth = 0, tint = 0, saturation = 100 } = {}) {
  const preset = WB_PRESETS[whiteBalance] || WB_PRESETS.auto;
  const tempN = clamp((Number(warmth) || 0) / 20, -1, 1);
  const tintN = clamp((Number(tint) || 0) / 20, -1, 1);
  const rgb = {
    r: clamp(Number(rgbGain?.r ?? 1), 0.5, 1.5),
    g: clamp(Number(rgbGain?.g ?? 1), 0.5, 1.5),
    b: clamp(Number(rgbGain?.b ?? 1), 0.5, 1.5),
  };
  const sat = clamp((Number(saturation) || 100) / 100, 0.4, 1.8);

  return {
    gains: {
      r: preset.r * (1 + tempN * 0.12) * (1 + tintN * 0.05) * rgb.r,
      g: preset.g * (1 - tintN * 0.1) * rgb.g,
      b: preset.b * (1 - tempN * 0.12) * (1 + tintN * 0.05) * rgb.b,
    },
    matrix: AUTHENTIC_STYLE.matrix,
    saturation: sat,
    vibrance: AUTHENTIC_STYLE.vibrance,
    shadowTint: AUTHENTIC_STYLE.shadowTint,
    highlightTint: AUTHENTIC_STYLE.highlightTint,
  };
}

/** Applies white balance, RGB gains, matrix correction, saturation and split tones in place. */
export function applySonyColor(imageData, config) {
  const { gains, matrix: m, saturation, vibrance, shadowTint, highlightTint } = config;
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = (d[i] / 255) * gains.r;
    let g = (d[i + 1] / 255) * gains.g;
    let b = (d[i + 2] / 255) * gains.b;

    const mr = m[0] * r + m[1] * g + m[2] * b;
    const mg = m[3] * r + m[4] * g + m[5] * b;
    const mb = m[6] * r + m[7] * g + m[8] * b;
    r = mr;
    g = mg;
    b = mb;

    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = clamp(Math.max(r, g, b) - Math.min(r, g, b), 0, 1);
    const sat = saturation * (1 + vibrance * (1 - chroma));
    r = luma + (r - luma) * sat;
    g = luma + (g - luma) * sat;
    b = luma + (b - luma) * sat;

    const l = clamp(luma, 0, 1);
    const shMask = Math.pow(1 - l, 2);
    const hlMask = smoothstep(0.55, 1, l);
    r += shadowTint.r * shMask + highlightTint.r * hlMask;
    g += shadowTint.g * shMask + highlightTint.g * hlMask;
    b += shadowTint.b * shMask + highlightTint.b * hlMask;

    d[i] = Math.round(clamp(r, 0, 1) * 255);
    d[i + 1] = Math.round(clamp(g, 0, 1) * 255);
    d[i + 2] = Math.round(clamp(b, 0, 1) * 255);
  }
  return imageData;
}

export { applySonyColor as applyColorEngine };
