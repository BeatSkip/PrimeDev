import type { ConnectionInfo } from '@/store/useStore';

export type Tone = 'online' | 'busy' | 'error' | 'idle';

export function connectionTone(connection: ConnectionInfo): Tone {
  switch (connection.state) {
    case 'connected':
      return 'online';
    case 'backup':
    case 'connecting':
    case 'requesting':
      return 'busy';
    case 'error':
      return 'error';
    default:
      return 'idle';
  }
}

export function connectionLabel(connection: ConnectionInfo): string {
  switch (connection.state) {
    case 'connected':
      return connection.mode === 'demo' ? 'Demo online' : 'Connected';
    case 'backup':
      return 'Syncing…';
    case 'connecting':
      return 'Connecting…';
    case 'requesting':
      return 'Waiting for device…';
    case 'error':
      return 'Offline';
    default:
      return 'Not connected';
  }
}

export function deviceName(connection: ConnectionInfo): string {
  if (connection.info?.product) return connection.info.product;
  if (connection.mode === 'demo') return 'Demo calculator';
  return 'No calculator';
}
