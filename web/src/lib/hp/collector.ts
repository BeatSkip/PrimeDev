import { decodeUtf8, isProbablyText } from './bytes';
import { parseAppDir } from './appdir';
import { CMD, DATA_TYPE, parseFilePayload, type FilePayload } from './protocol';
import {
  DATA_TYPE_LABELS,
  type BackupSnapshot,
  type PrimeApp,
  type PrimeNote,
  type PrimeProgram,
  type RawFileInfo,
} from './types';

/** Accumulates the stream of 0xF7 FILE messages sent after a backup request. */
export class BackupCollector {
  private apps = new Map<string, PrimeApp>();
  private programs: PrimeProgram[] = [];
  private notes: PrimeNote[] = [];
  private files: RawFileInfo[] = [];
  private totalBytes = 0;
  private queue: Promise<void> = Promise.resolve();
  private source: 'hid' | 'demo';

  onProgress: (stats: { files: number; apps: number; bytes: number }) => void = () => {};
  onComplete: (snapshot: BackupSnapshot) => void = () => {};
  onChat: (text: string) => void = () => {};

  constructor(source: 'hid' | 'demo') {
    this.source = source;
  }

  start(): void {
    this.apps.clear();
    this.programs = [];
    this.notes = [];
    this.files = [];
    this.totalBytes = 0;
    this.queue = Promise.resolve();
  }

  get stats() {
    return { files: this.files.length, apps: this.apps.size, bytes: this.totalBytes };
  }

  /** Queue a raw protocol payload (keeping order even while decompressing). */
  push(payload: Uint8Array): void {
    this.queue = this.queue.then(() => this.ingest(payload)).catch(() => {});
  }

  private async ingest(payload: Uint8Array): Promise<void> {
    if (payload.length === 0) return;
    switch (payload[0]) {
      case CMD.BACKUP:
        this.onComplete(this.snapshot());
        break;
      case CMD.FILE:
        await this.ingestFile(payload);
        break;
      case CMD.CHAT:
        this.onChat(decodeUtf8(payload.subarray(3)).replace(/\0/g, '').trim());
        break;
      default:
        break;
    }
  }

  private async ingestFile(payload: Uint8Array): Promise<void> {
    let file: FilePayload & { compressed: boolean };
    try {
      const parsed = await parseFilePayload(payload);
      file = {
        ...parsed,
        compressed: payload.length > 12 && payload[8] === 0 && payload[9] === 0 && payload[10] === 0x78,
      };
    } catch {
      return;
    }

    this.totalBytes += file.content.length;
    this.files.push({
      name: file.name,
      type: file.type,
      typeLabel: DATA_TYPE_LABELS[file.type] ?? `0x${file.type.toString(16)}`,
      size: file.content.length,
      compressed: file.compressed,
    });

    switch (file.type) {
      case DATA_TYPE.APP: {
        const app = parseAppDir(file.name, file.content);
        app.size = file.content.length;
        this.apps.set(app.name, app);
        break;
      }
      case DATA_TYPE.PRGM: {
        const text = isProbablyText(file.content) ? decodeUtf8(file.content) : undefined;
        this.programs = this.programs.filter((p) => p.name !== file.name);
        this.programs.push({
          name: file.name,
          size: file.content.length,
          kind: 'ppl',
          text,
        });
        break;
      }
      case DATA_TYPE.NOTE:
      case DATA_TYPE.APPNOTE: {
        this.notes = this.notes.filter((n) => n.name !== file.name);
        this.notes.push({ name: file.name, size: file.content.length, text: decodeUtf8(file.content) });
        break;
      }
      default:
        break;
    }

    this.onProgress(this.stats);
  }

  snapshot(): BackupSnapshot {
    return {
      source: this.source,
      receivedAt: Date.now(),
      apps: [...this.apps.values()].sort((a, b) => a.name.localeCompare(b.name)),
      programs: [...this.programs].sort((a, b) => a.name.localeCompare(b.name)),
      notes: [...this.notes].sort((a, b) => a.name.localeCompare(b.name)),
      variables: [],
      settings: {},
      files: [...this.files],
      fileCount: this.files.length,
      totalBytes: this.totalBytes,
    };
  }

  /** Attach extra metadata (used by the demo transport for variables/settings). */
  enrich(base: BackupSnapshot, extras: { variables?: BackupSnapshot['variables']; settings?: Record<string, string> }): BackupSnapshot {
    return {
      ...base,
      variables: extras.variables ?? base.variables,
      settings: extras.settings ?? base.settings,
    };
  }

}
