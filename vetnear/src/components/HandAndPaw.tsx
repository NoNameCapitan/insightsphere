// «Безпека у місті» (1.66): the safe way, drawn as a route on the atlas. From
// you (the brand compass) past an air-raid shelter to a clinic, the route
// drawing itself in as the section arrives. Vector, decorative, still under
// reduced motion. (Replaces the generated hand-and-paw engraving.)
import { BrandMark } from "@/components/brand/Brand";
import { AtlasGlyph, type GlyphName } from "@/components/icons/AtlasGlyphs";
import styles from "./Readiness.module.css";

function Stop({ name, x, y, label }: { name: GlyphName; x: number; y: number; label: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={styles.stop}>
        <circle r="38" className={styles.stopDisc} />
        <svg x="-24" y="-24" width="48" height="48" viewBox="0 0 32 32" overflow="visible"><AtlasGlyph name={name} /></svg>
        <text y="66" className={styles.stopLabel}>{label}</text>
      </g>
    </g>
  );
}

export function HandAndPaw() {
  return (
    <div className={styles.print} aria-hidden="true">
      <svg className={styles.route} viewBox="0 0 770 305" focusable="false">
        <path className={styles.routeLine} d="M118 150C200 92 272 92 352 138S520 200 650 142" pathLength={1} />
        <g transform="translate(70 102)" className={styles.you}><BrandMark size={96} /></g>
        <Stop name="bomb-shelter" x={372} y={146} label="укриття" />
        <Stop name="clinic" x={652} y={140} label="клініка" />
      </svg>
    </div>
  );
}
