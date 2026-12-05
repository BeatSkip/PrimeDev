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
actions. That boundary is where a WASM emulator can plug in later.

## Demo mode

If no calculator is connected and `demoAutoStart` is on, the store boots a
`DemoTransport`. It speaks the same framed protocol and returns a realistic
snapshot with 22 apps, 2 programs, 3 notes, variables, settings and a rendered
screenshot. Uploads are acknowledged locally, so the complete edit/save flow
works without hardware.

## Persistence

Backups, drafts and settings live in this browser only. No telemetry, no upload
endpoint. Settings → Reset local data clears `primedev:v2` and the sidebar
preference.

## PWA

`vite-plugin-pwa` generates the manifest and Workbox service worker:

- `registerType: autoUpdate`, `skipWaiting`, `clientsClaim`
- precaches the shell, fonts and app icons
- runtime navigation fallback to `index.html` (hash routing means it is rarely
  needed)

The install prompt is captured by `src/lib/pwa.ts`; `InstallDialog` explains the
platform support. WebHID is unavailable in the installed iOS/Android shells, so
the demo remains the mobile experience.
