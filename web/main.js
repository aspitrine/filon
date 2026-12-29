// Pont entre le navigateur et le module Blood : entrées, interface, son et sauvegarde.
// Aucune règle du jeu ici ; elles sont toutes dans game/*.blood.
const $ = (id) => document.getElementById(id);
const canvas = $("view");
const coarse = matchMedia("(pointer: coarse)").matches;

const ITEM = ["", "Minerai de fer", "Minerai de cuivre", "Calcaire", "Charbon", "Lingot de fer", "Lingot de cuivre", "Lingot d'acier", "Plaque de fer", "Tige de fer", "Vis",
  "Fil de cuivre", "Câble", "Béton", "Plaque renforcée", "Rotor", "Tube d'acier", "Châssis", "Stator", "Moteur"];
const KIND = ["", "Foreuse", "Convoyeur", "Fonderie", "Constructeur", "Répartiteur", "Assembleuse", "Centrale à charbon", "Croisement", "Base", "Démonter", "Élévateur", "Buggy", "Bateau"];
const ABOUT = { 1: "Extrait le minerai d'un gisement. Les gisements riches, loin de la plaine, en donnent deux fois plus.", 2: "Transporte les objets, et vous avec. Changez sa hauteur pour franchir une ligne, une machine ou un cours d'eau.", 3: "Fond le minerai en lingots.", 4: "Fabrique une pièce à partir d'un seul ingrédient.", 5: "Partage une ligne entre plusieurs sorties, ou en réunit plusieurs.", 6: "Assemble deux ingrédients en une pièce complexe.", 7: "Brûle du charbon et fournit 75 MW.", 12: "Rapide et léger, il saute les bosses et renverse les arbustes. S'arrête devant l'eau.", 13: "Pour la rivière, le lac et l'océan. À mettre à l'eau depuis la rive." };
const GROUPS = [["Production", [1, 3, 4, 6]], ["Logistique", [2, 5]], ["Énergie", [7, 19, 20, 21]], ["Véhicules", [12, 13]]];
const SOLAR = 19, WIND = 20, BATTERY = 21, SOURCES = [SOLAR, WIND];
Object.assign(KIND, { 19: "Panneau solaire", 20: "Éolienne", 21: "Batterie" });
Object.assign(ABOUT, { 19: "Du courant sans combustible, mais moins qu'une centrale. Meilleur au désert, moins bon en forêt et dans les marais.",
  20: "Tient sur une pente douce ou un sommet. Plus on monte, plus elle produit ; le vent monte et retombe doucement.",
  21: "Se charge avec le courant en trop et comble le manque. Toutes les batteries forment une seule réserve." });
const DRONE_PORT = 29, TELEPORTER = 30;
Object.assign(KIND, { 29: "Port de fret", 30: "Téléporteur" });
Object.assign(ABOUT, { 29: "Reliez-en deux : des convoyeurs remplissent le départ, un drone porte les objets à l'arrivée, qui les ressort.",
  30: "Montez sur la plate-forme et utilisez-la pour rejoindre un autre téléporteur." });
