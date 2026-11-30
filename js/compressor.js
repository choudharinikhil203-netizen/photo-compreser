'use strict';
/* Browser-local compression engine. Every successful result is the exact Blob later downloaded. */
const Compressor = {
  async compress(file, options, onProgress = () => {}) {
    const img = await Utils.loadImage(file);
    const originalWidth = img.naturalWidth, originalHeight = img.naturalHeight;
    if (!originalWidth || !originalHeight) throw new Error('This image appears to be invalid or corrupted.');
    const type = options.type;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/bmp', 'application/pdf'].includes(type)) throw new Error('This output encoder is not enabled in this browser.');

    let baseWidth = originalWidth, baseHeight = originalHeight;
    if (options.resizeMode === 'percent') {
      const factor = Math.min(1, Math.max(.01, Number(options.resizePercent) / 100));
      baseWidth = Math.max(1, Math.round(originalWidth * factor));
      baseHeight = Math.max(1, Math.round(originalHeight * factor));
    } else if (options.resizeMode === 'custom') {
      let w = Number(options.customWidth) || originalWidth;
      let h = Number(options.customHeight) || originalHeight;
      if (options.aspectLock) {
        const ratio = originalWidth / originalHeight;
        if (options.customWidth && options.customHeight) {
          if (w / h > ratio) w = Math.round(h * ratio); else h = Math.round(w / ratio);
        } else if (options.customWidth) h = Math.round(w / ratio);
        else w = Math.round(h * ratio);
      }
      baseWidth = Math.max(1, Math.min(originalWidth, Math.round(w)));
      baseHeight = Math.max(1, Math.min(originalHeight, Math.round(h)));
    }

    const targetBytes = options.mode === 'target' ? Math.floor(Number(options.targetKB) * 1024) : 0;
    if (targetBytes && (!Number.isFinite(targetBytes) || targetBytes < 1)) throw new Error('Enter a valid target size.');
    const maxPixels = 24_000_000;
    const initialScale = Math.min(1, Math.sqrt(maxPixels / (baseWidth * baseHeight)));
    baseWidth = Math.max(1, Math.floor(baseWidth * initialScale));
    baseHeight = Math.max(1, Math.floor(baseHeight * initialScale));

    const encode = async (width, height, quality) => {
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d', { alpha: !['image/jpeg', 'image/bmp', 'application/pdf'].includes(type) });
      if (!ctx) throw new Error('Canvas is unavailable in this browser.');
      if (['image/jpeg', 'image/bmp', 'application/pdf'].includes(type)) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); }
      ctx.drawImage(img, 0, 0, width, height);
      try {
        if (type === 'image/bmp') return Utils.canvasBmpBlob(canvas);
        if (type === 'application/pdf') { const jpg = await Utils.canvasBlob(canvas, 'image/jpeg', quality); return await Utils.jpegToPdf(jpg, width, height); }
        return await Utils.canvasBlob(canvas, type, quality);
      } finally { canvas.width = 1; canvas.height = 1; }
    };
    const verify = async blob => {
      if (!(blob instanceof Blob) || !blob.size) throw new Error('The browser did not produce a valid output file.');
      if (blob.type !== type) throw new Error(`Encoder returned ${blob.type || 'an unknown MIME type'} instead of ${type}. Choose a supported format.`);
      if (!(await Utils.verifyBlob(blob, type))) throw new Error('The generated file signature does not match its selected output format.');
      return blob;
    };

    const requestedQuality = Math.min(.98, Math.max(.05, Number(options.quality) / 100 || .75));
    let best = null, bestWidth = baseWidth, bestHeight = baseHeight, bestQuality = requestedQuality;
    const isLossy = type !== 'image/png';
    const passes = targetBytes ? 18 : 1;
    let scale = 1;

    for (let pass = 0; pass < passes; pass++) {
      const width = Math.max(1, Math.round(baseWidth * scale));
      const height = Math.max(1, Math.round(baseHeight * scale));
      if (width * height > maxPixels) throw new Error('Image exceeds the safe browser processing limit.');
      let candidate = await verify(await encode(width, height, requestedQuality));
      let candidateQuality = requestedQuality;
      if (targetBytes && candidate.size > targetBytes && isLossy) {
        // Binary search: retain the highest quality that fits the requested byte budget.
        let low = .03, high = requestedQuality, fitting = null;
        for (let step = 0; step < 9; step++) {
          const mid = (low + high) / 2;
          const trial = await verify(await encode(width, height, mid));
          if (trial.size <= targetBytes) { fitting = { blob: trial, quality: mid }; low = mid; }
          else high = mid;
          onProgress(Math.min(90, Math.round((pass + (step + 1) / 10) / passes * 90)));
        }
        if (fitting) { candidate = fitting.blob; candidateQuality = fitting.quality; }
      }
      if (!best || candidate.size < best.size || (candidate.size === best.size && candidateQuality > bestQuality)) {
        best = candidate; bestWidth = width; bestHeight = height; bestQuality = candidateQuality;
      }
      onProgress(Math.min(95, Math.round((pass + 1) / passes * 95)));
      if (!targetBytes || candidate.size <= targetBytes) {
        best = candidate; bestWidth = width; bestHeight = height; bestQuality = candidateQuality; break;
      }
      // If quality cannot meet the target, shrink both dimensions proportionally and retry.
      if (width === 1 && height === 1) break;
      const sizeRatio = Math.sqrt(targetBytes / Math.max(1, candidate.size));
      scale *= Math.max(.45, Math.min(.82, sizeRatio * .9));
    }
    if (!best) throw new Error('Compression did not produce an output file.');
    // Strict target mode: never expose or download an output larger than the requested byte budget.
    const achieved = targetBytes ? best.size <= targetBytes : null;
    if (targetBytes && !achieved) throw new Error(`Target size ${options.targetKB} KB could not be reached. Smallest valid output is ${Utils.formatBytes(best.size)}. Increase the target size to enable download.`);
    // Final independent verification: this is the exact Blob assigned to the result and download.
    await verify(best);
    return {
      blob: best, type: best.type, width: bestWidth, height: bestHeight,
      originalWidth, originalHeight, quality: Math.round(bestQuality * 100),
      target: targetBytes, targetKB: targetBytes ? Number(options.targetKB) : null,
      achieved, bestAchievableSize: best.size,
      note: type === 'image/png' ? 'PNG output is lossless Canvas encoding; browser Canvas does not provide palette quantization.' : type === 'image/bmp' ? 'BMP output is uncompressed 24-bit bitmap.' : type === 'application/pdf' ? 'PDF output contains one compressed image page.' : ''
    };
  }
};
