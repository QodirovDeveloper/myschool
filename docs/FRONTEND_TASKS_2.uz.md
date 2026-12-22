# Backend javobi: 10–11-bandlar va 21-dekabrdagi xabar

Sana: 2026-12-21. Server: `https://api.myschool.memortech.uz`. Hamma o'zgarishlar serverda.
To'liq tavsif yangilangan
`FRONTEND_GUIDE.uz.md` da (biriktirilgan). Mashq `id`lari **o'zgarmadi**.

## 1. CORS — tayyor (serverda)

`https://hw-myschool.vercel.app` CORS ro'yxatiga qo'shildi. Tekshirildi: shu domendan login
so'rovi o'tadi. `http://localhost:5173` ham qoldi.

## 2. Build hajmi

Qabul qilindi, chegaralar ichida. Lighthouse va e-board natijalarini kutamiz.

## 3. Betdagi koordinatalar — tayyor (serverda)

`GET /books/{book_id}/pages` dagi har bir betda endi siz so'ragan shakl bor:

```jsonc
// elementary-sb, 10-bet (haqiqiy javob)
{ "index": 11, "page": 10, "width": 1600, "height": 2017, "image_url": "...",
  "tracks":    [ { "id": "1.2", "x": 9.0,  "y": 30.5, "w": 3.8, "h": 1.4 },   // trek belgisi to'rtburchagi
                 { "id": "1.3", "x": 53.5, "y": 33.1, "w": 4.0, "h": 1.4 } ],
  "exercises": [ { "id": 9228, "x": 7.4,  "y": 31.2 },                        // mashq raqamining markazi
                 { "id": 9229, "x": 51.9, "y": 31.2 } ] }
```

- Foizda, betning chap-yuqori burchagidan. Belgi bo'lmagan betda `[]`.
- Bitta trek betda ikki marta bo'lishi mumkin ("Listen again"), orqadagi audioskript
  betlarida ham trek belgilari bor.
- Muhim: bizdagi PDF'lar ham skaner qilingan rasmlar ekan (ichida matn yoki vektor belgi
  yo'q). Shuning uchun koordinatalar ham rasmdan topildi. Farqi shundaki, backend har bir
  topilgan belgini kitob ma'lumotlari bilan tekshiradi: trek shu betning unitiga tegishli
  bo'lishi kerak, mashq raqami esa shu betdagi bo'limlarning mashqiga mos kelishi kerak.
  Xato o'qilgan raqamlar shu tekshiruvdan o'tmaydi.
- Natija (unit betlarida belgisi topilgan treklar):
  | Kitob | Topildi | Sizdagi natija |
  |---|---|---|
  | beginner-sb | 179 / 192 (93%) | 74% |
  | elementary-sb | 162 / 169 (96%) | 90% |
  | pre-intermediate-sb | 159 / 161 (99%) | 89% |
  | intermediate-sb | 123 / 139 (88%) | 79% |
  | upper-intermediate-sb | 147 / 156 (94%) | 79% |
  | advanced-sb | 125 / 142 (88%) | 80% |
  | elementary-wb | 44 / 64 (69%) | 43–66% |
  | upper-intermediate-wb | 71 / 79 (90%) | 43–66% |
  | advanced-wb | 27 / 29 (93%) | 43–66% |
- Mashq raqamlari (✓ uchun): Beginner 335, Elementary 332, Pre-Intermediate 377, Intermediate 391 ta
  mashq raqami joylashtirildi (taxminan 65–70%). Qolganlarida Teacher's Book raqamlashi kitobdagidan
  farq qiladi (masalan, kitobda "6", Teacher's Book'da "1"). Ularni noto'g'ri joyga qo'yishdan ko'ra
  qo'ymaslikni tanladik: bu mashqlar uchun ro'yxatdagi ✓ tugmasi qoladi.
- Topilmagan treklar va mashqlar uchun bet yonidagi ro'yxatni qoldiring.

## 4. Unitning bet oralig'i — tayyor (serverda)

`GET /books/{book_id}/units` va `GET /books/{book_id}/units/{unit}` da `"pages": [boshi, oxiri]`
(bosma bet raqamlari). 12 ta kitobning hammasida, 148 ta unitning hammasida bor.
Beginner–Intermediate SB'da Teacher's Book'dagi mashq betlari bilan solishtirib tekshirildi.
Masalan, `elementary-sb` 1-unit: `[10, 19]`.

