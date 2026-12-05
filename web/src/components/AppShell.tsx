import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  Download,
  Menu as MenuIcon,
  Moon,
  PanelLeft,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { NAV_ITEMS, pageTitle } from '@/navigation';
import { useStore } from '@/store/useStore';
import { useInstallPrompt } from '@/lib/pwa';
import { connectionLabel, connectionTone, deviceName } from '@/lib/status';
import { asset, cx, formatBytes, timeAgo } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const sectionLabels = { workspace: 'Workspace', data: 'Calculator data', system: 'System' } as const;

function TipButton({
  label,
  children,
  onClick,
  disabled,
  className,
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            className={className}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('primedev:sidebar') === 'collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const connection = useStore((s) => s.connection);
  const snapshot = useStore((s) => s.snapshot);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setPaletteOpen = useStore((s) => s.setPaletteOpen);
  const setDeviceOpen = useStore((s) => s.setDeviceOpen);
  const requestBackup = useStore((s) => s.requestBackup);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const setInstallOpen = useStore((s) => s.setInstallOpen);
  const { canInstall } = useInstallPrompt();

  const isIde = location.pathname.startsWith('/ide');
  const counts = {
    apps: snapshot?.apps.length ?? 0,
    notes: snapshot?.notes.length ?? 0,
    files: snapshot?.fileCount ?? 0,
    programs: snapshot?.programs.length ?? 0,
  };

  useEffect(() => setMobileOpen(false), [location.pathname]);

  useEffect(() => {
    localStorage.setItem('primedev:sidebar', collapsed ? 'collapsed' : 'expanded');
  }, [collapsed]);

  useEffect(() => {
    const toggle = () => setCollapsed((value) => !value);
    window.addEventListener('prime:toggle-sidebar', toggle);
    return () => window.removeEventListener('prime:toggle-sidebar', toggle);
  }, []);

  const resolvedTheme = settings.theme === 'system'
    ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : settings.theme;

  const toggleTheme = () => updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });

  const navSections = (['workspace', 'data', 'system'] as const).map((section) => ({
    section,
    items: NAV_ITEMS.filter((item) => item.section === section),
  }));

  return (
    <div className={cx('app-shell', collapsed && 'collapsed', mobileOpen && 'mobile-nav-open')}>
      <aside className="sidebar">
        <div className="sidebar-top">
          <Link to="/" className="brand" aria-label="PrimeDev home">
            <img className="brand-mark" src={asset('favicon.svg')} alt="" width={30} height={30} />
            <span className="brand-copy inline">
              <span className="brand-name">PrimeDev</span>
              <span className="brand-ver">2.0</span>
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            className="sidebar-close ml-auto"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </Button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary">
          {navSections.map(({ section, items }) => (
            <div key={section}>
              <div className="nav-section">{sectionLabels[section]}</div>
              {items.map((item) => {
                const Icon = item.icon;
                const count = item.countKey ? counts[item.countKey] : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => cx('nav-item', isActive && 'active')}
                    onClick={() => setMobileOpen(false)}
                    title={item.label}
                  >
                    <Icon size={16} strokeWidth={1.9} />
                    <span className="nav-label">{item.label}</span>
                    {item.countKey && count > 0 ? <span className="nav-count">{count}</span> : null}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="device-mini">
            <div className="device-mini-top">
              <span className={cx('status-dot', connectionTone(connection))} />
              <span>{connectionLabel(connection)}</span>
              {connection.mode === 'demo' ? (
                <Badge variant="warning" className="ml-auto h-[17px] px-1.5 text-[8.5px] tracking-wide">DEMO</Badge>
              ) : null}
            </div>
            <div className="device-mini-name">{deviceName(connection)}</div>
            {connection.state === 'backup' && connection.progress ? (
              <div className="device-mini-bar">
                <div className="progress">
                  <span style={{ width: `${Math.min(100, connection.progress.files * 2.4)}%` }} />
                </div>
                <div className="device-mini-name mt-1.5">
                  {connection.progress.files} files · {formatBytes(connection.progress.bytes)}
                </div>
              </div>
            ) : (
              <div className="device-mini-name mt-0.5">
                {snapshot ? `Backup ${timeAgo(snapshot.receivedAt)}` : 'No backup yet'}
              </div>
            )}
            <div className="device-mini-actions">
              {connection.state === 'disconnected' || connection.state === 'error' ? (
                <Button size="sm" className="flex-1" onClick={() => setConnectOpen(true)}>
                  Connect
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => void requestBackup()}
                  disabled={connection.state === 'backup'}
                >
                  <RefreshCw size={12} className={connection.state === 'backup' ? 'spin' : undefined} />
                  Backup
                </Button>
              )}
              <TipButton label="Open device panel" onClick={() => setDeviceOpen(true)}>
                <Calculator size={14} />
              </TipButton>
            </div>
          </div>
          {canInstall ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 w-full justify-start gap-2.5 px-2.5 text-xs font-medium text-muted-foreground"
              onClick={() => setInstallOpen(true)}
            >
              <Download size={15} />
              <span className="nav-label">Install app</span>
            </Button>
          ) : null}
        </div>
        <button
          className="sidebar-collapse"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
          {collapsed ? '' : 'Collapse sidebar'}
        </button>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <Button
            variant="ghost"
            size="icon-sm"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <MenuIcon size={18} />
          </Button>
          <div className="topbar-title">
            <span className="topbar-crumb">Workspace</span>
            <span className="topbar-crumb-sep">/</span>
            <h2>{pageTitle(location.pathname)}</h2>
          </div>
          <div className="topbar-spacer" />
          <Button
            variant="outline"
            className="search-trigger h-8 gap-2 px-2.5 text-xs font-normal text-muted-foreground"
            onClick={() => setPaletteOpen(true)}
          >
            <Search size={14} />
            <span className="flex-1 text-left">Search or jump to…</span>
            <span className="search-kbd">⌘K</span>
          </Button>
          <div className="topbar-actions">
            <TipButton label={resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={toggleTheme}>
              {resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </TipButton>
            <TipButton
              label="Refresh backup"
              onClick={() => void requestBackup()}
              disabled={connection.state === 'disconnected' || connection.state === 'error' || connection.state === 'backup'}
            >
              <RefreshCw size={16} className={connection.state === 'backup' ? 'spin' : undefined} />
            </TipButton>
            <div className="topbar-divider" />
            <Button
              variant="outline"
              className="conn-pill h-8 rounded-full px-2.5 text-[11px] font-medium"
              onClick={() => setDeviceOpen(true)}
              aria-label="Open device panel"
            >
              <span className={cx('status-dot', connectionTone(connection))} />
              <span className="conn-label">
                {connection.state === 'connected' ? (
                  <>
                    <strong>{connection.mode === 'demo' ? 'Demo' : 'Prime'}</strong> {connection.info?.version ?? ''}
                  </>
                ) : (
                  connectionLabel(connection)
                )}
              </span>
              <Calculator size={14} className="opacity-60" />
            </Button>
            {canInstall ? (
              <TipButton label="Install PrimeDev" onClick={() => setInstallOpen(true)}>
                <Download size={16} />
              </TipButton>
            ) : null}
          </div>
        </header>

        <div className={cx('page-scroll', isIde && 'no-scroll')}>{children}</div>

        <nav className="mobile-nav" aria-label="Mobile navigation">
          {NAV_ITEMS.filter((item) => ['/', '/apps', '/ide', '/files'].includes(item.to)).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cx(isActive && 'active')}>
                <Icon size={19} />
                <span>{item.label === 'Applications' ? 'Apps' : item.label}</span>
              </NavLink>
            );
          })}
          <button onClick={() => setMobileOpen(true)}>
            <PanelLeft size={19} />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
