// Photo editor: live preview pipeline, undo/reset, hold-to-compare, JPEG/PNG export.
import {
  PREVIEW_MAX_DIMENSION, MAX_EXPORT_DIMENSION, canvasToBlob, createCanvas, loadImageSource,
  resizeDimensions, getImageDimensions,
} from '../utils/ImageUtils.js';
import {
  DEFAULT_ADJUSTMENTS, ADJUSTMENT_PRESETS, normalizeAdjustments, processImageData,
} from '../image/PhotoProcessor.js';

export class PhotoEditor {
  constructor({ previewCanvas, previewImg, originalImg, onRender } = {}) {
    this.canvas = previewCanvas || createCanvas(1, 1);
    this.previewImg = previewImg;
    this.originalImg = originalImg;
    this.onRender = onRender || (() => {});
    this.sourceImage = null;
    this.sourceBlob = null;
    this.sourceInfo = { width: 0, height: 0, title: '' };
    this.adjustments = { ...DEFAULT_ADJUSTMENTS };
    this.preset = 'authentic';
    this.history = [];
    this.previewUrl = null;
    this.originalUrl = null;
    this.compareMode = false;
    this.renderSeq = 0;
    this.seed = 0x800;
    this.previewTimer = null;
  }

  get hasSource() {
    return Boolean(this.sourceImage);
  }

  get canUndo() {
    return this.history.length > 0;
  }

  /** Loads a Blob/File and resets edits unless adjustments are explicitly supplied. */
  async setSource(blob, { title = '', name = '', source = 'import', galleryId = null, adjustments = null } = {}) {
    const img = await loadImageSource(blob);
    const { width, height } = getImageDimensions(img);
    if (!width || !height) throw new Error('ขนาดภาพไม่ถูกต้อง');
    this.revokeUrls();
    this.sourceImage = img;
    this.sourceBlob = blob;
    this.sourceInfo = {
      width, height, title,
      name: name || title || 'CyberShot-W800.jpg',
      source, galleryId,
    };
    this.adjustments = adjustments ? normalizeAdjustments(adjustments) : { ...DEFAULT_ADJUSTMENTS };
    this.preset = adjustments ? 'custom' : 'authentic';
    this.history = [];
    this.seed = (Date.now() & 0xfffff) || 0x800;
    this.compareMode = false;
    this.originalUrl = URL.createObjectURL(blob);
    if (this.originalImg) this.originalImg.src = this.originalUrl;
    this.onRender(this);
    await this.renderPreview();
  }

  revokeUrls() {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    if (this.originalUrl) URL.revokeObjectURL(this.originalUrl);
    this.previewUrl = null;
    this.originalUrl = null;
  }

  /** Live slider update without recording history (the UI commits on release). */
  replaceAdjustment(key, value) {
    if (!(key in this.adjustments)) return;
    this.adjustments = normalizeAdjustments({ ...this.adjustments, [key]: value });
    this.preset = 'custom';
    this.scheduleRender();
  }

  pushHistory(snapshot) {
    if (!snapshot || !this.hasSource) return;
    const normalized = normalizeAdjustments(snapshot);
    const same = Object.keys(DEFAULT_ADJUSTMENTS).every((k) => normalized[k] === this.adjustments[k]);
    if (same) return;
    this.history.push(normalized);
    if (this.history.length > 30) this.history.shift();
    this.onRender(this);
  }

  scheduleRender(delay = 60) {
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => {
      this.previewTimer = null;
      this.renderPreview();
    }, delay);
  }

  setAdjustment(key, value) {
    if (!(key in this.adjustments)) return;
    this.history.push({ ...this.adjustments });
    if (this.history.length > 30) this.history.shift();
    this.adjustments = normalizeAdjustments({ ...this.adjustments, [key]: value });
    this.preset = 'custom';
    this.onRender(this);
    this.scheduleRender();
  }

  undo() {
    const prev = this.history.pop();
    if (!prev) return false;
    this.adjustments = { ...prev };
    this.preset = 'custom';
    this.onRender(this);
    this.scheduleRender();
    return true;
  }

  reset() {
    this.history.push({ ...this.adjustments });
    if (this.history.length > 30) this.history.shift();
    this.adjustments = { ...DEFAULT_ADJUSTMENTS };
    this.preset = 'authentic';
    this.onRender(this);
    this.scheduleRender();
  }

  applyPreset(name) {
    const preset = ADJUSTMENT_PRESETS[name];
    if (!preset) return;
    this.history.push({ ...this.adjustments });
    if (this.history.length > 30) this.history.shift();
    this.adjustments = normalizeAdjustments(preset);
    this.preset = name;
    this.onRender(this);
    this.scheduleRender();
  }

  setCompare(on) {
    this.compareMode = Boolean(on);
    this.applyDisplayMode();
  }

  applyDisplayMode() {
    if (!this.previewImg || !this.originalImg) return;
    if (this.compareMode) {
      this.previewImg.style.display = 'none';
      this.originalImg.style.display = 'block';
    } else {
      this.previewImg.style.display = this.hasSource ? 'block' : 'none';
      this.originalImg.style.display = 'none';
    }
    const badge = typeof document !== 'undefined' ? document.getElementById('compareBadge') : null;
    if (badge) badge.hidden = !this.compareMode;
  }

  processIntoCanvas(maxDimension, seed = this.seed, adjustments = this.adjustments) {
    const { width, height } = this.sourceInfo;
    const out = resizeDimensions(width, height, maxDimension);
    this.canvas.width = out.width;
    this.canvas.height = out.height;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.sourceImage, 0, 0, out.width, out.height);
    const imageData = ctx.getImageData(0, 0, out.width, out.height);
    processImageData(imageData, {
      adjustments,
      whiteBalance: 'auto',
      ccd: { enabled: true, seed, ccdStrength: 100, grain: 24, chromaNoise: 18 },
    });
    ctx.putImageData(imageData, 0, 0);
    return { ctx, width: out.width, height: out.height };
  }

  async renderPreview() {
    if (!this.sourceImage) return null;
    const seq = ++this.renderSeq;
    this.processIntoCanvas(PREVIEW_MAX_DIMENSION);
    const blob = await canvasToBlob(this.canvas, 'image/jpeg', 0.9);
    if (seq !== this.renderSeq) return null;
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = URL.createObjectURL(blob);
    if (this.previewImg) this.previewImg.src = this.previewUrl;
    this.applyDisplayMode();
    this.onRender(this);
    return blob;
  }

  /** Re-processes from the original at up to maxDimension for saving/sharing. */
  async exportBlob({ type = 'image/jpeg', quality = 0.94, adjustments = this.adjustments, maxDimension = MAX_EXPORT_DIMENSION } = {}) {
    if (!this.sourceImage) throw new Error('ยังไม่มีภาพให้บันทึก');
    const { width, height } = this.processIntoCanvas(maxDimension, this.seed, normalizeAdjustments(adjustments));
    const blob = await canvasToBlob(this.canvas, type, type === 'image/png' ? undefined : quality);
    return { blob, width, height };
  }
}
