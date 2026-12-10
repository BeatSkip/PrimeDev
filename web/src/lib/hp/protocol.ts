import {
  be32,
  le32,
  concat,
  decodeAscii,
  decodeUtf16le,
  encodeUtf16le,
  hexRows,
  bytesToHex,
  u16le,
  u32be,
  u32le,
  type HexRow,
} from './bytes';
import { crc16 } from './crc';
import type { CalcInfo, LogEntry, RawPrimeFile } from './types';
import { PRIME_MODELS } from './types';

export const CMD = {
  CHECK_READY: 0xff,
  INFOS: 0xfa,
  SCREEN: 0xfc,
  BACKUP: 0xf9,
  REQ_FILE: 0xf8,
  FILE: 0xf7,
  CHAT: 0xf2,
  SENDKEY: 0xec,
  SET_DATETIME: 0xe7,
  MAX_PROT_VER: 0xfd,
} as const;

export const DATA_TYPE = {
  SETTINGS: 0x00,
  APP: 0x02,
  LIST: 0x03,
  MATRIX: 0x04,
  NOTE: 0x05,
  PRGM: 0x06,
  APPNOTE: 0x07,
  APPPRGM: 0x08,
  COMPLEX: 0x09,
  REAL: 0x0a,
  TESTMODECONFIG: 0x0b,
  UNKNOWN: 0xff,
} as const;

export type ProtocolVersion = 'unknown' | 'old' | 'v2';
export type ReportType = 'legacy' | 'content' | 'ack' | 'out-of-band' | 'error';

export type LogSink = (entry: Omit<LogEntry, 'id' | 'at'>) => void;

export interface Transport {
  readonly kind: 'hid' | 'demo' | 'emulator';
  readonly label: string;
  readonly productId: number;
  readonly productName: string;
  /** Bytes in one HID report: 1024 on a G2, 64 on a G1 and in the emulator. */
  readonly reportSize: number;
  /** Pause between the frames of a message, in ms. */
  readonly framePacing: number;
  open(): Promise<void>;
  close(): Promise<void>;
  send(data: Uint8Array): Promise<void>;
  subscribe(onData: (data: Uint8Array) => void, onClose: (reason?: string) => void): () => void;
}

export function identifyReport(data: Uint8Array, protocol: ProtocolVersion): ReportType {
  if (data.length === 0) return 'error';
  if (data[0] === 0x00) return 'legacy';
  if (data[0] > 0x00 && data[0] < 0xfe) return protocol === 'v2' ? 'content' : 'legacy';
  if (data[0] === 0xfe && data.length > 2) {
    if (data[2] === 0xff) return 'out-of-band';
    if (data[2] > 0x00 && data[2] < 0xfe) return 'ack';
    if (data[2] === 0x00) return 'ack';
  }
  return 'error';
}

/** Report sizes of the two generations. */
export const REPORT_SIZE = { g2: 1024, g1: 64 } as const;

/**
 * Sequence number of the frame after `sequence`. 1 marks the start of a
 * message, 0 and 254/255 other report types, so the numbers run 2…253 and wrap
 * back to 2 (measured on the firmware, see the emulator's usb tests).
 */
export function nextSequence(sequence: number): number {
  return sequence >= 253 ? 2 : sequence + 1;
}

/** Split a payload into V2 content frames of one report each. */
export function splitMessage(messageId: number, payload: Uint8Array, reportSize: number = REPORT_SIZE.g2): Uint8Array[] {
  const frames: Uint8Array[] = [];
  let sequence = 2;
  let offset = 0;

  const firstLength = Math.min(payload.length, reportSize - 9);
  const first = new Uint8Array(9 + firstLength);
  first[0] = 1;
  first.set(le32(messageId), 1);
  first.set(le32(payload.length), 5);
  first.set(payload.subarray(0, firstLength), 9);
  frames.push(first);
  offset += firstLength;

  while (offset < payload.length) {
    const take = Math.min(payload.length - offset, reportSize - 1);
    const frame = new Uint8Array(1 + take);
    frame[0] = sequence;
    sequence = nextSequence(sequence);
    frame.set(payload.subarray(offset, offset + take), 1);
    frames.push(frame);
    offset += take;
  }

  return frames;
}

export interface ContentFrame {
  sequence: number;
  messageId: number;
  messageSize: number;
  data: Uint8Array;
  isStart: boolean;
}

export function parseContentFrame(data: Uint8Array): ContentFrame {
  const sequence = data[0];
  if (sequence === 1 && data.length >= 9) {
    return {
      sequence,
      messageId: u32le(data, 1),
      messageSize: u32le(data, 5),
      data: data.subarray(9),
      isStart: true,
    };
  }
  return { sequence, messageId: 0, messageSize: 0, data: data.subarray(1), isStart: false };
}

export interface AckFrame {
  isAck: boolean;
  sequence: number;
  blockPosition: number;
  messageId: number;
}

export function parseAckFrame(data: Uint8Array): AckFrame {
  return {
    isAck: data[1] === 0x01,
    sequence: data[2],
    blockPosition: data.length >= 8 ? u32le(data, 4) : 0,
    messageId: data.length >= 12 ? u32le(data, 8) : 0,
  };
}

