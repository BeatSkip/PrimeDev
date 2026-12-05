import {
  AppWindow,
  Braces,
  Code2,
  FolderOpen,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  StickyNote,
  Terminal,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  section: 'workspace' | 'data' | 'system';
  end?: boolean;
  countKey?: 'apps' | 'notes' | 'files' | 'programs';
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, section: 'workspace', end: true },
  { to: '/apps', label: 'Applications', icon: AppWindow, section: 'workspace', countKey: 'apps' },
  { to: '/ide', label: 'Studio', icon: Code2, section: 'workspace' },
  { to: '/files', label: 'Files', icon: FolderOpen, section: 'data', countKey: 'files' },
  { to: '/vars', label: 'Variables', icon: Braces, section: 'data' },
  { to: '/notes', label: 'Notes', icon: StickyNote, section: 'data', countKey: 'notes' },
  { to: '/console', label: 'Console', icon: Terminal, section: 'data' },
  { to: '/settings', label: 'Settings', icon: Settings, section: 'system' },
  { to: '/help', label: 'Help & roadmap', icon: LifeBuoy, section: 'system' },
];

export const PAGE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/apps': 'Applications',
  '/ide': 'Studio',
  '/files': 'Files',
  '/vars': 'Variables',
  '/notes': 'Notes',
  '/console': 'Console',
  '/settings': 'Settings',
  '/help': 'Help & roadmap',
};

export function pageTitle(pathname: string): string {
  if (pathname.startsWith('/apps')) return 'Applications';
  if (pathname.startsWith('/ide')) return 'Studio';
  return PAGE_TITLES[pathname] ?? 'Overview';
}
