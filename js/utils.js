'use strict';
const Utils = {
  formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '—';
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3);
    return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
  },
  safeName(name) { return name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'image'; },
  extension(mime) { return ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/bmp': 'bmp', 'application/pdf': 'pdf' })[mime] || null; },
  loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image(); img.decoding = 'async';
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image format is not supported by this browser, or the file is invalid/corrupted.')); };
      img.src = url;
    });
  },
  canvasBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error(`Browser could not encode ${type}.`)), type, quality));
  },
  async supportsFormat(type) {
    if (type === 'image/bmp' || type === 'application/pdf') return true;
    const c = document.createElement('canvas'); c.width = c.height = 1;
    try { const blob = await this.canvasBlob(c, type, .8); return blob.type === type && await this.verifyBlob(blob, type); }
    catch { return false; }
    finally { c.width = c.height = 1; }
  },
  async verifyBlob(blob, type) {
    if (!(blob instanceof Blob) || blob.type !== type || blob.size < 8) return false;
    const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    if (type === 'image/bmp') return b[0] === 0x42 && b[1] === 0x4d;
    if (type === 'application/pdf') return String.fromCharCode(...b.slice(0, 5)) === '%PDF-';
    if (type === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    if (type === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (type === 'image/webp') return String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';
    if (type === 'image/avif') return String.fromCharCode(...b.slice(4, 8)) === 'ftyp' && /avif|avis/.test(String.fromCharCode(...b.slice(8, 16)));
    return false;
  },
  canvasBmpBlob(canvas) {
    const { width, height } = canvas;
    const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const rowSize = Math.ceil((width * 3) / 4) * 4, pixelSize = rowSize * height, fileSize = 54 + pixelSize;
    const out = new Uint8Array(fileSize), view = new DataView(out.buffer);
    out[0] = 0x42; out[1] = 0x4d; view.setUint32(2, fileSize, true); view.setUint32(10, 54, true);
    view.setUint32(14, 40, true); view.setInt32(18, width, true); view.setInt32(22, height, true);
    view.setUint16(26, 1, true); view.setUint16(28, 24, true); view.setUint32(34, pixelSize, true);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const src = ((height - 1 - y) * width + x) * 4, dst = 54 + y * rowSize + x * 3;
      out[dst] = rgba[src + 2]; out[dst + 1] = rgba[src + 1]; out[dst + 2] = rgba[src];
    }
    return new Blob([out], { type: 'image/bmp' });
  },
  async jpegToPdf(jpegBlob, width, height) {
    const jpeg = new Uint8Array(await jpegBlob.arrayBuffer());
    const enc = new TextEncoder();
    const chunks = [], offsets = [0]; let length = 0;
    const add = part => { const bytes = typeof part === 'string' ? enc.encode(part) : part; chunks.push(bytes); length += bytes.length; };
    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const object = (id, bodyParts) => { offsets[id] = length; add(`${id} 0 obj\n`); for (const part of bodyParts) add(part); add('\nendobj\n'); };
    object(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
    object(2, ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);
    object(3, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`]);
    offsets[4] = length; add('4 0 obj\n'); add(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); add(jpeg); add('\nendstream\nendobj\n');
    const content = enc.encode(`q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`);
    object(5, [`<< /Length ${content.length} >>\nstream\n`, content, 'endstream']);
    const xref = length; add(`xref\n0 6\n0000000000 65535 f \n`);
    for (let i = 1; i <= 5; i++) add(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  },
  saveBlob(blob, name, expectedType, expectedSize) {
    if (!(blob instanceof Blob) || !blob.size) throw new Error('Compressed output is missing. Compress the image again.');
    if (!expectedType || blob.type !== expectedType) throw new Error('Download stopped: output MIME type does not match the verified format.');
    if (Number.isFinite(expectedSize) && blob.size !== expectedSize) throw new Error('Download stopped: generated Blob size differs from the displayed compressed size. Compress the image again.');
    const ext = this.extension(blob.type);
    if (!ext || !name.toLowerCase().endsWith(`.${ext}`)) throw new Error('Download stopped: filename extension does not match the generated file.');
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  },
  sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
};
