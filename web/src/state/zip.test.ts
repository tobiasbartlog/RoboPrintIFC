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

  it('lokale Kopfzeilen der Reihe nach: Offsets, Größen und CRC stimmen mit Zentralverzeichnis und Endsatz überein', () => {
    // Binärdaten mit allen Bytewerten und ein größerer Text, damit Offsets nicht zufällig passen.
    const bin = Uint8Array.from({ length: 256 }, (_, i) => i);
    const big = new TextEncoder().encode('movel(posx(1.0, 2.0, 3.0, 0, 180, 0))\n'.repeat(5000));
    const entries = [
      { name: 'a.bin', data: bin },
      { name: 'S1_P01.v2.drl', data: big },
      { name: 'leer.txt', data: new Uint8Array() },
    ];
    const zip = zipStore(entries);
    const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const dec = new TextDecoder();
    // Lokale Einträge vom Anfang an lesen
    const local: { offset: number; name: string; crc: number; size: number; data: Uint8Array }[] = [];
    let p = 0;
    while (v.getUint32(p, true) === 0x04034b50) {
      expect(v.getUint16(p + 4, true)).toBe(20); // benötigte Version
      expect(v.getUint16(p + 6, true) & 0x0800).toBe(0x0800); // UTF-8
      expect(v.getUint16(p + 8, true)).toBe(0); // stored
      const crc = v.getUint32(p + 14, true);
      const size = v.getUint32(p + 18, true);
      expect(v.getUint32(p + 22, true)).toBe(size); // unkomprimiert = komprimiert
      const nameLen = v.getUint16(p + 26, true);
      const extra = v.getUint16(p + 28, true);
      const start = p + 30 + nameLen + extra;
      local.push({ offset: p, name: dec.decode(zip.subarray(p + 30, p + 30 + nameLen)), crc, size, data: zip.subarray(start, start + size) });
      p = start + size;
    }
    expect(local.map((e) => e.name)).toEqual(entries.map((e) => e.name));
    local.forEach((e, i) => {
      expect(e.size).toBe(entries[i]!.data.length);
      expect(e.crc).toBe(crc32(e.data));
      expect(Array.from(e.data)).toEqual(Array.from(entries[i]!.data));
    });
    // Zentralverzeichnis beginnt direkt hinter dem letzten Eintrag; der Endsatz nennt Lage, Größe und Anzahl.
    const centralStart = p;
    const eocd = zip.length - 22;
    expect(v.getUint32(eocd, true)).toBe(0x06054b50);
    expect(v.getUint16(eocd + 8, true)).toBe(3);
    expect(v.getUint16(eocd + 10, true)).toBe(3);
    expect(v.getUint32(eocd + 16, true)).toBe(centralStart);
    expect(v.getUint32(eocd + 12, true)).toBe(eocd - centralStart);
    let q = centralStart;
    for (const e of local) {
      expect(v.getUint32(q, true)).toBe(0x02014b50);
      expect(v.getUint32(q + 16, true)).toBe(e.crc);
      expect(v.getUint32(q + 20, true)).toBe(e.size);
      expect(v.getUint32(q + 24, true)).toBe(e.size);
      expect(v.getUint32(q + 42, true)).toBe(e.offset);
      const nameLen = v.getUint16(q + 28, true);
      expect(dec.decode(zip.subarray(q + 46, q + 46 + nameLen))).toBe(e.name);
      q += 46 + nameLen + v.getUint16(q + 30, true) + v.getUint16(q + 32, true);
    }
    expect(q).toBe(eocd);
    expect(readZip(zip).map((f) => f.crc)).toEqual(local.map((e) => e.crc));
  });

  it('leeres Archiv ist nur der Endsatz', () => {
    const zip = zipStore([]);
    expect(zip.length).toBe(22);
    expect(readZip(zip)).toEqual([]);
  });
});
