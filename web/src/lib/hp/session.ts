import type { ConnectionState, CalcInfo, LogEntry } from './types';
import { productForId } from './protocol';
import { concat } from './bytes';
import {
  CMD,
  buildAckFrame,
  identifyReport,
  parseAckFrame,
  parseCalcInfo,
  parseContentFrame,
  splitMessage,
  type AckFrame,
  type ProtocolVersion,
  type Transport,
} from './protocol';

export interface SessionHandlers {
  onLog: (entry: Omit<LogEntry, 'id' | 'at'>) => void;
  onInfo: (info: CalcInfo) => void;
  onState: (state: ConnectionState, detail?: string) => void;
  onMessage: (payload: Uint8Array) => void;
  onReady: () => void;
}

interface PendingAck {
  messageId: number;
  /** Bytes of the message; an ACK for less is the receiver's window. */
  size: number;
  resolve: (ack: AckFrame | null) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Frames a receiver takes before it acknowledges what it has so far. The
 * calculator does this every 77 frames and stops sending after about 240
 * unacknowledged ones.
 */
const RECEIVE_WINDOW = 64;

const INFO_TIMEOUT = 10_000;
const ACK_TIMEOUT = 4_000;
/** The emulator can run slower than a calculator, and stops in a hidden tab. */
const EMULATOR_ACK_TIMEOUT = 30_000;
const INFOS_REQUEST = new Uint8Array([0x00, CMD.INFOS, 0, 0, 0, 0, 0, 0]);
const V2_REQUEST = new Uint8Array([0xff, 0xec, 0, 0, 0, 0, 0, 0]);

/**
 * The USB HID transport for the HP Prime's undocumented V2 protocol.
 * Ported from the original Bluetooth/USB packet engine in PrimeWeb.
 */
export class PrimeSession {
  private transport: Transport | null = null;
  private unsubscribe: (() => void) | null = null;
  private protocol: ProtocolVersion = 'unknown';
  private messageCounter = 1;
  private incoming: { id: number; size: number; received: number; frames: number; chunks: Uint8Array[] } | null = null;
  /** A legacy reply longer than one report: its body so far. */
  private legacy: { command: number; size: number; chunks: Uint8Array[]; received: number } | null = null;
  private pendingAcks: PendingAck[] = [];
  private infoTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  readonly handlers: SessionHandlers;

  constructor(handlers: SessionHandlers) {
    this.handlers = handlers;
  }

  get isOpen(): boolean {
    return this.transport !== null;
  }

  get currentProtocol(): ProtocolVersion {
    return this.protocol;
  }

  get currentTransport(): Transport | null {
    return this.transport;
  }

