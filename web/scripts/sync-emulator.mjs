// Copy the WasmPrime web build into public/emulator, so the dock can run the
// emulator from PrimeDev's own origin (it must, to plug into its USB port).
//
//   npm run emulator:sync                 from ../../WasmPrime
//   WASMPRIME_DIR=/path npm run emulator:sync
//
// Build the emulator first (in WasmPrime: bash tools/build-web.sh).
import { cpSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(web, process.env.WASMPRIME_DIR || '../../WasmPrime');
const target = join(web, 'public', 'emulator');

// What web/index.html needs, and the firmware it loads from ../firmware.
const files = [
  'web/index.html',
  'web/calculator.js',
  'web/calculator-runtime.js',
  'web/machine.js',
  'web/disasm.js',
  'web/embed.js',
  'web/prime_wasm.wasm',
  'web/disk.bin',
  'web/assets',
  'firmware/armfir-2025-15270.elf',
];

const missing = files.filter((file) => !existsSync(join(source, file)));
if (missing.length) {
  console.error(`WasmPrime at ${source} lacks: ${missing.join(', ')}`);
  console.error('Set WASMPRIME_DIR, and build the emulator first (bash tools/build-web.sh).');
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
let bytes = 0;
for (const file of files) {
  const to = join(target, file);
  mkdirSync(dirname(to), { recursive: true });
  cpSync(join(source, file), to, { recursive: true });
  const stat = statSync(to);
  if (stat.isFile()) bytes += stat.size;
}
console.log(`Emulator copied to public/emulator (${(bytes / 1e6).toFixed(1)} MB). The dock uses emulator/web/index.html.`);
