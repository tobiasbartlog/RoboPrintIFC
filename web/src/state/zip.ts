/**
 * ZIP-Archiv ohne Kompression (Methode 0, „stored“) nach PKWARE APPNOTE 6.3: lokale Kopfzeilen, Zentralverzeichnis,
 * Endsatz. Reicht für die DRL-Programme eines Laufs (Text, wenige MB) und braucht keine Bibliothek.
 */

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 (IEEE 802.3, wie in ZIP und PNG). */
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** MS-DOS-Zeit und -Datum (2 s Auflösung, Ortszeit), wie ZIP sie erwartet. */
function dosDateTime(d: Date): { time: number; date: number } {
  const year = Math.min(Math.max(d.getFullYear(), 1980), 2107);
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/** Baut das Archiv. Namen gehen als UTF-8 hinein (Bit 11 gesetzt). */
export function zipStore(entries: ZipEntry[], when: Date = new Date()): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const { time, date } = dosDateTime(when);
  const files = entries.map((e) => ({ name: enc.encode(e.name), data: e.data, crc: crc32(e.data) }));
  const localSize = files.reduce((a, f) => a + 30 + f.name.length + f.data.length, 0);
  const centralSize = files.reduce((a, f) => a + 46 + f.name.length, 0);
  const out = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(out.buffer);
  const offsets: number[] = [];
  let p = 0;

  // Gemeinsamer Teil von lokaler und zentraler Kopfzeile: Version, Flags, Methode, Zeit, CRC, Größen, Namenslänge.
  const common = (f: (typeof files)[number]) => {
    view.setUint16(p, 20, true); // benötigte Version 2.0
    view.setUint16(p + 2, 0x0800, true); // UTF-8-Namen
    view.setUint16(p + 4, 0, true); // stored
    view.setUint16(p + 6, time, true);
    view.setUint16(p + 8, date, true);
    view.setUint32(p + 10, f.crc, true);
    view.setUint32(p + 14, f.data.length, true);
    view.setUint32(p + 18, f.data.length, true);
    view.setUint16(p + 22, f.name.length, true);
    view.setUint16(p + 24, 0, true); // keine Zusatzfelder
    p += 26;
  };

  for (const f of files) {
    offsets.push(p);
    view.setUint32(p, 0x04034b50, true);
    p += 4;
    common(f);
    out.set(f.name, p);
    p += f.name.length;
    out.set(f.data, p);
    p += f.data.length;
  }
  const centralStart = p;
  files.forEach((f, i) => {
    view.setUint32(p, 0x02014b50, true);
    view.setUint16(p + 4, 20, true); // erstellt mit Version 2.0
    p += 6;
    common(f);
    view.setUint16(p, 0, true); // Kommentarlänge
    view.setUint16(p + 2, 0, true); // Datenträger
    view.setUint16(p + 4, 0, true); // interne Attribute
    view.setUint32(p + 6, 0, true); // externe Attribute
    view.setUint32(p + 10, offsets[i]!, true);
    p += 14;
    out.set(f.name, p);
    p += f.name.length;
  });
  view.setUint32(p, 0x06054b50, true);
  view.setUint16(p + 4, 0, true);
  view.setUint16(p + 6, 0, true);
  view.setUint16(p + 8, files.length, true);
  view.setUint16(p + 10, files.length, true);
  view.setUint32(p + 12, p - centralStart, true);
  view.setUint32(p + 16, centralStart, true);
  view.setUint16(p + 20, 0, true);
  return out;
}
