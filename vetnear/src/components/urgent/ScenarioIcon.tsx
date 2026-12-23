import type { ScenarioId } from "@/lib/urgent/scenarios";
import s from "./ScenarioIcon.module.css";

/**
 * What happened, drawn: one object per scenario, with one part that acts it out
 * when the pointer reaches the key. Ink outline, one warm fill; no paw on every icon.
 */
export function ScenarioIcon({ id }: { id: ScenarioId }) {
  return <svg className={s.icon} data-scenario-icon={id} viewBox="2 2 28 28" aria-hidden="true" focusable="false">{ART[id]}</svg>;
}

const ART: Record<ScenarioId, React.ReactNode> = {
  // A tipped bottle with its cork off and the drop that has already left it.
  poisoning: <>
    <g transform="rotate(38 14 13)"><path className={s.fill} d="M8 14.5h12V22a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 8 22z" /><path d="M11.4 3.2h5.2M12 3.4v4.4c0 1.3-4 2.4-4 5V22a2.5 2.5 0 0 0 2.5 2.5h7A2.5 2.5 0 0 0 20 22v-9.2c0-2.6-4-3.7-4-5V3.4" /></g>
    <path className={`${s.solid} ${s.act}`} d="M26.2 15.2c1.5 2.1 2.3 3.5 2.3 4.7a2.3 2.3 0 0 1-4.6 0c0-1.2.8-2.6 2.3-4.7z" />
  </>,
  // A dressing across the wound.
  trauma: <g className={s.act}>
    <g transform="rotate(-42 16 16)"><rect className={s.paper} x="2.6" y="10.2" width="26.8" height="11.6" rx="5.8" /><path className={s.fill} d="M11 10.2h10v11.6H11z" /><path d="M11 10.2v11.6M21 10.2v11.6" /><path className={s.dots} d="M14.2 14.1v.1M17.8 14.1v.1M14.2 17.9v.1M17.8 17.9v.1" /></g>
  </g>,
  // The line of the body going out of rhythm.
  seizure: <>
    <path className={s.fill} d="M4.5 27.5c1.5-6 21.5-6 23 0z" />
    <path className={s.act} pathLength={1} d="M2.8 15.5h4.6l2.3-5.8 3.9 12 4.4-16.2 3.7 13.2 2.1-3.2h5.4" />
  </>,
  // A collar tag: the name and the number it came home by.
  lost: <>
    <path d="M4.2 8.6C8.6 3.4 23.4 3.4 27.8 8.6" /><path d="M16 5v5.2" />
    <g className={s.act}><circle className={s.fill} cx="16" cy="19.4" r="8.4" /><path d="M13.3 17.6a2.75 2.75 0 1 1 3.9 2.5c-.8.4-1.2.9-1.2 1.7" /><path className={s.dots} d="M16 24.3v.1" /></g>
  </>,
  // A shield and the bite it is for.
  rabies: <>
    <path className={s.fill} d="M16 3.4c3.1 2.3 6.6 3.4 10.4 3.5v8.5c0 6.2-4.2 10.7-10.4 13.2C9.8 26.1 5.6 21.6 5.6 15.4V6.9C9.4 6.8 12.9 5.7 16 3.4z" />
    <path className={s.act} transform="translate(-4.6 -4.6) scale(1.29)" d="M10.4 12.2c3.6 1.2 7.6 1.2 11.2 0l-1.7 6.3-2.3-4.8h-3.2l-2.3 4.8z" />
  </>,
};
