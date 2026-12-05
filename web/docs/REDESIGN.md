# Redesign notes

PrimeDev keeps the parts of the 2022 Blazor prototype that worked — the app
shelf, the direct link to the calculator, the PPL/Python editor — and removes
the layers that grew around them. The current UI is intentionally quiet: one
tab bar, one shelf, one editor.

## Shell

A single top bar mirrors the original calculator tabs:

`PrimeDev | Apps · Studio · Files · Notes · Vars · Console`

- The connection pill and theme/help/settings icons sit on the right.
- Below 900 px the tabs move to a five-item bottom bar; a More sheet holds
  Variables, Console, Settings and Help.
- There is no sidebar, no page breadcrumb, no search palette and no dashboard.
  Apps is the home screen.

**Why:** the previous shell stacked a grouped sidebar, a toolbar with six
controls and a device drawer. None of it helped the common task — find an app,
open it, edit a file, send it back.

## Apps

The shelf follows the original `PrimePanelApps` idea:

- Every app is an icon tile with its name underneath.
- Tapping a tile expands it **in place**; tapping again closes it.
- Exactly one tile is open at a time.
- The expanded tile shows the app note and two actions: **Studio** and
  **Tools**. Tools contains Python IDE, PPL IDE, Parameters, Files, Export and
  Send. Unsaved work is a small dot, not a badge wall.

Search and Refresh are the only controls above the grid. There is no detail
sheet, filter row, sort menu or grid/list switch.

## Studio

Two panes: a file list and a CodeMirror editor.

- Tabs track open files; dirty files show a dot.
- The header contains the app identity, **Send**, and a menu for discard, new
  file, download, export and delete.
- The status bar is language, file, cursor position and sync state.
- `⌘S` / `Ctrl+S` sends the whole app. Drafts stay local until then.
- On phones the file list becomes a slide-over and the editor fills the screen.

The old three-pane inspector was removed. File size, line count and protocol
detail were reference material, not actions, and they crowded the editor.

## Emulator dock

The monitor button in the top bar opens the HP Prime G2 panel on the right:

- Desktop and tablet: a 320–620 px dock beside the page (capped at half the
  viewport), resizable by its left edge. Double-click or arrow keys reset/adjust
  the width; the width is remembered. The page stays fully interactive.
- Phone: a full-height slide-over from the right (there is no room for two
  usable panes); the app keeps its state underneath, and closing returns to it.
- The core is still in development, so the stage currently renders a clearly
  labelled placeholder rather than a fake calculator.
- `VITE_EMULATOR_URL` mounts an external WASM build in the same panel. The host
  only owns layout and lifecycle; the emulator owns its canvas and input.

## Files

A plain index with two tabs (device files, app files), search and a type filter.
Copy-name and Studio links live on the rows. The KPI strip and duplicate export
buttons were removed; the backup itself is exported from Settings.

## Variables

Searchable, type-tagged cards and a filter row. Scalar values no longer repeat
"decoded from backup" under every card. The calculator settings snapshot is a
collapsed `details` disclosure instead of a second page section.

## Notes

A master/detail split: searchable list, monospace editor, local drafts. Export
stays in the header; writes back to the calculator are still roadmap.

## Console

The protocol stream stays dense on purpose — it is a diagnostic view, not the
main workspace. Filters, search, pause and hex expansion are unchanged.

## Settings

Grouped sections for appearance, studio, calculator link, local data and about.
Install, backup export, reset and device maintenance live here so they do not
compete with daily work in the tab bar.

## Deliberately removed

- Dashboard/Overview screen and its KPI grid.
- Command palette (`⌘K`), sidebar collapse, breadcrumbs, refresh/theme/install
  icon cluster in the top bar.
- Right-hand app detail sheet with Files/Details tabs.
- Studio inspector pane.
- Duplicate counts, "shown" badges and automatic success toasts after backup.

Keyboard shortcuts: `g` then `a/i/f/n/c/v` opens Apps, Studio, Files, Notes,
Console or Vars; `?` opens Help.
