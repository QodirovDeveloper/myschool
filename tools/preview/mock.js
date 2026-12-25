// Design preview without a login: answers the app's API calls in this browser tab with made-up
// data (books incl. Reading books, units with page ranges and Answer key pages, pages drawn as
// SVG with label and exercise positions, tracks, a short canvas video, admins and teachers; Kids
// books with kids-5-cb's 117-track "Class audio"), so
// every page can be looked at and clicked through while nobody is signed in. Dev only; nothing
// reaches the real API and nothing is saved. Never type a real password for a preview.
//
//   npm run dev, open http://localhost:5173, then in the browser console:
//   (await import("/tools/preview/mock.js")).start("/books/elementary-sb/read?unit=1")
//   (await import("/tools/preview/mock.js")).start("/admin/admins", "superadmin")  // or "admin", "teacher"
//
// Move around with window.__go("/books/elementary-sb") (no reload); window.__role("teacher")
// switches the signed-in account. A reload ends the preview: the fake session is removed first,
// so the app goes back to the login page.

const LEVELS = ["beginner", "elementary", "pre-intermediate", "intermediate", "upper-intermediate", "advanced"];
const READING = [["beginner", 49], ["beginner-plus", 79], ["elementary", 81], ["pre-intermediate", 71]];
const TITLES = ["Nice to meet you!", "Work and family", "Have a nice day!", "What do you like?", "Where I live", "Past times", "Then and now", "Stories", "Food and drink", "Bigger and better!", "Looking good!", "Life's an adventure!", "Just wondering", "Have you ever?"];
const SECTIONS = ["Starter", "Personal information", "Grammar spot", "Vocabulary and listening", "Reading and speaking", "Everyday English", "Writing"];
const TRACK_TITLES = ["Where's Maria?", "A family photo", "Numbers 1–20", "At the café", "Everyday English", "Saying hello"];

const name = (l) => (l === "beginner-plus" ? "Beginner+" : l.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("-"));
const withExercises = (id) => /^(beginner|elementary|pre-intermediate|intermediate)-sb$/.test(id);
const unitStart = (u) => 10 + (u - 1) * 10; // printed page where unit u starts (10 pages a unit)

const books = [
  ...LEVELS.flatMap((l) =>
    ["sb", "wb"].map((p) => ({
      id: `${l}-${p}`, level: l, part: p, title: `Headway ${name(l)} ${p === "sb" ? "Student's Book" : "Workbook"}`,
      edition: 5, units_count: l === "beginner" ? 14 : 12, answers_available: withExercises(`${l}-${p}`),
      transcripts_available: true, pages_available: true,
    })),
  ),
  ...READING.map(([l]) => ({
    id: `${l}-rb`, level: l, part: "rb", title: `My Reading Book ${name(l)}`, edition: 1, units_count: 0,
    answers_available: false, transcripts_available: false, pages_available: true,
  })),
];
// Kids: Family and Friends 2nd edition, levels 1–5; Teacher's Books for 3 and 4. Pages only, except
// kids-5-cb's one unit, its class audio (tracks "1" … "117", no unit part in the id).
const KIDS = [1, 2, 3, 4, 5].flatMap((n) => [...["cb", "wb"], ...(n === 3 || n === 4 ? ["tb"] : [])].map((p) => [n, p]));
books.push(
  ...KIDS.map(([n, p]) => ({
    id: `kids-${n}-${p}`, level: `kids-${n}`, part: p,
    title: `Family and Friends ${n} ${{ cb: "Class Book", wb: "Workbook", tb: "Teacher's Book" }[p]}`,
    edition: 2, units_count: n === 5 && p === "cb" ? 1 : 0, answers_available: false, transcripts_available: false, pages_available: true,
  })),
);
const isKids = (id) => id.startsWith("kids-");
const KIDS_PAGES = {
  "kids-1-cb": 130, "kids-1-wb": 138, "kids-2-cb": 130, "kids-2-wb": 137, "kids-3-cb": 138, "kids-3-wb": 138,
  "kids-3-tb": 169, "kids-4-cb": 128, "kids-4-wb": 138, "kids-4-tb": 169, "kids-5-cb": 138, "kids-5-wb": 138,
};
const KIDS_AUDIO = Array.from({ length: 117 }, (_, k) => ({ id: String(k + 1), title: k % 4 === 0 ? `Lesson ${Math.floor(k / 4) + 1} song` : "", duration_sec: 35 + ((k * 37) % 150) }));
const readingPages = (id) => READING.find(([l]) => `${l}-rb` === id)?.[1];
// Workbooks: the Answer key at the back (after unit 14's pages), two units a page, each unit's
// answers over two pages.
const answerPages = (bookId, u) => (bookId.endsWith("-wb") ? [150 + Math.floor((u - 1) / 2), 151 + Math.floor((u - 1) / 2)] : null);

