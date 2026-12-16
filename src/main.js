import {
  FLASH_MODE_LABELS, RESOLUTIONS, WHITE_BALANCES, loadCameraSettings, saveCameraSettings, sanitizeCameraSettings,
} from './camera/CameraSettings.js';
import { PhotoEditor } from './editor/PhotoEditor.js';
import { GalleryManager } from './editor/GalleryManager.js';
import { PhotoStorage } from './storage/PhotoStorage.js';
import { CameraUI } from './ui/CameraUI.js';
import { bindEditorSliders, bindPressHold, bindTabs, createToast, syncEditorUI } from './ui/Controls.js';
import { PermissionManager } from './android/PermissionManager.js';
import {
  getNativeDeviceInfo, isNativeAvailable, pickPhotoNative, savePhotoToDevice,
} from './camera/NativeCameraBridge.js';
import { downloadBlob, validateImageFile } from './utils/ImageUtils.js';
import { getPlatformInfo } from './utils/DeviceDetection.js';

const $ = (id) => document.getElementById(id);

const toast = createToast($('toast'));
let settings = loadCameraSettings();

const permissions = new PermissionManager();
const storage = new PhotoStorage();
const gallery = new GalleryManager({ storage, onError: (error) => console.warn('gallery', error) });

const editor = new PhotoEditor({
  previewCanvas: $('workCanvas'),
  previewImg: $('editImage'),
  originalImg: $('editOriginal'),
  onRender: (ed) => {
    syncEditorUI(sliderEls, ed);
    $('editorSize').textContent = ed.hasSource ? `${ed.sourceInfo.width} × ${ed.sourceInfo.height}` : '';
  },
});

const sliderEls = {
  brightness: $('brightness'), brightnessVal: $('brightnessVal'),
  contrast: $('contrast'), contrastVal: $('contrastVal'),
  saturation: $('saturation'), saturationVal: $('saturationVal'),
  warmth: $('warmth'), warmthVal: $('warmthVal'),
  sharpness: $('sharpness'), sharpnessVal: $('sharpnessVal'),
  undoEdit: $('undoEdit'),
  presetRow: document.querySelector('.preset-row'),
};

bindEditorSliders(sliderEls, editor);

function showTab(name) {
  document.querySelectorAll('.view').forEach((view) => view.classList.remove('active'));
  const view = $(`${name}View`);
  if (view) view.classList.add('active');
  if (name === 'editor' && editor.hasSource) editor.scheduleRender();
}
const selectTab = bindTabs(document.querySelector('.tabs'), showTab);

function patchSettings(partial) {
  settings = saveCameraSettings({ ...settings, ...partial });
  cameraUI.updateSettingsUI(settings);
}
const cameraUI = new CameraUI({
  els: {
    video: $('video'), preview: $('preview'), placeholder: $('placeholder'),
    statusDot: $('statusDot'), statusText: $('statusText'),
    resolution: $('resolution'), modeLabel: $('modeLabel'), wbLabel: $('wbLabel'),
    shutterBtn: $('shutterBtn'), powerBtn: $('powerBtn'), switchBtn: $('switchBtn'),
    flashBtn: $('flashBtn'), flashOverlay: $('flashOverlay'),
    zoomChips: [...document.querySelectorAll('[data-zoom]')], zoomValue: $('zoomValue'),
  },
  getSettings: () => settings,
  patchSettings,
  toast,
  onCaptured: async (photo) => {
    await gallery.add(photo.blob, {
      name: photo.name,
      source: 'camera',
      width: photo.width,
      height: photo.height,
    });
    renderGallery();
    await editor.setSource(photo.rawBlob, { title: photo.name });
    toast(photo.flashLabel ? `ถ่ายภาพแล้ว · จำลองแฟลช ${photo.flashLabel}` : 'ถ่ายภาพแล้ว');
  },
});

function renderGallery() {
  const grid = $('galleryGrid');
  const items = gallery.items;
  grid.replaceChildren();
  $('galleryCount').textContent = items.length ? `(${items.length})` : '';
  $('galleryHeading').textContent = `${items.length} PHOTOS`;
  $('galleryEmpty').style.display = items.length ? 'none' : 'block';
  for (const item of items) {
    const tile = document.createElement('div');
    tile.className = 'gallery-item';
    const img = document.createElement('img');
    img.src = item.thumbnail || '';
    img.alt = item.name;
    img.loading = 'lazy';
    img.addEventListener('click', () => openGalleryItem(item));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'gallery-del';
    del.textContent = '×';
    del.setAttribute('aria-label', `ลบ ${item.name}`);
    del.addEventListener('click', async (event) => {
      event.stopPropagation();
      await gallery.remove(item.id);
      renderGallery();
      toast('ลบภาพแล้ว');
    });
    tile.append(img, del);
    grid.appendChild(tile);
  }
}

