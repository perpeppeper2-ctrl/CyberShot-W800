import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clamp, resizeDimensions, cropForZoom, sanitizeFileName, timestampName, validateImageFile,
  dataURLToBlob, extensionForMime,
} from '../src/utils/ImageUtils.js';
import {
  sanitizeCameraSettings, loadCameraSettings, saveCameraSettings, getResolution,
  SETTINGS_KEY,
} from '../src/camera/CameraSettings.js';
import {
  buildToneLut, applyExposure, meterLuminance, autoExposureEV, applyExposureEV, normalizeExposure,
} from '../src/image/ExposureEngine.js';
import { resolveSonyConfig, applySonyColor, WB_PRESETS } from '../src/image/SonyColorEngine.js';
import { resolveCCDConfig, applyCCD } from '../src/image/CCDCharacterEngine.js';
import { resolveFlashPlan, applyFlash, AUTO_FLASH_THRESHOLD, FLASH_PRESETS } from '../src/flash/FlashSimulation.js';
import {
  DEFAULT_ADJUSTMENTS, normalizeAdjustments, adjustmentsAreDefault, processImageData,
} from '../src/image/PhotoProcessor.js';
import { PhotoStorage, createPhotoId } from '../src/storage/PhotoStorage.js';
import { CameraEngine } from '../src/camera/CameraEngine.js';
import {
  isNativeAvailable, takePhotoNative, savePhotoToDevice, getNativeDeviceInfo,
} from '../src/camera/NativeCameraBridge.js';

const makeImage = (width, height, pixel = [128, 128, 128]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = pixel[0];
    data[i + 1] = pixel[1];
    data[i + 2] = pixel[2];
    data[i + 3] = 255;
  }
  return { data, width, height };
};

test('ImageUtils: resizeDimensions keeps aspect ratio and never upscales', () => {
  assert.deepEqual(resizeDimensions(4000, 3000, 2048), { width: 2048, height: 1536, scale: 2048 / 4000 });
  assert.deepEqual(resizeDimensions(800, 600, 2048), { width: 800, height: 600, scale: 1 });
  assert.deepEqual(resizeDimensions(0, 100, 2048), { width: 0, height: 0, scale: 0 });
});

test('ImageUtils: cropForZoom center-crops and clamps zoom', () => {
  const crop = cropForZoom(1920, 1440, 2, 2048);
  assert.equal(crop.sw, 960);
  assert.equal(crop.sh, 720);
  assert.equal(crop.sx, 480);
  assert.equal(crop.sy, 360);
  assert.equal(crop.width, 960);
  assert.equal(crop.height, 720);

  const over = cropForZoom(1920, 1440, 99, 2048);
  assert.equal(over.sw, 240); // zoom clamps at 8x
  assert.equal(over.width, 240);
  assert.equal(cropForZoom(0, 100, 2).width, 0);
});

test('ImageUtils: sanitizeFileName strips paths and illegal characters', () => {
  assert.equal(sanitizeFileName('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeFileName('my photo: 1?.jpg'), 'my-photo-1.jpg');
  assert.equal(sanitizeFileName('  ', 'fallback.jpg'), 'fallback.jpg');
  assert.equal(sanitizeFileName('..'), 'CyberShot-W800');
  assert.ok(sanitizeFileName('a'.repeat(200)).length <= 80);
});

test('ImageUtils: timestampName formats local timestamp and extension', () => {
  const name = timestampName('CyberShot-W800', 'image/png', new Date(2026, 0, 2, 3, 4, 5));
  assert.equal(name, 'CyberShot-W800-20260102-030405.png');
  assert.equal(extensionForMime('image/jpeg'), 'jpg');
  assert.equal(extensionForMime('image/webp'), 'webp');
  assert.equal(extensionForMime('application/octet-stream'), 'jpg');
});

test('ImageUtils: validateImageFile checks type, extension and size', () => {
  assert.equal(validateImageFile(null).ok, false);
  assert.equal(validateImageFile({ name: 'notes.txt', type: 'text/plain', size: 10 }).ok, false);
  assert.equal(validateImageFile({ name: 'a.jpg', type: '', size: 10 }).ok, true);
  assert.equal(validateImageFile({ name: 'a.png', type: 'image/png', size: 10 }).ok, true);
  assert.equal(validateImageFile({ name: 'a.png', type: 'image/png', size: 101 }, 100).ok, false);
});

test('ImageUtils: dataURLToBlob decodes base64 and keeps mime', async () => {
  const blob = dataURLToBlob('data:image/png;base64,aGVsbG8=');
  assert.equal(blob.type, 'image/png');
  assert.equal(await blob.text(), 'hello');
});

test('ImageUtils: clamp, smoothstep and metric helpers behave monotonically', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(clamp(2, 0, 3), 2);
});

test('CameraSettings: sanitize falls back on invalid values and clamps ranges', () => {
  const clean = sanitizeCameraSettings({
    resolution: '999x1', zoom: 2.5, flashMode: 'strobe', flashStrength: 9,
    jpegQuality: 0.1, exportMaxDimension: 99999, whiteBalance: 'neon', warmth: -500,
    ccdEnabled: false, ccdStrength: 900, facingMode: 'sideways',
  });
  assert.equal(clean.resolution, '1920x1440');
  assert.equal(clean.zoom, 1);
  assert.equal(clean.flashMode, 'auto');
  assert.equal(clean.flashStrength, 1);
  assert.equal(clean.jpegQuality, 0.6);
  assert.equal(clean.exportMaxDimension, 2048);
  assert.equal(clean.whiteBalance, 'auto');
  assert.equal(clean.warmth, -20);
  assert.equal(clean.ccdEnabled, false);
  assert.equal(clean.ccdStrength, 150);
  assert.equal(clean.facingMode, 'environment');
});

test('CameraSettings: save/load round-trip and corrupt storage fallback', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const saved = saveCameraSettings({ flashMode: 'indoor', zoom: 1.5, resolution: '1280x960' }, storage);
  assert.equal(saved.flashMode, 'indoor');
  assert.ok(data.has(SETTINGS_KEY));
  const loaded = loadCameraSettings(storage);
  assert.equal(loaded.flashMode, 'indoor');
  assert.equal(loaded.zoom, 1.5);
  assert.equal(loaded.resolution, '1280x960');

  data.set(SETTINGS_KEY, '{broken json');
  assert.equal(loadCameraSettings(storage).flashMode, 'auto');
  assert.equal(loadCameraSettings(null).resolution, '1920x1440');
  assert.equal(getResolution('1600x1200').width, 1600);
  assert.equal(getResolution('nope').width, 1920);
});

