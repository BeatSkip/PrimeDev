# Redesign notes

The v2 UI keeps the useful parts of the 2022 Blazor prototype — the calculator
metaphor, the app shelf, the code editor — and rebuilds the information
architecture around three ideas:

1. **The calculator is a device, not a page.** Connection state, battery-like
   status and screenshots live in a persistent topbar pill plus one device
   drawer, so they are one click away from every screen.
2. **The studio is the product.** Browsing files is table stakes; the differentiator
   is editing Python/PPL and sending the complete app back safely.
3. **Static does not mean dead.** Demo mode, local drafts, export and installable
   behaviour make the hosted GitHub Pages build a real workspace.

## Shell

- A collapsible 228 px sidebar with three groups: Workspace, Calculator data,
  System. Counts are live badges.
- A 56 px topbar with breadcrumb, search/command trigger, theme toggle, quick
  backup and the connection pill.
- Below 960 px the sidebar becomes a drawer and a five-item bottom nav takes over
  (Overview, Apps, Studio, Files, More).
- One command palette (`⌘K` / `/`) indexes pages, apps, actions and settings.

**Why:** the legacy app used wide panels stacked vertically; every destination
looked like the same page and the device disappeared once you scrolled. A fixed
rail plus persistent link status gives orientation without adding a second
toolbar.

## Overview

- A demo banner when the snapshot is synthetic, with a single "connect hardware"
  escape hatch.
- A hero card containing the current device summary, four headline metrics and
  two primary actions (Browse apps, Device panel).
- A "link status" card with firmware, build, last backup and a refresh action.
- Four compact KPI tiles, a continue-working list and a live protocol activity
  feed.

**Why:** the old landing page was a grid of equal-weight cards. The new page
answers "is it connected?", "what is on it?" and "what do I do next?" in that
order, with one obvious primary action.

## Applications

- Search, filter chips (All/System/User/Python/PPL), sort and grid/list toggle
  live in one sticky toolbar.
- Cards carry icon, name, base app, size, note and file count; a per-card menu
  offers open/export/send/delete-draft.
- Clicking a card opens a right-hand detail sheet with Files and Details tabs,
  plus a sticky action footer (Open in Studio, Send, more).

**Why:** the legacy app list navigated away for every action. A detail sheet
preserves the shelf's scroll position and lets users move between apps quickly.

## Studio

Three panes, full-bleed under the topbar:

```
explorer (files, app note, new file) | CodeMirror tabs | inspector (file/app/note)
```

- Tabs track open files; dirty files show a dot and the header shows an unsaved
  count.
- The inspector explains size, kind, line count, state and the 0xF7 transfer
  semantics instead of hiding protocol detail.
- The status bar carries language, cursor, encoding, indentation, wrap and sync
  state.
- `⌘S` sends the whole app. Drafts are local until then; discard restores the
  backup.

**Why:** the old editor had a file list and an editor but no mental model for
"what is on disk vs. what is in my browser". Making the send boundary explicit
(dirty → synced) is the safety feature.

On tablets the explorer becomes a slide-over; on phones the layout is editor
first, with the file list and inspector as sheets.

## Files

A summary strip (indexed, payload, compressed, app files) over two tabs: the raw
device index and app-owned files. Search, type filter and copy-name actions are
always visible; app files link straight into the Studio.

**Why:** this is the audit view. It should feel like a file manager, not a card
gallery, and it should answer "where did this byte come from?".

## Variables

Searchable cards grouped by type, with monospace values and a settings snapshot
below. Real/complex/list/matrix are visually distinct; the demo shows the
intended presentation because full variable decoding is still experimental.

## Notes

A master/detail split: searchable note list on the left, monospace editor on the
right, dirty state in the header and footer. Writing notes back to the device is
explicitly labelled as roadmap; exporting a note always works.

## Console

The protocol stream is a first-class screen:

- Level filters (All/TX/RX/Warnings/Errors), text search, pause/resume and
  retained-count.
- Each row expands into a hex dump with offset/ASCII columns.
- Live/paused indicator, frame counters and export to a log file.

**Why:** when a hardware handshake fails, the useful artifact is the frame log.
Keeping it one click from the device drawer turns debugging into a feature.

## Settings

Grouped sections rather than a wall of toggles: Appearance, Studio, Calculator
link, Local data, About, Device maintenance. Theme previews, accent swatches and
density are visible rather than hidden in a select. Every destructive action has
a confirmation and a clear scope ("nothing is deleted from the calculator").

## Future layouts

- **Emulator tab:** a fourth Studio pane (editor | screen | inspector) fed by a
  WASM core behind the existing `Transport` interface.
- **App sharing:** a static-friendly catalogue that exports/imports `.hpapp`
  bundles, with the same detail sheet.
- **Diff view:** compare two snapshots in the Files tab and export a patch.
- **Split editor:** side-by-side Python/PPL tabs for larger apps.
