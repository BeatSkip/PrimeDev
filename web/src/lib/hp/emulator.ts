import type { Transport } from './protocol';
import { REPORT_SIZE } from './protocol';

/**
 * The link to the WasmPrime emulator in the dock's frame. The frame runs the
 * calculator page with `?embed`; it says `prime-ready` once the calculator
 * runs, and plugs a USB cable in when it gets `prime-usb` with a MessagePort.
 * The emulator only serves pages of its own origin.
 */

/** Where the emulator page is, if this build has one. */
export const emulatorUrl = (import.meta.env.VITE_EMULATOR_URL as string | undefined) || undefined;

/** The emulator page for the frame, compact and in the given theme. */
export function emulatorFrameSrc(theme: 'dark' | 'light'): string | undefined {
  if (!emulatorUrl) return undefined;
  const url = new URL(emulatorUrl, window.location.href);
  url.searchParams.set('embed', '');
  url.searchParams.set('theme', theme);
  return url.href;
}

/** The emulator can take a USB cable only when it shares this page's origin. */
export function emulatorLinkable(): boolean {
  if (!emulatorUrl) return false;
  return new URL(emulatorUrl, window.location.href).origin === window.location.origin;
}

let frame: HTMLIFrameElement | null = null;
let ready = false;
const waiters = new Set<() => void>();
const readyListeners = new Set<(ready: boolean) => void>();

function setReady(value: boolean) {
  if (ready === value) return;
  ready = value;
  readyListeners.forEach((listener) => listener(value));
  if (value) {
    waiters.forEach((wake) => wake());
    waiters.clear();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('message', (event) => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== window.location.origin) return;
    if ((event.data as { type?: string } | null)?.type === 'prime-ready') setReady(true);
  });
}

/** The dock tells where its frame is (null when it goes away). */
export function registerEmulatorFrame(element: HTMLIFrameElement | null): void {
  if (frame === element) return;
  frame = element;
  setReady(false);
  // A frame that already runs answers this with prime-ready.
  frame?.contentWindow?.postMessage({ type: 'prime-hello' }, window.location.origin);
}

/** The frame (re)loaded: its calculator has not said it runs yet. */
export function emulatorFrameLoaded(): void {
  setReady(false);
  frame?.contentWindow?.postMessage({ type: 'prime-hello' }, window.location.origin);
}

export function onEmulatorReady(listener: (ready: boolean) => void): () => void {
  readyListeners.add(listener);
  listener(ready);
  return () => readyListeners.delete(listener);
}

export function postEmulatorTheme(theme: 'dark' | 'light'): void {
  frame?.contentWindow?.postMessage({ type: 'prime-theme', theme }, window.location.origin);
}

function waitForEmulator(timeout: number): Promise<Window> {
  return new Promise((resolve, reject) => {
    const done = () => {
      clearTimeout(timer);
      const target = frame?.contentWindow;
      if (target) resolve(target);
      else reject(new Error('The emulator panel is closed.'));
    };
    const timer = setTimeout(() => {
      waiters.delete(done);
      reject(new Error('The emulator did not start. Open the emulator panel and try again.'));
    }, timeout);
    if (ready && frame?.contentWindow) done();
    else waiters.add(done);
  });
}

/** Start-up of the emulator, then of its firmware's USB driver. */
const START_TIMEOUT = 90_000;

/** The emulated calculator on the end of a virtual USB cable. */
export class EmulatorTransport implements Transport {
  readonly kind = 'emulator' as const;
  readonly label = 'HP Prime emulator';
  /** The firmware the emulator runs is a G1's. */
  readonly productId = 0x1541;
  readonly productName = 'HP Prime (emulator)';
  readonly reportSize = REPORT_SIZE.g1;
  readonly framePacing = 0;

  private port: MessagePort | null = null;
  private onData: ((data: Uint8Array) => void) | null = null;
  private onClose: ((reason?: string) => void) | null = null;

  async open(): Promise<void> {
    if (!emulatorLinkable()) {
      throw new Error('The emulator must be served from the same site as PrimeDev to connect to it.');
    }
    const target = await waitForEmulator(START_TIMEOUT);
    const channel = new MessageChannel();
    const port = channel.port1;
    this.port = port;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        settled = true;
        reject(new Error('The emulated calculator did not answer on USB.'));
      }, START_TIMEOUT);
      port.onmessage = ({ data }: MessageEvent) => {
        if (data?.report instanceof Uint8Array) {
          this.onData?.(data.report);
        } else if (data?.ready) {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
        } else if (data && 'closed' in data) {
          this.port = null;
          port.close();
          const reason = String(data.closed ?? 'The emulator ended the connection.');
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(new Error(reason));
          } else {
            this.onClose?.(reason);
          }
        }
      };
      target.postMessage({ type: 'prime-usb' }, window.location.origin, [channel.port2]);
    });
  }

  async close(): Promise<void> {
    const { port } = this;
    this.port = null;
    if (!port) return;
    port.postMessage({ close: true });
    port.close();
  }

  subscribe(onData: (data: Uint8Array) => void, onClose: (reason?: string) => void): () => void {
    this.onData = onData;
    this.onClose = onClose;
    return () => {
      this.onData = null;
      this.onClose = null;
    };
  }

  async send(data: Uint8Array): Promise<void> {
    if (!this.port) throw new Error('The emulator is not connected.');
    for (let offset = 0; offset < data.length; offset += this.reportSize) {
      this.port.postMessage({ report: data.slice(offset, offset + this.reportSize) });
    }
  }
}
