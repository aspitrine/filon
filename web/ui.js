// ── Interface ───────────────────────────────────────────────────────────────
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const cache = {};
/** N'exécute `apply` que si la valeur affichée a changé. */
function set(key, value, apply) { if (cache[key] !== value) { cache[key] = value; apply(value); } }
const forget = (prefix) => { for (const k in cache) if (k.startsWith(prefix)) delete cache[k]; };
let toastTimer, bannerTimer;
function toast(text, ms = 2200) { $("toast").textContent = text; $("toast").classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("on"), ms); }
function banner(over, title, ms = 4200) { $("bannerS").textContent = over; $("bannerT").textContent = title; $("banner").classList.add("on"); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $("banner").classList.remove("on"), ms); }

function setInputMode(mode) {
  if (mode === inputMode && document.documentElement.dataset.input === mode) return;
  inputMode = mode;
  document.documentElement.dataset.input = mode;
  if (mode !== "touch") {
    pad.x = pad.y = 0; pad.run = pad.jump = pad.dive = pad.dismantle = false;
    $("stick").hidden = true;
  }
  if (mode === "gamepad" && locked()) document.exitPointerLock();
  $("touch").hidden = !isTouch();
  $("touchAct").hidden = !isTouch() || drone;
  forget("held"); forget("zone"); forget("info"); forget("touch");
  labelKeys();
}

function labelKeys() {
  document.querySelectorAll("[data-act]").forEach((k) => { k.textContent = kk(k.dataset.act); });
  const move = ["up", "left", "down", "right"].map(kk).join(" ");
  const help = isPad()
    ? gamepadHelp()
    : isTouch()
      ? [["Vue drone", "un doigt déplace, deux zooment"], ["À pied", "pouce gauche marche, droit regarde"], ["Poser / Démonter", "toucher ou bouton d'action (maintenir pour démonter)"], ["Utiliser", "extraire, fouiller, ouvrir, conduire, entrer ou sortir des grottes"], ["Barre du bas", "tourner, hauteur, pipette, copier/coller, défaire"], ["Zone, plans, scanner", "boutons du haut"]]
      : [
        [move, "marcher, conduire"],
        [kk("run"), "courir"],
        [kk("jump"), "sauter, propulseur"],
        [kk("crouch"), "glisser, plonger"],
        [kk("use"), "utiliser, prendre sur un convoyeur, extraire, grottes"],
        [kk("build"), "construire"],
        [`Molette, ${kk("rotate")}`, "tourner"],
        [kk("height"), "hauteur des convoyeurs et passerelles"],
        [kk("remove"), "démonter"],
        [kk("zone"), "zone : démonter, copier"],
        [kk("plans"), "plans"],
        ["Clic molette", "pipette"],
        [`${kk("copy")} ${kk("paste")}`, "copier, coller les réglages"],
        [kk("inv"), "inventaire"],
        [kk("guide"), "recettes, ingrédients"],
        [kk("scan"), "scanner un minerai"],
        [kk("map"), "carte, repères"],
        [kk("stats"), "production"],
        [kk("drone"), "vue drone"],
        [`${/Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl"} Z`, "annuler la construction"],
        ["Échap", "annuler, pause"]];
  for (const id of ["keys", "keys2"]) $(id).replaceChildren(...help.flatMap(([k, d]) => [el("dt", "", el("kbd", "", k)), el("dd", "", d)]));
  forget("held");
}

const icons = { item: [], kind: [] };
function makeIcons() {
  game.kinds.forEach((_, k) => { const parts = game.parts(k); if (parts.length) icons.kind[k] = renderer.icon(parts, game.paint(k)); });
  ITEM.forEach((_, i) => { if (i) { const { model, color } = game.itemLook(i); icons.item[i] = renderer.icon([model], color); } });
}
const img = (src, cls = "ic") => { const e = el("img", cls); e.src = src; e.alt = ""; e.draggable = false; return e; };
const itemIcon = (i) => img(icons.item[i]);

