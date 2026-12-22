// Ветнір brand marks for the interface. Colours come from CSS (currentColor for
// ink, --brand-north for the ochre point), so one shape serves the paper page,
// the dark header and the night theme.
import { MARK, markPoints } from "./mark";
import { WORDMARK_PATH, WORDMARK_POINT, WORDMARK_VIEWBOX } from "./wordmarkPath";

const FULL = markPoints(MARK.hole);
const SMALL = markPoints(4.4);

export function BrandMark({ size = 32, className, small = false }: { size?: number; className?: string; small?: boolean }) {
  const points = small ? SMALL : FULL;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className ? `brand-mark ${className}` : "brand-mark"}
      aria-hidden="true"
      focusable="false"
    >
      <g className="brand-mark__rose">
        {points.map((pt, i) => (
          <g key={i} className={pt.north ? "brand-mark__north" : "brand-mark__point"}>
            <path d={pt.full} />
            <path d={pt.lit} className="brand-mark__lit" />
          </g>
        ))}
      </g>
      {small ? null : <circle cx="32" cy="32" r={MARK.ring} className="brand-mark__ring" strokeWidth={MARK.ringWidth} />}
      <circle cx="32" cy="32" r={small ? 2.3 : MARK.dot} className="brand-mark__dot" />
    </svg>
  );
}

// Room above the letters for the point that replaces the dot of «і».
const TOP = -772;
const VIEWBOX = `0 ${TOP} ${WORDMARK_VIEWBOX.width} ${WORDMARK_VIEWBOX.y + WORDMARK_VIEWBOX.height - TOP}`;

/**
 * «Ветнір», outlined from Source Serif 4. The dot of «і» is the brand point:
 * a ring and a dot, the "you are here" of a map. Decorative unless `title`.
 */
export function Wordmark({ className, title }: { className?: string; title?: string }) {
  const { x, y, dotRadius: r } = WORDMARK_POINT;
  return (
    <svg
      viewBox={VIEWBOX}
      className={className ? `wordmark ${className}` : "wordmark"}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={WORDMARK_PATH} className="wordmark__letters" />
      <circle cx={x} cy={y} r={r * 1.78} className="wordmark__ring" strokeWidth={r * 0.62} />
      <circle cx={x} cy={y} r={r * 0.84} className="wordmark__dot" />
    </svg>
  );
}
