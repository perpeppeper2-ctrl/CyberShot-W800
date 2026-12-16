# CyberShot W800

<p align="center"><img src="resources/icons/icon-512.png" width="140" alt="CyberShot W800 icon"></p>

**CyberShot W800** คือแอปกล้องถ่ายภาพและเอดิเตอร์สไตล์ Compact Digital Camera ที่สร้างด้วยเว็บเทคโนโลยีล้วน (HTML/CSS/ES Modules) พร้อมแพ็กเกจ Capacitor สำหรับ Android — มีเอนจินสี โทน CCD และการจำลองแฟลชที่ทำงานด้วยซอฟต์แวร์ทั้งหมด

> ⚠️ **ข้อจำกัดความรับผิดชอบ**: โครงการนี้เป็นผลงานอิสระเพื่อการศึกษาและงานอดิเรก **ไม่มีส่วนเกี่ยวข้อง ไม่ได้รับการสนับสนุน และไม่ใช่ผลิตภัณฑ์ของ Sony** ชื่อ "CyberShot" ใช้เพื่ออธิบายแนวคิดกล้อง Compact Digital เท่านั้น ไม่มีการใช้โลโก้หรือทรัพย์สินของ Sony และการจำลองสี CCD/แฟลชเป็นเพียงการประมาณค่าทางวิศวกรรมด้วยซอฟต์แวร์ **ไม่ใช่ข้อมูลจากเซนเซอร์ เลนส์ หรือแฟลชจริงของ W800**

## ลิงก์

- 🌐 เว็บแอป (GitHub Pages): <https://perpeppeper2-ctrl.github.io/CyberShot-W800/>
- 📦 Releases (APK + SHA-256): <https://github.com/perpeppeper2-ctrl/CyberShot-W800/releases>
- 📄 สัญญาอนุญาต: [MIT](LICENSE) · ความเป็นส่วนตัว: [PRIVACY.md](PRIVACY.md)

## ฟีเจอร์

### กล้อง (Phase 1–2)
- ภาพสดผ่าน `getUserMedia` (ต้องใช้ HTTPS หรือ localhost) และสลับกล้องหน้า/หลัง
- เลือกความละเอียด 4:3: 1280×960, 1600×1200, 1920×1440
- ซูมดิจิทัลแบบ crop: 1.0×, 1.5×, 2.0×, 3.0×
- ถ่ายภาพพร้อมประมวลผลผ่านไปป์ไลน์ทั้งหมด และปุ่ม POWER/ชัตเตอร์/แฟลช/นำเข้า
- **Android native**: Permission กล้อง, ระบบกล้องของแอป (fallback), ตัวเลือกรูปภาพ, บันทึกลง `Pictures/CyberShotW800` และข้อมูลอุปกรณ์ — ผ่านปลั๊กอิน `CyberShotNativePlugin` (Java)

### เอนจินสีและ CCD (Phase 3–4)
- **W800-inspired Color Engine** (`src/image/SonyColorEngine.js`): White balance 5 โหมด (AUTO/DAYLIGHT/CLOUDY/TUNGSTEN/FLUORESCENT), 3×3 color matrix, vibrance, split toning
- **CCD Character Engine** (`src/image/CCDCharacterEngine.js`): เกรนแบบ deterministic ตาม seed, chroma noise ครึ่งความละเอียด, unsharp sharpen, warm highlight halation
- **Exposure Engine** (`src/image/ExposureEngine.js`): tone LUT 256 ระดับ, brightness/contrast, highlights/shadows, วัดแสงและ auto EV
- ไปป์ไลน์รวม (`src/image/PhotoProcessor.js`): Exposure → Sony Color → Flash → CCD

### จำลองแฟลชด้วยซอฟต์แวร์ (Phase 5)
- โหมด OFF / AUTO / ON / INDOOR
- AUTO ทำงานเมื่อความสว่างเฉลี่ยของฉากต่ำกว่า 0.34
- เพิ่มความสว่างแบบ center-weighted พร้อม falloff ของฉากหลังและโทนอุ่นเล็กน้อย
- **ไม่ควบคุม LED แฟลชจริงของอุปกรณ์** เป็นการประมวลผลภาพเท่านั้น

### เอดิเตอร์และแกลเลอรี (Phase 6)
- ปรับ Brightness, Contrast, Saturation, Warmth, Sharpness แบบเรียลไทม์ (preview สูงสุด 900px)
- Preset: AUTHENTIC, VIVID, SOFT, NEUTRAL
- Undo, Reset, กดค้างเพื่อเทียบภาพต้นฉบับ (Hold to Compare)
- ส่งออก JPEG/PNG ความละเอียดสูงสุด 2048px (เลือก 1024/1600/2048)
- แกลเลอรีเก็บใน IndexedDB (`cybershot-w800` / `photos`) พร้อม thumbnail และลบรายการได้

### UI (Phase 7)
- ดีไซน์โทนมืด `#101113` / `#1a1c20` ปุ่มสีเงิน โลโก้วงแหวน 4:3 viewfinder, tabs CAMERA/EDITOR/GALLERY
- ค่าตั้งต้นตามต้นแบบที่อนุมัติ: `brightness:0, contrast:103, saturation:104, warmth:1, sharpness:12`
- Alert/Toast ภาษาไทย, รองรับ `prefers-reduced-motion`, ปิดแอนิเมชัน flash overlay ตามการตั้งค่า

