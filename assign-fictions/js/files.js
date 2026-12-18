// Reading and writing spreadsheet files, entirely in the browser.

/** CSV text -> rows of cells. Handles quotes, separators and line breaks inside cells. */
export function parseCsv(text, sep = ',') {
  const rows = []; let row = []; let cell = ''; let q = false;
  const s = text.replace(/^\ufeff/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

export function toCsv(rows) {
  const esc = (v) => {
    let x = String(v ?? '');
    if (/^[=+\-@\t]/.test(x)) x = `'${x}`; // keep spreadsheets from treating a cell as a formula
    return /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  return rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

/**
 * Google Forms' "Download responses (.csv)" gives a .zip holding one CSV.
 * Reads the first .csv in a zip, with the browser's own decompressor.
 */
export async function csvFromZip(buffer) {
  const b = new DataView(buffer); const u8 = new Uint8Array(buffer);
  let end = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) if (b.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('This doesn\u2019t look like a zip file.');
  const count = b.getUint16(end + 10, true); let p = b.getUint32(end + 16, true);
  const dec = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (b.getUint32(p, true) !== 0x02014b50) break;
    const method = b.getUint16(p + 10, true); const size = b.getUint32(p + 20, true);
    const nameLen = b.getUint16(p + 28, true); const extra = b.getUint16(p + 30, true); const note = b.getUint16(p + 32, true);
    const local = b.getUint32(p + 42, true); const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extra + note;
    if (!/\.csv$/i.test(name) || name.startsWith('__MACOSX')) continue;
    const start = local + 30 + b.getUint16(local + 26, true) + b.getUint16(local + 28, true);
    const data = u8.subarray(start, start + size);
    if (method === 0) return dec.decode(data);
    if (method !== 8) throw new Error('This zip is compressed in a way the page can\u2019t read. Unzip it and open the .csv instead.');
    const out = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return dec.decode(await new Response(out).arrayBuffer());
  }
  throw new Error('There\u2019s no .csv file inside this zip.');
}

/** Commas (a downloaded .csv) or tabs (copied straight from the sheet). */
export function parseTable(text) {
  let tabs = 0; let commas = 0; let q = false;
  for (const c of text.slice(0, 20000)) {
    if (c === '"') q = !q;
    else if (!q && c === '\t') tabs++;
    else if (!q && c === ',') commas++;
  }
  return parseCsv(text, tabs > commas ? '\t' : ',');
}

export async function readTable(file) {
  const buf = await file.arrayBuffer();
  const isZip = buf.byteLength > 4 && new DataView(buf).getUint32(0, true) === 0x04034b50;
  return parseTable(isZip ? await csvFromZip(buf) : new TextDecoder().decode(buf));
}
