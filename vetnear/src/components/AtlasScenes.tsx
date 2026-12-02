import { LivingSceneView } from "./living/LivingSceneView";
import s from "./AtlasScenes.module.css";

// The 1.48 engravings (scripts/atlas-scenes.py). Decorative: alt="" and
// aria-hidden where they move. Calm pages (offline, lost & found) show them
// still and after the content that matters; the scenes of care, help and the
// 404 page are living engravings (1.51).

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

/** «Догляд і вибір»: the rabbit twitches its nose, the budgie fluffs up, the turtle creeps out, the guinea pig breathes. */
export function CarePlate() {
  return <LivingSceneView name="care-plate" eager />;
}

/** Night call: a dog breathing under its blanket, starlight over the Lavra, the Dnipro drifting. */
export function NightCallScene() {
  return <LivingSceneView name="night-call" />; // lazy: hidden on phones, where nothing of it downloads
}

/** 404: a mongrel puppy sniffs a brass compass whose needle hunts for north; leaves stir, clouds sail. */
export function LostWayScene() {
  return <LivingSceneView name="lost-way" />;
}
