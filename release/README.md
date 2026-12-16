# Release assets

โฟลเดอร์นี้เก็บไฟล์ metadata ของ release ส่วน APK และ `SHA256SUMS` จะถูกแนบกับหน้า GitHub Releases (ไม่อยู่ใน git)

## ไฟล์ที่เผยแพร่ใน GitHub Releases (v1.0.0)

| ไฟล์ | คำอธิบาย |
| --- | --- |
| `CyberShot-W800-v1.0.0-release.apk` | APK สำหรับเผยแพร่ (เซ็นชื่อด้วย release key) |
| `CyberShot-W800-v1.0.0-debug.apk` | APK สำหรับทดสอบ/ดีบัก |
| `SHA256SUMS` | ค่า SHA-256 ของไฟล์ APK ทั้งหมด |

## ตรวจสอบก่อนติดตั้ง

```bash
sha256sum -c SHA256SUMS
```

## หมายเหตุด้านความปลอดภัย

- คีย์สโตร์และรหัสผ่านไม่ได้อยู่ใน repository นี้
- APK release ถูกเซ็นชื่อด้วยคีย์ที่เก็บไว้นอก repo; ผู้ดูแลเท่านั้นที่ถือคีย์
- ดูรายละเอียดการ build ได้ใน [README.md](../README.md)
