export type FileKind = 'python' | 'ppl' | 'note' | 'image' | 'data' | 'binary';

export interface AppFile {
  name: string;
  kind: FileKind;
  /** UTF-8 text for editable file types. */
  text?: string;
  bytes: Uint8Array;
  size: number;
  edited?: boolean;
  isNew?: boolean;
}

export interface PrimeApp {
  name: string;
  /** Base application byte from the app header (0x00 Function, 0x15 Python, …). */
  baseApp: number;
  icon: string;
  isSystem: boolean;
  note: string;
  files: AppFile[];
  size: number;
  /**
   * The app directory's own bytes as the calculator sent them, so an upload
   * keeps the header (app settings) the editor does not model.
   */
  raw?: AppDirRaw;
}

export interface AppDirRaw {
  header: Uint8Array;
  note: Uint8Array;
  splitter: Uint8Array;
}

export interface PrimeProgram {
  name: string;
  size: number;
  kind: FileKind;
  text?: string;
}

export interface PrimeNote {
  name: string;
  size: number;
  text: string;
}

export type VariableType = 'real' | 'complex' | 'list' | 'matrix' | 'unknown';

export interface PrimeVariable {
  name: string;
  type: VariableType;
  display: string;
  size?: number;
}

export interface CalcInfo {
  product: string;
  serial: string;
  version: string;
  build: number;
  productId: number;
}

export interface RawFileInfo {
  name: string;
  type: number;
  typeLabel: string;
  size: number;
  compressed: boolean;
}

export interface BackupSnapshot {
  source: ConnectionMode;
  receivedAt: number;
  apps: PrimeApp[];
  programs: PrimeProgram[];
  notes: PrimeNote[];
  variables: PrimeVariable[];
  settings: Record<string, string>;
  files: RawFileInfo[];
  fileCount: number;
  totalBytes: number;
}

export const DATA_TYPE_LABELS: Record<number, string> = {
  0x00: 'Settings',
  0x02: 'App',
  0x03: 'List',
  0x04: 'Matrix',
  0x05: 'Note',
  0x06: 'Program',
  0x07: 'App note',
  0x08: 'App program',
  0x09: 'Complex',
  0x0a: 'Real',
  0x0b: 'Test mode',
  0xff: 'Unknown',
};

export interface RawPrimeFile {
  type: number;
  name: string;
  content: Uint8Array;
  size: number;
}

export interface LogEntry {
  id: number;
  at: number;
  level: 'info' | 'warn' | 'error' | 'tx' | 'rx';
  title: string;
  detail?: string;
  bytes?: Uint8Array;
}

export type ConnectionState = 'disconnected' | 'requesting' | 'connecting' | 'connected' | 'backup' | 'error';
export type ConnectionMode = 'hid' | 'demo' | 'emulator';

export interface Toasts {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message?: string;
}

export const BASE_APPS: Record<number, { name: string; icon: string }> = {
  0x00: { name: 'Function', icon: 'function' },
  0x01: { name: 'Spreadsheet', icon: 'spreadsheet' },
  0x02: { name: 'Statistics 1Var', icon: 'stats-1var' },
  0x03: { name: 'Statistics 2Var', icon: 'stats-2var' },
  0x04: { name: 'Inference', icon: 'inference' },
  0x05: { name: 'Parametric', icon: 'parametric' },
  0x06: { name: 'Polar', icon: 'polar' },
  0x07: { name: 'Sequence', icon: 'sequence' },
  0x08: { name: 'Finance', icon: 'finance' },
  0x09: { name: 'Linear Solver', icon: 'linear-solver' },
  0x0a: { name: 'Triangle Solver', icon: 'triangle-solver' },
  0x0e: { name: 'Data Streamer', icon: 'data-streamer' },
  0x0f: { name: 'Geometry', icon: 'geometry' },
  0x10: { name: 'Solve', icon: 'solve' },
  0x11: { name: 'Advanced Graphing', icon: 'advanced-graphing' },
  0x12: { name: 'Graph 3D', icon: 'graph-3d' },
  0x13: { name: 'Explorer', icon: 'explorer' },
  0x15: { name: 'Python', icon: 'python' },
};

export const PRIME_MODELS = [
  { productId: 0x2441, name: 'HP Prime G2', short: 'G2' },
  { productId: 0x0441, name: 'HP Prime G1 (rev A)', short: 'G1' },
  { productId: 0x1541, name: 'HP Prime G1 (rev C)', short: 'G1' },
] as const;

export const PRIME_VENDOR_ID = 0x03f0;

export const FILE_KIND_LABELS: Record<FileKind, string> = {
  python: 'Python',
  ppl: 'PPL',
  note: 'Text',
  image: 'Image',
  data: 'Data',
  binary: 'Binary',
};
