// Design preview without a login: answers the app's API calls in this browser tab with made-up
// data (books incl. Reading books, units with page ranges and Answer key pages, pages drawn as
// SVG with label and exercise positions, tracks, a short canvas video, teachers), so every page
// can be looked at and clicked through while nobody is signed in. Dev only; nothing reaches the
// real API and nothing is saved. Never type a real password for a preview.
//
//   npm run dev, open http://localhost:5173, then in the browser console:
//   (await import("/tools/preview/mock.js")).start("/books/elementary-sb/read?unit=1")
//
// Move around with window.__go("/books/elementary-sb") (no reload). A reload ends the preview:
// the fake session is removed first, so the app goes back to the login page.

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
const readingPages = (id) => READING.find(([l]) => `${l}-rb` === id)?.[1];
// Workbooks: the Answer key at the back (after unit 14's pages), two units a page, each unit's
// answers over two pages.
const answerPages = (bookId, u) => (bookId.endsWith("-wb") ? [150 + Math.floor((u - 1) / 2), 151 + Math.floor((u - 1) / 2)] : null);

const exercises = new Map();

function unit(bookId, u) {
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
  const hasAudio = bookId.endsWith("-sb") || /^(elementary|upper|advanced)/.test(bookId);
  return {
    book_id: bookId,
    number: u,
    title: /^(upper|advanced)/.test(bookId) ? "" : TITLES[(u - 1) % TITLES.length],
    sections,
    tracks: hasAudio ? Array.from({ length: 9 }, (_, k) => ({ id: `${u}.${k + 1}`, title: k % 3 === 1 ? "" : TRACK_TITLES[k % 6], duration_sec: 40 + k * 17 })) : [],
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

let videoUrl = "/__preview/video.mp4"; // replaced by a real little video once start() made one

const routes = [
  [/^\/auth\/refresh$/, () => ({ access_token: "preview", refresh_token: "preview" })],
  [/^\/auth\/logout$/, () => null],
  [/^\/auth\/me$/, () => ({ id: 1, username: "demo", full_name: "Demo Teacher", role: "admin" })],
  [/^\/books$/, () => books],
  [/^\/books\/([^/]+)\/units$/, ([, id]) => Array.from({ length: books.find((b) => b.id === id)?.units_count ?? 12 }, (_, i) => { const d = unit(id, i + 1); return { number: i + 1, title: d.title, tracks_count: d.tracks.length, videos_count: d.videos.length, pages: d.pages, answer_pages: d.answer_pages }; })],
  [/^\/books\/([^/]+)\/units\/(\d+)$/, ([, id, u]) => unit(id, +u)],
  [/^\/books\/([^/]+)\/units\/(\d+)\/answers$/, ([, id, u]) => unit(id, +u).sections.flatMap((s) => s.exercises).map(answer)],
  [/^\/books\/([^/]+)\/pages$/, ([, id]) => ({ book_id: id, pages: bookPages(id) })],
  [/^\/books\/([^/]+)\/tracks\/([^/]+)$/, ([, id, t]) => ({ id: decodeURIComponent(t), title: "Where's Maria?", duration_sec: 66, book_id: id, unit: 1, exercise_ids: [], transcript: "A = Andrew  M = Maria\nA Hello. My name's Andrew. What's your name?\nM Maria.\nA Where are you from, Maria?\nM I'm from Brazil.", stream_url: "/__preview/audio.mp3" })],
  [/^\/videos\/(\d+)$/, ([, v]) => ({ id: +v, unit: Math.floor(+v / 10), kind: +v % 10 === 1 ? "opener" : "main", title: "Preview", duration_sec: 528, stream_url: videoUrl })],
  [/^\/exercises\/(\d+)$/, ([, e]) => answer(exercises.get(+e) ?? { id: +e, number: 1, page: 12, track_ids: [], has_answers: true, book_id: "elementary-sb", unit: 1, section: "Personal information" })],
  [/^\/admin\/teachers$/, () => [
    { id: 1, username: "demo", full_name: "Demo Teacher", role: "admin", is_active: true, created_at: "2026-12-01T09:00:00Z" },
    { id: 2, username: "aziza", full_name: "Aziza Karimova", role: "teacher", is_active: true, created_at: "2026-12-05T09:00:00Z" },
    { id: 3, username: "bobur", full_name: "Bobur Aliyev", role: "teacher", is_active: false, created_at: "2026-12-10T09:00:00Z" },
  ]],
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

export async function start(path = "/") {
  window.__realFetch ??= window.fetch;
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const at = url.indexOf("/api/v1/");
    if (at < 0) return window.__realFetch(input, init);
    const route = url.slice(at + 7).split("?")[0];
    for (const [re, answerWith] of routes) {
      const m = route.match(re);
      if (m) return json(answerWith(m));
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
  window.__go(path);
  return "preview ready";
}
