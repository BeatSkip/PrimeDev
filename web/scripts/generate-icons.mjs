/**
 * Renders the PWA raster icons from public/favicon.svg.
 * Run `npm run icons` after changing the mark.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'public/favicon.svg'));
const outDir = join(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const render = (size) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();

const write = (path, buffer) => {
  writeFileSync(path, buffer);
  console.log('wrote', path.replace(root + '/', ''));
};

write(join(outDir, 'icon-512.png'), render(512));
write(join(outDir, 'icon-192.png'), render(192));

// Maskable icons need the mark inside the central 80% safe zone.
const maskable = new Resvg(svg, {
  fitTo: { mode: 'width', value: 410 },
  background: '#070b11',
}).render().asPng();
// Pad to 512 via a tiny SVG wrapper.
const pad = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#070b11"/><image x="51" y="51" width="410" height="410" href="data:image/png;base64,${inner.toString('base64')}"/></svg>`;
const maskable512 = new Resvg(pad(maskable), { fitTo: { mode: 'width', value: 512 } }).render().asPng();
write(join(outDir, 'icon-maskable-512.png'), maskable512);
write(join(outDir, 'icon-maskable-192.png'), render(192));

const apple = new Resvg(svg, {
  fitTo: { mode: 'width', value: 180 },
  background: '#0a1422',
}).render().asPng();
write(join(root, 'public/apple-touch-icon.png'), apple);

try {
  execFileSync('convert', [
    join(outDir, 'icon-192.png'),
    '-define', 'icon:auto-resize=32,16',
    join(root, 'public/favicon.ico'),
  ]);
  console.log('wrote public/favicon.ico');
} catch {
  console.log('ImageMagick not found — skipping favicon.ico (SVG favicon is still used).');
}