## โครงสร้างโปรเจกต์

```
CyberShot-W800/
├── index.html                 # หน้าแอป (id เดิมตามต้นแบบ)
├── styles/main.css
├── src/
│   ├── main.js                # bootstrap, tabs, gallery, settings sheet
│   ├── camera/                # CameraEngine, CameraSettings, NativeCameraBridge
│   ├── image/                 # ExposureEngine, SonyColorEngine, CCDCharacterEngine, PhotoProcessor
│   ├── flash/FlashSimulation.js
│   ├── editor/                # PhotoEditor, GalleryManager
│   ├── storage/PhotoStorage.js
│   ├── android/               # AndroidBridge, PermissionManager
│   ├── ui/                    # CameraUI, Controls
│   └── utils/                 # ImageUtils, DeviceDetection
├── android/                   # Capacitor Android (Java native plugin)
├── resources/                 # icon.svg, icon-512.png
├── scripts/                   # build/serve/generate-icons
├── tests/                     # node:test
├── docs/third-party-licenses.md
├── .github/workflows/         # CI + GitHub Pages
└── release/                   # release notes/version metadata (APK ไม่อยู่ใน git)
```

## เริ่มต้นใช้งานบนเครื่อง

ต้องมี Node.js 22 ขึ้นไป และ pnpm (หรือ npm)

```bash
pnpm install
pnpm test        # unit tests (node --test)
pnpm build       # คัดลอกเว็บแอปไป dist/
pnpm serve       # เปิด http://127.0.0.1:4173
```

> กล้องสดต้องเปิดผ่าน `https://` หรือ `localhost` เบราว์เซอร์จะขออนุญาตใช้กล้องเมื่อกด POWER

## สร้าง APK (Android)

ต้องมี JDK 21, Android SDK Platform 36, Build-Tools และ Gradle ผ่าน wrapper

```bash
pnpm install
pnpm build
pnpm exec cap sync android
cd android
./gradlew assembleDebug --console=plain
# ไฟล์: android/app/build/outputs/apk/debug/app-debug.apk
```

### Release แบบเซ็นชื่อ

คีย์สโตร์ไม่ได้เก็บใน repository — ส่งผ่าน environment variable หรือ Gradle property:

```bash
export CYBERSHOT_KEYSTORE=/path/outside/repo/cybershot-release.jks
export CYBERSHOT_STORE_PASSWORD='...'
export CYBERSHOT_KEY_ALIAS='cybershot'
export CYBERSHOT_KEY_PASSWORD='...'
pnpm exec cap sync android
cd android && ./gradlew assembleRelease --console=plain
```

หรือใช้ `-PCYBERSHOT_KEYSTORE=...` ก็ได้ หากไม่ตั้งค่า signing จะได้ไฟล์ `app-release-unsigned.apk`

> หมายเหตุ: สภาพแวดล้อมการพัฒนาในโครงการนี้ build ผ่าน proot Ubuntu (arm64) ซึ่งตั้งค่า abiFilters เป็น arm64-v8a โดยอัตโนมัติ — แอปนี้ไม่มี native .so จึงใช้ได้กับอุปกรณ์ส่วนใหญ่ แต่หากต้องการ APK ที่บรรจุ native library หลาย ABI ให้ build บนเครื่อง PC

## ติดตั้ง APK บน Android

1. ดาวน์โหลดไฟล์ `CyberShot-W800-v1.0.0-release.apk` จากหน้า Releases
2. ตรวจสอบ SHA-256 กับไฟล์ `SHA256SUMS` ใน Release เดียวกัน
3. เปิด "ติดตั้งจากแหล่งที่ไม่รู้จัก" สำหรับแอปจัดการไฟล์/เบราว์เซอร์ แล้วกดติดตั้ง

## การทดสอบ

- `tests/engine.test.mjs`: ตรวจ ImageUtils, CameraSettings, Exposure/SonyColor/CCD/Flash engines, PhotoProcessor, PhotoStorage, NativeCameraBridge (mock), DeviceDetection/CameraEngine
- `tests/static.test.mjs`: ตรวจ id ใน HTML ตรงกับ `src/main.js`, import แบบ relative ทั้งหมดมีไฟล์จริง, disclaimers, dependencies
- รันด้วย `pnpm test` (Node built-in test runner)

## สิทธิ์และความเป็นส่วนตัว

- ภาพทั้งหมดประมวลผลในอุปกรณ์ ไม่มี backend ไม่มี analytics
- Android ขอสิทธิ์ `CAMERA` และ `WRITE_EXTERNAL_STORAGE` เฉพาะ Android 9 และต่ำกว่า (ดู [PRIVACY.md](PRIVACY.md))

## การมีส่วนร่วม

อ่าน [CONTRIBUTING.md](CONTRIBUTING.md) และ [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) ก่อนส่ง PR — โครงการนี้ใช้สัญญาอนุญาต [MIT](LICENSE) (Copyright (c) 2026 perpeppeper2)
