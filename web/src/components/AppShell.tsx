import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Calculator,
  CircleHelp,
  Download,
  Menu as MenuIcon,
  Monitor,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { MOBILE_NAV_ITEMS, NAV_ITEMS, SECONDARY_NAV_ITEMS } from '@/navigation';
import { useStore } from '@/store/useStore';
import { EmulatorDock } from '@/components/EmulatorDock';
import { useInstallPrompt } from '@/lib/pwa';
import { connectionLabel, connectionTone } from '@/lib/status';
import { asset, cx } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

function IconLink({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="topnav-icon" asChild>
          <Link to={to} aria-label={label}>{children}</Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const connection = useStore((s) => s.connection);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const setInstallOpen = useStore((s) => s.setInstallOpen);
  const emulatorOpen = useStore((s) => s.emulatorOpen);
  const setEmulatorOpen = useStore((s) => s.setEmulatorOpen);
  const { canInstall } = useInstallPrompt();

  const isIde = location.pathname.startsWith('/ide');
  const resolvedTheme = settings.theme === 'system'
    ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : settings.theme;
  const toggleTheme = () => updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  const connected = connection.state === 'connected' || connection.state === 'backup';

  useEffect(() => setMoreOpen(false), [location.pathname]);

  const secondaryActive = SECONDARY_NAV_ITEMS.some((item) => location.pathname.startsWith(item.to));

  return (
    <div className="app-frame">
      <header className="topnav">
        <Link to="/apps" className="topnav-brand" aria-label="PrimeDev home">
          <img src={asset('favicon.svg')} alt="" width={24} height={24} />
          <span>PrimeDev</span>
        </Link>

        <nav className="topnav-links" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cx('topnav-link', isActive && 'active')}
              >
                <Icon size={14} strokeWidth={1.9} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="topnav-actions">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className={cx('topnav-icon emulator-toggle', emulatorOpen && 'is-active')}
                onClick={() => setEmulatorOpen(!emulatorOpen)}
                aria-label="Calculator emulator"
                aria-pressed={emulatorOpen}
              >
                <Monitor size={15} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Calculator emulator</TooltipContent>
          </Tooltip>
          <Button
            variant="outline"
            className="conn-pill h-8 rounded-full px-2.5 text-[11px] font-medium"
            onClick={() => setConnectOpen(true)}
            aria-label="Calculator connection"
          >
            <span className={cx('status-dot', connectionTone(connection))} />
            <span className="conn-label">
              {connected ? (connection.mode === 'demo' ? 'Demo' : 'Connected') : connectionLabel(connection)}
            </span>
            <Calculator size={13} className="opacity-60" />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="topnav-icon" onClick={toggleTheme} aria-label="Toggle theme">
                {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}</TooltipContent>
          </Tooltip>
          <IconLink to="/help" label="Help"><CircleHelp size={15} /></IconLink>
          <IconLink to="/settings" label="Settings"><Settings size={15} /></IconLink>
          <Button
            variant="ghost"
            size="icon-sm"
            className="mobile-more-btn"
            onClick={() => setMoreOpen(true)}
            aria-label="More"
          >
            <MenuIcon size={17} />
          </Button>
        </div>
      </header>

      <div className="workspace">
        <div className={cx('page-scroll', isIde && 'no-scroll')}>{children}</div>
        <EmulatorDock open={emulatorOpen} onClose={() => setEmulatorOpen(false)} />
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cx(isActive && 'active')}>
              <Icon size={19} />
              <span>{item.shortLabel ?? item.label}</span>
            </NavLink>
          );
        })}
        <button onClick={() => setMoreOpen(true)} className={cx(secondaryActive && 'active')}>
          <MenuIcon size={19} />
          <span>More</span>
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="right" className="w-[280px] gap-0 p-0">
          <SheetHeader className="border-b border-border px-4 py-3.5">
            <SheetTitle className="text-sm">More</SheetTitle>
          </SheetHeader>
          <SheetBody className="p-2">
            {SECONDARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => cx('more-link', isActive && 'active')}
                  onClick={() => setMoreOpen(false)}
                >
                  <Icon size={15} />
                  {item.label}
                </NavLink>
              );
            })}
            <button
              className="more-link"
              onClick={() => { setMoreOpen(false); setEmulatorOpen(true); }}
            >
              <Monitor size={15} />
              Calculator emulator
            </button>
            <div className="my-2 h-px bg-border" />
            <button className="more-link" onClick={toggleTheme}>
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              {resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            {canInstall ? (
              <button
                className="more-link"
                onClick={() => { setMoreOpen(false); setInstallOpen(true); }}
              >
                <Download size={15} /> Install app
              </button>
            ) : null}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}