const exercises = new Map();

function unit(bookId, u) {
  if (isKids(bookId)) {
    return { book_id: bookId, number: 1, title: "Class audio", sections: [], tracks: KIDS_AUDIO, videos: [], pages: null, answer_pages: null };
  }
  let id = u * 1000;
  const sections = withExercises(bookId)
    ? SECTIONS.map((title, i) => ({
        title,
        exercises: [1, 2, 3].map((number) => {
          const e = {
            id: ++id, number, page: unitStart(u) + Math.floor(i * 1.4), track_ids: number === 1 ? [`${u}.${(i % 9) + 1}`] : [],
            has_answers: number !== 3, has_note: number === 3 && i % 2 === 0, book_id: bookId, unit: u, section: title,
          };
          exercises.set(e.id, e);
          return e;
        }),
      }))
    : [];
  // Every Student's Book and Workbook has audio (Beginner, Pre-Intermediate and Intermediate
  // Workbooks since 2026-12-24).
  return {
    book_id: bookId,
    number: u,
    title: /^(upper|advanced)/.test(bookId) ? "" : TITLES[(u - 1) % TITLES.length],
    sections,
    tracks: Array.from({ length: 9 }, (_, k) => ({ id: `${u}.${k + 1}`, title: k % 3 === 1 ? "" : TRACK_TITLES[k % 6], duration_sec: 40 + k * 17 })),
    videos: bookId.endsWith("-sb")
      ? [
          { id: u * 10 + 1, unit: u, kind: "opener", title: `Unit ${u} opener`, duration_sec: 103 },
          { id: u * 10 + 2, unit: u, kind: "main", title: ["London", "The Shard", "A day in Dubai", "Fast food"][u % 4], duration_sec: 528 },
        ]
      : [],
    pages: [unitStart(u), unitStart(u) + 9],
    answer_pages: answerPages(bookId, u),
  };
}

/**
 * What the API found on a printed page: the track labels' boxes and the exercise numbers'
 * centres (made up: one row per exercise). The "Writing" section's numbers are "not found", so
 * its ✓ falls back to the chip above the page.
 */
function marks(bookId, printed) {
  const tracks = [];
  const found = [];
  if (printed === null || printed < 10 || printed > 129) return { tracks, exercises: found };
  const d = unit(bookId, Math.floor((printed - 10) / 10) + 1);
  for (const s of d.sections) {
    for (const e of s.exercises) {
      if (e.page !== printed || s.title === "Writing") continue;
      const y = 24 + (e.number - 1) * 22;
      found.push({ id: e.id, x: e.number === 3 ? 52 : 7, y });
      for (const t of e.track_ids) tracks.push({ id: t, x: 9.5, y: y - 0.7, w: 3.8, h: 1.4 });
    }
  }
  // Books without exercises: the unit's tracks spread over its pages.
  if (d.sections.length === 0) {
    d.tracks.forEach((t, k) => {
      if (unitStart(d.number) + (k % 10) === printed) tracks.push({ id: t.id, x: k % 2 ? 55 : 8, y: 30 + (k % 3) * 18, w: 3.8, h: 1.4 });
    });
  }
  return { tracks, exercises: found };
}

const pageImage = (label) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 2017"><rect width="1600" height="2017" fill="#fff"/><rect width="1600" height="90" fill="#e0115f"/><text x="120" y="200" font-size="90" font-family="Arial" font-weight="700" fill="#e0115f">Page ${label}</text>` +
      Array.from({ length: 22 }, (_, i) => `<rect x="120" y="${300 + i * 72}" width="${900 + ((i * 137) % 460)}" height="26" rx="6" fill="#e3e3e3"/>`).join("") +
      `<rect x="1060" y="300" width="420" height="520" rx="16" fill="#c9dbe8"/></svg>`,
  );

