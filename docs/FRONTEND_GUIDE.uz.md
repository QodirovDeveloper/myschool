# Frontend uchun qo'llanma — MySchool Headway API

MySchool Headway backend'i ustiga frontend qurish bo'yicha qo'llanma. Sayt **faqat
ustozlar uchun** (o'quvchi akkauntlari yo'q) va asosan sinfdagi **e-board**larda
ishlatiladi. Backend kitoblar, unitlar tarkibi, mashq javoblari, listeninglar (audio va
transkript), videolar va MySchool dars rejalarini beradi.

## 1. Asosiy ma'lumotlar

| | |
|---|---|
| Base URL | `https://api.myschool.memortech.uz/api/v1` |
| Interaktiv hujjat (Swagger) | https://api.myschool.memortech.uz/docs |
| Format | JSON, UTF-8; sanalar UTC vaqtida |
| Akkauntlar | Ro'yxatdan o'tish yo'q. Ustoz akkauntlarini admin yaratadi. Test akkaunt uchun backend dasturchiga murojaat qiling. |
| CORS | Hozir ruxsat berilgan manzil: `http://localhost:5173`. Production manzilingizni backend dasturchiga yuboring, u qo'shib qo'yadi. |

Swagger'da sinab ko'rish uchun: `POST /auth/login` ni bajaring, javobdagi `access_token`
ni nusxalang, **Authorize** tugmasini bosib, tokenni joylang. Swagger auth va admin
endpointlari uchun aniq sxemalarni ko'rsatadi, kontent endpointlari uchun esa shu
qo'llanmadagi misollardan foydalaning.

## 2. Login va tokenlar

```http
POST /auth/login
{ "username": "teacher1", "password": "secret123" }

200 → { "access_token": "eyJ...", "refresh_token": "eyJ...", "token_type": "bearer", "expires_in": 3600 }
```

- Login va refresh'dan boshqa har bir so'rovga `Authorization: Bearer <access_token>`
  header'ini qo'shing.
- **Access token 60 daqiqa**, **refresh token 7 kun** amal qiladi.
- **Refresh token faqat bir marta ishlaydi.** `POST /auth/refresh` ga
  `{ "refresh_token": "..." }` yuborsangiz, yangi juftlik qaytadi, eskisi esa ishlamay
  qoladi. Bir vaqtda bir nechta so'rov 401 olsa, **bitta** refresh qiling va qolganlari
  uni kutib tursin (pastdagi kodga qarang). Ikkita parallel refresh ustozni tizimdan
  chiqarib yuboradi. Agar refresh javobi kelayotgan paytda sahifa yangilansa, o'sha eski
  refresh token 30 soniya ichida yana yuborilganda server o'sha yangi juftlikni qaytaradi,
  shuning uchun ustoz tizimdan chiqib ketmaydi.
- Chiqish: `POST /auth/logout` ga `{ "refresh_token": "..." }` → `204`, keyin ikkala
  tokenni ham unuting.
- `GET /auth/me` → `{ "id": 7, "username": "teacher1", "full_name": "...", "role": "teacher" }`.
  Admin sahifalarini faqat `role` qiymati `"admin"` bo'lganda ko'rsating.
- Login xatolari: `401` login yoki parol noto'g'ri, `403` akkaunt bloklangan, `429`
  15 daqiqa ichida 5 marta noto'g'ri parol kiritilgan. Oxirgisida "Keyinroq urinib
  ko'ring" deb ko'rsating: bu vaqt tugaguncha to'g'ri parol ham qabul qilinmaydi.

**E-board — umumiy kompyuter.** Access token'ni xotirada (o'zgaruvchida), refresh
token'ni `sessionStorage` da saqlang (brauzer yopilganda o'chadi) va **Chiqish**
tugmasini ko'zga tashlanadigan joyga qo'ying.

