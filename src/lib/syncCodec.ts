/**
 * 云同步的编码：稳定序列化 → deflate 压缩 → base64 → 分块。
 *
 * chrome.storage.sync 限制：总量 100KB、单项 8KB（含键名）、最多 512 项。
 * JSON 压缩后通常只剩 20–30%，再切成 7000 字符的块。
 */
import { hashString } from './utils';

export const CHUNK_SIZE = 7000;

/** 键排序后的 JSON：同样的数据永远得到同样的字符串，用来判断「是否真的变了」 */
export function stableStringify(v: unknown): string {
  return JSON.stringify(v, (_k, val: unknown) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(
          Object.keys(val as object)
            .sort()
            .map((k) => [k, (val as Record<string, unknown>)[k]]),
        )
      : val,
  );
}

/** 内容指纹（FNV-1a + 长度，碰撞概率对这个场景足够低） */
export function fingerprint(s: string): string {
  return `${hashString(s).toString(36)}.${s.length.toString(36)}`;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeChunks(json: string, size = CHUNK_SIZE): Promise<string[]> {
  const packed = toBase64(
    await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw')),
  );
  const chunks: string[] = [];
  for (let i = 0; i < packed.length; i += size) chunks.push(packed.slice(i, i + size));
  return chunks.length ? chunks : [''];
}

export async function decodeChunks(chunks: string[]): Promise<string> {
  const bytes = await pipe(fromBase64(chunks.join('')), new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(bytes);
}
