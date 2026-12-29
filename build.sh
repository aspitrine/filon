#!/bin/sh
# Construit dist/filon.html : une page autonome, à ouvrir d'un double-clic.
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
if [ -z "${BLOOD_WASM_LD:-}" ]; then
  BLOOD_WASM_LD=$(command -v wasm-ld || ls /opt/homebrew/opt/lld*/bin/wasm-ld 2>/dev/null | head -1 || true)
  [ -n "$BLOOD_WASM_LD" ] || { echo "wasm-ld introuvable : brew install lld" >&2; exit 1; }
  export BLOOD_WASM_LD
fi
mkdir -p dist
(cd game && blood build filon.root --target wasm32-unknown-unknown --emit cdylib -o ../dist/filon.wasm)
node - <<'JS'
const fs = require("fs");
const wasm = fs.readFileSync("dist/filon.wasm");
const html = fs.readFileSync("web/index.html", "utf8")
  .replace("/*WASM*/", () => `const WASM_BASE64="${wasm.toString("base64")}";`)
  .replace("/*MAIN*/", () => fs.readFileSync("web/render.js", "utf8") + fs.readFileSync("web/main.js", "utf8").replace("/*SOUND*/", () => fs.readFileSync("web/sound.js", "utf8")).replace("/*INTERFACE*/", () => fs.readFileSync("web/settings.js", "utf8") + fs.readFileSync("web/ui.js", "utf8") + fs.readFileSync("web/transport.js", "utf8")));
fs.writeFileSync("dist/filon.html", html);
console.log(`dist/filon.html : ${Math.round(html.length / 1024)} Ko, dont ${Math.round(wasm.length / 1024)} Ko de WebAssembly`);
JS