async function openGalleryItem(item) {
  try {
    await editor.setSource(item.blob, { title: item.name });
    $('editorEmpty').style.display = 'none';
    $('editImage').style.display = 'block';
    selectTab('editor');
    editor.renderPreview();
  } catch (error) {
    toast(error?.message || 'เปิดภาพไม่สำเร็จ');
  }
}

$('resetEdit').addEventListener('click', () => {
  if (!editor.hasSource) return;
  editor.reset();
});

$('undoEdit').addEventListener('click', () => {
  if (!editor.hasSource) return;
  if (!editor.undo()) toast('ไม่มีรายการให้ย้อนกลับ');
});

bindPressHold(
  $('compareBtn'),
  () => editor.hasSource && editor.setCompare(true),
  () => editor.setCompare(false),
);

document.querySelectorAll('[data-preset]').forEach((chip) => {
  chip.addEventListener('click', () => {
    if (!editor.hasSource) {
      toast('ถ่ายภาพหรือนำเข้ารูปก่อน');
      return;
    }
    editor.applyPreset(chip.dataset.preset);
  });
});

$('openEditor').addEventListener('click', () => {
  if (!editor.hasSource) toast('ถ่ายภาพหรือนำเข้ารูปก่อน');
  selectTab('editor');
});

// Import flow: native picker on Android, file input on the web.
async function importPhoto() {
  if (isNativeAvailable()) {
    try {
      const picked = await pickPhotoNative();
      if (picked) {
        await loadImportedBlob(picked.blob, picked.name);
        return;
      }
      // User cancelled the native picker.
      return;
    } catch (error) {
      console.warn('Native picker failed, falling back to file input', error);
    }
  }
  $('fileInput').click();
}

async function loadImportedBlob(blob, name) {
  const check = validateImageFile(blob);
  if (!check.ok) {
    toast(check.error);
    return;
  }
  try {
    await editor.setSource(blob, { title: name || 'Imported photo' });
    $('editorEmpty').style.display = 'none';
    $('editImage').style.display = 'block';
    selectTab('editor');
  } catch (error) {
    toast(error?.message || 'อ่านไฟล์ภาพไม่สำเร็จ');
  }
}

['importBtn', 'chooseImage', 'galleryImport'].forEach((id) => {
  $(id).addEventListener('click', importPhoto);
});

$('fileInput').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) await loadImportedBlob(file, file.name);
});

// Save JPEG / PNG: native MediaStore save on Android, download on web.
function baseNameWithoutExt(name) {
  return String(name || 'CyberShot-W800').replace(/\.[^.]+$/, '');
}

async function saveEdited(type, button) {
  if (!editor.hasSource) {
    toast('ยังไม่มีภาพให้บันทึก');
    return;
  }
  if (button) button.disabled = true;
  try {
    const quality = type === 'image/png' ? undefined : 0.94;
    const { blob, width, height } = await editor.exportBlob({
      type,
      quality,
      maxDimension: settings.exportMaxDimension,
    });
    const base = baseNameWithoutExt(editor.sourceInfo.title || 'CyberShot-W800');
    const fileName = `${base}-Edited.${type === 'image/png' ? 'png' : 'jpg'}`;
    const result = await savePhotoToDevice(blob, fileName, { downloadFallback: downloadBlob });
    await gallery.add(blob, { name: fileName, source: 'edit', width, height });
    renderGallery();
    editor.setCompare(false);
    if (result.saved) toast(result.location === 'download' ? 'บันทึกภาพแล้ว (ดาวน์โหลด)' : `บันทึกภาพแล้ว → ${result.location}`);
    else toast('บันทึกภาพไม่สำเร็จ');
  } catch (error) {
    toast(error?.message || 'บันทึกภาพไม่สำเร็จ');
  } finally {
    if (button) button.disabled = false;
  }
}

$('saveEdited').addEventListener('click', (event) => saveEdited('image/jpeg', event.currentTarget));
$('savePng').addEventListener('click', (event) => saveEdited('image/png', event.currentTarget));

