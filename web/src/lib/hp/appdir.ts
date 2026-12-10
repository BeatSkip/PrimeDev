import {
  be32,
  concat,
  decodeUtf8,
  decodeUtf16le,
  encodeUtf16le,
  encodeUtf8,
  isProbablyText,
  u32be,
} from './bytes';
import { buildCompressedFilePayload, buildFilePayload, DATA_TYPE } from './protocol';
import type { AppDirRaw, AppFile, FileKind, PrimeApp } from './types';
import { BASE_APPS } from './types';

export function fileKindForName(name: string): FileKind {
  const lower = name.toLowerCase();
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.hpprgm') || lower.endsWith('.hpppl') || lower.endsWith('.ppl')) return 'ppl';
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.hpn')) return 'note';
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.bmp')) return 'image';
  if (lower.endsWith('.hpsettings') || lower.endsWith('.hpvars') || lower.endsWith('.dat')) return 'data';
  return 'binary';
}

export function appIcon(baseApp: number, isSystem: boolean): string {
  if (!isSystem) return 'user';
  return BASE_APPS[baseApp]?.icon ?? 'unknown';
}

function sectionNameLength(section: Uint8Array): number {
  // A UTF-16 name terminated by 0x0000.
  for (let i = 0; i + 1 < section.length; i += 2) {
    if (section[i] === 0 && section[i + 1] === 0) return i;
  }
  return -1;
}

export function decodeAppFile(name: string, bytes: Uint8Array): AppFile {
  const kind = fileKindForName(name);
  const editable = kind === 'python' || kind === 'ppl' || kind === 'note';
  let text: string | undefined;
  if (editable) {
    // Python/PPL app files are stored as UTF-8; some notes use UTF-8 too.
    text = decodeUtf8(bytes);
    if (!isProbablyText(bytes)) text = undefined;
  }
  return { name, kind, text, bytes, size: bytes.length };
}

/** Parse the content of an HP app directory (type 0x02 file). */
export function parseAppDir(name: string, content: Uint8Array): PrimeApp {
  const isSystem = name.startsWith('&');
  const cleanName = isSystem ? name.slice(1) : name;
  let offset = 0;
  let baseApp = 0;
  let note = '';
  const files: AppFile[] = [];
  let header: Uint8Array | null = null;
  let noteBytes = new Uint8Array(0);
  let splitter = new Uint8Array(0);

  const takeU32 = (): number => {
    if (offset + 4 > content.length) return 0;
    const value = u32be(content, offset);
    offset += 4;
    return value;
  };

  try {
    const headerLength = takeU32();
    if (headerLength > 0 && offset + headerLength <= content.length) {
      header = content.slice(offset, offset + headerLength);
      baseApp = header.length > 20 ? header[20] : 0;
      offset += headerLength;
    }

    const noteLength = takeU32();
    if (noteLength > 0 && offset + noteLength <= content.length) {
      noteBytes = content.slice(offset, offset + noteLength);
      if (noteLength > 1) note = decodeUtf16le(noteBytes);
      offset += noteLength;
    }

    const splitterLength = takeU32();
    if (splitterLength > 0 && offset + splitterLength <= content.length) {
      splitter = content.slice(offset, offset + splitterLength);
      offset += splitterLength;
    }

    while (offset + 4 <= content.length) {
      const sectionLength = takeU32();
      if (sectionLength === 0) break;
      if (offset + sectionLength > content.length) {
        // Tolerate a truncated final section.
        break;
      }
      const section = content.subarray(offset, offset + sectionLength);
      offset += sectionLength;

      if (sectionLength <= 2) continue;
      // Name is UTF-16LE, followed by 0x00 0x00, then the payload.
      let end = -1;
      for (let i = 0; i + 1 < section.length; i += 2) {
        if (section[i] === 0 && section[i + 1] === 0) {
          end = i;
          break;
        }
      }
      if (end < 0) {
        const length = sectionNameLength(section);
        end = length >= 0 ? length : section.length;
      }
      const fileName = decodeUtf16le(section.subarray(0, end));
      if (!fileName) continue;
      const payloadOffset = end + 2 <= section.length ? end + 2 : section.length;
      const payload = section.slice(payloadOffset);
      files.push(decodeAppFile(fileName, payload));
    }
  } catch {
    // Keep whatever was decoded before the malformed data.
  }

  return {
    name: cleanName,
    baseApp,
    icon: appIcon(baseApp, isSystem),
    isSystem,
    note: note.replace(/\0/g, '').trim(),
    files,
    size: content.length,
    raw: header ? { header, note: noteBytes, splitter } : undefined,
  };
}

/** Build the body of an app directory for upload / demo data. */
export function encodeAppDir(app: {
  name: string;
  baseApp: number;
  isSystem: boolean;
  note: string;
  files: Array<{ name: string; text?: string; bytes?: Uint8Array }>;
  raw?: AppDirRaw;
}): Uint8Array {
  let header = app.raw?.header;
  if (!header) {
    header = new Uint8Array(64);
    header[20] = app.baseApp;
    header[0] = 0x7c;
    header[1] = 0x61;
  }
  // Keep the calculator's note bytes unless the note itself changed.
  const original = app.raw ? decodeUtf16le(app.raw.note).replace(/\0/g, '').trim() : null;
  const noteBytes = app.raw && original === app.note ? app.raw.note : encodeUtf16le(app.note);
  const splitter = app.raw?.splitter ?? new Uint8Array([0x00, 0x00]);
  const parts: Uint8Array[] = [
    be32(header.length),
    header,
    be32(noteBytes.length),
    noteBytes,
    be32(splitter.length),
    splitter,
  ];

  for (const file of app.files) {
    const nameBytes = encodeUtf16le(file.name);
    const payload = file.bytes ?? encodeUtf8(file.text ?? '');
    const section = concat(nameBytes, new Uint8Array([0x00, 0x00]), payload);
    parts.push(be32(section.length), section);
  }

  return concat(...parts);
}

/** File name as it appears on the calculator (system apps are prefixed with &). */
export function fileHeaderName(app: PrimeApp): string {
  return app.isSystem ? `&${app.name}` : app.name;
}

/**
 * File payload for uploading an app. A G2 takes it zlib-compressed (F7 03);
 * a G1 accepts only the plain form (F7 01).
 */
export async function encodeAppUploadPayload(app: PrimeApp, compress = true): Promise<Uint8Array> {
  const content = encodeAppDir({
    name: app.name,
    baseApp: app.baseApp,
    isSystem: app.isSystem,
    note: app.note,
    files: app.files.map((f) => ({ name: f.name, text: f.text, bytes: f.text === undefined ? f.bytes : undefined })),
    raw: app.raw,
  });
  return compress
    ? buildCompressedFilePayload(DATA_TYPE.APP, fileHeaderName(app), content)
    : buildFilePayload(DATA_TYPE.APP, fileHeaderName(app), content);
}
