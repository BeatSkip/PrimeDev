import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PrimeSession } from '@/lib/hp/session';
import { DemoTransport, HidTransport } from '@/lib/hp/transport';
import { EmulatorTransport } from '@/lib/hp/emulator';
import type { Transport } from '@/lib/hp/protocol';
import { buildFilePayload, CMD, DATA_TYPE, extractPng } from '@/lib/hp/protocol';
import { encodePrimeText } from '@/lib/hp/bytes';
import { BackupCollector } from '@/lib/hp/collector';
import { toast } from 'sonner';
import { DEMO_SETTINGS, DEMO_VARIABLES } from '@/data/demo';
import type {
  BackupSnapshot,
  CalcInfo,
  ConnectionMode,
  ConnectionState,
  LogEntry,
} from '@/lib/hp/types';
import type { DeletedFiles, Drafts } from '@/lib/workspace';
import { withDrafts } from '@/lib/workspace';
import { encodeAppUploadPayload } from '@/lib/hp/appdir';

export type ThemeMode = 'system' | 'dark' | 'light';
export type Accent = 'azure' | 'amber' | 'mint' | 'violet';

export interface Settings {
  theme: ThemeMode;
  accent: Accent;
  density: 'comfortable' | 'compact';
  editorFontSize: number;
  editorLineWrap: boolean;
  autoBackup: boolean;
  demoAutoStart: boolean;
  reduceMotion: boolean;
}

export interface ConnectionInfo {
  state: ConnectionState;
  mode: ConnectionMode | null;
  info: CalcInfo | null;
  error: string | null;
  progress: { files: number; apps: number; bytes: number } | null;
}

export interface StoreState {
  settings: Settings;
  connection: ConnectionInfo;
  snapshot: BackupSnapshot | null;
  logs: LogEntry[];
  screenshots: Array<{ url: string; at: number }>;
  drafts: Drafts;
  deleted: DeletedFiles;
  noteDrafts: Record<string, string>;
  connectOpen: boolean;
  installOpen: boolean;
  emulatorOpen: boolean;

  updateSettings: (patch: Partial<Settings>) => void;
  connectHid: () => Promise<void>;
  startDemo: () => Promise<void>;
  /** Plug the emulator in the dock into a virtual USB cable. */
  connectEmulator: () => Promise<void>;
  bootstrap: () => Promise<void>;
  disconnect: () => Promise<void>;
  requestBackup: () => Promise<void>;
  requestScreenshot: () => Promise<void>;
  sendApp: (appName: string) => Promise<void>;
  /** Write a note or program to the calculator. */
  sendText: (kind: 'note' | 'program', name: string, text: string) => Promise<boolean>;
  setDraft: (app: string, file: string, text: string) => void;
  addFile: (app: string, file: string) => void;
  deleteFile: (app: string, file: string) => void;
  discardDrafts: (app?: string) => void;
  setNoteDraft: (name: string, text: string) => void;
  setConnectOpen: (open: boolean) => void;
  setInstallOpen: (open: boolean) => void;
  setEmulatorOpen: (open: boolean) => void;
  addLog: (entry: Omit<LogEntry, 'id' | 'at'>) => void;
  clearLogs: () => void;
  addToast: (tone: 'info' | 'success' | 'warning' | 'danger', title: string, message?: string) => void;
}

let session: PrimeSession | null = null;
let logId = 0;
let bootstrapped = false;

const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  accent: 'azure',
  density: 'comfortable',
  editorFontSize: 13,
  editorLineWrap: true,
  autoBackup: true,
  demoAutoStart: true,
  reduceMotion: false,
};

const initialConnection: ConnectionInfo = {
  state: 'disconnected',
  mode: null,
  info: null,
  error: null,
  progress: null,
};

