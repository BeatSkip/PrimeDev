# PrimeDev web

The static PWA for PrimeDev: React 19, Vite 6, TypeScript, Tailwind CSS 4,
shadcn/ui and CodeMirror 6.

## Scripts

| command | what it does |
| --- | --- |
| `npm run dev` | Vite dev server on `0.0.0.0:5173` |
| `npm run build` | `tsc --noEmit` then production build with the service worker |
| `npm run preview` | serve `dist/` locally |
| `npm run typecheck` | TypeScript only |
| `npm run icons` | regenerate PNG/favicon assets from `public/favicon.svg` |

## Base path

`VITE_BASE` controls the public path. It defaults to `/`, which suits a custom
domain or a `<owner>.github.io` user page. Project pages build with
`VITE_BASE=/<repo>/`; the deploy workflow computes this automatically.

```bash
VITE_BASE=/PrimeDev/ npm run build
```

Asset URLs always go through `asset()` / `import.meta.env.BASE_URL`. Routing
uses `HashRouter`, so `/PrimeDev/#/ide?app=Python` needs no server rewrite.

## Architecture

```
src/lib/hp/
  bytes.ts        byte helpers, UTF-8/UTF-16, formatBytes, downloads
  crc.ts          CRC-16 used by file payloads
  protocol.ts     command IDs, frame split/parse, ACK frames, file payloads
  session.ts      handshake, protocol V2 negotiation, send queue, ACK wait
  transport.ts    WebHID transport + synthetic DemoTransport
  collector.ts    backup ingestion queue -> BackupSnapshot
  appdir.ts       HP app-directory encode/parse
src/store/useStore.ts
                  Zustand store persisted to localStorage under primedev:v2
src/pages/        routed screens
src/features/ide/ CodeMirror editor with Python and a hand-written PPL mode
```

The UI never touches the HID device directly: `PrimeSession` owns the link,
`BackupCollector` turns payloads into a `BackupSnapshot`, and the store exposes
actions. A transport is a WebHID device (`HidTransport`), the demo
(`DemoTransport`) or the emulator in the dock (`EmulatorTransport` in
`src/lib/hp/emulator.ts`); each says its report size (1024 bytes on a G2, 64 on
a G1 and the emulator).

## Demo mode

If no calculator is connected and `demoAutoStart` is on, the store boots a
`DemoTransport`. It speaks the same framed protocol and returns a realistic
snapshot with 22 apps, 2 programs, 3 notes, variables, settings and a rendered
screenshot. Uploads are acknowledged locally, so the complete edit/save flow
works without hardware.

## Emulator dock

The monitor icon in the top bar opens a right-side HP Prime panel. It is
resizable on desktop and tablet, persists its width in `localStorage`, and
leaves the page interactive while open. On phones it becomes a full-height
slide-over from the right. `G` then `E` toggles it.

The panel runs [WasmPrime](https://github.com/BeatSkip/WasmPrime) in an iframe
(`index.html?embed&theme=dark|light`), started the first time the panel opens
and kept running while it is closed. **Connect** in the panel header (or
*Connect to the emulator* in the connect dialog) plugs a virtual USB cable in:
the frame hands PrimeDev a `MessagePort` that carries 64-byte HID reports both
ways, and the session speaks the same protocol to it as to a calculator. The
frame only does this for a page of its own origin.

For local development, build WasmPrime (`bash tools/build-web.sh` there), then:

```bash
npm run emulator:sync   # copies ../../WasmPrime into public/emulator (WASMPRIME_DIR to override)
npm run dev
```

With `public/emulator` present the dock uses `emulator/web/index.html`;
`VITE_EMULATOR_URL` overrides it (see `.env.example`). The deploy workflow points
it at `https://<owner>.github.io/WasmPrime/web/index.html`, which shares the
origin of `https://<owner>.github.io/PrimeDev/`. The emulator is not precached
by the service worker (it is 17 MB); it is cached the first time it loads.
Without a URL the dock shows a placeholder.

## Persistence

Backups, drafts and settings live in this browser only. No telemetry, no upload
endpoint. Settings → Reset local data clears `primedev:v2`.

## PWA

`vite-plugin-pwa` generates the manifest and Workbox service worker:

- `registerType: autoUpdate`, `skipWaiting`, `clientsClaim`
- precaches the shell, fonts and app icons
- runtime navigation fallback to `index.html` (hash routing means it is rarely
  needed)

The install prompt is captured by `src/lib/pwa.ts`; `InstallDialog` explains the
platform support. WebHID is unavailable in the installed iOS/Android shells, so
the demo remains the mobile experience.
