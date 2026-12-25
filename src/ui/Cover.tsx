import { type Book, isKids, type Level } from "../api/types";
import { coverBrand, levelName, PART_NAME } from "../format";
import { LogoMark } from "./Logo";

type Part = Book["part"];

/**
 * A book cover: the WebP image when we have one, otherwise a drawn cover in the same
 * style (coloured panel, white strip with the level), so a missing file never shows a hole.
 * Kids books (Family and Friends) have no images yet: Class Book orange, Workbook light,
 * Teacher's Book teal.
 */
export function Cover({ src, level, part }: { src: string | null; level: Level; part: Part }) {
  const label = part === "rb" ? `${PART_NAME.rb} ${levelName(level)}` : `${levelName(level)} ${PART_NAME[part]}`;
  if (src) {
    return <img className="cover" src={src} alt={label} width={180} height={252} loading="lazy" decoding="async" />;
  }
  return (
    <div className={`cover cover-art cover-art-${part}${isKids(level) ? " cover-art-kids" : ""}`} role="img" aria-label={label}>
      <div className="cover-art-main">
        <LogoMark size={22} className="cover-art-mark" />
        <span className="cover-art-brand">{coverBrand(level, part)} »</span>
      </div>
      <div className="cover-art-strip">
        <span className="cover-art-level">{levelName(level)}</span>
      </div>
    </div>
  );
}
