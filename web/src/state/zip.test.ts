import { crc32, zipStore } from './zip';

/** Liest ein Archiv über sein Zentralverzeichnis zurück (unabhängig vom Schreiber: Offsets aus dem Endsatz). */
function readZip(zip: Uint8Array): { name: string; text: string; crc: number }[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const eocd = zip.length - 22;
  expect(v.getUint32(eocd, true)).toBe(0x06054b50);
  const n = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = [];
  for (let i = 0; i < n; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const crc = v.getUint32(p + 16, true);
    const size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(zip.subarray(p + 46, p + 46 + nameLen));
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    out.push({ name, text: dec.decode(zip.subarray(start, start + size)), crc });
    p += 46 + nameLen;
  }
  return out;
}

describe('ZIP (stored)', () => {
  it('CRC-32 nach IEEE: Prüfwert von „123456789“', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('enthält jede Datei unverändert, mit Namen (UTF-8) und CRC', () => {
    const enc = new TextEncoder();
    const files = [
      { name: 'S1_P01.v2.drl', text: '# DRL\nmovel(posx(1, 2, 3, 0, 180, 0))\n' },
      { name: 'Wände/ä.drl', text: '' },
    ];
    const zip = zipStore(files.map((f) => ({ name: f.name, data: enc.encode(f.text) })), new Date(2026, 9, 21, 14, 30, 10));
    const back = readZip(zip);
    expect(back.map((f) => f.name)).toEqual(files.map((f) => f.name));
    expect(back.map((f) => f.text)).toEqual(files.map((f) => f.text));
    expect(back[0]!.crc).toBe(crc32(enc.encode(files[0]!.text)));
    // Zeitstempel im DOS-Format: 14:30:10 → (14 << 11) | (30 << 5) | 5, 21.10.2026 → (46 << 9) | (10 << 5) | 21
    const v = new DataView(zip.buffer);
    expect(v.getUint16(10, true)).toBe((14 << 11) | (30 << 5) | 5);
    expect(v.getUint16(12, true)).toBe((46 << 9) | (10 << 5) | 21);
  });

  it('leeres Archiv ist nur der Endsatz', () => {
    const zip = zipStore([]);
    expect(zip.length).toBe(22);
    expect(readZip(zip)).toEqual([]);
  });
});
