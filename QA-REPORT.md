# Photo Compressor V3.1 — QA report

Date: 2026-11-29

## Source and static checks executed

| Check | Result | Evidence / notes |
|---|---|---|
| Inspect existing V2 archive and source architecture | PASS | Reviewed `index.html`, `js/app.js`, `js/compressor.js`, `js/ui.js`, `js/utils.js`, CSS, README and assets from the supplied-in-context V2 archive. |
| Preserve original V2 project | PASS | Created a separate `Photo-Compressor-V3-original-backup` directory before editing; source V2 archive remains unchanged. |
| JavaScript syntax (`node --check`) | PASS | Executed against all four JavaScript source files after edits. |
| Target bytes calculation | PASS (source inspection) | `Math.floor(Number(options.targetKB) * 1024)`; final comparison uses actual Blob size. |
| MIME type and file signature guards | PASS (source inspection) | JPEG, PNG, WebP, AVIF, BMP and PDF signatures are checked before result acceptance. |
| Download Blob-size guard | PASS (source inspection) | Download checks exact Blob MIME, extension, and equality with displayed `outputSize`. |
| Target-engine unit harness (synthetic Canvas/Blob mock) | PASS | Executed target cases at 10, 20, 50, 100, 200, 500 and 1,024 KB plus PNG 10 KB; the engine result flag matched the generated mock Blob byte count in every case. This is an algorithm unit test, not a real browser encoder test. |
| No ZIP creation or ZIP download code | PASS (source inspection) | No ZIP library or ZIP generation/download path remains in the application source. |
| Branding in application source | PASS | Visible title, header, metadata, footer, and docs updated to Photo Compressor. |
| Local HTTP server process | STARTED | Python HTTP server process was started on port 8765; browser navigation was blocked by the environment's administrator policy. |

## Synthetic target-engine unit results (not real image encodes)

The compressor function was executed in Node with a deterministic mocked Canvas encoder returning synthetic Blobs. This validates target-byte control flow and actual-byte comparisons only; it does **not** validate Canvas encoding quality, real image output, or browser download behavior.

| Target | Mock Blob size | Achieved | Dimensions |
|---:|---:|---|---:|
| 10 KB (10,240 B) | 10,233 B | Yes | 365 × 243 |
| 20 KB (20,480 B) | 16,679 B | Yes | 377 × 251 |
| 50 KB (51,200 B) | 51,175 B | Yes | 810 × 540 |
| 100 KB (102,400 B) | 83,029 B | Yes | 843 × 562 |
| 200 KB (204,800 B) | 204,618 B | Yes | 1,800 × 1,200 |
| 500 KB (512,000 B) | 378,120 B | Yes | 1,800 × 1,200 |
| 1 MB (1,048,576 B) | 378,120 B | Yes | 1,800 × 1,200 |
| PNG 10 KB (10,240 B) | 8,341 B | Yes | 203 × 135 |

The PNG mock row only tests dimension reduction and byte comparison; it does not represent palette quantization.

## Browser test execution status

A Playwright/Chromium run was attempted against both the local HTTP URL and the local `file://` URL. Chromium returned `net::ERR_BLOCKED_BY_ADMINISTRATOR` for both navigations. Consequently, the following tests were **not executed** and are not reported as passed:

| Requested test | Status |
|---|---|
| 10 KB, 20 KB, 50 KB, 100 KB, 200 KB, 500 KB, 1 MB target size against real image files | NOT RUN — browser navigation blocked |
| Compare target bytes → actual Blob bytes → downloaded file bytes | NOT RUN — browser navigation blocked |
| JPG input → WebP | NOT RUN |
| PNG input → optimized PNG | NOT RUN; true palette quantization is not implemented |
| PNG input → JPEG | NOT RUN |
| JPEG input → AVIF | NOT RUN; encoder depends on browser support |
| Large image to 10 KB | NOT RUN |
| Multiple image compression | NOT RUN |
| Individual download | NOT RUN |
| Download All separate files | NOT RUN |
| Touch / mouse comparison slider | NOT RUN |
| Mobile layout and dark mode | NOT RUN |
| Unsupported and corrupted input rejection | NOT RUN |

## Known limitations

1. **PNG quantization:** Canvas PNG encoding is lossless and does not offer palette quantization. The app does not falsely claim pngquant-style optimization. PNG target mode may reduce dimensions; if it cannot reach the target, the item becomes an error and no oversized download is offered.
2. **Output formats:** JPEG, PNG and WebP use browser Canvas encoders; AVIF is offered only when a runtime probe validates it. BMP uses a built-in 24-bit encoder. PDF output creates a single-page PDF containing the compressed image. GIF/TIFF/ICO output encoders are not included.
3. **Additional input decoders:** Input is accepted only if the browser can actually decode the image. HEIC/HEIF and TIFF are not guaranteed. No WASM decoder is bundled.
4. **Animated GIF:** The browser image decoder exposes a still frame; animation is not retained. The user is warned before bitmap conversion.
5. **SVG:** SVG input is rasterized for bitmap output; vector-preserving SVG optimization is not implemented.
6. **DPI/EXIF:** Canvas does not guarantee preservation or a specific DPI value.
7. **Download permissions:** Browsers may block sequential multiple downloads until the user grants permission. The UI explains this and keeps individual download buttons available.

## Release recommendation

Treat this build as a V3 engineering preview, not fully browser-QA-certified production software. Before public deployment, run the browser test matrix in a normal desktop Chrome/Firefox/Safari environment and on at least one physical mobile device. Record actual byte counts for every target preset and compare downloaded file sizes against the result Blob sizes.


## V3.1 changes (2026-11-30)
- Strict target-size enforcement: oversized output is never made downloadable.
- Added built-in BMP output and single-page PDF output.
- Added clear format limitations for animated GIF and browser-dependent input decoding.
- BMP and PDF encoders passed synthetic unit checks; generated PDF structure was also accepted by `pdfinfo` as a one-page PDF.
- Static browser QA is still pending because browser navigation is blocked in this environment.
