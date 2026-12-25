// Kids books (Family and Friends 2nd edition): the API has no units for them yet, so their parts
// come from the books themselves, read by eye on 2026-12-25 from every section banner (and the
// Workbooks' contents pages): [first PDF page index, label] in book order. A label "S:title" is
// the Starter, "N:title" unit N, anything else an extra part (Fluency Time, Review, Culture …);
// "END" is where the back matter starts (copyright page, back cover). A part runs to the page
// before the next one. Pages before the first part (cover, contents) belong to none.
// Titles are as printed: some books are the American English edition ("Do you have a milkshake?").

/** A part of a Kids book: its Starter, a unit, or an extra (Fluency Time, Review, Culture …). */
export type KidsSection = {
  key: string; // "starter", "unit-3", "extra-5": the reader's ?section=
  kind: "starter" | "unit" | "extra";
  number: number | null; // the unit's number
  title: string;
  from: number; // PDF page indexes, both included
  to: number;
};

type Raw = [index: number, label: string][];

// Levels 1–2 (and their Workbooks): Starter, 15 units of 6 pages, Fluency Time and Review after every 3.
const LEVEL1_UNITS: Raw = [
  [5, "S:Hello!"], [9, "1:What's this?"], [15, "2:Playtime!"], [21, "3:This is my nose!"], [27, "Fluency Time! 1"], [29, "Review 1"],
  [31, "4:He's a hero!"], [37, "5:Where's the ball?"], [43, "6:Billy's teddy!"], [49, "Fluency Time! 2"], [51, "Review 2"],
  [53, "7:Are these his trousers?"], [59, "8:Where's Grandma?"], [65, "9:Lunchtime!"], [71, "Fluency Time! 3"], [73, "Review 3"],
  [75, "10:A new friend!"], [81, "11:I like monkeys!"], [87, "12:Dinnertime!"], [93, "Fluency Time! 4"], [95, "Review 4"],
  [97, "13:Tidy up!"], [103, "14:Action Boy can run!"], [109, "15:Let's play ball!"], [115, "Fluency Time! 5"], [117, "Review 5"],
];

