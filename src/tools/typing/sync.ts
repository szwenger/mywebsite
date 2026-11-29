// Sync link: progress packed into a URL fragment (#sync=...). The fragment never reaches a server.
import { exportJson, parseImport, type Store } from './logic.ts';

/** Largest JSON a link may inflate to; a crafted link cannot make the page allocate more. */
export const MAX_INFLATED = 5_000_000;

export const syncSupported = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
export const syncHash = (payload: string) => `#sync=${payload}`;
export function syncPayloadOf(hash: string): string | null {
  const m = /^#sync=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? m[1] : null;
}

async function inflate(bytes: Uint8Array): Promise<string | null> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_INFLATED) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return new TextDecoder().decode(all);
}

async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function toB64u(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64u(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** The store as a url-safe string: newest `maxRuns` runs, without their per-second series. */
export async function encodeSync(st: Store, maxRuns: number): Promise<string> {
  const copy: Store = { ...st, runs: st.runs.slice(maxRuns > 0 ? -maxRuns : st.runs.length).map((r) => ({ ...r })) };
  for (const r of copy.runs) { delete r.net; delete r.rawSeries; delete r.errSeries; }
  return toB64u(await deflate(exportJson(copy)));
}

/** The store in a payload, or null for anything that is not a valid, reasonably sized sync payload. */
export async function decodeSync(payload: string): Promise<Store | null> {
  try {
    const bytes = fromB64u(payload);
    if (!bytes) return null;
    const text = await inflate(bytes);
    return text === null ? null : parseImport(text);
  } catch { return null; }
}
