import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calculator,
  Camera,
  Download,
  FileJson,
  MonitorSmartphone,
  MoonStar,
  Plug,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { NAV_ITEMS } from '@/navigation';
import { exportBackup } from '@/lib/exporters';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { AppIcon } from '@/components/AppIcon';
import { supportsWebHid } from '@/lib/hp/transport';

export function CommandPalette() {
  const open = useStore((s) => s.paletteOpen);
  const setOpen = useStore((s) => s.setPaletteOpen);
  const navigate = useNavigate();
  const snapshot = useStore((s) => s.snapshot);
  const connection = useStore((s) => s.connection);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const setConnectOpen = useStore((s) => s.setConnectOpen);
  const setDeviceOpen = useStore((s) => s.setDeviceOpen);
  const setInstallOpen = useStore((s) => s.setInstallOpen);
  const startDemo = useStore((s) => s.startDemo);
  const requestBackup = useStore((s) => s.requestBackup);
  const requestScreenshot = useStore((s) => s.requestScreenshot);
  const connectHid = useStore((s) => s.connectHid);

  const run = (action: () => void) => {
    setOpen(false);
    // Let the dialog close before navigating.
    window.setTimeout(action, 30);
  };

  const apps = useMemo(() => snapshot?.apps.slice(0, 40) ?? [], [snapshot]);
  const hasDevice = connection.state === 'connected' || connection.state === 'backup';

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Command palette" description="Search commands, pages and apps">
      <CommandInput placeholder="Search apps, pages or actions…" autoFocus />
      <CommandList>
        <CommandEmpty>No results. Try an app name or "backup".</CommandEmpty>

        <CommandGroup heading="Actions">
          <CommandItem onSelect={() => run(() => setConnectOpen(true))} disabled={!supportsWebHid()}>
            <Plug />
            <span>Connect HP Prime via WebHID</span>
            <CommandShortcut>{supportsWebHid() ? '' : 'unsupported'}</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => run(() => void startDemo())}>
            <Sparkles />
            <span>Explore the demo calculator</span>
          </CommandItem>
          <CommandItem onSelect={() => run(() => void requestBackup())} disabled={!hasDevice}>
            <RefreshCw />
            <span>Refresh calculator backup</span>
          </CommandItem>
          <CommandItem onSelect={() => run(() => void requestScreenshot())} disabled={!hasDevice}>
            <Camera />
            <span>Capture device screen</span>
          </CommandItem>
          <CommandItem onSelect={() => run(() => void connectHid())} disabled={!supportsWebHid()}>
            <MonitorSmartphone />
            <span>Pick another HID device</span>
          </CommandItem>
          <CommandItem onSelect={() => run(() => setDeviceOpen(true))}>
            <Calculator />
            <span>Open device panel</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Workspace">
          <CommandItem onSelect={() => run(() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' }))}>
            <MoonStar />
            <span>Toggle colour theme</span>
          </CommandItem>
          <CommandItem onSelect={() => run(() => setInstallOpen(true))}>
            <Download />
            <span>Install PrimeDev as an app</span>
          </CommandItem>
          <CommandItem
            onSelect={() => run(() => snapshot && exportBackup(snapshot))}
            disabled={!snapshot}
          >
            <FileJson />
            <span>Export backup as JSON</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Go to">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem key={item.to} onSelect={() => run(() => navigate(item.to))}>
                <Icon />
                <span>{item.label}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>

        {apps.length > 0 ? (
          <>
            <CommandSeparator />
            <CommandGroup heading="Applications">
              {apps.map((app) => (
                <CommandItem
                  key={app.name}
                  value={`${app.name} ${app.icon} ${app.isSystem ? 'system' : 'user'} app`}
                  onSelect={() => run(() => navigate(`/apps/${encodeURIComponent(app.name)}`))}
                >
                  <AppIcon icon={app.icon} size="sm" className="!size-5 !rounded-[5px]" />
                  <span>{app.name}</span>
                  <CommandShortcut>{app.files.length} files</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}
