# รายงานการพัฒนา CyberShot W800 (ฉบับสมบูรณ์)

วันที่: 16 ธันวาคม 2026 · เวอร์ชัน: 1.0.0 · สัญญาอนุญาต: MIT (Copyright (c) 2026 perpeppeper2)

> **ข้อจำกัดความรับผิดชอบ**: CyberShot W800 เป็นโครงการอิสระเพื่อการศึกษาและงานอดิเรก ไม่มีความเกี่ยวข้องกับ Sony ไม่ได้ใช้โลโก้หรือทรัพย์สินของ Sony และไม่ได้อ้างว่าจำลองฮาร์ดแวร์ CCD/เลนส์/แฟลชของกล้องรุ่นใดรุ่นหนึ่งจริง การจำลองสี CCD และแฟลชทั้งหมดเป็นซอฟต์แวร์

## สรุปภาพรวม

| รายการ | สถานะ | หลักฐาน |
| --- | --- | --- |
| เว็บคอร์ (HTML/CSS/ES modules) | ✅ เสร็จ + ทดสอบ unit/static | `pnpm test` ผ่าน 26 รายการ, `pnpm build` สำเร็จ |
| Capacitor Android project | ✅ เสร็จ | `cap add android` + `cap sync android` สำเร็จ |
| Native plugin (Java) | ✅ เขียน + compile ผ่าน | `assembleDebug`/`assembleRelease` สำเร็จ |
| Debug APK | ✅ build + ตรวจสอบ | `app-debug.apk` 4,611,480 bytes |
| Release APK (เซ็นชื่อ) | ✅ build + ตรวจ signature | `app-release.apk` 3,661,095 bytes, V2 verified |
| เอกสาร/สัญญาอนุญาต | ✅ เสร็จ | LICENSE, README, PRIVACY, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG, third-party licenses |
| GitHub public repo + push | ✅ เสร็จ | https://github.com/perpeppeper2-ctrl/CyberShot-W800 |
| GitHub Pages | ✅ deploy สำเร็จ + ตรวจ HTTP 200 | https://perpeppeper2-ctrl.github.io/CyberShot-W800/ (workflow run 49701657126) |
| GitHub Actions CI | ✅ ผ่านทั้ง web tests + Android debug APK บน GitHub runner | workflow run 49701657160 |
| GitHub Release v1.0.0 (APK + SHA-256) | ✅ เผยแพร่ + ดาวน์โหลดตรวจ checksum ตรง | `release/notes-v1.0.0.md`, `release/SHA256SUMS` |
| ทดสอบบนอุปกรณ์จริง / เบราว์เซอร์จริง | ❌ ยังไม่ได้ทดสอบ (ไม่มีอุปกรณ์ ADB/Chromium) | ระบุเป็นข้อจำกัด |

## Phase 1–2: กล้องและค่าตั้งกล้อง

