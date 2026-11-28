/** Presentation geometry only. A single centreline drives both body and head. */
export const SNAKE_DURATION = 3200;
type Point = readonly [number, number];
const curves: readonly (readonly [Point, Point, Point, Point])[] = [
  [[53,77],[36,77],[38,69],[48,68]],
  [[48,68],[68,66],[64,61],[49,60]],
  [[49,60],[34,59],[36,53],[51,52]],
  [[51,52],[71,50],[66,44],[54,44]],
  [[54,44],[44,44],[40,40],[44,36]],
  [[44,36],[48,29],[60,28],[60,36]],
  [[60,36],[60,40],[53,40],[49,35]],
];
export function snakePoint(progress: number): Point {
  const scaled = Math.max(0, Math.min(1, progress)) * curves.length;
  const index = Math.min(curves.length - 1, Math.floor(scaled));
  const t = scaled - index, u = 1 - t;
  const [a,b,c,d] = curves[index];
  return [u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0], u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]];
}
export function snakeGeometry(progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  const count = Math.max(1, Math.ceil(p * 120));
  const points = Array.from({length:count+1},(_,i)=>snakePoint(p*i/count));
  const head = points[points.length-1];
  const previous = snakePoint(Math.max(0,p-.002));
  const next = p === 0 ? snakePoint(.002) : head;
  const angle = Math.atan2(next[1]-previous[1],next[0]-previous[0])*180/Math.PI;
  return {path:points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join(' '),head,angle};
}
export function snakeFrame(elapsed: number) {
  // Brief fade from the completed pose prevents a visible reset on repeat entry.
  if (elapsed < 180) return {progress:1,opacity:1-Math.max(0,elapsed)/180};
  const t=Math.min(1,(elapsed-180)/(SNAKE_DURATION-180));
  const progress=t<.82 ? t/.82*.92 : .92+.08*(1-Math.pow(1-(t-.82)/.18,3));
  return {progress,opacity:Math.min(1,(elapsed-180)/160)};
}

/**
 * Анатомія тіла: половина товщини вздовж довжини, 0 — хвіст, 1 — шия.
 * Хвіст сходить нанівець, найтовще місце — трохи за першою третиною, перед
 * головою тіло знову тоншає. Повертається в одиницях половини товщини, які
 * емблема множить на власний масштаб.
 */
export function bodyHalfWidth(s: number): number {
  const t = Math.max(0, Math.min(1, s));
  const tail = Math.pow(Math.min(1, t / 0.26), 0.7);
  const neck = 1 - 0.42 * Math.pow(Math.max(0, (t - 0.58) / 0.42), 1.5);
  const belly = 0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, t / 0.75));
  return tail * neck * belly;
}

type Shape = { sway?: number; phase?: number; shell?: number; core?: number };

/** Нормаль до дотичної в точці s уздовж пройденої частини. */
function normalAt(p: number, s: number): readonly [number, number] {
  const step = 0.0015;
  const a = snakePoint(Math.max(0, p * s - step));
  const b = snakePoint(Math.min(1, p * s + step));
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return [-dy / len, dx / len];
}

function ribbon(points: readonly (readonly [number, number])[], normals: readonly (readonly [number, number])[], half: readonly number[], width: number) {
  const left: string[] = [], right: string[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const w = half[i] * width;
    left.push(`${(points[i][0] + normals[i][0] * w).toFixed(3)} ${(points[i][1] + normals[i][1] * w).toFixed(3)}`);
    right.push(`${(points[i][0] - normals[i][0] * w).toFixed(3)} ${(points[i][1] - normals[i][1] * w).toFixed(3)}`);
  }
  right.reverse();
  return `M${left.join('L')}L${right.join('L')}Z`;
}

/**
 * Повна геометрія кадру. Без параметрів повертає рівно те саме, що й раніше:
 * centreline у `path`, голова й кут. Додано `outline` і `core` — замкнені
 * контури тіла зі змінною товщиною, та `sway` — біжуча хвиля вздовж тіла,
 * яка згасає до нуля біля голови, щоб голова лишалася на своєму шляху.
 */
export function snakeBody(progress: number, { sway = 0, phase = 0, shell = 2.4, core = 1.7 }: Shape = {}) {
  const p = Math.max(0, Math.min(1, progress));
  const count = Math.max(2, Math.ceil(p * 140) + 1);
  const points: [number, number][] = [];
  const normals: (readonly [number, number])[] = [];
  const half: number[] = [];
  for (let i = 0; i <= count; i += 1) {
    const s = i / count;
    const base = snakePoint(p * s);
    const n = normalAt(p, s);
    // Хвиля росте від хвоста, тримається серединою тіла й гасне до голови.
    const envelope = Math.sin(Math.PI * Math.min(1, s / 0.92)) * Math.min(1, s / 0.18);
    const offset = sway * envelope * Math.sin(2 * Math.PI * 2.35 * s - phase);
    points.push([base[0] + n[0] * offset, base[1] + n[1] * offset]);
    normals.push(n);
    half.push(bodyHalfWidth(s));
  }
  const head = points[points.length - 1];
  const previous = points[Math.max(0, points.length - 2)];
  const angle = Math.atan2(head[1] - previous[1], head[0] - previous[0]) * 180 / Math.PI;
  return {
    path: points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join(' '),
    outline: ribbon(points, normals, half, shell),
    core: ribbon(points, normals, half, core),
    head: head as readonly [number, number],
    angle,
  };
}

/** Мить висолоплення язика: двічі за цикл, коротко. */
export function tongueFlick(elapsed: number, duration: number): number {
  const windows = [[0.34, 0.42], [0.66, 0.76]];
  const t = duration > 0 ? elapsed / duration : 0;
  for (const [from, to] of windows) {
    if (t < from || t > to) continue;
    return Math.sin(Math.PI * (t - from) / (to - from));
  }
  return 0;
}
