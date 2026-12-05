import { encodeUtf8 } from './hp/bytes';
import { fileKindForName } from './hp/appdir';
import type { AppFile, PrimeApp } from './hp/types';

export type Drafts = Record<string, Record<string, string>>;
export type DeletedFiles = Record<string, string[]>;

/** Merge unsaved editor drafts into an app snapshot. */
export function withDrafts(app: PrimeApp, drafts: Drafts, deleted: DeletedFiles): PrimeApp {
  const appDrafts = drafts[app.name] ?? {};
  const removed = new Set(deleted[app.name] ?? []);
  const existing = new Map(app.files.map((file) => [file.name, file]));
  const files: AppFile[] = [];

  for (const file of app.files) {
    if (removed.has(file.name)) continue;
    const draft = appDrafts[file.name];
    if (draft !== undefined && file.kind !== 'binary' && file.kind !== 'image') {
      files.push({ ...file, text: draft, bytes: encodeUtf8(draft), size: encodeUtf8(draft).length, edited: true });
    } else {
      files.push(file);
    }
  }

  for (const [name, text] of Object.entries(appDrafts)) {
    if (existing.has(name) || removed.has(name)) continue;
    const bytes = encodeUtf8(text);
    files.push({
      name,
      kind: fileKindForName(name),
      text,
      bytes,
      size: bytes.length,
      isNew: true,
      edited: true,
    });
  }

  return { ...app, files };
}

export function isDirty(app: PrimeApp, drafts: Drafts, deleted: DeletedFiles): boolean {
  const appDrafts = drafts[app.name] ?? {};
  const removed = deleted[app.name] ?? [];
  if (removed.length > 0) return true;
  return Object.entries(appDrafts).some(([name, text]) => {
    const original = app.files.find((file) => file.name === name);
    return !original || original.text !== text;
  });
}

export function dirtyFileCount(app: PrimeApp, drafts: Drafts, deleted: DeletedFiles): number {
  const appDrafts = drafts[app.name] ?? {};
  const removed = deleted[app.name] ?? [];
  let count = removed.length;
  for (const [name, text] of Object.entries(appDrafts)) {
    const original = app.files.find((file) => file.name === name);
    if (!original || original.text !== text) count++;
  }
  return count;
}

export function hasDrafts(drafts: Drafts): boolean {
  return Object.values(drafts).some((files) => Object.keys(files).length > 0);
}

export type EditorLanguage = 'python' | 'ppl' | 'text';

export function editorLanguageFor(fileName: string): EditorLanguage {
  const kind = fileKindForName(fileName);
  if (kind === 'python') return 'python';
  if (kind === 'ppl') return 'ppl';
  return 'text';
}

export function sanitizeFileName(input: string): string {
  return input.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '-');
}
