import s from "./AtlasScenes.module.css";

// The 1.48 engravings (scripts/atlas-scenes.py). Decorative: alt="" and
// aria-hidden where they move. Calm pages (offline, lost & found) show them
// still and after the content that matters; motion lives only on care & help.

type SceneName = "night-call" | "lost-pet" | "offline" | "care-plate" | "lost-way";

function Picture({ name, eager = false, small = false }: { name: SceneName; eager?: boolean; small?: boolean }) {
  return (
    <picture className={s.picture}>
      {!small && <source media="(max-width: 699px)" srcSet={`/atlas/scenes/${name}-sm.webp`} />}
      <img src={`/atlas/scenes/${name}${small ? "-sm" : ""}.webp`} width={1100} height={883} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
    </picture>
  );
}

/** A still engraving plate with an optional caption (calm pages). `small`: one phone-size file, e.g. for the offline cache. */
export function AtlasPlate({ name, caption, className = "", small = false }: { name: SceneName; caption?: string; className?: string; small?: boolean }) {
  return (
    <figure className={`${s.plate} ${className}`}>
      <div className={s.frame}><Picture name={name} small={small} /></div>
      {caption && <figcaption className={s.caption}>{caption}</figcaption>}
    </figure>
  );
}

/**
 * «Догляд і вибір»: four animals in their medallions, each alive in its own
 * way — the rabbit twitches its nose, the budgie fluffs up on its branch, the
 * turtle creeps, the guinea pig breathes. Each moves inside its oval window,
 * so no line of the engraving ever breaks.
 */
export function CarePlate() {
  return (
    <div className={`${s.frame} ${s.stage} ${s.care}`} aria-hidden="true">
      <Picture name="care-plate" eager />
      <span className={`${s.medallion} ${s.rabbit}`}><i /></span>
      <span className={`${s.medallion} ${s.budgie}`}><i /></span>
      <span className={`${s.medallion} ${s.turtle}`}><i /></span>
      <span className={`${s.medallion} ${s.cavy}`}><i /></span>
    </div>
  );
}

/** Night call: a dog under a blanket, a telephone, the Lavra under a thin moon. Stars and moon glow. */
export function NightCallScene() {
  return (
    <div className={`${s.frame} ${s.stage}`} aria-hidden="true">
      <Picture name="night-call" eager />
      <span className={s.moon} />
      <span className={`${s.star} ${s.star1}`} />
      <span className={`${s.star} ${s.star2}`} />
      <span className={`${s.star} ${s.star3}`} />
      <span className={s.river}><i /><i /><i /></span>
    </div>
  );
}

/**
 * 404: a mongrel puppy sniffs a brass compass on Kyiv cobbles. The needle
 * trembles looking for north, the puppy sniffs, clouds drift past the signpost.
 */
export function LostWayScene() {
  return (
    <div className={`${s.frame} ${s.stage}`} aria-hidden="true">
      <Picture name="lost-way" />
      <span className={`${s.window} ${s.clouds}`}><i /></span>
      <span className={`${s.window} ${s.dial}`}><i /></span>
      <span className={`${s.window} ${s.sniff}`}><i /></span>
    </div>
  );
}
