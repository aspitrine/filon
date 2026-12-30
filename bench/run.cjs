const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const { execFileSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "filon-"));
process.on("exit", () => fs.rmSync(dir, { recursive: true, force: true }));
process.chdir(path.join(__dirname, ".."));
for (const name of ["game", "web", "build.sh"]) fs.cpSync(name, path.join(dir, name), { recursive: true });
fs.copyFileSync("bench/factory.blood", path.join(dir, "game/factory.blood"));
function edit(name, a, b) {
  const file = path.join(dir, name), s = fs.readFileSync(file, "utf8");
  if (!s.includes(a)) throw Error(a);
  fs.writeFileSync(file, s.replaceAll(a, () => b));
}
edit("game/exports.blood", "g_reset(mut w, 1)", "g_reset(mut w, 1)\n    g_factory(mut w, 1)");
edit("web/main.js", "frameFloats, size, gems,", "factory: big => w.g_factory(world, big), frameFloats, size, gems,");
edit("web/main.js", "globalThis.filon = {", "globalThis.filon = { run: " + run.toString() + ",");
for (const file of ["web/main.js", "web/ui.js"]) edit(file, "requestAnimationFrame(frame);", "");
// Les cases 41 et 42 de l’en-tête sont libres. Compter aussi les appels refusés par emit.
edit("game/scene.blood", "if n >= CAP[m].to_f32() { return }", `if n >= CAP[m].to_f32() {
        out[41] += 1.0
        if m == M_PUFF { out[42] += 1.0 }
        return
    }`);
edit("game/scene.blood", "if k >= ITEM_CAP { return }", "if k >= ITEM_CAP { out[41] += 1.0\n            return }");
edit("game/scene.blood", "    status(w, mut out)", "    out[41] = 0.0\n    out[42] = 0.0\n    status(w, mut out)");
execFileSync("./build.sh", { cwd: dir, stdio: "inherit" });

async function run({ big, air, night, samples }) {
  const gl = canvas.getContext("webgl2"), ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  if (!ext) throw Error("Chronomètre GPU indisponible");
  const now = () => performance.now(), next = () => new Promise(requestAnimationFrame);
  function stats(v) {
    v.sort((a, b) => a - b);
    return [0.5, 0.95].map(p => +v[Math.ceil(p * v.length) - 1].toFixed(3));
  }
  function time(fn, n = 20) {
    const times = [];
    for (let i = -10; i < samples; i++) {
      const t = now();
      for (let j = 0; j < n; j++) fn();
      if (i >= 0) times.push((now() - t) / n);
    }
    return stats(times);
  }
  function setup() {
    game.reset(77);
    const count = game.factory(big);
    if (!count || big && count !== 3900) throw Error("Usine incomplète " + count);
    game.time(night ? 0 : 0.5, 400);
    game.warp(48.5, 28.5);
    game.look(-Math.PI / 2 + 0.93, -0.12);
    game.drone(drone = air);
    if (air) game.zoom(2.5);
    for (let i = 0; i < 120; i++) game.simulate(TICK);
    return count;
  }
  const result = { big, air, night, frameBytes: game.frameFloats * 4, lost: 0, smokeLost: 0 };
  if (big) {
    game.reset(77);
    game.factory(2);
    for (let i = 0; i < 120; i++) game.simulate(TICK);
    const ore = game.draw(16 / 9);
    result.ore = ore[FIRST_COUNT + game.itemLook(1).model];
    result.oreLost = ore[41] - ore[42];
  }
  result.count = setup();
  result.sim = time(() => game.simulate(TICK), big ? 10 : 200);
  setup();
  result.draw = time(() => game.draw(16 / 9), 5);
  result.halts = time(() => game.halts());
  result.ports = time(() => game.ports());
  result.idle = game.halts().list.length;
  result.flying = game.ports().flying;
  begin();
  show("play");
  f = game.draw(16 / 9);
  const max = new Uint32Array(MODELS);
  const render = renderer.render;
  let q;
  renderer.render = () => {
    q = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    const image = render.call(renderer);
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    return image;
  };
  // Horloge identique à 60 Hz. Sous un panneau, seules les images réellement rendues ont une durée GPU.
  let clock = last = 10000;
  for (const mode of ["play", "map", "stats"]) {
    if (mode === "map") openMap();
    if (mode === "stats") openStats();
    const js = [], gpu = [], pending = [];
    for (let i = -15; i < samples; i++) {
      await next();
      q = null;
      const t = now();
      frame(clock += 1000 / 60);
      if (i >= 0) js.push(now() - t);
      result.lost = Math.max(result.lost, f[41]);
      result.smokeLost = Math.max(result.smokeLost, f[42]);
      if (q) pending.push([q, i]);
      for (let m = 0; m < MODELS; m++) max[m] = Math.max(max[m], f[FIRST_COUNT + m]);
    }
    for (const [query, i] of pending) {
      while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await next();
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error("GPU disjoint");
      if (i >= 0) gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
    result[mode] = [stats(js), stats(gpu)];
    if (mode === "map") result.refreshMap = time(refreshMap, 1);
    if (mode === "stats") result.refreshStats = time(() => { refreshFlows(); refreshFreight(); }, 1);
    panel()?.close();
  }
  renderer.render = render;
  result.kinds = Array.from(f.slice(TALLY, TALLY + 31));
  result.full = [];
  for (let m = 0; m < MODELS; m++) {
    const capacity = game.base(m + 1) - game.base(m);
    if (capacity && max[m] >= capacity) result.full.push(m);
  }
  result.smoke = max[PUFF];
  const times = [];
  for (let i = -2; i < 30; i++) {
    game.simulate(TICK);
    const t = now();
    if (!await save()) throw Error("Sauvegarde");
    if (i >= 0) times.push(now() - t);
  }
  result.save = stats(times);
  result.bytes = atob(localStorage.getItem(SAVE)).length;
  return result;
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--enable-webgl-developer-extensions"] });
  try {
    console.log(browser.version());
    for (const big of [1, 0]) for (const air of [false, true]) for (const night of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      page.on("pageerror", e => { throw e; });
      page.on("console", m => { if (m.type() === "error") throw Error(m.text()); });
      await page.goto(pathToFileURL(path.join(dir, "dist/filon.html")).href);
      await page.waitForFunction(() => !!globalThis.filon);
      const row = await page.evaluate(o => filon.run(o), { big, air, night, samples: Number(process.argv[2] || 90) });
      console.log(JSON.stringify(row));
      if (row.lost || row.oreLost) process.exitCode = 1;
      await page.close();
    }
  } finally { await browser.close(); }
})();
