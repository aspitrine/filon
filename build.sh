#!/bin/sh
# Construit dist/filon.html (page autonome) et dist/pwa/ (version installable hors ligne).
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
if [ -z "${BLOOD_WASM_LD:-}" ]; then
  BLOOD_WASM_LD=$(command -v wasm-ld || ls /opt/homebrew/opt/lld*/bin/wasm-ld 2>/dev/null | head -1 || true)
  [ -n "$BLOOD_WASM_LD" ] || { echo "wasm-ld introuvable : brew install lld" >&2; exit 1; }
  export BLOOD_WASM_LD
fi
mkdir -p dist dist/pwa/icons
(cd game && blood build filon.root --target wasm32-unknown-unknown --emit cdylib -o ../dist/filon.wasm)
node - <<'JS'
const fs = require("fs");
const crypto = require("crypto");
const zlib = require("zlib");

const wasm = fs.readFileSync("dist/filon.wasm");
const bundleMain = () =>
  fs.readFileSync("web/render.js", "utf8") +
  fs.readFileSync("web/main.js", "utf8")
    .replace("/*SOUND*/", () => fs.readFileSync("web/sound.js", "utf8"))
    .replace("/*INTERFACE*/", () => fs.readFileSync("web/settings.js", "utf8") + fs.readFileSync("web/ui.js", "utf8") + fs.readFileSync("web/transport.js", "utf8"))
    .replace("/*GAMEPAD*/", () => fs.readFileSync("web/gamepad.js", "utf8"))
    .replace("/*PWA*/", () => fs.readFileSync("web/pwa.js", "utf8"));

const mainJs = bundleMain();
const template = fs.readFileSync("web/index.html", "utf8");

// 1. Version autonome (un seul fichier HTML ouvrable d'un double-clic).
const standalone = template
  .replace("/*PWA_HEAD*/\n", "")
  .replace("/*WASM*/", () => `const WASM_BASE64="${wasm.toString("base64")}";`)
  .replace("/*MAIN*/", () => mainJs);
fs.writeFileSync("dist/filon.html", standalone);

// 2. Version PWA (fichiers statiques pour hébergement HTTPS et jeu hors ligne).
const pwaHead = [
  '<link rel="manifest" href="./manifest.webmanifest">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="Filon">',
  '<link rel="apple-touch-icon" sizes="180x180" href="./icons/icon-180.png">',
  '<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">',
].join("\n");

const pwaHtml = template
  .replace("/*PWA_HEAD*/", () => pwaHead)
  .replace("/*WASM*/", () => `const WASM_URL="./filon.wasm";`)
  .replace("/*MAIN*/", () => mainJs);

fs.writeFileSync("dist/pwa/index.html", pwaHtml);
fs.copyFileSync("dist/filon.wasm", "dist/pwa/filon.wasm");
const manifest = fs.readFileSync("web/manifest.webmanifest", "utf8");
fs.writeFileSync("dist/pwa/manifest.webmanifest", manifest);

// Icônes PNG générées sans dépendance externe (motif Filon : ardoise + or industriel).
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function makeIcon(size, maskable) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const bg = [24, 27, 30], panel = [36, 41, 46], gold = [245, 147, 49], goldHi = [255, 186, 98], ink = [241, 239, 234];
  const pad = maskable ? 0.16 : 0.08;
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 4);
    raw[row] = 0;
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      let c = bg;
      // Cadre chanfreiné intérieur
      const dx = Math.abs(nx - 0.5), dy = Math.abs(ny - 0.5);
      const box = Math.max(dx, dy), diag = dx + dy;
      if (box < 0.5 - pad * 0.5 && diag < 0.86 - pad * 0.6) c = panel;
      // Bordure or en haut
      const inInner = nx >= pad + 0.04 && nx <= 1 - pad - 0.04 && ny >= pad + 0.04 && ny <= 1 - pad - 0.04;
      if (inInner) {
        // Coordonnées normalisées dans la zone du glyphe (0..1)
        const gx = (nx - pad) / (1 - 2 * pad), gy = (ny - pad) / (1 - 2 * pad);
        // Lettre géométrique "F" + losange minéral doré
        const stem = gx >= 0.22 && gx <= 0.40 && gy >= 0.16 && gy <= 0.84;
        const topBar = gx >= 0.22 && gx <= 0.78 && gy >= 0.16 && gy <= 0.32;
        const midBar = gx >= 0.22 && gx <= 0.64 && gy >= 0.44 && gy <= 0.58;
        const gem = Math.abs(gx - 0.68) + Math.abs(gy - 0.73) <= 0.13;
        if (stem || topBar || midBar) c = gy < 0.24 ? goldHi : gold;
        else if (gem) c = ink;
      }
      const o = row + 1 + x * 4;
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
for (const [name, size, maskable] of [
  ["icon-180.png", 180, false],
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-512-maskable.png", 512, true],
]) fs.writeFileSync(`dist/pwa/icons/${name}`, makeIcon(size, maskable));

// Service Worker versionné automatiquement par empreinte du build.
const hash = crypto.createHash("sha256").update(pwaHtml).update(wasm).update(manifest).digest("hex").slice(0, 10);
const sw = fs.readFileSync("web/sw.js", "utf8").replace("/*VERSION*/", hash);
fs.writeFileSync("dist/pwa/sw.js", sw);

console.log(`dist/filon.html : ${Math.round(standalone.length / 1024)} Ko, dont ${Math.round(wasm.length / 1024)} Ko de WebAssembly`);
console.log(`dist/pwa/       : index.html ${Math.round(pwaHtml.length / 1024)} Ko + filon.wasm ${Math.round(wasm.length / 1024)} Ko (cache filon-${hash})`);
JS