// ── Barre de raccourcis ─────────────────────────────────────────────────────
let slots = [1, 2, 3, 4, 5, 6, 7, 12, 13, 0];
try { const s = JSON.parse(localStorage.getItem("filon.bar")); if (Array.isArray(s) && s.length === 10) slots = s.map((k) => (ABOUT[k] ? k : 0)); } catch {}
const shortName = (k) => ({ [GENERATOR]: "Centrale", [FUEL_GEN]: "Turbine", [SORTER]: "Filtre", [FAST_BELT]: "Rapide", [MINER2]: "Avancée" })[k] ?? KIND[k];
function buildBar() {
  forget("bar");
  const key = (k, label, tool) => {
    const b = el("button", "", el("span", "k", label), tool === REMOVE ? removeIcon() : tool ? img(icons.kind[tool]) : el("span", "ic"), el("span", "n", tool ? shortName(tool) : ""));
    b.dataset.tool = tool;
    b.setAttribute("aria-label", tool ? KIND[tool] : "Emplacement vide");
    b.onclick = () => { if (tool) choose(tool); else openBuild(); b.blur(); };
    return b;
  };
  $("bar").replaceChildren(...slots.map((tool, i) => key(i, String((i + 1) % 10), tool)), key(10, kk("remove"), REMOVE));
}
function removeIcon() { const s = el("span", "ic"); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#ff7d5c" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; return s; }
function assign(i, tool) { slots = slots.map((k) => (k === tool ? 0 : k)); slots[i] = tool; try { localStorage.setItem("filon.bar", JSON.stringify(slots)); } catch {} buildBar(); sound.act(R.STARTED); }
const lacks = (k) => game.kinds[k].cost.some(([item, n]) => f[STOCK + item] < n);
const lockedKind = (k) => game.kinds[k].tier > f[48];
function refreshBar() {
  set("caveBar", !!below(), (hidden) => { $("bar").hidden = hidden; });
  if (below()) return;
  [...$("bar").children].forEach((b, i) => {
    const k = Number(b.dataset.tool);
    set("bar" + i, `${f[36] === k && k > 0}|${k > 0 && lockedKind(k)}|${k > 0 && lacks(k)}`, (v) => {
      const [on, off, lack] = v.split("|");
      b.setAttribute("aria-pressed", on);
      b.classList.toggle("off", off === "true");
      b.classList.toggle("lack", lack === "true" && off !== "true");
    });
  });
}
const costList = (cost) => cost.map(([item, n]) => el("li", f[STOCK + item] < n ? "lack" : "", itemIcon(item), el("em", "", ITEM[item]), el("span", "", `${number.format(f[STOCK + item])} / ${n}`)));

/** Panneau de l'outil en main : ce qu'il coûte et ce qu'on peut faire. */
function refreshHeld() {
  const k = f[36], stock = k && k !== REMOVE ? game.kinds[k].cost.map(([i]) => f[STOCK + i]).join() : "";
  set("held", `${k}|${stock}|${f[71]}|${drone}|${f[53]}|${inputMode}`, () => {
    $("held").hidden = !k || isTouch();
    if (!k) return;
    $("heldT").textContent = KIND[k];
    $("heldC").replaceChildren(...(k === REMOVE ? [] : costList(game.kinds[k].cost)));
    const gp = isPad(), wheel = !drone && !gp;
    const actKey = gp ? padGlyph("r2") : "Clic";
    const rows = k === REMOVE ? [[actKey, "maintenir pour démonter"]] : [[actKey, isBelt(k) ? (f[53] ? "poser jusqu'ici" : "choisir le départ") : k === FLOOR ? (f[53] ? "daller jusqu'ici" : "premier coin, ou glisser") : "construire"]];
    if (RAISED.includes(k)) rows.push([gp ? "↑" : kk("height"), `hauteur : ${LEVEL[f[71]]}`]);
    if (ALOFT.includes(k)) rows.push([gp ? "↑" : kk("height"), `${k === STAIRS ? "monte au" : "au"} ${LEVEL[f[71]]}`]);
    if (k !== REMOVE && !isMiner(k) && k !== FLOOR && k !== WALKWAY) rows.push([gp ? "→" : wheel ? "Molette" : kk("rotate"), isBelt(k) && f[53] ? "orienter l'arrivée" : "tourner"]);
    rows.push([gp ? padGlyph("b") : "Clic droit", "ranger"]);
    $("heldK").replaceChildren(...rows.flatMap(([a, b]) => [el("dt", "", el("kbd", "", a)), el("dd", "", b)]));
  });
}

// ── Heure ───────────────────────────────────────────────────────────────────
/** Heure à dix minutes près, précédée du soleil ou de la lune. */
function refreshClock() {
  if (below()) { set("clock", CAVE[below()], (name) => { $("clock").textContent = name; }); return; }
  const tens = Math.floor(f[EXTRA + 44] * 6), dim = f[EXTRA + 45] < 0.5, sky = f[EXTRA + 47] > 0.2 ? f[EXTRA + 46] : 0;
  set("clock", `${tens}|${dim}|${sky}`, () => { $("clock").textContent = `${dim ? "☾" : "☀"} ${Math.floor(tens / 6)} h ${tens % 6}0${["", " · Pluie", " · Neige", " · Tempête de sable"][sky]}`; });
}

// ── Objectif en cours ───────────────────────────────────────────────────────
/** Après le dernier palier, les commandes sans fin. */
const endless = () => f[48] >= game.orders.length;
const orderName = () => (endless() ? `Commande n° ${f[EXTRA + 36] + 1}` : `Palier ${f[48] + 1} : ${ORDER[f[48]]}`);
/** Lots de la commande en cours ; Blood range ceux des commandes sans fin en quantité × 64 + objet. */
const wanted = () => (endless() ? [37, 38, 39].map((k) => [f[EXTRA + k] % 64, Math.floor(f[EXTRA + k] / 64)]) : game.orders[f[48]]);
function refreshOrder() {
  const lots = wanted();
  set("level", orderName(), () => {
    $("orderT").textContent = orderName();
    $("needs").replaceChildren(...lots.map(([item]) => el("li", "", itemIcon(item), ITEM[item], el("span"), el("i", "", el("b")))));
    forget("need");
  });
  lots.forEach(([item, n], i) => set("need" + i, Math.min(f[STOCK + item], n), (v) => {
    const li = $("needs").children[i];
    li.classList.toggle("done", v >= n);
    li.children[1].textContent = `${v} / ${n}`;
    li.querySelector("b").style.transform = `scaleX(${v / n})`;
  }));
  set("ready", !below() && f[49] === 1, (v) => { $("ship").disabled = !v; });
  set("hint", hint(), (v) => { $("hint").textContent = v; $("hint").hidden = !v; });
  const supply = Math.round(f[46]), demand = Math.round(f[47]);
  set("mwOut", supply, (v) => { $("mwOut").textContent = `${v} MW`; });
  set("mwUse", demand, (v) => { $("mwUse").textContent = `${v} MW`; });
  set("over", starved(), (v) => $("power").classList.toggle("over", v));
  refreshBank();
}
/** Vrai quand les machines ralentissent faute de courant, batteries comprises. */
const starved = () => f[EXTRA + 13] < 0.999;
/** Part de charge de la réserve commune, entre 0 et 1. */
const charged = () => (f[EXTRA + 12] ? f[EXTRA + 11] / f[EXTRA + 12] : 0);
const lasts = (s) => (s < 90 ? `${Math.ceil(s)} s` : `${Math.round(s / 60)} min`);
/** Barre des batteries : charge, et temps avant qu'elles soient pleines ou vides. */
function refreshBank() {
  const charge = f[EXTRA + 11], cap = f[EXTRA + 12], flow = f[46] - f[47];
  let text = "";
  if (cap) {
    const when = charge >= cap - 1 && flow >= 0 ? "pleines" : charge <= 0 && flow <= 0 ? "vides" : flow > 0.5 ? `pleines dans ${lasts((cap - charge) / flow)}` : flow < -0.5 ? `vides dans ${lasts(charge / -flow)}` : "";
    text = `Batteries ${Math.round(charged() * 100)} %${when && ` · ${when}`}`;
  }
  set("bank", text, (v) => {
    $("bank").hidden = !v;
    $("bankT").textContent = v;
  });
  set("bankBar", Math.round(charged() * 200), (v) => { $("bank").querySelector("b").style.transform = `scaleX(${v / 200})`; });
}
function hint() {
  if (below() && f[EXTRA + 60]) return "Plongez pour fouiller le fond. Surveillez votre air et remontez avec " + (isTouch() ? "Sauter" : isPad() ? padGlyph("a") : kk("jump")) + ".";
  if (below()) return "Approchez des cristaux pour les ramasser. La sortie est à l’ouest.";
  const n = (k) => f[TALLY + k], level = f[48], tap = isTouch() ? "Touchez" : isPad() ? `Appuyez sur ${padGlyph("r2")}` : "Cliquez", wreck = f[PLAYER + 12] === 0;
  if (f[51] > 0 && level < game.orders.length) return "La fusée est en vol. Elle reviendra se poser pour la commande suivante ; la station, elle, grandit dans le ciel.";
  if (f[PLAYER + 18]) return f[PLAYER + 20] === BOAT ? "Accostez puis descendez, ou plongez depuis le bateau pour fouiller le fond." : "Prenez de l'élan : les bosses font décoller.";
  if (f[49] === 1) return "Tout est prêt : expédiez la commande.";
  if (f[EXTRA + 42]) return "Une amélioration à choisir au terminal de la base.";
  if (starved() && f[EXTRA + 45] < 0.5 && n(SOLAR)) return "Il fait nuit : les panneaux ne produisent plus. Batteries, éoliennes ou centrale doivent prendre le relais.";
  if (starved()) return level >= 7 ? "Le courant manque et tout ralentit. La centrale à carburant donne 200 MW ; le carburant se raffine du pétrole." : level >= 3 ? "Le courant manque et tout ralentit. Ravitaillez une centrale, ou ajoutez des panneaux et des éoliennes." : level >= 2 ? "Le courant manque et tout ralentit. Amenez du charbon à une centrale." : "Le courant manque et tout ralentit. Ramassez des cristaux d'énergie ou démontez une machine.";
  if (level === 0) {
    if (!n(MINER)) return "Prenez la foreuse et posez-la sur un gisement de fer, à l'ouest de la base.";
    if (!n(SMELTER)) return "Posez une fonderie entre la foreuse et la base.";
    if (n(BELT) < 2) return `Prenez le convoyeur. ${tap} sur la foreuse, puis sur la fonderie.`;
    if (!f[STOCK + 5]) return "Reliez de même la fonderie à la base. Les lingots livrés y sont stockés.";
    return "Les lingots arrivent. Pour aller plus vite, fondez du minerai à l'établi de la base.";
  }
  if (level === 1 && n(4) && wreck) return "Les traits de lumière à l'horizon signalent des épaves. Chacune cache une amélioration.";
  if (level === 1) return "Le constructeur transforme les lingots en plaques ou en tiges. Le bateau est disponible : l'océan entoure l'île.";
  if (level === 2) return `Le cuivre est au nord, le calcaire à l'est. ${wreck ? "Le buggy vous mènera aux épaves." : "Le câble demande deux étapes : fil, puis câble."}`;
  if (level === 3) return `Propulseur dorsal reçu : maintenez ${kk("jump")} en l'air. L'assembleuse prend deux ingrédients, chacun sur son convoyeur.`;
  if (level === 4) return "L'acier se fait à la fonderie avec du fer et du charbon. Réglez sa recette.";
  if (level === 5) return "Le moteur réunit un rotor et un stator. Une grosse usine demande plusieurs centrales, ou des sources gratuites bien placées.";
  if (level === 6) return "Le désert, à l'est, a du quartz : fondez-le en silice, puis en verre. Les circuits demandent aussi du câble.";
  if (level === 7) return "Le pétrole du marais, au sud, donne plastique et carburant. La façonneuse assemble l'ordinateur.";
  if (level === 8) return "La bauxite des montagnes, au nord, donne l'aluminium : des tôles, puis des voiles solaires avec du verre.";
  if (level === 9) return "La résine de la forêt, à l'ouest, donne le caoutchouc : coques, habitats et moteurs complètent la station.";
  if (endless()) return "La station est habitée. Les commandes continuent, de plus en plus grosses, contre des améliorations.";
  return "";
}

// ── Zones ───────────────────────────────────────────────────────────────────
const zoneMode = () => f[ZONE];
const many = (n, one) => `${n} ${one}${n > 1 ? "s" : ""}`;
/** Détail de la zone, relu seulement quand Blood l'a recalculé. */
let zone = null;
const readZone = () => { set("zoneRev", `${f[ZONE]}|${f[ZONE + 1]}`, () => { zone = game.zoneInfo(); }); return zone; };
/** Ce qui empêche de poser la copie. */
function zoneWhy(verdict, z) {
  if (verdict === STAMP.BLOCKED) return `${many(z.blocked, z.slabs ? "élément" : "bâtiment")} sur une case occupée ou impraticable`;
  if (verdict === STAMP.LACKING) return "Matériaux insuffisants";
  if (verdict === STAMP.LOCKED) return `Débloqué après le palier ${z.tier}`;
  if (verdict === STAMP.FULL) return `Limite atteinte : 4 000 bâtiments ou ${PORT_MAX} ports de fret`;
  return "";
}
const slabbed = (n) => (n ? many(n, "dalle") : "");
/** « 3 bâtiments, 12 dalles » : ce que prend une zone ou pose une copie. */
const holding = (n, slabs) => [n || !slabs ? many(n, "bâtiment") : "", slabbed(slabs)].filter(Boolean).join(", ");
const drills = (n) => (n > 1 ? `${n} foreuses sans gisement ignorées` : "1 foreuse sans gisement ignorée");
/** Panneau de la zone : ce qu'elle prend, ce que coûte la copie et ce qu'on peut en faire. */
function refreshZone() {
  const mode = zoneMode();
  set("bZone", mode > 0, (v) => $("bZone").setAttribute("aria-pressed", String(v)));
  if (!mode) { set("zone", "", () => { $("zone").hidden = true; }); return; }
  const z = readZone(), verdict = f[ZONE + 3], stamp = mode === Z.STAMP;
  set("zone", [mode, z.count, z.slabs, z.skipped, z.blocked, z.unset, z.n, verdict, inputMode, ...z.cost.flatMap(([i, n]) => [i, n, f[STOCK + i]])].join(), () => {
    const act = isTouch() ? "Touchez" : isPad() ? padGlyph("r2") : "Cliquez", many400 = !stamp && z.count > PLAN_MAX;
    $("zone").hidden = false;
    const any = z.count + z.slabs;
    $("zoneT").textContent = stamp ? `Copie : ${holding(z.count, z.slabs)}` : mode === Z.START ? "Zone" : `Zone : ${holding(z.count, z.slabs)}`;
    const lines = stamp
      ? [zoneWhy(verdict, z), z.skipped ? drills(z.skipped) : "", z.unset ? `${many(z.unset, "recette")} pas encore débloquée${z.unset > 1 ? "s" : ""}` : "", !verdict && isTouch() ? "Touchez l'emplacement." : ""]
      : [mode === Z.START ? `${act} le premier coin.` : mode === Z.END ? `${act} le coin opposé.` : many400 ? `Trop de bâtiments : ${PLAN_MAX} au plus.` : any ? "La base n'est jamais prise." : "Aucun bâtiment ici."];
    $("zoneS").textContent = lines.filter(Boolean).join(" · ");
    $("zoneC").replaceChildren(...(stamp ? costList(z.cost) : []));
    // Sur un écran étroit, seuls l'icône et les nombres restent : le nom passe en infobulle.
    [...$("zoneC").children].forEach((li, i) => { li.title = ITEM[z.cost[i][0]]; });
    for (const id of ["zDel", "zCopy"]) { $(id).hidden = mode !== Z.SET; $(id).disabled = !any || many400; }
    $("zPaste").hidden = mode !== Z.START || !z.n;
    $("zSave").hidden = !(stamp || mode === Z.SET && any && !many400);
    $("zPut").hidden = !stamp || !isTouch();
    $("zPut").disabled = verdict !== STAMP.OK;
  });
}
/** Démonte la zone fixée. */
function zoneRemove() {
  const { count: n, slabs } = game.zoneInfo(), r = game.zone(Z.REMOVE);
  sound.act(r);
  if (r === R.REMOVED) toast([n ? `${many(n, "bâtiment")} démonté${n > 1 ? "s" : ""}` : "", slabs ? `${many(slabs, "dalle")} enlevée${slabs > 1 ? "s" : ""}` : ""].filter(Boolean).join(", "));
  else toast(r === R.BLOCKED ? `Trop de bâtiments : ${PLAN_MAX} au plus` : "Aucun bâtiment dans la zone");
}
/** Copie la zone fixée et la prend en main. */
function zoneCopy() {
  const r = game.zone(Z.COPY);
  sound.act(r);
  if (r !== R.STARTED) toast(r === R.BLOCKED ? `Trop de bâtiments : ${PLAN_MAX} au plus` : "Aucun bâtiment à copier");
}
function zonePaste() { sound.act(game.zone(Z.PASTE)); }
/** Entre dans la sélection d'une zone, ou la quitte. */
function toggleZone() {
  if (surfaceOnly()) return;
  if (state !== "play") return;
  if (f[PLAYER + 18]) { toast("Descendez du véhicule pour construire"); return; }
  sound.act(game.zone(zoneMode() ? Z.OFF : Z.START));
}
function zoneLine() {
  const mode = zoneMode(), n = f[ZONE + 2], name = "<strong>Zone</strong>", key = (a, t) => ` · <kbd>${kk(a)}</kbd> ${t}`;
  if (mode === Z.START) return `${name} · cliquez le premier coin`;
  const slabs = mode === Z.END || mode === Z.SET ? readZone().slabs : 0;
  if (mode === Z.END) return `${name} · cliquez le coin opposé · ${holding(n, slabs)}`;
  if (mode === Z.SET) return `${name} · ${holding(n, slabs)}${n + slabs ? key("remove", "démonter") + key("copy", "copier") : ""}`;
  const why = zoneWhy(f[ZONE + 3], readZone());
  return `<strong>Copie</strong> · ${why ? `<span class="bad">${why.toLowerCase()}</span>` : "cliquez pour poser"}${key("rotate", "tourner")}`;
}

// ── Plans enregistrés ───────────────────────────────────────────────────────
// Gardés dans le navigateur, communs à toutes les parties : { v: 1, plans: [{ n: nom, d: entiers }] }.
const PLANS = "filon.plans";
function readPlans() {
  try { const s = JSON.parse(localStorage.getItem(PLANS)); if (s?.v === 1 && Array.isArray(s.plans)) return s.plans; } catch {}
  return [];
}
function writePlans(plans) {
  try { localStorage.setItem(PLANS, JSON.stringify({ v: 1, plans })); return true; } catch { toast("Ce navigateur refuse d'enregistrer le plan"); return false; }
}
/** Un plan abîmé reste rangé, mais n'est ni montré ni posé ; Blood juge de son contenu. */
const usable = (p) => typeof p?.n === "string" && Array.isArray(p.d) && p.d.every((v) => Number.isInteger(v) && v >= 0 && v <= 0xffffffff) && game.planCheck(p.d);
/** Vignette d'un plan vu de dessus : les convoyeurs ordinaires en gris, les machines dans leur couleur. */
function thumbnail(d) {
  const canvas = el("canvas"), g = canvas.getContext("2d"), side = 144;
  canvas.width = canvas.height = side;
  const pieces = [];
  for (let i = 0; i < d.length; i += 6) {
    // Un rectangle de dalles donne son coin et ses deux côtés ; un bâtiment, son centre.
    const [kind, x, y, s, wide, deep] = d.slice(i, i + 6), h = game.kinds[kind].half, floor = kind === FLOOR;
    pieces.push({ kind, opt: deep, x: floor ? x : x - h, y: floor ? y : y - h, wide: floor ? wide : 2 * h + 1, deep: floor ? deep : 2 * h + 1, z: floor ? -1 : (s >> 2) & 3 });
  }
  const low = (k) => Math.min(...pieces.map((p) => p[k])), high = (k) => Math.max(...pieces.map((p) => p[k] + p[k === "x" ? "wide" : "deep"]));
  const x = low("x"), y = low("y"), w = high("x") - x, h = high("y") - y, k = Math.min(16, (side - 8) / Math.max(w, h));
  const css = (c) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v) ** (1 / 2.2))).join()})`;
  for (const p of pieces.sort((a, b) => a.z - b.z)) {
    const kind = (p.kind === LIFT || p.kind === CROSS) && p.opt ? FAST_BELT : p.kind;
    g.fillStyle = [BELT, LIFT, CROSS].includes(kind) ? (p.z ? "#dfe3e6" : "#8b9298") : css(game.paint(kind));
    const gap = k > 4 ? 1 : 0;
    g.fillRect((side - w * k) / 2 + (p.x - x) * k, (side - h * k) / 2 + (p.y - y) * k, p.wide * k - gap, p.deep * k - gap);
  }
  canvas.setAttribute("aria-hidden", "true");
  return canvas;
}
/** Le plan en cours d'écriture : la zone fixée, sinon la dernière copie. */
const toKeep = () => (zoneMode() === Z.SET ? f[ZONE + 2] <= PLAN_MAX && f[ZONE + 2] + game.zoneInfo().slabs > 0 : game.zoneInfo().n > 0);
/** Ce que contient un plan enregistré. */
function contents(d) {
  let n = 0, slabs = 0;
  for (let i = 0; i < d.length; i += 6) { if (d[i] === FLOOR) slabs += d[i + 4] * d[i + 5]; else n++; }
  return holding(n, slabs);
}
function openPlans() {
  if (surfaceOnly()) return;
  if (state !== "play") return;
  open("plans");
  const can = toKeep();
  $("planSave").hidden = !can;
  $("planName").value = "";
  listPlans(can ? "" : "Pour enregistrer un plan, choisissez une zone puis copiez-la.");
}
function listPlans(note = "") {
  const plans = readPlans(), rows = [];
  plans.forEach((p, i) => {
    if (!usable(p)) return;
    const change = (edit) => { const all = readPlans(); edit(all); if (writePlans(all)) listPlans(); };
    const button = (text, go, cls = "go alt") => { const b = el("button", cls, text); b.type = "button"; b.onclick = go; return b; };
    const name = el("div", "", el("strong", "", p.n), el("small", "", contents(p.d)));
    const put = button("Poser", () => {
      if (f[PLAYER + 18]) { toast("Descendez du véhicule pour construire"); return; }
      if (!game.planRead(p.d)) return;
      sound.act(R.STARTED);
      $("plans").close();
    }, "go");
    const rename = button("Renommer", () => {
      const input = el("input"), form = el("form", "", input, el("button", "go alt", "OK"));
      input.type = "text"; input.maxLength = 40; input.value = p.n; input.setAttribute("aria-label", "Nouveau nom");
      form.onsubmit = (e) => { e.preventDefault(); const n = input.value.trim(); if (n) change((all) => { all[i].n = n; }); else listPlans(); };
      name.replaceChildren(form);
      input.select();
    });
    // La suppression se confirme d'un second appui.
    let sure = false;
    const drop = button("Supprimer", () => { if (sure) change((all) => { all.splice(i, 1); }); else { sure = true; drop.textContent = "Confirmer ?"; } });
    drop.onblur = () => { sure = false; drop.textContent = "Supprimer"; };
    rows.unshift(el("li", "", thumbnail(p.d), name, el("div", "row", put, rename, drop)));
  });
  $("planList").replaceChildren(...rows);
  $("planNote").textContent = note || (rows.length ? "" : "Aucun plan enregistré pour l'instant.");
}
function keepPlan(e) {
  e.preventDefault();
  // Une zone fixée est d'abord copiée.
  if (zoneMode() === Z.SET && game.zone(Z.COPY) !== R.STARTED) return;
  const d = game.planWrite();
  if (!d.length) return;
  const plans = readPlans(), name = $("planName").value.trim() || `Plan ${plans.length + 1}`;
  if (!writePlans([...plans, { n: name, d }])) return;
  sound.act(R.STARTED);
  $("planName").value = "";
  listPlans(`« ${name} » est enregistré.`);
}
function bindPlans() { $("planSave").onsubmit = keepPlan; }

// ── Invite sous le viseur ───────────────────────────────────────────────────
const CAVE = ["", "Grotte de glace", "Cathédrale de sel", "Grotte des racines", "Galerie inondée"];
const below = () => f[EXTRA + 43];
function surfaceOnly() {
  if (!below()) return false;
  toast("Disponible uniquement à la surface");
  return true;
}
function describe() {
  const tool = f[36], step = f[54], kind = f[38], P = (i) => f[PLAYER + i];
  const bad = (t) => `<span class="bad">${t}</span>`, ok = (t) => `<span class="ok">${t}</span>`;
  const use = (t) => (isTouch() ? `<strong>Utiliser</strong> : ${t}` : isPad() ? `<kbd>${padGlyph("x")}</kbd> ${t}` : `<kbd>${kk("use")}</kbd> ${t}`);
  if (f[EXTRA + 48]) return use(below() ? "revenir à la surface" : "entrer · " + CAVE[f[EXTRA + 48]]);
  if (f[EXTRA + 51] === 3) return `<strong>Gisement souterrain : ${ITEM[f[EXTRA + 58]].toLowerCase()}</strong> · ${use("maintenir pour extraire")}`;
  if (f[EXTRA + 51]) return use((f[EXTRA + 51] === 1 ? "maintenir pour extraire la géode" : "maintenir pour fouiller la foreuse") + " · " + f[EXTRA + 59] + " × " + ITEM[f[EXTRA + 58]]);
  if (below()) return "";
  if (P(18) && P(27)) {
    if (P(27) === 1) return ok("Petite pierre · passage possible");
    return bad(["", "", "Gros rocher · contournez", "Cactus · contournez", "Tronc · contournez", "Eau profonde · risque de perdre le buggy", "Pente trop raide · contournez"][P(27)]);
  }
  if (P(18)) return isTouch() ? use("descendre") : isPad() ? `<kbd>${padGlyph("x")}</kbd> descendre · <kbd>↓</kbd> ranger le véhicule` : `<kbd>${kk("use")}</kbd> descendre · <kbd>${kk("remove")}</kbd> ranger le véhicule`;
  // En tactile, le panneau de la zone dit déjà tout, et la place manque.
  if (zoneMode()) return isTouch() ? "" : zoneLine();
  if (tool === REMOVE) return kind && kind !== HUB ? `<strong>Démonter : ${KIND[kind]}</strong>` : "<strong>Démonter</strong> · visez un bâtiment";
  if (tool) {
    const name = `<strong>${KIND[tool]}</strong>`, up = ` · <strong>${LEVEL[f[71]]}</strong>${f[71] && !isTouch() ? ` (<kbd>${isPad() ? "↑" : kk("height")}</kbd> pour changer)` : ""}`, act = isTouch() ? "touchez" : isPad() ? padGlyph("r2") : "cliquez";
    const elevated = f[71] && RAISED.includes(tool);
    if (!step && elevated) return `${name}${up} · visez une case au sol`;
    if (!step) return isTouch() ? `${name} · touchez ${isBelt(tool) ? (f[53] ? "l'arrivée" : "le départ") : "l'emplacement"}${RAISED.includes(tool) || ALOFT.includes(tool) ? up : ""}` : `${name} · visez le sol`;
    if (tool === FLOOR) {
      const n = f[EXTRA + SLABS], lack = step === 3 ? ` · ${bad("béton insuffisant")}` : "";
      if (step === 2) return `${name} · ${bad("rien à daller ici")}`;
      return f[53] ? `${name} · ${many(n, "dalle")}${lack}` : `${name} · ${act} le premier coin, puis l'opposé${lack}`;
    }
    if (step === 3) return `${name}${elevated ? up : ""} · ${bad("matériaux insuffisants")}`;
    if (step === 2) return `${name}${elevated ? up : ""} · ${bad(tool === DRONE_PORT && f[TALLY + DRONE_PORT] >= PORT_MAX ? `${PORT_MAX} ports au plus` : { [MINER]: "à poser sur un gisement", [MINER2]: "à poser sur un gisement", [BELT]: "passage bloqué", [FAST_BELT]: "passage bloqué", [BOAT]: "à mettre à l'eau", [WIND]: "il faut une pente douce, au sec et libre", [BUGGY]: "terrain trop encombré", [WALKWAY]: "place occupée ou terrain trop haut", [STAIRS]: "il faut deux étages libres, et trois marches au plus" }[tool] ?? "il faut un sol plat et libre")}`;
    if (ALOFT.includes(tool)) return `${name}${up}${drone ? ` · ${act} pour poser` : ""}`;
    if (f[EXTRA + 4]) return `${name} · ${act} pour remplacer cette foreuse`;
    if (isBelt(tool)) return f[53] ? `${name} · ${f[50]} case${f[50] > 1 ? "s" : ""}${up}` : `${name} · ${act} sur le départ${elevated ? " au sol" : ""}${up}`;
    const here = SOURCES.includes(tool) ? ` · ${ok(`≈ ${Math.round(f[EXTRA + 10])} MW ici`)}` : f[71] && RAISED.includes(tool) ? up : "";
    return drone || here ? `${name}${here}${drone ? ` · ${act} pour poser` : ""}` : "";
  }
  const transport = transportLine(use);
  if (transport) return transport;
  if (P(22) < game.wrecks.length) return use("maintenir pour fouiller l'épave");
  if (P(19)) return use(`conduire : ${KIND[P(20)].toLowerCase()}`);
  if (!kind) return f[45] ? `<strong>${P(26) ? "Gisement riche" : "Gisement"} : ${ITEM[f[45]].toLowerCase()}</strong>${P(8) ? ` · ${use("maintenir pour extraire")}` : ""}` : "";
  const name = `<strong>${KIND[kind]}${f[EXTRA + 3] && kind !== FAST_BELT ? " rapide" : ""}</strong>`;
  if (kind === LAMPPOST) return `${name} · ${ok(f[44] > 0.5 ? "allumée" : "s'allume à la tombée du jour")}`;
  if (kind === HUB) return `${name} · ${use("ouvrir le terminal")}`;
  if (ALOFT.includes(kind) || kind === WALL) return name;
  if (kind === SIGN) return `${name} · ${f[EXTRA + SHOWN] ? ITEM[f[EXTRA + SHOWN]].toLowerCase() : "vierge"} · ${use("choisir")}`;
  if (kind === CHEST) return `${name} · ${chestText()} · ${use("ouvrir")}`;
  if (kind === ROUTER) return `${name} · ${splitLabel(f[EXTRA])} · ${use("régler")}`;
  if (kind === SORTER) return `${name} · ${f[EXTRA + 2] ? bad(sortText()) : sortText()} · ${use("régler")}`;
  if (isCarrier(kind)) return f[56] ? `${name} · ${ITEM[f[56]].toLowerCase()} · ${use("prendre")}` : `${name} · vide`;
  const [text, good] = status();
  return `${name} · ${good ? ok(text) : bad(text)}${speedOf() !== 100 ? ` · ${speedOf()} %` : ""} · ${use("ouvrir")}`;
}
/** Les deux lignes sous la barre d'une fiche : puissance, puis ce qui la fait varier. */
function powerLines(kind, watts) {
  const line = (t) => el("div", "soft", t), percent = (v) => `${Math.round(v * 100)} %`;
  if (kind === BATTERY) return [line(`Réserve : ${number.format(Math.round(f[EXTRA + 11]))} / ${number.format(f[EXTRA + 12])} MJ`), line(`${number.format(Math.round(f[EXTRA + 12] / f[TALLY + BATTERY]))} MJ par batterie`)];
  if (SOURCES.includes(kind)) return [line(`Site : ${percent(f[EXTRA + 9])}`), line(`${kind === WIND ? "Vent" : "Ensoleillement"} ${percent(2 * f[40])}`)];
  return [line(game.kinds[kind].burns ? `Fournit ${Math.round(f[EXTRA + 8])} MW` : `Consomme ${number.format(Math.round(watts * 10) / 10)} MW`), line(`Activité ${percent(Math.min(1, f[44]))}`)];
}
/** État de la machine visée : texte, et vrai si tout va bien. */
function status() {
  const kind = f[38], why = f[EXTRA + 16];
  if (why === 2) return [`attend : ${game.recipes[f[39]].in.filter(([, n], k) => f[RESERVES + k] < n).map(([i]) => ITEM[i]).join(", ").toLowerCase()}`, false];
  const fuel = game.kinds[kind]?.burns;
  if (why === 5) return [`attend du ${ITEM[fuel].toLowerCase()}`, false];
  if (why) return [HALT[why].state, false];
  if (fuel) return [`${Math.round(f[EXTRA + 8])} MW`, true];
  if (SOURCES.includes(kind)) return [`${Math.round(f[EXTRA + 8])} MW`, true];
  if (kind === BATTERY) return [`chargées à ${Math.round(charged() * 100)} %`, f[EXTRA + 11] > 0];
  return [f[40] > 0 || isMiner(kind) ? "en marche" : "prête", true];
}

