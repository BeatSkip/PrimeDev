import {
  AppWindow,
  Braces,
  Code2,
  FolderOpen,
  LifeBuoy,
  Settings,
  StickyNote,
  Terminal,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
}

/** Primary destinations, kept intentionally short. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/apps', label: 'Apps', icon: AppWindow },
  { to: '/ide', label: 'Studio', icon: Code2 },
  { to: '/files', label: 'Files', icon: FolderOpen },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/vars', label: 'Vars', icon: Braces },
  { to: '/console', label: 'Console', icon: Terminal },
];

export const MOBILE_NAV_ITEMS = NAV_ITEMS.slice(0, 4);

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { to: '/vars', label: 'Variables', icon: Braces },
  { to: '/console', label: 'Console', icon: Terminal },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/help', label: 'Help', icon: LifeBuoy },
];