GROUPS.push(["Transport", [29, 30]]);
const PLACE = [["Plaine d'atterrissage", "#6e7d3c"], ["Dunes d'ambre", "#dcaf64"], ["Forêt géante", "#285f2d"], ["Monts gelés", "#e1e8f0"], ["Marais", "#5f694b"], ["Océan", "#2a8fa8"]];
const UPGRADE = [["Mèches trempées", "foreuses 50 % plus rapides"], ["Rouleaux huilés", "convoyeurs 50 % plus rapides"], ["Cellule de secours", "30 MW de plus"], ["Bottes à ressort", "course et saut améliorés"], ["Grand réservoir", "propulseur deux fois plus endurant"], ["Moteur gonflé", "véhicules 35 % plus rapides"], ["Gants assistés", "gestes à la main deux fois plus rapides"], ["Recycleur", "trois fois plus d'oxygène"]];
const LEVEL = ["au sol", "1er étage", "2e étage"];
const ORDER = ["Première coulée", "Outillage", "Électrification", "Assemblage", "Acier", "Décollage"];
const NEWS = ["", "Constructeur et répartiteur débloqués", "Cuivre, vis, câble, béton et centrale débloqués", "Assembleuse, solaire et éolien débloqués", "Acier, tubes, châssis et batteries débloqués", "Stator et moteur débloqués"];
const MINER = 1, BELT = 2, SMELTER = 3, GENERATOR = 7, ROUTER = 5, CROSS = 8, HUB = 9, REMOVE = 10, LIFT = 11, BUGGY = 12, BOAT = 13;
const RUN = 1, JUMP = 2, CROUCH = 4, CALM = 8, DIG = 1, DISMANTLE = 2, CRAFT = 3, SEARCH = 4, JET_TIER = 3;
// Plans : six nombres par bâtiment. Zones : modes et commandes de `g_zone`, et places dans l'image.
const PLAN_WORDS = 6 * 400;
const Z = { START: 1, END: 2, SET: 3, STAMP: 4, OFF: 0, REMOVE: 2, COPY: 3, PASTE: 4 }, PLAN_MAX = 400;
const STAMP = { NONE: 0, OK: 1, BLOCKED: 2, LACKING: 3, LOCKED: 4, FULL: 5 };
let ZONE;
const R = { NOTHING: 0, PLACED: 1, BLOCKED: 2, LACKING: 3, STARTED: 4, REMOVED: 5, OPENED: 6, GAINED: 7, FOUND: 8 };
const SAVE = "filon.save";
const number = new Intl.NumberFormat("fr-FR");