// ── Machines arrêtées ───────────────────────────────────────────────────────
// La raison vient de Blood ; ici, son nom et son signe, les mêmes qu'au-dessus des machines.
const HALT = [null,
  { name: "Sans recette", state: "sans recette", color: "#c57dff", shape: "M10 1a9 9 0 1 1-.01 0ZM10 6a4 4 0 1 0 .01 0Z" },
  { name: "Entrée vide", state: "entrée vide", color: "#ffd21f", shape: "M1 3H19L10 19Z" },
  { name: "Sortie pleine", state: "sortie bloquée", color: "#ff4a3d", shape: "M3 3H17V17H3Z" },
  { name: "Manque de courant", state: "ralentie par le manque de courant", color: "#4fd2ff", shape: "M13 0L3 12H9L6 20L17 7H11Z" },
  { name: "Sans combustible", state: "sans combustible", color: "#ffffff", shape: "M2 5L5 2L10 7L15 2L18 5L13 10L18 15L15 18L10 13L5 18L2 15L7 10Z" },
  { name: "Sans liaison", state: "sans liaison", color: "#59ff9f", shape: "M6 1a5 5 0 1 1-.01 0ZM6 4a2 2 0 1 0 .01 0ZM14 9a5 5 0 1 1-.01 0ZM14 12a2 2 0 1 0 .01 0Z" }];
const haltPaths = HALT.map(h => h && new Path2D(h.shape));
function haltIcon(why) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS(svg.namespaceURI, "path");
  svg.setAttribute("viewBox", "-1 -1 22 22");
  svg.setAttribute("class", "sign");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", HALT[why].shape);
  path.setAttribute("fill", HALT[why].color);
  path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  return svg;
}
/** Le signe d'une raison sur une toile, centré en (x, y). */
function drawHalt(c, why, x, y, size) {
  const k = size / 20, shape = haltPaths[why];
  c.save();
  c.translate(x - 10 * k, y - 10 * k);
  c.scale(k, k);
  c.strokeStyle = "#14171a"; c.lineWidth = 3; c.stroke(shape);
  c.fillStyle = HALT[why].color; c.fill(shape, "evenodd");
  c.restore();
}
/** Machine arrêtée que la boussole montre, ou null. */
let sought = null, checked = 0;
function seek(why) {
  const d = (m) => Math.hypot(m.x - f[PLAYER + 24], m.z - f[PLAYER + 25]);
  sought = game.halts().list.filter((m) => m.why === why).sort((a, b) => d(a) - d(b))[0] ?? null;
  if (!sought) return;
  $("stats").close();
  toast(`${HALT[why].name} : repère sur la boussole, à ${Math.round(d(sought))} m`);
}
/** Le repère tombe quand la machine repart ; il suit un changement de raison. */
function followSought() {
  const m = game.halts().list.find((m) => m.id === sought.id);
  sought = m && m.x === sought.x && m.z === sought.z ? m : null;
}
function refreshHalts() {
  const { count } = game.halts();
  set("halts", count.join(), () => {
    const total = count.slice(1).reduce((a, b) => a + b, 0);
    $("haltsP").textContent = total ? "Touchez une raison pour repérer la machine la plus proche." : "Aucune machine arrêtée.";
    const focus = document.activeElement?.dataset?.halt;
    $("halts").replaceChildren(...HALT.map((h, why) => {
      if (!why || !count[why]) return "";
      const b = el("button", "", haltIcon(why), h.name, el("b", "", String(count[why])));
      b.dataset.halt = why;
      b.onclick = () => seek(why);
      return b;
    }));
    if (focus) $("halts").querySelector(`[data-halt="${focus}"]`)?.focus();
  });
}

// ── Boussole ────────────────────────────────────────────────────────────────
const compass = $("compass").getContext("2d");
/** Visite les instances affichées d'un modèle : position et couleur. */
function spots(model, visit) {
  const o = HEADER + game.base(model) * STRIDE;
  for (let i = 0; i < f[FIRST_COUNT + model]; i++) visit(f[o + i * STRIDE], f[o + i * STRIDE + 2], o + i * STRIDE);
}
const SCAN_ORES = [
  [1, "Plaine et biomes"], [2, "Plaine et biomes"], [3, "Plaine et biomes"], [4, "Plaine et biomes"],
  [20, "Dunes d'ambre"], [21, "Marais"], [22, "Monts gelés"], [23, "Forêt géante"],
  [37, "Uniquement dans les grottes"],
];
let scan = null, scanTimer;
function clearScan() {
  clearTimeout(scanTimer);
  scan = null;
  $("mapScan").textContent = "";
  $("clearScan").hidden = true;
  $("scanChoices").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
}
function openScanner() {
  if (surfaceOnly()) return;
  $("scanChoices").replaceChildren(...SCAN_ORES.map(([id, region]) => {
    const b = el("button", "", itemIcon(id), el("span", "", ITEM[id], el("small", "", region)));
    b.setAttribute("aria-pressed", String(scan?.id === id));
    b.onclick = () => { $("scanD").close(); scanOre(id); };
    return b;
  }));
  $("clearScan").hidden = !scan;
  open("scanD");
}
const scanDistance = ({ x, z }) => Math.hypot(x - f[PLAYER + 24], z - f[PLAYER + 25]);
const nearestFirst = (a, b) => scanDistance(a) - scanDistance(b);
function scanOre(id) {
  const caves = id === 37;
  const targets = (caves ? [...game.caves] : game.nodes.filter((n) => n.item === id))
    .sort(nearestFirst).slice(0, caves ? 2 : 3);
  clearScan();
  if (!targets.length) { toast("Aucun signal détecté"); return; }
  scan = { id, targets, color: game.color(id) };
  scanTimer = setTimeout(clearScan, 60000);
  sound.scan();
  const distance = Math.round(scanDistance(targets[0]));
  const count = targets.length === 1 ? "1 gisement repéré" : targets.length + " gisements repérés";
  const message = caves
    ? `Cobalt : uniquement dans les grottes · entrée la plus proche à ${distance} m`
    : `Scanner : ${ITEM[id].toLowerCase()} le plus proche à ${distance} m (${count})`;
  toast(message, 4000);
  $("mapScan").textContent = message;
  if ($("mapD").open) {
    mapView.span = MAP_SIZE;
    panMap(MAP_LOW, MAP_LOW);
    refreshMap();
  }
}
function scanRing(c, x, y, radius) {
  c.save();
  c.beginPath();
  c.arc(x, y, radius * (1 + 0.2 * Math.sin(performance.now() / 220)), 0, 2 * Math.PI);
  c.strokeStyle = "#fff"; c.lineWidth = 6; c.stroke();
  c.strokeStyle = scan.color; c.lineWidth = 4; c.stroke();
  c.restore();
}
function drawCompass() {
  // La toile suit la taille affichée : les lettres gardent leurs proportions sur un écran étroit.
  const c = compass, H = c.canvas.height, W = Math.max(2, Math.round((H * c.canvas.clientWidth) / Math.max(1, c.canvas.clientHeight)));
  if (c.canvas.width !== W) c.canvas.width = W;
  const half = Math.min(70, Math.max(40, W / 8)), deg = 180 / Math.PI;
  // Rien n'a bougé : le dessin précédent reste valable.
  let still = `${W}|${f[60]}|${f[62]}|${f[PLAYER + 24]}|${f[PLAYER + 25]}|${f[PLAYER + 12]}`;
  for (const m of VEHICLES) spots(m, (x, z) => { still += `|${x},${z}`; });
  if (sought) still += `|${sought.id},${sought.why}`;
  still += `|${markRev}|${below()}`;
  if (scan) still += "|" + performance.now();
  if (cache.compass === still) return;
  cache.compass = still;
  const facing = Math.atan2(f[60], -f[62]) * deg, wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  const at = (a) => { const d = wrap(a - facing); return Math.abs(d) < half ? W / 2 + (d / half) * (W / 2) : null; };
  const fade = (x) => Math.min(1, (1 - Math.abs(x / (W / 2) - 1)) * 4);
  c.clearRect(0, 0, W, H);
  c.textAlign = "center";
  c.shadowColor = "#000b"; c.shadowBlur = 5;
  for (let a = 0; a < 360; a += 15) {
    const x = at(a);
    if (x === null) continue;
    c.globalAlpha = fade(x);
    const name = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SO", 270: "O", 315: "NO" }[a];
    c.fillStyle = "#f1efea";
    if (name) { c.font = `${name.length > 1 ? "500 24" : "700 34"}px "Avenir Next", system-ui, sans-serif`; c.fillText(name, x, 32); } else c.fillRect(x - 1.5, 12, 3, 16);
  }
  const px = f[PLAYER + 24], pz = f[PLAYER + 25];
  const mark = (x, z, color, square) => {
    const d = Math.hypot(x - px, z - pz), p = at(Math.atan2(x - px, pz - z) * deg);
    if (p === null) return;
    c.globalAlpha = fade(p);
    c.fillStyle = color;
    c.beginPath();
    if (square) c.rect(p - 8, 44, 16, 16); else { c.moveTo(p, 41); c.lineTo(p + 11, 52); c.lineTo(p, 63); c.lineTo(p - 11, 52); }
    c.fill();
    c.font = '500 21px "Avenir Next", system-ui, sans-serif';
    c.fillText(`${Math.round(d)} m`, p, 84);
  };
  if (below()) { mark(f[EXTRA + 50], 0, "#ffcb70", true); c.globalAlpha = 1; return; }
  mark(48.5, 48.5, "#f59331", true);
  for (const m of VEHICLES) spots(m, (x, z) => mark(x, z, "#f1efea", true));
  // Signal de l'épave la plus proche encore pleine.
  let best = null;
  game.wrecks.forEach((w, i) => { const d = Math.hypot(w.x - px, w.z - pz); if (!((f[PLAYER + 12] >> i) & 1) && d < 210 && (!best || d < best.d)) best = { ...w, d }; });
  if (best) mark(best.x, best.z, "#5ff0d6");
  compassMarks(c, at, wrap, W, half, facing);
  if (sought) {
    // Hors du champ, le repère reste au bord, du côté où tourner.
    const d = wrap(Math.atan2(sought.x - px, pz - sought.z) * deg - facing), x = Math.min(W - 24, Math.max(24, W / 2 + (d / half) * (W / 2)));
    c.globalAlpha = 1;
    drawHalt(c, sought.why, x, 52, 30);
    c.fillStyle = HALT[sought.why].color;
    c.font = '600 21px "Avenir Next", system-ui, sans-serif';
    c.fillText(`${Math.round(Math.hypot(sought.x - px, sought.z - pz))} m`, x, 88);
  }
  c.globalAlpha = 1;
  if (scan) {
    const targets = scan.targets.sort(nearestFirst);
    // Dessiner le plus proche en dernier pour garder sa distance lisible.
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i], angle = Math.atan2(t.x - px, pz - t.z) * deg;
      const pos = at(angle);
      if (pos === null && i > 0) continue;
      const x = Math.max(42, Math.min(W - 42, pos ?? (wrap(angle - facing) < 0 ? 0 : W)));
      scanRing(c, x, 52, 13);
      c.fillStyle = scan.color;
      c.fillRect(x - 5, 47, 10, 10);
      c.fillStyle = "#14171a"; c.fillRect(x - 40, 69, 80, 25);
      c.fillStyle = "#fff"; c.font = '600 20px system-ui';
      c.fillText(`${Math.round(scanDistance(t))} m`, x, 89);
    }
  }
}

