import { buildAckFrame, splitMessage, CMD, REPORT_SIZE, type Transport } from './protocol';
import { u32le } from './bytes';
import { PRIME_MODELS, PRIME_VENDOR_ID } from './types';
import { demoPayloads } from '@/data/demo';

export function supportsWebHid(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.hid;
}

export async function getAuthorisedDevices(): Promise<HIDDevice[]> {
  if (!navigator.hid) return [];
  const devices = await navigator.hid.getDevices();
  return devices.filter((d) => d.vendorId === PRIME_VENDOR_ID);
}

export class HidTransport implements Transport {
  readonly kind = 'hid' as const;
  readonly label: string;
  readonly productId: number;
  readonly productName: string;
  /** The G1 talks in 64-byte reports, the G2 in 1024-byte ones. */
  readonly reportSize: number;
  readonly framePacing = 2;
  private device: HIDDevice;
  private dataHandler: ((event: HIDInputReportEvent) => void) | null = null;
  private disconnectHandler: ((event: Event) => void) | null = null;
  constructor(device: HIDDevice) {
    this.device = device;
    this.productId = device.productId;
    this.productName = device.productName || 'HP Prime';
    this.label = device.productName || 'HP Prime';
    this.reportSize = hidReportSize(device);
  }

  static async request(): Promise<HidTransport> {
    if (!navigator.hid) {
      throw new Error('This browser does not support WebHID. Try Chrome or Edge on desktop.');
    }
    const devices = await navigator.hid.requestDevice({
      filters: PRIME_MODELS.map((model) => ({ vendorId: PRIME_VENDOR_ID, productId: model.productId })),
    });
    const device = devices[0];
    if (!device) throw new Error('No calculator was selected.');
    return new HidTransport(device);
  }

  async open(): Promise<void> {
    if (this.device.opened) return;
    await this.device.open();
  }

  async close(): Promise<void> {
    this.detach();
    if (this.device.opened) await this.device.close();
  }

  subscribe(onData: (data: Uint8Array) => void, onClose: (reason?: string) => void): () => void {
    this.dataHandler = (event) => {
      const { data } = event;
      onData(new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)));
    };
    this.disconnectHandler = () => {
      onClose('The calculator was unplugged.');
      this.detach();
    };
    this.device.addEventListener('inputreport', this.dataHandler);
    this.device.addEventListener('disconnect', this.disconnectHandler);
    return () => this.detach();
  }

  private detach(): void {
    if (this.dataHandler) this.device.removeEventListener('inputreport', this.dataHandler);
    if (this.disconnectHandler) this.device.removeEventListener('disconnect', this.disconnectHandler);
    this.dataHandler = null;
    this.disconnectHandler = null;
  }

  async send(data: Uint8Array): Promise<void> {
    if (!this.device.opened) await this.device.open();
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    await this.device.sendReport(0x00, buffer);
  }
}

/** Size of the device's output report, from its descriptor when it says. */
function hidReportSize(device: HIDDevice): number {
  type Item = { reportSize?: number; reportCount?: number };
  type Collection = { outputReports?: { items?: Item[] }[] };
  const collections = (device as unknown as { collections?: Collection[] }).collections ?? [];
  for (const collection of collections) {
    for (const report of collection.outputReports ?? []) {
      const bits = (report.items ?? []).reduce((sum, item) => sum + (item.reportSize ?? 0) * (item.reportCount ?? 0), 0);
      if (bits >= 8 * 64) return bits / 8;
    }
  }
  return PRIME_MODELS.find((m) => m.productId === device.productId)?.short === 'G1' ? REPORT_SIZE.g1 : REPORT_SIZE.g2;
}

/**
 * A fully synthetic calculator that speaks the same framed protocol as the
 * hardware. It lets the static PWA be explored on browsers without WebHID.
 */