// Settings sheet
function populateSettingsSheet() {
  const resSelect = $('resSelect');
  if (!resSelect.options.length) {
    for (const item of RESOLUTIONS) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.label;
      resSelect.appendChild(option);
    }
  }
  resSelect.value = RESOLUTIONS.some((r) => r.id === settings.resolution) ? settings.resolution : '1920x1440';
  const wb = $('wbSelect');
  if (!wb.options.length) {
    for (const id of WHITE_BALANCES) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = id.toUpperCase();
      wb.appendChild(option);
    }
  }
  wb.value = settings.whiteBalance;
  const flash = $('flashModeSelect');
  if (!flash.options.length) {
    for (const [id, label] of Object.entries(FLASH_MODE_LABELS)) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = label;
      flash.appendChild(option);
    }
  }
  flash.value = settings.flashMode;
  $('flashStrength').value = Math.round(settings.flashStrength * 100);
  $('flashStrengthVal').textContent = Math.round(settings.flashStrength * 100);
  const ccd = $('ccdToggle');
  if (!ccd) return;
  ccd.checked = settings.ccdEnabled;
  $('ccdStrength').value = settings.ccdStrength;
  $('ccdStrengthVal').textContent = settings.ccdStrength;
  const exportSel = $('exportSelect');
  if (!exportSel.options.length) {
    for (const value of [1024, 1600, 2048]) {
      const option = document.createElement('option');
      option.value = String(value);
      option.textContent = `${value}px`;
      exportSel.appendChild(option);
    }
  }
  exportSel.value = String(settings.exportMaxDimension);
  $('jpegQuality').value = Math.round(settings.jpegQuality * 100);
  $('jpegQualityVal').textContent = Math.round(settings.jpegQuality * 100);
}

function openSettingsSheet() {
  populateSettingsSheet();
  $('settingsBackdrop').hidden = false;
  $('settingsSheet').hidden = false;
  if (isNativeAvailable()) {
    permissions.status().then((state) => {
      const note = state.native ? 'native' : 'web';
      console.debug('camera permission', note, state.state);
    });
  }
}

function closeSettingsSheet() {
  $('settingsBackdrop').hidden = true;
  $('settingsSheet').hidden = true;
}

$('cameraSettings').addEventListener('click', openSettingsSheet);
$('closeSettings').addEventListener('click', closeSettingsSheet);
$('settingsBackdrop').addEventListener('click', closeSettingsSheet);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('settingsSheet').hidden) closeSettingsSheet();
});

$('resSelect').addEventListener('change', (event) => patchSettings({ resolution: event.target.value }));
$('wbSelect').addEventListener('change', (event) => patchSettings({ whiteBalance: event.target.value }));
$('flashModeSelect').addEventListener('change', (event) => patchSettings({ flashMode: event.target.value }));
$('flashStrength').addEventListener('input', (event) => {
  $('flashStrengthVal').textContent = event.target.value;
  patchSettings({ flashStrength: Number(event.target.value) / 100 });
});
$('ccdToggle').addEventListener('change', (event) => patchSettings({ ccdEnabled: event.target.checked }));
$('ccdStrength').addEventListener('input', (event) => patchSettings({ ccdStrength: Number(event.target.value) }));
$('exportSelect').addEventListener('change', (event) => patchSettings({ exportMaxDimension: Number(event.target.value) }));
$('jpegQuality').addEventListener('input', (event) => {
  $('jpegQualityVal').textContent = event.target.value;
  patchSettings({ jpegQuality: Number(event.target.value) / 100 });
});

window.addEventListener('pagehide', () => cameraUI.camera.stop());

// Boot
async function boot() {
  settings = sanitizeCameraSettings(settings);
  cameraUI.updateSettingsUI(settings);
  syncEditorUI(sliderEls, editor);
  await gallery.load();
  renderGallery();
  const info = await getNativeDeviceInfo();
  if (info && $('deviceInfoText')) {
    $('deviceInfoText').textContent = `${info.manufacturer || ''} ${info.model || ''} · Android ${info.release || info.sdkInt || ''} · Flash/CCD เป็นการจำลองด้วยซอฟต์แวร์`;
  } else if ($('deviceInfoText')) {
    $('deviceInfoText').textContent = 'Software-simulated flash / CCD look · no Sony affiliation.';
  }
}

boot().catch((error) => console.error('boot', error));

// Expose a tiny read-only debug hook for smoke tests (no secrets).
window.__cyberShotW800 = {
  get settings() { return { ...settings }; },
  get editor() { return editor; },
  get gallery() { return gallery; },
};
