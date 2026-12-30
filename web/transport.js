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
  if (picking) { pickPort(x, z, reach); return; }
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
  const m = picking ? null : marks.find((m) => m.id === picked);
  $("markEdit").hidden = !m;
  $("markHere").hidden = !!picking;
  // La consigne passe aussi dans le titre : sur un téléphone, le texte est sous la carte.
  $("mapT").textContent = picking ? "Choisissez l'arrivée" : "Carte";
  $("markTip").textContent = picking ? (isTouch() ? "Touchez le port d'arrivée." : isPad() ? `Stick pour viser, ${padGlyph("a")} pour choisir, ${padGlyph("b")} annule.` : "Cliquez le port d'arrivée, ou flèches puis Entrée. Échap annule.") : m ? "" : isTouch() ? "Touchez la carte pour poser un repère, touchez-le pour le modifier." : isPad() ? `Stick pour déplacer le curseur, ${padGlyph("a")} poser/choisir, ${padGlyph("x")} supprimer, ${padGlyph("y")} suivre.` : "Cliquez sur la carte, ou flèches puis Entrée, pour poser un repère.";
  if (!m) return;
  $("markFollow").textContent = m.followed ? "Ne plus suivre" : "Suivre";
  [...$("tints").children].forEach((b, c) => b.setAttribute("aria-pressed", String(c === m.color)));
}
/** Les repères sur la carte : une épingle numérotée, cerclée si elle est suivie ou choisie. */
function drawMarks(c, X, Y) {
  for (const m of marks) {
    const x = X(m.x), y = Y(m.z), on = m.id === picked;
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
    const x = X(cursor.x), y = Y(cursor.z);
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
const MAP_LOW = -464, MAP_SIZE = 1024, MAP_HIGH = MAP_LOW + MAP_SIZE;
const mapView = { x: MAP_LOW, z: MAP_LOW, span: MAP_SIZE };
function panMap(x, z) {
  const keep = (v) => Math.max(MAP_LOW, Math.min(MAP_HIGH - mapView.span, v));
  mapView.x = keep(x);
  mapView.z = keep(z);
}
function zoomMap(factor, anchor) {
  const { x, z, span } = mapView;
  const target = anchor || { x: x + span / 2, z: z + span / 2 };
  mapView.span = Math.max(MAP_SIZE / 4, Math.min(MAP_SIZE, span / factor));
  const shift = 1 - mapView.span / span;
  panMap(x + (target.x - x) * shift, z + (target.z - z) * shift);
  refreshMap();
}
function openMapSide() {
  mapView.span = MAP_SIZE;
  panMap(MAP_LOW, MAP_LOW);
  // Pour choisir une arrivée, le curseur part du port de départ.
  const src = picking && game.ports().list.find((p) => p.id === picking);
  cursor.on = !!src;
  cursor.x = src ? src.x : f[PLAYER + 24];
  cursor.z = src ? src.z : f[PLAYER + 25];
  picked = 0;
  readMarks();
  showMarks();
}
/** Point de la carte sous un événement de pointeur : la carte garde ses proportions dans sa boîte. */
function mapAt(e) {
  const r = $("big").getBoundingClientRect(), side = Math.min(r.width, r.height);
  const x = (e.clientX - r.left - (r.width - side) / 2) / side, z = (e.clientY - r.top - (r.height - side) / 2) / side;
  return x < 0 || x > 1 || z < 0 || z > 1 ? null : { x: mapView.x + x * mapView.span, z: mapView.z + z * mapView.span, px: mapView.span / side };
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
  const canvas = $("big");
  $("mapIn").onclick = () => zoomMap(1.5);
  $("mapOut").onclick = () => zoomMap(1 / 1.5);
  $("mapCenter").onclick = () => {
    panMap(f[PLAYER + 24] - mapView.span / 2, f[PLAYER + 25] - mapView.span / 2);
    refreshMap();
  };
  let drag = null;
  canvas.addEventListener("wheel", (e) => {
    const p = mapAt(e);
    if (!p || e.ctrlKey) return;
    e.preventDefault();
    if (!drag) zoomMap(Math.exp(-e.deltaY * (e.deltaMode ? 0.1 : 0.002)), p);
  }, { passive: false });
  canvas.onpointerdown = (e) => {
    const p = mapAt(e);
    if (!p || drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: mapView.x, top: mapView.z, px: p.px };
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    canvas.style.cursor = "grabbing";
    panMap(drag.left - dx * drag.px, drag.top - dy * drag.px);
    refreshMap();
  };
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) { drag = null; canvas.style.cursor = ""; }
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId || drag.moved) return;
    const p = mapAt(e);
    if (!p) return;
    Object.assign(cursor, { on: false, x: p.x, z: p.z });
    mapPoint(p.x, p.z, (isTouch() ? 24 : 16) * p.px);
  };
  $("mapD").addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    const done = () => { e.preventDefault(); e.stopPropagation(); };
    if (step) {
      const by = (e.shiftKey ? 32 : 6) * mapView.span / MAP_SIZE;
      const keep = (v) => Math.min(MAP_HIGH, Math.max(MAP_LOW, v));
      cursor.x = keep(cursor.x + step[0] * by);
      cursor.z = keep(cursor.z + step[1] * by);
      cursor.on = true;
      const margin = mapView.span * 0.05;
      const follow = (start, v) => Math.min(v - margin, Math.max(start, v + margin - mapView.span));
      panMap(follow(mapView.x, cursor.x), follow(mapView.z, cursor.z));
      refreshMap();
      done();
    } else if ((e.code === "Enter" || e.code === "Space") && e.target === $("big")) {
      cursor.on = true;
      if (!e.repeat) mapPoint(cursor.x, cursor.z, 18 * mapView.span / MAP_SIZE);
      done();
    } else if ((e.code === "Delete" || e.code === "Backspace") && picked && !picking) {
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
  if (f[38] === DRONE_PORT) return portLine(use);
  if (standing()) return `<strong>Téléporteur ${placeName(f[EXTRA + PAD_NAME])}</strong> · ${use("se téléporter")}`;
  if (f[38] === TELEPORTER) return `<strong>Téléporteur ${placeName(f[EXTRA + SEEN_NAME])}</strong> · ${f[EXTRA + 16] ? '<span class="bad">courant insuffisant</span>' : "montez sur la plate-forme"}`;
  return "";
}
/** Utiliser ou toucher un bâtiment de transport. Vrai s'il n'y a plus rien à faire. */
function openTransport(kind) {
  if (kind === DRONE_PORT) { openPort(f[55]); return true; }
  if (kind !== TELEPORTER) return false;
  if (f[EXTRA + PAD] === f[55]) openTele();
  else toast("Montez sur la plate-forme pour vous téléporter");
  return true;
}
const transportLegend = (line) => [[TELEPORTER, "#8a6bff", "Téléporteurs"], [DRONE_PORT, FREIGHT, "Ports de fret"]].filter(([k]) => f[TALLY + k]).map(([k, color, name]) => line(color, name, f[TALLY + k]));
/** Les téléporteurs sur la carte, avec leur nom. */
function drawTransport(c, X, Y) {
  drawPorts(c, X, Y);
  for (const t of game.teleports().list) {
    c.save();
    c.translate(X(t.x), Y(t.z));
    c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fillStyle = "#8a6bff"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#f1efea"; c.stroke();
    c.beginPath(); c.arc(0, 0, 3.5, 0, 7); c.fillStyle = "#f1efea"; c.fill();
    c.font = '600 17px "Avenir Next", system-ui, sans-serif'; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#14171a"; c.fillStyle = "#e6e0ff";
    c.strokeText(placeName(t.code), 0, 28); c.fillText(placeName(t.code), 0, 28);
    c.restore();
  }
}
/** Dans une liste de destinations, le chiffre choisit. */
function digitList(dialog, list) {
  $(dialog).addEventListener("keydown", (e) => {
    const d = digitOf(e.code);
    if (d < 0 || d > 8 || e.ctrlKey || e.metaKey || e.altKey) return;
    // Sans quoi le même chiffre, une fois le panneau refermé, prendrait un outil.
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) $(list).children[d]?.click();
  });
}

