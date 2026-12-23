# Frontend uchun: rollar (superadmin, admin, ustoz) va profil sahifasi

Sana: 2026-12-23. To'liq tavsif: `FRONTEND_GUIDE.uz.md`, 7-bo'lim; Swagger: `/docs`.

## 1. Rollar

`GET /auth/me` dagi `role` endi uchta qiymatdan biri: `superadmin`, `admin` yoki `teacher`.

| Rol | Ko'radi | Qo'sha oladi | O'zgartira va o'chira oladi |
|---|---|---|---|
| `superadmin` (`myschool`) | hamma admin va ustozlar | admin va ustoz | hamma admin va ustozni, rolini ham |
| `admin` | faqat o'zi qo'shgan ustozlar | faqat ustoz | faqat o'zi qo'shgan ustozlarni |
| `teacher` | — | — | — |

- Admin boshqa adminlarni va ularning ustozlarini umuman ko'rmaydi (bunday id'lar `404` beradi).
- Hech kim o'z hisobini admin sahifasida o'zgartirmaydi (`400`): buning uchun profil sahifasi.
- Superadmin hisobi faqat serverda buyruq bilan yaratiladi, saytdan emas.

## 2. Endpointlar

Eski `/admin/teachers` hozircha ishlaydi, lekin `/admin/users` ga o'ting.

| So'rov | Tana (body) | Natija |
|---|---|---|
| `GET /admin/users` | | hisoblar ro'yxati (pastda) |
| `GET /admin/users?role=admin` | | faqat adminlar (superadmin uchun) |
| `GET /admin/users?role=teacher` | | faqat ustozlar |
| `GET /admin/users?created_by=3` | | 3-adminning ustozlari (superadmin uchun) |
| `POST /admin/users` | `{ "username", "full_name", "password", "role" }` | `201`; username band → `409`; admin `role: "admin"` yuborsa → `403` |
| `PATCH /admin/users/{id}` | `full_name`, `password`, `is_active`, `role` dan istalgani | o'zgargan hisob; `role` ni faqat superadmin o'zgartiradi |
| `DELETE /admin/users/{id}` | | `204` |
| `PATCH /auth/me` | `{ "full_name" }` | o'z profili |
| `POST /auth/me/password` | `{ "current_password", "new_password" }` | yangi token juftligi |

Ro'yxatdagi har bir hisob:

```json
{ "id": 7, "username": "dilnoza", "full_name": "Dilnoza Karimova", "role": "teacher",
  "is_active": true, "created_at": "2026-12-17T10:00:00Z",
  "created_by_id": 3, "created_by_username": "aziza" }
```

`created_by_*` — hisobni kim qo'shgan. `null` bo'lsa: buyruq bilan yaratilgan yoki uni qo'shgan
admin o'chirilgan.

## 3. Sahifalar

### Menyu (rolga qarab)

- `superadmin`: **Adminlar**, **Ustozlar**, **Profil**.
- `admin`: **Ustozlarim**, **Profil**.
- `teacher`: **Profil** (admin menyusi ko'rinmasin).

### Superadmin: Adminlar

- Ro'yxat: `GET /admin/users?role=admin`. Ustunlar: ism, username, holati (faol/bloklangan),
  qo'shilgan sana, ustozlari soni. Sonni `?role=teacher` ro'yxatidan `created_by_id` bo'yicha
  sanang: API alohida son bermaydi.
- "Admin qo'shish": `POST /admin/users` va `role: "admin"`.
- Tahrirlash: ism, parolni tiklash, bloklash/ochish (`PATCH`).
- O'chirish: tasdiqlash oynasi bilan. Unda yozilsin: "Bu adminning ustozlari qoladi, ularni
  faqat siz boshqarasiz".
- Adminni bosganda uning ustozlari: `GET /admin/users?created_by=<id>`.

### Superadmin: Ustozlar

- Hamma ustozlar: `GET /admin/users?role=teacher`.
- "Kim qo'shgan" ustuni: `created_by_username`; admin bo'yicha filtr.
- "Ustoz qo'shish": `role: "teacher"`.
- Rolni o'zgartirish: "Admin qilish" yoki "Ustoz qilish" tugmasi (`PATCH` va `role`).

### Admin: Ustozlarim

- `GET /admin/users`: faqat o'zi qo'shgan ustozlar keladi.
- Qo'shish, tahrirlash (ism, parolni tiklash, bloklash) va o'chirish.
- "Admin qo'shish" tugmasi va rol tanlash bu sahifada bo'lmasin.

### Hamma uchun: Profil sahifasi (`/profile`)

- Ko'rsatiladi: username (o'zgarmaydi), ism, rol ("Superadmin", "Admin", "Ustoz") va
  qachon qo'shilgani (`created_at`). Hammasi `GET /auth/me` dan.
- Ismni o'zgartirish: `PATCH /auth/me`.
- Parolni almashtirish: joriy parol, yangi parol va takrori (kamida 8 belgi) →
  `POST /auth/me/password`.
  - Muvaffaqiyat: javobdagi **yangi tokenlarni saqlang**. Boshqa qurilmalardagi sessiyalar tugaydi.
  - `400` → "Joriy parol noto'g'ri".
  - `429` → "Juda ko'p urinish, keyinroq urinib ko'ring".
- "Chiqish" tugmasi.

## 4. Tekshirish

1. `myschool` (superadmin) bilan kirish: admin qo'shish, uning nomidan ustoz qo'shish, rolni
   almashtirish, adminni o'chirish (ustozlari superadmin ro'yxatida qoladi).
2. Admin bilan kirish: faqat o'z ustozlari ko'rinadi, "Admin qo'shish" yo'q.
3. Ustoz bilan kirish: admin menyusi yo'q, profil ishlaydi.
4. Profilda parolni almashtirish: eski parol bilan kirib bo'lmaydi, yangisi ishlaydi.
