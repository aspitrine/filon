// ── Manette : Xbox, PlayStation (DualShock / DualSense) et Switch Pro ───────
const gp = { mx: 0, my: 0, run: false, jump: false, dive: false, dismantle: false };

const PAD_GLYPHS = {
  xbox: { a: "A", b: "B", x: "X", y: "Y", l1: "LB", r1: "RB", l2: "LT", r2: "RT", l3: "L3", r3: "R3", select: "Vue", start: "Menu" },
  ps: { a: "✕", b: "○", x: "□", y: "△", l1: "L1", r1: "R1", l2: "L2", r2: "R2", l3: "L3", r3: "R3", select: "Partage", start: "Options" },
  nintendo: { a: "B", b: "A", x: "Y", y: "X", l1: "L", r1: "R", l2: "ZL", r2: "ZR", l3: "L3", r3: "R3", select: "−", start: "+" },
};
let padFamily = "xbox", padIndex = -1, padSprint = false, padCraft = false;
const padPrev = new Array(20).fill(false);
let navDir = "", navAt = 0;

function detectFamily(id = "") {
  if (/dualshock|dualsense|playstation|054c|sony/i.test(id)) return "ps";
  if (/nintendo|switch|pro controller|joy-con|057e/i.test(id)) return "nintendo";
  return "xbox";
}
function padGlyph(k) { return PAD_GLYPHS[padFamily][k] ?? k.toUpperCase(); }

function gamepadHelp() {
  const g = padGlyph;
  return [
    ["Stick gauche", "marcher, conduire, déplacer le drone"],
    ["Stick droit", "regarder, tourner/zoomer en vue drone"],
    [`${g("l3")} / ${g("r3")}`, "courir / basculer la vue drone"],
    [g("a"), "sauter, propulseur (maintenir)"],
    [g("b"), "glisser, plonger, annuler l'outil"],
    [g("x"), "utiliser, extraire, fouiller (maintenir)"],
    [g("y"), "menu de construction"],
    [`${g("r2")} / ${g("l2")}`, "poser, démonter (maintenir) / annuler, pipette"],
    [`${g("l1")} / ${g("r1")}`, "changer d'outil, changer d'onglet dans les menus"],
    ["↑ / → / ↓ / ←", "hauteur / tourner / pipette / défaire"],
    [`${g("l1")} + ↑ / ↓ / ← / →`, "zone / copier-coller réglages"],
    [`${g("select")} puis ${g("r1")}`, "scanner un minerai"],
    [`${g("select")} / ${g("start")}`, "carte / pause"],
  ];
}

function activeGamepad() {
  const list = navigator.getGamepads?.();
  if (!list) return null;
  if (padIndex >= 0 && list[padIndex]?.connected) return list[padIndex];
  for (const p of list) {
    if (p?.connected && p.buttons.length >= 12) { padIndex = p.index; return p; }
  }
  padIndex = -1;
  return null;
}

function stick2(x, y, dz) {
  const mag = Math.hypot(x, y);
  if (mag <= dz) return [0, 0];
  const n = Math.min(1, (mag - dz) / (1 - dz));
  const curved = 0.35 * n + 0.65 * n * n;
  return [(x / mag) * curved, (y / mag) * curved];
}

function rumble(ms = 35, weak = 0.25, strong = 0.1) {
  const p = activeGamepad();
  p?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, weakMagnitude: weak, strongMagnitude: strong }).catch?.(() => {});
}

function cycleBar(dir) {
  const bar = [...$("bar").children].map((b) => Number(b.dataset.tool)).filter((t) => t > 0 && (t === REMOVE || !lockedKind(t)));
  if (!bar.length) return;
  const cur = f[36], idx = bar.indexOf(cur);
  const next = idx < 0 ? (dir > 0 ? bar[0] : bar[bar.length - 1]) : bar[(idx + dir + bar.length) % bar.length];
  choose(next);
  sound.act(R.STARTED);
}