// ── Carte ───────────────────────────────────────────────────────────────────
const relief = document.createElement("canvas");
relief.width = relief.height = LAND;
/** Peint l'île vue de haut, une fois par partie. */
function paintMap() {
  const v = game.terrain(), image = new ImageData(LAND, LAND), mix = (p, q, k) => p.map((c, i) => c + (q[i] - c) * k);
  for (let i = 0; i < LAND * LAND; i++) {
    const y = v[i * 8 + 1], a = v[i * 8 + 6], b = v[i * 8 + 7];
    let c;
    if (y < WATER) { const d = Math.min(1, -y / 15); c = [52 - 34 * d, 150 - 92 * d, 168 - 66 * d]; }
    else {
      c = mix(mix(mix(mix([110, 125, 60], [220, 175, 100], Math.max(a, 0)), [40, 95, 45], Math.max(-a, 0)), [225, 232, 240], Math.max(b, 0)), [95, 105, 75], Math.max(-b, 0));
      const k = 0.84 + v[i * 8 + 3] * 0.45 - v[i * 8 + 5] * 0.4;
      c = c.map((n) => n * k);
    }
    image.data.set([...c, 255], i * 4);
  }
  relief.getContext("2d").putImageData(image, 0, 0);
}
// Le brouillard de la carte, une case par pixel : seule l'opacité change ensuite.
const fog = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }), cloud = new ImageData(128, 128);
for (let i = 0; i < 16384; i++) cloud.data.set([24, 28, 32], i * 4);
function refreshMap() {
  const c = $("big").getContext("2d"), W = c.canvas.width;
  const { x, z, span } = mapView, k = W / span, X = (v) => (v - x) * k, Y = (v) => (v - z) * k;
  const left = x - MAP_LOW, top = z - MAP_LOW;
  c.imageSmoothingQuality = "high";
  c.drawImage(relief, 64 + left / 2, 64 + top / 2, span / 2, span / 2, 0, 0, W, W);
  const seen = game.seen(), known = (x, z) => {
    const i = Math.floor((x - MAP_LOW) / 8), j = Math.floor((z - MAP_LOW) / 8);
    return i >= 0 && i < 128 && j >= 0 && j < 128 && seen[j * 128 + i] > 0;
  };
  for (let i = 0; i < 16384; i++) cloud.data[i * 4 + 3] = seen[i] ? 0 : 244;
  const stopped = game.halts().list;
  const dot = (x, z, r, color, line = "#14171a") => { c.beginPath(); c.arc(X(x), Y(z), r, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 2.5; c.strokeStyle = line; c.stroke(); };
  for (const n of game.nodes) if (known(n.x, n.z)) dot(n.x, n.z, n.rich ? 11 : 8, game.color(n.item), "#f1efea");
  c.fillStyle = "#f1efea";
  for (const m of LINES) spots(m, (x, z) => c.fillRect(X(x) - 1.5, Y(z) - 1.5, 3, 3));
  c.fillStyle = "#f59331";
  for (const m of MACHINES) spots(m, (x, z) => c.fillRect(X(x) - 3, Y(z) - 3, 6, 6));
  fog.getContext("2d").putImageData(cloud, 0, 0);
  c.drawImage(fog, left / 8, top / 8, span / 8, span / 8, 0, 0, W, W);
  game.caves.forEach(({ x, z }, i) => {
    if (!(f[EXTRA + 49] & (2 << i))) return;
    dot(x, z, 14, "#ffcb70");
    c.fillStyle = "#14171a";
    c.beginPath(); c.arc(X(x), Y(z), 7, Math.PI, 2 * Math.PI); c.fill();
    c.fillRect(X(x) - 7, Y(z), 14, 8);
  });
  game.wrecks.forEach((w, i) => { const done = (f[PLAYER + 12] >> i) & 1; if (done || known(w.x, w.z)) { c.save(); c.translate(X(w.x), Y(w.z)); c.rotate(Math.PI / 4); c.fillStyle = done ? "#8b9195" : "#5ff0d6"; c.strokeStyle = "#14171a"; c.lineWidth = 2.5; c.fillRect(-9, -9, 18, 18); c.strokeRect(-9, -9, 18, 18); c.restore(); } });
  c.fillStyle = "#f59331"; c.strokeStyle = "#14171a"; c.lineWidth = 3;
  c.fillRect(X(48.5) - 11, Y(48.5) - 11, 22, 22); c.strokeRect(X(48.5) - 11, Y(48.5) - 11, 22, 22);
  for (const m of VEHICLES) spots(m, (x, z) => { c.fillStyle = "#f1efea"; c.fillRect(X(x) - 8, Y(z) - 8, 16, 16); c.strokeRect(X(x) - 8, Y(z) - 8, 16, 16); });
  for (const m of stopped) drawHalt(c, m.why, X(m.x), Y(m.z), 19);
  c.save();
  c.translate(X(f[PLAYER + 24]), Y(f[PLAYER + 25]));
  c.rotate(Math.atan2(f[62], f[60]));
  c.beginPath(); c.moveTo(19, 0); c.lineTo(-12, 13); c.lineTo(-6, 0); c.lineTo(-12, -13); c.closePath();
  c.fillStyle = "#fff"; c.lineWidth = 4; c.stroke(); c.fill();
  c.restore();
  drawTransport(c, X, Y);
  drawMarks(c, X, Y);
  if (scan) for (const t of scan.targets) {
    dot(t.x, t.z, 7, scan.color, "#fff");
    scanRing(c, X(t.x), Y(t.z), 22);
  }
}
const ones = (v) => { let n = 0; for (; v; v &= v - 1) n++; return n; };
function fillMapSide() {
  const line = (color, text, n) => { const i = el("i"); i.style.background = color; return el("li", "", i, text, el("span", "", n ?? "")); };
  const places = f[PLAYER + 14];
  $("tally").replaceChildren(...PLACE.map(([name, color], i) => ((places >> i) & 1 ? line(color, name) : line("#3a4046", "Région inconnue"))), line("#5ff0d6", "Épaves", `${ones(f[PLAYER + 12])} / ${game.wrecks.length}`), line("#6fd8ff", "Cristaux", `${f[PLAYER + 13]} / ${game.gems}`));
  const { count } = game.halts(), halted = HALT.map((h, why) => { if (!why) return ""; const li = line("", h.name, count[why] || ""); li.firstChild.replaceWith(haltIcon(why)); return li; });
  $("legend").replaceChildren(line("#f59331", "Base et machines"), line("#ffcb70", "Grotte"), line("#f1efea", "Véhicules"), ...SCAN_ORES.map(([id]) => {
    const b = el("button", "", ITEM[id]);
    b.title = "Scanner : " + ITEM[id];
    b.onclick = () => scanOre(id);
    return line(game.color(id), b);
  }), ...transportLegend(line), ...halted);
  const got = UPGRADE.filter((_, i) => (f[PLAYER + 12] >> i) & 1);
  $("ups").replaceChildren(...(got.length ? got.map(([a, b]) => el("li", "", `${a} : ${b}`)) : [el("li", "soft", "Aucune pour l'instant. Suivez le losange de la boussole.")]));
}

// ── Panneaux ────────────────────────────────────────────────────────────────
const panel = () => document.querySelector("dialog[open]");
function open(id) { digging = grabbing = mouse.down = false; keys.clear(); $(id).showModal(); if (locked()) document.exitPointerLock(); sound.act(R.STARTED); }

let shown = 0;
function openBuild() {
  if (surfaceOnly()) return;
  $("groups").replaceChildren(...GROUPS.map(([title, kinds]) => el("section", "", el("h3", "", title), el("div", "slots", ...kinds.map((k) => {
    const off = lockedKind(k), b = el("button", off ? "slot off" : "slot", img(icons.kind[k]), KIND[k]);
    b.dataset.build = k;
    b.onmouseenter = b.onfocus = () => detail(k);
    b.onclick = () => { if (lockedKind(k)) { sound.act(R.BLOCKED); return; } $("build").close(); if (f[36] !== k) game.tool(k); };
    return b;
  })))));
  open("build");
  detail(shown && !lockedKind(shown) ? shown : 1);
}
function detail(k) {
  shown = k;
  const { tier, watts, gives, store, cost } = game.kinds[k], bits = [img(icons.kind[k], "ic big"), el("h3", "", KIND[k]), el("p", "", ABOUT[k])];
  if (lockedKind(k)) bits.push(el("p", "bad", `Débloqué après le palier ${tier}.`));
  if (watts) bits.push(el("p", "", `Consomme ${watts} MW.`));
  if (gives && SOURCES.includes(k)) bits.push(el("p", "", `Fournit ${gives} MW ${k === WIND ? "en plaine, par vent moyen" : "en plaine, en plein jour"}.`));
  if (store) bits.push(el("p", "", `Garde ${number.format(store)} MJ, soit 30 MW pendant ${lasts(store / 30)}.`));
  const rows = costList(cost);
  cost.forEach(([item], idx) => {
    if (!recipeFor(item)) return;
    rows[idx].classList.add("jump");
    rows[idx].title = `Voir la recette : ${ITEM[item]}`;
    rows[idx].onclick = () => { $("build").close(); openGuide({ type: "item", id: item }); };
  });
  bits.push(el("ul", "costs", ...rows));
  if (cost.some(([item]) => recipeFor(item))) {
    const all = el("button", "go alt", "Voir tous les ingrédients");
    all.onclick = () => { $("build").close(); openGuide({ type: "kind", id: k }); };
    bits.push(all);
  }
  if (!isTouch() && !isPad()) bits.push(el("p", "soft", "Appuyez sur un chiffre pour le mettre dans la barre."));
  $("detail").replaceChildren(...bits);
}

// ── Recettes et chaîne complète d'ingrédients ───────────────────────────────
const ORIGIN_OF = {
  1: "Plaine et biomes", 2: "Plaine et biomes", 3: "Plaine et biomes", 4: "Plaine et biomes",
  20: "Dunes d'ambre (est)", 21: "Marais (sud)", 22: "Monts gelés (nord)", 23: "Forêt géante (ouest)",
  37: "Grottes uniquement",
};
const CRAFTERS = [SMELTER, 4, 6, MIXER];
let guideTab = "items", guidePick = null, guideBack = [];
const fmtQty = (n) => number.format(Math.round(n * 100) / 100);
const recipeFor = (item) => game.recipes.find((r) => r.id && r.out === item);
function itemDepth(item) {
  const r = recipeFor(item);
  return r ? 1 + Math.max(0, ...r.in.map(([i]) => itemDepth(i))) : 0;
}
function guideChain(direct) {
  const totals = new Map();
  for (const [id, n] of direct) totals.set(id, (totals.get(id) ?? 0) + n);
  let top = 0;
  for (const [id] of totals) top = Math.max(top, itemDepth(id));
  const steps = [];
  for (let d = top; d >= 1; d--) {
    for (const [id, qty] of [...totals.entries()]) {
      if (itemDepth(id) !== d) continue;
      const r = recipeFor(id), runs = qty / r.n;
      const inputs = r.in.map(([i, n]) => [i, n * runs]);
      steps.push({ item: id, qty, recipe: r, inputs });
      for (const [i, need] of inputs) totals.set(i, (totals.get(i) ?? 0) + need);
    }
  }
  const raw = [...totals.entries()].filter(([id]) => itemDepth(id) === 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return { steps, raw };
}
function defaultGuidePick() {
  const lots = wanted();
  const todo = lots.find(([item, n]) => f[STOCK + item] < n && recipeFor(item)) ?? lots.find(([item]) => recipeFor(item));
  return { type: "item", id: todo ? todo[0] : 5 };
}
function selectGuide(next, pushBack = false) {
  if (pushBack && guidePick && (guidePick.type !== next.type || guidePick.id !== next.id)) {
    guideBack.push(guidePick);
    if (guideBack.length > 8) guideBack.shift();
  }
  guidePick = next;
  const wantTab = next.type === "kind" ? "kinds" : "items";
  const tabChanged = guideTab !== wantTab;
  guideTab = wantTab;
  forget("guide");
  if (tabChanged) renderGuideCatalog();
  refreshGuide();
}
function openGuide(target = null) {
  guideBack = [];
  if (target) {
    guidePick = target;
    guideTab = target.type === "kind" ? "kinds" : "items";
  } else if (!guidePick) {
    guidePick = defaultGuidePick();
    guideTab = "items";
  }
  forget("guide");
  renderGuideCatalog();
  open("guideD");
  refreshGuide();
}
function renderGuideCatalog() {
  $("gItems").setAttribute("aria-pressed", String(guideTab === "items"));
  $("gKinds").setAttribute("aria-pressed", String(guideTab === "kinds"));
  const sections = [];
  if (guideTab === "items") {
    const orderItems = wanted().map(([i]) => i).filter((i) => recipeFor(i));
    const itemSlot = (item, r = recipeFor(item)) => {
      const off = r.tier > f[48], b = el("button", off ? "slot off" : "slot", itemIcon(item), ITEM[item]);
      b.dataset.gitem = item;
      b.onclick = () => { guideBack = []; selectGuide({ type: "item", id: item }); if (innerWidth <= 860) $("guideDetail").scrollIntoView({ behavior: "smooth" }); };
      return b;
    };
    if (orderItems.length) sections.push(el("section", "", el("h3", "", `Commande : ${orderName()}`), el("div", "slots", ...orderItems.map((i) => itemSlot(i)))));
    for (const m of CRAFTERS) {
      const list = game.recipes.filter((r) => r.id && r.machine === m);
      if (list.length) sections.push(el("section", "", el("h3", "", KIND[m]), el("div", "slots", ...list.map((r) => itemSlot(r.out, r)))));
    }
  } else {
    for (const [title, kinds] of GROUPS) {
      sections.push(el("section", "", el("h3", "", title), el("div", "slots", ...kinds.map((k) => {
        const off = lockedKind(k), b = el("button", off ? "slot off" : "slot", img(icons.kind[k]), KIND[k]);
        b.dataset.gkind = k;
        b.onclick = () => { guideBack = []; selectGuide({ type: "kind", id: k }); if (innerWidth <= 860) $("guideDetail").scrollIntoView({ behavior: "smooth" }); };
        return b;
      }))));
    }
  }
  $("guideGroups").replaceChildren(...sections);
}
function refreshGuide() {
  if (!guidePick) guidePick = defaultGuidePick();
  const key = `${guideTab}|${guidePick.type}|${guidePick.id}|${guideBack.length}|${f[48]}|${f[EXTRA + 41]}|${below()}|${ITEM.map((_, i) => f[STOCK + i]).join(",")}`;
  set("guide", key, () => {
    for (const b of $("guideGroups").querySelectorAll("[data-gitem]")) b.setAttribute("aria-current", String(guidePick.type === "item" && Number(b.dataset.gitem) === guidePick.id));
    for (const b of $("guideGroups").querySelectorAll("[data-gkind]")) b.setAttribute("aria-current", String(guidePick.type === "kind" && Number(b.dataset.gkind) === guidePick.id));
    const bits = [];
    if (guideBack.length) {
      const prev = guideBack[guideBack.length - 1], prevName = prev.type === "kind" ? KIND[prev.id] : ITEM[prev.id];
      const backB = el("button", "go alt", `← ${prevName}`);
      backB.onclick = () => { const p = guideBack.pop(); selectGuide(p, false); };
      bits.push(el("div", "row", backB));
    }
    const isItem = guidePick.type === "item";
    const r = isItem ? recipeFor(guidePick.id) : null;
    const kInfo = !isItem ? game.kinds[guidePick.id] : null;
    const direct = isItem ? r.in : kInfo.cost;
    const tier = isItem ? r.tier : kInfo.tier;
    const haste = f[EXTRA + 41] || 1;
    if (isItem) {
      const title = `${ITEM[r.out]}${r.n > 1 ? ` × ${r.n}` : ""}`;
      const rate = `${KIND[r.machine]} · ${fmtQty(r.time / haste)} s (${perMinute(r.n, r.time / haste)})`;
      const stock = `En stock : ${number.format(f[STOCK + r.out])}`;
      bits.push(el("div", "head", itemIcon(r.out), el("h3", "", title), el("div", "soft", rate), el("div", "soft", stock)));
    } else {
      const k = guidePick.id;
      const sub = kInfo.watts ? `Consomme ${kInfo.watts} MW` : kInfo.gives ? `Fournit ${kInfo.gives} MW` : kInfo.store ? `Réserve ${number.format(kInfo.store)} MJ` : "Bâtiment";
      const built = `Posés : ${number.format(f[TALLY + k] ?? 0)}`;
      bits.push(el("div", "head", img(icons.kind[k]), el("h3", "", KIND[k]), el("div", "soft", sub), el("div", "soft", built)));
      bits.push(el("p", "soft", ABOUT[k]));
      if (!lockedKind(k) && !below() && !f[PLAYER + 18]) {
        const takeB = el("button", "go", "Construire ce bâtiment");
        takeB.onclick = () => { $("guideD").close(); choose(k); };
        bits.push(el("div", "row", takeB));
      }
    }
    if (tier > f[48]) bits.push(el("p", "bad", `Débloqué après le palier ${tier}.`));

    const { steps, raw } = guideChain(direct);
    const hasSubSteps = isItem ? itemDepth(r.out) > 1 : steps.length > 0;

    bits.push(el("h4", "", isItem ? (r.n > 1 ? `Ingrédients directs (pour ${r.n})` : "Ingrédients directs") : "Coût de construction"));
    bits.push(el("ul", "steps", ...direct.map(([item, n]) => {
      const crafted = Boolean(recipeFor(item)), have = f[STOCK + item], short = have < n;
      const note = crafted ? `${KIND[recipeFor(item).machine]} · cliquer pour détailler` : (ORIGIN_OF[item] ?? "Ressource brute");
      const stockEl = el("span", short ? "lack" : "", `${number.format(have)} / ${fmtQty(n)}`);
      if (crafted) {
        const b = el("button", "step", itemIcon(item), el("strong", "", `${fmtQty(n)} × ${ITEM[item]}`), el("small", "", note), el("span", "qty", stockEl));
        b.onclick = () => selectGuide({ type: "item", id: item }, true);
        return el("li", "", b);
      }
      const scanB = !below() && ORIGIN_OF[item] ? el("button", "mini", "Scanner") : "";
      if (scanB) scanB.onclick = () => { $("guideD").close(); scanOre(item); };
      return el("li", "step", itemIcon(item), el("strong", "", `${fmtQty(n)} × ${ITEM[item]}`), el("small", "", note), el("span", "qty", stockEl, scanB));
    })));

    if (hasSubSteps) {
      bits.push(el("h4", "", "Toutes les étapes de fabrication"));
      bits.push(el("ul", "steps", ...steps.map((s) => {
        const from = s.inputs.map(([i, n]) => `${fmtQty(n)} ${ITEM[i].toLowerCase()}`).join(" + ");
        const have = f[STOCK + s.item];
        const b = el("button", "step", itemIcon(s.item), el("strong", "", `${fmtQty(s.qty)} × ${ITEM[s.item]}`), el("small", "", `${KIND[s.recipe.machine]} ← ${from}`), el("span", "qty", el("span", have < s.qty ? "lack" : "soft", `stock ${number.format(have)}`)));
        b.onclick = () => selectGuide({ type: "item", id: s.item }, true);
        return el("li", "", b);
      })));

      bits.push(el("h4", "", "Matières premières totales"));
      bits.push(el("ul", "steps", ...raw.map(([item, n]) => {
        const have = f[STOCK + item];
        const scanB = !below() && ORIGIN_OF[item] ? el("button", "mini", "Scanner") : "";
        if (scanB) scanB.onclick = () => { $("guideD").close(); scanOre(item); };
        return el("li", "step", itemIcon(item), el("strong", "", `${fmtQty(n)} × ${ITEM[item]}`), el("small", "", ORIGIN_OF[item] ?? "Ressource brute"), el("span", "qty", el("span", "soft", `stock ${number.format(have)}`), scanB));
      })));
    }
    $("guideDetail").replaceChildren(...bits);
  });
}

function refreshInventory() {
  const seen = ITEM.map((_, i) => i).filter((i) => i && f[STOCK + i] > 0);
  set("inv", seen.map((i) => f[STOCK + i]).join() + seen.join("-"), () => {
    $("invP").textContent = seen.length ? "" : "Rien pour l'instant.";
    $("items").replaceChildren(...seen.map((i) => el("div", "slot", itemIcon(i), el("b", "", number.format(f[STOCK + i])), ITEM[i])));
  });
}

// ── Production ──────────────────────────────────────────────────────────────
const tenth = (v) => Math.round(v * 10) / 10;
/** Colonne triée et sens : au départ, les plus grands déficits en tête. */
let order = { by: "balance", up: true }, counted = 0;
const flowRows = [];
function flowRow(i) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), lines = ["gives", "takes"].map((cls) => { const p = document.createElementNS(svg.namespaceURI, "polyline"); p.setAttribute("class", cls); svg.append(p); return p; });
  svg.setAttribute("viewBox", "0 0 118 30");
  svg.setAttribute("aria-hidden", "true");
  return { tr: el("tr", "", el("td", "", itemIcon(i), ITEM[i]), el("td"), el("td"), el("td"), el("td", "", svg)), lines };
}
/** Une courbe sur la largeur fixe de cinq minutes : ce qui n'a pas été observé reste vide, à gauche. */
const curve = (values, filled, top) => Array.from(values.subarray(values.length - filled), (v, k) => `${((118 * (values.length - filled + k)) / (values.length - 1)).toFixed(1)},${(29 - (28 * v) / top).toFixed(1)}`).join(" ");
function refreshFlows() {
  refreshHalts();
  const { filled, rows } = game.flows();
  const shown = rows.filter((r) => r.item && ITEM[r.item] && (r.made > 0 || r.used > 0 || r.gives.some((v) => v > 0) || r.takes.some((v) => v > 0)));
  const value = { name: (r) => ITEM[r.item], made: (r) => tenth(r.made), used: (r) => tenth(r.used), balance: (r) => tenth(r.made - r.used) }[order.by];
  shown.sort((a, b) => { const x = value(a), y = value(b); return (order.up ? 1 : -1) * (typeof x === "string" ? x.localeCompare(y, "fr") : x - y) || a.item - b.item; });
  for (const r of shown) {
    const row = (flowRows[r.item] ||= flowRow(r.item)), balance = tenth(r.made - r.used), k = "flows" + r.item;
    set(k, [tenth(r.made), tenth(r.used), balance].join(), () => {
      const cells = row.tr.children;
      cells[1].textContent = number.format(tenth(r.made));
      cells[2].textContent = number.format(tenth(r.used));
      cells[3].textContent = `${balance < 0 ? "▼ " : balance > 0 ? "+" : ""}${number.format(balance)}`;
      row.tr.classList.toggle("short", balance < 0);
    });
    set(k + "c", `${filled}|${r.gives}|${r.takes}`, () => {
      const top = Math.max(1, ...r.gives, ...r.takes);
      row.lines[0].setAttribute("points", curve(r.gives, filled, top));
      row.lines[1].setAttribute("points", curve(r.takes, filled, top));
    });
  }
  set("flowsO", shown.map((r) => r.item).join(), () => { $("flows").tBodies[0].replaceChildren(...shown.map((r) => flowRows[r.item].tr)); $("flows").hidden = !shown.length; $("flowsE").hidden = !!shown.length; });
  for (const th of $("flows").querySelectorAll("th[data-sort]")) {
    const sort = th.dataset.sort !== order.by ? null : order.up ? "ascending" : "descending";
    if (th.getAttribute("aria-sort") !== sort) { if (sort) th.setAttribute("aria-sort", sort); else th.removeAttribute("aria-sort"); }
  }
}
function openStats() { counted = 0; open("stats"); refreshFlows(); refreshFreight(); }
function bindFlows() {
  for (const th of $("flows").querySelectorAll("th[data-sort]")) th.onclick = () => {
    // Au premier clic : les noms de A à Z, les débits du plus grand au plus petit, le solde du pire au meilleur.
    order = { by: th.dataset.sort, up: order.by === th.dataset.sort ? !order.up : th.dataset.sort === "name" || th.dataset.sort === "balance" };
    refreshFlows();
  };
}

