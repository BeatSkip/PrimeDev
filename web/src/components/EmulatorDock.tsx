import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Cable, Cpu, Unplug, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cx } from '@/lib/format';
import { useStore } from '@/store/useStore';
import {
  emulatorFrameLoaded,
  emulatorFrameSrc,
  emulatorLinkable,
  emulatorUrl,
  onEmulatorReady,
  postEmulatorTheme,
  registerEmulatorFrame,
} from '@/lib/hp/emulator';

const DEFAULT_WIDTH = 400;
const MIN_WIDTH = 320;
const MAX_WIDTH = 620;
const WIDTH_KEY = 'primedev:emulator-width';

function viewportMax() {
  const half = typeof window === 'undefined' ? MAX_WIDTH : Math.floor(window.innerWidth / 2);
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, half));
}

function clampWidth(value: number) {
  return Math.min(viewportMax(), Math.max(MIN_WIDTH, value));
}

function storedWidth() {
  if (typeof window === 'undefined') return DEFAULT_WIDTH;
  const value = Number(window.localStorage.getItem(WIDTH_KEY));
  return Number.isFinite(value) && value > 0 ? clampWidth(value) : DEFAULT_WIDTH;
}

function pageTheme(): 'dark' | 'light' {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** The page's theme, as App.tsx sets it on the root element. */
function usePageTheme(): 'dark' | 'light' {
  const [theme, setTheme] = useState(pageTheme);
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(pageTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

export function EmulatorDock({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [width, setWidth] = useState(storedWidth);
  const widthRef = useRef(width);
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  const theme = usePageTheme();
  // The calculator starts when the panel first opens and keeps running after.
  const [src, setSrc] = useState<string | undefined>(undefined);
  const [running, setRunning] = useState(false);
  const connection = useStore((s) => s.connection);
  const connectEmulator = useStore((s) => s.connectEmulator);
  const disconnect = useStore((s) => s.disconnect);
  const linkable = emulatorLinkable();
  const plugged = connection.mode === 'emulator' && connection.state !== 'disconnected' && connection.state !== 'error';
  const linked = plugged && (connection.state === 'connected' || connection.state === 'backup');

  useEffect(() => () => document.body.classList.remove('is-resizing-emulator'), []);
  useEffect(() => {
    if (open && !src) setSrc(emulatorFrameSrc(pageTheme()));
  }, [open, src]);
  useEffect(() => onEmulatorReady(setRunning), []);
  useEffect(() => postEmulatorTheme(theme), [theme]);
  useEffect(() => () => registerEmulatorFrame(null), []);

  const status = !emulatorUrl
    ? 'Emulator placeholder'
    : linked
      ? 'WASM emulator · USB connected'
      : plugged
        ? 'WASM emulator · connecting…'
        : running
          ? 'WASM emulator · running'
          : 'WASM emulator · starting…';

  const finishDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    document.body.classList.remove('is-resizing-emulator');
    window.localStorage.setItem(WIDTH_KEY, String(widthRef.current));
  };

  const onResizeKey = (event: ReactKeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.shiftKey ? 40 : 16;
    setWidth((current) => {
      const next = clampWidth(current + (event.key === 'ArrowLeft' ? step : -step));
      widthRef.current = next;
      window.localStorage.setItem(WIDTH_KEY, String(next));
      return next;
    });
  };

  return (
    <div
      className={cx('emulator-shell', open && 'is-open')}
      style={{ '--dock-w': `${width}px` } as CSSProperties}
      aria-hidden={!open}
      inert={!open}
    >
      <aside className="emulator-dock" aria-label="HP Prime emulator">
        <div
          className="emulator-resize"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize emulator panel"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={width}
          tabIndex={0}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { startX: event.clientX, startWidth: width };
            document.body.classList.add('is-resizing-emulator');
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const next = clampWidth(drag.current.startWidth + drag.current.startX - event.clientX);
            widthRef.current = next;
            setWidth(next);
          }}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onDoubleClick={() => {
            widthRef.current = DEFAULT_WIDTH;
            setWidth(DEFAULT_WIDTH);
            window.localStorage.setItem(WIDTH_KEY, String(DEFAULT_WIDTH));
          }}
          onKeyDown={onResizeKey}
        />

        <header className="emulator-head">
          <span className={cx('emulator-dot', running ? 'is-ready' : 'is-pending', linked && 'is-linked')} />
          <div className="min-w-0 flex-1">
            <div className="emulator-title">HP Prime</div>
            <div className="emulator-sub" aria-live="polite">{status}</div>
          </div>
          {emulatorUrl && linkable ? (
            plugged ? (
              <Button variant="ghost" size="sm" onClick={() => void disconnect()} title="Unplug the virtual USB cable">
                <Unplug size={14} /> Disconnect
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void connectEmulator()}
                title="Plug the emulator into PrimeDev like a calculator on USB"
              >
                <Cable size={14} /> Connect
              </Button>
            )
          ) : null}
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close emulator panel">
            <X size={16} />
          </Button>
        </header>

        <div className={cx('emulator-stage', emulatorUrl && 'has-frame')}>
          {emulatorUrl ? (
            src ? (
              <iframe
                ref={registerEmulatorFrame}
                className="emulator-frame"
                src={src}
                title="HP Prime emulator"
                allow="gamepad; fullscreen"
                onLoad={emulatorFrameLoaded}
              />
            ) : null
          ) : (
            <div className="emulator-placeholder">
              <div className="emulator-screen" aria-hidden>
                <Cpu size={24} />
                <div className="emulator-screen-title">HP Prime</div>
                <div className="emulator-screen-sub">WASM</div>
              </div>
              <div className="emulator-placeholder-kicker">Emulator placeholder</div>
              <p className="emulator-placeholder-note">
                Set VITE_EMULATOR_URL, or run npm run emulator:sync, to show the WASM emulator here.
              </p>
              <span className="emulator-placeholder-tag">Build slot reserved</span>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