export class DemoTransport implements Transport {
  readonly kind = 'demo' as const;
  readonly label = 'Demo calculator';
  readonly productId = 0x2441;
  readonly productName = 'HP Prime G2 (demo)';
  readonly reportSize = REPORT_SIZE.g2;
  readonly framePacing = 0;

  private onData: ((data: Uint8Array) => void) | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private hostIncoming: { id: number; size: number; chunks: Uint8Array[] } | null = null;
  private outMessageId = 1000;
  private negotiated = false;
  private busy = false;
  private closed = false;
  private packetInterval: ReturnType<typeof setInterval> | null = null;

  async open(): Promise<void> {
    this.closed = false;
    this.later(() => this.sendLegacyInfo(), 160);
    // A gentle background tick keeps the device status alive in the UI.
    this.packetInterval = setInterval(() => {
      if (!this.negotiated) return;
    }, 5000);
  }

  async close(): Promise<void> {
    this.closed = true;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    if (this.packetInterval) clearInterval(this.packetInterval);
    this.packetInterval = null;
    this.onData = null;
  }

  subscribe(onData: (data: Uint8Array) => void, _onClose: (reason?: string) => void): () => void {
    this.onData = onData;
    return () => {
      this.onData = null;
    };
  }

  private later(fn: () => void, delay: number): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.closed) fn();
    }, delay);
    this.timers.add(timer);
  }

  async send(data: Uint8Array): Promise<void> {
    if (this.closed || data.length === 0) return;

    if (data[0] === 0x00) {
      this.sendLegacyInfo();
      return;
    }
    if (data[0] === 0xff && data[1] === CMD.SENDKEY) {
      this.negotiated = true;
      return;
    }

    if (data[0] === 0xfe) return; // host ACK, nothing to do

    if (data[0] > 0 && data[0] < 0xfe) {
      this.receiveHostFrame(data);
    }
  }

  private receiveHostFrame(data: Uint8Array): void {
    if (data[0] === 1 && data.length >= 9) {
      this.hostIncoming = { id: u32le(data, 1), size: u32le(data, 5), chunks: [data.slice(9)] };
    } else if (this.hostIncoming) {
      this.hostIncoming.chunks.push(data.slice(1));
    }
    if (!this.hostIncoming) return;

    const received = this.hostIncoming.chunks.reduce((sum, c) => sum + c.length, 0);
    if (received < this.hostIncoming.size) return;

    const { id, size } = this.hostIncoming;
    const payload = new Uint8Array(size);
    let offset = 0;
    for (const chunk of this.hostIncoming.chunks) {
      const take = Math.min(chunk.length, size - offset);
      payload.set(chunk.subarray(0, take), offset);
      offset += take;
      if (offset >= size) break;
    }
    const sequence = data[0];
    this.hostIncoming = null;
    this.later(() => this.emit(buildAckFrame(true, sequence, id, size)), 3);
    this.later(() => this.handleHostCommand(payload), 8);
  }

  private handleHostCommand(payload: Uint8Array): void {
    const command = payload[0];
    if (command === CMD.BACKUP) {
      this.sendBackup();
    } else if (command === CMD.SCREEN) {
      void this.sendScreenshot();
    }
    // FILE / CHAT: a real calculator would acknowledge or reply here.
  }

  private sendLegacyInfo(): void {
    if (this.closed) return;
    const body = new Uint8Array(96);
    body.fill(0x20);
    const serial = 'G2-DEMO-0001';
    const version = '2.1.14555';
    for (let i = 0; i < serial.length; i++) body[body.length - 16 + i] = serial.charCodeAt(i);
    for (let i = 0; i < version.length; i++) body[body.length - 32 + i] = version.charCodeAt(i);
    const build = 15000;
    body[body.length - 36] = build & 0xff;
    body[body.length - 35] = (build >> 8) & 0xff;
    const report = new Uint8Array(7 + body.length);
    report[0] = 0x00;
    report[1] = CMD.INFOS;
    report[3] = (body.length >>> 24) & 0xff;
    report[4] = (body.length >>> 16) & 0xff;
    report[5] = (body.length >>> 8) & 0xff;
    report[6] = body.length & 0xff;
    report.set(body, 7);
    this.emit(report);
  }

  private sendBackup(): void {
    if (this.busy) return;
    this.busy = true;
    const payloads = demoPayloads();
    let delay = 120;
    for (const payload of payloads) {
      this.later(() => this.deliverMessage(payload), delay);
      // Demo frames are emitted synchronously so a busy main thread can never
      // interleave the frames of two messages.
      delay += payload.length > 1015 ? 52 : 34;
    }
    this.later(() => this.deliverMessage(new Uint8Array([CMD.BACKUP, 0x01])), delay + 40);
    this.later(() => {
      this.busy = false;
    }, delay + 200);
  }

  private deliverMessage(payload: Uint8Array): void {
    if (this.closed) return;
    for (const frame of splitMessage(this.outMessageId++, payload, this.reportSize)) this.emit(frame);
  }

  private async sendScreenshot(): Promise<void> {
    if (this.closed || typeof document === 'undefined') return;
    const png = await renderDemoScreen();
    if (!png) return;
    const payload = new Uint8Array(6 + png.length);
    payload[0] = CMD.SCREEN;
    payload[1] = 0x08;
    payload.set(png, 6);
    this.deliverMessage(payload);
  }

  private emit(data: Uint8Array): void {
    if (!this.closed) this.onData?.(data);
  }
}

