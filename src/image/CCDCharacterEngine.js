// CCD character simulation: fine luminance grain, coarse chroma noise, edge
// sharpening and warm highlight halation. Deterministic per seed for stable previews.
import { clamp } from '../utils/ImageUtils.js';

export const CCD_DEFAULTS = Object.freeze({
  enabled: true,
  seed: 0x800,
  ccdStrength: 100, // 0..150
  grain: 30, // 0..100
  chromaNoise: 25, // 0..100
  sharpness: 12, // 0..100
});

export function resolveCCDConfig(params = {}) {
  const enabled = params.enabled !== false;
  const strength = enabled ? clamp((Number(params.ccdStrength ?? 100) || 0) / 100, 0, 1.5) : 0;
  return {
    seed: (Number(params.seed) || 0x800) >>> 0,
    strength,
    grainAmp: clamp((Number(params.grain ?? 30) || 0) / 100, 0, 1.5) * 0.05 * 255 * strength,
    chromaAmp: clamp((Number(params.chromaNoise ?? 25) || 0) / 100, 0, 1.5) * 0.035 * 255 * strength,
    sharpen: clamp((Number(params.sharpness ?? 12) || 0) / 100, 0, 1) * 0.9,
    halation: strength * 0.09,
  };
}

function hash2(x, y, seed) {
  let h = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Applies CCD character in place on {data, width, height}. Returns imageData. */
export function applyCCD(imageData, params = {}) {
  const cfg = resolveCCDConfig(params);
  const { grainAmp, chromaAmp, sharpen, halation, strength, seed } = cfg;
  if (grainAmp === 0 && chromaAmp === 0 && sharpen === 0 && halation === 0) return imageData;

  const { data, width, height } = imageData;
  const luma = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < luma.length; p++, i += 4) {
    luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }

  for (let y = 0; y < height; y++) {
    const up = y > 0 ? y - 1 : y;
    const down = y < height - 1 ? y + 1 : y;
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = p * 4;
      const left = x > 0 ? x - 1 : x;
      const right = x < width - 1 ? x + 1 : x;
      const c = luma[p];
      const nSum = luma[y * width + left] + luma[y * width + right] + luma[up * width + x] + luma[down * width + x];
      const nAvg = nSum * 0.25;
      const ln = c / 255;

      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (sharpen > 0) {
        const detail = c - nAvg;
        const delta = detail * sharpen * 1.4;
        r += delta;
        g += delta;
        b += delta;
      }

      if (halation > 0 && nAvg > 190) {
        const glow = ((nAvg - 190) / 65) * halation;
        r += glow * 34;
        g += glow * 22;
        b += glow * 9;
      }

      if (grainAmp > 0) {
        const noise = (hash2(x, y, seed) + hash2(x, y, seed + 101) - 1) * grainAmp * (1 - 0.6 * ln);
        r += noise;
        g += noise;
        b += noise;
      }

      if (chromaAmp > 0) {
        const cx = x >> 1;
        const cy = y >> 1;
        const weight = chromaAmp * (1 - 0.5 * ln);
        const cr = hash2(cx, cy, seed + 7) * 2 - 1;
        const cb = hash2(cx, cy, seed + 13) * 2 - 1;
        r += cr * weight;
        g -= (cr + cb) * 0.35 * weight;
        b += cb * weight;
      }

      data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
  return imageData;
}
