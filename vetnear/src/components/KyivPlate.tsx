// The home "plate" of Kyiv (1.66), in place of the illustrated book: a small
// printed map drawn from the data itself. Real district outlines
// (OpenStreetMap), the Dnipro where the banks meet, and every Kyiv place we
// list, at its own coordinates. A filled dot has a source and a check date; an
// open dot does not yet. The brand mark is the plate's north arrow.
//
// Server-rendered SVG; the draw-in, the sonar sweep and the dots appearing
// outward from the centre are CSS only, and stand still for reduced motion.
// 1.68: PlateModel then raises the print into a model that turns.
import Link from "next/link";
import { cityIdOf, KYIV_ID } from "@/lib/cities";
import { PLACES } from "@/lib/data/places";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { KYIV_CENTER } from "@/lib/geo/districts";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { KYIV_DNIPRO_PATH, projectKyiv } from "@/lib/geo/kyivPlate";
import { isCheckedRecord } from "@/components/ukraine/placeLayer";
import { PlateModel } from "@/components/PlateModel";
import { BrandMark } from "@/components/brand/Brand";
import s from "./KyivPlate.module.css";

/** Map units per kilometre: one degree of latitude is 111.32 km. */
const UNITS_PER_KM = 1019.4196 / 111.32;
const RADIUS_KM = 5;
const centre = projectKyiv(KYIV_CENTER.latitude, KYIV_CENTER.longitude);

const dots = PLACES.filter((p) => isSearchablePublicPlace(p) && !isDemoPlace(p) && cityIdOf(p) === KYIV_ID)
  .map((p) => {
    const { x, y } = projectKyiv(p.latitude, p.longitude);
    return { id: p.id, x, y, checked: isCheckedRecord(p), d: Math.hypot(x - centre.x, y - centre.y) };
  })
  .filter((p) => p.x > 0 && p.y > 0 && p.x < KYIV_MAP_VIEWBOX.width && p.y < KYIV_MAP_VIEWBOX.height)
  // Checked places draw last, on top.
  .sort((a, b) => Number(a.checked) - Number(b.checked));
const checkedCount = dots.filter((d) => d.checked).length;
const openCount = dots.length - checkedCount;

/** Graticule every 0.1° of latitude and 0.2° of longitude, as on a survey sheet. */
const PARALLELS = [50.3, 50.4, 50.5].map((lat) => projectKyiv(lat, 30.5).y);
const MERIDIANS = [30.4, 30.6, 30.8].map((lng) => projectKyiv(50.4, lng).x);

const f = (n: number) => n.toFixed(1);

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function KyivPlate() {
  const radius = RADIUS_KM * UNITS_PER_KM;
  const bar = 5 * UNITS_PER_KM;
  return (
    <figure className={s.stand}>
      <Link href="/map?city=kyiv" className={s.plate} aria-label={`Відкрити мапу Києва: ${dots.length} ${plural(dots.length, "заклад", "заклади", "закладів")} на мапі районів`}>
        <span className={s.sheet}>
          <span className={s.head} aria-hidden="true">
            <span className={s.title}>Київ</span>
            <span className={s.sub}>10 районів · мапа закладів</span>
          </span>
          <span className={s.stage}>
          <svg className={s.map} viewBox={`-6 -6 ${KYIV_MAP_VIEWBOX.width + 12} ${KYIV_MAP_VIEWBOX.height + 12}`} aria-hidden="true" focusable="false">
            <g className={s.graticule}>
              {PARALLELS.map((y) => <line key={`p${y}`} x1="-6" x2={KYIV_MAP_VIEWBOX.width + 6} y1={f(y)} y2={f(y)} />)}
              {MERIDIANS.map((x) => <line key={`m${x}`} y1="-6" y2={KYIV_MAP_VIEWBOX.height + 6} x1={f(x)} x2={f(x)} />)}
            </g>
            <path data-river="" className={s.river} d={KYIV_DNIPRO_PATH} pathLength={1} />
            <path className={s.riverFlow} d={KYIV_DNIPRO_PATH} />
            <g className={s.districts}>
              {Object.entries(DISTRICT_SHAPES).map(([id, shape], i) => (
                <path key={id} data-district={id} d={shape.path} pathLength={1} style={{ "--i": i } as React.CSSProperties} />
              ))}
            </g>
            <circle className={s.radius} cx={f(centre.x)} cy={f(centre.y)} r={f(radius)} />
            <circle className={s.sweep} cx={f(centre.x)} cy={f(centre.y)} r={f(radius * 3.2)} />
            <g className={s.places}>
              {dots.map((d) => (
                <circle
                  key={d.id}
                  data-place={d.checked ? "checked" : "open"}
                  className={d.checked ? s.checked : s.open}
                  cx={f(d.x)}
                  cy={f(d.y)}
                  r={d.checked ? 3.4 : 2.9}
                  style={{ "--d": Math.round(d.d) } as React.CSSProperties}
                />
              ))}
            </g>
            <g className={s.centre} transform={`translate(${f(centre.x)} ${f(centre.y)})`}>
              <circle r="5.6" className={s.centreRing} />
              <circle r="2.2" className={s.centreDot} />
            </g>
            <g className={s.scale} transform={`translate(14 ${KYIV_MAP_VIEWBOX.height - 14})`}>
              <path d={`M0 0H${f(bar)}M0 -4V0M${f(bar / 2)} -2.5V0M${f(bar)} -4V0`} />
              <text x={f(bar + 6)} y="1">5 км</text>
            </g>
            <g transform="translate(2 8)">
              <g className={s.north} data-north="">
                <BrandMark size={44} />
                <text x="22" y="-1">Пн</text>
              </g>
            </g>
          </svg>
          <PlateModel />
          </span>
          <span className={s.foot}>
            <span className={s.legend}>
              <span><i className={s.keyChecked} aria-hidden="true" />{checkedCount} з джерелом і датою перевірки</span>
              {openCount > 0 && <span><i className={s.keyOpen} aria-hidden="true" />{openCount} ще без перевірки</span>}
            </span>
            <span className={s.cta}>Відкрити мапу <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg></span>
          </span>
        </span>
      </Link>
      <figcaption className={s.caption}>50°27′ пн. ш. · 30°31′ сх. д. · висоти умовні · межі районів © OpenStreetMap, ODbL</figcaption>
    </figure>
  );
}