function bookPages(id) {
  if (isKids(id)) {
    // As many pages as the real book (src/kids/sections.ts points at them); printed numbers on
    // all but the cover.
    return Array.from({ length: KIDS_PAGES[id] ?? 130 }, (_, i) => {
      const page = i === 0 ? null : i;
      return { index: i + 1, page, width: 1600, height: 2017, image_url: pageImage(page === null ? `K${i + 1}` : page), tracks: [], exercises: [] };
    });
  }
  const n = readingPages(id);
  if (n) {
    // Reading books: no printed page numbers.
    return Array.from({ length: n }, (_, i) => ({ index: i + 1, page: null, width: 1600, height: 2017, image_url: pageImage(`R${i + 1}`), tracks: [], exercises: [] }));
  }
  return Array.from({ length: 158 }, (_, i) => {
    const page = i < 2 ? null : i;
    const key = id.endsWith("-wb") && page >= 150;
    return { index: i + 1, page, width: 1600, height: 2017, image_url: pageImage(page === null ? "cover" : key ? `${page} · Answer key` : page), ...marks(id, page) };
  });
}

const answer = (e) => ({
  ...e,
  instruction: "Focus attention on the photo and ask students to read the instructions. Play the recording and let students check.",
  answers: !e.has_answers ? [] : e.number === 2 ? [{ item: null, text: "Students' own answers" }] : ["What's your name?", "Where are you from?", "How old are you?", "I'm a teacher.", "Nice to meet you."].map((text, k) => ({ item: String(k + 1), text })),
  note: e.has_note ? `The answers are in the audioscript of track ${e.unit}.3.` : null,
});

// --- Accounts: /auth/me, /admin/users (docs/FRONTEND_TASKS_4.uz.md) ---
// Who is signed in, by role: myschool (superadmin), aziza (admin), dilnoza (teacher).
const ME = { superadmin: 1, admin: 2, teacher: 5 };
let role = "superadmin";
// Made up for the profile's "Change password" only (every account starts with it; 5 wrong
// "current password" tries give 429 like the real API). Never a real password.
const PREVIEW_PASSWORD = "preview-only";
const passwords = new Map();
let wrongTries = 0;

const dayAt = (day) => `2026-12-${String(day).padStart(2, "0")}T09:00:00Z`;
const person = (id, username, full_name, kind, day, by, is_active = true) => ({ id, username, full_name, role: kind, is_active, created_at: dayAt(day), created_by_id: by, created_by_username: null });
const accounts = [
  person(1, "myschool", "MySchool", "superadmin", 1, null),
  person(2, "aziza", "Aziza Karimova", "admin", 3, 1),
  person(3, "bobur", "Bobur Aliyev", "admin", 4, 1, false),
  person(4, "kamola", "Kamola Yusupova", "admin", 15, 1),
  person(5, "dilnoza", "Dilnoza Rahimova", "teacher", 5, 2),
  person(6, "jasur", "Jasur Tursunov", "teacher", 6, 2, false),
  person(7, "malika", "Malika Saidova", "teacher", 7, 3),
  person(8, "sardor", "Sardor Nazarov", "teacher", 9, 1),
  person(9, "nodira", "Nodira Ergasheva", "teacher", 10, null),
  person(10, "farrux", "Farrux Olimov", "teacher", 12, 2),
  person(11, "zarina", "", "teacher", 14, 1),
];
let nextId = 12;
for (const a of accounts) a.created_by_username = accounts.find((b) => b.id === a.created_by_id)?.username ?? null;

const fail = (status, code, message) => new Response(JSON.stringify({ error: { code, message } }), { status, headers: { "Content-Type": "application/json" } });
const me = () => accounts.find((a) => a.id === ME[role]);
const meBody = () => { const { id, username, full_name, role: r, created_at } = me(); return { id, username, full_name, role: r, created_at }; };
/** Accounts the signed-in user manages: the superadmin all but itself, an admin the teachers they added. */
const managed = () => {
  const m = me();
  if (m.role === "superadmin") return accounts.filter((a) => a.id !== m.id);
  if (m.role === "admin") return accounts.filter((a) => a.role === "teacher" && a.created_by_id === m.id);
  return null;
};
const body = (req) => { try { return JSON.parse(req.body ?? "{}"); } catch { return {}; } };