  async connect(transport: Transport): Promise<void> {
    if (this.transport) await this.disconnect();
    this.disposed = false;
    this.protocol = 'unknown';
    this.handlers.onState('connecting', transport.kind === 'emulator' ? 'Starting the emulator' : 'Opening HID device');
    this.transport = transport;
    this.unsubscribe = transport.subscribe(
      (data) => this.handleReport(data),
      (reason) => {
        this.log({ level: 'warn', title: 'Device disconnected', detail: reason ?? 'The calculator closed the connection.' });
        this.cleanup(false);
        this.handlers.onState('disconnected', reason ?? 'Calculator disconnected');
      },
    );

    try {
      await transport.open();
      this.log({
        level: 'info',
        title: 'Device opened',
        detail: `${transport.productName} · ${transport.kind === 'emulator' ? 'emulated USB' : 'WebHID'}`,
      });
      this.handlers.onState('connecting', 'Negotiating protocol');
      await this.sendRaw(INFOS_REQUEST);
      this.log({ level: 'tx', title: 'Legacy INFO request', bytes: INFOS_REQUEST });
      this.infoTimer = setTimeout(() => {
        if (this.protocol === 'unknown') {
          this.log({ level: 'error', title: 'No answer from calculator', detail: 'The HP Prime did not reply to the info request.' });
          this.handlers.onState('error', 'No response from the calculator. Press the reset button on the back and try again.');
        }
      }, INFO_TIMEOUT);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log({ level: 'error', title: 'Could not open device', detail: message });
      this.cleanup(false);
      this.handlers.onState('error', message);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await this.cleanup(true);
    this.handlers.onState('disconnected');
  }

  private async cleanup(closeTransport: boolean): Promise<void> {
    this.disposed = true;
    if (this.infoTimer) clearTimeout(this.infoTimer);
    this.infoTimer = null;
    this.pendingAcks.forEach((pending) => {
      clearTimeout(pending.timer);
      pending.resolve(null);
    });
    this.pendingAcks = [];
    this.incoming = null;
    this.legacy = null;
    this.unsubscribe?.();
    this.unsubscribe = null;
    const transport = this.transport;
    this.transport = null;
    this.protocol = 'unknown';
    if (closeTransport && transport) {
      try {
        await transport.close();
      } catch {
        /* already closed */
      }
    }
  }

  private async sendRaw(data: Uint8Array): Promise<void> {
    if (!this.transport) throw new Error('Not connected');
    await this.transport.send(data);
  }

  private handleReport(data: Uint8Array): void {
    if (this.disposed) return;
    const type = identifyReport(data, this.protocol);
    switch (type) {
      case 'legacy':
        this.handleLegacy(data);
        break;
      case 'content':
        this.handleContent(data);
        break;
      case 'ack':
        this.handleAck(data);
        break;
      case 'out-of-band':
        this.log({ level: 'info', title: 'Out-of-band frame', bytes: data });
        break;
      default:
        this.log({ level: 'warn', title: 'Unknown report', bytes: data });
    }
  }

  private handleLegacy(data: Uint8Array): void {
    // A reply longer than a report continues in the next ones, each behind a
    // sequence byte (a G1's 64-byte reports split the 108-byte INFO).
    if (this.legacy && data[0] !== 0x00) {
      this.legacy.chunks.push(data.subarray(1));
      this.legacy.received += data.length - 1;
      if (this.legacy.received >= this.legacy.size) this.finishLegacy();
      return;
    }
    const command = data[1];
    if (command !== CMD.INFOS) {
      this.log({ level: 'rx', title: `Legacy response 0x${command.toString(16)}`, bytes: data });
      return;
    }
    const bodyLength = data.length >= 7 ? ((data[3] << 24) | (data[4] << 16) | (data[5] << 8) | data[6]) >>> 0 : 0;
    const first = data.subarray(7, 7 + bodyLength);
    this.legacy = { command, size: bodyLength, chunks: [first], received: first.length };
    if (this.legacy.received >= bodyLength) this.finishLegacy();
  }

  private finishLegacy(): void {
    const legacy = this.legacy;
    this.legacy = null;
    if (!legacy) return;
    const body = concat(...legacy.chunks).subarray(0, legacy.size);
    const parsed = parseCalcInfo(body);
    const productId = this.transport?.productId ?? 0;
    const info: CalcInfo = {
      ...parsed,
      product: productForId(productId),
      productId,
      serial: parsed.serial || '—',
      version: parsed.version || '—',
    };
    if (this.infoTimer) clearTimeout(this.infoTimer);
    this.infoTimer = null;
    this.log({
      level: 'rx',
      title: 'Calculator info received',
      detail: `${info.product} · ${info.version} · build ${info.build}`,
      bytes: body,
    });
    this.handlers.onInfo(info);
    void this.negotiateV2();
  }

  private async negotiateV2(): Promise<void> {
    if (this.protocol !== 'unknown') return;
    try {
      await this.sendRaw(V2_REQUEST);
      this.log({ level: 'tx', title: 'Protocol V2 requested', bytes: V2_REQUEST });
      this.protocol = 'v2';
      this.handlers.onState('connected');
      this.handlers.onReady();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log({ level: 'error', title: 'Protocol negotiation failed', detail: message });
      this.handlers.onState('error', message);
    }
  }

  private handleContent(data: Uint8Array): void {
    const frame = parseContentFrame(data);
    if (frame.isStart) {
      this.incoming = {
        id: frame.messageId,
        size: frame.messageSize,
        received: frame.data.length,
        frames: 1,
        chunks: [frame.data],
      };
      this.log({
        level: 'rx',
        title: `RX message ${frame.messageId}`,
        detail: `${frame.messageSize} bytes · start frame`,
        bytes: data,
      });
    } else {
      if (!this.incoming) {
        this.log({ level: 'warn', title: `Orphan content frame #${frame.sequence}`, bytes: data });
        return;
      }
      this.incoming.chunks.push(frame.data);
      this.incoming.received += frame.data.length;
      this.incoming.frames += 1;
      this.log({ level: 'rx', title: `RX frame #${frame.sequence}`, detail: `${frame.data.length} bytes`, bytes: data });
    }

    if (!this.incoming) return;

    const { received, frames } = this.incoming;
    if (received < this.incoming.size && frames % RECEIVE_WINDOW === 0) {
      // Let the sender go on.
      const ack = buildAckFrame(true, frame.sequence, this.incoming.id, received);
      void this.sendRaw(ack);
      this.log({ level: 'tx', title: `ACK ${received} bytes of message ${this.incoming.id}`, bytes: ack });
    }
    if (received >= this.incoming.size) {
      const total = this.incoming.size;
      const payload = new Uint8Array(total);
      let offset = 0;
      for (const chunk of this.incoming.chunks) {
        const take = Math.min(chunk.length, total - offset);
        payload.set(chunk.subarray(0, take), offset);
        offset += take;
        if (offset >= total) break;
      }
      const messageId = this.incoming.id;
      this.incoming = null;
      const ack = buildAckFrame(true, frame.sequence, messageId, total);
      void this.sendRaw(ack);
      this.log({ level: 'tx', title: `ACK message ${messageId}`, detail: `${total} bytes`, bytes: ack });
      try {
        this.handlers.onMessage(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.log({ level: 'error', title: 'Payload handler failed', detail: message });
      }
    }
  }

  private handleAck(data: Uint8Array): void {
    const ack = parseAckFrame(data);
    this.log({
      level: ack.isAck ? 'rx' : 'warn',
      title: ack.isAck ? `ACK for message ${ack.messageId}` : `NACK — resend from frame ${ack.sequence}`,
      bytes: data,
    });
    const index = this.pendingAcks.findIndex((p) => p.messageId === ack.messageId);
    const pending = this.pendingAcks[index === -1 ? 0 : index];
    if (pending && ack.isAck && index !== -1 && ack.blockPosition < pending.size) {
      // Part of the message arrived; wait on for the rest.
      clearTimeout(pending.timer);
      pending.timer = this.ackTimer(pending);
      return;
    }
    if (pending) {
      this.pendingAcks.splice(this.pendingAcks.indexOf(pending), 1);
      clearTimeout(pending.timer);
      pending.resolve(ack);
    }
  }

  /** Send a command payload, split into protocol frames, and wait for an ACK. */
  async sendPayload(payload: Uint8Array, label?: string): Promise<boolean> {
    if (!this.transport) throw new Error('Not connected to a calculator');
    if (this.protocol !== 'v2') throw new Error('Protocol V2 is not negotiated');

    const messageId = this.messageCounter++ & 0xffffffff;
    const { reportSize, framePacing } = this.transport;
    const frames = splitMessage(messageId, payload, reportSize);
    const ackPromise = this.waitForAck(messageId, payload.length);
    const command = payload[0];
    this.log({
      level: 'tx',
      title: label ?? `TX message ${messageId}`,
      detail: `cmd 0x${command.toString(16).padStart(2, '0')} · ${payload.length} bytes · ${frames.length} frame(s)`,
      bytes: payload,
    });

    for (const frame of frames) {
      await this.sendRaw(frame);
      // Small pacing delay; the Prime's HID stack is not particularly fast.
      if (framePacing > 0) await new Promise((resolve) => setTimeout(resolve, framePacing));
    }

    const ack = await ackPromise;
    if (!ack) {
      this.log({ level: 'warn', title: `No ACK for message ${messageId}`, detail: 'Continuing anyway — firmware builds vary.' });
      return false;
    }
    if (!ack.isAck) {
      this.log({ level: 'warn', title: 'NACK received', detail: 'The calculator asked for a resend; try the transfer again.' });
      return false;
    }
    return true;
  }

  private waitForAck(messageId: number, size: number): Promise<AckFrame | null> {
    return new Promise((resolve) => {
      const pending: PendingAck = { messageId, size, resolve, timer: undefined as unknown as ReturnType<typeof setTimeout> };
      pending.timer = this.ackTimer(pending);
      this.pendingAcks.push(pending);
    });
  }

  private ackTimer(pending: PendingAck): ReturnType<typeof setTimeout> {
    return setTimeout(() => {
      const index = this.pendingAcks.indexOf(pending);
      if (index >= 0) this.pendingAcks.splice(index, 1);
      pending.resolve(null);
    }, this.transport?.kind === 'emulator' ? EMULATOR_ACK_TIMEOUT : ACK_TIMEOUT);
  }

  async requestBackup(): Promise<void> {
    await this.sendPayload(new Uint8Array([CMD.BACKUP, 0x01]), 'Request backup');
  }

  async requestScreenshot(): Promise<void> {
    // Format 8 takes the emulator ten times as long to encode as format 11.
    const format = this.transport?.kind === 'emulator' ? 0x0b : 0x08;
    await this.sendPayload(new Uint8Array([CMD.SCREEN, format]), 'Request screenshot');
  }

  async sendFilePayload(payload: Uint8Array, label = 'Upload file'): Promise<boolean> {
    return this.sendPayload(payload, label);
  }

  private log(entry: Omit<LogEntry, 'id' | 'at'>): void {
    this.handlers.onLog(entry);
  }
}