// ── Module Blood ────────────────────────────────────────────────────────────
async function loadGame() {
  const bytes = Uint8Array.from(atob(WASM_BASE64), (c) => c.charCodeAt(0));
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const w = instance.exports;
  w.__wasm_call_ctors?.();
  const alloc = (n) => { const p = w.blood_alloc(n, 16) >>> 0; if (!p) throw new Error("Mémoire insuffisante."); return p; };
  const size = w.g_size(), kept = w.g_kept(), frameFloats = w.g_frame(), scratchFloats = LAND * LAND * 8;
  const world = alloc(size), frame = alloc(frameFloats * 4), scratch = alloc(scratchFloats * 4);
  let pixels = 0;
  const view = (p, n) => new Float32Array(w.memory.buffer, p, n);
  readLayout(view(scratch, w.g_layout(scratch, scratchFloats) >>> 0).slice());
  ZONE = EXTRA + 32;
  // La première ligne des tables donne leur largeur, le nombre de cristaux, puis le nombre de lignes de chacune.
  const table = view(scratch, w.g_tables(scratch, scratchFloats) >>> 0).slice(), [width, gems, ...sizes] = table;
  let next = 1;
  const [items, recipes, kinds, orders, looks, nodes, wrecks] = sizes.slice(0, 7).map((count) =>
    Array.from({ length: count }, () => table.subarray(next * width, ++next * width)));
  /** Les lots (objet, quantité) rangés à partir de la place `from`, sans les vides. */
  const lots = (r, from, count) => Array.from({ length: count }, (_, k) => [r[from + 2 * k], r[from + 2 * k + 1]]).filter(([, q]) => q > 0);
  const words = (d) => { new Uint32Array(w.memory.buffer, scratch, d.length).set(d); return scratch; };
  return {
    frameFloats, size, gems,
    /** Taille de la plus grande sauvegarde connue, toutes versions confondues. */
    limit: Math.max(kept, w.g_size_v1(), w.g_size_v2(), w.g_size_v3()),
    color: (i) => { const s = (v) => Math.round(255 * Math.min(1, v) ** (1 / 2.2)); const [r, g, b] = items[i]; return `rgb(${s(r)} ${s(g)} ${s(b)})`; },
    recipes: recipes.map((r, id) => ({ id, machine: r[0], tier: r[1], time: r[2], out: r[3], n: r[4], in: lots(r, 5, 4) })),
    kinds: kinds.map((r, k) => ({ tier: r[0], watts: r[1], gives: r[2], store: r[9], cost: lots(r, 3, 3), half: looks[k][6] })),
    orders: orders.map((r) => lots(r, 3, 3)),
    paint: (k) => Array.from(looks[k].subarray(0, 3)),
    /** Modèles de l'icône d'un bâtiment. */
    parts: (k) => Array.from(looks[k].subarray(4, 4 + looks[k][3])),
    itemLook: (i) => ({ model: items[i][3], color: Array.from(items[i].subarray(0, 3)) }),
    nodes: nodes.map((r) => ({ x: r[0] + 0.5, z: r[1] + 0.5, item: r[2], rich: r[3] === 1 })),
    wrecks: wrecks.map((r) => ({ x: r[0], z: r[1] })),
    reset: (seed) => { w.g_reset(world, seed); w.g_shape(world); },
    hold: (what, arg, dt) => w.g_hold(world, what, arg, dt) >>> 0,
    warp: (x, z) => w.g_warp(world, x, z),
    board: () => w.g_board(world) === 1,
    pack: () => w.g_pack(world) === 1,
    seen() { w.g_seen(world, scratch, scratchFloats); return view(scratch, 4096); },
    walk: (f, s, flags, dt) => w.g_walk(world, f, s, flags, dt),
    simulate: (dt) => w.g_simulate(world, dt),
    look: (x, y) => w.g_look(world, x, y),
    fov: (extra) => w.g_fov(world, extra),
    drone: (on) => w.g_drone(world, on ? 1 : 0),
    zoom: (k) => w.g_zoom(world, k),
    pick: (x, y, a) => w.g_pick(world, x, y, a),
    tool: (t) => w.g_tool(world, t),
    click: () => w.g_click(world) >>> 0,
    height: (z) => w.g_height(world, z),
    sample: () => w.g_sample(world) === 1,
    setup: (paste) => w.g_setup(world, paste ? 1 : 0) >>> 0,
    undo: () => w.g_undo(world) >>> 0,
    zone: (what) => w.g_zone(world, what) >>> 0,
    /** Plans : listes d'entiers, que Blood écrit, vérifie et prend en main. */
    planWrite() { const n = w.g_plan_write(world, scratch, scratchFloats) >>> 0; return Array.from(new Uint32Array(w.memory.buffer, scratch, n)); },
    planCheck: (d) => d.length <= PLAN_WORDS && w.g_plan_check(words(d), d.length) === 1,
    planRead: (d) => d.length <= PLAN_WORDS && w.g_plan_read(world, words(d), d.length) === 1,
    zoneInfo() {
      w.g_zone_info(world, scratch, scratchFloats);
      const v = view(scratch, 7 + sizes[0]);
      return { mode: v[0], count: v[1], skipped: v[2], blocked: v[3], unset: v[4], n: v[5], tier: v[6], cost: Array.from(v.subarray(7), (n, item) => [item, n]).filter(([, n]) => n > 0) };
    },
    rotate: (turn = 1) => w.g_rotate(world, turn),
    setRecipe: (id, r) => w.g_recipe(world, id, r) === 1,
    ship: () => w.g_ship(world) === 1,
    draw(a) { w.g_draw(world, a, frame, frameFloats); return view(frame, frameFloats); },
    /** Production et consommation par objet : débits, et courbes des dernières minutes. */
    flows() {
      w.g_flows(world, scratch, scratchFloats);
      const [points, filled, width] = view(scratch, 3), all = view(scratch + 12, items.length * width);
      return { filled, rows: items.map((_, i) => { const r = all.subarray(i * width, (i + 1) * width); return { item: i, made: r[0], used: r[1], gives: r.subarray(2, 2 + points), takes: r.subarray(2 + points) }; }) };
    },
    /** Machines arrêtées : le nombre par raison, puis chacune. */
    halts() {
      const all = view(scratch, w.g_halts(world, scratch, scratchFloats) >>> 0), count = Array.from(all.subarray(0, 7));
      return { count, list: Array.from({ length: (all.length - 7) / 4 }, (_, i) => ({ id: all[7 + 4 * i], x: all[8 + 4 * i], z: all[9 + 4 * i], why: all[10 + 4 * i] })) };
    },
    /** Repères de la carte (voir `g_mark`) : la liste, puis les actions. */
    marks() { const n = w.g_marks(world, scratch, scratchFloats) >>> 0, v = view(scratch, n); return Array.from({ length: n / 5 }, (_, i) => ({ id: v[5 * i], x: v[5 * i + 1], z: v[5 * i + 2], color: v[5 * i + 3], followed: v[5 * i + 4] === 1 })); },
    mark: (what, id = 0, value = 0, x = 0, z = 0) => w.g_mark(world, what, id, value, x, z) >>> 0,
    /** Téléporteurs : courant suffisant, et les destinations. */
    teleports() {
      const n = w.g_teleports(world, scratch, scratchFloats) >>> 0, v = view(scratch, n);
      return { powered: v[0] === 1, list: Array.from({ length: (n - 1) / 6 }, (_, i) => { const [id, code, x, z, d, free] = v.subarray(1 + 6 * i, 7 + 6 * i); return { id, code, x, z, d, free: free === 1 }; }) };
    },
    teleport: (id) => w.g_teleport(world, id) >>> 0,
    /** Ports de fret, leurs distances et durées comptées depuis `from` ; contenu de l'un ; liaison. */
    ports(from = 0) {
      const n = w.g_ports(world, from, scratch, scratchFloats) >>> 0, v = view(scratch, n), row = v[3];
      return { rate: v[1], flying: v[2], list: Array.from({ length: v[0] }, (_, i) => { const [id, code, x, z, dest, link, targeted, held, load, phase, leg, dx, dz, why, d, along] = v.subarray(4 + row * i, 4 + row * (i + 1)); return { id, code, x, z, dest, link, targeted: targeted === 1, n: held, load, phase, leg, dx, dz, why, d, along }; }) };
    },
    port: (id) => view(scratch, w.g_port(world, id, scratch, scratchFloats) >>> 0),
    link: (from, to) => w.g_link(world, from, to) >>> 0,
    terrain() { return view(scratch, (w.g_terrain(world, scratch, scratchFloats) >>> 0) * 8); },
    model(id) { return view(scratch, (w.g_model(id, scratch, scratchFloats) >>> 0) * 8); },
    base: (id) => w.g_base(id) >>> 0,
    texture(which, side) { const n = side * side * 4; pixels ||= alloc(1024 * 1024 * 4); w.g_texture(which, pixels, n); return new Uint8Array(w.memory.buffer, pixels, n); },
    bytes: () => new Uint8Array(w.memory.buffer, world, kept),
    /** Charge une sauvegarde, en convertissant celles des versions précédentes. Faux si elle est illisible. */
    restore(b) {
      const version = this.readable(b);
      if (!version) return false;
      let ok = true;
      if (version === w.g_version()) this.bytes().set(b);
      else {
        const old = alloc(b.length);
        new Uint8Array(w.memory.buffer, old, b.length).set(b);
        ok = w[`g_from_v${version}`](old, world) === 1;
        w.blood_free(old, b.length);
      }
      w.g_shape(world);
      w.g_tool(world, 0);
      return ok;
    },
    /** Version de la sauvegarde, ou 0 si elle n'est pas reconnue. */
    readable(b) { const v = new DataView(b.buffer, b.byteOffset).getUint32(0, true); return b.length === { 1: w.g_size_v1(), 2: w.g_size_v2(), 3: w.g_size_v3(), [w.g_version()]: kept }[v] ? v : 0; },
  };
}

