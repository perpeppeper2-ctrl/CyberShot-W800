// Native Android bridge for system camera capture, gallery picker and MediaStore save.
import { callNative, getNativePlugin, isNativePlatform } from '../android/AndroidBridge.js';
import { blobToBase64, dataURLToBlob, sanitizeFileName } from '../utils/ImageUtils.js';

export function isNativeAvailable() {
  return isNativePlatform() && Boolean(getNativePlugin());
}

export async function canUseNativeMethods() {
  return isNativeAvailable();
}

/** Opens the Android camera app (fallback when live view is unavailable). */
export async function takePhotoNative() {
  const result = await callNative('takePhoto');
  if (!result || result.cancelled || !result.base64) return null;
  const mimeType = result.mimeType || 'image/jpeg';
  const blob = dataURLToBlob(`data:${mimeType};base64,${result.base64}`);
  return { blob, mimeType, name: result.fileName || `CyberShot-W800-${Date.now()}.jpg` };
}

/** Opens the Android image picker. */
export async function pickPhotoNative() {
  const result = await callNative('pickPhoto');
  if (!result || result.cancelled || !result.base64) return null;
  const mimeType = result.mimeType || 'image/jpeg';
  const blob = dataURLToBlob(`data:${mimeType};base64,${result.base64}`);
  return { blob, mimeType, name: result.fileName || `Imported-${Date.now()}.jpg` };
}

/**
 * Saves a photo to the device: MediaStore Pictures/CyberShotW800 on Android,
 * regular browser download elsewhere. Returns { saved: true, location }.
 */
export async function savePhotoToDevice(blob, fileName, { downloadFallback } = {}) {
  const safeName = sanitizeFileName(fileName || `CyberShot-W800-${Date.now()}.jpg`);
  if (isNativeAvailable()) {
    try {
      const base64 = await blobToBase64(blob);
      const result = await callNative('savePhoto', {
        base64,
        fileName: safeName,
        mimeType: blob.type || 'image/jpeg',
      });
      return { saved: true, location: result?.location || 'Pictures/CyberShotW800', uri: result?.uri || '' };
    } catch (error) {
      // Fall through to the web download path so the user still gets the file.
      console.warn('Native save failed; falling back to download', error);
    }
  }
  if (downloadFallback) {
    downloadFallback(blob, safeName);
    return { saved: true, location: 'download' };
  }
  return { saved: false, location: '' };
}

export async function getNativeDeviceInfo() {
  if (!isNativeAvailable()) return null;
  try {
    return await callNative('getDeviceInfo');
  } catch {
    return null;
  }
}
