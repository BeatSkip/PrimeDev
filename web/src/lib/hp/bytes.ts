/** Small, dependency-free byte helpers used by the HP Prime protocol. */

export const u8 = (v: number) => v & 0xff;

export function u16le(d: Uint8Array, o = 0): number {
  return (d[o] | (d[o + 1] << 8)) >>> 0;
}

export function u32be(d: Uint8Array, o = 0): number {
  return (((d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) >>> 0);
}

export function u32le(d: Uint8Array, o = 0): number {
  return ((d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0);
}

export function be32(value: number): Uint8Array {
  return new Uint8Array([(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]);
}

export function le32(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff]);
}

export function concat(...parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function toArrayBuffer(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

export function decodeUtf8(data: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(data);
  } catch {
    return '';
  }
}

export function encodeUtf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/**
 * Text of a program or note. The calculator stores it as UTF-16LE with a
 * terminating NUL; files made elsewhere may be UTF-8.
 */
export function decodePrimeText(data: Uint8Array): string | undefined {
  const sample = data.subarray(0, 512);
  let oddZeros = 0;
  for (let i = 1; i < sample.length; i += 2) if (sample[i] === 0) oddZeros++;
  if (sample.length >= 2 && oddZeros / Math.floor(sample.length / 2) > 0.6) {
    return decodeUtf16le(data).replace(/\0+$/, '');
  }
  return isProbablyText(data) ? decodeUtf8(data) : undefined;
}

/** UTF-16LE with the terminating NUL the calculator writes. */
export function encodePrimeText(text: string): Uint8Array {
  return encodeUtf16le(`${text}\0`);
}

/** HP files store names as little-endian UTF-16 without a BOM. */
export function decodeUtf16le(data: Uint8Array): string {
  let out = '';
  const end = data.length - (data.length % 2);
  for (let i = 0; i < end; i += 2) {
    out += String.fromCharCode(data[i] | (data[i + 1] << 8));
  }
  return out;
}

export function encodeUtf16le(text: string): Uint8Array {
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out[i * 2] = code & 0xff;
    out[i * 2 + 1] = code >>> 8;
  }
  return out;
}

/** Printable ASCII, used for the calculator info block. */
export function decodeAscii(data: Uint8Array): string {
  let out = '';
  for (const byte of data) {
    if (byte === 0) break;
    out += String.fromCharCode(byte);
  }
  return out;
}

export function indexOfSequence(haystack: Uint8Array, needle: Uint8Array, start = 0): number {
  outer: for (let i = start; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[unit]}`;
}

export interface HexRow {
  offset: string;
  bytes: string[];
  ascii: string;
}

export function hexRows(data: Uint8Array, maxBytes = 4096): HexRow[] {
  const rows: HexRow[] = [];
  const limit = Math.min(data.length, maxBytes);
  for (let offset = 0; offset < limit; offset += 16) {
    const slice = data.subarray(offset, Math.min(offset + 16, limit));
    rows.push({
      offset: offset.toString(16).padStart(6, '0'),
      bytes: Array.from(slice, (b) => b.toString(16).padStart(2, '0')),
      ascii: Array.from(slice, (b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.')).join(''),
    });
  }
  return rows;
}

export function bytesToHex(data: Uint8Array, separator = ' '): string {
  return Array.from(data, (b) => b.toString(16).padStart(2, '0')).join(separator);
}

export function downloadBlob(filename: string, data: BlobPart | Uint8Array<ArrayBufferLike>, type = 'application/octet-stream'): void {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadText(filename: string, text: string, type = 'text/plain'): void {
  downloadBlob(filename, text, `${type};charset=utf-8`);
}

export async function inflateZlib(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([toArrayBuffer(data)]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function deflateZlib(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([toArrayBuffer(data)]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function isProbablyText(data: Uint8Array): boolean {
  if (data.length === 0) return true;
  let suspicious = 0;
  const limit = Math.min(data.length, 512);
  for (let i = 0; i < limit; i++) {
    const b = data[i];
    if (b === 0) return false;
    if (b < 9 || (b > 13 && b < 32)) suspicious++;
  }
  return suspicious / limit < 0.02;
}