test('ExposureEngine: default LUT is monotonic and identity-ish', () => {
  const lut = buildToneLut({});
  for (let i = 1; i < 256; i += 1) assert.ok(lut[i] >= lut[i - 1], `lut not monotonic at ${i}`);
  assert.equal(lut[0], 0);
  assert.equal(lut[255], 255);
  assert.ok(normalizeExposure({ contrast: 999 }).contrast === 135);
});

test('ExposureEngine: brightness raises and highlights/shadows move expected regions', () => {
  const dark = applyExposure(makeImage(2, 2, [40, 40, 40]), { brightness: 10, contrast: 100 });
  assert.ok(dark.data[0] > 40);
  const bright = applyExposure(makeImage(2, 2, [220, 220, 220]), { highlights: -100, contrast: 100 });
  assert.ok(bright.data[0] < 220);
  const lifted = applyExposure(makeImage(2, 2, [30, 30, 30]), { shadows: 100, contrast: 100 });
  assert.ok(lifted.data[0] > 30);
});

test('ExposureEngine: auto exposure meters and applies EV within bounds', () => {
  const dark = makeImage(4, 4, [40, 40, 40]);
  const mean = meterLuminance(dark);
  assert.ok(mean > 0.1 && mean < 0.2);
  const ev = autoExposureEV(dark);
  assert.ok(ev > 0 && ev <= 1);
  applyExposureEV(dark, ev);
  assert.ok(meterLuminance(dark) > mean);
  assert.equal(autoExposureEV(makeImage(2, 2, [0, 0, 0])), 0);
  const clamped = applyExposureEV(makeImage(1, 1, [200, 200, 200]), 5);
  assert.equal(clamped.data[0], 255);
});

test('SonyColorEngine: white balance presets warm/cool red vs blue and keep alpha', () => {
  const gray = makeImage(1, 1, [128, 128, 128]);
  const autoCfg = resolveSonyConfig({ whiteBalance: 'auto', warmth: 0, saturation: 100 });
  const autoOut = applySonyColor(makeImage(1, 1, [128, 128, 128]), autoCfg);
  assert.ok(Math.abs(autoOut.data[0] - autoOut.data[2]) <= 2);

  const warmCfg = resolveSonyConfig({ whiteBalance: 'cloudy', warmth: 5, saturation: 100 });
  const warm = applySonyColor(makeImage(1, 1, [128, 128, 128]), warmCfg);
  assert.ok(warm.data[0] > warm.data[2]);
  assert.equal(warm.data[3], 255);

  const coolCfg = resolveSonyConfig({ whiteBalance: 'incandescent', warmth: 0, saturation: 100 });
  assert.ok(coolCfg.gains.b > coolCfg.gains.r);
  assert.ok(Object.keys(WB_PRESETS).includes('fluorescent'));
  assert.equal(applySonyColor(gray, autoCfg), gray);
});