export const useStore = create<StoreState>()(
  persist(
    (set, get) => {
      const log = (entry: Omit<LogEntry, 'id' | 'at'>) => {
        set((state) => ({
          logs: [...state.logs, { ...entry, id: ++logId, at: Date.now() }].slice(-500),
        }));
      };

      const addToast: StoreState['addToast'] = (tone, title, message) => {
        if (tone === 'success') toast.success(title, { description: message });
        else if (tone === 'danger') toast.error(title, { description: message });
        else if (tone === 'warning') toast.warning(title, { description: message });
        else toast(title, { description: message });
      };

      const fail = (message: string) => {
        set({ connection: { ...get().connection, state: 'error', error: message } });
        addToast('danger', 'Connection failed', message);
      };

      const completeBackup = (snapshot: BackupSnapshot) => {
        const mode = get().connection.mode;
        const enriched =
          mode === 'demo' ? { ...snapshot, variables: DEMO_VARIABLES, settings: DEMO_SETTINGS } : snapshot;
        set({
          snapshot: enriched,
          connection: { ...get().connection, state: 'connected', error: null, progress: null },
        });
        log({
          level: 'info',
          title: 'Backup complete',
          detail: `${enriched.apps.length} apps · ${enriched.fileCount} files · ${enriched.totalBytes} bytes`,
        });
      };

      const wireCollector = (collector: BackupCollector) => {
        collector.onProgress = (progress) => {
          set({ connection: { ...get().connection, progress } });
        };
        collector.onComplete = (snapshot) => completeBackup(snapshot);
        collector.onChat = (text) => {
          addToast('info', 'Message from calculator', text);
        };
      };

      const attachSession = async (transport: Transport) => {
        if (session) {
          await session.disconnect().catch(() => {});
          session = null;
        }
        const mode = transport.kind;
        set({
          connection: { state: 'requesting', mode, info: null, error: null, progress: null },
        });

        const collector = new BackupCollector(mode);
        wireCollector(collector);

        session = new PrimeSession({
          onLog: log,
          onInfo: (info) => {
            set({ connection: { ...get().connection, info } });
            log({ level: 'info', title: 'Identified calculator', detail: `${info.product} · ${info.serial}` });
          },
          onState: (state, detail) => {
            const current = get().connection;
            if (state === 'connected' && current.state === 'backup') return;
            set({
              connection: {
                ...current,
                state,
                error: state === 'error' ? detail ?? 'Unknown error' : current.error,
              },
            });
          },
          onMessage: (payload) => {
            if (payload[0] === CMD.SCREEN) {
              const png = extractPng(payload);
              if (png) {
                const url = URL.createObjectURL(new Blob([new Uint8Array(png)], { type: 'image/png' }));
                set((state) => ({ screenshots: [{ url, at: Date.now() }, ...state.screenshots].slice(0, 6) }));
                addToast('success', 'Screenshot received', 'The latest capture is in the device panel.');
              } else {
                addToast('warning', 'Unrecognised screenshot', 'The SCREEN payload did not contain a PNG image.');
              }
            }
            collector.push(payload);
          },
          onReady: () => {
            log({ level: 'info', title: 'Link ready', detail: 'Protocol V2 negotiated.' });
            if (get().settings.autoBackup) void get().requestBackup();
          },
        });

        try {
          await session.connect(transport);
        } catch (error) {
          session = null;
          const message = error instanceof Error ? error.message : String(error);
          fail(message);
        }
      };

      return {
        settings: DEFAULT_SETTINGS,
        connection: initialConnection,
        snapshot: null,
        logs: [],
        screenshots: [],
        drafts: {},
        deleted: {},
        noteDrafts: {},
        connectOpen: false,
        installOpen: false,
        emulatorOpen: false,

        updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),

        connectHid: async () => {
          set({ connectOpen: false });
          try {
            const transport = await HidTransport.request();
            set({ settings: { ...get().settings, demoAutoStart: false } });
            await attachSession(transport);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (message.includes('No calculator was selected')) {
              set({ connection: { ...initialConnection, state: 'disconnected' } });
              return;
            }
            fail(message);
          }
        },

        startDemo: async () => {
          set({ connectOpen: false });
          await attachSession(new DemoTransport());
        },

        connectEmulator: async () => {
          set({ connectOpen: false, emulatorOpen: true });
          set({ settings: { ...get().settings, demoAutoStart: false } });
          await attachSession(new EmulatorTransport());
        },

        bootstrap: async () => {
          if (bootstrapped) return;
          bootstrapped = true;
          if (get().snapshot) return;
          if (get().settings.demoAutoStart) await get().startDemo();
        },

        disconnect: async () => {
          await session?.disconnect().catch(() => {});
          session = null;
          set({ connection: { ...initialConnection } });
          addToast('info', 'Disconnected', 'The calculator is no longer attached.');
        },

        requestBackup: async () => {
          if (!session) {
            fail('Connect a calculator before requesting a backup.');
            return;
          }
          const mode = get().connection.mode ?? 'hid';
          const collector = new BackupCollector(mode);
          wireCollector(collector);
          collector.start();
          set({
            connection: {
              ...get().connection,
              state: 'backup',
              progress: { files: 0, apps: 0, bytes: 0 },
              error: null,
            },
          });
          log({ level: 'info', title: 'Backup requested' });
          try {
            await session.requestBackup();
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            fail(message);
          }
        },

        requestScreenshot: async () => {
          if (!session) {
            fail('Connect a calculator first.');
            return;
          }
          try {
            await session.requestScreenshot();
            log({ level: 'info', title: 'Screenshot requested' });
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            addToast('warning', 'Screenshot unavailable', message);
          }
        },

        sendApp: async (appName) => {
          const state = get();
          const app = state.snapshot?.apps.find((a) => a.name === appName);
          if (!app) return;
          if (!session) {
            fail('Connect a calculator before uploading.');
            return;
          }
          const merged = withDrafts(app, state.drafts, state.deleted);
          try {
            // A G1 (and the emulator, which runs a G1's firmware) ignores compressed files.
            const payload = await encodeAppUploadPayload(merged, (session.currentTransport?.reportSize ?? 1024) > 64);
            await session.sendFilePayload(payload, `Upload ${appName}`);
            set((current) => {
              const drafts = { ...current.drafts };
              const deleted = { ...current.deleted };
              delete drafts[appName];
              delete deleted[appName];
              const snapshot = current.snapshot
                ? {
                    ...current.snapshot,
                    apps: current.snapshot.apps.map((a) => (a.name === appName ? merged : a)),
                  }
                : null;
              return { drafts, deleted, snapshot };
            });
            addToast('success', 'App sent to calculator', `${appName} was written. Restart the app on the device to reload it.`);
            log({ level: 'info', title: `Uploaded ${appName}`, detail: `${merged.files.length} files` });
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            addToast('danger', 'Upload failed', message);
          }
        },

        sendText: async (kind, name, text) => {
          if (!session) {
            fail('Connect a calculator before sending.');
            return false;
          }
          const type = kind === 'note' ? DATA_TYPE.NOTE : DATA_TYPE.PRGM;
          const label = kind === 'note' ? 'Note' : 'Program';
          try {
            const ok = await session.sendFilePayload(buildFilePayload(type, name, encodePrimeText(text)), `Send ${name}`);
            if (ok) {
              addToast('success', `${label} sent to calculator`, name);
              // The calculator now holds this text: it is no longer an edit.
              set((current) => {
                if (!current.snapshot) return {};
                const snapshot = { ...current.snapshot };
                if (kind === 'note') {
                  const others = snapshot.notes.filter((n) => n.name !== name);
                  snapshot.notes = [...others, { name, size: text.length * 2 + 2, text }].sort((a, b) => a.name.localeCompare(b.name));
                } else {
                  const others = snapshot.programs.filter((p) => p.name !== name);
                  snapshot.programs = [...others, { name, size: text.length * 2 + 2, kind: 'ppl' as const, text }].sort((a, b) => a.name.localeCompare(b.name));
                }
                const noteDrafts = { ...current.noteDrafts };
                if (kind === 'note') delete noteDrafts[name];
                return { snapshot, noteDrafts };
              });
            }
            else addToast('warning', `${label} not confirmed`, 'The calculator did not acknowledge it.');
            log({ level: ok ? 'info' : 'warn', title: `Sent ${kind} ${name}`, detail: `${text.length} characters` });
            return ok;
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            addToast('danger', 'Send failed', message);
            return false;
          }
        },

        setDraft: (app, file, text) =>
          set((state) => ({
            drafts: { ...state.drafts, [app]: { ...(state.drafts[app] ?? {}), [file]: text } },
          })),

        addFile: (app, file) =>
          set((state) => {
            const deleted = { ...state.deleted };
            if (deleted[app]) deleted[app] = deleted[app].filter((f) => f !== file);
            return {
              deleted,
              drafts: { ...state.drafts, [app]: { ...(state.drafts[app] ?? {}), [file]: '' } },
            };
          }),

        deleteFile: (app, file) =>
          set((state) => {
            const drafts = { ...state.drafts };
            if (drafts[app]) {
              drafts[app] = { ...drafts[app] };
              delete drafts[app][file];
            }
            const existing = state.snapshot?.apps.find((a) => a.name === app)?.files.some((f) => f.name === file);
            const deleted = { ...state.deleted };
            if (existing) deleted[app] = [...(state.deleted[app] ?? []), file];
            return { drafts, deleted };
          }),

        discardDrafts: (app) =>
          set((state) => {
            if (!app) return { drafts: {}, deleted: {} };
            const drafts = { ...state.drafts };
            const deleted = { ...state.deleted };
            delete drafts[app];
            delete deleted[app];
            return { drafts, deleted };
          }),

        setNoteDraft: (name, text) =>
          set((state) => ({ noteDrafts: { ...state.noteDrafts, [name]: text } })),

        setConnectOpen: (open) => set({ connectOpen: open }),
        setInstallOpen: (open) => set({ installOpen: open }),
        setEmulatorOpen: (open) => set({ emulatorOpen: open }),

        addLog: log,
        clearLogs: () => set({ logs: [] }),

        addToast,
      };
    },
    {
      name: 'primedev:v2',
      version: 1,
      partialize: (state) => ({
        settings: state.settings,
        drafts: state.drafts,
        deleted: state.deleted,
        noteDrafts: state.noteDrafts,
      }),
    },
  ),
);
