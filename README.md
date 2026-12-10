# PrimeDev

A browser-native connectivity kit and development studio for the **HP Prime**.
PrimeDev talks to the calculator directly over **WebHID**, parses its backup,
lets you edit Python and PPL sources, and sends applications back — all from a
static site with no server, no installer and no account.

The current app lives in [`web/`](web/README.md). It is a from-scratch rewrite of
the original 2022 Blazor prototype that still lives in this repository for
reference.

## Status

**v2.0 — active rewrite.** The static PWA is feature-complete for browsing and
editing:

- WebHID handshake, protocol V2 framing, ACK/resend, zlib decompression
- App-directory, file-index, program, note and variable parsing
- App shelf, two-pane Studio, files, variables, notes and protocol console
- Local drafts, app export, full backup export
- Installable/offline shell with GitHub Pages-friendly base paths
- Synthetic demo calculator so the hosted build is explorable without hardware

HP Prime **G2** is the tested target. **G1** units are recognised (rev A
`0x0441`, rev C `0x1541`) but remain experimental; firmware older than build
10591 is refused because its frame layout differs.

The right-side dock runs the [WasmPrime](https://github.com/BeatSkip/WasmPrime)
emulator. **Connect** in its header plugs it into PrimeDev over a virtual USB
cable, so backups, screenshots, note, program and app transfers work on it as
on a calculator. It runs G1 firmware and talks in 64-byte reports. The
emulator has to be served from PrimeDev's origin; see `web/README.md`.

Use at your own risk. Back up anything important before writing to the device.

## Run it

```bash
cd web
npm ci
npm run dev        # http://localhost:5173
npm run build      # type-check + production PWA into web/dist
npm run preview    # serve the production build
npm run typecheck
```

WebHID needs a Chromium-based desktop browser (Chrome, Edge, Arc) and a secure
context — HTTPS or localhost. Safari and Firefox fall back to the demo.

## GitHub Pages

A ready-made workflow is in
[`.github/workflows/deploy-web.yml`](.github/workflows/deploy-web.yml). Push to
`master`, set **Settings → Pages → Source** to **GitHub Actions**, and the site
deploys to `https://<owner>.github.io/<repo>/`.

The workflow derives `VITE_BASE` from the repository name. Override it with a
repository variable named `VITE_BASE` (for example `/` for a custom domain or
user page). Every route uses a hash router, so deep links work on Pages without
a server rewrite.

## Layout

```
web/src/
  lib/hp/        protocol: bytes, CRC, frames, session, collector, app directory, transports
  store/         Zustand store: connection, snapshot, drafts, settings, console
  components/    top bar, shell, dialogs and shared layout pieces
  components/ui/ shadcn/ui primitives (Tailwind v4 tokens)
  features/ide/  CodeMirror editor + PPL language mode
  pages/         Apps, Studio, Files, Variables, Notes, Console, Settings, Help
  styles/        design tokens + layout layer, imported after Tailwind
```

See [`web/docs/REDESIGN.md`](web/docs/REDESIGN.md) for the information
architecture and the layout decisions behind the new UI.

## Legacy prototype

The original `PrimeDev/` Blazor WebAssembly UI, the `PrimeWeb/` protocol
library, `Blazm.HID/` and the simulation placeholders are kept in place for
reference. They require .NET 6 and are no longer the deployment target.

The 2022 UI screenshots are still in [`img/`](img).

## Credits

- [Blazm.HID](https://github.com/EngstromJimmy/Blazm.HID) — the original WebHID bridge
- [PrimeComm](https://github.com/eried/PrimeComm) and [hplp](https://github.com/debrouxl/hplp) — protocol references
- Stefan Wolfrum ([@metawops](https://github.com/metawops)) — protocol insights

PrimeDev is not affiliated with HP.
