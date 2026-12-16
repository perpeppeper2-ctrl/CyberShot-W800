// Live camera lifecycle around getUserMedia with zoom-aware frame capture.
import { cameraUnsupportedMessage, isCameraSecureContext, hasLiveCamera } from '../utils/DeviceDetection.js';
import { cropForZoom, createCanvas, resizeDimensions } from '../utils/ImageUtils.js';

export class CameraEngine {
  constructor(video, { mediaDevices = globalThis.navigator?.mediaDevices, globalObj = globalThis } = {}) {
    this.video = video;
    this.mediaDevices = mediaDevices;
    this.globalObj = globalObj;
    this.stream = null;
    this.facingMode = 'environment';
  }

  get active() {
    return Boolean(this.stream);
  }

  static capabilityError(globalObj = globalThis) {
    if (!isCameraSecureContext(globalObj)) return 'ต้องเปิดผ่าน HTTPS หรือ localhost เพื่อใช้กล้องสด';
    if (!hasLiveCamera(globalObj)) return 'เบราว์เซอร์นี้ไม่รองรับกล้องสด (MediaDevices API)';
    return '';
  }

  async start({ facingMode = this.facingMode, resolution = { width: 1920, height: 1440 } } = {}) {
    const unsupported = cameraUnsupportedMessage(this.globalObj);
    if (unsupported) throw Object.assign(new Error(unsupported), { name: 'NotSupportedError' });
    this.stop();
    this.facingMode = facingMode === 'user' ? 'user' : 'environment';
    const stream = await this.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: this.facingMode },
        width: { ideal: resolution.width },
        height: { ideal: resolution.height },
      },
    });
    this.stream = stream;
    if (this.video) {
      this.video.srcObject = stream;
      try {
        await this.video.play();
      } catch {
        // Autoplay can be deferred if the tab is hidden; the stream stays attached.
      }
    }
    const track = stream.getVideoTracks()[0];
    const settings = track?.getSettings?.() || {};
    return {
      width: settings.width || resolution.width,
      height: settings.height || resolution.height,
      facingMode: settings.facingMode || this.facingMode,
      label: track?.label || '',
    };
  }

  stop() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  async switchFacing() {
    this.facingMode = this.facingMode === 'environment' ? 'user' : 'environment';
    return this.facingMode;
  }

  setZoom(zoom) {
    const value = Math.min(8, Math.max(1, Number(zoom) || 1));
    if (this.video) this.video.style.transform = `scale(${value})`;
    return value;
  }

  capture({ zoom = 1, maxDimension = 2048 } = {}) {
    if (!this.stream || !this.video || !this.video.videoWidth || !this.video.videoHeight) {
      throw new Error('กรุณาเปิดกล้องก่อน');
    }
    const crop = cropForZoom(this.video.videoWidth, this.video.videoHeight, zoom, maxDimension);
    if (!crop.width || !crop.height) throw new Error('ไม่สามารถอ่านภาพจากกล้องได้');
    const canvas = createCanvas(crop.width, crop.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.width, crop.height);
    return { canvas, crop };
  }
}

/** Measures average scene luminance from a video frame (0..1) for auto flash / exposure. */
export function measureFrameLuminance(video, width = 48, height = 36) {
  if (!video || !video.videoWidth || !video.videoHeight) return null;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  canvas.width = 0;
  canvas.height = 0;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
  }
  return sum / (data.length / 4) / 255;
}

export { resizeDimensions };
