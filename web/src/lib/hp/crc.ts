/**
 * CRC-16/CCITT (init 0x0000, polynomial 0x1021) as used by the HP Prime
 * file payloads. The table is generated, matching the legacy lookup table.
 */
const TABLE = (() => {
  const table = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    table[i] = crc;
  }
  return table;
})();

export function crc16(data: Uint8Array, length = data.length): number {
  let crc = 0;
  for (let i = 0; i < length; i++) {
    crc = (TABLE[(crc >> 8) ^ data[i]] ^ (crc << 8)) & 0xffff;
  }
  return crc;
}
