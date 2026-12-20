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
