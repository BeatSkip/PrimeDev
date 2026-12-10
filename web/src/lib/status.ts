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
      return connection.mode === 'demo' ? 'Demo online' : connection.mode === 'emulator' ? 'Emulator online' : 'Connected';
    case 'backup':
      return 'Syncing…';
    case 'connecting':
      return 'Connecting…';
    case 'requesting':
      return connection.mode === 'emulator' ? 'Starting emulator…' : 'Waiting for device…';
    case 'error':
      return 'Offline';
    default:
      return 'Not connected';
  }
}

/** A short word for the link, for badges. */
export function linkLabel(connection: ConnectionInfo): string {
  if (connection.mode === 'demo') return 'Demo';
  if (connection.mode === 'emulator') return 'Emulator';
  return 'Connected';
}

export function deviceName(connection: ConnectionInfo): string {
  if (connection.info?.product) return connection.info.product;
  if (connection.mode === 'demo') return 'Demo calculator';
  if (connection.mode === 'emulator') return 'HP Prime emulator';
  return 'No calculator';
}
