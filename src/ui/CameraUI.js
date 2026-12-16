// Camera view controller: live view lifecycle, simulated flash capture, settings UI.
import { CameraEngine, measureFrameLuminance } from '../camera/CameraEngine.js';
import { FLASH_MODE_LABELS, ZOOM_STEPS, getResolution } from '../camera/CameraSettings.js';
import { describeCameraError } from '../android/PermissionManager.js';
import { FLASH_PRESETS, resolveFlashPlan } from '../flash/FlashSimulation.js';
import { isNativeAvailable, takePhotoNative } from '../camera/NativeCameraBridge.js';
import { DEFAULT_ADJUSTMENTS, normalizeAdjustments, processImageData } from '../image/PhotoProcessor.js';
import { canvasToBlob, timestampName } from '../utils/ImageUtils.js';

const FLASH_ORDER = ['off', 'auto', 'on', 'indoor'];

export class CameraUI {
  constructor({ els, getSettings, patchSettings, onCaptured, toast }) {
    this.els = els;
    this.getSettings = getSettings;
    this.patchSettings = patchSettings;
    this.onCaptured = onCaptured;
    this.toast = toast;
    this.camera = new CameraEngine(els.video);
    this.previewUrl = null;
    this.busy = false;
    this.fallbackMode = false;
    this.placeholderHtml = els.placeholder.innerHTML;
    this.bind();
  }

  bind() {
    const { els } = this;
    els.powerBtn.addEventListener('click', () => this.togglePower());
    els.switchBtn.addEventListener('click', () => this.switchCamera());
    els.shutterBtn.addEventListener('click', () => this.capture());
    els.flashBtn.addEventListener('click', () => this.cycleFlash());
    els.preview.addEventListener('click', () => this.previewTapped());
    els.zoomChips.forEach((chip) => {
      chip.addEventListener('click', () => this.setZoom(Number(chip.dataset.zoom)));
    });
  }

  updateStatus(text, on = false) {
    this.els.statusText.textContent = text;
    this.els.statusDot.classList.toggle('on', on);
  }

  updateSettingsUI(settings) {
    const { els } = this;
    const flashActive = settings.flashMode !== 'off';
    const label = FLASH_PRESETS[settings.flashMode]?.label || FLASH_MODE_LABELS[settings.flashMode] || 'AUTO';
    els.modeLabel.textContent = `${label} · 4:3`;
    els.wbLabel.textContent = `ISO AUTO\u00a0\u00a0 WB ${settings.whiteBalance === 'auto' ? 'AUTO' : settings.whiteBalance.toUpperCase()}`;
    els.flashBtn.classList.toggle('active', flashActive);
    els.flashBtn.setAttribute('aria-label', `Flash simulation: ${label}`);
    els.flashBtn.setAttribute('aria-pressed', String(flashActive));
    els.flashBtn.title = `Flash simulation: ${label}`;
    els.zoomChips.forEach((chip) => chip.classList.toggle('active', Number(chip.dataset.zoom) === Number(settings.zoom)));
    els.zoomValue.textContent = `${Number(settings.zoom).toFixed(1)}×`;
  }

  showCaptured(blob) {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = URL.createObjectURL(blob);
    const { preview, video, placeholder } = this.els;
    preview.src = this.previewUrl;
    preview.style.display = 'block';
    placeholder.style.display = 'none';
    if (!this.camera.active) video.style.display = 'none';
  }

  previewTapped() {
    const { preview, video, placeholder } = this.els;
    preview.style.display = 'none';
    if (this.camera.active) {
      video.style.display = 'block';
      placeholder.style.display = 'none';
    } else {
      placeholder.style.display = 'block';
    }
  }

  playFlashOverlay() {
    const el = this.els.flashOverlay;
    if (!el) return;
    el.classList.remove('fire');
    void el.offsetWidth;
    el.classList.add('fire');
  }

  async togglePower() {
    if (this.camera.active || this.fallbackMode) {
      this.stop();
      return;
    }
    await this.start();
  }

  async start() {
    const { els } = this;
    const unsupported = CameraEngine.capabilityError();
    if (unsupported) {
      if (isNativeAvailable()) this.enterNativeFallback();
      else this.toast(unsupported);
      return;
    }
    this.fallbackMode = false;
    this.updateStatus('STARTING');
    const settings = this.getSettings();
    try {
      const info = await this.camera.start({
        facingMode: settings.facingMode,
        resolution: getResolution(settings.resolution),
      });
      els.preview.style.display = 'none';
      els.placeholder.style.display = 'none';
      els.video.style.display = 'block';
      els.video.style.transform = `scale(${Number(settings.zoom) || 1})`;
      els.resolution.textContent = `${info.width} × ${info.height}`;
      els.shutterBtn.disabled = false;
      els.powerBtn.classList.add('active');
      els.powerBtn.setAttribute('aria-pressed', 'true');
      this.updateStatus('CAMERA READY', true);
      this.toast('กล้องพร้อมใช้งาน');
    } catch (error) {
      if (isNativeAvailable()) {
        // Fallback: use the system camera app when the WebView live view is unavailable.
        this.enterNativeFallback();
        return;
      }
      this.updateStatus('CAMERA ERROR');
      this.toast(describeCameraError(error));
    }
  }