let machine = 0;
const perMinute = (n, time) => `${number.format(Math.round((n * 600) / time) / 10)} / min`;
function openMachine() {
  const kind = f[38];
  if (kind === HUB) { openHub(); return; }
  if (openTransport(kind)) return;
  if (kind === SIGN) { openSign(); return; }
  if (kind === CHEST) { openChest(); return; }
  if (kind === ROUTER) { openSplitter(); return; }
  if (kind === SORTER) { openSorter(); return; }
  if (isCarrier(kind)) { pickupBelt(); return; }
  if (!isMiner(kind) && !game.kinds[kind].burns && !SOURCES.includes(kind) && kind !== BATTERY && !game.recipes.some((r) => r.machine === kind)) return;
  machine = f[55];
  $("machT").textContent = KIND[kind];
  const list = game.recipes.filter((r) => r.machine === kind && r.id && r.tier <= f[48]);
  $("recipesT").hidden = !list.length;
  $("setup").hidden = $("tempo").hidden = !PACED.includes(kind);
  $("recipes").replaceChildren(...list.map((r) => {
    const from = r.in.map(([i, n]) => `${n} ${ITEM[i].toLowerCase()}`).join(" + ");
    const b = el("button", "", itemIcon(r.out), el("strong", "", ITEM[r.out]), el("small", "", `${from} · ${perMinute(r.n, r.time / f[EXTRA + 41])}`));
    b.title = "Débit à 100 % de vitesse";
    b.dataset.recipe = r.id;
    b.onclick = () => { game.setRecipe(machine, r.id); sound.act(R.STARTED); };
    return b;
  }));
  forget("flow");
  if (PACED.includes(kind)) openTempo();
  open("mach");
}

// ── Vitesse d'une machine ───────────────────────────────────────────────────
const PACED = [MINER, MINER2, SMELTER, 4, 6, MIXER], PRESETS = [50, 100, 150, 200, 250];
/** Vitesse de la machine visée, en pour cent. */
const speedOf = () => (PACED.includes(f[38]) && f[EXTRA]) || 100;
/** Durée d'un cycle de foreuse à 100 %, en secondes. */
const drillTime = () => ((f[PLAYER + 12] & 1) ? 1 : 1.5) / f[EXTRA + 41];
let pace = 100;
function openTempo() {
  const choose = (v) => { pace = v; $("tempoR").value = v || 1; $("tempoN").value = v; refreshTempo(); };
  if (!$("tempoQ").children.length) $("tempoQ").replaceChildren(...PRESETS.map((v) => { const b = el("button", "go alt", `${v} %`); b.onclick = () => choose(v); return b; }));
  $("tempoR").oninput = () => choose($("tempoR").valueAsNumber);
  $("tempoN").oninput = () => { pace = $("tempoN").valueAsNumber; if (pace >= 1 && pace <= 250) $("tempoR").value = pace; refreshTempo(); };
  $("tempoN").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); if (!$("tempoA").disabled) $("tempoA").click(); } };
  $("tempoA").onclick = () => {
    const r = game.tempo(machine, pace);
    sound.act(r);
    if (r !== R.STARTED) return;
    toast(`${KIND[f[38]]} réglée à ${pace} %`.replace(/^Constructeur réglée/, "Constructeur réglé"));
    save();
  };
  forget("tempo");
  choose(speedOf());
}
/** Aperçu de la vitesse choisie : débit, courant et modules, comparés au réglage actuel. */
function refreshTempo() {
  const kind = f[38], id = f[39], now = speedOf(), stock = f[STOCK + BOOSTER], belt = 120 * f[PLAYER + 23];
  set("tempo", [kind, id, pace, now, stock, belt, f[EXTRA + 5], f[EXTRA + 41], f[48]].join(), () => {
    const valid = Number.isInteger(pace) && pace >= 1 && pace <= 250, r = game.recipes[id];
    const full = isMiner(kind) ? (60 * f[EXTRA + 5]) / drillTime() : id ? (60 * r.n * f[EXTRA + 41]) / r.time : 0;
    const show = (v, unit) => `${number.format(Math.round(v * 10) / 10)}${unit}`;
    const row = (name, of, unit) => { const a = show(of(now), unit), b = valid ? show(of(pace), unit) : "—"; return [el("dt", "", name), el("dd", "", a === b ? a : `${number.format(Math.round(of(now) * 10) / 10)} → ${b}`)]; };
    $("tempoL").replaceChildren(
      ...(full ? row("Production", (v) => (full * v) / 100, " / min") : []),
      ...row("Consommation en marche", (v) => game.drawOf(kind, v), " MW"),
      ...row("Modules d'accélération", game.boosters, ""),
      el("dt", "", "Modules en stock"), el("dd", "", number.format(stock)));
    const missing = valid ? game.boosters(pace) - game.boosters(now) - stock : 0, rate = (full * pace) / 100, tier = recipeFor(BOOSTER).tier;
    $("tempoP").className = !valid || missing > 0 ? "bad" : "";
    $("tempoP").textContent = !valid ? "Choisissez un entier de 1 à 250."
      : missing > 0 ? `Il manque ${many(missing, "module")} d'accélération. ${tier > f[48] ? `Débloqué après le palier ${tier}.` : "À fabriquer à l'assembleuse ou au terminal de la base."}`
      : rate > 2 * belt + 0.1 ? `Un convoyeur rapide emporte ${show(2 * belt, "")} objets par minute au plus : la sortie limitera la machine.`
      : rate > belt + 0.1 ? `Il faut un convoyeur rapide en sortie : un convoyeur normal emporte ${show(belt, "")} objets par minute.` : "";
    $("tempoA").disabled = !valid || missing > 0 || pace === now;
    [...$("tempoQ").children].forEach((b, i) => b.setAttribute("aria-pressed", String(PRESETS[i] === pace)));
  });
}
function refreshMachine() {
  const kind = f[38], id = f[39];
  if (f[55] !== machine) { $("mach").close(); return; }
  const slot = (item, count, note) => el("div", "slot", itemIcon(item), el("b", "", String(count)), ITEM[item], el("small", "", note));
  const r = game.recipes[id] ?? {}, [text, good] = status(), fast = speedOf() / 100, haste = f[EXTRA + 41] * fast, drill = drillTime() / fast;
  if (PACED.includes(kind)) refreshTempo();
  set("flow", [id, f[EXTRA], ...f.subarray(RESERVES, RESERVES + 4), f[43], text, Math.round(f[44] * 20), Math.round(f[40] * 50), Math.round(f[EXTRA + 11] / 10), f[EXTRA + 12], f[EXTRA + 8], haste].join(), () => {
    let ins = [], outs = [], watts = PACED.includes(kind) ? game.drawOf(kind, speedOf()) : game.kinds[kind].watts;
    if (isMiner(kind)) outs = [slot(id, f[43], perMinute(f[EXTRA + 5], drill))];
    else if (game.kinds[kind].burns) {
      const cell = f[EXTRA] === COBALT_CELL;
      ins = [slot(cell ? COBALT_CELL : game.kinds[kind].burns, f[RESERVES], perMinute(1, cell ? (kind === GENERATOR ? 25 : 24) : game.kinds[kind].burn))];
    }
    else if (id) { ins = r.in.map(([i, n], k) => slot(i, f[RESERVES + k], perMinute(n, r.time / haste))); outs = [slot(r.out, f[43], perMinute(r.n, r.time / haste))]; }
    const bar = el("i", "", el("b", "p"));
    $("flow").replaceChildren(el("div", "side", ...ins), el("div", "mid", el("div", good ? "ok" : "bad", text[0].toUpperCase() + text.slice(1)), bar, ...powerLines(kind, watts)), el("div", "side", ...outs));
    $("recipes").querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(Number(b.dataset.recipe) === id)));
  });
  $("flow").querySelector(".p").style.transform = `scaleX(${kind === BATTERY ? charged() : f[40]})`;
}

