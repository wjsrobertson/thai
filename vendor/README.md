# Third-party files, copied in as they were published

Copied 2026-12-03, at the user's request, for pairing devices by QR code (docs/backup.md, "The sync
key"). Nothing is fetched from elsewhere at run time. They're credited in Settings → About → Credits.
Don't edit them: replace a file with a newer release, checked against npm's published checksum as
these were.

| File | What | Version and source | Licence |
|---|---|---|---|
| `qrcode.mjs` | Makes QR codes | qrcode-generator 2.0.4 by Kazuhiko Arase, npm `qrcode-generator` (sha512 checked) | MIT, in the file's header |
| `jsQR.js` | Reads QR codes from camera frames where the browser can't (`BarcodeDetector`: Safari, Firefox) | jsQR 1.4.0 by Cosmo Wolfe, npm `jsqr` (sha512 checked) | Apache 2.0, `jsQR-LICENSE.txt` |
| `eff_large_wordlist.txt` | 7,776 words for the sync key's six | EFF's large wordlist (2016), eff.org/dice | CC BY 3.0 US |

"QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
