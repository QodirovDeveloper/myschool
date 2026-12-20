import type { Book, Level } from "../api/types";
import { levelName, PART_NAME } from "../format";
import { LogoMark } from "./Logo";

type Part = Book["part"] | "reading";

const PART_LABEL: Record<Part, string> = { ...PART_NAME, reading: "My Reading Book" };

/**
 * A book cover: the WebP image when we have one, otherwise a drawn cover in the same
 * style (coloured panel, white strip with the level), so a missing file never shows a hole.
 */
export function Cover({ src, level, part }: { src: string | null; level: Level; part: Part }) {
  const label = `${levelName(level)} ${PART_LABEL[part]}`;
  if (src) {
    return <img className="cover" src={src} alt={label} width={180} height={252} loading="lazy" decoding="async" />;
  }
  return (
    <div className={`cover cover-art cover-art-${part}`} role="img" aria-label={label}>
      <div className="cover-art-main">
        <LogoMark size={22} className="cover-art-mark" />
        <span className="cover-art-brand">Headway »</span>
      </div>
      <div className="cover-art-strip">
        <span className="cover-art-level">{levelName(level)}</span>
      </div>
    </div>
  );
}
