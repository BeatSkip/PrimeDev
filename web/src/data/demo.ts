import { encodeAppDir } from '@/lib/hp/appdir';
import { buildFilePayload, DATA_TYPE } from '@/lib/hp/protocol';
import { encodeUtf8 } from '@/lib/hp/bytes';
import type { CalcInfo, PrimeVariable } from '@/lib/hp/types';

export interface DemoAppDef {
  name: string;
  baseApp: number;
  isSystem: boolean;
  note: string;
  files: Array<{ name: string; text: string }>;
}

const PY_MAIN = `"""Rocket Lab — a tiny ascent simulator for the HP Prime.

Run with the Python app. The plot is drawn with the built-in
graphics functions; the numbers are also printed to the terminal.
"""

import math

# --- vehicle definition ---------------------------------------------------
MOTOR_THRUST = 9.6          # N
MOTOR_BURN = 0.7            # s
MASS_DRY = 0.042            # kg
MASS_PROP = 0.010           # kg
DRAG_CD = 0.62
AREA = 0.0006               # m²
G = 9.80665

def air_density(altitude):
    """Very small exponential atmosphere."""
    return 1.225 * math.exp(-altitude / 8400.0)

def simulate(dt=0.002):
    mass = MASS_DRY + MASS_PROP
    velocity = 0.0
    altitude = 0.0
    t = 0.0
    max_altitude = 0.0
    samples = []

    while t < 20.0:
        thrust = MOTOR_THRUST if t < MOTOR_BURN else 0.0
        drag = 0.5 * air_density(altitude) * DRAG_CD * AREA * velocity * abs(velocity)
        weight = mass * G
        acceleration = (thrust - drag) / mass - G
        velocity += acceleration * dt
        altitude += velocity * dt
        max_altitude = max(max_altitude, altitude)
        if int(t * 500) % 50 == 0:
            samples.append((t, altitude, velocity))
        if altitude < 0 and t > 1.0:
            break
        if t > MOTOR_BURN:
            mass = MASS_DRY
        t += dt

    return {
        "apogee_m": max_altitude,
        "apogee_t": t,
        "samples": samples,
        "burnout_v": samples[0][2] if samples else 0,
    }

def report(result):
    print("Rocket Lab — Estes A8-3")
    print("-" * 30)
    print("Apogee : %5.1f m" % result["apogee_m"])
    print("Flight : %5.2f s" % result["apogee_t"])
    print("Samples: %d" % len(result["samples"]))
    print()
    print("  t/s    h/m     v/ms")
    for t, h, v in result["samples"][:12]:
        print("%5.2f  %6.1f  %6.1f" % (t, h, v))

if __name__ == "__main__":
    report(simulate())
`;

const PHYSICS_PY = `"""Small helpers shared by the Rocket Lab app."""

G = 9.80665

def kinetic_energy(mass, velocity):
    return 0.5 * mass * velocity * velocity

def terminal_velocity(mass, cd, area, rho=1.225):
    import math
    return math.sqrt((2.0 * mass * G) / (rho * cd * area))

def pressure_ratio(altitude):
    """ISA pressure ratio, valid up to ~11 km."""
    if altitude < 0:
        return 1.0
    if altitude > 11000:
        return 0.0
    return (1.0 - 2.25577e-5 * altitude) ** 5.25588
`;

const PIXEL_MAIN = `"""Pixel Painter — draw on the calculator screen with the keypad.

The arrow keys move the cursor, [Enter] plots a pixel and [Esc] quits.
This file is intentionally small so it is easy to adapt.
"""

from hpprime import eval as hp

W, H = 320, 240
PALETTE = [(0, 0, 0), (255, 255, 255), (61, 133, 231), (255, 178, 87)]

x, y = W // 2, H // 2
color = 2

def plot(x, y, rgb):
    hp("PIXON_P(%d,%d,#%02X%02X%02Xh)" % (x, y, rgb[0], rgb[1], rgb[2]))

def clear():
    hp("RECT_P(#000000h)")

def main():
    global x, y, color
    clear()
    hp("TEXTOUT_P('Pixel Painter', 8, 8, 4, #FFFFFFh)")
    for step in range(4000):
        key = int(hp("GETKEY"))
        if key == 0:
            continue
        if key == 30:   # Esc
            break
        if key == 2:    # left
            x = max(0, x - 1)
        elif key == 12: # right
            x = min(W - 1, x + 1)
        elif key == 7:  # up
            y = max(0, y - 1)
        elif key == 14: # down
            y = min(H - 1, y + 1)
        elif key == 50: # Enter
            color = (color + 1) % len(PALETTE)
        else:
            continue
        plot(x, y, PALETTE[color])

if __name__ == "__main__":
    main()
`;