- **สถานะ**: ✅ เสร็จ + ทดสอบ unit/static (การทดสอบภาพสดบนอุปกรณ์จริง: ❌ ยังไม่ได้ทดสอบ)
- **ไฟล์ที่สร้าง/แก้ไข**: `index.html`, `styles/main.css`, `src/main.js`, `src/ui/CameraUI.js`, `src/ui/Controls.js`, `src/camera/CameraEngine.js`, `src/camera/CameraSettings.js`, `src/camera/NativeCameraBridge.js`, `src/android/AndroidBridge.js`, `src/android/PermissionManager.js`, `src/utils/DeviceDetection.js`, `src/utils/ImageUtils.js`
- **ฟีเจอร์**: ภาพสด `getUserMedia`, สลับกล้องหน้า/หลัง, ความละเอียด 1280×960 / 1600×1200 / 1920×1440, ซูม 1.0/1.5/2.0/3.0×, ปุ่ม POWER/ชัตเตอร์/แฟลช/นำเข้า, บันทึกค่าตั้งใน localStorage, fallback ไปแอปกล้องของระบบเมื่อ WebView เปิดภาพสดไม่ได้, toast ภาษาไทย, `describeCameraError`
- **การทดสอบ**: unit tests ของ `CameraSettings`, `sanitizeCameraSettings`, `sanitizeFileName`, `DeviceDetection`, `CameraEngine.capabilityError`, `switchFacing`, `setZoom`; static test ตรวจ id ใน HTML และ import relative; serve smoke test HTTP 200
- **บั๊กที่พบและแก้**: (1) `sanitizeFileName('..')` คืนค่า default `CyberShot-W800` — แก้ expected ในเทสต์ (ฟังก์ชันทำงานถูกต้อง) (2) `blobToBase64` ใช้ `FileReader` ซึ่งไม่มีใน Node — เพิ่ม fallback `blob.arrayBuffer()` + `btoa` (3) `isCameraSecureContext` คืน false เมื่อ object ไม่มี `location` ทั้งที่ `isSecureContext: true` — แก้ลำดับเงื่อนไข (4) `node --test tests/` ใช้ไม่ได้บน Node 22 (CI ล้มเหลว) — เปลี่ยนเป็น `node --test tests/*.test.mjs`
- **ปัญหาคงเหลือ**: ภาพสดต้องใช้ HTTPS/localhost; อุปกรณ์ที่ WebView ไม่รองรับ getUserMedia จะใช้ fallback กล้องระบบ; ยังไม่ทดสอบกับอุปกรณ์จริง
- **งานถัดไป**: ทดสอบกับ Android หลายรุ่น, ปรับ CSS สำหรับ landscape/notch

## Phase 3–4: เอนจินสี W800-inspired และ CCD Character

- **สถานะ**: ✅ เสร็จ + ทดสอบ unit
- **ไฟล์ที่สร้าง/แก้ไข**: `src/image/ExposureEngine.js`, `src/image/SonyColorEngine.js`, `src/image/CCDCharacterEngine.js`, `src/image/PhotoProcessor.js`, `tests/engine.test.mjs`
- **ฟีเจอร์**: tone LUT 256 ระดับ, brightness/contrast/highlights/shadows, white balance 5 โหมด (AUTO/DAYLIGHT/CLOUDY/TUNGSTEN/FLUORESCENT), 3×3 color matrix, vibrance, split toning, เกรน deterministic ตาม seed, chroma noise ครึ่งความละเอียด, unsharp sharpen, warm highlight halation, pipeline Exposure → Sony Color → Flash → CCD
- **การทดสอบ**: matrix rows sum = 1, config scales gains, deterministic grain seed, alpha preservation, default adjustments
- **บั๊กที่พบและแก้**: แก้ syntax `-x ** 2` ใน FlashSimulation/engine และตรวจความสอดคล้อง import/export ทุกโมดูล
- **ปัญหาคงเหลือ**: ค่าสีเป็นการประมาณด้วยพารามิเตอร์ซอฟต์แวร์ ไม่ได้ calibrate กับภาพจริงของกล้องใด; ไม่มี golden-image test ใน environment (ไม่มี canvas/ImageData จริงใน Node)
- **งานถัดไป**: เพิ่ม visual regression บนเบราว์เซอร์จริง, ปรับพารามิเตอร์จากตัวอย่างภาพจริง

## Phase 5: จำลองแฟลชด้วยซอฟต์แวร์

- **สถานะ**: ✅ เสร็จ + ทดสอบ unit
- **ไฟล์ที่สร้าง/แก้ไข**: `src/flash/FlashSimulation.js`, `src/camera/CameraUI.js`, `index.html` (แฟลช modes/settings)
- **ฟีเจอร์**: OFF / AUTO / ON / INDOOR, AUTO ทำงานเมื่อ luma เฉลี่ย < 0.34, center-weighted gain, background falloff, warm tint, flash overlay animation ตามค่าตั้ง, ไม่แตะ LED จริง
- **การทดสอบ**: pixel กลางสว่างขึ้นมากกว่ามุมภาพ, resolveFlashPlan ตาม mode/ambient, label ภาษาไทย
- **บั๊กที่พบและแก้**: ไม่มีเพิ่มเติมในรอบนี้
- **ปัญหาคงเหลือ**: เป็นการจำลองบนภาพ ไม่สามารถให้ผลเท่าแฟลชจริงได้; ต้องทดสอบบนภาพจริงในเบราว์เซอร์
- **งานถัดไป**: ปรับ falloff/อุณหภูมิสี และเพิ่ม preset

