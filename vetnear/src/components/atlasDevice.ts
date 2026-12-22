type Device = {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
  hardwareConcurrency?: number;
};

/** Opt out before loading the cover layers or constructing terrain on a constrained phone.
 * An unavailable hardware hint (e.g. Safari) isn't by itself a reason to skip WebGL. */
export function preferLightAtlas(device: Device) {
  return Boolean(device.connection?.saveData) || (device.deviceMemory ?? 8) <= 2 ||
    (device.hardwareConcurrency || 4) <= 2;
}
