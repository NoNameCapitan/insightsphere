// Street tiles on the plate (1.61).
//
// Close to a city the engraved schematic gives way to OpenStreetMap's own
// raster tiles, toned to the atlas's paper and ink in the shader. Tiles are
// web-Mercator; the plate is equirectangular. Inside one tile (zoom 7 and up,
// a few dozen kilometres at most) the two differ by well under a pixel, so
// each tile is laid as a flat quad between its corners on the plate.
//
// The reader's browser asks tile.openstreetmap.org for the tiles it shows,
// exactly as the 2-D map in search does; the tile server sees the address and
// the area on screen (privacy page). Nothing else leaves the device.
import { UA_ASPECT, UA_SHEET } from "@/lib/geo/ukraine";

export const TILE_ORIGIN = "https://tile.openstreetmap.org";
export const TILE_ATTRIBUTION_URL = "https://www.openstreetmap.org/copyright";
export const MIN_TILE_ZOOM = 7;
export const MAX_TILE_ZOOM = 19;
/** More tiles than this on screen and the next coarser zoom is used instead. */
export const MAX_TILES = 64;

export interface TileKey { z: number; x: number; y: number }
export interface GeoBox { west: number; east: number; south: number; north: number }

export const tileId = (t: TileKey) => `${t.z}/${t.x}/${t.y}`;
export const tileUrl = (t: TileKey) => `${TILE_ORIGIN}/${t.z}/${t.x}/${t.y}.png`;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export function lngToTileX(lng: number, z: number): number {
  return ((lng + 180) / 360) * 2 ** z;
}
export function latToTileY(lat: number, z: number): number {
  const r = (clamp(lat, -85.05, 85.05) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
}
export function tileXToLng(x: number, z: number): number {
  return (x / 2 ** z) * 360 - 180;
}
export function tileYToLat(y: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** z;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}

/** A tile's box in degrees. */
export function tileBox(t: TileKey): GeoBox {
  return { west: tileXToLng(t.x, t.z), east: tileXToLng(t.x + 1, t.z), north: tileYToLat(t.y, t.z), south: tileYToLat(t.y + 1, t.z) };
}

/** A tile's corners on the plate, in world x/z (the same mapping as uaWorld). */
export function tileWorldBox(t: TileKey): { x0: number; z0: number; x1: number; z1: number } {
  const b = tileBox(t);
  const lngSpan = UA_SHEET.maxLng - UA_SHEET.minLng, latSpan = UA_SHEET.maxLat - UA_SHEET.minLat;
  const depth = worldDepth();
  return {
    x0: ((b.west - UA_SHEET.minLng) / lngSpan - 0.5) * 2,
    x1: ((b.east - UA_SHEET.minLng) / lngSpan - 0.5) * 2,
    z0: ((UA_SHEET.maxLat - b.north) / latSpan - 0.5) * 2 * depth,
    z1: ((UA_SHEET.maxLat - b.south) / latSpan - 0.5) * 2 * depth,
  };
}

// The scene's UA_DEPTH, kept here so this file stays free of WebGL for tests.
const worldDepth = () => 1 / UA_ASPECT;

/** World x/z on the plate → degrees. */
export function geoOfWorld(x: number, z: number): { latitude: number; longitude: number } {
  const u = x / 2 + 0.5, v = z / (2 * worldDepth()) + 0.5;
  return {
    latitude: UA_SHEET.maxLat - v * (UA_SHEET.maxLat - UA_SHEET.minLat),
    longitude: UA_SHEET.minLng + u * (UA_SHEET.maxLng - UA_SHEET.minLng),
  };
}

/** Tiles that cover a box at zoom z, nearest the centre first (they load first). */
export function tilesCovering(box: GeoBox, z: number, center?: { latitude: number; longitude: number }): TileKey[] {
  const n = 2 ** z;
  const x0 = clamp(Math.floor(lngToTileX(box.west, z)), 0, n - 1), x1 = clamp(Math.floor(lngToTileX(box.east, z)), 0, n - 1);
  const y0 = clamp(Math.floor(latToTileY(box.north, z)), 0, n - 1), y1 = clamp(Math.floor(latToTileY(box.south, z)), 0, n - 1);
  const list: TileKey[] = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) list.push({ z, x, y });
  if (center) {
    const cx = lngToTileX(center.longitude, z), cy = latToTileY(center.latitude, z);
    const d = (t: TileKey) => (t.x + 0.5 - cx) ** 2 + (t.y + 0.5 - cy) ** 2;
    list.sort((a, b) => d(a) - d(b));
  }
  return list;
}

/** The tile zoom whose 256-pixel tiles match the ground under one CSS pixel. */
export function tileZoomFor(metresPerPixel: number, latitude: number): number {
  const z = Math.log2((156543.03392 * Math.cos((latitude * Math.PI) / 180)) / Math.max(metresPerPixel, 1e-3));
  return clamp(Math.round(z), MIN_TILE_ZOOM, MAX_TILE_ZOOM);
}