const RAW: Record<string, Raw> = {
  "kids-1-cb": [...LEVEL1_UNITS, [119, "Culture"], [125, "Grammar reference"], [129, "END"]],
  "kids-1-wb": [
    ...LEVEL1_UNITS, [119, "Fluency Time! Review"], [121, "Culture"], [124, "Everyday English phrase book"],
    [125, "Picture dictionary"], [133, "Handwriting"], [138, "END"],
  ],
  "kids-2-cb": [
    [5, "S:Welcome back!"], [9, "1:Our new things"], [15, "2:They're happy now!"], [21, "3:I can ride a bike!"], [27, "Fluency Time! 1"], [29, "Review 1"],
    [31, "4:Have you got a milkshake?"], [37, "5:We've got English!"], [43, "6:Let's play after school!"], [49, "Fluency Time! 2"], [51, "Review 2"],
    [53, "7:Let's buy presents!"], [59, "8:What's the time?"], [65, "9:Where does she work?"], [71, "Fluency Time! 3"], [73, "Review 3"],
    [75, "10:It's hot today!"], [81, "11:What are you wearing?"], [87, "12:You're sleeping!"], [93, "Fluency Time! 4"], [95, "Review 4"],
    [97, "13:Look at all the animals!"], [103, "14:Look at the photos!"], [109, "15:Well done!"], [115, "Fluency Time! 5"], [117, "Review 5"],
    [119, "Culture"], [125, "Grammar reference"], [129, "END"],
  ],
  "kids-2-wb": [
    [4, "S:Welcome back!"], [8, "1:Our new things"], [14, "Fluency Time! 1"], [16, "2:They're happy now!"], [22, "Math Time!"],
    [24, "3:I can ride a bike!"], [30, "Review 1"], [32, "4:Do you have a milkshake?"], [38, "Fluency Time! 2"], [40, "5:We have English!"],
    [46, "Art Time!"], [48, "6:Let's play after school!"], [54, "Review 2"], [56, "7:Let's buy presents!"], [62, "Fluency Time! 3"],
    [64, "8:What time is it?"], [70, "Science Time!"], [72, "9:Where does she work?"], [78, "Review 3"], [80, "10:It's hot today!"],
    [86, "Fluency Time! 4"], [88, "11:What are you wearing?"], [94, "Social Studies Time!"], [96, "12:You're sleeping!"], [102, "Review 4"],
    [104, "13:Look at all the animals!"], [110, "Fluency Time! 5"], [112, "14:Look at the photos!"], [118, "Geography Time!"],
    [120, "15:Good job!"], [126, "Review 5"], [128, "Picture dictionary"], [137, "END"],
  ],
  "kids-3-cb": [
    [5, "S:My family"], [9, "1:They're from Australia!"], [15, "2:My weekend"], [21, "3:My things"], [27, "Fluency Time! 1"], [29, "Review 1"],
    [31, "Extensive reading: Family"], [33, "4:We're having fun at the beach!"], [39, "5:A naughty monkey!"], [45, "6:Jim's day"],
    [51, "Fluency Time! 2"], [53, "Review 2"], [55, "Extensive reading: Animals"], [57, "7:Places to go!"], [63, "8:I'd like a melon!"],
    [69, "9:The fastest animal in the world"], [75, "Fluency Time! 3"], [77, "Review 3"], [79, "Extensive reading: Food"],
    [81, "10:In the park!"], [87, "11:In the museum"], [93, "12:A clever baby!"], [99, "Fluency Time! 4"], [101, "Review 4"],
    [103, "Extensive reading: Transport"], [105, "13:The Ancient Egyptians"], [111, "14:Did you have a good day?"], [117, "15:Our holiday!"],
    [123, "Fluency Time! 5"], [125, "Review 5"], [127, "Extensive reading: School"], [129, "Extensive reading: Fiction"],
    [131, "Culture"], [137, "END"],
  ],
  "kids-3-wb": [
    [5, "S:My family"], [9, "1:They're from Australia!"], [15, "2:My weekend"], [21, "3:My things"], [27, "Fluency Time! 1"], [29, "Review 1"],
    [31, "4:We're having fun at the beach!"], [37, "5:A naughty monkey!"], [43, "6:Jim's day"], [49, "Fluency Time! 2"], [51, "Review 2"],
    [53, "7:Places to go!"], [59, "8:I'd like a melon!"], [65, "9:The fastest animal in the world"], [71, "Fluency Time! 3"], [73, "Review 3"],
    [75, "10:In the park!"], [81, "11:In the museum"], [87, "12:A clever baby!"], [93, "Fluency Time! 4"], [95, "Review 4"],
    [97, "13:The Ancient Egyptians"], [103, "14:Did you have a good day?"], [109, "15:Our holiday!"], [115, "Fluency Time! 5"], [117, "Review 5"],
    [119, "Culture"], [122, "Everyday English phrase bank"], [123, "Fluency Time! Review"], [125, "Grammar Time"], [136, "Word list"], [138, "END"],
  ],
  // Teacher's Books: the teacher's notes for each Class Book part (no Starter), then the Workbook answer key.
  "kids-3-tb": [
    [7, "Introduction"], [16, "Integrated Component Overview"], [19, "Tour of a unit"],
    [33, "1:They're from Australia!"], [39, "Fluency Time! 1"], [41, "2:My weekend"], [47, "Geography Time!"], [49, "3:My things"], [55, "Review 1"],
    [57, "4:We're having fun at the beach!"], [63, "Fluency Time! 2"], [65, "5:A funny monkey!"], [71, "Science Time!"], [73, "6:Jim's day"],
    [79, "Review 2"], [81, "7:Places to go!"], [87, "Fluency Time! 3"], [89, "8:I'd like a melon!"], [95, "Science Time!"],
    [97, "9:The fastest animal in the world"], [103, "Review 3"], [105, "10:In the park!"], [111, "Fluency Time! 4"], [113, "11:In the museum"],
    [119, "Social Studies Time!"], [121, "12:A clever baby!"], [127, "Review 4"], [129, "13:The Ancient Mayans"], [135, "Fluency Time! 5"],
    [137, "14:Did you have a good day?"], [143, "Art Time!"], [145, "15:Our vacation!"], [151, "Review 5"], [153, "Workbook answer key"],
    [167, "END"],
  ],
  "kids-4-cb": [
    [5, "S:Back together!"], [9, "1:The food here is great!"], [15, "Fluency Time! 1"], [17, "2:We had a concert"], [23, "Social Studies Time!"],
    [25, "3:The dinosaur museum"], [31, "Review 1"], [33, "4:Whose jacket is this?"], [39, "Fluency Time! 2"], [41, "5:Go back to the traffic lights"],
    [47, "Geography Time!"], [49, "6:The best bed!"], [55, "Review 2"], [57, "7:Will it really happen?"], [63, "Fluency Time! 3"],
    [65, "8:How much time do we have?"], [71, "Science Time!"], [73, "9:Something new to watch!"], [79, "Review 3"],
    [81, "10:I've printed my homework"], [87, "Fluency Time! 4"], [89, "11:Have you ever been ...?"], [95, "Art Time!"],
    [97, "12:What's the matter?"], [103, "Review 4"], [105, "13:Can you help me?"], [111, "Fluency Time! 5"], [113, "14:We were fishing"],
    [119, "History Time!"], [121, "15:Good news, bad news"], [127, "Review 5"], [129, "END"],
  ],
  "kids-4-wb": [
    [5, "S:Back together!"], [9, "1:The food here is great!"], [15, "2:We had a concert"], [21, "3:The dinosaur museum"], [27, "Fluency Time! 1"],
    [29, "Review 1"], [31, "4:Whose jacket is this?"], [37, "5:Go back to the roundabout"], [43, "6:The best bed!"], [49, "Fluency Time! 2"],
    [51, "Review 2"], [53, "7:Will it really happen?"], [59, "8:How much time have we got?"], [65, "9:Something new to watch!"],
    [71, "Fluency Time! 3"], [73, "Review 3"], [75, "10:I've printed my homework"], [81, "11:Have you ever been ...?"], [87, "12:What's the matter?"],
    [93, "Fluency Time! 4"], [95, "Review 4"], [97, "13:Can you help me?"], [103, "14:We were fishing"], [109, "15:Good news, bad news"],
    [115, "Fluency Time! 5"], [117, "Review 5"], [119, "Culture"], [122, "Everyday English phrase bank"], [123, "Fluency Time! Review"],
    [125, "Grammar Time"], [133, "Dictionary"], [138, "END"],
  ],
  "kids-4-tb": [
    [7, "Introduction"], [16, "Integrated Component Overview"], [19, "Tour of a unit"],
    [33, "1:The food here is great!"], [39, "Fluency Time! 1"], [41, "2:We had a concert"], [47, "Social Studies Time!"], [49, "3:The dinosaur museum"],
    [55, "Review 1"], [57, "4:Whose jacket is this?"], [63, "Fluency Time! 2"], [65, "5:Go back to the traffic lights"], [71, "Geography Time!"],
    [73, "6:The best bed!"], [79, "Review 2"], [81, "7:Will it really happen?"], [87, "Fluency Time! 3"], [89, "8:How much time do we have?"],
    [95, "Science Time!"], [97, "9:Something new to watch!"], [103, "Review 3"], [105, "10:I've printed my homework"], [111, "Fluency Time! 4"],
    [113, "11:Have you ever been ...?"], [119, "Art Time!"], [121, "12:What's the matter?"], [127, "Review 4"], [129, "13:Can you help me?"],
    [135, "Fluency Time! 5"], [137, "14:We were fishing"], [143, "History Time!"], [145, "15:Good news, bad news"], [151, "Review 5"],
    [153, "Workbook answer key"], [167, "END"],
  ],
  // Level 5: 12 units of 8 pages; Fluency Time and Extensive reading after every 3.
  "kids-5-cb": [
    [5, "S:Do something different!"], [9, "1:You can build it!"], [17, "2:It's show time!"], [25, "3:The best party ever!"],
    [33, "Fluency Time! 1"], [35, "Extensive reading 1"], [39, "4:Our planet"], [47, "5:Reuse and recycle"], [55, "6:Crazy about wildlife!"],
    [63, "Fluency Time! 2"], [65, "Extensive reading 2"], [69, "7:Call an ambulance!"], [77, "8:Let's eat healthily"], [85, "9:The big match"],
    [93, "Fluency Time! 3"], [95, "Extensive reading 3"], [99, "10:Ancient buildings"], [107, "11:A message for the future"],
    [115, "12:Be a part of history!"], [123, "Fluency Time! 4"], [125, "Extensive reading 4"], [129, "Culture"],
    [135, "Class play: The Treasure Map"], [137, "END"],
  ],
  "kids-5-wb": [
    [3, "S:Do something different!"], [7, "1:You can build it!"], [15, "2:It's show time!"], [23, "3:The best party ever!"], [31, "Fluency Time! 1"],
    [33, "4:Our planet"], [41, "5:Reuse and recycle"], [49, "6:Crazy about wildlife!"], [57, "Fluency Time! 2"], [59, "7:Call an ambulance!"],
    [67, "8:Let's eat healthily"], [75, "9:The big match"], [83, "Fluency Time! 3"], [85, "10:Ancient buildings"], [93, "11:A message for the future"],
    [101, "12:Be a part of history!"], [109, "Fluency Time! 4"], [111, "Fluency Time! Review"], [113, "Culture"],
    [116, "Class play: The Treasure Map"], [117, "Grammar Time"], [125, "Everyday English phrase bank"], [127, "Dictionary"],
    [136, "Irregular verb list"], [138, "END"],
  ],
};