export function buildAckFrame(ack: boolean, sequence: number, messageId: number, length: number): Uint8Array {
  const data = new Uint8Array(12);
  data[0] = 0xfe;
  data[1] = ack ? 0x01 : 0x00;
  data[2] = sequence;
  data[3] = 0x00;
  data.set(le32(length), 4);
  data.set(le32(messageId), 8);
  return data;
}

export function parseCalcInfo(data: Uint8Array): CalcInfo {
  const length = data.length;
  const serialAt = Math.max(0, length - 16);
  const versionAt = Math.max(0, length - 32);
  const buildAt = Math.max(0, length - 36);
  const serial = decodeAscii(data.subarray(serialAt, serialAt + 10)).trim();
  const version = decodeAscii(data.subarray(versionAt, versionAt + 10)).trim();
  const build = length >= 36 ? u16le(data, buildAt) : 0;
  return { product: '', serial, version, build, productId: 0 };
}

export function productForId(productId: number): string {
  return PRIME_MODELS.find((m) => m.productId === productId)?.name ?? 'HP Prime';
}

export interface FilePayload extends RawPrimeFile {
  compressed: boolean;
}

/**
 * Parse the payload of a 0xF7 FILE message. The Prime zlib-compresses the
 * file body and keeps a small clear-text header in front of it.
 */
export async function parseFilePayload(payload: Uint8Array): Promise<FilePayload> {
  let data = payload;
  let compressed = false;
  if (payload.length > 12 && payload[8] === 0x00 && payload[9] === 0x00 && payload[10] === 0x78) {
    compressed = true;
    const raw = await inflate(payload.subarray(10));
    data = concat(new Uint8Array([CMD.FILE, 0x03]), be32(raw.length), raw);
  }

  // Both layouts seen in the wild begin with [F7 03][size BE4][type]…
  const start = data[0] === CMD.FILE ? 2 : 0;
  const size = u32be(data, start);
  const type = data[start + 4];
  const nameLength = data[start + 5];
  const name = decodeUtf16le(data.subarray(start + 8, start + 8 + nameLength));
  const content = data.slice(start + 8 + nameLength);
  return { type, name, content, size, compressed };
}

/**
 * Fill in the CRC of a FILE message: CRC-16/CCITT over its first `size` bytes
 * (the big-endian length at offset 2) with the CRC field at offset 8 zeroed.
 * The firmware checks it and drops a file that does not match.
 */
function sealFileMessage(message: Uint8Array, crcAt: number): Uint8Array {
  message[crcAt] = 0;
  message[crcAt + 1] = 0;
  const crc = crc16(message, Math.min(u32be(message, 2), message.length));
  message[crcAt] = crc & 0xff;
  message[crcAt + 1] = crc >> 8;
  return message;
}

/**
 * An uncompressed FILE message (F7 01), as the calculator sends them itself:
 * [F7 01][size BE4][type][name length][CRC LE2][UTF-16 name][content].
 */
export function buildFilePayload(type: number, name: string, content: Uint8Array): Uint8Array {
  const nameBytes = encodeUtf16le(name);
  const body = concat(new Uint8Array([type, nameBytes.length & 0xff, 0, 0]), nameBytes, content);
  return sealFileMessage(concat(new Uint8Array([CMD.FILE, 0x01]), be32(body.length), body), 8);
}

export async function buildCompressedFilePayload(
  type: number,
  name: string,
  content: Uint8Array,
): Promise<Uint8Array> {
  const nameBytes = encodeUtf16le(name);
  const body = concat(
    new Uint8Array([type, nameBytes.length & 0xff]),
    new Uint8Array([crc16(content) & 0xff, (crc16(content) >> 8) & 0xff]),
    nameBytes,
    content,
  );
  const compressed = await deflate(body);
  const length = compressed.length + 4;
  const message = concat(new Uint8Array([CMD.FILE, 0x03]), be32(length), new Uint8Array(4), compressed);
  return sealFileMessage(message, 6);
}

/** Base64 payload PNG extraction from a 0xFC SCREEN message. */
export function extractPng(payload: Uint8Array): Uint8Array | null {
  const signature = [0x89, 0x50, 0x4e, 0x47];
  for (let i = 0; i <= payload.length - signature.length; i++) {
    if (signature.every((b, j) => payload[i + j] === b)) {
      return payload.subarray(i);
    }
  }
  return null;
}

export function payloadSummary(payload: Uint8Array): string {
  if (payload.length === 0) return 'empty payload';
  const cmd = payload[0].toString(16).padStart(2, '0').toUpperCase();
  return `cmd 0x${cmd} · ${payload.length} bytes`;
}

export function traceRows(data: Uint8Array): HexRow[] {
  return hexRows(data, 2048);
}

export function hexPreview(data: Uint8Array, count = 12): string {
  return bytesToHex(data.subarray(0, count));
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([toArrayBufferLocal(data)]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([toArrayBufferLocal(data)]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function toArrayBufferLocal(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}