  enterNativeFallback() {
    const { els } = this;
    this.fallbackMode = true;
    els.placeholder.innerHTML = '<strong>SYSTEM CAMERA</strong>แตะชัตเตอร์เพื่อถ่ายด้วยแอปกล้องของระบบ';
    els.placeholder.style.display = 'block';
    els.video.style.display = 'none';
    els.preview.style.display = 'none';
    els.resolution.textContent = 'SYSTEM CAMERA';
    els.shutterBtn.disabled = false;
    els.powerBtn.classList.add('active');
    els.powerBtn.setAttribute('aria-pressed', 'true');
    this.updateStatus('NATIVE CAMERA', true);
    this.toast('ใช้แอปกล้องของระบบ');
  }

  stop() {
    const { els } = this;
    this.camera.stop();
    this.fallbackMode = false;
    els.placeholder.innerHTML = this.placeholderHtml;
    els.shutterBtn.disabled = true;
    els.powerBtn.classList.remove('active');
    els.powerBtn.setAttribute('aria-pressed', 'false');
    els.video.style.display = 'none';
    els.resolution.textContent = '-- × --';
    this.updateStatus('STANDBY');
    if (els.preview.style.display !== 'block') els.placeholder.style.display = 'block';
  }

  async switchCamera() {
    const facing = await this.camera.switchFacing();
    this.patchSettings({ facingMode: facing });
    if (this.camera.active) {
      await this.start();
    } else {
      this.toast(facing === 'environment' ? 'เลือกกล้องหลัง' : 'เลือกกล้องหน้า');
    }
  }

  setZoom(zoom) {
    const value = ZOOM_STEPS.includes(Number(zoom)) ? Number(zoom) : 1;
    this.patchSettings({ zoom: value });
    this.camera.setZoom(value);
    this.updateSettingsUI(this.getSettings());
  }

  cycleFlash() {
    const current = this.getSettings().flashMode;
    const next = FLASH_ORDER[(FLASH_ORDER.indexOf(current) + 1) % FLASH_ORDER.length];
    this.patchSettings({ flashMode: next });
    this.updateSettingsUI(this.getSettings());
    const label = FLASH_MODE_LABELS[next];
    this.toast(next === 'off' ? 'ปิดการจำลองแฟลช' : `จำลองแฟลช: ${label}`);
  }

  async captureNative() {
    if (this.busy) return;
    const { els } = this;
    this.busy = true;
    els.shutterBtn.disabled = true;
    try {
      const shot = await takePhotoNative();
      if (!shot) return;
      this.showCaptured(shot.blob);
      await this.onCaptured({ rawBlob: shot.blob, blob: shot.blob, width: 0, height: 0, name: shot.name, flashLabel: '' });
    } catch (error) {
      this.toast(error?.message || 'ถ่ายภาพไม่สำเร็จ');
    } finally {
      this.busy = false;
      els.shutterBtn.disabled = !(this.camera.active || this.fallbackMode);
    }
  }

  async capture() {
    if (this.busy) return;
    if (this.fallbackMode) {
      await this.captureNative();
      return;
    }
    const { els } = this;
    if (!this.camera.active || !els.video.videoWidth) {
      this.toast('กรุณาเปิดกล้องก่อน');
      return;
    }
    const settings = this.getSettings();
    this.busy = true;
    els.shutterBtn.disabled = true;
    try {
      const ambientLuma = measureFrameLuminance(els.video) ?? 0.5;
      const flashPlan = resolveFlashPlan({
        mode: settings.flashMode,
        intensity: settings.flashStrength * 100,
        ambientLuma,
      });
      const { canvas } = this.camera.capture({ zoom: settings.zoom, maxDimension: settings.exportMaxDimension });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const rawBlob = await canvasToBlob(canvas, 'image/jpeg', 0.98);
      if (flashPlan.active) this.playFlashOverlay();
      processImageData(imageData, {
        adjustments: normalizeAdjustments({ ...DEFAULT_ADJUSTMENTS, warmth: settings.warmth }),
        whiteBalance: settings.whiteBalance,
        flashPlan,
        ccd: {
          enabled: settings.ccdEnabled,
          ccdStrength: settings.ccdStrength,
          grain: 30,
          chromaNoise: 22,
          seed: (Date.now() & 0xfffff) || 0x800,
        },
      });
      ctx.putImageData(imageData, 0, 0);
      const processedBlob = await canvasToBlob(canvas, 'image/jpeg', settings.jpegQuality);
      const photo = {
        rawBlob,
        blob: processedBlob,
        width: imageData.width,
        height: imageData.height,
        name: timestampName('CyberShot-W800', 'image/jpeg'),
        flashLabel: flashPlan.active ? FLASH_PRESETS[settings.flashMode]?.label || 'ON' : '',
      };
      canvas.width = 0;
      canvas.height = 0;
      this.showCaptured(processedBlob);
      await this.onCaptured(photo);
    } catch (error) {
      this.toast(describeCameraError(error));
    } finally {
      this.busy = false;
      els.shutterBtn.disabled = !this.camera.active;
    }
  }
}
