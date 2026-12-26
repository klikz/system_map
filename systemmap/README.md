# Tizimlar Xaritasi (System Map)

Bir nechta dastur (Odoo, 1C, veb-sayt, ma'lumot omborlari) o'rtasidagi
ma'lumot almashinishni hujjatlashtiruvchi lokal veb-ilova.
To'liq offline ishlaydi — cloud/internet talab qilinmaydi
(faqat Odoo/MySQL/PG import qilishda ulanish kerak bo'ladi).

## Imkoniyatlar
- Interaktiv xarita: tizimlar, ichidagi ma'lumot joylari (store'lar), strelkalar
- Store darajasidagi bog'liqliklar (masalan Odoo `product.product` → 1C `Nomenklatura`)
- Qidiruv, CSV/Ekscel eksport, PDF hisobot (bosma), annotatsiyalar
- Odoo XML-RPC import, MySQL/PostgreSQL/OData introspection
- 2 rol: admin (yozadi) / viewer (faqat ko'radi), audit tarixi, versiyalarni qaytarish
- Zaxira (backup) — server ishlab turganda ham xavfsiz nusxa

## Tez ishga tushirish
1. (bir marta) `cp .env.example .env` — portlar shu faylda sozlanadi:
   `PORT` (backend), `HOST` (manzil), `DEV_PORT` (frontend dev-server).
2. `systemmap` papkasida `start.bat` ni ishga tushiring.
3. Brauzerda oching: `http://localhost:8080`
   (jamoa a'zolari: `http://<server-kompyuter-IP>:8080`)
4. Birinchi kirish: login `admin`, parol `admin123`.
   **Dastur yangi parol kiritishni majburiy talab qiladi.**

## Jamoa serveriga joylashtirish
1. `make build` (yoki Windows'da `frontend`da npm build + `go build`) dan keyin
   `build/` papkasini serverga ko'chiring: binary, `web/`, `start.bat`, `.env.example`.
   Sozlash: `.env.example` ni `.env` ga nusxalab, portlarni o'zgartiring.
2. Windows firewall'da 8080 portni oching (bir marta, administrator sifatida):
   ```
   netsh advfirewall firewall add rule name="Tizimlar Xaritasi" dir=in action=allow protocol=TCP localport=8080
   ```
3. `start.bat` ni ishga tushiring.

## Muhim fayllar
| Fayl | Vazifa |
|---|---|
| `build/systemmap.exe` | Bitta fayldagi server (backend + frontend ichida) — `make build` dan keyin |
| `systemmap.db` | Barcha ma'lumot (SQLite) — **zaxira shu faylni nusxalash** |
| `secret.key` | JWT imzo kaliti — o'chirmang (o'chirilsa, barcha sessiyalar yopiladi) |
| `backups/` | Zaxira nusxalari (`backups.bat` yoki UI'dagi 💾 tugmasi) |

## Zaxira (backup)
- Avtomatik emas: `backup.bat` ni ishga tushiring yoki ilovadagi **💾 Zaxira** tugmasi.
- Nusxalar `backups/systemmap-YYYY-MM-DD_HHMMSS.db` ko'rinishida saqlanadi.
- Tavsiya: haftida kamida 1 marta ishga tushiring.

## Parolni uzlash
- Foydalanuvchilar → foydalanuvchi yonida "Parol uzlash".
- O'zingizniki: chiqib, yangi parol bilan qayta kiring (majburiy uzlash ekrani chiqmaydi,
  chunki parol allaqachon uzatilgan).

## Yangi tizim qo'shish
- Qo'lda: "+ Tizim qo'shish" → keyin ichidagi ma'lumot joylarini qo'shing.
- Odoo orqali: "⬇ Odoo import (XML-RPC)" → URL/DB/login/parol → modellarni tanlang.
- MySQL/PostgreSQL/1C OData orqali: "⬇ Ombor import".

## Qayta build qilish (dasturchi uchun)
```
cd frontend
npm install
npm run build      # ../web papkasiga yozadi
cd ..
go build -o systemmap.exe .
```
Talablar: Go 1.27+, Node 20+.

## Xavfsizlik eslatmalari
- Server faqat LAN uchun: `0.0.0.0:8080`. Internetga ochmang.
- `admin123` default paroli birinchi kirishda majburiy uzatiladi.
- Barcha o'zgarishlar "Tarix" (audit) sahifasida ko'rinadi.