/** Draw a Prime-like home screen so the demo has a real screenshot. */
async function renderDemoScreen(): Promise<Uint8Array | null> {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const gradient = ctx.createLinearGradient(0, 0, 0, 240);
  gradient.addColorStop(0, '#0a2038');
  gradient.addColorStop(1, '#040d18');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 320, 240);

  ctx.strokeStyle = 'rgba(120,190,255,0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 320; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, 240);
    ctx.stroke();
  }
  for (let y = 0; y <= 240; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(320, y + 0.5);
    ctx.stroke();
  }

  ctx.fillStyle = '#061424';
  ctx.fillRect(0, 0, 320, 22);
  ctx.fillStyle = '#9fc6e8';
  ctx.font = '10px monospace';
  ctx.fillText('DEMO', 8, 15);
  ctx.fillText('2.1.14555', 250, 15);
  ctx.fillStyle = '#ffb257';
  ctx.fillRect(300, 8, 12, 6);

  ctx.fillStyle = '#e8f3ff';
  ctx.font = '600 26px Inter, sans-serif';
  ctx.fillText('HP Prime', 18, 56);
  ctx.fillStyle = '#5f8db8';
  ctx.font = '12px Inter, sans-serif';
  ctx.fillText('Demo data — no hardware attached', 18, 76);

  const tiles = ['F', 'Σ', 'P', 'G', 'S', 'M'];
  const colors = ['#3d85e7', '#5aa620', '#8e5ee8', '#2aa8a0', '#e0772f', '#4b6b8f'];
  tiles.forEach((label, index) => {
    const x = 18 + (index % 3) * 100;
    const y = 100 + Math.floor(index / 3) * 58;
    ctx.fillStyle = colors[index];
    ctx.beginPath();
    ctx.roundRect(x, y, 36, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText(label, x + 12, y + 25);
    ctx.fillStyle = '#b9d4ec';
    ctx.font = '10px Inter, sans-serif';
    const names = ['Function', 'Statistics', 'Python', 'Geometry', 'Solve', 'Matrix'];
    ctx.fillText(names[index], x + 44, y + 24);
  });

  ctx.fillStyle = '#5f8db8';
  ctx.font = '9px monospace';
  ctx.fillText('PRIMEDEV · DEMO', 18, 232);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  return new Uint8Array(await blob.arrayBuffer());
}
