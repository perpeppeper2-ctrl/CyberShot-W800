# Third-party licenses

CyberShot W800 ใช้ dependency เท่าที่จำเป็นดังนี้:

| Package | Version | License | ใช้ใน | ลิงก์ |
| --- | --- | --- | --- | --- |
| `@capacitor/core` | 8.7.1 | MIT | runtime bridge (web + native) | https://www.npmjs.com/package/@capacitor/core |
| `@capacitor/android` | 8.7.1 | MIT | Android runtime | https://www.npmjs.com/package/@capacitor/android |
| `@capacitor/cli` | 8.7.1 | MIT | dev tool (`cap sync`) | https://www.npmjs.com/package/@capacitor/cli |
| `typescript` | ^5.9.3 | Apache-2.0 | dev tool (อ่าน `capacitor.config.ts`) | https://www.npmjs.com/package/typescript |

## Transitive dependencies

Dependency ทางอ้อมของ Capacitor CLI (เช่น `@ionic/utils-*`, `commander`, `fs-extra`) เป็นไปตามสัญญาอนุญาตของแต่ละแพ็กเกจ ดูรายการเต็มได้จาก `pnpm-lock.yaml` และ `pnpm licenses list`

## AndroidX / Jetpack

โปรเจกต์ Android ใช้ AndroidX libraries ที่ Capacitor template กำหนด (`appcompat`, `coordinatorlayout`, `core-splashscreen`, `core`, `fragment`, `webkit`, `activity`) ภายใต้ Apache License 2.0 — ดูเวอร์ชันใน `android/variables.gradle`

## ทรัพย์สินทางปัญญา

- ไม่มีโค้ด รูปภาพ โลโก้ หรือข้อมูลเฉพาะจาก Sony อยู่ในโปรเจกต์นี้
- ไอคอนแอปสร้างจากสคริปต์ `scripts/generate-icons.py` ของโครงการเอง (MIT)
- ชื่อ "CyberShot" ใช้ในเชิงบรรยายถึงสไตล์กล้อง Compact Digital และระบุชัดว่าไม่มีความเกี่ยวข้องกับ Sony
