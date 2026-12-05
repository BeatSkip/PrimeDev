import { bytesToHex, downloadBlob, downloadText } from './hp/bytes';
import type { BackupSnapshot, PrimeApp } from './hp/types';
import { withDrafts } from './workspace';
import type { DeletedFiles, Drafts } from './workspace';

function serializeApp(app: PrimeApp) {
  return {
    name: app.name,
    baseApp: `0x${app.baseApp.toString(16).padStart(2, '0')}`,
    system: app.isSystem,
    note: app.note,
    size: app.size,
    files: app.files.map((file) => ({
      name: file.name,
      kind: file.kind,
      size: file.size,
      text: file.text,
      hex: file.text === undefined ? bytesToHex(file.bytes, '') : undefined,
    })),
  };
}

export function exportApp(app: PrimeApp, drafts: Drafts, deleted: DeletedFiles): void {
  const merged = withDrafts(app, drafts, deleted);
  const payload = {
    format: 'primedev.app/1',
    exportedAt: new Date().toISOString(),
    app: serializeApp(merged),
  };
  downloadText(`${app.name}.primeapp.json`, JSON.stringify(payload, null, 2), 'application/json');
}

export function exportBackup(snapshot: BackupSnapshot): void {
  const payload = {
    format: 'primedev.backup/1',
    exportedAt: new Date().toISOString(),
    source: snapshot.source,
    receivedAt: new Date(snapshot.receivedAt).toISOString(),
    stats: {
      apps: snapshot.apps.length,
      programs: snapshot.programs.length,
      notes: snapshot.notes.length,
      files: snapshot.fileCount,
      bytes: snapshot.totalBytes,
    },
    settings: snapshot.settings,
    variables: snapshot.variables,
    apps: snapshot.apps.map(serializeApp),
    programs: snapshot.programs.map((program) => ({
      name: program.name,
      size: program.size,
      text: program.text,
    })),
    notes: snapshot.notes,
    files: snapshot.files,
  };
  downloadText(
    `primedev-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  );
}

export function downloadSourceFile(name: string, text: string): void {
  downloadBlob(name, text, 'text/plain;charset=utf-8');
}

export function exportLogs(entries: Array<{ at: number; level: string; title: string; detail?: string }>): void {
  downloadText(
    `primedev-console-${Date.now()}.json`,
    JSON.stringify(
      entries.map((entry) => ({ ...entry, at: new Date(entry.at).toISOString() })),
      null,
      2,
    ),
    'application/json',
  );
}
