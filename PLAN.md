# Tizimlar Xaritasi (System Map) — Web Ilova Rejasi

## 1. Maqsad
Bir nechta dastur (Odoo va boshqalar) o'rtasidagi ma'lumot almashinishni
UI orqali hujjatlashtirish: bloklar (tizimlar) yaratish, ular orasidagi
bog'liqliklarni chizish, har bir bog'liqlikka tafsilot kiritish.
To'liq lokal ishlaydi — internet/cloud talab qilinmaydi.

## 2. Texnologiyalar
| Qatlam | Tanlov | Izoh |
|---|---|---|
| Backend | Go (chiroyli: `net/http` + `chi` yoki `gin`) | Bitta binary, tez |
| DB | SQLite (`mattn/go-sqlite3` yoki `modernc.org/sqlite`) | Bitta fayl, oson backup |
| Frontend | React + Vite | SPA |
| Grafik | vis-network yoki Cytoscape.js | Interaktiv blok/strelka chizma |
| Auth | JWT (cookie yoki header) + bcrypt parol | 2 rol: admin / viewer |
| UI tili | O'zbekcha | Barcha matnlar — o'zbek |
| **Dizayn** | **Dark Pro (1-taklif)** | To'q fon (#0b1120), cyan aksent (#22d3ee), nur effekti; maket: `dizayn-takliflar.html` |

## 3. Ma'lumot modeli (sxemaviy daraja)

### users
| Maydon | Tur | Izoh |
|---|---|---|
| id | int | PK |
| username | text | unique |
| password_hash | text | bcrypt |
| role | text | `admin` \| `viewer` |
| created_at | datetime | |

### systems (bloklar)
| Maydon | Tur | Izoh |
|---|---|---|
| id | int | PK |
| name | text | masalan "Odoo CRM" |
| kind | text | `system` \| `database` \| `api` \| `service` |
| color | text | UI rangi |
| description | text | tavsif (markdown) |
| fields_json | json | ichidagi asosiy ma'lumotlar ro'yxati (ixtiyoriy, erkin) |
| created_by | int | users.id |
| created_at / updated_at | datetime | |

### data_stores (tizim ichidagi ma'lumot joylari) — YANGI
Har bir tizim ichidagi konkret ma'lumot manbalari: Odoo model/jadval,
fayl papkasi, navbat (queue), API endpoint, hisobot va h.k.
| Maydon | Tur | Izoh |
|---|---|---|
| id | int | PK |
| system_id | int | qaysi tizimga tegishli (FK systems) |
| name | text | masalan "Mahsulotlar (product.product)" |
| kind | text | `model` \| `table` \| `endpoint` \| `file` \| `queue` \| `report` |
| ref | text | texnik nom: Odoo model, jadval nomi, URL path... |
| key_fields_json | json | muhim maydonlar ro'yxati (nom, tur, izoh) |
| description | text | tavsif |
| created_by / timestamps | | |