const PIXEL_PALETTE = `"""Palette utilities for Pixel Painter."""

def to_hex(rgb):
    return "#%02X%02X%02Xh" % rgb

def mix(a, b, amount):
    return tuple(
        int(a[i] + (b[i] - a[i]) * amount)
        for i in range(3)
    )

def ramp(start, end, steps):
    return [mix(start, end, i / (steps - 1)) for i in range(steps)]
`;

const PIXEL_README = `# Pixel Painter

A deliberately tiny paint program for the HP Prime Python app.

* Arrow keys move the cursor.
* Enter cycles the colour.
* Esc exits.

Everything is drawn through \`hpprime.eval\`, so it works on a G1
or a G2 without any extra libraries.
`;

const DICE_PPL = `// Dice Lab — explore the distribution of two dice.
// Runs as a PPL program on the HP Prime.
EXPORT DICELAB()
BEGIN
  LOCAL i, a, b, sum;
  LOCAL hist := MAKELIST(0, X, 2, 12);
  LOCAL trials := 20000;

  FOR i FROM 1 TO trials DO
    a := IP(RANDOM * 6) + 1;
    b := IP(RANDOM * 6) + 1;
    sum := a + b;
    hist(sum - 1) := hist(sum - 1) + 1;
  END;

  PRINT("Trials: " + trials);
  FOR i FROM 2 TO 12 DO
    PRINT(i + ": " + hist(i - 1));
  END;

  FREEZE;
END;
`;

const DICE_NOTES = `Dice Lab results

Two fair six-sided dice, 20 000 trials.
The 7 should win about 16.7 % of the time.

Try changing trials to 200 000 for a smoother histogram.
`;

const ORBIT_PPL = `// Orbit — a parametric preview of a two-body system.
EXPORT ORBIT()
BEGIN
  LOCAL t, r, theta;
  LOCAL a := 1.0;
  LOCAL e := 0.6;

  RECT_P(#000000h);
  FOR t FROM 0 TO 6.2832 STEP 0.005 DO
    r := a * (1 - e * e) / (1 + e * COS(t));
    theta := t * 57.29578;
    PIXON_P(160 + IP(r * 90 * COS(theta)),
            120 + IP(r * 90 * SIN(theta)), #3D85E7h);
  END;

  TEXTOUT_P("e = " + e, 12, 12, 4, #FFFFFFh);
  FREEZE;
END;
`;

const MANDELBROT = `// MANDELBROT — the classic, at 320 × 240.
EXPORT MANDELBROT()
BEGIN
  LOCAL x, y, cr, ci, zr, zi, i, n, t;
  RECT_P(#000000h);
  FOR y FROM 0 TO 239 DO
    ci := (y / 240) * 2.4 - 1.2;
    FOR x FROM 0 TO 319 DO
      cr := (x / 320) * 3.2 - 2.1;
      zr := 0; zi := 0; n := 0;
      WHILE n < 48 AND zr * zr + zi * zi < 4 DO
        t := zr * zr - zi * zi + cr;
        zi := 2 * zr * zi + ci;
        zr := t;
        n := n + 1;
      END;
      IF n = 48 THEN
        PIXON_P(x, y, #000000h);
      ELSE
        PIXON_P(x, y, RGB(n * 5, n * 3, 255 - n * 5));
      END;
    END;
  END;
  FREEZE;
END;
`;

const SIEVE = `// SIEVE — prime numbers below N, then show the timing.
EXPORT SIEVE(N)
BEGIN
  LOCAL i, j, count;
  LOCAL flags := MAKELIST(1, X, 0, N);
  flags(0) := 0;
  flags(1) := 0;
  FOR i FROM 2 TO IP(SQRT(N)) DO
    IF flags(i) = 1 THEN
      FOR j FROM i * i TO N STEP i DO
        flags(j) := 0;
      END;
    END;
  END;
  count := ΣLIST(flags);
  PRINT("Primes below " + N + ": " + count);
END;
`;

