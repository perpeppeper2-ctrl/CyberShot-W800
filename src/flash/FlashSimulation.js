// Software flash simulation — brightens a centered subject with inverse-square
// like falloff and dims the background. It never drives the device LED flash.
import { clamp } from '../utils/ImageUtils.js';

export const FLASH_PRESETS = Object.freeze({
  auto: { label: 'AUTO', strength: 0.6, subjectBoost: 0.95, falloff: 0.4, backgroundDim: 0.25, radius: 0.6, centerY: 0.42, warmth: 0.06 },
  on: { label: 'ON', strength: 0.85, subjectBoost: 1.05, falloff: 0.5, backgroundDim: 0.4, radius: 0.55, centerY: 0.42, warmth: 0.08 },
  indoor: { label: 'INDOOR', strength: 0.78, subjectBoost: 1.0, falloff: 0.5, backgroundDim: 0.38, radius: 0.55, centerY: 0.4, warmth: 0.09 },
  off: { label: 'OFF', strength: 0, subjectBoost: 0, falloff: 0, backgroundDim: 0, radius: 0.6, centerY: 0.42, warmth: 0 },
});

export const AUTO_FLASH_THRESHOLD = 0.34;

const INACTIVE = Object.freeze({
  active: false, strength: 0, subjectBoost: 0, falloff: 0, backgroundDim: 0, radius: 0.6, centerY: 0.42, warmth: 0,
});

/** Decides whether the simulated flash fires and returns its parameters. */
export function resolveFlashPlan({ mode = 'auto', intensity = 65, ambientLuma = 0.5 } = {}) {
  if (mode === 'off' || !FLASH_PRESETS[mode] || !Number.isFinite(Number(ambientLuma))) {
    return { ...INACTIVE };
  }
  if (mode === 'auto' && ambientLuma >= AUTO_FLASH_THRESHOLD) return { ...INACTIVE };

  const preset = FLASH_PRESETS[mode];
  const scale = clamp((Number(intensity) || 0) / 60, 0, 1.5);
  const strength = clamp(preset.strength * scale, 0, 1);
  if (strength <= 0.001) return { ...INACTIVE };
  return {
    active: true,
    mode,
    strength,
    subjectBoost: preset.subjectBoost,
    falloff: preset.falloff,
    backgroundDim: preset.backgroundDim,
    radius: preset.radius,
    centerY: preset.centerY,
    warmth: preset.warmth,
  };
}

/** Applies the simulated flash in place on {data, width, height}. */
export function applyFlash(imageData, plan) {
  if (!plan || !plan.active) return imageData;
  const { data, width, height } = plan.width && plan.data ? plan : imageData;
  const { strength, subjectBoost, falloff, backgroundDim, radius, centerY, warmth } = plan;
  const aspect = height / width;
  const row = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    const dy = (y / Math.max(1, height - 1) - centerY) * aspect;
    row[y] = Math.exp(-((dy / radius) ** 2) * (1 + falloff));
  }

  for (let y = 0; y < height; y++) {
    const ry = row[y];
    for (let x = 0; x < width; x++) {
      const dx = x / Math.max(1, width - 1) - 0.5;
      const w = ry * Math.exp(-((dx / radius) ** 2) * (1 + falloff));
      const i = (y * width + x) * 4;
      const luma = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
      // Reduce gain on already bright pixels so highlights roll off rather than clip flat.
      const headroom = 1 - clamp(luma, 0, 1) * 0.4;
      const gain = 1 + strength * w * subjectBoost * headroom;
      const bg = 1 - strength * backgroundDim * (1 - w);
      const tint = 1 + warmth * w;
      data[i] = clamp(data[i] * gain * bg * tint, 0, 255);
      data[i + 1] = clamp(data[i + 1] * gain * bg * (1 + (tint - 1) * 0.4), 0, 255);
      data[i + 2] = clamp(data[i + 2] * gain * bg * (1 - (tint - 1) * 0.5), 0, 255);
    }
  }
  return imageData;
}
