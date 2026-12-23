// One-off: convert the cover images (PNG or WebP) in st/, wr/, my/ to small WebP files in
// public/covers/, named by book id (elementary-sb.webp) or <level>-reading.webp. Originals are kept.
import { readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const PART = { st: "sb", wr: "wb", my: "reading" };
const WIDTH = 360; // grid cards are ~180 px wide: 2x for big e-board screens

function levelOf(name) {
  const n = name.toLowerCase();
  if (/beginner ?(\+|plus)/.test(n)) return "beginner-plus"; // My Reading Book only
  if (n.includes("upper")) return "upper-intermediate";
  if (n.includes("pre-intermediate")) return "pre-intermediate";
  if (n.includes("intermediate")) return "intermediate";
  if (n.includes("elementary")) return "elementary";
  if (n.includes("beginner")) return "beginner";
  if (n.includes("advanced")) return "advanced";
  return null;
}

mkdirSync("public/covers", { recursive: true });
const seen = new Set();
for (const [dir, part] of Object.entries(PART)) {
  for (const file of readdirSync(dir).filter((f) => /\.(png|webp)$/.test(f))) {
    const level = levelOf(file);
    if (!level) throw new Error(`Unknown level: ${dir}/${file}`);
    const id = `${level}-${part}`;
    if (seen.has(id)) throw new Error(`Duplicate cover for ${id}: ${dir}/${file}`);
    seen.add(id);
    const out = join("public/covers", `${id}.webp`);
    const info = await sharp(join(dir, file))
      .resize({ width: WIDTH, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(out);
    console.log(`${dir}/${file} -> ${out} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`);
  }
}
