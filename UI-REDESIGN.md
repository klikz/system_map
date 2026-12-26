# UI/UX Qayta ishlanish taklifi (V2) — "Tizimlar Xaritasi"

## Muammo (hozirgi holat)
- Foydalanuvchi modeli: **Tizim → ichida Bloklar → bloklar o'zaro bog'liq**
  (va ikki tizim bloklari ham bog'lanishi mumkin).
- Hozirgi UI: bloklar erkin nuqtalar sifatida ko'rinadi, tizim ichidagiligi
  faqat "Batafsil" rejimida mayda chiziqlar bilan ko'rinadi; bog'lash uchun
  chap paneldan strelkani topib, panelda dropdown tanlash kerak — uzoq, tushunarsiz.

## O'rganilgan manbalar (best practice)
1. **draw.io** — konteynerlar (shape ichida shape), connector handle'lari,
   o'ng tugma context menu, palette'dan sudrab qo'yish.
   https://www.drawio.com/docs/manual/connectors/
2. **n8n / Node-RED** — node'ga kelganda chekkada "handle" nuqtalari paydo
   bo'ladi; undan boshqa node'ga tortsaiz — Bog'lanish yaratiladi va kichik
   panel ochiladi. Node-RED palitrasi: "most flows begin" from dragging nodes.
   https://nodered.org/docs/user-guide/editor/
3. **Figma / FigJam / Miro** — double-click bo'sh joyda obyekt qo'shish,
   inline nomlash (ikkita bosish = nomini o'zgartirish), context menu,
   Ctrl+K command palette.
4. **IcePanel (C4 modeli)** — ierarxik yaqinlashtirish: tizim darajasidan
   blok darajasigacha "zoom in" qilish; abstraksiya ierarxik.
   https://icepanel.medium.com/how-to-create-interactive-zoomable-software-architecture-diagrams-6724f1d087ac
5. **HPE Design System — Drill down navigation** — ierarxik daraxtda
   bosqichma-bosqich chuqurlashish: "Tizimlar" ekrani → "Blok" ekrani.
   https://design-system.hpe.design/templates/drill-down-navigation
6. **Tree View pattern** — chap panelda yoziladigan daraxt: kengayuvchi
   tugunlar, tanlash holati, klaviatura navigatsiyasi.
   https://uxpatterns.dev/patterns/data-display/tree-view
7. **DBeaver ER diagram** — jadval ichida ustunlar ro'yxati (bizning
   "blok ichida parametrlar" our model'iga to'g'ri keladi), palette panel.
   https://dbeaver.com/docs/dbeaver/ER-Diagrams/
8. **Figma/Retool inspector** — tanlangan obyekt o'ng panelda:
   Ma'lumot / Xususiyatlar / Bog'liqliklar / Tarix tab'lari.

## Taklif qilinayotgan yadro o'zgarishlar

### A. Konteyner modeli (eng muhimi)
- Har bir **tizim = katta konteyner** (ramka): sarlavhasi, rangi, "+" tugmasi.
- **Bloklar konteyner ICHIDA** joylashadi — "bu blok Odoo'ga tegishli"
  vizual ravshan ko'rinadi.
- Blokni bir konteynerdan ikkinchisiga **sudrab ko'chirish = tizimini
  almashtirish** (drag & drop).
- Chap panelda ikki tomonlama sinxronlash: daraxt (Tizim → Bloklar) bilan.

### B. Bog'lash — handle orqali (eng ko'p foydalaniladigan)
- Blok ustiga kelsangiz — chekkalarida **ulanish nuqtalari (handle)** chiqadi.
- Handle'dan boshqa blokka tortsangiz — yangi strelka paydo bo'ladi va
  **kichik popover forma** ochiladi: nomi, protokol, format, jadval,
  API URL, auth, izoh (hozirgi ConnPanel maydonlari, lekin joyida).
- Strelka ichki (bir tizim bloklari) ham, tashqi (ikki tizim bloklari) ham
  bir xil usulda — farq qilmaydi, chunki bog'lanish store darajasida.
- Strelkaga bosilsa — popover'da tahrirlash; o'ng tugma — o'chirish.

### C. Drill-down (iki daraja)
- **"Tizimlar" ko'rinishi**: faqat konteynerlar + ulararo strelkalar
  (store'lar konteyner ichida ko'rinmaydi, lekin strelkalar konteynerlarga
  ulanadi). Toza, tushunarli katta rasm.
- Konteyerni **ikki marta bosish = ichiga kirish**: faqat shu tizimning
  bloklari + boshqa tizimlarga ketadigan strelkalar (tashqi uchi "portal"
  ko'rinishida). Yuqorida **breadcrumb**: "Barcha tizimlar › Odoo".
- IcePanel uslubidagi bosqichma-bosqich yaqinlashish.

### D. Tez qo'shish
- Konteyner sarlavhasidagi **"+"** = shu tizimga blok qo'shish.
- **Double-click** bo'sh joyda = yangi tizim (konteyner) yaratish.
- Blok nomini **ikkita bosish** bilan joyida o'zgartirish (inline rename).
- **Ctrl+K command palette**: "Blok qo'shish", "Bog'lash", "Qidirish" —
  klaviatura orqali harakat.

### E. O'ng tugma context menu
Blok ustida: Qo'shish → blok / Bog'lash → (boshqa blokni tanlash rejimi) /
Tahrirlash / O'chirish. Konteyner ustida: Blok qo'shish / Ichiga kirish /
Tahrirlash / O'chirish.

### F. Inspector (o'ng panel) — tab'li
Tanlangan obyektga qarab:
- **Blok**: Ma'lumot (nom, tur, ref) | Parametrlar (id/nomi/prefix...) |
  Bog'liqliklar (kiruvchi/chiquvchi ro'yxati) | Tarix (+Qaytarish)
- **Strelka**: Hozirgi ConnPanel maydonlari (API URL, auth, format...)
- **Konteyner**: nom, rang, tavsif, statistikа (necha blok)

### G. Kichik yordamchilar
- **Onboarding**: bo'sh xaritada 3 qadamli ko'rsatma ("Tizim qo'shing →
  blok qo'shing → handle'dan torting").
- **Hint chip**: konteyner boshida "4 blok" hisoblagichi.
- **Qidiruv** chap daraxt ustida ishlaydi (filtrlaydi).
- Terminologiya UI'da bir xil: "Tizim" va "Blok" (DB'da systems/stores
  o'zgarishsiz — faqat ko'rsatish o'zgaradi).

## Texnik jihat
- Vizualizatsiya: vis-network'dan **react-flow** yoki vis-network'ning
  custom node/container imkoniyatiga o'tish. Konteyner = katta node,
  ichidagi bloklar = uning ichidagi kichik node'lar (vis-network'da
  hierarchical edges yoki custom rendering).
  **Tavsiya: react-flow** — konteyner/group node, handle'lar, minimap,
  context menu — hammasi standart; MIT litsenziya; lokal build.
- Ma'lumot modeli O'ZGARMAVQ: systems / data_stores / connections
  (from_store_id/to_store_id allaqachon store darajasida).
  Faqat UI qatlami qayta yoziladi. Backend'ga qo'shimcha: konteyner ichidagi
  joylashuvni saqlash uchun stores'ga `pos_x/pos_y` (ixtiyoriy) va
  `PUT /api/stores/:id/move`.

## Bosqichlar (taklif)
1. **react-flow'ga o'tish** + konteyner (tizim) + ichki bloklar — 2-3 kun
2. Handle orqali bog'lash + popover forma — 1 kun
3. Drill-down (ikki daraja) + breadcrumb — 1 kun
4. Chap daraxt + drag&drop (blokni tizim almashtirish) — 1-2 kun
5. Context menu + Ctrl+K + inline rename — 1 kun
6. Inspector tab'li + onboarding — 1 kun

Jami: ~7-9 kun. Xohlasangiz 1-2 bosqichdan keyin ham ishlatish mumkin.