const cache = new Map<string, KidsSection[]>();

/** The book's parts in book order, or null when we have none for it. */
export function kidsSections(bookId: string): KidsSection[] | null {
  const raw = RAW[bookId];
  if (!raw) return null;
  const hit = cache.get(bookId);
  if (hit) return hit;
  const list: KidsSection[] = [];
  let extras = 0;
  raw.forEach(([from, label], k) => {
    if (label === "END") return;
    const to = (raw[k + 1]?.[0] ?? from + 1) - 1;
    const unit = /^(\d+):(.*)$/.exec(label);
    if (label.startsWith("S:")) list.push({ key: "starter", kind: "starter", number: null, title: label.slice(2), from, to });
    else if (unit) list.push({ key: `unit-${unit[1]}`, kind: "unit", number: Number(unit[1]), title: unit[2], from, to });
    else list.push({ key: `extra-${++extras}`, kind: "extra", number: null, title: label, from, to });
  });
  cache.set(bookId, list);
  return list;
}

/** "Unit 3 · The best party ever!", "Starter · Hello!", "Fluency Time! 1" */
export const sectionHeading = (s: KidsSection): string =>
  s.kind === "unit" ? `Unit ${s.number} · ${s.title}` : s.kind === "starter" ? `Starter · ${s.title}` : s.title;
