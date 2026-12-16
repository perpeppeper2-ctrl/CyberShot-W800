// Thin access layer for the native CyberShotNative Capacitor plugin (no bare imports,
// so the app also runs as plain ES modules on GitHub Pages).

export function isNativePlatform() {
  try {
    return Boolean(globalThis.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function getNativePlugin() {
  try {
    const plugin = globalThis.Capacitor?.Plugins?.CyberShotNative;
    return isNativePlatform() && plugin ? plugin : null;
  } catch {
    return null;
  }
}

export async function callNative(method, options = {}) {
  const plugin = getNativePlugin();
  if (!plugin || typeof plugin[method] !== 'function') {
    throw new Error(`Native method unavailable: ${method}`);
  }
  return plugin[method](options);
}

export async function getDeviceInfo() {
  const plugin = getNativePlugin();
  if (!plugin?.getDeviceInfo) return null;
  try {
    return await plugin.getDeviceInfo();
  } catch {
    return null;
  }
}
