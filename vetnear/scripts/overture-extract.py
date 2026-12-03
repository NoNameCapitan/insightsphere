"""Pet places inside Ukraine from an Overture Maps release (1.61).

    python3 -I scripts/overture-extract.py 2026-11-18.0 /path/to/overture-ua-pet.jsonl

Needs pyarrow and requests (pip install pyarrow requests). Reads the release's
places files over HTTPS with range requests: only the footers and the row
groups whose bounding boxes touch Ukraine are downloaded (about 250 MB of the
11 GB release). Writes one JSON object per line; the first line names the
release. Licences: Overture CDLA-Permissive-2.0, with sources under
CDLA-Permissive-2.0, CC0-1.0 (AllThePlaces) and Apache-2.0 (Foursquare);
see docs/GEO_SOURCES_UK.md.
"""
import io
import json
import re
import sys

import pyarrow.compute as pc
import pyarrow.parquet as pq
import requests

BASE = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com"
WEST, EAST, SOUTH, NORTH = 22.0, 40.3, 44.3, 52.4
# Overture taxonomy names worth reading; the app's categories are decided later, in Node.
KEEP = {
    "veterinarian", "animal_hospital", "emergency_pet_hospital", "pet_groomer", "pet_store", "aquatic_pet_store",
    "reptile_store", "pharmacy", "drugstore", "animal_shelter", "animal_rescue_service", "pet_adoption",
    "pet_boarding", "pet_sitting",
}


class HttpRangeFile(io.RawIOBase):
    """A seekable, read-only file over HTTP range requests, with a small block cache."""

    def __init__(self, url, block=4 << 20):
        self.url, self.pos, self.block, self.cache, self.fetched = url, 0, block, {}, 0
        self.session = requests.Session()
        head = self.session.head(url, timeout=60)
        head.raise_for_status()
        self.size = int(head.headers["Content-Length"])

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def _get(self, start, end):
        for _ in range(5):
            try:
                r = self.session.get(self.url, headers={"Range": f"bytes={start}-{end - 1}"}, timeout=120)
                if r.status_code == 206 and len(r.content) == end - start:
                    self.fetched += end - start
                    return r.content
            except requests.RequestException:
                pass
        raise IOError(f"{self.url}: bytes {start}-{end} failed")

    def read(self, n=-1):
        n = self.size - self.pos if n is None or n < 0 else min(n, self.size - self.pos)
        if n <= 0:
            return b""
        if n > 2 * self.block:
            data = self._get(self.pos, self.pos + n)
        else:
            first, last = self.pos // self.block, (self.pos + n - 1) // self.block
            parts = []
            for b in range(first, last + 1):
                if b not in self.cache:
                    self.cache[b] = self._get(b * self.block, min((b + 1) * self.block, self.size))
                    if len(self.cache) > 64:
                        self.cache.pop(next(iter(self.cache)))
                parts.append(self.cache[b])
            off = self.pos - first * self.block
            data = b"".join(parts)[off:off + n]
        self.pos += len(data)
        return data

    def readinto(self, b):
        data = self.read(len(b))
        b[:len(data)] = data
        return len(data)


def files_of(release):
    r = requests.get(f"{BASE}/?list-type=2&prefix=release/{release}/theme=places/type=place/", timeout=60)
    r.raise_for_status()
    return re.findall(r"<Key>([^<]+\.parquet)</Key>", r.text)


def main():
    release, out_path = sys.argv[1], sys.argv[2]
    if not re.fullmatch(r"\d{4}-\d\d-\d\d\.\d+", release):
        sys.exit("release looks like 2026-11-18.0")
    keys = files_of(release)
    if not keys:
        sys.exit(f"no places files for release {release}")
    kept = 0
    with open(out_path, "w", encoding="utf-8") as out:
        out.write(json.dumps({"release": release, "bbox": [WEST, SOUTH, EAST, NORTH]}) + "\n")
        for key in keys:
            f = HttpRangeFile(f"{BASE}/{key}")
            pf = pq.ParquetFile(f)
            md = pf.metadata
            col = {md.schema.column(i).path: i for i in range(md.num_columns)}
            groups = []
            for rg in range(md.num_row_groups):
                g = md.row_group(rg)
                stat = lambda name: g.column(col[name]).statistics
                if stat("bbox.xmax").max < WEST or stat("bbox.xmin").min > EAST or stat("bbox.ymax").max < SOUTH or stat("bbox.ymin").min > NORTH:
                    continue
                groups.append(rg)
            for rg in groups:
                t = pf.read_row_group(rg, columns=["id", "bbox", "names", "taxonomy", "confidence", "websites", "phones", "addresses", "operating_status", "sources"])
                x, y = pc.struct_field(t.column("bbox"), "xmin"), pc.struct_field(t.column("bbox"), "ymin")
                t = t.filter(pc.and_(pc.and_(pc.greater_equal(x, WEST), pc.less_equal(x, EAST)), pc.and_(pc.greater_equal(y, SOUTH), pc.less_equal(y, NORTH))))
                for row in t.to_pylist():
                    taxonomy = (row.get("taxonomy") or {}).get("primary")
                    if taxonomy not in KEEP:
                        continue
                    names = row.get("names") or {}
                    common = dict(names.get("common") or [])
                    box = row["bbox"]
                    out.write(json.dumps({
                        "id": row["id"],
                        "lat": round((box["ymin"] + box["ymax"]) / 2, 6), "lon": round((box["xmin"] + box["xmax"]) / 2, 6),
                        "name": common.get("uk") or names.get("primary"),
                        "taxonomy": taxonomy,
                        "confidence": row.get("confidence"),
                        "status": row.get("operating_status"),
                        "websites": row.get("websites"), "phones": row.get("phones"),
                        "address": (row.get("addresses") or [None])[0],
                        "datasets": sorted({s.get("dataset") for s in (row.get("sources") or []) if s.get("dataset")}),
                    }, ensure_ascii=False) + "\n")
                    kept += 1
            print(f"{key.rsplit('/', 1)[-1][:10]}: {len(groups)} row groups, {f.fetched >> 20} MB, {kept} kept so far", flush=True)
    print(f"done: {kept} records")


if __name__ == "__main__":
    main()
