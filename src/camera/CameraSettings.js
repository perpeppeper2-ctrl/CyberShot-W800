// Camera settings: validated, persisted and shared by the camera and capture pipeline.

export const SETTINGS_KEY = 'cybershot-w800:camera-settings:v1';

export const RESOLUTIONS = Object.freeze([
  { id: '1280x960', label: '1280 × 960 · 4:3', width: 1280, height: 960 },
  { id: '1600x1200', label: '1600 × 1200 · 4:3', width: 1600, height: 1200 },
  { id: '1920x1440', label: '1920 × 1440 · 4:3', width: 1920, height: 1440 },
]);

export const FLASH_MODES = Object.freeze(['off', 'auto', 'on', 'indoor']);
export const WHITE_BALANCES = Object.freeze(['auto', 'daylight', 'cloudy', 'incandescent', 'fluorescent']);
export const ZOOM_STEPS = Object.freeze([1, 1.5, 2, 3]);

export const DEFAULT_CAMERA_SETTINGS = Object.freeze({
  facingMode: 'environment',
  resolution: '1920x1440',
  jpegQuality: 0.94,
  exportMaxDimension: 2048,
  zoom: 1,
  flashMode: 'auto',
  flashStrength: 0.65,
  whiteBalance: 'auto',
  warmth: 1,
  ccdEnabled: true,
  ccdStrength: 100,
  style: 'authentic',
});

function numberInRange(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeCameraSettings(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const defaults = DEFAULT_CAMERA_SETTINGS;
  const resolution = RESOLUTIONS.some((r) => r.id === source.resolution) ? source.resolution : defaults.resolution;
  return {
    facingMode: source.facingMode === 'user' ? 'user' : 'environment',
    resolution,
    jpegQuality: numberInRange(source.jpegQuality, defaults.jpegQuality, 0.6, 0.98),
    exportMaxDimension: numberInRange(source.exportMaxDimension, defaults.exportMaxDimension, 1024, 2048),
    zoom: ZOOM_STEPS.includes(Number(source.zoom)) ? Number(source.zoom) : 1,
    flashMode: FLASH_MODES.includes(source.flashMode) ? source.flashMode : defaults.flashMode,
    flashStrength: numberInRange(source.flashStrength, defaults.flashStrength, 0, 1),
    whiteBalance: WHITE_BALANCES.includes(source.whiteBalance) ? source.whiteBalance : defaults.whiteBalance,
    warmth: numberInRange(source.warmth, defaults.warmth, -20, 20),
    ccdEnabled: source.ccdEnabled !== false,
    ccdStrength: numberInRange(source.ccdStrength, defaults.ccdStrength, 0, 150),
    style: 'authentic',
  };
}

export function loadCameraSettings(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_CAMERA_SETTINGS };
    return sanitizeCameraSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CAMERA_SETTINGS };
  }
}

export function saveCameraSettings(settings, storage = globalThis.localStorage) {
  const clean = sanitizeCameraSettings(settings);
  try {
    storage?.setItem?.(SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // Storage can be unavailable in private mode; settings still work for this session.
  }
  return clean;
}

export function getResolution(id) {
  return RESOLUTIONS.find((r) => r.id === id) || RESOLUTIONS[2];
}

export const FLASH_MODE_LABELS = Object.freeze({
  off: 'OFF',
  auto: 'AUTO',
  on: 'ON',
  indoor: 'INDOOR',
});
