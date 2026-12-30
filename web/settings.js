// ── Réglages : volume, souris, champ de vision et touches ───────────────────

// Une ligne par action du clavier : nom, intitulé, touche d'origine. Une touche est repérée par sa
// position ; « @m » désigne celle qui écrit un m, qui change de place d'un clavier à l'autre.
const ACTIONS = [
  ["up", "Avancer", "KeyW"], ["down", "Reculer", "KeyS"], ["left", "Aller à gauche", "KeyA"], ["right", "Aller à droite", "KeyD"],
  ["run", "Courir", "ShiftLeft"], ["jump", "Sauter, propulseur", "Space"], ["crouch", "Glisser, plonger", "KeyC"],
  ["use", "Utiliser, extraire", "KeyE"], ["build", "Construire", "KeyQ"], ["rotate", "Tourner", "KeyR"], ["height", "Hauteur des convoyeurs et passerelles", "KeyT"],
  ["remove", "Démonter", "KeyF"], ["copy", "Copier les réglages", "KeyG"], ["paste", "Coller les réglages", "KeyH"], ["cancel", "Annuler le tracé, ranger l'outil", "KeyJ"], ["scan", "Scanner un minerai", "KeyX"], ["ship", "Expédier la commande", "Enter"],
  ["zone", "Zone : démonter, copier", "KeyN"], ["plans", "Plans enregistrés", "KeyL"],
  ["inv", "Inventaire", "Tab"], ["guide", "Recettes", "KeyK"], ["map", "Carte", "@m"], ["drone", "Vue drone", "KeyV"],
  ["stats", "Production", "KeyP"],
];
/** Secondes touches, valables tant qu'aucune action ne les a prises. */
const ALIAS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", ShiftRight: "run", KeyB: "build" };
/** Échap, les chiffres, les raccourcis et les touches du navigateur ne se choisissent pas. */
const reserved = (e) => e.ctrlKey || e.metaKey || e.altKey || /^$|^(Escape|Digit|Control|Alt|Meta|OS|F\d|Unidentified)/.test(e.code);

const DEFAULTS = { volume: 100, music: 100, ambience: 100, mouse: 100, padSens: 100, deadzone: 15, fov: 69 };
const RANGE = { volume: [0, 100], music: [0, 100], ambience: [0, 100], mouse: [25, 300], padSens: [25, 300], deadzone: [5, 35], fov: [55, 95] };
const prefs = { ...DEFAULTS }, binds = {}, names = {};
function defaultKeys() { for (const [a, , code] of ACTIONS) binds[a] = code; }
// Ce qui est abîmé ou inconnu dans le navigateur reprend sa valeur d'origine.
(() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem("filon.settings")) ?? {}; } catch {}
  for (const k in DEFAULTS) if (Number.isFinite(s[k])) prefs[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], s[k]));
  if (s.keys?.cancel === "KeyX" && !("scan" in s.keys)) delete s.keys.cancel;
  const used = new Set();
  const give = (a, code) => { if (typeof code === "string" && /^(@.|[A-Z]\w+)$/.test(code) && !used.has(code) && !reserved({ code })) { binds[a] = code; used.add(code); } };
  for (const [a] of ACTIONS) give(a, s.keys?.[a]);
  // Une action ajoutée depuis reste sans touche si le joueur a déjà pris la sienne.
  for (const [a, , code] of ACTIONS) if (!binds[a]) { binds[a] = ""; give(a, code); }
  for (const [code, n] of Object.entries(s.names ?? {})) if (typeof n === "string" && n.length === 1) names[code] = n;
})();
// L'image reste-t-elle en plein jour ? Les règles, elles, suivent toujours l'heure.
let daylong = false, padInvert = false;
try { daylong = localStorage.getItem("filon.daylong") === "1"; padInvert = localStorage.getItem("filon.padInvert") === "1"; } catch {}
function setDaylong(on) { daylong = on; game.dayOnly(on); paused = false; try { localStorage.setItem("filon.daylong", on ? "1" : "0"); } catch {} }
function setPadInvert(on) { padInvert = on; try { localStorage.setItem("filon.padInvert", on ? "1" : "0"); } catch {} }
const storePrefs = () => { try { localStorage.setItem("filon.settings", JSON.stringify({ ...prefs, keys: binds, names })); } catch {} };

const hits = (bind, e) => bind === e.code || bind === "@" + e.key.toLowerCase();
/** L'action d'une frappe, s'il y en a une. La position l'emporte sur la lettre. */
const actionFor = (e) => (ACTIONS.find(([a]) => binds[a] === e.code) ?? ACTIONS.find(([a]) => hits(binds[a], e)))?.[0] ?? ALIAS[e.code];

