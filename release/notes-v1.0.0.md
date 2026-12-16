# CyberShot W800 v1.0.0

<p align="center"><img src="https://raw.githubusercontent.com/perpeppeper2-ctrl/CyberShot-W800/main/resources/icons/icon-512.png" width="120" alt="CyberShot W800"></p>

## อะไรใหม่ในเวอร์ชันนี้

- **เว็บแอปแบบ static ES modules** (ไม่ใช้ bundler/framework): กล้องภาพสด, เอดิเตอร์ภาพ, แกลเลอรีใน IndexedDB
- **เอนจินประมวลผลภาพ**: Exposure, W800-inspired Color Engine, CCD Character Engine และ PhotoProcessor pipeline
- **จำลองแฟลชด้วยซอฟต์แวร์** (OFF / AUTO / ON / INDOOR) — ไม่ควบคุม LED แฟลชจริงของอุปกรณ์
- **Android App (Capacitor 8.7.1)**: `com.cybershot.w800`, minSdk 24, targetSdk 36, versionName 1.0.0
- **Native plugin (Java)**: ข้อมูลอุปกรณ์, สิทธิ์กล้อง, fallback ไปแอปกล้องของระบบ, ตัวเลือกรูปภาพ, บันทึกผ่าน MediaStore ลง `Pictures/CyberShotW800`
- **ไอคอน + splash screen** ธีมวงแหวนเลนส์สีเงินบนพื้นมืด `#101113`

## ไฟล์ใน Release นี้

| ไฟล์ | ขนาด | SHA-256 |
| --- | ---: | --- |
| `CyberShot-W800-v1.0.0-release.apk` | 3,661,095 bytes | `4f2db02e53861f2ca4f89d05187c5d7fe4a160633a04b57d498e6ac2ab61e11a` |
| `CyberShot-W800-v1.0.0-debug.apk` | 4,611,480 bytes | `f8acf0a5e80401f92145d2f3ad45a7b96b71eb66c5252b6c89705797639bd547` |
| `SHA256SUMS` | — | รวม checksum ของทั้งสองไฟล์ |

ตรวจสอบก่อนติดตั้ง:

```bash
sha256sum -c SHA256SUMS
```

## การเซ็นชื่อ

- `release` APK เซ็นด้วย APK Signature Scheme v2
- Certificate DN: `CN=CyberShot W800, OU=Independent, O=perpeppeper2, C=TH`
- Certificate SHA-256: `84f0680f008b3e8fbf0feb1561e4e313172be15a212e8401ea1ddea806ce853c`
- `debug` APK เซ็นด้วย Android debug key ตามมาตรฐาน (ใช้สำหรับทดสอบเท่านั้น)

## วิธีติดตั้ง

1. ดาวน์โหลด `CyberShot-W800-v1.0.0-release.apk`
2. เปิด "ติดตั้งจากแหล่งที่ไม่รู้จัก" สำหรับแอปจัดการไฟล์/เบราว์เซอร์
3. กดติดตั้งและเปิดแอป จากนั้นกดปุ่ม POWER เพื่อขออนุญาตใช้กล้อง

## การทดสอบใน Release นี้

- Unit + static tests: `node --test tests/*.test.mjs` — ผ่าน 26 รายการ (Node 22/26)
- ตรวจ APK ด้วย `aapt2 dump badging` และ `apksigner verify`: package/version/permissions/signature ถูกต้อง
- Web smoke test ผ่าน `pnpm serve` (HTTP 200 สำหรับ `index.html`, `src/main.js`, `styles/main.css`, `icon.svg`, `PRIVACY.md`)
- **ยังไม่ได้ทดสอบบนอุปกรณ์จริง** (ไม่มีอุปกรณ์เชื่อมต่อ ADB ในสภาพแวดล้อมที่ build) — โปรดรายงานปัญหาเป็น issue

## ข้อจำกัดความรับผิดชอบ

CyberShot W800 เป็นโครงการโอเพนซอร์สอิสระภายใต้สัญญาอนุญาต MIT **ไม่มีส่วนเกี่ยวข้อง ไม่ได้รับการสนับสนุน และไม่ใช่ผลิตภัณฑ์ของ Sony** ชื่อ "CyberShot" ใช้ในเชิงบรรยายสไตล์กล้อง Compact Digital เท่านั้น สี CCD และแฟลชทั้งหมดเป็นการจำลองด้วยซอฟต์แวร์ ไม่ใช่ข้อมูลจากเซนเซอร์ เลนส์ หรือแฟลชจริง

เว็บแอป: <https://perpeppeper2-ctrl.github.io/CyberShot-W800/> · ซอร์สโค้ด: <https://github.com/perpeppeper2-ctrl/CyberShot-W800>