// ── Coffre ──────────────────────────────────────────────────────────────────
const CHEST_ITEM = () => f[EXTRA], CHEST_COUNT = () => f[RESERVES], CHEST_SIZE = () => f[EXTRA + 1];
const chestText = () => (CHEST_COUNT() ? `${CHEST_COUNT()} / ${CHEST_SIZE()} × ${ITEM[CHEST_ITEM()].toLowerCase()}` : "vide");
function openChest() {
  machine = f[55];
  forget("chest");
  open("chestD");
  refreshChest();
  $("take").focus();
}
function refreshChest() {
  if (f[55] !== machine || f[38] !== CHEST) { $("chestD").close(); return; }
  set("chest", `${CHEST_ITEM()}|${CHEST_COUNT()}`, () => {
    const n = CHEST_COUNT(), item = CHEST_ITEM();
    $("chestC").replaceChildren(...(n ? [el("div", "slot", itemIcon(item), el("b", "", `${n} / ${CHEST_SIZE()}`), ITEM[item])] : [el("p", "soft", `Vide. Il gardera jusqu'à ${CHEST_SIZE()} objets du premier type qui arrive.`)]));
    $("take").disabled = !n;
  });
}
function takeAll() {
  const item = CHEST_ITEM(), n = game.empty(machine);
  if (!n) return;
  gain(item, n);
  sound.act(R.REMOVED);
}

// ── Répartiteur : trois poids sur 7 bits puis le mode strict, comme dans logistics.blood.
const SPLIT_STRICT = 1 << 21;
const splitWeights = (opt) => [0, 1, 2].map((s) => (opt >> (7 * s)) & 127);
const splitLabel = (opt) => opt ? `${opt & SPLIT_STRICT ? "strict" : "souple"} · ${splitWeights(opt).join(" / ")}` : "auto";
function openSplitter() {
  machine = f[55];
  const opt = f[EXTRA], values = opt ? splitWeights(opt) : [1, 1, 1];
  const modes = [...$("splitModes").children], rows = $("splitWeights");
  let mode = !opt ? 0 : opt & SPLIT_STRICT ? 2 : 1;
  function preview() {
    const total = values.reduce((a, b) => a + b, 0);
    const valid = values.every((v) => Number.isInteger(v) && v >= 0 && v <= 100);
    $("splitApply").disabled = !!mode && (!valid || !total);
    $("splitError").textContent = !valid ? "Choisissez des entiers de 0 à 100." : !total ? "Ouvrez au moins une sortie." : "";
    [...rows.children].forEach((row, i) => {
      row.querySelector("output").textContent = valid && total ? number.format(Math.round(1000 * values[i] / total) / 10) + " %" : "—";
    });
  }
  function chooseMode(i) {
    mode = i;
    modes.forEach((b, j) => b.setAttribute("aria-pressed", String(j === mode)));
    $("splitEdit").hidden = !mode;
    $("splitHint").textContent = [
      "Chaque sortie libre reçoit un objet à tour de rôle. Les entrées peuvent aussi se rejoindre ici.",
      "Si une sortie est bloquée, les autres sorties ouvertes se partagent le surplus.",
      "Si la sortie prévue est bloquée, l’objet attend. Une sortie sans convoyeur peut arrêter toute la ligne.",
    ][mode];
    preview();
  }
  rows.replaceChildren(...["Gauche", "Tout droit", "Droite"].map((side, i) => {
    const input = el("input"), label = el("label", "", side);
    input.id = label.htmlFor = "splitWeight" + i;
    Object.assign(input, { type: "number", min: 0, max: 100, step: 1, inputMode: "numeric", value: values[i] });
    input.oninput = () => { values[i] = input.valueAsNumber; preview(); };
    const step = (delta) => {
      const button = el("button", "go alt", delta < 0 ? "−" : "+");
      button.setAttribute("aria-label", (delta < 0 ? "Diminuer" : "Augmenter") + " le poids · " + side);
      button.onclick = () => { input.value = Math.max(0, Math.min(100, Math.round(values[i] || 0) + delta)); input.oninput(); };
      return button;
    };
    return el("div", "", label, step(-1), input, step(1), el("output"));
  }));
  modes.forEach((b, i) => { b.onclick = () => chooseMode(i); });
  $("splitApply").onclick = () => {
    const bits = values[0] | (values[1] << 7) | (values[2] << 14);
    if (!game.split(machine, mode ? bits | (mode === 2 ? SPLIT_STRICT : 0) : 0)) return;
    sound.act(R.STARTED);
    save();
    $("splitD").close();
  };
  $("splitTake").onclick = pickupBelt;
  chooseMode(mode);
  open("splitD");
  refreshSplitter();
  modes[mode].focus();
}
function refreshSplitter() {
  if (f[55] !== machine || f[38] !== ROUTER) { $("splitD").close(); return; }
  $("splitTake").hidden = !f[56];
  if (f[56]) $("splitTake").textContent = `Prendre · ${ITEM[f[56]]}`;
}

// ── Répartiteur à filtre ────────────────────────────────────────────────────
const sortText = () => (f[56] ? (f[EXTRA + 2] ? `bloqué : aucune sortie pour ${ITEM[f[56]].toLowerCase()}` : ITEM[f[56]].toLowerCase()) : "vide");
function openSorter() {
  machine = f[55];
  if (!$("sides").children.length) {
    const choices = [[0, "Rien"], [SORT_ANY, "Tout le reste"], ...ITEM.map((name, i) => [i, name]).filter(([i, name]) => i && name)];
    $("sides").replaceChildren(...SIDES.map((side, s) => {
      const list = el("select", "", ...choices.map(([value, name]) => { const o = el("option", "", name); o.value = value; return o; }));
      list.onchange = () => { game.filter(machine, s, Number(list.value)); sound.act(R.STARTED); };
      return el("label", "", el("span", "", side), el("span", "ic"), list);
    }));
  }
  forget("sort");
  open("sortD");
  refreshSorter();
  $("sides").querySelector("select").focus();
}
function refreshSorter() {
  if (f[55] !== machine || f[38] !== SORTER) { $("sortD").close(); return; }
  const opt = f[EXTRA];
  set("sort", opt, () => {
    [...$("sides").children].forEach((row, s) => {
      const value = (opt >> (8 * s)) & 255;
      row.querySelector("select").value = value;
      row.children[1].replaceWith(value && value !== SORT_ANY ? itemIcon(value) : el("span", "ic"));
    });
  });
  set("sortNow", `${f[56]}|${f[EXTRA + 2]}`, () => {
    $("sortS").className = f[EXTRA + 2] ? "bad" : "soft";
    $("sortS").textContent = f[EXTRA + 2] ? `${sortText()[0].toUpperCase()}${sortText().slice(1)}. Donnez-lui un côté.` : "L'entrée est à l'arrière. Un objet sans sortie attend et bloque la ligne.";
    $("sortTake").hidden = !f[56];
    if (f[56]) $("sortTake").textContent = `Prendre : ${ITEM[f[56]].toLowerCase()}`;
  });
}

/** Choix de l'objet qu'affiche le panneau visé. */
function openSign() {
  machine = f[55];
  const current = f[EXTRA + SHOWN];
  $("signs").replaceChildren(...ITEM.flatMap((name, i) => {
    if (i && !name) return [];
    const b = el("button", "slot", ...(i ? [itemIcon(i)] : []), i ? name : "Rien");
    b.setAttribute("aria-current", String(i === current));
    b.onclick = () => { game.setSign(machine, i); sound.act(R.STARTED); $("signD").close(); };
    return [b];
  }));
  open("signD");
}

let bench = 1, crafting = false;
function openHub() {
  forget("hub");
  open("hubD");
}
function refreshHub() {
  const level = f[48], lots = wanted(), pending = f[EXTRA + 42];
  const list = game.recipes.filter((r) => r.id && r.tier <= level && r.id !== 3);
  if (!list.some((r) => r.id === bench)) bench = 1;
  set("hub", [orderName(), f[49], f[51] > 0, f[EXTRA + 40], pending, bench, ...ITEM.map((_, i) => f[STOCK + i])].join(), () => {
    $("hubO").textContent = orderName();
    $("hubN").replaceChildren(...costList(lots));
    $("hubS").disabled = f[49] !== 1;
    refreshPerks(pending);
    $("hubP").textContent = f[51] > 0 ? "La fusée est en vol : attendez son retour." : endless() ? `Commandes livrées : ${f[EXTRA + 36]}. Chacune vaut une amélioration.` : level < game.orders.length - 1 ? `Débloque : ${NEWS[level + 1].replace(/ débloqué.*/, "").toLowerCase()}.` : "Dernier palier : la station sera habitée.";
    const focus = document.activeElement?.dataset?.craft;
    $("bench").replaceChildren(...list.map((r) => {
      const small = el("small", r.in.some(([i, n]) => f[STOCK + i] < n) ? "bad" : "", r.in.map(([i, n]) => `${n} ${ITEM[i].toLowerCase()}`).join(" + "));
      const b = el("button", "", itemIcon(r.out), el("strong", "", `${ITEM[r.out]}${r.n > 1 ? ` × ${r.n}` : ""}`), small);
      b.dataset.craft = r.id;
      b.setAttribute("aria-current", String(r.id === bench));
      b.onclick = () => { bench = r.id; };
      return b;
    }));
    if (focus) $("bench").querySelector(`[data-craft="${focus}"]`)?.focus();
    const r = game.recipes[bench];
    $("craft").disabled = r.in.some(([i, n]) => f[STOCK + i] < n);
    $("craftT").textContent = `Maintenir pour fabriquer : ${ITEM[r.out].toLowerCase()} (${number.format(f[STOCK + r.out])} en stock)`;
  });
  $("craft").firstElementChild.style.transform = `scaleX(${f[PLAYER + 6] === CRAFT ? f[PLAYER + 5] : 0})`;
}
function refreshPerks(pending) {
  const focus = document.activeElement?.dataset?.perk;
  $("perks").hidden = !endless();
  $("perkT").textContent = pending > 1 ? `Améliorations à choisir : ${pending}` : pending ? "Une amélioration à choisir" : "Améliorations";
  $("perkL").replaceChildren(...game.perks.map(({ max, step }, k) => {
    const have = (f[EXTRA + 40] >> (3 * k)) & 7, [name, what] = PERK[k];
    const b = el("button", "", el("strong", "", name), el("small", "", `${step < 1 ? `+${Math.round(step * 100)} %` : `+${step} MW`} ${what}`), el("small", "", `${have} / ${max}`));
    b.dataset.perk = k;
    b.disabled = !pending || have >= max;
    b.onclick = () => { if (game.improve(k)) { sound.act(R.STARTED); save(); } };
    return b;
  }));
  if (focus) $("perkL").querySelector(`[data-perk="${focus}"]`)?.focus();
}
function bindPanels() {
  for (const d of document.querySelectorAll("dialog")) {
    d.querySelector(".x")?.addEventListener("click", () => d.close());
    d.addEventListener("close", () => { crafting = false; if (state === "play") grab(); });
  }
  const c = $("craft"), start = (e) => { crafting = true; e.preventDefault(); }, stop = () => { crafting = false; };
  c.addEventListener("pointerdown", start);
  c.addEventListener("keydown", (e) => { if (e.code === "Space" || e.code === "Enter") start(e); });
  for (const type of ["pointerup", "pointercancel", "pointerleave", "blur", "keyup"]) c.addEventListener(type, stop);
  $("hubS").onclick = () => { $("hubD").close(); ship(); };
  $("take").onclick = takeAll;
  $("sortTake").onclick = () => { const item = game.takeBelt(machine); if (item) { gain(item, 1); sound.act(R.STARTED); } };
}

/** Petite fiche « +1 » en bas à gauche. */
function gain(item, n) {
  const box = $("gains"), old = [...box.children].find((e) => Number(e.dataset.item) === item);
  const total = n + Number(old?.dataset.n ?? 0), e = el("div", "", itemIcon(item), `+${number.format(total)} ${ITEM[item].toLowerCase()}`);
  e.dataset.item = item; e.dataset.n = total;
  if (old) { clearTimeout(old.timer); old.replaceWith(e); } else box.append(e);
  e.timer = setTimeout(() => e.remove(), 2200);
}

// ── Partie ──────────────────────────────────────────────────────────────────
let game, renderer, state = "menu", drone = coarse, f, saved = null, won = false, digging = false, grabbing = false, grabWait = 0;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const locked = () => document.pointerLockElement === canvas;
/** Touches maintenues : position → action. */
const keys = new Map();
const mouse = { x: 0, y: 0, down: false, turning: false, sx: -1, sy: -1, last: 0 };
const pad = { x: 0, y: 0, run: false, jump: false, dive: false, dismantle: false };
/** Dernières valeurs des compteurs du joueur, pour réagir à leurs changements. */
let was = null;

function show(next) {
  state = next;
  for (const id of ["menu", "pause", "win"]) $(id).hidden = next !== id;
  $("hud").hidden = next !== "play";
  keys.clear();
  note("");
  mouse.down = mouse.turning = digging = grabbing = false;
  if (next !== "play") { sound.hum(0); sound.ambience(0, false, 0, 400); sound.hush(); if (next === "pause") sound.rest(); if (locked()) document.exitPointerLock(); }
  const b = { menu: $("cont").hidden ? "fresh" : "cont", pause: "resume", win: "onward" }[next];
  if (b) $(b).focus({ preventScroll: true });
}
async function grab() {
  if (drone || inputMode !== "kbm" || locked() || panel()) return;
  try { await canvas.requestPointerLock(); }
  catch { if (state === "play" && !panel()) toast("Cliquez dans l'image pour regarder autour de vous"); }
}
function play() { sound.unlock(); last = performance.now(); show("play"); document.activeElement?.blur(); grab(); }
function setDrone(on) {
  if (state === "play" && surfaceOnly()) return;
  drone = on;
  game.drone(drone);
  showDrone();
  if (state !== "play") return;
  if (drone) { if (locked()) document.exitPointerLock(); } else grab();
}
function showDrone() {
  $("drone").setAttribute("aria-pressed", String(drone));
  $("hud").classList.toggle("walk", !drone);
  $("touchAct").hidden = !isTouch() || drone;
  if (drone) { pad.x = pad.y = 0; pad.run = false; $("stick").hidden = true; }
  forget("touch");
}
function begin() { clearScan(); was = null; sought = null; for (const k in cache) delete cache[k]; renderer.reshape(); paintMap(); readMarks(); }
function fresh() {
  won = false;
  game.reset(crypto.getRandomValues(new Uint32Array(1))[0]);
  begin();
  drone = false;
  setDrone(isTouch());
  play();
  save();
  banner("Atterrissage réussi", PLACE[0][0]);
}
function resumeSave() {
  if (!game.restore(saved)) { toast("Cette sauvegarde est illisible"); return; }
  begin();
  game.tool(0);
  const g = game.draw(1);
  won = g[48] >= game.orders.length;
  drone = g[52] === 1;
  if (isTouch() && !drone && !g[PLAYER + 18] && !g[EXTRA + 43]) { drone = true; game.drone(true); }
  showDrone();
  play();
}
function pause() { if (state === "play" && !panel()) { save(); show("pause"); } }

