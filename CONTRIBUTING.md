# Contributing to CyberShot W800

ขอบคุณที่สนใจมีส่วนร่วม! โครงการนี้เน้นโค้ดเรียบง่าย ไม่เพิ่ม dependency โดยไม่จำเป็น และรักษาโทนภาพ/ค่าตั้งต้นของเอดิเตอร์ให้สอดคล้องกับต้นแบบ

## ขั้นตอน

1. Fork repository และสร้าง branch ใหม่จาก `main`
2. ติดตั้งและรันทดสอบ:
   ```bash
   pnpm install
   pnpm test
   pnpm build
   ```
3. แก้ไขให้เล็กและตรงจุด พร้อมเพิ่ม/อัปเดตเทสต์เมื่อแก้ logic ที่ไม่ใช่เรื่อง trivial
4. ตรวจว่าไม่มี import แบบ bare specifier ใน `src/` (เว็บต้องทำงานเป็น static ES modules บน GitHub Pages ได้)
5. เปิด Pull Request อธิบายสิ่งที่เปลี่ยน วิธีทดสอบ และผลกระทบ

## แนวทางโค้ด

- JavaScript ES modules ล้วนใน `src/` ไม่มี bundler/framework
- หลีกเลี่ยง dependency ใหม่ เว้นแต่จำเป็นจริงและอัปเดต `docs/third-party-licenses.md`
- ข้อความ UI หลักเป็นภาษาไทย โดยคงคำสั่ง/ชื่อปุ่มอังกฤษตามต้นแบบ
- ห้าม hardcode คีย์ รหัสผ่าน หรือ keystore ใน repo
- รักษา disclaimers ว่าเป็นการจำลองด้วยซอฟต์แวร์และไม่เกี่ยวข้องกับ Sony

## การรายงานบั๊ก

เปิด issue พร้อมระบุอุปกรณ์/เบราว์เซอร์ เวอร์ชันแอป ขั้นตอนทำให้เกิดปัญหา และผลที่คาดหวัง

## สัญญาอนุญาต

การส่งผลงานถือว่าคุณตกลงให้ผลงานอยู่ภายใต้ [MIT License](LICENSE) (Copyright (c) 2026 perpeppeper2)