## Phase 6: เอดิเตอร์และแกลเลอรี

- **สถานะ**: ✅ เสร็จ + ทดสอบ unit/static (UI E2E: ❌ ยังไม่ได้ทดสอบ)
- **ไฟล์ที่สร้าง/แก้ไข**: `src/editor/PhotoEditor.js`, `src/editor/GalleryManager.js`, `src/storage/PhotoStorage.js`, `src/ui/Controls.js`, `src/main.js`
- **ฟีเจอร์**: sliders brightness/contrast/saturation/warmth/sharpness (ค่าเริ่มต้น 0/103/104/1/12), presets AUTHENTIC/VIVID/SOFT/NEUTRAL, undo/reset, กดค้างเทียบภาพต้นฉบับ, export JPEG/PNG สูงสุด 2048px (1024/1600/2048), preview สูงสุด 900px, แกลเลอรี IndexedDB พร้อม thumbnail/ลบภาพ, บันทึกผ่าน MediaStore/ดาวน์โหลด
- **การทดสอบ**: `PhotoStorage` memory fallback, static test id `compareBadge`/`editorSize`, การ build ผ่าน
- **บั๊กที่พบและแก้**: ลบ `tests/core.test.mjs` ที่ซ้ำซ้อนและย้ายเทสต์ DeviceDetection ไปไว้ใน `tests/engine.test.mjs`
- **ปัญหาคงเหลือ**: ยังไม่ทดสอบ IndexedDB/Canvas ของเบราว์เซอร์จริง; การ export ขนาดใหญ่บนอุปกรณ์ RAM น้อยอาจช้า
- **งานถัดไป**: browser E2E test, ปรับ memory usage ตอน export

## Phase 7: UI Premium และ Android Packaging

- **สถานะ**: ✅ เสร็จ + build/ตรวจ APK สำเร็จ; การติดตั้ง/ใช้งานบนอุปกรณ์จริง ❌ ยังไม่ได้ทดสอบ
- **ไฟล์ที่สร้าง/แก้ไข**:
  - UI: `index.html`, `styles/main.css`, `src/ui/CameraUI.js`, `src/ui/Controls.js`, `src/main.js`
  - Android: `android/app/build.gradle`, `android/build.gradle`, `android/variables.gradle`, `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/java/com/cybershot/w800/MainActivity.java`, `android/app/src/main/java/com/cybershot/w800/CyberShotNativePlugin.java`, `android/app/src/main/res/values/{strings,styles,colors,ic_launcher_background}.xml`, `android/app/src/main/res/xml/file_paths.xml`
  - Assets: `scripts/generate-icons.py`, `resources/icons/icon.svg`, `resources/icons/icon-512.png`, mipmap/launcher/splash PNG ทุกความหนาแน่น
  - Config/CI: `capacitor.config.ts`, `package.json`, `scripts/build.mjs`, `.gitignore`, `.github/workflows/{ci,pages,release}.yml`
- **ฟีเจอร์**:
  - UI ธีมมืด `#101113` / `#1a1c20`, ปุ่มสีเงิน, โลโก้วงแหวน, tabs CAMERA/EDITOR/GALLERY, viewfinder 4:3, settings sheet, responsive, `prefers-reduced-motion`
  - Native plugin `CyberShotNative`: `getDeviceInfo`, `checkCameraPermission`, `requestCameraPermission`, `takePhoto` (ACTION_IMAGE_CAPTURE + FileProvider), `pickPhoto`, `savePhoto` (MediaStore API 29+, legacy + MediaScanner สำหรับ API ≤ 28)
  - Manifest: CAMERA, INTERNET, WRITE_EXTERNAL_STORAGE maxSdk 28, `uses-feature camera required=false`, `<queries>` สำหรับ IMAGE_CAPTURE/GET_CONTENT, `allowBackup=false`, FileProvider
  - Capacitor 8.7.1, appId `com.cybershot.w800`, appName `CyberShot W800`, minSdk 24, compileSdk/targetSdk 36, versionCode 1, versionName 1.0.0
  - Release signing ผ่าน environment variable (keystore อยู่นอก repo)
