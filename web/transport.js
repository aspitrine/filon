// ── Transport et carte : repères, téléporteurs, fret ───────────────────────

// Repères : la liste vient de Blood ; les teintes et leurs noms sont ici.
const MARK = { ADD: 0, TINT: 1, DROP: 2, FOLLOW: 3 }, MARK_MAX = 16;
const TINTS = [["rouge", "#ff5a4d"], ["jaune", "#ffd21f"], ["vert", "#5fe08a"], ["bleu", "#4fb8ff"], ["violet", "#c98bff"], ["blanc", "#f1efea"]];
/** Repères posés, relus après chaque changement ; `markRev` avertit la boussole. */
let marks = [], markRev = 0, picked = 0;
/** Curseur de la carte au clavier, en mètres ; visible dès qu'on s'en sert. */
const cursor = { x: 48, z: 48, on: false };
const far = (m) => Math.hypot(m.x - f[PLAYER + 24], m.z - f[PLAYER + 25]);
const metres = (m) => `${number.format(Math.round(far(m)))} m`;
function readMarks() {
  marks = game.marks();
  markRev++;
  if (!marks.some((m) => m.id === picked)) picked = 0;
}
function changeMark(what, id, value) {
  if (!game.mark(what, id, value)) return;
  sound.act(what === MARK.DROP ? R.REMOVED : R.STARTED);
  readMarks();
  redrawMap();
}
function addMark(x, z) {
  const id = game.mark(MARK.ADD, 0, 0, x, z);
  if (!id) { toast(`${MARK_MAX} repères au plus`); sound.act(R.BLOCKED); return; }
  sound.act(R.STARTED);
  picked = id;
  readMarks();
  redrawMap();
}
/** Choisit un repère proche du point, ou en pose un. `reach` en mètres. */
function mapPoint(x, z, reach) {
  const near = marks.map((m) => [Math.hypot(m.x - x, m.z - z), m]).filter(([d]) => d < reach).sort((a, b) => a[0] - b[0])[0];
  if (!near) { addMark(x, z); return; }
  picked = near[1].id;
  sound.act(R.STARTED);
  redrawMap();
}
function redrawMap() { showMarks(); refreshMap(); }
/** La liste des repères et ce qu'on peut faire de celui qui est choisi. */
function showMarks() {
  const focus = document.activeElement?.dataset?.mark, tint = (c) => TINTS[c][1];
  $("markList").replaceChildren(...marks.map((m) => {
    const dot = el("i"), b = el("button", "", dot, `Repère ${m.id}${m.followed ? " · suivi" : ""}`, el("span", "soft", metres(m)));
    dot.style.background = tint(m.color);
    b.dataset.mark = m.id;
    b.setAttribute("aria-pressed", String(m.id === picked));
    b.onclick = () => { picked = m.id === picked ? 0 : m.id; redrawMap(); };
    return el("li", "", b);
  }));
  if (focus) $("markList").querySelector(`[data-mark="${focus}"]`)?.focus();
  const m = marks.find((m) => m.id === picked);
  $("markEdit").hidden = !m;
  $("markTip").textContent = m ? "" : coarse ? "Touchez la carte pour poser un repère, touchez-le pour le modifier." : "Cliquez sur la carte, ou flèches puis Entrée, pour poser un repère.";
  if (!m) return;
  $("markFollow").textContent = m.followed ? "Ne plus suivre" : "Suivre";
  [...$("tints").children].forEach((b, c) => b.setAttribute("aria-pressed", String(c === m.color)));
}
/** Les repères sur la carte : une épingle numérotée, cerclée si elle est suivie ou choisie. */
function drawMarks(c, X) {
  for (const m of marks) {
    const x = X(m.x), y = X(m.z), on = m.id === picked;
    c.save();
    c.translate(x, y);
    if (on || m.followed) {
      c.beginPath(); c.arc(0, -26, on ? 27 : 23, 0, 7);
      c.lineWidth = 3; c.strokeStyle = "#fff"; c.setLineDash(on ? [7, 6] : []); c.stroke(); c.setLineDash([]);
    }
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-5, -14, -16, -16, -16, -28); c.arc(0, -28, 16, Math.PI, 0); c.bezierCurveTo(16, -16, 5, -14, 0, 0); c.closePath();
    c.fillStyle = TINTS[m.color][1]; c.lineWidth = 3; c.strokeStyle = "#14171a"; c.stroke(); c.fill();
    c.fillStyle = "#14171a"; c.font = '700 18px "Avenir Next", system-ui, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(String(m.id), 0, -27);
    c.restore();
  }
  if (cursor.on) {
    const x = X(cursor.x), y = X(cursor.z);
    for (const [w, color] of [[6, "#14171a"], [2.5, "#fff"]]) {
      c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x - 7, y); c.moveTo(x + 7, y); c.lineTo(x + 24, y); c.moveTo(x, y - 24); c.lineTo(x, y - 7); c.moveTo(x, y + 7); c.lineTo(x, y + 24);
      c.lineWidth = w; c.strokeStyle = color; c.stroke();
    }
  }
}
/** Sur la boussole : le repère suivi, toujours, et les trois plus proches des autres s'ils sont dans le champ. */
function compassMarks(c, at, wrap, W, half, facing) {
  const px = f[PLAYER + 24], pz = f[PLAYER + 25];
  const bearing = (m) => Math.atan2(m.x - px, pz - m.z) * (180 / Math.PI);
  const pin = (m, x, label) => {
    c.fillStyle = TINTS[m.color][1];
    c.beginPath(); c.moveTo(x, 62); c.lineTo(x - 10, 46); c.arc(x, 46, 10, Math.PI, 0); c.closePath(); c.fill();
    if (label) { c.font = `${m.followed ? 600 : 500} 21px "Avenir Next", system-ui, sans-serif`; c.fillText(metres(m), x, 86); }
  };
  const lead = marks.find((m) => m.followed);
  // Hors du champ, le repère suivi reste au bord, du côté où tourner.
  const edge = lead && Math.min(W - 24, Math.max(24, W / 2 + (wrap(bearing(lead) - facing) / half) * (W / 2)));
  const taken = lead ? [edge] : [];
  for (const m of marks.filter((m) => !m.followed).sort((a, b) => far(a) - far(b)).slice(0, 3)) {
    const x = at(bearing(m));
    if (x === null) continue;
    c.globalAlpha = Math.min(1, (1 - Math.abs(x / (W / 2) - 1)) * 4) * 0.85;
    const room = taken.every((t) => Math.abs(t - x) > 80);
    pin(m, x, room);
    if (room) taken.push(x);
  }
  c.globalAlpha = 1;
  if (lead) pin(lead, edge, true);
}
function openMapSide() {
  cursor.on = false;
  cursor.x = f[PLAYER + 24];
  cursor.z = f[PLAYER + 25];
  picked = 0;
  readMarks();
  showMarks();
}
/** Point de la carte sous un événement de pointeur : la carte garde ses proportions dans sa boîte. */
function mapAt(e) {
  const r = $("big").getBoundingClientRect(), side = Math.min(r.width, r.height);
  const x = (e.clientX - r.left - (r.width - side) / 2) / side, z = (e.clientY - r.top - (r.height - side) / 2) / side;
  return x < 0 || x > 1 || z < 0 || z > 1 ? null : { x: x * 512 - 208, z: z * 512 - 208, px: 512 / side };
}
function bindMarks() {
  $("tints").replaceChildren(...TINTS.map(([name, color], c) => {
    const b = el("button");
    b.type = "button"; b.style.background = color; b.title = name;
    b.setAttribute("aria-label", `Couleur ${name}`);
    b.onclick = () => changeMark(MARK.TINT, picked, c);
    return b;
  }));
  $("markFollow").onclick = () => changeMark(MARK.FOLLOW, picked);
  $("markDrop").onclick = () => { changeMark(MARK.DROP, picked); $("big").focus(); };
  $("markHere").onclick = () => addMark(f[PLAYER + 24], f[PLAYER + 25]);
  $("big").addEventListener("click", (e) => {
    const p = mapAt(e);
    // Un doigt est moins précis qu'une souris.
    if (p) { cursor.on = false; mapPoint(p.x, p.z, (coarse ? 24 : 16) * p.px); }
  });
  $("mapD").addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    const done = () => { e.preventDefault(); e.stopPropagation(); };
    if (step) {
      const by = e.shiftKey ? 32 : 6, keep = (v) => Math.min(304, Math.max(-208, v));
      cursor.x = keep(cursor.x + step[0] * by);
      cursor.z = keep(cursor.z + step[1] * by);
      cursor.on = true;
      refreshMap();
      done();
    } else if ((e.code === "Enter" || e.code === "Space") && e.target === $("big")) {
      cursor.on = true;
      if (!e.repeat) mapPoint(cursor.x, cursor.z, 9);
      done();
    } else if ((e.code === "Delete" || e.code === "Backspace") && picked) {
      changeMark(MARK.DROP, picked);
      $("big").focus();
      done();
    }
  });
}

