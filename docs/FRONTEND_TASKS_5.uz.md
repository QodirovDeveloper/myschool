# Frontend uchun: Kids kitoblari (Family and Friends)

Sana: 2026-12-25. Hammasi serverda ishlayapti. To'liq tavsif: `FRONTEND_GUIDE.uz.md`, Swagger: `/docs`.

## 0. Holat (saytning hozirgi kodi bo'yicha)

Kodda bor, qayta qilish shart emas: unit betlari (`pages`), WB javoblari (`answer_pages`),
`has_note`, API koordinatalari, Reading kitoblari, superadmin/admin sahifalari, profil.
Oldingi fayllar (2, 3, 4) endi kerak emas. **Qolgan ish: faqat Kids.**

## 1. Nima qo'shildi

`GET /books` da 12 ta yangi kitob bor: Oxford **Family and Friends 2nd edition**, 1–5 darajalar.

| id | level | part | title |
|---|---|---|---|
| `kids-1-cb` | `kids-1` | `cb` | Family and Friends 1 Class Book |
| `kids-1-wb` | `kids-1` | `wb` | Family and Friends 1 Workbook |
| `kids-2-cb` | `kids-2` | `cb` | Family and Friends 2 Class Book |
| `kids-2-wb` | `kids-2` | `wb` | Family and Friends 2 Workbook |
| `kids-3-cb` | `kids-3` | `cb` | Family and Friends 3 Class Book |
| `kids-3-wb` | `kids-3` | `wb` | Family and Friends 3 Workbook |
| `kids-3-tb` | `kids-3` | `tb` | Family and Friends 3 Teacher's Book |
| `kids-4-cb` | `kids-4` | `cb` | Family and Friends 4 Class Book |
| `kids-4-wb` | `kids-4` | `wb` | Family and Friends 4 Workbook |
| `kids-4-tb` | `kids-4` | `tb` | Family and Friends 4 Teacher's Book |
| `kids-5-cb` | `kids-5` | `cb` | Family and Friends 5 Class Book |
| `kids-5-wb` | `kids-5` | `wb` | Family and Friends 5 Workbook |

- Yangi `part` qiymatlari: `cb` (Class Book) va `tb` (Teacher's Book). `wb` avvalgidek Workbook.
- `edition: 2`.
- Hamma kitobda `pages_available: true` (`GET /books/{id}/pages`). Bet raqami ko'p betda
  o'qilgan (`page`), o'qilmagan betlarda `page: null`, shuning uchun `index` dan foydalaning.
- Unit yo'q (`units_count: 0`), mashq va javob ham yo'q. Bitta istisno: pastdagi 3-bandga qarang.

## 2. Bosh sahifa

- Headway va Reading bo'limlaridan keyin **Kids** bo'limi qo'shilsin.
- Darajalar bo'yicha guruhlang: Kids 1, Kids 2, … Kids 5. Har birida Class Book, Workbook va
  (3- va 4-darajada) Teacher's Book.
- Darajalar ro'yxatingizga `kids-1` … `kids-5` ni, `part` nomlariga `cb` → "Class Book",
  `tb` → "Teacher's Book" ni qo'shing.
- Kitobni bosganda: unit yo'q bo'lsa, o'quvchi ochilsin (`/books/{id}/read?index=1`). Buni
  Reading uchun yozgan qoidangiz (`units_count > 0`) o'zi hal qiladi. Faqat `kids-5-cb` da
  1 ta unit bor, u kitob sahifasiga o'tadi: o'sha yerda "Read the book" ham ko'rinib tursin.
- Muqovada hozir `rb` dan boshqa hamma kitobga "Headway" yoziladi. Kids uchun
  "Family and Friends" bo'lsin.

## 3. Audio (hozircha faqat Kids 5 Class Book)

- `kids-5-cb` da bitta unit bor: `GET /books/kids-5-cb/units` →
  `[{ "number": 1, "title": "Class audio", "tracks_count": 117, ... }]`.
- Treklar: `GET /books/kids-5-cb/units/1` (`tracks`, id'lar `"1"` … `"117"`),
  bitta trek: `GET /books/kids-5-cb/tracks/{id}` (`stream_url`).
- Taklif: `kids-5-cb` kitob sahifasida "Class audio" tugmasi yoki ro'yxat: 117 ta trek, raqami
  va davomiyligi bilan. O'quvchida (reader) audio panel ham bo'lsa yaxshi.
- **Diqqat:** Kids trek id'lari nuqtasiz (`"57"`), Headway'da esa `"unit.trek"` (`"1.13"`).
  Kodda unit raqami id'ning nuqtagacha qismidan olinadi (`split(".")[0]`), Kids'da bu "57-unit"
  bo'lib chiqadi. Unitni trek javobidagi `unit` maydonidan oling (`kids-5-cb` da doim `1`).
- `kids-5-cb` unitida `pages: null`: "Open book" `index=1` dan ochilsin.
- Boshqa Kids kitoblarida hozircha audio yo'q (`units_count: 0`); keyin qo'shilsa, xuddi shu
  shaklda bo'ladi.

## 4. Tekshirish

1. Bosh sahifada Kids bo'limi va 12 ta kitob ko'rinadi.
2. Har bir kitob o'quvchida 1-betdan ochiladi, betlar varaqlanadi.
3. `kids-5-cb` da 117 ta trek ijro etiladi.
4. Teacher's Book'lar (`kids-3-tb`, `kids-4-tb`) ham ochiladi.