// ── Sauvegarde : la mémoire de la partie, compressée ────────────────────────
async function squeeze(bytes, Stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream("gzip"))).arrayBuffer()); }
async function save(bytes = game.bytes().slice()) {
  try {
    const z = await squeeze(bytes, CompressionStream);
    let s = "";
    for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
    localStorage.setItem(SAVE, btoa(s));
    return true;
  } catch (e) { console.warn("Sauvegarde impossible", e); return false; }
}
async function readSave() {
  try {
    const s = localStorage.getItem(SAVE);
    if (!s) return null;
    const b = await squeeze(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), DecompressionStream);
    return game.readable(b) ? b : null;
  } catch { return null; }
}

// ── Fichiers de partie : la même chose, sans le codage du navigateur ────────
async function exportGame() {
  const z = await squeeze(game.bytes().slice(), CompressionStream), a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([z], { type: "application/gzip" }));
  a.download = `filon-${new Date().toLocaleDateString("sv")}.filon`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/** Les octets d'une partie, ou null. La décompression s'arrête dès qu'elle dépasse la plus grande sauvegarde. */
async function readFile(file) {
  if (file.size > game.limit + 65536) return null;
  try {
    // Par petits morceaux : d'un seul coup, un fichier piégé se déploierait en mémoire avant qu'on le compte.
    let at = 0, length = 0;
    const drip = new ReadableStream({ async pull(c) { if (at >= file.size) c.close(); else c.enqueue(new Uint8Array(await file.slice(at, (at += 4096)).arrayBuffer())); } });
    const reader = drip.pipeThrough(new DecompressionStream("gzip")).getReader(), parts = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((length += value.length) > game.limit) { reader.cancel().catch(() => {}); return null; }
      parts.push(value);
    }
    const b = new Uint8Array(await new Blob(parts).arrayBuffer());
    return game.readable(b) ? b : null;
  } catch { return null; }
}