function choose(tool) {
  if (surfaceOnly()) return;
  if (state !== "play") return;
  if (f[PLAYER + 18]) { toast("Descendez du véhicule pour construire"); return; }
  if (tool !== REMOVE && lockedKind(tool)) { toast(`${KIND[tool]} : débloqué après le palier ${game.kinds[tool].tier}`); sound.act(R.BLOCKED); return; }
  game.tool(f[36] === tool ? 0 : tool);
}
function changeHeight(by = 1) {
  if (ALOFT.includes(f[36])) game.height(3 - f[71]);
  else if (!RAISED.includes(f[36])) { choose(BELT); return; }
  else game.height((f[71] + by + LEVEL.length) % LEVEL.length);
  sound.act(R.STARTED);
}
function act() {
  const stamp = zoneMode() === Z.STAMP ? game.zoneInfo() : null, verdict = f[ZONE + 3];
  const r = game.click();
  sound.act(r);
  if (r === R.LACKING) toast("Matériaux insuffisants");
  if (stamp && r === R.PLACED) toast(`${many(stamp.count, "bâtiment")} posé${stamp.count > 1 ? "s" : ""}${stamp.skipped ? ` · ${drills(stamp.skipped)}` : ""}`);
  if (stamp && r === R.BLOCKED) toast(zoneWhy(verdict, stamp));
  if (stamp && r === R.NOTHING && stamp.skipped && !stamp.count) toast(`Rien à poser : ${drills(stamp.skipped)}`);
  if (r === R.OPENED && (drone || isTouch())) openMachine();
  return r;
}
function pickupBelt() {
  const item = game.takeBelt(f[55]);
  if (!item) return false;
  gain(item, 1);
  sound.act(R.STARTED);
  return true;
}
/** Touche E : véhicule, épave, machine ou gisement, selon ce qui se trouve à portée. */
function interact() {
  if (f[PLAYER + 18]) { game.board(); sound.act(R.REMOVED); return; }
  if (busy()) game.tool(0);
  if (f[EXTRA + 48] && game.cross()) {
    mouse.down = digging = grabbing = false;
    f = game.draw(canvas.width / canvas.height);
    sound.discover();
    toast(below() ? CAVE[below()] + " · lampe frontale allumée" : "Retour à la surface");
    return;
  }
  if (standing()) { openTele(); return; }
  if (f[PLAYER + 22] < game.wrecks.length) { digging = true; return; }
  if (f[PLAYER + 19]) { if (game.board()) sound.act(R.STARTED); return; }
  if (f[55]) {
    if (isCarrier(f[38])) { grabWait = pickupBelt() ? 0.18 : 0; grabbing = true; }
    else openMachine();
  } else digging = true;
}
/** Pipette : reprend en main le bâtiment visé, avec son orientation et sa recette. */
function sample() {
  if (surfaceOnly()) return;
  if (f[PLAYER + 18]) { toast("Descendez du véhicule pour construire"); return; }
  const kind = f[38], recipe = f[39], shown = f[EXTRA + SHOWN];
  if (!game.sample()) return;
  sound.act(R.STARTED);
  if (shown) toast(`${KIND[kind]} : ${ITEM[shown].toLowerCase()}`);
  if (recipe && !isMiner(kind)) toast(`${KIND[kind]} : ${ITEM[game.recipes[recipe].out].toLowerCase()}`);
}
/** Copie les réglages de la machine visée, ou les colle. */
function setup(paste) {
  if (surfaceOnly()) return;
  const kind = f[38], sign = kind === SIGN, machine = sign || [...PACED, ROUTER, SORTER].includes(kind), item = sign ? f[EXTRA + SHOWN] : isMiner(kind) ? 0 : game.recipes[f[39]]?.out, percent = speedOf();
  const r = game.setup(paste);
  sound.act(r);
  if (r === R.BLOCKED) toast("Machines de types différents : rien n'est collé");
  else if (r === R.LACKING) toast("Il manque des modules d'accélération : rien n'est collé");
  else if (r === R.STARTED) toast(paste ? "Réglages collés" : kind === ROUTER ? "Répartition copiée" : kind === SORTER ? "Filtres copiés" : `Réglages copiés : ${[item && ITEM[item].toLowerCase(), (percent !== 100 || !item) && `${percent} %`].filter(Boolean).join(" · ")}`);
  else toast(!machine ? "Visez une machine" : paste ? "Rien à coller : copiez d'abord une machine" : sign ? "Ce panneau n'affiche encore rien" : "Cette machine n'a pas encore de recette");
}
/** Annule la dernière pose ou le dernier démontage. */
function undo() {
  if (surfaceOnly()) return;
  if (f[PLAYER + 18]) { toast("Descendez du véhicule pour construire"); return; }
  const r = game.undo();
  sound.act(r);
  toast({ [R.NOTHING]: "Rien à annuler", [R.REMOVED]: "Pose annulée", [R.PLACED]: "Démontage annulé", [R.LACKING]: "Matériaux insuffisants pour annuler", [R.BLOCKED]: "La place a changé : action abandonnée" }[r]);
}
function ship() {
  if (surfaceOnly()) return;
  if (!game.ship()) return;
  f = game.draw(canvas.width / canvas.height);
  const level = f[48];
  sound.ship();
  const flying = f[51] > 0, back = isTouch() ? "" : ` · ${isPad() ? padGlyph("r3") : kk("drone")} pour revenir à pied`;
  if (flying) {
    drone = true;
    showDrone();
    if (locked()) document.exitPointerLock();
    sound.launch();
  }
  // Un seul message au centre : la bannière porte aussi la touche quand la fusée part.
  if (level < game.orders.length) banner(`Palier ${level} livré${flying ? back : ""}`, NEWS[level], 5500);
  else if (flying) toast(`Mise à feu${back}`, 4000);
  else toast(f[EXTRA + 42] ? "Commande livrée : une amélioration à choisir au terminal" : "Commande livrée", 4000);
  save();
}

// ── Entrées ─────────────────────────────────────────────────────────────────
const MOVE = { up: [1, 0], down: [-1, 0], left: [0, -1], right: [0, 1] };
const HELD = new Set(["up", "down", "left", "right", "run", "jump", "crouch"]);
const holds = (action) => { for (const a of keys.values()) if (a === action) return true; return false; };
let lockedAt = 0;
const cancel = () => game.tool(f[53] ? f[36] : 0);
/** Outil ou zone en cours : Échap et le clic droit l'abandonnent d'abord. */
const busy = () => f[36] || zoneMode();