const BENCH_NOTE = `Bench notes — December 2026

* G2 build 15000 answers the V2 handshake in ~180 ms.
* Backup of 18 system apps + 4 user apps ≈ 2.9 s.
* Python app files are plain UTF-8; no BOM.
* PPL sources use \`.hpprgm\` on the calculator.

TODO: try the USB hub, the G1 should still show the legacy frame.
`;

const PINOUT_NOTE = `Pinout & ports (from the service manual)

USB micro-B at the top edge. The data lines are shared with the
serial console; holding the reset button on the back while plugging
in enters the bootloader.

Do not power the calculator from a USB-C PD supply.
`;

const IDEAS_NOTE = `Ideas for the next firmware-free weekend

1. Stream the screen at 10 fps over V2.
2. Diff two backups and export a patch.
3. A PPL linter that runs entirely in the browser.
4. A shared app shelf backed by a gist (no server).
`;

export const DEMO_APPS: DemoAppDef[] = [
  { name: 'Function', baseApp: 0x00, isSystem: true, note: 'Plot up to ten functions at once.', files: [] },
  { name: 'Advanced Graphing', baseApp: 0x11, isSystem: true, note: 'Implicit inequalities and conic sections.', files: [] },
  {
    name: 'Python',
    baseApp: 0x15,
    isSystem: true,
    note: 'MicroPython shell with access to the hpprime module.',
    files: [{ name: 'main.py', text: PY_MAIN }],
  },
  { name: 'Sequence', baseApp: 0x07, isSystem: true, note: 'Recursive and non-recursive sequences.', files: [] },
  { name: 'Spreadsheet', baseApp: 0x01, isSystem: true, note: 'Ten sheets, statistics and charts.', files: [] },
  { name: 'Statistics 1Var', baseApp: 0x02, isSystem: true, note: 'Histograms, box plots and fits.', files: [] },
  { name: 'Statistics 2Var', baseApp: 0x03, isSystem: true, note: 'Scatter plots and regression.', files: [] },
  { name: 'Geometry', baseApp: 0x0f, isSystem: true, note: 'Interactive synthetic geometry.', files: [] },
  { name: 'Finance', baseApp: 0x08, isSystem: true, note: 'TVM, cash flows and amortisation.', files: [] },
  { name: 'Solve', baseApp: 0x10, isSystem: true, note: 'Numeric equation solving.', files: [] },
  { name: 'Parametric', baseApp: 0x05, isSystem: true, note: 'X(T), Y(T) plots.', files: [] },
  { name: 'Polar', baseApp: 0x06, isSystem: true, note: 'R(θ) plots with tracing.', files: [] },
  { name: 'Inference', baseApp: 0x04, isSystem: true, note: 'Confidence intervals and tests.', files: [] },
  { name: 'Data Streamer', baseApp: 0x0e, isSystem: true, note: 'Collect sensor data over USB.', files: [] },
  { name: 'Triangle Solver', baseApp: 0x0a, isSystem: true, note: 'Solve any triangle.', files: [] },
  { name: 'Linear Solver', baseApp: 0x09, isSystem: true, note: '2×2 and 3×3 systems.', files: [] },
  { name: 'Graph 3D', baseApp: 0x12, isSystem: true, note: 'Surfaces and 3D curves.', files: [] },
  { name: 'Explorer', baseApp: 0x13, isSystem: true, note: 'Explore data interactively.', files: [] },
  {
    name: 'Rocket Lab',
    baseApp: 0x15,
    isSystem: false,
    note: 'Ascent simulator for an Estes A8-3 motor. Includes an atmosphere model and a CSV exporter.',
    files: [
      { name: 'main.py', text: PY_MAIN },
      { name: 'physics.py', text: PHYSICS_PY },
    ],
  },
  {
    name: 'Pixel Painter',
    baseApp: 0x15,
    isSystem: false,
    note: 'A four-colour paint program driven entirely by the keypad.',
    files: [
      { name: 'main.py', text: PIXEL_MAIN },
      { name: 'palette.py', text: PIXEL_PALETTE },
      { name: 'README.md', text: PIXEL_README },
    ],
  },
  {
    name: 'Dice Lab',
    baseApp: 0x00,
    isSystem: false,
    note: 'Monte-Carlo dice histogram with a 20 000 trial default.',
    files: [
      { name: 'DICELAB.hpprgm', text: DICE_PPL },
      { name: 'results.txt', text: DICE_NOTES },
    ],
  },
  {
    name: 'Orbit',
    baseApp: 0x05,
    isSystem: false,
    note: 'Two-body orbit preview with an adjustable eccentricity.',
    files: [{ name: 'ORBIT.hpprgm', text: ORBIT_PPL }],
  },
];