function listUsers(req) {
  const list = managed();
  if (!list) return fail(403, "forbidden", "Admins only");
  const kind = req.query.get("role");
  const by = req.query.get("created_by");
  return list.filter((a) => (!kind || a.role === kind) && (by === null || String(a.created_by_id) === by));
}

function createUser(req) {
  const m = me();
  const b = body(req);
  const kind = b.role ?? "teacher";
  if (m.role === "teacher" || (kind === "admin" && m.role !== "superadmin")) return fail(403, "forbidden", "Only the superadmin adds admins");
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(b.username ?? "") || (b.password ?? "").length < 8) return fail(422, "validation_error", "Username 3–50 characters (letters, numbers, . _ -), password at least 8");
  if (accounts.some((a) => a.username.toLowerCase() === b.username.toLowerCase())) return fail(409, "username_taken", "Username is already taken");
  const a = { id: nextId++, username: b.username, full_name: b.full_name ?? "", role: kind, is_active: true, created_at: new Date().toISOString(), created_by_id: m.id, created_by_username: m.username };
  accounts.push(a);
  return new Response(JSON.stringify(a), { status: 201, headers: { "Content-Type": "application/json" } });
}

function updateUser(id, req) {
  if (id === me().id) return fail(400, "own_account", "Use the profile page for your own account");
  const a = managed()?.find((x) => x.id === id);
  if (!a) return fail(404, "not_found", "No such account");
  const b = body(req);
  if (b.role != null && me().role !== "superadmin") return fail(403, "forbidden", "Only the superadmin changes roles");
  if (b.full_name != null) a.full_name = b.full_name;
  if (b.password != null) passwords.set(a.id, b.password);
  if (b.is_active != null) a.is_active = b.is_active;
  if (b.role != null) a.role = b.role;
  return a;
}

function deleteUser(id) {
  if (id === me().id) return fail(400, "own_account", "You cannot delete your own account");
  const a = managed()?.find((x) => x.id === id);
  if (!a) return fail(404, "not_found", "No such account");
  accounts.splice(accounts.indexOf(a), 1);
  // A deleted admin's teachers stay; only the superadmin manages them.
  for (const t of accounts) if (t.created_by_id === id) Object.assign(t, { created_by_id: null, created_by_username: null });
  return null;
}

function changeOwnPassword(req) {
  const b = body(req);
  if (wrongTries >= 5) return fail(429, "too_many_attempts", "Too many attempts");
  if (b.current_password !== (passwords.get(me().id) ?? PREVIEW_PASSWORD)) {
    wrongTries++;
    return fail(400, "wrong_password", "Current password is wrong");
  }
  if ((b.new_password ?? "").length < 8) return fail(422, "validation_error", "New password: at least 8 characters");
  wrongTries = 0;
  passwords.set(me().id, b.new_password);
  return { access_token: "preview", refresh_token: "preview", token_type: "bearer", expires_in: 3600 };
}

let videoUrl = "/__preview/video.mp4"; // replaced by a real little video once start() made one