## 5. "Javoblar audioskriptda" mashqlari — tayyor (serverda)

Unit sahifasidagi mashqqa `has_note` qo'shildi. `has_note: true` bo'lsa, mashqda Teacher's
Book izohi bor (masalan, "The answers are in the audioscript of track 1.3"). Javob tugmasini
`has_answers` yoki `has_note` `true` bo'lganda ko'rsating. Bunday mashqlar 169 ta (9229,
9231, 9237, 9241, 9261 ham shular ichida).

## 6. Trek nomlari

To'ldirish uchun manba yo'q:
- Advanced SB: kitobning audioskript sahifalarida treklar faqat raqam bilan berilgan, nomi
  yo'q.
- Upper-Intermediate SB: kitob faqat 26 ta audioskriptni bosgan; ulardagi 22 ta nom bazada bor.
- Audio fayllar ham faqat raqam bilan nomlangan (`5.10.mp3`). Workbook treklarida ham nom yo'q.

Shuning uchun nomlar bo'sh qoladi, siz aytgandek faqat raqamni ko'rsating.

## 7. Savol: Upper-Intermediate va Advanced SB'da mashq va javob nega yo'q?

Mashq va javoblar Teacher's Book'dan olinadi. Bizda faqat Beginner, Elementary,
Pre-Intermediate va Intermediate Teacher's Book'lari bor. Upper-Intermediate va Advanced
Teacher's Book'i (PDF) bo'lsa, xuddi shu yo'l bilan qo'shamiz. Hozircha bu ikki kitobda
`answers_available: false`.

## 8. Yangi: MySchool "My Reading Book" kitoblari — tayyor (serverda)

`GET /books` da 4 ta yangi kitob bor, `part: "rb"`:

| id | level | title | betlar |
|---|---|---|---|
| `beginner-rb` | `beginner` | My Reading Book Beginner | 49 |
| `beginner-plus-rb` | `beginner-plus` | My Reading Book Beginner+ | 79 |
| `elementary-rb` | `elementary` | My Reading Book Elementary | 81 |
| `pre-intermediate-rb` | `pre-intermediate` | My Reading Book Pre-Intermediate | 71 |

- Faqat betlar bor (`GET /books/{id}/pages`, `pages_available: true`). Unit, audio, video va
  mashq yo'q (`units_count: 0`).
- Bu kitoblarda bosma bet raqami yo'q: hamma betda `page: null`, tartib uchun `index` dan
  foydalaning.
- `beginner-plus` darajasi faqat shu kitobda bor; `edition: 1` (MySchool'ning o'z kitobi).

## 9. Hamma kitoblar tekshiruvi (audio, trek, video)

- Desktop'dagi hamma audio va video arxivlari bazada bor, sonlari mos keladi.
- Audiosi yo'q Workbook'lar: Beginner, Pre-Intermediate, Intermediate. Ularning betlarida
  tinglash mashqlari bor, lekin audio fayllari bizda yo'q. Maktab bersa, qo'shamiz.
- Video faqat Student's Book'larda bor (Headway Workbook'larida video bo'lmaydi).
- Workbook javoblari: pastdagi 10-bandga qarang.

## 10. Yangi: Workbook javoblari — Answer key betlari — tayyor (serverda)

Har bir Workbook oxirida javoblar kaliti (Answer key) bor. U skaner qilingan, mayda harflarni
OCR ishonchli o'qimaydi (masalan, "4.45" → "AAS"). Shuning uchun javoblar matn sifatida emas,
kalit betlarining o'zi (rasm) bilan beriladi: aniq va xatosiz.

- `GET /books/{wb}/units` va `GET /books/{wb}/units/{unit}` da yangi maydon:
  `"answer_pages": [84, 85]` — shu unit javoblari turgan kalit betlari (bosma raqam,
  `GET /books/{wb}/pages` dagi `page` bilan bir xil).
- Taklif: WB unit sahifasida "Javoblar" tugmasi → kitobni `answer_pages[0]` betida ochadi.
  Bitta betda oldingi yoki keyingi unit javoblari ham bo'lishi mumkin.
- 6 ta Workbook'ning 74 ta unitining hammasida bor. Student's Book va Reading kitoblarida `null`.
