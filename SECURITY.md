# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | ✅ |

## Reporting a Vulnerability

โปรดรายงานช่องโหว่ผ่าน **GitHub Private Vulnerability Reporting** ของ repository นี้ (แท็บ Security → Report a vulnerability) หรือส่งข้อความส่วนตัวถึง **@perpeppeper2-ctrl** บน GitHub — กรุณาอย่ารายงานช่องโหว่ด้านความปลอดภัยใน public issue

จะพยายามตอบกลับภายใน 7 วัน และแจ้งความคืบหน้าตามลำดับ

## ขอบเขตที่ควรพิจารณา

- การอ่าน/เขียนไฟล์นอกเหนือจาก cache ของแอปและ `Pictures/CyberShotW800` ผ่าน native plugin
- การหลุดของ base64 หรือข้อมูลภาพไปยังเครือข่าย (แอปออกแบบให้ไม่อัปโหลดข้อมูลออกนอกอุปกรณ์)
- การใช้สิทธิ์ `CAMERA` / `WRITE_EXTERNAL_STORAGE` เกินจำเป็น
- ช่องโหว่ใน dependency (Capacitor, AndroidX)

## สิ่งที่ไม่อยู่ในขอบเขต

- การโจมตีที่ต้องใช้อุปกรณ์ปลดล็อกหรือ root แล้ว
- ปัญหาที่เกิดจากการใช้เว็บผ่าน HTTP (กล้องสดต้องใช้ HTTPS ตามข้อกำหนดของเบราว์เซอร์)
- ข้อจำกัดของเอนจินจำลองสี/แฟลชที่ไม่ใช่ช่องโหว่ด้านความปลอดภัย

## หลักปฏิบัติของโครงการ

- ไม่เก็บ keystore รหัสผ่าน หรือ secret ใด ๆ ใน repository
- Release APK เผยแพร่พร้อม `SHA256SUMS` ทุกครั้ง