const MAIN_PANELS = ["build", "guideD", "inv", "mapD", "scanD", "stats", "plans"];
function cyclePanel(curId, dir) {
  const i = MAIN_PANELS.indexOf(curId);
  if (i < 0) return false;
  $(curId).close();
  const next = MAIN_PANELS[(i + dir + MAIN_PANELS.length) % MAIN_PANELS.length];
  if (next === "build") openBuild();
  else if (next === "guideD") openGuide();
  else if (next === "inv") open("inv");
  else if (next === "mapD") openMap();
  else if (next === "scanD") openScanner();
  else if (next === "stats") openStats();
  else if (next === "plans") openPlans();
  return true;
}

function focusables(root) {
  if (!root) return [];
  return [...root.querySelectorAll("button:not(:disabled), input:not([type=hidden]):not(:disabled), select:not(:disabled), canvas[tabindex]")]
    .filter((e) => e.offsetParent !== null && !e.closest("[hidden]"));
}

function moveFocus(root, dir) {
  const items = focusables(root);
  if (!items.length) return;
  const cur = document.activeElement;
  if (!cur || !root.contains(cur) || !items.includes(cur)) {
    items[0].focus();
    items[0].scrollIntoView({ block: "nearest", inline: "nearest" });
    return;
  }
  // Pour un curseur (<input type="range">), gauche/droite ajuste la valeur.
  if (cur.matches("input[type=range]") && (dir === "left" || dir === "right")) {
    const step = Number(cur.step) || 1;
    const next = Math.min(Number(cur.max), Math.max(Number(cur.min), Number(cur.value) + (dir === "right" ? step : -step)));
    if (next !== Number(cur.value)) {
      cur.value = String(next);
      cur.dispatchEvent(new Event("input", { bubbles: true }));
      cur.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return;
  }
  const r0 = cur.getBoundingClientRect(), cx0 = r0.left + r0.width / 2, cy0 = r0.top + r0.height / 2;
  const vec = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let best = null, bestScore = Infinity;
  for (const e of items) {
    if (e === cur) continue;
    const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - cx0, dy = r.top + r.height / 2 - cy0;
    const along = dx * vec[0] + dy * vec[1];
    if (along <= 4) continue;
    const perp = Math.abs(dx * vec[1] - dy * vec[0]);
    const score = along + perp * 2.2;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  if (!best) {
    const idx = items.indexOf(cur);
    best = items[(idx + (dir === "right" || dir === "down" ? 1 : -1) + items.length) % items.length];
  }
  best.focus();
  best.scrollIntoView({ block: "nearest", inline: "nearest" });
  sound.act(R.STARTED);
}

function bindGamepad() {
  addEventListener("gamepadconnected", (e) => {
    padIndex = e.gamepad.index;
    const fam = detectFamily(e.gamepad.id);
    padFamily = fam;
    setInputMode("gamepad");
    const name = { xbox: "Manette Xbox", ps: "Manette PlayStation", nintendo: "Manette Switch Pro" }[fam];
    toast(`${name} connectée`);
  });
  addEventListener("gamepaddisconnected", (e) => {
    if (e.gamepad.index === padIndex) padIndex = -1;
    gp.mx = gp.my = 0; gp.run = gp.jump = gp.dive = gp.dismantle = false;
    padSprint = false;
    if (padCraft) { padCraft = false; crafting = false; }
    if (!activeGamepad()) toast("Manette déconnectée");
  });
}

function pollGamepad(elapsed, now) {
  const p = activeGamepad();
  if (!p) {
    gp.mx = gp.my = 0; gp.run = gp.jump = gp.dive = gp.dismantle = false;
    return;
  }
  const fam = detectFamily(p.id);
  if (fam !== padFamily) { padFamily = fam; if (isPad()) labelKeys(); }

  const dz = (prefs.deadzone ?? 15) / 100;
  const [lx, ly] = stick2(p.axes[0] ?? 0, p.axes[1] ?? 0, dz);
  const [rx, ry] = stick2(p.axes[2] ?? 0, p.axes[3] ?? 0, dz);
  const b = (i) => {
    const btn = p.buttons[i];
    return btn ? (btn.pressed || btn.value > 0.35) : false;
  };
  const val = (i) => p.buttons[i]?.value ?? 0;

  let any = Math.abs(lx) > 0 || Math.abs(ly) > 0 || Math.abs(rx) > 0 || Math.abs(ry) > 0;
  const cur = new Array(17);
  for (let i = 0; i < 17; i++) { cur[i] = b(i); if (cur[i]) any = true; }
  const edge = (i) => cur[i] && !padPrev[i];
  const rel = (i) => !cur[i] && padPrev[i];

  if (any) {
    if (!isPad()) setInputMode("gamepad");
    sound.unlock();
  }

  const d = panel();
  const inUi = Boolean(d) || state !== "play";

  if (inUi) {
    gp.mx = gp.my = 0; gp.run = gp.jump = gp.dive = gp.dismantle = false;
    // Carte ouverte avec focus sur la toile : le stick déplace le curseur.
    if (d?.id === "mapD" && document.activeElement === $("big")) {
      if (lx || ly) {
        const speed = 360 * elapsed, keep = (v) => Math.min(560, Math.max(-464, v));
        cursor.x = keep(cursor.x + lx * speed);
        cursor.z = keep(cursor.z + ly * speed);
        cursor.on = true;
        refreshMap();
      }
      if (edge(0)) { cursor.on = true; mapPoint(cursor.x, cursor.z, 10); }
      if (edge(2)) {
        if (picked && !picking) changeMark(MARK.DROP, picked);
        else if (!picking) addMark(f[PLAYER + 24], f[PLAYER + 25]);
      }
      if (edge(3) && picked && !picking) changeMark(MARK.FOLLOW, picked);
      if (edge(15)) moveFocus(d, "right");
      if (edge(1) || edge(8)) d.close();
      if (edge(4)) cyclePanel("mapD", -1);
      if (edge(5)) cyclePanel("mapD", 1);
    } else {
      const root = d || $(state);
      // Navigation directionnelle avec répétition.
      let dir = "";
      if (cur[12] || ly < -0.55) dir = "up";
      else if (cur[13] || ly > 0.55) dir = "down";
      else if (cur[14] || lx < -0.55) dir = "left";
      else if (cur[15] || lx > 0.55) dir = "right";
      if (!dir) navDir = "";
      else if (dir !== navDir || now >= navAt) {
        navAt = now + (dir !== navDir ? 320 : 110);
        navDir = dir;
        moveFocus(root, dir);
      }

      // Bouton A : activer (ou maintenir #craft dans l'établi).
      const focused = document.activeElement;
      if (edge(0)) {
        if (focused?.id === "craft" && !focused.disabled) { padCraft = true; crafting = true; }
        else if (focused?.matches?.("select")) {
          focused.selectedIndex = (focused.selectedIndex + 1) % focused.options.length;
          focused.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (focused && root?.contains(focused)) focused.click();
        else focusables(root)[0]?.focus();
      }
      if (rel(0) && padCraft) { padCraft = false; crafting = false; }

      // Bouton B : fermer le panneau ou reprendre depuis la pause.
      if (edge(1)) {
        if (d) d.close();
        else if (state === "pause") play();
      }
      // Bouton Start : reprendre ou fermer.
      if (edge(9)) {
        if (d) d.close();
        else if (state === "pause") play();
      }
      // Bouton Y / Select dans les panneaux principaux : fermer le même panneau.
      if (d && ((edge(3) && d.id === "build") || (edge(8) && d.id === "mapD"))) d.close();
      // L1 / R1 : basculer entre les panneaux principaux.
      if (d && edge(4)) cyclePanel(d.id, -1);
      if (d && edge(5)) cyclePanel(d.id, 1);
    }
  } else {
    // ── En jeu ──
    const driving = f[PLAYER + 18] > 0;
    gp.mx = lx;
    gp.my = -ly;
    if (driving) {
      // R2 accélère, L2 freine/recule.
      const gas = val(7), brake = val(6);
      if (gas > 0.1 || brake > 0.1) gp.my = gas - brake;
    }

    // L3 : bascule sprint (se remet à zéro à l'arrêt).
    if (edge(10)) padSprint = !padSprint;
    if (Math.hypot(lx, ly) < 0.15) padSprint = false;
    gp.run = padSprint;

    // R3 : basculer vue drone.
    if (edge(11)) {
      if (driving) toast("Descendez du véhicule pour lancer le drone");
      else setDrone(!drone);
    }

    // Stick droit : regarder (à pied) ou tourner + zoomer (drone).
    if (rx || ry) {
      const sens = 2.4 * ((prefs.padSens ?? 100) / 100);
      if (drone) {
        if (rx) game.look(rx * sens * elapsed, 0);
        if (ry) game.zoom(Math.exp(ry * elapsed * 1.6));
      } else {
        game.look(rx * sens * elapsed, -ry * sens * elapsed * (padInvert ? -1 : 1));
      }
    }

    // Bouton A : sauter / propulseur à pied, poser en vue drone.
    gp.jump = !drone && !driving && cur[0];
    if (drone && edge(0)) { if (act() === R.PLACED) rumble(30, 0.25); }

    // Bouton B : annuler l'outil/zone si actif, sinon glisser/plonger.
    if (edge(1) && busy()) cancel();
    gp.dive = !drone && !driving && !busy() && cur[1];

    // Bouton X : utiliser / extraire / fouiller (maintenir) / monter-descendre.
    if (edge(2)) interact();
    if (rel(2)) digging = grabbing = false;

    // Bouton Y : ouvrir Construire (ou Expédier si L1 maintenu et commande prête).
    if (edge(3)) {
      if (cur[4] && f[49] === 1) ship();
      else if (driving) toast("Descendez du véhicule pour construire");
      else openBuild();
    }

    // R2 : poser / démonter (hors véhicule).
    if (!driving) {
      if (f[36] === REMOVE) {
        gp.dismantle = cur[7];
      } else {
        gp.dismantle = false;
        if (edge(7)) {
          if (f[36] || zoneMode()) { pressed(); rumble(25, 0.2); }
          else interact();
        }
        if (rel(7)) {
          if (mouse.down) released();
          digging = grabbing = false;
        }
      }
      // L2 : annuler si occupé, sinon pipette.
      if (edge(6)) {
        if (busy()) cancel();
        else sample();
      }
    } else gp.dismantle = false;

    // L1 / R1 : changer d'outil (si pas en accord avec la croix).
    if (!cur[12] && !cur[13] && !cur[14] && !cur[15]) {
      if (edge(4) && !driving) cycleBar(-1);
      if (edge(5) && !driving) cycleBar(1);
    }

    // Croix directionnelle (+ accords avec L1).
    if (edge(12)) {
      if (cur[4]) toggleZone();
      else if (zoneMode() === Z.SET) zoneCopy();
      else changeHeight();
    }
    if (edge(15)) {
      if (cur[4]) setup(true);
      else { game.rotate(); sound.act(R.STARTED); }
    }
    if (edge(13)) {
      if (cur[4]) openPlans();
      else if (zoneMode() === Z.SET) zoneRemove();
      else if (driving) { if (game.pack()) { sound.act(R.REMOVED); toast("Véhicule rangé, matériaux rendus"); } }
      else sample();
    }
    if (edge(14)) {
      if (cur[4]) setup(false);
      else undo();
    }

    // Select : Carte (L1+Select : Production, R1+Select : Inventaire).
    if (edge(8)) {
      if (cur[4]) openStats();
      else if (cur[5]) open("inv");
      else openMap();
    }
    // Start : Pause.
    if (edge(9)) pause();
  }

  for (let i = 0; i < 17; i++) padPrev[i] = cur[i];
}