function pressed() {
  mouse.down = true;
  if (f[36] === REMOVE) return;
  const r = act();
  [mouse.sx, mouse.sy] = r === R.STARTED ? [f[57], f[58]] : [-1, -1];
}
function released() {
  // Glisser d'une machine à l'autre vaut deux clics.
  if (mouse.down && (f[53] || zoneMode() === Z.END) && mouse.sx > -999 && (f[57] !== mouse.sx || f[58] !== mouse.sy) && mouse.sx !== -1) act();
  mouse.down = false;
}
/** Ctrl+Z ou Cmd+Z, repéré par la lettre comme tout raccourci ; par la position si le clavier n'a pas de lettres latines. */
const undoKey = (e) => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key.toLowerCase() === "z" || (e.code === "KeyZ" && !/^[a-z]$/i.test(e.key)));
const digitOf = (code) => { const m = /^Digit(\d)$/.exec(code); return m ? (Number(m[1]) + 9) % 10 : -1; };
/** Touches quand un panneau est ouvert : la même touche le referme. */
function panelKey(e, d) {
  // Dans un champ de saisie, les lettres s'écrivent.
  if (e.target.matches?.("input[type=text]")) return;
  const toggle = { build: "build", guideD: "guide", inv: "inv", mapD: "map", scanD: "scan", mach: "use", hubD: "use", plans: "plans", stats: "stats", chestD: "use", sortD: "use", splitD: "use", signD: "use", tele: "use", port: "use" }[d.id];
  // Espace et Entrée sur un bouton le pressent : elles ne referment pas le panneau à la place.
  // Dans une liste, les lettres cherchent un nom : elles ne ferment pas le panneau.
  const same = toggle && actionFor(e) === toggle && !e.target.matches?.("select") && !((e.code === "Space" || e.code === "Enter") && e.target.closest?.("button:not(.x)"));
  if (same && !e.repeat) { d.close(); e.preventDefault(); }
  if (d.id === "build" && !e.repeat && actionFor(e) === "guide" && shown) { d.close(); openGuide({ type: "kind", id: shown }); e.preventDefault(); }
  if (d.id === "build" && digitOf(e.code) >= 0 && shown) assign(digitOf(e.code), shown);
  if (d.id === "mach" && !e.repeat && !$("setup").hidden && ["copy", "paste"].includes(actionFor(e))) $(actionFor(e) === "copy" ? "mCopy" : "mPaste").click();
  if (d.id === "signD" && !e.repeat && ["copy", "paste"].includes(actionFor(e))) $(actionFor(e) === "copy" ? "sCopy" : "sPaste").click();
}
function bindKeys() {
  addEventListener("keydown", (e) => {
    setInputMode("kbm");
    if (undoKey(e)) {
      if (state === "play" && !panel()) { e.preventDefault(); if (!e.repeat) undo(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (panel()) { panelKey(e, panel()); return; }
    if (e.code === "Escape" && !e.repeat) { if (state === "play") { if (busy()) cancel(); else pause(); } else if (state === "pause") play(); return; }
    if (state !== "play") return;
    const digit = digitOf(e.code), a = actionFor(e);
    if (HELD.has(a)) keys.set(e.code, a);
    else if (e.repeat) { if (a) e.preventDefault(); return; }
    else if (digit >= 0) { if (slots[digit]) choose(slots[digit]); }
    else if (a === "build") { if (f[PLAYER + 18]) toast("Descendez du véhicule pour construire"); else openBuild(); }
    else if (a === "inv") open("inv");
    else if (a === "guide") openGuide();
    else if (a === "remove" && zoneMode() === Z.SET) zoneRemove();
    else if (a === "copy" && zoneMode() === Z.SET) zoneCopy();
    else if (a === "paste" && zoneMode()) zonePaste();
    else if (a === "zone") toggleZone();
    else if (a === "plans") openPlans();
    else if (a === "remove") { if (f[PLAYER + 18]) { if (game.pack()) { sound.act(R.REMOVED); toast("Véhicule rangé, matériaux rendus"); } } else choose(REMOVE); }
    else if (a === "rotate") { game.rotate(); sound.act(R.STARTED); }
    else if (a === "height") changeHeight();
    else if (a === "copy" || a === "paste") setup(a === "paste");
    else if (a === "drone") { if (f[PLAYER + 18]) toast("Descendez du véhicule pour lancer le drone"); else setDrone(!drone); }
    else if (a === "use") interact();
    else if (a === "cancel") cancel();
    else if (a === "ship") ship();
    else if (a === "scan") openScanner();
    else if (a === "map") openMap();
    else if (a === "stats") openStats();
    else return;
    e.preventDefault();
  });
  addEventListener("keyup", (e) => { keys.delete(e.code); if (actionFor(e) === "use") digging = grabbing = false; });
}
function openMap() { if (surfaceOnly()) return; open("mapD"); fillMapSide(); openMapSide(); refreshMap(); }
function bindMouse() {
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    if (state !== "play") return;
    if (isTouch() && coarse) return;
    setInputMode("kbm");
    sound.unlock();
    if (!drone && !locked()) { grab(); return; }
    if (e.button === 0) pressed();
    else if (e.button === 1) { e.preventDefault(); sample(); }
    else if (e.button === 2 && busy()) cancel();
    else if (drone) mouse.turning = true;
  });
  addEventListener("mouseup", (e) => { if (isTouch() && coarse) return; if (e.button === 0) released(); else mouse.turning = false; });
  addEventListener("mousemove", (e) => {
    if (isTouch() && coarse) return;
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = 1 - (e.clientY / innerHeight) * 2;
    if (state === "play" && (locked() || mouse.turning)) { const k = 0.000023 * prefs.mouse; game.look(e.movementX * k, -e.movementY * k); };
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (state !== "play") return;
    if (drone) { game.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); return; }
    // À pied, la molette tourne l'hologramme. La hauteur a sa propre touche : un effleurement du pavé tactile la changeait.
    if (e.timeStamp - mouse.last < 110 || Math.abs(e.deltaY) < 4 || ((!f[36] || f[36] === REMOVE) && zoneMode() !== Z.STAMP)) return;
    mouse.last = e.timeStamp;
    game.rotate(e.deltaY < 0 ? 3 : 1);
    sound.act(R.STARTED);
  }, { passive: false });
  document.addEventListener("pointerlockchange", () => {
    if (locked()) { lockedAt = performance.now(); return; }
    if (drone || state !== "play" || panel()) return;
    // Une capture perdue aussitôt obtenue vient du navigateur, pas d'une demande de pause.
    if (performance.now() - lockedAt < 400) toast("Cliquez dans l'image pour regarder autour de vous"); else pause();
  });
}
function bindTouch() {
  const touches = new Map();
  let travel = 0;
  const place = (t) => { mouse.x = drone ? (t.x / innerWidth) * 2 - 1 : 0; mouse.y = drone ? 1 - (t.y / innerHeight) * 2 : 0; game.pick(mouse.x, mouse.y, innerWidth / innerHeight); };
  const spread = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || state !== "play") return;
    setInputMode("touch");
    sound.unlock();
    if (!touches.size) travel = 0;
    const stick = !drone && e.clientX < innerWidth / 2;
    const entry = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, stick, hold: 0 };
    touches.set(e.pointerId, entry);
    if (stick) {
      const s = $("stick");
      s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`;
      s.firstElementChild.style.transform = "";
      s.classList.remove("run");
      s.hidden = false;
    } else if (drone && f[36] === REMOVE && touches.size === 1) {
      // En vue drone avec l'outil Démonter : maintenir le doigt sur un bâtiment le démonte.
      entry.hold = setTimeout(() => {
        if (!touches.has(e.pointerId) || travel > 12) return;
        place(entry);
        f = game.draw(innerWidth / innerHeight);
        pad.dismantle = true;
      }, 220);
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    const before = drone && touches.size === 2 ? spread() : null, dx = e.clientX - t.x, dy = e.clientY - t.y;
    Object.assign(t, { x: e.clientX, y: e.clientY });
    travel += Math.abs(dx) + Math.abs(dy);
    if (travel > 12 && t.hold) { clearTimeout(t.hold); t.hold = 0; pad.dismantle = false; }
    if (!drone) {
      // À pied : le pouce gauche marche, le droit regarde.
      if (t.stick) {
        const rawX = (t.x - t.ox) / 55, rawY = (t.oy - t.y) / 55, mag = Math.hypot(rawX, rawY);
        const l = Math.max(1, mag), dead = mag < 0.14;
        pad.x = dead ? 0 : rawX / l; pad.y = dead ? 0 : rawY / l; pad.run = mag > 1.2;
        const s = $("stick"), kx = Math.max(-44, Math.min(44, (t.x - t.ox))), ky = Math.max(-44, Math.min(44, (t.y - t.oy)));
        s.firstElementChild.style.transform = `translate(${kx}px, ${ky}px)`;
        s.classList.toggle("run", pad.run);
      } else game.look(dx * 0.006, -dy * 0.006);
    } else if (before) {
      const now = spread();
      game.zoom(before.d / Math.max(now.d, 1));
      const turn = now.a - before.a;
      if (Math.abs(turn) < 1) game.look(-turn, 0);
      travel = 99;
    } else if (touches.size === 1 && travel > 9) game.walk((dy / innerHeight) * 1.3, (-dx / innerHeight) * 1.1, 0, 1);
  });
  const up = (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    if (t.hold) clearTimeout(t.hold);
    touches.delete(e.pointerId);
    if (t.stick) { pad.x = pad.y = 0; pad.run = false; $("stick").hidden = true; }
    const wasDismantling = pad.dismantle;
    if (!touches.size) pad.dismantle = false;
    if (e.type === "pointerup" && travel <= 9 && state === "play" && !wasDismantling) {
      place(t);
      f = game.draw(innerWidth / innerHeight);
      // En vue drone, toucher déplace seulement la copie : « Poser » la confirme.
      if (drone && zoneMode() === Z.STAMP) return;
      // Le doigt est levé : sans ça, l'aperçu resterait en rouge sur ce qu'on vient de poser.
      if (act() === R.PLACED && drone) mouse.y = 50;
    }
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  const holdButton = (id, on, off) => {
    const b = $(id);
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); setInputMode("touch"); sound.unlock(); b.classList.add("held"); on(); });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(type, () => { b.classList.remove("held"); off(); });
  };
  holdButton("tAct", () => { if (f[36] === REMOVE) pad.dismantle = true; else act(); }, () => { pad.dismantle = false; });
  holdButton("tUse", interact, () => { digging = grabbing = false; });
  holdButton("tJump", () => { pad.jump = true; }, () => { pad.jump = false; });
  holdButton("tDive", () => { pad.dive = true; }, () => { pad.dive = false; });
}

/** Met à jour les boutons tactiles selon l'outil en main, le véhicule et la vue. */
function refreshTouch() {
  if (!isTouch()) return;
  const k = f[36], zm = zoneMode(), driving = f[PLAYER + 18] > 0, kind = f[38];
  const cfg = kind === SIGN || [...PACED, ROUTER, SORTER].includes(kind);
  set("touch", `${k}|${zm}|${driving}|${drone}|${kind}|${cfg}`, () => {
    $("touchAct").hidden = drone;
    const hasAct = k > 0 || zm > 0;
    $("tAct").hidden = !hasAct || driving;
    $("tAct").textContent = k === REMOVE ? "Démonter" : zm === Z.START || zm === Z.END ? "Coin" : "Poser";
    $("tAct").classList.toggle("danger", k === REMOVE);
    $("tJump").hidden = driving;
    $("tDive").hidden = driving;
    $("tRotate").hidden = driving || ((k === 0 || k === REMOVE || isMiner(k) || k === FLOOR || k === WALKWAY) && zm !== Z.STAMP);
    $("tHeight").hidden = driving || (!RAISED.includes(k) && !ALOFT.includes(k));
    $("tSample").hidden = driving || (!kind && !drone);
    $("tCopy").hidden = driving || (!cfg && !drone);
    $("tPaste").hidden = driving || (!cfg && !drone);
    $("tPack").hidden = !driving;
    $("tCancel").hidden = !busy();
  });
}
/** Message du menu principal : les fiches de l'écran de jeu n'y sont pas visibles. */
function note(text) { $("note").textContent = text; $("note").hidden = !text; }
/** Demande avant de remplacer la partie enregistrée. */
function ask(title, text, yes, go) {
  $("sureT").textContent = title;
  $("sureP").textContent = text;
  $("yes").textContent = yes;
  $("yes").onclick = () => { $("sure").close(); go(); };
  $("sure").showModal();
}
async function importGame(file) {
  note("");
  const b = await readFile(file);
  if (!b) note("Ce fichier n'est pas une partie de Filon lisible. Rien n'a changé.");
  else if (saved) ask("Remplacer la partie en cours ?", "La partie importée remplace votre sauvegarde.", "Importer", () => adopt(b));
  else adopt(b);
}
async function adopt(b) {
  let bytes = null, kept = false;
  try {
    if (game.restore(b)) {
      // Un tour d'essai : un fichier trafiqué peut avoir la bonne taille et des valeurs impossibles.
      game.draw(1);
      game.simulate(TICK);
      game.restore(b);
      bytes = game.bytes().slice();
      kept = await save(bytes);
    }
  } catch (e) { console.warn("Import impossible", e); }
  if (kept) saved = bytes; else if (saved) game.restore(saved); else game.reset(77);
  begin();
  $("cont").hidden = !saved;
  note(kept ? "Partie importée et enregistrée." : bytes ? "Ce navigateur refuse d'enregistrer la partie. Rien n'a changé." : "Cette partie est abîmée. Rien n'a changé.");
  if (kept) $("cont").focus();
}
function bindButtons() {
  $("fresh").onclick = () => (saved ? ask("Effacer la partie en cours ?", "Une nouvelle partie remplace votre sauvegarde.", "Tout recommencer", fresh) : fresh());
  $("import").onclick = () => $("file").click();
  $("file").onchange = () => { const [file] = $("file").files; $("file").value = ""; if (file) importGame(file); };
  $("export").onclick = () => exportGame().catch((e) => console.warn("Export impossible", e));
  $("no").onclick = () => $("sure").close();
  $("cont").onclick = resumeSave;
  $("resume").onclick = play;
  $("onward").onclick = play;
  $("quit").onclick = async () => { await save(); saved = await readSave(); $("cont").hidden = !saved; show("menu"); };
  $("ship").onclick = () => { ship(); $("ship").blur(); };
  $("drone").onclick = () => { setDrone(!drone); $("drone").blur(); };
  $("bBuild").onclick = openBuild;
  $("bGuide").onclick = () => openGuide();
  $("gItems").onclick = () => { if (guideTab !== "items") { guideTab = "items"; renderGuideCatalog(); forget("guide"); refreshGuide(); } };
  $("gKinds").onclick = () => { if (guideTab !== "kinds") { guideTab = "kinds"; renderGuideCatalog(); forget("guide"); refreshGuide(); } };
  $("bInv").onclick = () => open("inv");
  $("bScan").onclick = openScanner;
  $("clearScan").onclick = () => { clearScan(); $("scanD").close(); };
  $("bMap").onclick = openMap;
  $("bStats").onclick = openStats;
  bindFlows();
  $("menuB").onclick = pause;
  $("tRotate").onclick = () => { game.rotate(); sound.act(R.STARTED); };
  $("tHeight").onclick = () => changeHeight();
  $("tSample").onclick = sample;
  $("tCopy").onclick = () => setup(false);
  $("tPaste").onclick = () => setup(true);
  $("tPack").onclick = () => { if (game.pack()) { sound.act(R.REMOVED); toast("Véhicule rangé, matériaux rendus"); } };
  $("tCancel").onclick = cancel;
  $("bZone").onclick = () => { toggleZone(); $("bZone").blur(); };
  for (const [id, go] of [["zDel", zoneRemove], ["zCopy", zoneCopy], ["zPaste", zonePaste], ["zPut", () => act()]]) $(id).onclick = () => { go(); $(id).blur(); };
  for (const id of ["bPlans", "zSave"]) $(id).onclick = () => { $(id).blur(); openPlans(); };
  $("zStop").onclick = () => { game.tool(0); $("zStop").blur(); };
  $("tUndo").onclick = undo;
  for (const [id, paste] of [["mCopy", false], ["mPaste", true], ["sCopy", false], ["sPaste", true]]) $(id).onclick = () => { setup(paste); $(id).closest("dialog").close(); };
  document.documentElement.dataset.input = inputMode;
  $("touch").hidden = !isTouch();
  $("touchAct").hidden = !isTouch() || drone;
  bindSettings();
  labelKeys();
}

// ── Boucle ──────────────────────────────────────────────────────────────────
const TICK = 1 / 30;
/** Vrai : suivre l'écran, même à 120 Hz. Faux : 60 images par seconde environ, bien assez et deux fois moins de travail. */
let swift = false, paused = false, skipped = 0, tickedAt = 0;
try { swift = localStorage.getItem("filon.swift") === "1"; } catch {}
const beats = [];
/** Faut-il sauter ce rafraîchissement de l'écran ? On en garde un sur n, jamais moins de 58 par seconde : le rythme reste régulier. */
function skip(now) {
  beats.push(now - tickedAt);
  tickedAt = now;
  if (beats.length > 15) beats.shift();
  if (swift && state === "play" && !panel()) { skipped = 0; return false; }
  const period = beats.slice().sort((a, b) => a - b)[beats.length >> 1];
  if (++skipped < Math.floor(17.2 / Math.max(period, 1))) return true;
  skipped = 0;
  return false;
}
let mapped = 0, drawn = 0, last = 0, debt = 0, slow = 0, sinceSave = 0;
function movePlayer(elapsed) {
  let fwd = pad.y + gp.my, side = pad.x + gp.mx;
  for (const a of keys.values()) if (MOVE[a]) { fwd += MOVE[a][0]; side += MOVE[a][1]; }
  const l = Math.max(1, Math.hypot(fwd, side));
  const flags = (holds("run") || pad.run || gp.run ? RUN : 0) | (holds("jump") || pad.jump || gp.jump ? JUMP : 0) | (holds("crouch") || pad.dive || gp.dive ? CROUCH : 0) | (calm.matches ? CALM : 0);
  // Les grands pas de temps sont découpés pour ne rien traverser.
  for (let t = Math.min(elapsed, 0.1); t > 0; t -= 1 / 60) if (!isTouch() || !drone) game.walk(fwd / l, side / l, flags, Math.min(t, 1 / 60));
}
/** Geste maintenu, et ce qu'il rapporte. */
function holdGesture(elapsed) {
  if (grabbing) {
    if (grabWait > 0) grabWait -= elapsed;
    else if (f[55] && isCarrier(f[38]) && pickupBelt()) grabWait = 0.05;
  }
  const wreck = f[PLAYER + 22], item = f[45];
  const dismantling = (mouse.down || pad.dismantle || gp.dismantle) && f[36] === REMOVE && !panel();
  const what = crafting ? CRAFT : digging ? (f[EXTRA + 51] === 1 || f[EXTRA + 51] === 2 || wreck < game.wrecks.length ? SEARCH : DIG) : dismantling ? DISMANTLE : 0;
  const r = game.hold(what, bench, elapsed);
  if (r === R.GAINED && below()) {
    gain(f[EXTRA + 58], f[EXTRA + 59]);
    if (what === SEARCH) { digging = false; sound.discover(); save(); }
    else sound.dig();
  }
  else if (r === R.GAINED) { if (what === CRAFT) { const { out, n } = game.recipes[bench]; gain(out, n); sound.act(R.STARTED); } else { gain(item, 1); sound.dig(); } }
  if (r === R.REMOVED) sound.act(r);
  if (r === R.FOUND) { digging = false; sound.discover(); banner(`Épave fouillée : ${UPGRADE[wreck][1]}`, UPGRADE[wreck][0], 6000); gain(8, 40); gain(9, 25); gain(10, 60); save(); }
}
/** Sons et annonces déclenchés par les compteurs du joueur. */
let nextSplash = 0;
function react() {
  const P = (i) => f[PLAYER + i], now = { buggy: P(18) && P(20) === BUGGY, steps: P(3), lands: P(4), gems: P(13), places: P(14), bumps: P(16), rescues: P(17), swim: P(11), dim: f[EXTRA + 45] < 0.5 };
  if (was) {
    if (now.steps !== was.steps) sound.step(P(9) < -0.75);
    if (!below() && now.dim && !was.dim) toast(f[TALLY + SOLAR] ? "La nuit tombe : les panneaux solaires s'arrêtent" : "La nuit tombe", 3500);
    if (now.lands !== was.lands) sound.land();
    const wading = P(18) > 0 && now.swim;
    if (was.buggy && !P(18) && now.swim) {
      sound.splash(18);
      toast("Le buggy a coulé. Rejoignez la rive à la nage.", 3500);
    }
    if (wading && Math.abs(P(21)) > 1 && performance.now() >= nextSplash) {
      sound.splash(Math.abs(P(21)));
      nextSplash = performance.now() + 180 + Math.random() * 80;
    }
    if (!wading && now.swim && !was.swim) sound.step(true);
    if (!wading && now.bumps !== was.bumps) sound.bump();
    if (now.gems > was.gems) { sound.gem(); toast(`Cristal d'énergie : 3 MW de plus (${now.gems} / ${game.gems})`); }
    if (now.rescues !== was.rescues) { panel()?.close(); digging = grabbing = false; toast("À bout de souffle. La base vous a récupéré.", 4000); }
    const met = now.places & ~was.places;
    if (met) { sound.discover(); PLACE.forEach(([name], i) => { if ((met >> i) & 1) banner(`Région découverte (${ones(now.places)} / ${PLACE.length})`, name); }); }
  }
  was = now;
  const under = f[17] < WATER, speed = P(18) ? Math.abs(P(21)) : P(0);
  sound.ambience(P(21), P(18) > 0, P(2) ? 0.35 : under ? 0.12 : Math.min(0.09, Math.max(0, speed - 5) * 0.006), P(2) ? 1100 : under ? 180 : 600);
  sound.scene(below() ? 6 : P(15), under, below() ? 0 : f[47], below() ? 0 : f[EXTRA + 45]);
  sound.weather(["", "rain", "snow", "sand"][f[EXTRA + 46]], f[EXTRA + 47]);
}
function refreshGauges() {
  const P = (i) => f[PLAYER + i];
  set("gAir", drone || P(10) > 0.995 ? -1 : Math.round(P(10) * 200), (v) => { $("gAir").hidden = v < 0; $("gAir").querySelector("b").style.transform = `scaleX(${v / 200})`; });
  set("gJet", drone || f[48] < JET_TIER || P(18) ? -1 : Math.round(P(1) * 200), (v) => { $("gJet").hidden = v < 0; $("gJet").querySelector("b").style.transform = `scaleX(${v / 200})`; });
  set("kmh", P(18) ? Math.round(Math.abs(P(21)) * 3.6) : -1, (v) => { $("speed").hidden = v < 0; $("kmh").textContent = v; });
  set("ring", P(6) && P(6) !== CRAFT ? Math.round(P(5) * 60) / 60 : 0, (v) => { $("cross").firstElementChild.style.strokeDashoffset = 113.1 * (1 - v); });
  set("cross", drone || P(18) > 0, (v) => { $("cross").style.visibility = v ? "hidden" : ""; });
  set("bare", locked(), (v) => { $("tools").hidden = v; });
}
function frame(now) {
  requestAnimationFrame(frame);
  if (skip(now)) return;
  const elapsed = Math.min((now - last) / 1000, 0.25);
  last = now;
  pollGamepad(elapsed, now);
  // En pause, tout est immobile : l'image déjà affichée suffit, sauf si la fenêtre change de taille.
  if (state === "pause" && paused && !renderer.resized()) return;
  paused = state === "pause";
  const d = panel();
  if (state === "play" || state === "win") {
    for (debt += elapsed; debt >= TICK; debt -= TICK) game.simulate(TICK);
  } else if (state === "menu") game.look(elapsed * 0.03, 0);
  if (state === "play") {
    movePlayer(elapsed);
    if (!d) game.pick(drone && !isPad() ? mouse.x : 0, drone && !isPad() ? mouse.y : 0, canvas.clientWidth / canvas.clientHeight);
    holdGesture(elapsed);
  }
  // Derrière un panneau, le décor assombri se contente de 20 images par seconde ; l'état du jeu, lui, reste à jour.
  if (d && state === "play" && now - drawn < 45 && !renderer.resized()) f = game.draw(canvas.width / canvas.height);
  else { drawn = now; f = renderer.render(); }
  if (state === "play") {
    react();
    refreshBar(); refreshHeld(); refreshZone(); refreshOrder(); refreshGauges(); refreshClock(); refreshTouch();
    set("info", d ? "" : describe(), (v) => { $("info").innerHTML = v; });
    if (sought && now - checked > 500) { checked = now; followSought(); }
    drawCompass();
    if (d?.id === "inv") refreshInventory();
    if (d?.id === "guideD") refreshGuide();
    if (d?.id === "mach") refreshMachine();
    if (d?.id === "chestD") refreshChest();
    if (d?.id === "splitD") refreshSplitter();
    if (d?.id === "sortD") refreshSorter();
    if (d?.id === "signD" && f[55] !== machine) d.close();
    if (d?.id === "tele") refreshTele();
    if (d?.id === "port") refreshPort(now);
    if (d?.id === "hubD") refreshHub();
    if (d?.id === "mapD" && now - mapped > 200) { mapped = now; refreshMap(); }
    if (d?.id === "stats" && now - counted > 500) { counted = now; refreshFlows(); refreshFreight(); }
    sound.hum(below() ? 0 : Math.min(0.12, f[47] * 0.0012));
    if ((sinceSave += elapsed) > 10) { sinceSave = 0; save(); }
    if (f[51] > 11 && f[48] >= game.orders.length && !won) {
      won = true;
      const t = Math.max(1, Math.round(f[19] / 60));
      $("winP").textContent = `Votre usine l'a assemblée en cinq lancements et ${t} minute${t > 1 ? "s" : ""}. L'île reste à explorer : ${ones(f[PLAYER + 12])} épaves fouillées sur ${game.wrecks.length}, ${f[PLAYER + 13]} cristaux sur ${game.gems}.`;
      panel()?.close();
      show("win");
    }
  }
  if (elapsed > 0.024 && elapsed < 0.2) slow++; else slow = Math.max(0, slow - 1);
  if (slow > 45) { slow = 0; renderer.lowerQuality(); }
}