// On affiche la lettre gravée sur le clavier du joueur.
const engraved = /^fr/i.test(navigator.language) ? { KeyQ: "A", KeyW: "Z", KeyA: "Q", KeyZ: "W" } : {};
navigator.keyboard?.getLayoutMap?.().then((m) => { for (const [code, k] of m) if (!code.startsWith("Digit")) engraved[code] = k.toUpperCase(); labelKeys(); if (icons.kind.length) buildBar(); }).catch(() => {});
const KEY_NAMES = { "": "—", "@m": "M", Space: "Espace", ShiftLeft: "Maj", ShiftRight: "Maj droite", Enter: "Entrée", Backspace: "Retour", Delete: "Suppr", CapsLock: "Verr. maj",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", PageUp: "Page préc.", PageDown: "Page suiv.", Home: "Début", End: "Fin", Insert: "Inser" };
const keyName = (code) => KEY_NAMES[code] ?? engraved[code] ?? names[code] ?? code.replace(/^Key/, "").replace(/^Numpad/, "Pavé ");
/** La touche choisie pour une action, telle qu'on l'écrit. */
const kk = (action) => keyName(binds[action]);

/** Action qui attend sa nouvelle touche. */
let waiting = "";
function showPrefs() {
  for (const k in DEFAULTS) {
    const input = $(k);
    input.value = prefs[k];
    input.nextElementSibling.textContent = k === "fov" ? `${prefs[k]}°` : `${prefs[k]} %`;
  }
  $("mute").textContent = sound.muted ? "Remettre le son" : "Couper le son";
  $("mute").setAttribute("aria-pressed", String(sound.muted));
  $("rate").textContent = swift ? "Images : rythme de l'écran" : "Images : 60 par seconde";
  $("daylong").textContent = daylong ? "Jour et nuit : toujours le jour" : "Jour et nuit : oui";
  $("padInvert").textContent = padInvert ? "Axe Y manette : inversé" : "Axe Y manette : normal";
  for (const [a, label] of ACTIONS) {
    const b = $("binds").querySelector(`[data-bind="${a}"]`), text = waiting === a ? "Appuyez…" : kk(a);
    b.textContent = text;
    b.setAttribute("aria-label", `${label} : ${text}`);
  }
}
function applyPrefs() {
  sound.volume(prefs.volume / 100);
  sound.mix(prefs.music / 100, prefs.ambience / 100);
  game.fov(((prefs.fov - DEFAULTS.fov) * Math.PI) / 360);
  game.dayOnly(daylong);
  paused = false; // L'image figée de la pause est à refaire.
}
function showKeys() { showPrefs(); labelKeys(); buildBar(); }
const bindNote = (text) => { $("bindNote").textContent = text; };
function rebind(action, e) {
  const old = binds[action], other = ACTIONS.find(([a]) => a !== action && hits(binds[a], e));
  if (e.key.length === 1 && e.key !== " ") names[e.code] = e.key.toUpperCase();
  binds[action] = e.code;
  if (other) binds[other[0]] = old;
  storePrefs();
  bindNote(!other ? "" : old ? `${kk(action)} servait à « ${other[1]} », qui passe sur ${keyName(old)}.` : `${kk(action)} servait à « ${other[1]} », qui n'a plus de touche.`);
}
function setRate(on) { swift = on; try { localStorage.setItem("filon.swift", on ? "1" : "0"); } catch {} }

function bindSettings() {
  $("binds").replaceChildren(...ACTIONS.map(([a, label]) => {
    const b = el("button");
    b.dataset.bind = a;
    b.onclick = () => { waiting = a; bindNote("Appuyez sur la nouvelle touche, ou Échap pour garder l'ancienne."); showPrefs(); };
    return el("li", "", label, b);
  }));
  // En capture : pendant le choix, la frappe ne doit ni jouer, ni fermer le panneau, ni presser un bouton.
  let taken = "";
  addEventListener("keydown", (e) => {
    if (!waiting) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code !== "Escape" && reserved(e)) { bindNote("Échap, les chiffres et les raccourcis sont réservés. Choisissez une autre touche."); return; }
    taken = e.code;
    const action = waiting;
    waiting = "";
    if (e.code === "Escape") bindNote(""); else rebind(action, e);
    showKeys();
  }, true);
  addEventListener("keyup", (e) => { if (e.code === taken) { e.preventDefault(); taken = ""; } }, true);
  const d = $("prefs"), close = () => { waiting = ""; bindNote(""); };
  d.addEventListener("cancel", (e) => { if (waiting) e.preventDefault(); });
  d.addEventListener("close", close);
  for (const b of document.querySelectorAll(".prefsB")) b.onclick = () => { close(); showPrefs(); open("prefs"); };
  for (const k in DEFAULTS) {
    $(k).oninput = () => { prefs[k] = Number($(k).value); applyPrefs(); storePrefs(); showPrefs(); };
  }
  // Un aperçu du volume, y compris en pause où le son est en veille.
  $("volume").onchange = () => { sound.unlock(); sound.act(R.STARTED); sound.rest(); };
  for (const k of ["music", "ambience"]) $(k).onchange = () => { sound.unlock(); sound.sample(k); sound.rest(); };
  $("mute").onclick = () => { sound.unlock(); sound.toggle(); sound.rest(); showPrefs(); };
  $("rate").onclick = () => { setRate(!swift); showPrefs(); };
  $("daylong").onclick = () => { setDaylong(!daylong); showPrefs(); };
  $("padInvert").onclick = () => { setPadInvert(!padInvert); showPrefs(); };
  $("defaults").onclick = () => {
    Object.assign(prefs, DEFAULTS);
    defaultKeys();
    close();
    if (sound.muted) sound.toggle();
    setRate(false);
    setDaylong(false);
    setPadInvert(false);
    applyPrefs();
    storePrefs();
    showKeys();
    bindNote("Valeurs d'origine rétablies.");
  };
  applyPrefs();
}