```ts
const API = "https://api.myschool.memortech.uz/api/v1";
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export async function login(username: string, password: string): Promise<void> {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw await toError(res);
  saveTokens(await res.json());
}

function saveTokens(tokens: { access_token: string; refresh_token: string }) {
  accessToken = tokens.access_token;
  sessionStorage.setItem("refresh_token", tokens.refresh_token);
}

// Only one refresh at a time: refresh tokens can be used once.
function refreshOnce(): Promise<boolean> {
  refreshing ??= (async () => {
    const refresh_token = sessionStorage.getItem("refresh_token");
    if (!refresh_token) return false;
    const res = await fetch(`${API}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token }),
    });
    if (!res.ok) return false;
    saveTokens(await res.json());
    return true;
  })().finally(() => (refreshing = null));
  return refreshing;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = () =>
    fetch(`${API}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers, Authorization: `Bearer ${accessToken}` },
    });
  let res = await send();
  if (res.status === 401 && (await refreshOnce())) res = await send();
  if (res.status === 401) {
    sessionStorage.removeItem("refresh_token");
    window.location.assign("/login");
  }
  if (!res.ok) throw await toError(res);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

async function toError(res: Response): Promise<Error> {
  const body = await res.json().catch(() => null);
  return new Error(body?.error?.message ?? `HTTP ${res.status}`);
}
```

## 3. Xatolar

Har bir xato bir xil ko'rinishda keladi:

```json
{ "error": { "code": "not_found", "message": "Unit 15 does not exist in book elementary-sb" } }
```

| HTTP | `code` | Ma'nosi |
|---|---|---|
| 400 | `bad_request` | Noto'g'ri so'rov (masalan, admin o'zini bloklamoqchi bo'lsa) |
| 401 | `unauthorized` | Token yo'q, noto'g'ri yoki muddati o'tgan, yoki parol noto'g'ri |
| 403 | `forbidden` | Akkaunt bloklangan yoki ustoz admin endpointini chaqirgan |
| 404 | `not_found` | Bunday kitob, unit, mashq, trek, video yoki dars yo'q |
| 409 | `conflict` | Bu username allaqachon band |
| 422 | `validation_error` | So'rov tanasi noto'g'ri (`message` da maydon nomi bo'ladi) |
| 429 | `too_many_requests` | Juda ko'p muvaffaqiyatsiz login urinishi |

## 4. Kontent qanday tuzilgan

- **12 ta kitob.** Kitob id = `<level>-<part>`. Darajalar: `beginner`, `elementary`,
  `pre-intermediate`, `intermediate`, `upper-intermediate`, `advanced`. Qism: `sb`
  (Student's Book) yoki `wb` (Workbook). Misol: `elementary-sb`.
- **Unitlar:** Beginner'da 14 ta, qolgan darajalarda 12 tadan.
- **Trek id** — kitobda 🔊 belgisi yonida yozilgan raqam: `"1.13"` = 1-unit, 13-trek.
  Ustoz kitobda ham, saytda ham bir xil raqamni ko'radi.
- **Mashq raqamlari unitning har bir bo'limida qaytadan boshlanadi**, shuning uchun
  bitta unitda "2-mashq" bir necha marta uchrashi mumkin. Har doim API bergan mashq
  `id` sidan foydalaning.
- **Hamma kitobda hamma narsa bor emas.** Bayroqlarni tekshiring va bo'sh qiymatlarni
  hisobga oling:

| Kitob | Audio | Video | Mashqlar va javoblar | Transkriptlar | Dars rejalari |
|---|---|---|---|---|---|
| Beginner, Elementary, Pre-Intermediate, Intermediate SB | bor | bor | bor | ko'pchiligi | bor |
| Upper-Intermediate SB | bor | bor | yo'q | ba'zilari | yo'q |
| Advanced SB | bor | bor | yo'q | ko'pchiligi | yo'q |
| Elementary, Upper-Intermediate, Advanced WB | bor | yo'q | yo'q | yo'q | yo'q |
| Beginner, Pre-Intermediate, Intermediate WB | yo'q | yo'q | yo'q | yo'q | yo'q |

  - `answers_available: false` → "Javoblar hali qo'shilmagan" deb ko'rsating.
  - `transcript: null` → transkript tugmasini yashiring.
  - Unit `title` i `""` bo'lishi mumkin (Upper-Intermediate, Advanced) → "Unit 3" deb ko'rsating.
  - `page` `null` bo'lishi mumkin. `answers` esa `[]` bo'lishi mumkin (masalan, speaking mashqlarida).
  - `note: "The answers are in the audioscript of track 1.3."` → javob sifatida shu trekning
    transkriptini ko'rsating.
  - `"Page 15"` deb nomlangan bo'lim Teacher's Book'da sarlavhasiz bo'lgan.
  - `pages_available: true` → kitob betlarini ko'rsatish mumkin (5-bo'lim).

## 5. Sahifalar va ularga kerakli so'rovlar