// ── Téléporteurs ────────────────────────────────────────────────────────────
// Places de l'image et réponses de `g_teleport`.
const PAD = 52, PAD_NAME = 53, SEEN_NAME = 54;
const TP = { DONE: 1, OFF_PAD: 2, NO_POWER: 3, GONE: 4, OCCUPIED: 5, VEHICLE: 6 };
const TP_WHY = { [TP.OFF_PAD]: "Remontez sur la plate-forme", [TP.NO_POWER]: "Le courant manque : le téléporteur ne répond pas", [TP.GONE]: "Ce téléporteur n'existe plus", [TP.OCCUPIED]: "La plate-forme d'arrivée est encombrée", [TP.VEHICLE]: "Descendez du véhicule" };
const REGION = ["Plaine", "Dunes", "Forêt", "Monts", "Marais", "Océan"];
/** « Marais 2 » : la région et le numéro, réunis par Blood en un nombre. */
const placeName = (code) => `${REGION[code % 8]} ${Math.floor(code / 8)}`;
/** Sur une plate-forme, Utiliser ouvre la liste, sauf si l'on vise une autre machine. */
const standing = () => f[EXTRA + PAD] && (!f[55] || f[55] === f[EXTRA + PAD]);

function openTele() {
  $("teleT").textContent = `Téléporteur ${placeName(f[EXTRA + PAD_NAME])}`;
  forget("tele");
  refreshTele();
  open("tele");
  $("teleList").querySelector("button:not(:disabled)")?.focus();
}
function refreshTele() {
  if (!f[EXTRA + PAD]) { $("tele").close(); return; }
  const { powered, list: all } = game.teleports();
  const list = all.filter((t) => t.id !== f[EXTRA + PAD]).sort((a, b) => a.d - b.d);
  set("tele", [powered, ...list.flatMap((t) => [t.id, t.code, t.free, Math.round(t.d)])].join(), () => {
    $("teleNote").textContent = !list.length ? "Aucun autre téléporteur. Construisez-en un là où vous voulez aller." : !powered ? TP_WHY[TP.NO_POWER] + "." : "";
    const focus = document.activeElement?.dataset?.tele;
    $("teleList").replaceChildren(...list.map((t, i) => {
      const b = el("button", "", el("kbd", "", i < 9 ? String(i + 1) : "·"), el("strong", "", placeName(t.code)), el("span", "soft", t.free ? `${number.format(Math.round(t.d))} m` : "encombré"));
      b.dataset.tele = t.id;
      b.disabled = !powered || !t.free;
      b.onclick = () => travel(t);
      return b;
    }));
    if (focus) $("teleList").querySelector(`[data-tele="${focus}"]`)?.focus();
  });
}
function travel(t) {
  const r = game.teleport(t.id);
  if (r !== TP.DONE) { sound.act(R.BLOCKED); toast(TP_WHY[r]); return; }
  $("flash").classList.add("on");
  setTimeout(() => $("flash").classList.remove("on"), 90);
  sound.act(R.PLACED);
  $("tele").close();
  toast(`Arrivée : ${placeName(t.code)}`);
  save();
}
/** La ligne sous le viseur pour un bâtiment de transport, ou rien. */
function transportLine(use) {
  if (standing()) return `<strong>Téléporteur ${placeName(f[EXTRA + PAD_NAME])}</strong> · ${use("se téléporter")}`;
  if (f[38] === TELEPORTER) return `<strong>Téléporteur ${placeName(f[EXTRA + SEEN_NAME])}</strong> · ${f[EXTRA + 16] ? '<span class="bad">courant insuffisant</span>' : "montez sur la plate-forme"}`;
  return "";
}
/** Utiliser ou toucher un bâtiment de transport. Vrai s'il n'y a plus rien à faire. */
function openTransport(kind) {
  if (kind !== TELEPORTER) return false;
  if (f[EXTRA + PAD] === f[55]) openTele();
  else toast("Montez sur la plate-forme pour vous téléporter");
  return true;
}
const transportLegend = (line) => (f[TALLY + TELEPORTER] ? [line("#8a6bff", "Téléporteurs", f[TALLY + TELEPORTER])] : []);
/** Les téléporteurs sur la carte, avec leur nom. */
function drawTransport(c, X) {
  for (const t of game.teleports().list) {
    c.save();
    c.translate(X(t.x), X(t.z));
    c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fillStyle = "#8a6bff"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#f1efea"; c.stroke();
    c.beginPath(); c.arc(0, 0, 3.5, 0, 7); c.fillStyle = "#f1efea"; c.fill();
    c.font = '600 17px "Avenir Next", system-ui, sans-serif'; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#14171a"; c.fillStyle = "#e6e0ff";
    c.strokeText(placeName(t.code), 0, 28); c.fillText(placeName(t.code), 0, 28);
    c.restore();
  }
}
function bindTransport() {
  bindMarks();
  $("tele").addEventListener("keydown", (e) => {
    const d = digitOf(e.code);
    if (d < 0 || d > 8 || e.ctrlKey || e.metaKey || e.altKey) return;
    // Sans quoi le même chiffre, une fois le panneau refermé, prendrait un outil.
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) $("teleList").children[d]?.click();
  });
}