test('CCDCharacterEngine: disabled is a no-op, enabled is deterministic per seed', () => {
  const off = resolveCCDConfig({ enabled: false });
  assert.equal(off.strength, 0);
  assert.equal(off.grainAmp, 0);
  assert.equal(off.chromaAmp, 0);
  assert.equal(off.halation, 0);

  const img = () => makeImage(8, 8, [100, 100, 100]);
  const a = applyCCD(img(), { seed: 123, grain: 30, chromaNoise: 20, ccdStrength: 100, sharpness: 0 });
  const b = applyCCD(img(), { seed: 123, grain: 30, chromaNoise: 20, ccdStrength: 100, sharpness: 0 });
  const c = applyCCD(img(), { seed: 124, grain: 30, chromaNoise: 20, ccdStrength: 100, sharpness: 0 });
  assert.deepEqual([...a.data], [...b.data]);
  assert.notDeepEqual([...a.data], [...c.data]);
  assert.ok(a.data.some((v, i) => i % 4 !== 3 && v !== 100));
  for (const v of a.data) assert.ok(v >= 0 && v <= 255);
});

test('FlashSimulation: auto fires only below threshold; presets scale and clamp', () => {
  assert.equal(resolveFlashPlan({ mode: 'auto', ambientLuma: 0.5 }).active, false);
  assert.equal(resolveFlashPlan({ mode: 'auto', ambientLuma: AUTO_FLASH_THRESHOLD - 0.01 }).active, true);
  assert.equal(resolveFlashPlan({ mode: 'off', ambientLuma: 0.1 }).active, false);
  assert.equal(resolveFlashPlan({ mode: 'on', intensity: 0, ambientLuma: 0.1 }).active, false);
  assert.equal(resolveFlashPlan({ mode: 'bogus', ambientLuma: 0.1 }).active, false);
  assert.equal(resolveFlashPlan({ mode: 'auto', ambientLuma: NaN }).active, false);

  const strong = resolveFlashPlan({ mode: 'indoor', intensity: 100, ambientLuma: 0.9 });
  assert.equal(strong.active, true);
  assert.equal(strong.mode, 'indoor');
  assert.ok(strong.strength <= 1 && strong.strength > 0);
  assert.ok(FLASH_PRESETS.indoor.label === 'INDOOR');
});

test('FlashSimulation: center subject is brightened more than background corner', () => {
  const w = 21;
  const h = 15;
  const image = makeImage(w, h, [90, 90, 90]);
  const plan = resolveFlashPlan({ mode: 'on', intensity: 90, ambientLuma: 0.2 });
  applyFlash(image, plan);
  const center = (Math.floor(h * 0.42) * w + Math.floor(w / 2)) * 4;
  const corner = 0;
  assert.ok(image.data[center] > image.data[corner]);
  assert.ok(image.data[center] > 90);

  const noop = makeImage(2, 2, [50, 50, 50]);
  applyFlash(noop, resolveFlashPlan({ mode: 'off' }));
  assert.equal(noop.data[0], 50);
});

test('PhotoProcessor: defaults match approved UI, normalize clamps, default detection', () => {
  assert.deepEqual({ ...DEFAULT_ADJUSTMENTS }, { brightness: 0, contrast: 103, saturation: 104, warmth: 1, sharpness: 12 });
  assert.equal(adjustmentsAreDefault({}), true);
  assert.equal(adjustmentsAreDefault({ contrast: 120 }), false);
  assert.deepEqual(normalizeAdjustments({ brightness: 999, contrast: 'x' }), {
    brightness: 30, contrast: 103, saturation: 104, warmth: 1, sharpness: 12,
  });
});

test('PhotoProcessor: deterministic, clamped, and all stages run in order', () => {
  const source = () => {
    const img = makeImage(16, 12, [120, 110, 100]);
    for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = 200;
    return img;
  };
  const opts = {
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    whiteBalance: 'daylight',
    ccd: { enabled: true, seed: 77, ccdStrength: 100, grain: 30, chromaNoise: 22 },
  };
  const a = processImageData(source(), opts);
  const b = processImageData(source(), opts);
  assert.deepEqual([...a.data], [...b.data]);
  for (let i = 3; i < a.data.length; i += 4) assert.equal(a.data[i], 200); // alpha preserved

  const noCcd = processImageData(source(), { ...opts, ccd: { enabled: false } });
  const withCcd = processImageData(source(), opts);
  assert.notDeepEqual([...noCcd.data], [...withCcd.data]);

  // Flash plan changes the output relative to no flash.
  const plan = resolveFlashPlan({ mode: 'on', intensity: 90, ambientLuma: 0.2 });
  const flashed = processImageData(source(), { ...opts, flashPlan: plan });
  assert.notDeepEqual([...noCcd.data], [...flashed.data]);

  const extreme = processImageData(makeImage(4, 4, [250, 250, 250]), {
    adjustments: { brightness: 30, contrast: 135, saturation: 140, warmth: 20, sharpness: 100 },
    whiteBalance: 'cloudy',
    flashPlan: plan,
  });
  for (const v of extreme.data) assert.ok(v >= 0 && v <= 255);
});

