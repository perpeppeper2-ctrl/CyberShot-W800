// Gallery records: persists full photo blobs plus small JPEG thumbnails.
import { PhotoStorage, createPhotoId } from '../storage/PhotoStorage.js';
import { getImageDimensions, loadImageSource, makeThumbnail, sanitizeFileName } from '../utils/ImageUtils.js';

export class GalleryManager {
  constructor({ storage = new PhotoStorage(), onError = (error) => console.warn(error) } = {}) {
    this.storage = storage;
    this.onError = onError;
    this.items = [];
  }

  async load() {
    try {
      this.items = await this.storage.list();
    } catch (error) {
      this.onError(error);
      this.items = [];
    }
    return this.items;
  }

  async add(blob, meta = {}) {
    if (!blob || !blob.size) throw new Error('ไม่พบข้อมูลภาพ');
    const img = await loadImageSource(blob);
    const { width, height } = getImageDimensions(img);
    const name = sanitizeFileName(meta.name || `CyberShot-W800-${Date.now()}.jpg`);
    const thumb = await makeThumbnail(img, meta.thumbSize || 300);
    const record = {
      id: meta.id || createPhotoId(),
      name,
      createdAt: Date.now(),
      width,
      height,
      size: blob.size,
      source: meta.source || 'import',
      mimeType: blob.type || 'image/jpeg',
      blob,
      thumbnail: thumb.dataURL,
    };
    await this.storage.put(record);
    this.items = [record, ...this.items.filter((item) => item.id !== record.id)];
    return record;
  }

  async remove(id) {
    await this.storage.remove(id);
    this.items = this.items.filter((item) => item.id !== id);
  }

  get(id) {
    return this.items.find((item) => item.id === id) || null;
  }
}
