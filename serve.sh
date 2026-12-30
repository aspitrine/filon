#!/bin/sh
# Petit serveur statique local pour tester dist/pwa/ (Service Worker + PWA sur localhost).
set -eu
cd "$(dirname "$0")"
PORT="${1:-8080}"
[ -f dist/pwa/index.html ] || ./build.sh
node - "$PORT" <<'JS'
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.resolve("dist/pwa");
const port = Number(process.argv[2]) || 8080;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};
http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const file = path.resolve(root, rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end("Not found"); return;
  }
  const ext = path.extname(file);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": ext === ".js" && path.basename(file) === "sw.js" ? "no-cache" : "public, max-age=3600",
  });
  fs.createReadStream(file).pipe(res);
}).listen(port, "0.0.0.0", () => {
  console.log(`Filon PWA : http://localhost:${port}/`);
});
JS
