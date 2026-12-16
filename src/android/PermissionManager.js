// Camera permission helpers for browser and native Capacitor runtimes.
import { getNativePlugin, isNativePlatform } from './AndroidBridge.js';

export async function getCameraPermissionStatus(navigatorRef = globalThis.navigator) {
  const plugin = getNativePlugin();
  if (isNativePlatform() && plugin?.checkCameraPermission) {
    try {
      const result = await plugin.checkCameraPermission();
      return result?.granted ? 'granted' : 'prompt';
    } catch {
      return 'prompt';
    }
  }
  try {
    const status = await navigatorRef?.permissions?.query?.({ name: 'camera' });
    return status?.state || 'prompt';
  } catch {
    return 'prompt';
  }
}

/** Resolves true when camera permission is granted; never throws. */
export async function ensureCameraPermission(navigatorRef = globalThis.navigator) {
  const plugin = getNativePlugin();
  if (isNativePlatform() && plugin?.requestCameraPermission) {
    try {
      const result = await plugin.requestCameraPermission();
      return Boolean(result?.granted);
    } catch {
      return false;
    }
  }
  const current = await getCameraPermissionStatus(navigatorRef);
  // On the web getUserMedia itself triggers the permission prompt.
  return current !== 'denied';
}

export class PermissionManager {
  constructor({ navigatorRef = globalThis.navigator } = {}) {
    this.nav = navigatorRef;
  }

  async status() {
    const state = await getCameraPermissionStatus(this.nav);
    return { state, native: isNativePlatform() };
  }

  requestCamera() {
    return ensureCameraPermission(this.nav).then((granted) => ({ granted }));
  }
}

export function describeCameraError(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'กรุณาอนุญาตสิทธิ์กล้องในการตั้งค่าแอปหรือเบราว์เซอร์';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'ไม่พบกล้องบนอุปกรณ์นี้';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'กล้องถูกใช้งานโดยแอปอื่นอยู่';
  }
  if (name === 'OverconstrainedError') {
    return 'กล้องไม่รองรับความละเอียดที่เลือก';
  }
  return error?.message || 'เปิดกล้องไม่สำเร็จ';
}