export const DEMO_PROGRAMS = [
  { name: 'MANDELBROT.hpprgm', text: MANDELBROT },
  { name: 'SIEVE.hpprgm', text: SIEVE },
];

export const DEMO_NOTES = [
  { name: 'bench-notes.txt', text: BENCH_NOTE },
  { name: 'pinout.txt', text: PINOUT_NOTE },
  { name: 'ideas.txt', text: IDEAS_NOTE },
];

export const DEMO_SETTINGS: Record<string, string> = {
  'Angle measure': 'Degrees',
  'Number format': 'Standard',
  'Display digits': '12',
  'Complex format': 'a + bi',
  'Entry mode': 'Algebraic',
  'Integer bits': '32',
  'Digit grouping': '123,456.789',
  'Theme': 'Dark',
  'Language': 'English',
  'Font size': 'Medium',
};

export const DEMO_VARIABLES: PrimeVariable[] = [
  { name: 'A', type: 'real', display: '42.5' },
  { name: 'B', type: 'real', display: '-0.03125' },
  { name: 'C', type: 'real', display: '6.02214076e23' },
  { name: 'D', type: 'real', display: '9.80665' },
  { name: 'Z1', type: 'complex', display: '3 + 4i' },
  { name: 'Z2', type: 'complex', display: '-1.5 − 2.25i' },
  { name: 'L1', type: 'list', display: '{ 2, 4, 8, 16, 32, 64 }', size: 6 },
  { name: 'L2', type: 'list', display: '{ 0.5, 1.25, 2.75, 4.5 }', size: 4 },
  { name: 'L5', type: 'list', display: '{ 17, 23, 29, 31, 37 }', size: 5 },
  { name: 'M1', type: 'matrix', display: '[[ 2, -1, 0 ], [ -1, 2, -1 ], [ 0, -1, 2 ]]', size: 9 },
  { name: 'M2', type: 'matrix', display: '[[ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]]', size: 9 },
];

export const DEMO_CALC_INFO: CalcInfo = {
  product: 'HP Prime G2 (demo)',
  serial: 'G2-DEMO-0001',
  version: '2.1.14555',
  build: 15000,
  productId: 0x2441,
};

/** Encode the demo catalogue as the FILE payloads a real backup produces. */
export function demoPayloads(): Uint8Array[] {
  const payloads: Uint8Array[] = [];

  DEMO_APPS.forEach((app, index) => {
    const name = app.isSystem ? `&${app.name}` : app.name;
    const content = encodeAppDir({
      name,
      baseApp: app.baseApp,
      isSystem: app.isSystem,
      note: app.note,
      files: app.files.map((file) => ({ name: file.name, text: file.text })),
    });
    payloads.push(buildFilePayload(DATA_TYPE.APP, name, content));
    // A little padding so the file sizes in the UI look plausible.
    if (index % 5 === 0) payloads.push(buildFilePayload(DATA_TYPE.SETTINGS, 'calc.hpsettings', new Uint8Array(96)));
  });

  DEMO_PROGRAMS.forEach((program) => {
    payloads.push(buildFilePayload(DATA_TYPE.PRGM, program.name, encodeUtf8(program.text)));
  });
  DEMO_NOTES.forEach((note) => {
    payloads.push(buildFilePayload(DATA_TYPE.NOTE, note.name, encodeUtf8(note.text)));
  });
  payloads.push(buildFilePayload(DATA_TYPE.LIST, 'L1', new Uint8Array(48)));
  payloads.push(buildFilePayload(DATA_TYPE.LIST, 'L2', new Uint8Array(36)));
  payloads.push(buildFilePayload(DATA_TYPE.MATRIX, 'M1', new Uint8Array(120)));
  payloads.push(buildFilePayload(DATA_TYPE.REAL, 'A', new Uint8Array(16)));

  return payloads;
}