| Sahifa | So'rov |
|---|---|
| Kitoblar ro'yxati | `GET /books` |
| Kitob unitlari | `GET /books/{book_id}/units` |
| Unit sahifasi | `GET /books/{book_id}/units/{unit}` (bitta so'rov: bo'limlar, mashqlar, treklar, videolar) |
| "Javobni ko'rsatish" tugmasi | `GET /exercises/{exercise_id}` |
| Unitning barcha javoblari | `GET /books/{book_id}/units/{unit}/answers` |
| Listening pleyeri | `GET /books/{book_id}/tracks/{track_id}` |
| Unit videolari | `GET /books/{book_id}/units/{unit}/videos` (bitta video: `GET /videos/{video_id}`) |
| Dars rejasi | `GET /courses/{level}/lessons`, `GET /courses/{level}/lessons/{number}` |
| Kitob betlari | `GET /books/{book_id}/pages` |
| Admin: ustozlar | `GET/POST /admin/teachers`, `PATCH/DELETE /admin/teachers/{id}` |

Javob misollari (haqiqiy ma'lumotlar, qisqartirilgan):

```jsonc
// GET /books → list of these
{ "id": "elementary-sb", "level": "elementary", "part": "sb",
  "title": "Headway Elementary Student's Book", "edition": 5, "units_count": 12,
  "answers_available": true, "transcripts_available": true }

// GET /books/elementary-sb/units → list of these
{ "number": 1, "title": "Nice to meet you!", "tracks_count": 16, "videos_count": 2 }

// GET /books/elementary-sb/units/1  (no answers here, so it stays small)
{ "book_id": "elementary-sb", "number": 1, "title": "Nice to meet you!",
  "sections": [
    { "title": "Personal information",
      "exercises": [ { "id": 2374, "number": 2, "page": 11, "track_ids": ["1.4"], "has_answers": true } ] }
  ],
  "tracks": [ { "id": "1.13", "title": "Where's Maria?", "duration_sec": 66 } ],
  "videos": [ { "id": 42, "unit": 1, "kind": "opener", "title": "Unit 1 opener", "duration_sec": 103 },
              { "id": 35, "unit": 1, "kind": "main", "title": "London", "duration_sec": 528 } ] }

// GET /exercises/2374
{ "id": 2374, "number": 2, "page": 11, "track_ids": ["1.4"], "book_id": "elementary-sb",
  "unit": 1, "section": "Personal information",
  "instruction": "Focus attention on the gapped questions ...",   // Teacher's Book notes
  "answers": [ { "item": "1", "text": "..." }, { "item": null, "text": "free text answer" } ],
  "note": null }                                                  // or "Students' own answers"

// GET /books/elementary-sb/tracks/1.13
{ "id": "1.13", "title": "Where's Maria?", "duration_sec": 66, "book_id": "elementary-sb",
  "unit": 1, "exercise_ids": [], "transcript": "A = Andrew M = Maria ...",
  "stream_url": "https://api.myschool.memortech.uz/media/audio/elementary-sb/1.13.mp3?md5=...&expires=..." }

// GET /books/elementary-sb/units/1/videos → list of these
{ "id": 35, "unit": 1, "kind": "main", "title": "London", "duration_sec": 528,
  "stream_url": "https://api.myschool.memortech.uz/media/video/elementary-sb/unit-01-main.mp4?md5=...&expires=..." }

// GET /courses/elementary/lessons/1   (lessons exist for Beginner to Intermediate)
{ "level": "elementary", "number": 1, "unit": 1, "title": "Nice to meet you!",
  "sb_pages": "9-15", "tb_pages": "17-25", "wb_homework_pages": "6-8",
  "extra": ["Focus: reading and listening", "Presentation topic: London (TB p167-168)"],
  "exercise_ids": [2369, 2370, 2371], "track_ids": ["1.1", "1.2", "1.4"], "video_ids": [35, 42] }
```

Izohlar:
- `answers[].item` raqamli bandlar uchun `"1"`, `"2"`, ... bo'ladi, erkin matnli javob uchun esa `null`.
- `instruction` — Teacher's Book'dagi mashq izohi. Uni "Ustoz uchun izoh" sifatida ko'rsatish mumkin.
- Video `kind`: `"opener"` (unitga qisqa kirish videosi) yoki `"main"` (kitobdagi "Watch a video" filmi).
- Dars faqat id'larni beradi. Mashq, trek va videolarni yuqoridagi so'rovlar bilan yuklang.

**Kitob betlari.** `GET /books/{book_id}/pages` kitobning har bir betini WebP rasm sifatida
(kengligi taxminan 1600 px, 150–300 KB) PDF'dagi tartibda qaytaradi:

```jsonc
{ "book_id": "elementary-sb", "pages": [
  { "index": 1,  "page": null, "width": 1600, "height": 2017, "image_url": "https://api.myschool.memortech.uz/media/pages/elementary-sb/0001.webp?md5=...&expires=..." },
  { "index": 16, "page": 15,   "width": 1600, "height": 2017, "image_url": "..." } ] }
```

- `index` — PDF ichidagi tartib raqami, `page` — betga bosilgan raqam (muqovalarda `null`).
  `page` mashqlardagi `page` bilan bir xil raqamlashda.
- Mashqning `page` qiymati — uning **bo'limi boshlanadigan bet**. Mashqning o'zi keyingi
  betda bo'lishi mumkin, shuning uchun ustozga betni varaqlash imkonini bering.
- `image_url` — `stream_url` kabi imzolangan link (6-bo'lim).

## 6. Audio va video

- `stream_url` (va betdagi `image_url`) — **imzolangan https link**. U butun soat davomida
  bir xil qoladi, shuning uchun brauzer keshdagi nusxani qayta ishlatadi, va kamida 2 soat
  amal qiladi. Uni to'g'ridan-to'g'ri
  `<audio src>` yoki `<video src>` ga qo'ying. `Authorization` header kerak emas: ruxsat
  imzoning o'zida. Oldinga-orqaga o'tkazish ishlaydi (server HTTP Range so'rovlarini
  qo'llab-quvvatlaydi).
- 2 soatdan keyin link `403` qaytaradi. Media elementining `error` hodisasini tinglang,
  trek yoki videoni qayta so'rab yangi link oling va `currentTime` dan davom ettiring:

```ts
audio.addEventListener("error", async () => {
  const position = audio.currentTime;
  const track = await api<{ stream_url: string }>(`/books/${bookId}/tracks/${trackId}`);
  audio.src = track.stream_url;
  audio.currentTime = position;
  await audio.play();
}, { once: true });
```

- **E-board'da tezlik** (eski demo u yerda sekin ishlagan): ro'yxatdagi audiolar uchun
  `preload="none"`, videolar uchun `preload="metadata"` ishlating va unitdagi har bir trek
  uchun bir vaqtning o'zida pleyer yaratmang.

## 7. Admin sahifalari (faqat `admin` roli uchun)

| So'rov | Tana (body) | Natija |
|---|---|---|
| `GET /admin/teachers` | | `{ id, username, full_name, role, is_active, created_at }` ro'yxati |
| `POST /admin/teachers` | `{ "username", "full_name", "password" }` | `201` va ustoz; username band bo'lsa `409` |
| `PATCH /admin/teachers/{id}` | `full_name`, `password`, `is_active` dan istalgani | o'zgartirilgan ustoz |
| `DELETE /admin/teachers/{id}` | | `204` |

- Username: 3–50 belgi, harflar, raqamlar, `.`, `_` va `-`. Parol: kamida 8 belgi.
- Bloklash (`is_active: false`) ustozni darhol tizimdan chiqaradi. Parol almashtirilgandan
  keyin esa uning joriy sessiyasi bir soat ichida tugaydi (refresh token ishlamay qoladi).
- Admin o'z akkauntini bloklay yoki o'chira olmaydi (`400`).

## 8. Tezlik bo'yicha maslahatlar

- Kontent kun davomida o'zgarmaydi, shuning uchun GET javoblarini frontend'da keshlang
  (masalan, TanStack Query'da uzun `staleTime` bilan). Faqat `stream_url` ni taxminan
  1,5 soatdan ortiq saqlamang.
- Kontent javoblarida `ETag` va `Cache-Control: private, max-age=300` bor: brauzer ularni
  o'zi tekshiradi va hech narsa o'zgarmagan bo'lsa, kichik `304` javob oladi.
- Unit sahifasi uchun bitta so'rov yetarli. Javoblarni faqat ustoz so'raganda yuklang.

## 9. Backend dasturchiga nimalarni yuborish kerak

- Frontend manzillaringiz (lokal va production): CORS ro'yxatiga qo'shish uchun.
- Noto'g'ri yoki yetishmayotgan javob: mashqning `id` si va nima noto'g'ri ekani.
- O'zgartirish yoki qo'shish kerak bo'lgan har qanday maydon yoki endpoint.
