export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase("uk").replace(/[’ʼ']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export type BranchEntry = { slug: string; name: string; address: string };

/** Small, public directory only. Never include phone, clinical or private data. */
export function suggestBranches(entries: BranchEntry[], value: string) {
  const query = normalizeSearch(value);
  if (query.length < 2) return [];
  const words = query.split(" ");
  return entries.flatMap(entry => {
    const name = normalizeSearch(entry.name);
    const address = normalizeSearch(entry.address);
    if (!words.every(word => name.includes(word) || address.includes(word))) return [];
    const rank = name === query ? 0 : name.startsWith(query) ? 1 : name.includes(query) ? 2 : 3;
    return [{ entry, rank }];
  }).sort((a, b) => a.rank - b.rank).slice(0, 3).map(item => item.entry);
}