- **การทดสอบ/ผล**:
  - `pnpm test` (host Node v26.14.0): 26 passed, 0 failed
  - `pnpm build`: สำเร็จ (`dist/` มี `.nojekyll`, `index.html`, `src/`, `styles/`, `icon.svg`, `PRIVACY.md`)
  - `pnpm exec cap sync android`: สำเร็จ
  - `adev ./gradlew assembleDebug` (Ubuntu 24.04 proot, JDK 21, Gradle 8.14.3, AGP 8.13.0): BUILD SUCCESSFUL
  - `assembleRelease` ด้วย release keystore: BUILD SUCCESSFUL
  - `aapt2 dump badging`: package `com.cybershot.w800`, versionCode 1, versionName 1.0.0, minSdk 24, targetSdk 36, label `CyberShot W800`, permissions ตามที่ออกแบบ
  - `apksigner verify --verbose`: release APK ผ่าน V2 signature, certificate DN `CN=CyberShot W800, OU=Independent, O=perpeppeper2, C=TH`, cert SHA-256 `84f0680f008b3e8fbf0feb1561e4e313172be15a212e8401ea1ddea806ce853c`
  - ตรวจ APK ภายใน: `assets/public/index.html`, `assets/public/src/main.js`, `classes.dex` อยู่ครบ, ไม่มี native `.so`
  - Web serve smoke: HTTP 200 ทั้ง `/`, `/src/main.js`, `/styles/main.css`, `/icon.svg`, `/PRIVACY.md`
- **บั๊กที่พบและแก้**:
  1. Gradle พยายามติดตั้ง Build-Tools 35.0.0 (ดาวน์โหลดล้มเหลว) — กำหนด `buildToolsVersion = '36.0.0'` ใน `variables.gradle`/`app/build.gradle` และ `subprojects.afterEvaluate` ใน `build.gradle` แล้ว build ผ่าน
  2. สคริปต์สร้างไอคอนมี bug `tuple + int` และสร้าง splash ผิดสัดส่วน — แก้เป็น `BG + ((...),)` และกำหนดขนาด portrait/landscape ตรงตาม template
  3. Workflow CI/Pages ล้มเหลวเพราะ `node --test tests/` ใน Node 22 ไม่ค้นไฟล์ในโฟลเดอร์ — เปลี่ยนเป็น `tests/*.test.mjs` แล้ว
  4. `release.yml` เดิม trigger จาก tag และต้องใช้ secrets ที่ยังไม่ได้ตั้ง — เปลี่ยนเป็น `workflow_dispatch` เท่านั้นเพื่อไม่ให้ tag push ล้มเหลว
  5. GitHub Actions: `android-actions/setup-android@v3` ล้มเหลวเพราะ sdkmanager ที่ runner มีเวอร์ชันไม่ตรง และ `sdkmanager` ไม่อยู่ใน PATH — เปลี่ยนไปใช้ Android SDK ที่ runner มีอยู่และระบุพาธ `cmdline-tools/.../sdkmanager` ตรง ๆ แล้ว CI ผ่าน