// ── Son ─────────────────────────────────────────────────────────────────────
const sound = (() => {
  let ctx, out, hum, engine, motor, wash, resting = 0, muted = false, volume = 1;
  try { muted = localStorage.getItem("filon.mute") === "1"; } catch {}
  /** Coupé ou en pause, le son n'est plus calculé du tout, une fois les derniers échos éteints. */
  const rest = () => { clearTimeout(resting); resting = setTimeout(() => ctx?.suspend(), 1500); };
  const wake = () => { clearTimeout(resting); if (muted) rest(); else ctx?.resume(); };
  const level = () => (muted ? 0 : 0.5 * volume);
  function tone(type, f0, f1, dur, vol, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  /** Souffle filtré : pas, chocs, éclaboussures. */
  function puff(freq, dur, vol, delay = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = hiss;
    b.type = "bandpass"; b.frequency.value = freq; b.Q.value = 0.8;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b).connect(g).connect(out);
    s.start(t, Math.random(), dur);
  }
  let hiss;
  return {
    get muted() { return muted; },
    volume(v) { volume = v; out?.gain.setTargetAtTime(level(), ctx.currentTime, 0.02); },
    unlock() {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createGain();
        out.gain.value = level();
        out.connect(ctx.destination);
        // Ronronnement de l'usine, proportionnel au courant consommé.
        hum = ctx.createGain();
        hum.gain.value = 0;
        const low = ctx.createBiquadFilter();
        low.frequency.value = 170;
        for (const f of [49, 73.7]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.connect(low); o.start(); }
        low.connect(hum).connect(out);
        hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = hiss.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        // Moteur du véhicule, et souffle continu : vent, eau ou propulseur.
        motor = ctx.createGain(); motor.gain.value = 0;
        engine = ctx.createOscillator(); engine.type = "sawtooth"; engine.frequency.value = 40;
        const soft = ctx.createBiquadFilter(); soft.frequency.value = 420;
        engine.connect(soft).connect(motor).connect(out); engine.start();
        const air = ctx.createBufferSource(), band = ctx.createBiquadFilter();
        air.buffer = hiss; air.loop = true; band.frequency.value = 500;
        wash = { gain: ctx.createGain(), band }; wash.gain.gain.value = 0;
        air.connect(band).connect(wash.gain).connect(out); air.start();
      }
      wake();
    },
    rest,
    /** Ambiance continue : régime du moteur, souffle et sa hauteur. */
    ambience(speed, riding, blow, tone) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(38 + Math.abs(speed) * 5.2, t, 0.08);
      motor.gain.setTargetAtTime(riding ? 0.10 + Math.abs(speed) * 0.004 : 0, t, 0.1);
      wash.gain.gain.setTargetAtTime(blow, t, 0.12);
      wash.band.frequency.setTargetAtTime(tone, t, 0.12);
    },
    step(wet) { puff(wet ? 900 : 260 + Math.random() * 120, 0.09, 0.32); },
    land() { puff(150, 0.2, 0.7); tone("sine", 90, 45, 0.14, 0.4); },
    dig() { puff(1500, 0.07, 0.5); tone("square", 190, 120, 0.05, 0.16); },
    bump() { puff(220, 0.25, 0.9); tone("triangle", 120, 50, 0.18, 0.5); },
    gem() { [880, 1175, 1568].forEach((f, i) => tone("sine", f, f, 0.3, 0.22, i * 0.06)); },
    discover() { [262, 392, 523, 659].forEach((f, i) => tone("triangle", f, f, 0.9, 0.2, i * 0.13)); },
    hum(v) { if (!muted) hum?.gain.setTargetAtTime(v, ctx.currentTime, 0.4); },
    toggle() { muted = !muted; out?.gain.setTargetAtTime(level(), ctx.currentTime, 0.02); wake(); try { localStorage.setItem("filon.mute", muted ? "1" : "0"); } catch {} },
    act(r) {
      if (r === R.PLACED) { tone("triangle", 210, 90, 0.13, 0.5); tone("sawtooth", 180, 720, 0.45, 0.07, 0.03); puff(2400, 0.4, 0.08, 0.05); }
      if (r === R.STARTED) tone("triangle", 420, 520, 0.07, 0.25);
      if (r === R.REMOVED) tone("triangle", 260, 520, 0.12, 0.3);
      if (r === R.BLOCKED || r === R.LACKING) tone("square", 130, 95, 0.14, 0.14);
    },
    ship() { [392, 494, 587, 784].forEach((f, i) => tone("triangle", f, f, 0.35, 0.35, i * 0.09)); },
    launch() { tone("sawtooth", 38, 90, 6, 0.6); tone("sawtooth", 55, 120, 6, 0.4); },
  };
})();