/** The tiles to draw for a box: the matching zoom, or coarser while there would be too many. */
export function tilesForView(box: GeoBox, metresPerPixel: number, center: { latitude: number; longitude: number }): TileKey[] {
  let z = tileZoomFor(metresPerPixel, center.latitude);
  let list = tilesCovering(box, z, center);
  while (list.length > MAX_TILES && z > MIN_TILE_ZOOM) list = tilesCovering(box, --z, center);
  return list.slice(0, MAX_TILES);
}

export function ancestor(t: TileKey, z: number): TileKey {
  const d = t.z - z;
  return { z, x: t.x >> d, y: t.y >> d };
}

/** Where a tile lies inside an ancestor: [u offset, v offset, scale]. */
export function subRect(t: TileKey, a: TileKey): [number, number, number] {
  const d = t.z - a.z, s = 1 / 2 ** d;
  return [(t.x - (a.x << d)) * s, (t.y - (a.y << d)) * s, s];
}

interface Entry {
  key: TileKey;
  texture: WebGLTexture | null;
  state: "loading" | "ready" | "failed";
  readyAt: number;
  failedAt: number;
  used: number;
}

/**
 * Tile textures, most recently used kept. A few load at a time, the centre of
 * the view first; a tile that failed is asked again only after a pause.
 */
export class TileCache {
  private entries = new Map<string, Entry>();
  private loading = 0;
  private disposed = false;
  private anisotropy: { ext: EXT_texture_filter_anisotropic; max: number } | null = null;

  constructor(private gl: WebGL2RenderingContext, private onReady: () => void, private limit = 220, private parallel = 6) {
    const ext = gl.getExtension("EXT_texture_filter_anisotropic");
    if (ext) this.anisotropy = { ext, max: Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) };
  }

  /** Mark tiles as wanted this frame and start loading the missing ones, in order. */
  want(keys: TileKey[], frame: number) {
    const now = performance.now();
    for (const key of keys) {
      const id = tileId(key);
      const entry = this.entries.get(id);
      if (entry) {
        entry.used = frame;
        if (entry.state !== "failed" || now - entry.failedAt < 30_000) continue;
        this.entries.delete(id);
      }
      if (this.loading >= this.parallel) continue;
      this.load(key, frame);
    }
    if (this.entries.size > this.limit) this.evict(frame);
  }

  ready(key: TileKey, frame?: number): { texture: WebGLTexture; readyAt: number } | null {
    const entry = this.entries.get(tileId(key));
    if (!entry || entry.state !== "ready" || !entry.texture) return null;
    if (frame !== undefined) entry.used = frame;
    return { texture: entry.texture, readyAt: entry.readyAt };
  }

  /** The nearest loaded ancestor, up to five levels up, to stand in while a tile loads. */
  standIn(key: TileKey, frame: number): { key: TileKey; texture: WebGLTexture } | null {
    for (let z = key.z - 1; z >= Math.max(MIN_TILE_ZOOM - 2, key.z - 5); z--) {
      const a = ancestor(key, z);
      const ready = this.ready(a, frame);
      if (ready) return { key: a, texture: ready.texture };
    }
    return null;
  }

  get pending(): number {
    return this.loading;
  }

  private load(key: TileKey, frame: number) {
    const id = tileId(key);
    const entry: Entry = { key, texture: null, state: "loading", readyAt: 0, failedAt: 0, used: frame };
    this.entries.set(id, entry);
    this.loading++;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      this.loading--;
      if (this.disposed || this.entries.get(id) !== entry) return;
      const gl = this.gl;
      const texture = gl.createTexture();
      if (!texture) { entry.state = "failed"; entry.failedAt = performance.now(); this.onReady(); return; }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // A tilted street map stays legible towards the horizon.
      if (this.anisotropy) gl.texParameterf(gl.TEXTURE_2D, this.anisotropy.ext.TEXTURE_MAX_ANISOTROPY_EXT, this.anisotropy.max);
      entry.texture = texture;
      entry.state = "ready";
      entry.readyAt = performance.now();
      this.onReady();
    };
    image.onerror = () => {
      this.loading--;
      entry.state = "failed";
      entry.failedAt = performance.now();
      if (!this.disposed) this.onReady();
    };
    image.src = tileUrl(key);
  }

  private evict(frame: number) {
    const old = [...this.entries.entries()]
      .filter(([, e]) => e.used < frame && e.state !== "loading")
      .sort((a, b) => a[1].used - b[1].used);
    for (const [id, entry] of old) {
      if (this.entries.size <= this.limit) break;
      if (entry.texture) this.gl.deleteTexture(entry.texture);
      this.entries.delete(id);
    }
  }

  dispose() {
    this.disposed = true;
    for (const entry of this.entries.values()) if (entry.texture) this.gl.deleteTexture(entry.texture);
    this.entries.clear();
  }
}