const routes = [
  [/^\/auth\/refresh$/, () => ({ access_token: "preview", refresh_token: "preview" })],
  [/^\/auth\/logout$/, () => null],
  [/^\/auth\/me$/, (m, req) => {
    if (req.method === "PATCH") me().full_name = String(body(req).full_name ?? "").trim();
    return meBody();
  }],
  [/^\/auth\/me\/password$/, (m, req) => changeOwnPassword(req)],
  [/^\/admin\/users$/, (m, req) => (req.method === "POST" ? createUser(req) : listUsers(req))],
  [/^\/admin\/users\/(\d+)$/, ([, id], req) => (req.method === "DELETE" ? deleteUser(+id) : updateUser(+id, req))],
  [/^\/books$/, () => books],
  [/^\/books\/([^/]+)\/units$/, ([, id]) => Array.from({ length: books.find((b) => b.id === id)?.units_count ?? 12 }, (_, i) => { const d = unit(id, i + 1); return { number: i + 1, title: d.title, tracks_count: d.tracks.length, videos_count: d.videos.length, pages: d.pages, answer_pages: d.answer_pages }; })],
  [/^\/books\/([^/]+)\/units\/(\d+)$/, ([, id, u]) => unit(id, +u)],
  [/^\/books\/([^/]+)\/units\/(\d+)\/answers$/, ([, id, u]) => unit(id, +u).sections.flatMap((s) => s.exercises).map(answer)],
  [/^\/books\/([^/]+)\/pages$/, ([, id]) => ({ book_id: id, pages: bookPages(id) })],
  [/^\/books\/(kids-[^/]+)\/tracks\/([^/]+)$/, ([, id, t]) => ({ ...KIDS_AUDIO[Number(t) - 1], book_id: id, unit: 1, exercise_ids: [], transcript: null, stream_url: "/__preview/audio.mp3" })],
  [/^\/books\/([^/]+)\/tracks\/([^/]+)$/, ([, id, t]) => ({ id: decodeURIComponent(t), title: "Where's Maria?", duration_sec: 66, book_id: id, unit: Number(decodeURIComponent(t).split(".")[0]) || 1, exercise_ids: [], transcript: "A = Andrew  M = Maria\nA Hello. My name's Andrew. What's your name?\nM Maria.\nA Where are you from, Maria?\nM I'm from Brazil.", stream_url: "/__preview/audio.mp3" })],
  [/^\/videos\/(\d+)$/, ([, v]) => ({ id: +v, unit: Math.floor(+v / 10), kind: +v % 10 === 1 ? "opener" : "main", title: "Preview", duration_sec: 528, stream_url: videoUrl })],
  [/^\/exercises\/(\d+)$/, ([, e]) => answer(exercises.get(+e) ?? { id: +e, number: 1, page: 12, track_ids: [], has_answers: true, book_id: "elementary-sb", unit: 1, section: "Personal information" })],
];

const json = (body, status = 200) =>
  body === null ? new Response(null, { status: 204 }) : new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** A 2-second canvas video, so the video player shows a picture. */
async function makeVideo() {
  if (typeof MediaRecorder === "undefined") return;
  const canvas = Object.assign(document.createElement("canvas"), { width: 640, height: 360 });
  const g = canvas.getContext("2d");
  let frame = 0;
  const draw = () => {
    g.fillStyle = "#2b5876";
    g.fillRect(0, 0, 640, 360);
    g.fillStyle = "#fff";
    g.font = "bold 48px Arial";
    g.fillText("Video preview", 160, 170);
    g.font = "28px Arial";
    g.fillText(`frame ${frame++}`, 250, 230);
  };
  const recorder = new MediaRecorder(canvas.captureStream(24), { mimeType: "video/webm" });
  const parts = [];
  recorder.ondataavailable = (e) => parts.push(e.data);
  const timer = setInterval(draw, 40);
  draw();
  recorder.start();
  await new Promise((r) => setTimeout(r, 2000));
  const stopped = new Promise((r) => (recorder.onstop = r));
  recorder.stop();
  await stopped;
  clearInterval(timer);
  videoUrl = URL.createObjectURL(new Blob(parts, { type: "video/webm" }));
}

export async function start(path = "/", as = role) {
  role = as;
  window.__realFetch ??= window.fetch;
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const at = url.indexOf("/api/v1/");
    if (at < 0) return window.__realFetch(input, init);
    const [route, search = ""] = url.slice(at + 7).split("?");
    const req = { method: (init?.method ?? (typeof input === "string" ? "GET" : input.method)).toUpperCase(), body: init?.body, query: new URLSearchParams(search) };
    for (const [re, answerWith] of routes) {
      const m = route.match(re);
      if (!m) continue;
      const out = answerWith(m, req);
      return out instanceof Response ? out : json(out);
    }
    return json({ error: { code: "not_found", message: "Not in the preview data" } }, 404);
  };
  if (!window.__previewGuard) {
    window.__previewGuard = true;
    // The fake session must never reach the real API after a reload.
    addEventListener("beforeunload", () => sessionStorage.removeItem("refresh_token"));
  }
  await makeVideo().catch(() => {});
  sessionStorage.setItem("refresh_token", "preview");
  window.__go = (to) => {
    history.pushState({}, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  };
  /** Sign in as another account (superadmin, admin, teacher) without a reload. */
  window.__role = async (next) => {
    role = next;
    const { queryClient } = await import("/src/api/queries.ts");
    await queryClient.resetQueries();
    return `signed in as ${me().username} (${next})`;
  };
  window.__go(path);
  return `preview ready, signed in as ${me().username} (${role})`;
}