/*INTERFACE*/
try {
  game = await loadGame();
  game.reset(77);
  saved = await readSave();
  $("cont").hidden = !saved;
  renderer = makeRenderer(canvas, game);
  makeIcons(); paintMap(); bindPanels(); bindPlans(); bindTransport(); buildBar(); bindButtons(); bindKeys(); bindMouse(); bindTouch();
  addEventListener("blur", () => keys.clear());
  document.addEventListener("visibilitychange", () => { if (document.hidden) { panel()?.close(); pause(); } });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); save().then(() => location.reload()); });
  f = game.draw(1);
  show("menu");
  last = performance.now();
  requestAnimationFrame(frame);
  // Pour expérimenter depuis la console du navigateur.
  globalThis.filon = {
    /** Déplace le joueur : utile pour les essais. */
    warp: (x, z, yaw, pitch) => { game.warp(x, z); const [a, b] = [Math.atan2(f[62], f[60]), Math.asin(f[61])]; game.look(Math.atan2(Math.sin(yaw - a), Math.cos(yaw - a)), pitch - b); }, game, state: () => state, status: () => Array.from(f.subarray(36, HEADER)) };
} catch (e) {
  console.error(e);
  for (const id of ["menu", "pause", "win", "hud"]) $(id).hidden = true;
  $("failP").textContent = e.message;
  $("fail").hidden = false;
}
