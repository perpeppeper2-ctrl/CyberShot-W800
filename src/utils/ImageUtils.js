// Image helpers shared by camera, editor and storage. Pure helpers stay DOM-free for Node tests.

export const MAX_EXPORT_DIMENSION = 2048;
export const PREVIEW_MAX_DIMENSION = 900;
export const MAX_IMPORT_BYTES = 60 * 1024 * 1024;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function resizeDimensions(width, height, maxDimension) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || maxDimension <= 0) {
    return { width: 0, height: 0, scale: 0 };
  }
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

// Source rectangle for optical-style digital zoom (center crop) and capped output size.
export function cropForZoom(sourceWidth, sourceHeight, zoom = 1, maxDimension = MAX_EXPORT_DIMENSION) {
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth <= 0 || sourceHeight <= 0) {
    return { sx: 0, sy: 0, sw: 0, sh: 0, width: 0, height: 0 };
  }
  const z = clamp(Number(zoom) || 1, 1, 8);
  const sw = sourceWidth / z;
  const sh = sourceHeight / z;
  const out = resizeDimensions(sw, sh, maxDimension);
  return {
    sx: (sourceWidth - sw) / 2,
    sy: (sourceHeight - sh) / 2,
    sw,
    sh,
    width: out.width,
    height: out.height,
  };
}

export function sanitizeFileName(name, fallback = 'CyberShot-W800') {
  const base = String(name ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f<>:"|?*]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function extensionForMime(mimeType) {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return 'jpg';
}

export function timestampName(prefix = 'CyberShot-W800', mimeType = 'image/jpeg', date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${prefix}-${stamp}.${extensionForMime(mimeType)}`;
}

export function validateImageFile(file, maxBytes = MAX_IMPORT_BYTES) {
  if (!file) return { ok: false, error: 'ไม่พบไฟล์ภาพ' };
  const type = typeof file.type === 'string' ? file.type : '';
  const name = typeof file.name === 'string' ? file.name : '';
  const looksLikeImage = type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(name);
  if (!looksLikeImage) return { ok: false, error: 'รองรับเฉพาะไฟล์ภาพ (JPEG, PNG, WebP)' };
  if (Number.isFinite(file.size) && file.size > maxBytes) {
    return { ok: false, error: `ไฟล์ใหญ่เกินกำหนด (สูงสุด ${Math.round(maxBytes / 1024 / 1024)} MB)` };
  }
  return { ok: true };
}

export function getImageDimensions(source) {
  if (!source) return { width: 0, height: 0 };
  const width = Number(source.videoWidth || source.naturalWidth || source.width || 0);
  const height = Number(source.videoHeight || source.naturalHeight || source.height || 0);
  return { width, height };
}

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.94) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('ไม่สามารถเข้ารหัสภาพได้'))),
      type,
      type === 'image/png' ? undefined : clamp(quality, 0.1, 1),
    );
  });
}

export async function loadImageSource(source) {
  if (typeof source === 'string') {
    const img = new Image();
    img.decoding = 'async';
    img.src = source;
    await img.decode();
    return img;
  }
  const url = URL.createObjectURL(source);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('อ่านไฟล์ภาพไม่สำเร็จ'));
    reader.readAsDataURL(blob);
  });
}

export async function blobToBase64(blob) {
  if (typeof FileReader === 'undefined') {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }
  const dataUrl = await blobToDataURL(blob);
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

export function dataURLToBlob(dataUrl) {
  const [header, body = ''] = String(dataUrl).split(',');
  const mime = /data:([^;]+)/.exec(header)?.[1] || 'application/octet-stream';
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFileName(fileName, 'CyberShot-W800.jpg');
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function makeThumbnail(source, maxDimension = 320) {
  const { width, height } = getImageDimensions(source);
  if (!width || !height) throw new Error('ขนาดภาพไม่ถูกต้อง');
  const out = resizeDimensions(width, height, maxDimension);
  const canvas = createCanvas(out.width, out.height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, out.width, out.height);
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.82);
  canvas.width = 0;
  canvas.height = 0;
  return { blob, dataURL: await blobToDataURL(blob), width: out.width, height: out.height };
}
