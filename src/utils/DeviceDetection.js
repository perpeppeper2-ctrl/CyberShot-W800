// Platform and capability detection with injectable globals for tests.

export function isCapacitorNative(globalObj = globalThis) {
  try {
    return Boolean(globalObj?.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function hasLiveCamera(globalObj = globalThis) {
  return Boolean(globalObj?.navigator?.mediaDevices?.getUserMedia);
}

export function isCameraSecureContext(globalObj = globalThis) {
  if (isCapacitorNative(globalObj)) return true;
  if (globalObj?.isSecureContext === true) return true;
  const location = globalObj?.location;
  if (!location) return false;
  const protocol = location.protocol;
  const host = location.hostname;
  return protocol === 'https:' || host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function getPlatformInfo(globalObj = globalThis) {
  const nav = globalObj?.navigator;
  const ua = String(nav?.userAgent || '');
  return {
    native: isCapacitorNative(globalObj),
    touch: Boolean(nav && ('ontouchstart' in globalObj || (nav.maxTouchPoints || 0) > 0)),
    mobile: /Android|iPhone|iPad|iPod|Mobile/i.test(ua),
    android: /Android/i.test(ua),
    userAgent: ua,
  };
}

export function cameraUnsupportedMessage(globalObj = globalThis) {
  if (!isCameraSecureContext(globalObj)) {
    return 'ต้องเปิดผ่าน HTTPS หรือ localhost เพื่อใช้กล้องสด';
  }
  if (!hasLiveCamera(globalObj)) {
    return 'เบราว์เซอร์นี้ไม่รองรับกล้องสด (MediaDevices API)';
  }
  return '';
}
