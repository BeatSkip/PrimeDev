import { Suspense, lazy, useEffect } from 'react';
import {
  HashRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { Compass, LifeBuoy } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ConnectDialog } from '@/components/ConnectDialog';
import { InstallDialog } from '@/components/InstallDialog';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/EmptyState';
import { AppsPage } from '@/pages/AppsPage';
import { FilesPage } from '@/pages/FilesPage';
import { VariablesPage } from '@/pages/VariablesPage';
import { NotesPage } from '@/pages/NotesPage';
import { ConsolePage } from '@/pages/ConsolePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { HelpPage } from '@/pages/HelpPage';
import { useStore } from '@/store/useStore';
import { initInstallPrompt } from '@/lib/pwa';

const IdePage = lazy(() => import('@/pages/IdePage').then((module) => ({ default: module.IdePage })));

function Layout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

function ThemeSync() {
  const settings = useStore((state) => state.settings);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: light)');

    const apply = () => {
      const resolved = settings.theme === 'system' ? (media.matches ? 'light' : 'dark') : settings.theme;
      root.dataset.theme = resolved;
      root.dataset.accent = settings.accent;
      root.dataset.density = settings.density;
      root.dataset.reduceMotion = String(settings.reduceMotion);
      root.style.setProperty('--editor-font-size', `${settings.editorFontSize}px`);
      root.classList.toggle('dark', resolved === 'dark');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#070b11' : '#f2f6fb');
    };

    apply();
    if (settings.theme !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings]);

  return null;
}

function RouteEffects() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const setConnectOpen = useStore((state) => state.setConnectOpen);

  useEffect(() => {
    const scroll = document.querySelector('.page-scroll');
    if (scroll) scroll.scrollTop = 0;
  }, [location.pathname]);

  useEffect(() => {
    if (params.get('connect') !== '1') return;
    setConnectOpen(true);
    const next = new URLSearchParams(params);
    next.delete('connect');
    setParams(next, { replace: true });
  }, [params, setParams, setConnectOpen]);

  return null;
}

function GlobalShortcuts() {
  const navigate = useNavigate();
  const emulatorOpen = useStore((state) => state.emulatorOpen);
  const setEmulatorOpen = useStore((state) => state.setEmulatorOpen);

  useEffect(() => {
    let armed = false;
    let timer = 0;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) return;

      if (event.key === '?' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        navigate('/help');
        return;
      }
      if (event.key.toLowerCase() === 'g' && !event.metaKey && !event.ctrlKey) {
        armed = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => { armed = false; }, 900);
        return;
      }
      if (!armed) return;
      if (event.key.toLowerCase() === 'e') {
        event.preventDefault();
        setEmulatorOpen(!emulatorOpen);
        armed = false;
        return;
      }
      const routes: Record<string, string> = { a: '/apps', i: '/ide', f: '/files', n: '/notes', c: '/console', v: '/vars' };
      const to = routes[event.key.toLowerCase()];
      armed = false;
      if (to) {
        event.preventDefault();
        navigate(to);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [navigate, emulatorOpen, setEmulatorOpen]);

  return null;
}

function NotFoundPage() {
  return (
    <div className="page">
      <Card className="mx-auto mt-6 max-w-xl p-0">
        <EmptyState
          icon={<Compass size={22} />}
          title="That page is not part of the workspace"
          text="The address may be from the old Blazor build. Pick a destination below and the shell will keep your session."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild><a href="#/apps"><Compass size={13} /> Apps</a></Button>
              <Button variant="ghost" asChild><a href="#/help"><LifeBuoy size={13} /> Help</a></Button>
            </div>
          }
        />
      </Card>
    </div>
  );
}

function RouteFallback() {
  return (
    <div className="grid h-full place-items-center p-10">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="size-4 animate-spin rounded-full border-2 border-border border-t-brand" />
        Loading studio…
      </div>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    initInstallPrompt();
    void useStore.getState().bootstrap();
  }, []);

  return (
    <TooltipProvider delayDuration={220}>
      <ThemeSync />
      <HashRouter>
        <RouteEffects />
        <GlobalShortcuts />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/apps" replace />} />
              <Route path="/apps" element={<AppsPage />} />
              <Route path="/apps/:appName" element={<Navigate to="/apps" replace />} />
              <Route path="/ide" element={<IdePage />} />
              <Route path="/files" element={<FilesPage />} />
              <Route path="/vars" element={<VariablesPage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/console" element={<ConsolePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
        <ConnectDialog />
        <InstallDialog />
      </HashRouter>
      <Toaster />
    </TooltipProvider>
  );
}