### connections (bog'liqliklar / strelkalar)
| Maydon | Tur | Izoh |
|---|---|---|
| id | int | PK |
| from_system_id | int | manba tizim |
| to_system_id | int | manzil tizim |
| from_store_id | int \| NULL | **manba ma'lumot joyi** (null = tizim darajasida) |
| to_store_id | int \| NULL | **manzil ma'lumot joyi** |
| label | text | masalan "Mahsulotlar API" |
| direction | text | `one-way` \| `two-way` |
| protocol | text | REST / XML-RPC / DB / FTP ... (ro'yxat) |
| format | text | JSON / XML / CSV |
| schedule | text | real-time / kunlik / haftalik |
| transform | text | ma'lumot qanday o'zgaradi: "narx USD→UZS, sana formati" |
| description | text | qanday ma'lumot o'tishi |
| created_by / timestamps | | |

> Eski xatti-harakatlar saqlanadi: `from_store_id`/`to_store_id` null bo'lsa —
> strelka tizimlar orasida. To'ldirilgan bo'lsa — aniq ma'lumot joylarini bog'laydi.

### audit_log (kim nima qildi)
| Maydon | Tur | Izoh |
|---|---|---|
| id, user_id, action, entity, entity_id, created_at | | o'zgarishlar tarixi |

## 4. API endpoint'lari

```
POST   /api/auth/login          — login (username/password)
POST   /api/auth/logout
GET    /api/me                  — kim kirgan, roli

GET    /api/systems             — barcha bloklar
POST   /api/systems             — yangi blok        (admin)
PUT    /api/systems/:id         — tahrirlash        (admin)
DELETE /api/systems/:id         — o'chirish         (admin)

GET    /api/stores?system_id=   — tizimdagi ma'lumot joylari
POST   /api/stores              — yangi ma'lumot joyi (admin)
PUT    /api/stores/:id
DELETE /api/stores/:id
POST   /api/stores/import/odoo  — Odoo XML-RPC dan modellar/field'larni avto-olish
                                  (URL + login + parol kiritiladi; local server
                                  Odoo'ga LAN'dan ulanadi, internet emas)

GET    /api/connections         — barcha bog'liqliklar
POST   /api/connections         — yangi strelka     (admin)
PUT    /api/connections/:id
DELETE /api/connections/:id

GET    /api/graph               — vis-network uchun yagona JSON (nodes+edges)
GET    /api/audit               — tarix             (admin)
```

## 5. UI sahifalari
1. **Login** — oddiy forma, o'zbekcha.
2. **Xarita (asosiy sahifa)** — grafik canvas:
   - bloklarni sudrab ko'chirish, rang bilan turkum
   - **blokni ikki marta bosilsa — ochiladi (expand)**: ichidagi
     ma'lumot joylari (store) kichik kartochkalar ko'rinadi
   - strelka endi **store darajasidan-store darajasigacha** chizilishi mumkin
     (masalan Odoo'dagi "Mahsulotlar" → 1C'dagi "Nomenklatura")
   - strelkaga bosilsa — tafsilotlari paneli
   - "+ Tizim qo'shish" tugmasi (faqat adminga ko'rinadi)
   - strelka ustida: label + format belgisi
   - **Zoom rejimi:** "Tizimlar" (katta blok) / "Batafsil" (barcha store'lar)
3. **Blok tafsilotlari (panel/modal)** — nom, tavsif, ichidagi ma'lumot
   joylari ro'yxati (+ qo'shish), har bir store: nomi, turi, texnik ref,
   muhim maydonlari, kiruvchi/chiquvchi bog'liqliklar.
4. **Bog'liqlik tahriri (forma)** — manba/manzil tizim (dropdown),
   **manba store / manzil store (tanlash maydonlari, ixtiyoriy)**, label,
   yo'nalish, protokol, format, jadval, transformatsiya izohi.
5. **Foydalanuvchilar (admin)** — user qo'shish, rol berish, parol uzlash.
6. **Tarix (admin)** — audit log ro'yxati.

## 6. Xavfsizlik va ruxsatlar
- Parollar bcrypt bilan.
- JWT: 7 kunlik token; `viewer` rolida POST/PUT/DELETE 403 qaytaradi.
- Server faqat LAN interfeysida tinglaydi (`0.0.0.0:8080`), HTTPS majburiy emas
  (lokal tarmoq), lekin kod HTTPS uchun ham tayyorlanadi.

## 7. Ishga tushirish (deploy)
- Go backend: `go build` → bitta `systemmap.exe` → `0.0.0.0:8080` da ishlaydi,
  SQLite fayli yonida (`systemmap.db`), React build ham shu papkaga
  `embed` qilinadi (Go 1.16+ `embed`) → yakunda **bitta fayl**.
- Jamoa a'zolari brauzerda: `http://<server-ip>:8080`
- Backup: `systemmap.db` faylini nusxalash (cron/skript bilan).
- **Qarorlar (2026-12-26):**
  - Loyiha local **git** repositoriyasida yuritiladi
  - Server **avto-stand qilinmaydi** — qo'lda `systemmap.exe` ishga tushiriladi
  - Odoo avto-import: Odoo **internet URL** orqali XML-RPC bilan ulanadi
    (ilovaning o'zi lokal; bu yagona tashqi ulanish)
  - Foydalanuvchilarni qo'shish/rol/parol — **UI orqali** (admin sahifasi)

## 8. Bosqichlar (milestones)
| # | Bosqich | Natija | Taxminiy vaqt |
|---|---|---|---|
| 1 | Skelet: Go + SQLite + migrations + login (2 rol) | Ishga tushadigan server | 1–2 kun |
| 2 | CRUD API: systems, connections | Postman'da ishlaydi | 1 kun |
| 3 | React: login + xarita sahifasi (vis-network) | Bloklar ko'rinadi | 2–3 kun |
| 4 | UI: blok qo'shish/tahrir, strelka forma, tafsilot paneli | To'liq CRUD UI | 2–3 kun |
| 5 | **Ma'lumot joylari: store CRUD + expandable node + store→store strelkalar** | Chuqur daraja | 2 kun |
| 6 | Ruxsatlar (viewer read-only), audit log | Xavfsizlik | 1 kun |
| 7 | **Odoo import (XML-RPC)** — modellar/field'larni avto-olish | Avto to'ldirish | 1–2 kun |
| 8 | embed + bitta fayl build, LAN sinov, backup skripti | Tayyor mahsulot | 1 kun |

## 9. Qo'shimcha funksiyalar (1-bosqich bilan birga ishlanadi)

### Excel/CSV eksport
- `GET /api/export/systems.csv`, `/api/export/stores.csv`, `/api/export/connections.csv`,
  `/api/export/graph.csv` — UTF-8 BOM bilan (Excel'da to'g'ri ochiladi)
- UI'da "Eksport" tugmalari (xarita sahifasida)

### Versiyalar tarixi (node revision)
- Yangi jadval `revisions`: har bir tahrir/o'chirishdan oldin eski holat
  JSON snapshot sifatida saqlanadi
- `GET /api/revisions?entity=system|store|connection&entity_id=N` — tarix
- `POST /api/revisions/:id/restore` — eski versiyaga qaytarish (admin)
- UI: tafsilot panelida "Tarix" tabi + "Qaytarish" tugmasi

### Qidiruv va filtr
- Barcha ro'yxat endpointlarida `?q=` parametri (nom/label/ref bo'yicha LIKE)
- UI: chap panelda qidiruv maydoni; xaritada topilganlar ajratib ko'rsatiladi

## 10. Kelajakda (2-bosqich, hozir qilinmaydi)
- Boshqa tizimlar uchun avto-import (1C OData, MySQL/PostgreSQL introspection)
- Haqiqiy .xlsx eksport (excelize kutubxonasi bilan) — hozircha CSV (Excel-mos)