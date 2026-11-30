# Photo Compressor V3.0

A privacy-first image compressor upgraded from the previous V2 project. The original HTML/CSS/Vanilla JavaScript architecture and visual design are retained; the brand is now **Photo Compressor**.

## Run locally

1. Extract the project folder.
2. Open a terminal in this folder (the folder containing `index.html`).
3. Run one of:

```bash
python -m http.server 8080
```

or

```bash
npx serve .
```

4. Visit `http://localhost:8080`.

A local HTTP server is recommended over opening the HTML file directly because browser security policies differ for `file://` URLs.

## V3 changes

- Target size is converted to bytes with `targetKB * 1024`.
- Each output candidate is measured using its actual `Blob.size`.
- Lossy formats use a binary quality search; if quality alone cannot meet the target, dimensions are progressively reduced proportionally.
- The final Blob is checked again for exact MIME type and file signature before it becomes downloadable.
- Target mode is now strict: a download is enabled only when the exact output Blob is at or below `targetKB * 1024`. If the requested limit cannot be reached, the item shows an error and no oversized file can be downloaded.
- Individual and Download All actions use the generated compressed Blob only. Download All triggers sequential individual downloads; it does not create an archive.
- Download-time guards compare the Blob MIME type, extension, and byte size with the displayed result.
- The file picker accepts common image extensions, but successful input support depends on the current browser's image decoder. Corrupt or unsupported files are rejected with an error.
- Animated GIF input is decoded by the browser as a still frame in this implementation; animation is not preserved and the UI warns about it.
- SVG input is rasterized by the browser when producing bitmap output. SVG-to-SVG vector optimization is not implemented.
- Output formats: JPEG/JPG, PNG, WebP, AVIF where the browser encoder is verified, BMP (built-in 24-bit encoder), and single-page PDF (a compressed image placed on a PDF page). Input decoding is browser-dependent: common raster images and GIF are supported only when the browser can decode them; animated GIF is reduced to a still frame. PDF, HEIC/HEIF, TIFF and SVG input decoding is not guaranteed and depends on browser support; this build does not bundle PDF.js or HEIC/TIFF decoders. SVG output is rasterized, not preserved as vector.

## Compression and format limitations

- Canvas PNG output is lossless and the Canvas API does not expose palette quantization. PNG target-size mode can reduce dimensions but cannot perform true pngquant-style palette optimization. It may be impossible to reach a small target without severe dimension reduction; the result is reported honestly.
- Canvas output does not guarantee source EXIF/DPI metadata preservation. No specific DPI is promised.
- JPEG output composites transparency onto white.
- AVIF availability varies by browser. The format is offered only if the browser's actual encoder output passes runtime checks.
- HEIC/HEIF, TIFF, SVG, AVIF, and other input types are only usable when the browser can decode the specific file. No external upload or remote decoder is used.
- The app limits input files to 20 MB, batch size to 50, and decoded image area to 40 megapixels at intake / 24 megapixels for the encoder canvas. Browser/device memory can impose lower practical limits.

## Privacy

Image bytes are processed locally in the browser. No image upload endpoint, account, or remote image API is used. Temporary object URLs are revoked when items are removed or the page is closed. Do not use this as a guarantee against browser extensions, operating-system backups, or browser-level caching outside the app's control.

## QA

See [`QA-REPORT.md`](./QA-REPORT.md) for executed checks and the remaining browser-level test matrix. Do not treat unexecuted browser tests as passed.

## SEO and hosting

- Replace the `YOUR-DOMAIN.example` placeholders in `index.html`, `robots.txt`, and `sitemap.xml` only after choosing a real deployment domain.
- Deploy the contents of this folder to Cloudflare Pages or another static host.
- HTTPS is recommended. No backend is required.

## Dependencies

No third-party runtime library is required. The application uses browser-native HTML, CSS, JavaScript, Canvas, Blob, and object URL APIs.
