# Backend uchun vazifalar (frontend tomonidan)

Holat (2026-12-20): backend 1–6-bandlarni bajardi, javobi: `docs/FRONTEND_TASKS.uz.md`.
8-band (Class Code, Kids, My Reading Book, HTML testlar) qaror kutmoqda.

Sana: 2026-12-20. Ustozlar qismi frontendda tayyor: login, kitoblar, unitlar, mashqlar va
javoblar, audio va transkript, video, dars rejalari, admin (ustozlar). Quyidagilar backend
tomonida kerak.

## 1. Kitob betlari (eng muhimi)

Ustoz darsda kitobning o'zini ekranda ko'rsatishi kerak, lekin API'da betlar yo'q. PDF'lar
sizda bor. Frontend quyidagi shaklni kutadi; o'zgartirsangiz, oldindan ayting.

- Har bir PDF betini bir marta WebP rasmga aylantiring: kengligi ~1600 px, sifati ~75
  (bir bet ~150–300 KB). Masalan: `pdftoppm -r 150 -png book.pdf page`, keyin `cwebp -q 75`.
  Sekin e-board kompyuterida butun PDF'dan ko'ra bitta bet rasmi ancha tez ochiladi.
- Rasmlarni audio va video kabi imzolangan link bilan bering (2 soat, `Authorization`
  header'siz). Ochiq papka qilib qo'ymang: kitoblar mualliflik huquqi bilan himoyalangan,
  faqat tizimga kirgan ustoz ko'rishi kerak.
- Endpoint:

```http
GET /books/{book_id}/pages

200 → { "book_id": "elementary-sb", "pages": [
  { "index": 1,  "page": null, "width": 1600, "height": 2263,
    "image_url": "https://api.myschool.memortech.uz/media/pages/elementary-sb/0001.webp?md5=...&expires=..." },
  { "index": 12, "page": 10,   "width": 1600, "height": 2263, "image_url": "..." }
] }
```

  - `index`: PDF ichidagi tartib raqami (1 dan boshlanadi).
  - `page`: kitobga bosilgan bet raqami; muqova va kirish betlarida `null`.
  - `page` mashqlardagi `page` bilan bir xil bo'lishi shart: frontend mashqdan aynan shu
    betni ochadi va bet yonida shu betdagi mashqlar, Play va javob tugmalarini ko'rsatadi.
- `GET /books` javobiga `pages_available: true/false` qo'shing.
- Student's Book, Workbook (dars rejasidagi `wb_homework_pages` uchun kerak) va bo'lsa
  My Reading Book uchun.
- Rasmlarga `Cache-Control: public, max-age=86400`.

## 2. Imzolangan linklar keshlansin

Hozir har so'rovda `stream_url` imzosi yangi bo'ladi (`md5` har safar o'zgaradi), shuning
uchun brauzer bir xil audio va videoni qayta-qayta yuklaydi. `expires` ni vaqt oynasiga
yaxlitlang (masalan, joriy soatning boshi + 2 soat): shu oyna ichida link bir xil qoladi va
brauzer keshdan oladi. Media javoblariga `Cache-Control` qo'shing. Internet sekin
maktablar uchun bu muhim.

## 3. Refresh token uchun qisqa "grace period"

Muammo: refresh token bir martalik. Ustoz sahifani yangilasa (F5) va shu payt refresh
so'rovi yo'lda bo'lsa, server eski tokenni "ishlatilgan" deb belgilaydi, lekin yangi juftlik
brauzerga yetib bormaydi. Keyingi yuklanish eski tokenni yuboradi → `401` → ustoz tizimdan
chiqib ketadi. Test paytida bu bir marta bo'ldi; frontend buni o'zi to'liq hal qila olmaydi.

Taklif: ishlatilgan refresh token ~30 soniya ichida yana kelsa, `401` o'rniga o'sha
yangi juftlikni qaytaring. 30 soniyadan keyin odatdagidek rad eting.

## 4. Ma'lumotlardagi xatolar

Topilganlari (faqat uchta unit ko'rildi):

| Joy | Muammo |
|---|---|
| `elementary-sb`, unit 1, track `1.11` | `title` o'rnida Teacher's Book jumlasi: "Bring the focus back to Maria. Make it clear that" |
| `elementary-sb`, unit 1 | Bo'lim nomi `"M Thank you."` (transkript qatori), bo'limning birinchi mashqi: id `2393` |
| `beginner-sb`, unit 1 | Bo'lim nomi `"the students do the activity."`, birinchi mashqi: id `1920` |
| Exercise `2372` (`elementary-sb`, unit 1, "Hello!", 2-mashq) | Javob matnida transkript bor: "e 1.3 Meeting people C = Cathy D = Dan ..." |
| `elementary-sb`, unit 3 | Bo'lim nomi `"on p32.)"` (matn bo'lagi); track `3.3` nomi o'rnida Teacher's Book jumlasi: "When students have completed the text, play the" |
| Ko'p treklar | `title` bo'sh: `beginner-sb` unit 1 da 12 tadan 10 tasi, `elementary-sb` unit 1 da 1.1, 1.2, 1.6, 1.7, 1.10. Kitobda nomi bo'lsa to'ldiring, bo'lmasa bo'sh qolsin (frontend faqat raqamni ko'rsatadi). |

Butun bazani bir marta skript bilan tekshirib chiqing:
- kichik harf bilan yoki "M ..." kabi gapiruvchi harfi bilan boshlanadigan bo'lim nomlari;
- 40 belgidan uzun trek nomlari;
- javob matnida transkript ("C = Cathy" kabi).

## 5. Tezlik

`GET /books/elementary-sb/units/1` birinchi marta 15–20 soniya oldi, keyingi so'rovlar
0,3 soniya. Sovuq start yoki kesh yo'qligini tekshiring. Tavsiya: JSON uchun gzip yoki
brotli, kontent GET'lariga `ETag` va `Cache-Control: private, max-age=...`.

## 6. Swagger sxemalari

Kontent endpointlarida javob sxemasi bo'sh (`{}`): `/books/...`, `/courses/...`,
`/exercises/...`, `.../answers`. Pydantic response model qo'shing. Masalan, darslar
ro'yxati elementining shakli (`{ number, unit, title, sb_pages }`) hujjatda yo'q edi.

## 7. Deploy va CORS

- Frontend domeni tanlangach, uni CORS ro'yxatiga qo'shing (hozir faqat
  `http://localhost:5173`).
- Frontend: statik fayllar (`npm run build` → `dist/`). nginx misoli:

```nginx
server {
    server_name <frontend-domeni>;
    root /var/www/myschool-frontend/dist;

    location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }
    location / { try_files $uri /index.html; add_header Cache-Control "no-cache"; }

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;
}
```

- HTTPS (Let's Encrypt).

## 8. Reja bo'yicha API'da yo'q qismlar (qaror kerak)

- **O'quvchilar uchun Class Code bilan kirish** (6 ta kod: Level 1–5 va Kids). API darajalari
  `beginner` … `advanced` (6 ta): Level 1–5 qaysi darajalarga to'g'ri kelishi va Kids alohida
  bo'lishi aniqlansin. Kod bilan kirish endpointi va o'quvchi uchun cheklangan token kerak
  (javoblar va admin yo'q).
- **My Reading Book**: kitoblar, betlar, audio (bo'lsa).
- **HTML testlar**: testlarni saqlash va berish, natijani Class Code yoki anonim sessiya
  bilan saqlash.
- **Kids darajasi**: kitoblar, audio, video.

Frontend bu qismlarni endpointlar tayyor bo'lgach quradi.

## 9. Frontend javobi (FRONTEND_TASKS.uz.md bo'yicha, 2026-12-20)

- Kitob betlari qo'shildi: unit va dars sahifalaridan, mashqdagi `p. N` dan bet ochiladi; oldingi /
  keyingi bet (tugma, klaviatura, barmoq bilan surish), "bet raqamiga o'tish", faqat ochiq bet va
  ikki qo'shnisi yuklanadi, `width`/`height` bilan joy oldindan ajratiladi, 403 da linklar qayta olinadi.
  Bet yonida shu betdagi mashqlar (Play, javob). `thumb_url` hozircha kerak emas.
- `note: "The answers are in the audioscript of track X"`: javob o'rnida shu trek transkripti ochiladi.
- **Iltimos:** bunday mashqlarning ko'pida `has_answers: false` (masalan, `elementary-sb` unit 1:
  9229, 9231, 9237, 9241, 9261). Shuning uchun "Show answer" tugmasi chiqmaydi; hozircha frontend
  ularga "Notes" tugmasini qo'ydi. `has_answers: true` qilsangiz yoki `ExerciseSummary` ga `has_note`
  qo'shsangiz, ustoz javob tugmasini ko'radi.
- Hajm (`npm run build`, gzip): birinchi ochilishdagi JS ~109 KB (chegara 150 KB), CSS ~5 KB
  (chegara 30 KB). Sahifalar alohida bo'laklarda (admin sahifasi ~3 KB, ustozga yuklanmaydi).
- Lighthouse va e-board'dagi sinov hali qilinmadi; frontend domeni hali tanlanmagan.

## 10. To'liq tekshiruv natijasi va yangi so'rovlar (2026-12-20)

**Tekshiruv (API orqali, hammasi):** 12 ta kitobning hammasi bor, hammasida `pages_available: true`.
Har bir kitobdan sinab ko'rilgan bet rasmi, audio va video ochildi.

| Kitob | Betlar | Unitlar | Mashqlar (javobli) | Treklar | Videolar |
|---|---|---|---|---|---|
| beginner-sb | 147 | 14 | 478 (152) | 192 | 28 |
| elementary-sb | 158 | 12 | 481 (218) | 169 | 24 |
| pre-intermediate-sb | 161 | 12 | 542 (240) | 161 | 24 |
| intermediate-sb | 162 | 12 | 601 (283) | 139 | 24 |
| upper-intermediate-sb | 171 | 12 | 0 | 156 | 24 |
| advanced-sb | 177 | 12 | 0 | 142 | 24 |
| beginner-wb / pre-int-wb / int-wb | 106 / 93 / 92 | 14 / 12 / 12 | 0 | 0 | 0 |
| elementary-wb / upper-int-wb / advanced-wb | 98 / 97 / 94 | 12 | 0 | 64 / 79 / 29 | 0 |

Dars rejalari: Beginner 28, Elementary 31, Pre-Intermediate 36, Intermediate 36 (qolganlarida yo'q).
Qo'llanmadagi jadval bilan mos. Bo'sh trek nomlari ko'p: advanced-sb'da 142 tadan 142 tasi,
upper-intermediate-sb'da 156 tadan 134 tasi.

**Yangi so'rov 1 — betdagi tugmalar uchun koordinatalar (eng muhimi).** Ustozlar eski Headway
saytidagidek audio tugmasi va ✓ (javob) tugmasi kitob betining o'zida, aynan trek belgisi va
mashq raqami ustida turishini xohlaydi. Frontend buni faqat koordinatalar bo'lsa qila oladi.
Hozircha tugmalar har bir betning tepasida turibdi. Taklif: `GET /books/{book_id}/pages` dagi
har bir betga qo'shing (foizda, betning chap-yuqori burchagidan):

```jsonc
{ "index": 11, "page": 10, "width": 1600, "height": 2017, "image_url": "...",
  "tracks":    [ { "id": "1.1", "x": 8.7, "y": 25.3, "w": 4.9, "h": 1.4 } ],  // trek belgisi to'rtburchagi
  "exercises": [ { "id": 9229, "x": 52.1, "y": 30.4 } ] }                     // mashq raqamining markazi
```

Eski sayt (headway-4th) buni PDF'dan avtomatik olgan: PyMuPDF + OpenCV bilan trek belgilarini
topib, RapidOCR bilan raqamini o'qigan (`tools/build_level.py`). Kerak bo'lsa, shu skriptni beramiz.

**Yangi so'rov 2 — unitlarning bet oralig'i.** `GET /books/{book_id}/units` dagi har bir unitga
`"pages": [10, 19]` (bosma bet, boshi va oxiri). Hozir frontend uni mashqlardan taxmin qiladi va bu
faqat Beginner–Intermediate SB'da ishlaydi. Upper-Intermediate, Advanced va barcha Workbook'larda
unit bosilganda kitobni kerakli betda ochib bo'lmayapti.

**Savol:** Upper-Intermediate va Advanced SB'da mashq va javob umuman yo'q. Bu shundaymi yoki
keyin qo'shiladimi?

## 11. Frontend o'zi chiqargan audio koordinatalari (2026-12-21)

API'da koordinatalar bo'lmagani uchun frontend audio belgilarini bet rasmlaridan o'zi topdi
(`tools/hotspots`, natija `public/hotspots/<kitob>.json`). Treklarning qancha qismi betdagi belgiga
bog'landi: Elementary SB 90%, Pre-Intermediate SB 89%, Advanced SB 80%, Intermediate SB 79%,
Upper-Intermediate SB 79%, Beginner SB 74%, Workbook'lar 43–66%. Qolganlari ro'yxat orqali ijro
etiladi. Belgi rasmdan o'qilgani uchun ba'zan raqam xato o'qilishi mumkin.

10-banddagi so'rov hali ham kerak: PDF'dan olingan koordinatalar aniqroq bo'ladi va ✓ uchun mashq
raqamlarining joyini faqat PDF beradi. Backend bergach, frontend o'z faylidan voz kechadi.

## 12. Frontend javobi (FRONTEND_TASKS_2 va _3 bo'yicha, 2026-12-22)

Bajarildi va haqiqiy API bilan tekshirildi:
- Unit betlari `pages` dan olinadi. Hamma Workbook'lar, Upper-Intermediate va Advanced SB to'g'ri
  unitda ochiladi; unit kartasi va "Open book" kerakli betni ochadi.
- `rb` kitoblari bosh sahifada alohida "My Reading Book" bo'limida; to'g'ridan-to'g'ri o'quvchida
  ochiladi (`?index=1`). `beginner-plus` darajasi "Beginner+" (A1+) bo'lib ko'rsatiladi.
- Workbook unitida "Answers" tugmasi `answer_pages` betlarini rasm sifatida ko'rsatadi
  ("Open in the book" bilan kitobning o'zida ham ochiladi).
- Betdagi `tracks` va `exercises` ishlatiladi: ▶ trek belgisi yonida, ✓ mashq raqami yonida turadi.
  API joylashtirmagan treklar uchun frontend topgan belgilar qoldi (API belgisi bilan ustma-ust
  tushmasa); joyi yo'q mashqlarning ✓ i bet ustida ro'yxat bo'lib turadi.
- `has_note` bo'lsa ham javob tugmasi chiqadi (izoh va audioskript matni bilan).

**Ma'lumotdagi xato — SB unitlarining boshlanish beti.** 5 ta Student's Book'da (Beginner, Elementary,
Pre-Intermediate, Intermediate, Upper-Intermediate) `pages[0]` unitning ochilish betidan (rasm, sarlavha,
"Watch the video introduction" turgan bet) bir bet keyin. Masalan, `elementary-sb` 1-unit ochilish beti
bosma 9-bet, API esa `[10, 19]` beradi, 19-bet esa 2-unitning ochilish beti. Hamma unitda shunday
(Beginner: 7 → 8, 15 → 16 …). Advanced SB to'g'ri. Workbook'lar to'g'ri (`beginner-wb` 3-unit va
`intermediate-wb` 4-unit sarlavha betidan boshlanadi). Frontend hozircha SB'da unit boshini o'zi
topgan ochilish betlaridan oladi. **So'rov:** shu 5 kitobda `pages` ni ochilish betidan boshlang:
`[9, 18]`, `[19, 28]` …

**Mashq raqami noto'g'ri "1" ga bog'langan.** Bitta betda ikki bo'limning raqami bir xil bo'lsa
(masalan, oddiy mashq "1" va Grammar Spot qutisidagi "1"), raqam noto'g'risiga bog'lanishi mumkin.
Misol: `elementary-sb` 12-bet, mashq 9243 (Grammar Spot #1) `(7.4, 12.5)` ga qo'yilgan. Bu "Jason's
family" bo'limidagi "1 Listen to and read" raqami; Grammar Spot qutisi betning pastrog'ida. Shu holatda ✓
boshqa mashq yonida chiqadi. **So'rov:** betda bir xil raqam ikki marta bo'lsa, bo'limning joyiga qarab
tanlang, aniqlab bo'lmasa joylashtirmang.

**Yangilangan FRONTEND_GUIDE.uz.md bizga kelmadi:** qo'limizdagisi 20-dekabrdagi versiya. Yangi
maydonlar FRONTEND_TASKS_2 dagi misollar bo'yicha qilindi; yangi versiyani yuboring.

## 13. Kids kitoblari: audio va unitlar (2026-12-25)

FRONTEND_TASKS_5 bo'yicha Kids qo'shildi: alohida `/kids` sahifasi, 12 ta kitob, darajalar bo'yicha.

**Audio faqat bitta kitobda.** Serverda audio faqat `kids-5-cb` da (117 trek, bitta "Class audio"
unitida). Qolgan 11 ta kitobda (`kids-1-cb` … `kids-4-tb`, `kids-5-wb`) `units_count: 0`, audio yo'q.
**So'rov:** Class Book'lar (`kids-1-cb` … `kids-4-cb`) va audiosi bor Workbook'lar uchun audioni
yuklang (`kids-5-cb` dagi shaklda bo'lsa ham ishlaydi).

**Unitlar yo'q.** Kids kitoblarida API unit bermaydi, shuning uchun frontend unitlarni kitobning
o'zidan oldi: har bir bo'lim sarlavhasini (Starter, Unit 1 … 15, Fluency Time, Review, Extensive
reading, Culture …) va Workbook'lardagi Contents betini ko'z bilan tekshirib, boshlanish betini
yozdi (`src/kids/sections.ts`). Kitob sahifasida unitlar kartochka bo'lib turadi, o'quvchida bitta
unit ochiladi. **So'rov:** Kids kitoblariga Headway'dagidek unitlar qo'shing: `number`, `title`,
`pages` (bosma betlar), unitga tegishli treklar (`tracks`). Shunda frontend API'dagini oladi.
Diqqat: ba'zi kitoblar American English nashri (masalan `kids-2-wb` 4-unit "Do you have a
milkshake?", `kids-2-cb` da esa "Have you got a milkshake?"), nomlarni kitobdagidek bering.

**Treklar betda joylashtirilmagan.** `kids-5-cb` betlarida `tracks: []`. Frontend 117 ta trek
belgisining (qizil disk va raqam) joyini bet rasmlaridan o'zi topdi va hammasini ko'z bilan
tekshirdi (`public/hotspots/kids-5-cb.json`). **So'rov:** Headway'dagidek betdagi `tracks`
koordinatalarini Kids kitoblari uchun ham bering; trek `unit` maydoni unitni to'g'ri ko'rsatsin
(hozir hammasi `1`).