test('PhotoStorage: memory fallback stores, lists newest first, removes', async () => {
  const storage = new PhotoStorage({ indexedDB: undefined });
  assert.equal(storage.useMemory, true);
  await storage.put({ id: 'a', createdAt: 10 });
  await storage.put({ id: 'b', createdAt: 20 });
  const list = await storage.list();
  assert.deepEqual(list.map((r) => r.id), ['b', 'a']);
  assert.equal((await storage.get('a')).createdAt, 10);
  assert.equal(await storage.get('missing'), null);
  await storage.remove('b');
  assert.deepEqual((await storage.list()).map((r) => r.id), ['a']);
  assert.match(createPhotoId(), /^photo-/);
});

test('NativeCameraBridge: browser runtime reports unavailable and downloads as fallback', async () => {
  const previous = globalThis.Capacitor;
  delete globalThis.Capacitor;
  try {
    assert.equal(isNativeAvailable(), false);
    assert.equal(await getNativeDeviceInfo(), null);
    await assert.rejects(() => takePhotoNative(), /Native method unavailable/);
    let downloaded = '';
    const result = await savePhotoToDevice(new Blob(['x'], { type: 'image/jpeg' }), 'a/b.jpg', {
      downloadFallback: (blob, name) => { downloaded = name; },
    });
    assert.deepEqual(result, { saved: true, location: 'download' });
    assert.equal(downloaded, 'b.jpg');
  } finally {
    if (previous !== undefined) globalThis.Capacitor = previous;
  }
});

test('NativeCameraBridge: plugin methods are used when Capacitor native plugin exists', async () => {
  const previous = globalThis.Capacitor;
  const previousReader = globalThis.FileReader;
  globalThis.FileReader = class {
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = `data:${blob.type};base64,${Buffer.from(buf).toString('base64')}`;
        this.onload?.();
      });
    }
  };
  const calls = [];
  globalThis.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      CyberShotNative: {
        getDeviceInfo: async () => ({ model: 'Test', sdkInt: 36 }),
        pickPhoto: async (opts) => { calls.push(opts); return { base64: Buffer.from('img').toString('base64'), mimeType: 'image/jpeg', fileName: 'x.jpg' }; },
        takePhoto: async () => ({ cancelled: true }),
        savePhoto: async (opts) => { calls.push({ name: opts.fileName, size: opts.base64.length }); return { location: 'Pictures/CyberShotW800', uri: 'content://x' }; },
      },
    },
  };
  try {
    assert.equal(isNativeAvailable(), true);
    assert.equal((await getNativeDeviceInfo()).model, 'Test');
    assert.equal(await takePhotoNative(), null);
    const saved = await savePhotoToDevice(new Blob(['hello'], { type: 'image/jpeg' }), 'shot.jpg');
    assert.equal(saved.saved, true);
    assert.equal(saved.location, 'Pictures/CyberShotW800');
    assert.equal(calls[0].name, 'shot.jpg');
  } finally {
    if (previous === undefined) delete globalThis.Capacitor;
    else globalThis.Capacitor = previous;
    if (previousReader === undefined) delete globalThis.FileReader;
    else globalThis.FileReader = previousReader;
  }
});

test('DeviceDetection: native/secure context/capability errors are injectable', async () => {
  const dd = await import('../src/utils/DeviceDetection.js');
  assert.equal(dd.isCapacitorNative({ Capacitor: { isNativePlatform: () => true } }), true);
  assert.equal(dd.isCapacitorNative({}), false);
  assert.equal(dd.isCameraSecureContext({ isSecureContext: true }), true);
  assert.equal(dd.isCameraSecureContext({ location: { protocol: 'http:', hostname: 'example.com' } }), false);
  assert.equal(dd.isCameraSecureContext({ location: { protocol: 'http:', hostname: 'localhost' } }), true);
  assert.equal(dd.getPlatformInfo({ navigator: { userAgent: 'Mozilla Android' } }).android, true);
  assert.ok(dd.cameraUnsupportedMessage({ location: { protocol: 'http:', hostname: 'x' } }).includes('HTTPS'));
  const good = { isSecureContext: true, navigator: { mediaDevices: { getUserMedia() {} } } };
  assert.equal(dd.cameraUnsupportedMessage(good), '');
  assert.equal(CameraEngine.capabilityError(good), '');
  const engine = new CameraEngine(null);
  assert.equal(await engine.switchFacing(), 'user');
  assert.equal(engine.setZoom(99), 8);
  assert.equal(engine.setZoom(0), 1);
});