- **ปัญหาคงเหลือ**:
  - ❌ ยังไม่ได้ติดตั้ง/ทดสอบ APK บนอุปกรณ์ Android จริง (adb ไม่มีอุปกรณ์เชื่อมต่อ) รวมถึงการถ่ายภาพสด, permission dialog, แกลเลอรี, MediaStore
  - ❌ ยังไม่ได้ทดสอบ UI ในเบราว์เซอร์จริง/WebView จริง (ไม่มี Chromium/Playwright)
  - ⚠️ APK build ใน proot arm64 ตั้ง abiFilters แบบ arm64-v8a โดยปริยายจาก adev — แอปไม่มี `.so` จึงติดตั้งได้บน ARM64; เครื่อง x86_64/Emulator อาจต้อง build ใหม่บนเครื่องนั้น (workflow CI build บน ubuntu-latest ให้ APK ที่รองรับทุก ABI)
  - ⚠️ `release.yml` ต้องตั้ง GitHub Secrets (`CYBERSHOT_KEYSTORE_BASE64`, `CYBERSHOT_STORE_PASSWORD`, `CYBERSHOT_KEY_ALIAS`, `CYBERSHOT_KEY_PASSWORD`) หากต้องการ build release ผ่าน Actions — ปัจจุบัน release สร้างจากเครื่องผู้พัฒนา
  - ⚠️ `WRITE_EXTERNAL_STORAGE`/`READ_EXTERNAL_STORAGE` ปรากฏเฉพาะ maxSdkVersion 28 (รวมจาก Capacitor library)
  - ⚠️ README/เอกสารบางส่วนเป็นภาษาไทยปนอังกฤษตามสไตล์โครงการ
- **งานถัดไป**: ทดสอบบนอุปกรณ์จริง (ติดตั้ง APK, ถ่ายภาพ, บันทึก, นำเข้า), เพิ่ม E2E web test, ตั้ง secrets สำหรับ release workflow, พิจารณาเพิ่ม adaptive icon foreground แยกเลเยอร์ถ้าต้องการ

## รายละเอียด Release v1.0.0

| ไฟล์ | ขนาด (bytes) | SHA-256 |
| --- | ---: | --- |
| `CyberShot-W800-v1.0.0-release.apk` | 3,661,095 | `4f2db02e53861f2ca4f89d05187c5d7fe4a160633a04b57d498e6ac2ab61e11a` |
| `CyberShot-W800-v1.0.0-debug.apk` | 4,611,480 | `f8acf0a5e80401f92145d2f3ad45a7b96b71eb66c5252b6c89705797639bd547` |

- Release URL: https://github.com/perpeppeper2-ctrl/CyberShot-W800/releases/tag/v1.0.0
- Pages URL: https://perpeppeper2-ctrl.github.io/CyberShot-W800/
- Keystore เก็บที่ `~/.antigem/keys/cybershot-release.jks` (นอก repo, ไม่ถูก commit) — **ต้องสำรองไฟล์นี้และรหัสผ่านไว้หากต้องการออกอัปเดตที่เซ็นด้วยคีย์เดิม**

## รายการไฟล์สำคัญที่สร้าง (สรุป)

- Root: `LICENSE`, `README.md`, `PRIVACY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, `package.json`, `pnpm-lock.yaml`, `capacitor.config.ts`, `.gitignore`
- Web: `index.html`, `styles/main.css`, `src/**` (20 ไฟล์ JS), `scripts/{build,serve}.mjs`, `scripts/generate-icons.py`
- Tests: `tests/engine.test.mjs`, `tests/static.test.mjs`
- Android: `android/**` (โปรเจกต์ Capacitor 8.7.1 + native plugin Java + resources)
- Docs/CI/Release: `docs/third-party-licenses.md`, `docs/report-th.md`, `.github/workflows/{ci,pages,release}.yml`, `release/{README.md,version.json,notes-v1.0.0.md,SHA256SUMS}`, `resources/icons/*`

## สิ่งที่ข้ามหรือยังไม่ได้ตรวจสอบ

- ไม่ได้ติดตั้ง/รัน APK บนอุปกรณ์ Android จริงหรือ emulator (adb ไม่มีอุปกรณ์)
- ไม่ได้ทดสอบ UI/กล้อง/IndexedDB/canvas ในเบราว์เซอร์หรือ WebView จริง
- ไม่ได้ทดสอบ GitHub Actions workflow `release.yml` (ต้องมี secrets) และไม่ได้ทดสอบ CI Android job บน GitHub runner ซ้ำนอกเหนือจากรอบที่พิจารณาผล
- ไม่ได้ทำ golden-image/visual regression test ของเอนจินสีและ CCD
