# Frontend uchun vazifalar (backend tomonidan)

Sana: 2026-12-20. Ro'yxatingizdagi 1–6-bandlar bajarildi va serverga joylandi:
`https://api.myschool.memortech.uz`. To'liq tafsilotlar yangilangan `FRONTEND_GUIDE.uz.md`
qo'llanmasida (biriktirilgan). Bu yerda nimani qilish kerakligi qisqa yozilgan.

## 0. Muhim: mashq id'lari o'zgardi

Kontent qayta import qilindi, shuning uchun eski mashq `id`lari endi ishlamaydi.
Saqlab qo'yilgan id'lar bo'lsa (`localStorage`, test ma'lumotlari), tozalang. Id'larni
kodga yozmang: har doim API'dan oling.

## 1. Kitob betlari (yangi)

- `GET /books` javobida `pages_available` bor. `GET /books/{book_id}/pages` har bir bet uchun
  `index`, `page`, `width`, `height`, `image_url` qaytaradi.
- Mashqdan betni ochish: `pages.find(p => p.page === exercise.page)`.
- `exercise.page` — mashq **bo'limi boshlanadigan bet**. Mashqning o'zi keyingi betda bo'lishi
  mumkin, shuning uchun "oldingi / keyingi bet" tugmalari bo'lsin.
- `width` va `height` bilan rasmga oldindan joy ajrating (`<img width height>` yoki CSS
  `aspect-ratio`), shunda sahifa sakramaydi.
- Faqat ochiq bet va uning ikki qo'shnisini yuklang. Hamma 150+ betni birdaniga ochmang.
- Betlar ro'yxati (kichik rasmlar) kerak bo'lsa, ayting: backend ~400 px li `thumb_url`
  qo'shadi. To'liq 1600 px li rasmlarni ro'yxatda ishlatmang.
- My Reading Book hozircha yo'q.

## 2. Linklar va kesh

- `stream_url` va `image_url` bir soat davomida o'zgarmaydi, kamida 2 soat ishlaydi. Shu
  sabab brauzer keshi ishlaydi. Linkni 1,5 soatdan ortiq saqlamang; `403` bo'lsa, trek, video
  yoki betlarni qayta so'rang (qo'llanmada tayyor kod bor).
- Kontent javoblarida `ETag` va `Cache-Control` bor: hech narsa qilish shart emas, brauzer
  o'zi tekshiradi. Faqat `fetch` da `cache: "no-store"` ishlatmang.

## 3. Refresh token

Server endi 30 soniyalik muhlat beradi (F5 paytidagi chiqib ketish muammosi uchun). Lekin
"bir vaqtda bitta refresh" qoidasi baribir qolsin (qo'llanmadagi `refreshOnce`).

## 4. Ma'lumotlar

- Siz topgan xatolar tuzatildi va butun baza skript bilan tekshirildi.
- Bo'lim nomi `"Page 15"` bo'lsa: Teacher's Book'da bu bo'limning sarlavhasi yo'q.
- `note: "The answers are in the audioscript of track 1.3."` bo'lsa: javob o'rniga shu
  trekning transkriptini ko'rsating (masalan, "Transkriptni ochish" tugmasi).
- Yana xato topsangiz: mashq `id`si va nima noto'g'ri ekanini yuboring.

## 5. Swagger va turlar

`/docs` da endi barcha javob sxemalari bor. TypeScript turlarini avtomatik yaratish mumkin
(faqat dev uchun, saytga og'irlik qo'shmaydi):

```bash
npx openapi-typescript https://api.myschool.memortech.uz/api/v1/openapi.json -o src/api/schema.d.ts
```

## 6. E-board uchun iloji boricha yengil kod (eng muhim talab)

E-board kompyuterlari kuchsiz. Sayt ularda qotmasligi kerak.

**Hajm chegarasi (budjet):**
- Birinchi ochilishdagi JavaScript: **150 KB dan oshmasin** (gzip bilan), CSS: 30 KB.
- Bosh sahifa sekin e-board'da 2–3 soniyada ochilsin.

**Kutubxonalar:**
- Og'ir kutubxonalarni ishlatmang: moment.js, butun lodash, katta UI to'plamlar (MUI, Ant
  Design va shunga o'xshash), animatsiya kutubxonalari. Kerakli kichik funksiyani o'zingiz
  yozing. Sana uchun brauzerning o'z `Intl.DateTimeFormat` i yetarli.
- Har bir yangi paketdan oldin hajmini tekshiring (masalan, bundlephobia.com).

**Kod:**
- Sahifalar bo'yicha bo'lib yuklang (code splitting): masalan, admin sahifalari alohida
  faylda bo'lsin, ustoz ularni yuklamasin. React bo'lsa: `React.lazy`.
- Uzun ro'yxatlarni (mashqlar, betlar) bo'lib ko'rsating yoki virtualizatsiya qiling.
- Bir xil so'rovni qayta yubormang: javoblarni keshlang (TanStack Query yoki oddiy `Map`).
- `setInterval` bilan doimiy so'rov yubormang. `scroll` va `resize` hodisalarini cheklang (throttle).

**Rasm, audio, video:**
- Rasmlarga `loading="lazy"` va `decoding="async"`.
- Bitta umumiy audio pleyer. Har trek uchun alohida `<audio>` yaratmang. Audio uchun
  `preload="none"`, video uchun `preload="metadata"`; `src` ni Play bosilganda qo'ying.

**Dizayn:**
- E-board grafik kartasi kuchsiz: ko'p `box-shadow`, `filter: blur`, `backdrop-filter` va katta
  CSS animatsiyalardan qoching. Animatsiya kerak bo'lsa, faqat `transform` va `opacity`.
- Shriftlar: tizim shrifti yoki bitta `woff2` shrift, `font-display: swap`.

**Build va o'lchash:**
- Serverga faqat `npm run build` natijasini qo'ying (minify, tree-shaking), source map'larsiz.
- Bundle hajmini ko'ring: Vite bo'lsa `npx vite-bundle-visualizer`.
- Lighthouse'da Performance kamida 85 bo'lsin.
- Eng muhimi: **e-board'ning o'zida** Chrome DevTools → Performance bilan yozib ko'ring.
  50 ms dan uzun vazifalar (Long tasks) bo'lmasin yoki juda kam bo'lsin.

## 7. Qaror kutilayotganlar (8-band)

- **O'quvchilar uchun Class Code:** manager boshida sayt faqat ustozlar uchun deb aytgan.
  Manager tasdiqlamaguncha bu qismni qurmang.
- **Kids, My Reading Book, HTML testlar:** materiallar va qaror kelgach.
- **Frontend domeni:** tanlangach ayting, CORS ro'yxatiga qo'shamiz. Frontendni shu serverga
  joylash kerak bo'lsa, birga qilamiz.

## 8. Tayyor bo'lgach yuboring

- Frontend manzili.
- Build hajmi: JS va CSS (KB, gzip bilan).
- Lighthouse natijasi va e-board'dagi sinov natijasi (qotyaptimi, qaysi sahifada).
