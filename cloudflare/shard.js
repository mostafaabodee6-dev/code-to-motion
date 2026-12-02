// FNV-1a (32 bit) over the UTF-8 id, modulo 1024. sync/skilo_sync.py and src/lib/hub.ts use the same function.
export const SHARDS = 1024;
export function shardOf(id) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(id)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % SHARDS;
}
