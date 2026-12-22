# Shoshilinch: Workbook va Reading kitoblarining betlari ochilmayapti

Sana: 2026-12-22.

## Muammo

`https://hw-myschool.vercel.app/books/beginner-wb/units/1` sahifasida kitob betlari ko'rinmaydi.

Backend to'g'ri ishlayapti (tekshirildi):
- `GET /books/beginner-wb/units` → 1-unitda `"pages": [6, 11]`;
- `GET /books/beginner-wb/pages` → 106 ta bet;
- bet rasmlari ochiladi.

Sabab frontendda. Unit qaysi betlarda ekanini frontend faqat ikki joydan oladi: mashqlarning
`page` maydonidan yoki o'zining `public/hotspots/<kitob>.json` faylidan. Beginner,
Pre-Intermediate va Intermediate Workbook'larida mashq ham, audio (hotspot) ham yo'q.
Shuning uchun unitning betlari topilmaydi:
- unit kartasi o'quvchiga olib bormaydi (`readable: false`);
- "Open book" esa bet raqamisiz ochiladi va bo'sh chiqadi.

## Tuzatish

1. **Unit → bet (eng muhimi).** API'da har bir unitda `"pages": [boshi, oxiri]` bor (bosma bet
   raqami; siz so'ragan 4-band). Unit → birinchi bet xaritasini avval shundan tuzing. Bosma
   raqamni `GET /books/{id}/pages` dagi `page` orqali `index` ga o'giring. Topilmasa, hozirgi usul
   (mashqlar, hotspots) qolsin. Bu uch joyda kerak:
   - `pageIndex` dagi unit → bet xaritasi (BookReaderPage ichidagi `F`);
   - UnitsPage: unit kartalari (`readable` va `&page=`);
   - UnitPage: "Open book" havolasi (`&page=` mashq bo'lmasa ham qo'shilsin).
   Unitning oxirgi beti: `pages[1]`.
   Bu barcha Workbook'larni, Upper-Intermediate va Advanced SB'ni ham to'g'ri unitda ochadi.
2. **Reading kitoblari (`part: "rb"`).**
   - Bosh sahifada hozir faqat `sb` va `wb` bo'limlari bor: uchinchi bo'lim kerak
     ("My Reading Book"): `beginner-rb`, `beginner-plus-rb`, `elementary-rb`,
     `pre-intermediate-rb`.
   - `part` nomlari ro'yxatiga `rb` qo'shilsin (hozir faqat `sb` va `wb` bor).
   - `beginner-plus` darajasi sizning darajalar ro'yxatingizda yo'q, qo'shing ("Beginner+").
   - Bu kitoblarda unit yo'q (`units_count: 0`) va hamma betda `page: null`. Kitob sahifasidan
     to'g'ridan-to'g'ri o'quvchiga o'tsin: `/books/{id}/read?index=1`.
3. **Workbook javoblari.** WB unitidagi `"answer_pages": [boshi, oxiri]` uchun "Javoblar"
   tugmasi kerak: `/books/{id}/read?page=${answer_pages[0]}` (kitob oxiridagi Answer key beti).

## Tekshirish

- `beginner-wb`, `pre-intermediate-wb`, `intermediate-wb`: unit kartasi va "Open book" unit
  betlarini ochadi.
- `upper-intermediate-sb`, `advanced-sb` va hamma Workbook'lar ham to'g'ri unitda ochiladi.
- 4 ta Reading kitobi bosh sahifada ko'rinadi va ochiladi.
- WB unitidagi "Javoblar" tugmasi Answer key betini ochadi.

Batafsil: `FRONTEND_TASKS_2.uz.md` (8- va 10-bandlar) va `FRONTEND_GUIDE.uz.md`.
