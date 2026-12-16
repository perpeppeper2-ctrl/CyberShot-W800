# Changelog

รูปแบบอ้างอิง [Keep a Changelog](https://keepachangelog.com/th/1.1.0/) และใช้ [Semantic Versioning](https://semver.org/)

## [1.0.0] — 2026-12-15

### Added
- เว็บคอร์แบบ static ES modules: กล้องภาพสด, ซูมดิจิทัล, ถ่ายภาพ, เอดิเตอร์, แกลเลอรี (IndexedDB)
- เอนจิน Exposure, W800-inspired Color, CCD Character และ PhotoProcessor pipeline
- การจำลองแฟลชด้วยซอฟต์แวร์ (OFF/AUTO/ON/INDOOR) พร้อม falloff และ auto threshold
- เอดิเตอร์: sliders 5 ค่า, preset AUTHENTIC/VIVID/SOFT/NEUTRAL, undo/reset, hold-to-compare, ส่งออก JPEG/PNG
- Capacitor Android 8.7.1 (appId `com.cybershot.w800`, minSdk 24, targetSdk 36, versionName 1.0.0)
- Java native plugin `CyberShotNative`: device info, camera permission, system camera fallback, image picker, MediaStore save
- ไอคอนและ splash screen ธีม W800, manifest สิทธิ์กล้อง/ที่เก็บแบบมีขอบเขต
- Unit tests (`node:test`) และ static tests
- GitHub Actions: CI build/test + Android APK, GitHub Pages deploy
- เอกสาร MIT LICENSE, README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, PRIVACY, third-party licenses

### Notes
- แอปนี้เป็นการจำลองด้วยซอฟต์แวร์ ไม่เกี่ยวข้องกับ Sony และไม่ควบคุม LED แฟลชจริง
- Google Play ไม่ได้เผยแพร่ผ่านช่องทางนี้ ใช้ APK จาก GitHub Releases