// ── Drones de fret ──────────────────────────────────────────────────────────
// Places de `g_link` et de l'image ; phases du drone.
const SEEN_LINK = 55, LINK = { DONE: 1, SENDS: 2, RECEIVES: 3, GONE: 4 }, PHASE = { DOCKED: 0, OUT: 1, THERE: 2, BACK: 3 };
const LINK_WHY = { [LINK.SENDS]: "Ce port expédie déjà : il ne peut pas recevoir", [LINK.RECEIVES]: "Ce port reçoit : il ne peut pas expédier", [LINK.GONE]: "Ce port n'existe plus" };
const FREIGHT = "#4fe0c4", PORT_MAX = 64;
/** Port dont la fiche est ouverte ; port dont on choisit l'arrivée sur la carte. */
let shownPort = 0, picking = 0, portAt = 0;
const seconds = (s) => `${number.format(Math.ceil(s))} s`;

function portLine(use) {
  const link = f[EXTRA + SEEN_LINK], why = f[EXTRA + 16];
  const to = link === -2 ? "arrivée" : link === -1 ? '<span class="bad">arrivée disparue</span>' : link === 0 ? '<span class="bad">sans liaison</span>' : `vers ${placeName(link)}`;
  const state = why === 3 ? ' · <span class="bad">arrivée pleine</span>' : why === 4 ? ' · <span class="bad">courant insuffisant</span>' : "";
  return `<strong>Port de fret</strong> · ${to}${state} · ${use("ouvrir")}`;
}
function openPort(id) {
  shownPort = id;
  portAt = 0;
  forget("port");
  refreshPort(performance.now());
  open("port");
  ($("portList").querySelector('[aria-current="true"]') ?? $("portList").querySelector("button:not(:disabled)") ?? $("port").querySelector(".x")).focus();
}
/** Ce que dit la fiche de la liaison et du drone. */
function portText(me, dest, list) {
  if (me.targeted) return [`Arrivée de ${list.filter((p) => p.dest === me.id).map((p) => placeName(p.code)).join(", ")}`, me.why === 3 ? "Réserve pleine : branchez un convoyeur sur la sortie." : me.why === 4 ? "Courant insuffisant." : "Les objets ressortent par la sortie, sur un convoyeur."];
  const back = me.drones.some((d) => d.phase !== PHASE.DOCKED || d.cargo) ? "Les drones rentrent avec leur cargaison." : "";
  if (me.link === 0) return ["Sans liaison", back || "Choisissez une arrivée pour expédier des objets."];
  if (!dest) return ["Arrivée disparue", "Reposez un port à la même place ou choisissez une autre arrivée."];
  const note = me.why === 4 ? "Courant insuffisant." : me.why === 3 ? "Arrivée pleine. Vérifiez le convoyeur de sortie."
    : me.why === 2 ? "Amenez des objets par convoyeur." : "Les drones chargent à tour de rôle, jusqu’à 30 objets chacun.";
  return [`Départ vers ${placeName(dest.code)} · ${number.format(Math.round(dest.d))} m · ${seconds(dest.leg)} par trajet`, note];
}
function refreshFleet(me, dest) {
  $("fleet").hidden = !me.link && !me.drones.some((d) => d.phase !== PHASE.DOCKED || d.cargo);
  $("fleetChoices").hidden = !me.link;
  const choices = $("fleetChoices");
  if (choices.childElementCount !== me.max) {
    choices.replaceChildren(...Array.from({ length: me.max }, (_, i) => {
      const count = i + 1, button = el("button", "go alt", String(count));
      button.setAttribute("aria-label", count === 1 ? "1 drone" : count + " drones");
      button.onclick = () => {
        if (!game.fleet(shownPort, count)) return;
        sound.act(R.PLACED);
        save();
        portAt = -Infinity;
        refreshPort(performance.now());
      };
      return button;
    }));
  }
  for (const [j, button] of Array.from(choices.children).entries()) button.setAttribute("aria-pressed", String(j + 1 === me.wanted));
  const watts = game.kinds[DRONE_PORT].watts;
  const retiring = me.drones.length > me.wanted;
  set("portPower", `${me.drones.length * watts} MW au départ · ${retiring ? me.wanted * watts + " MW après retour" : "+" + watts + " MW par drone ajouté"}`, (v) => { $("fleetPower").textContent = v; });
  const lines = me.drones.map((d) => {
    const state = d.phase === PHASE.OUT && dest ? "Arrivée dans " + seconds((1 - d.along) * dest.leg)
      : d.phase === PHASE.THERE ? (me.why === 3 ? "En attente" : "Déchargement")
      : d.phase !== PHASE.DOCKED ? "Retour" : d.cargo ? "Chargé" : "Au quai";
    return [d.j + 1, state + (d.j >= me.wanted ? " · retrait prévu" : ""), d.cargo + " / 30"];
  });
  set("portFlights", lines.join(), () => $("flights").replaceChildren(...lines.map(([id, state, load]) =>
    el("div", "", el("b", "", "Drone " + id), el("span", "soft", state), el("span", "", load)))));
}
function refreshPort(now) {
  if (now - portAt < 250) return;
  portAt = now;
  const { list } = game.ports(shownPort), me = list.find((p) => p.id === shownPort);
  if (!me) { $("port").close(); return; }
  const dest = list.find((p) => p.id === me.dest), [title, note] = portText(me, dest, list);
  set("portT", me.code, () => { $("portT").textContent = `Port de fret ${placeName(me.code)}`; });
  set("portS", title, (v) => { $("portS").textContent = v; });
  set("portF", note, (v) => { $("portF").textContent = v; });
  refreshFleet(me, dest);
  const held = game.port(shownPort);
  set("portI", held.join(), () => {
    const fill = (box, from) => {
      const rows = [];
      for (let i = 1; i < ITEM.length; i++) if (held[from + i]) rows.push(el("li", "", itemIcon(i), el("span", "", ITEM[i]), el("em", "", String(held[from + i]))));
      $(box).replaceChildren(...(rows.length ? rows : [el("li", "soft", "Vide")]));
    };
    fill("portR", 0);
    fill("portC", held.length / 2);
  });
  set("portN", `${me.n}|${me.load}|${me.drones.length}`, () => { $("portRT").textContent = `Réserve ${me.n} / 90`; $("portCT").textContent = `Soute${me.drones.length > 1 ? "s" : ""} ${me.load} / ${30 * me.drones.length}`; });
  $("portDest").hidden = me.targeted;
  $("portCut").hidden = !me.link;
  const others = list.filter((p) => p.id !== me.id).sort((a, b) => a.d - b.d);
  $("portPick").disabled = !others.length;
  set("portL", [me.dest, ...others.flatMap((p) => [p.id, p.code, p.link !== 0, Math.round(p.d)])].join(), () => {
    $("portNote").textContent = others.length ? "" : "Construisez un second port là où les objets doivent arriver.";
    const focus = document.activeElement?.dataset?.port;
    $("portList").replaceChildren(...others.map((p, i) => {
      const b = el("button", "", el("kbd", "", i < 9 ? String(i + 1) : "·"), el("strong", "", placeName(p.code)), el("span", "soft", p.link ? "expédie déjà" : `${number.format(Math.round(p.d))} m · ${seconds(p.leg)}`));
      b.dataset.port = p.id;
      b.disabled = !!p.link;
      b.setAttribute("aria-current", String(p.id === me.dest));
      b.onclick = () => link(shownPort, p.id);
      return b;
    }));
    if (focus) $("portList").querySelector(`[data-port="${focus}"]`)?.focus();
  });
}
/** Relie, ou coupe avec `to` à 0. Vrai si c'est fait. */
function link(from, to) {
  const r = game.link(from, to);
  if (r !== LINK.DONE) { sound.act(R.BLOCKED); toast(LINK_WHY[r]); return false; }
  sound.act(to ? R.PLACED : R.REMOVED);
  portAt = 0;
  save();
  return true;
}
function pickPort(x, z, reach) {
  const from = picking, near = game.ports().list.filter((p) => p.id !== from).map((p) => [Math.hypot(p.x - x, p.z - z), p]).filter(([d]) => d < Math.max(reach, 5)).sort((a, b) => a[0] - b[0])[0];
  if (!near) { toast(isTouch() ? "Touchez un port de fret" : "Visez un port de fret"); return; }
  if (!link(from, near[1].id)) return;
  picking = 0;
  $("mapD").close();
  openPort(from);
}
/** Les liaisons sur la carte, avec leur sens, les ports et les drones en vol. */
function drawPorts(c, X, Y) {
  const { list } = game.ports();
  const stroke = (color, width) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(); };
  for (const p of list) {
    const q = list.find((q) => q.id === p.dest);
    if (!q) continue;
    const [ax, ay, bx, by] = [X(p.x), Y(p.z), X(q.x), Y(q.z)], a = Math.atan2(by - ay, bx - ax);
    c.save();
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
    stroke("#14171a", 6); c.setLineDash([12, 8]); stroke(FREIGHT, 3); c.setLineDash([]);
    c.translate((ax + bx) / 2, (ay + by) / 2);
    c.rotate(a);
    c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, 8); c.lineTo(-6, -8); c.closePath();
    stroke("#14171a", 3); c.fillStyle = FREIGHT; c.fill();
    c.restore();
  }
  for (const p of list) {
    c.save();
    c.translate(X(p.x), Y(p.z));
    if (p.id === picking) { c.beginPath(); c.arc(0, 0, 19, 0, 7); stroke("#fff", 3); }
    c.beginPath(); c.rect(-10, -10, 20, 20); c.fillStyle = FREIGHT; c.fill(); stroke("#f1efea", 2.5);
    c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, 5); c.moveTo(5, -5); c.lineTo(-5, 5); stroke("#14171a", 2.5);
    // Le nom passe au-dessus : sous le point, un téléporteur voisin met le sien.
    c.font = '600 17px "Avenir Next", system-ui, sans-serif'; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#14171a"; c.fillStyle = "#cbfff2";
    c.strokeText(placeName(p.code), 0, -17); c.fillText(placeName(p.code), 0, -17);
    c.restore();
  }
  for (const port of list) for (const p of port.drones) {
    if (p.phase === PHASE.DOCKED) continue;
    c.beginPath(); c.arc(X(p.dx), Y(p.dz), 7, 0, 7); c.fillStyle = "#fff"; c.fill(); stroke("#14171a", 3);
  }
}
/** Le fret dans le tableau de production. */
function refreshFreight() {
  const { list, rate, flying } = game.ports();
  set("freight", list.length ? `Fret aérien : ${number.format(Math.round(rate))} objets / min livrés, ${flying} drone${flying > 1 ? "s" : ""} en vol.` : "", (v) => { $("freight").textContent = v; });
}
function bindTransport() {
  bindMarks();
  digitList("tele", "teleList");
  digitList("port", "portList");
  $("portCut").onclick = () => { link(shownPort, 0); ($("portList").querySelector("button:not(:disabled)") ?? $("port").querySelector(".x")).focus(); };
  $("portPick").onclick = () => { picking = shownPort; $("port").close(); openMap(); };
  $("mapD").addEventListener("close", () => { picking = 0; });
}
