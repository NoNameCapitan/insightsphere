// Tilt is measured from the page normal, yaw in radians, clockwise from north.
// A tiny offset at the top prevents lookAt's up vector from becoming parallel to the eye.
export const MAX_TILT = 54;
export const DEFAULT_TILT = 40;
export const DEGREE = Math.PI / 180;

export function pitchAt(tilt: number) {
  return Math.PI / 2 - Math.max(0.0001, Math.min(MAX_TILT, tilt) * DEGREE);
}

export function bearingOf(yaw: number) {
  return ((Math.round(yaw / DEGREE) % 360) + 360) % 360;
}

export function nearestNorth(yaw: number) {
  return Math.round(yaw / (2 * Math.PI)) * (2 * Math.PI);
}

export function reliefAt(zoom: number, tilt: number) {
  // A stylised landform must be level by the time the first street markers appear.
  const a = Math.max(0, Math.min(1, (zoom - 5) / 8));
  const depth = Math.min(1.18, Math.max(0, tilt / 32));
  return (1 - a * a * (3 - 2 * a)) * depth;
}
