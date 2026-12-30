// ── Son ─────────────────────────────────────────────────────────────────────
// Tout est synthétisé : la page reste autonome. Les bruits des gestes vont droit au volume général ;
// la musique et l'ambiance des biomes passent chacune par leur propre volume.
const sound = (() => {
  let ctx, out, hum, engine, motor, wash, resting = 0, muted = false, volume = 1;
  // Musique et ambiance : bus, couches de souffle continues et prochains rendez-vous sur l'horloge audio.
  let music, chords, amb, air, muffle, veil, beds, noise, waves, live = 0;
  let musicVolume = 1, ambVolume = 1, sky = "", rain = "", rainForce = 0;
  let place = 0, under = false, busy = 0, light = 1, gustAt = 0, padAt = 0, noteAt = 0, lifeAt = 0, degree = 4, left = 0;
  try { muted = localStorage.getItem("filon.mute") === "1"; } catch {}
  /** Coupé ou en pause, le son n'est plus calculé du tout, une fois les derniers échos éteints. */
  const rest = () => { clearTimeout(resting); resting = setTimeout(() => ctx?.suspend?.().catch(() => {}), 1500); };
  const wake = () => { clearTimeout(resting); if (muted) rest(); else if (ctx && ctx.state !== "running") ctx.resume().catch(() => {}); };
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

  // ── Musique et ambiance des biomes ──
  // Niveau des deux bus à plein volume, réglé à la mesure pour rester sous les bruits des gestes.
  const MUSIC = 2.8, AMB = 3;
  const span = (a, b) => a + Math.random() * (b - a);
  const night = () => light < 0.35;
  // Une seule tonique, ré, et un mode par biome : d'un lieu à l'autre rien ne jure.
  const hz = (scale, d) => 146.83 * 2 ** ((scale[((d % scale.length) + scale.length) % scale.length] + 12 * Math.floor(d / scale.length)) / 12);
  // Par biome : gamme, harmoniques du timbre, brillance, puis les trois souffles [hauteur, force] (grave, médium, aigu).
  const LANDS = [
    { scale: [0, 2, 4, 7, 9], wave: [1, 0.3, 0.1], bright: 1500, beds: [[380, 0.075], [900, 0.012], [5200, 0.004]] }, // plaine
    { scale: [0, 1, 4, 5, 7, 8, 10], wave: [1, 0.05, 0.3, 0, 0.12], bright: 1700, beds: [[260, 0.040], [1500, 0.030], [4200, 0.009]] }, // désert
    { scale: [0, 2, 3, 5, 7, 9, 10], wave: [1, 0.5, 0.25, 0.1], bright: 1000, beds: [[300, 0.055], [2300, 0.014], [3600, 0.012]] }, // forêt
    { scale: [0, 2, 4, 6, 7, 11], wave: [1, 0.1, 0.02], bright: 2400, beds: [[430, 0.070], [760, 0.045], [6000, 0.004]] }, // montagnes
    { scale: [0, 3, 5, 7, 10], wave: [1, 0, 0.35, 0, 0.15], bright: 750, beds: [[220, 0.095], [640, 0.012], [6500, 0.007]] }, // marais
    { scale: [0, 2, 5, 7, 9], wave: [1, 0.4, 0, 0.1], bright: 1200, beds: [[520, 0.060], [1100, 0.011], [4800, 0.005]] }, // océan
    { scale: [0, 2, 5, 7, 9], wave: [1, 0.12, 0.03], bright: 480, beds: [[145, 0.13], [290, 0.035], [670, 0.006]] }, // grottes
  ];
  // Pluie, neige, sable : filtre, hauteur, force.
  const SKIES = { rain: ["highpass", 1800, 0.04], snow: ["lowpass", 700, 0.035], sand: ["bandpass", 2600, 0.06] };

  /** Une voix passagère : source, filtre éventuel, enveloppe et place dans l'espace, tout libéré à la fin. */
  function voice(source, t, dur, to, { vol, attack = 0.01, release = dur * 0.5, pan = 0, filter }) {
    const g = ctx.createGain(), p = ctx.createStereoPanner(), chain = [g, p];
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release));
    g.gain.linearRampToValueAtTime(0, t + dur);
    p.pan.value = pan;
    if (filter) { source.connect(filter).connect(g); chain.push(filter); } else source.connect(g);
    g.connect(p).connect(to);
    live++;
    source.onended = () => { live--; source.disconnect(); for (const n of chain) n.disconnect(); };
    if (source.buffer) source.start(t, Math.random() * 6); else source.start(t);
    source.stop(t + dur + 0.02);
  }
  const filtered = (type, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
  function osc(type, freq) { const o = ctx.createOscillator(); if (typeof type === "string") o.type = type; else o.setPeriodicWave(type); o.frequency.value = freq; return o; }
  function breeze(t, dur, type, f0, f1, q, opts, to = air) {
    const s = ctx.createBufferSource(), f = filtered(type, f0, q);
    s.buffer = noise; s.loop = true;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    voice(s, t, dur, to, { ...opts, filter: f });
  }
  /** Cri ou chant : un seul oscillateur dont la hauteur et le volume sont découpés en syllabes [départ, durée, de, à]. */
  function call(t, type, syllables, vol, pan, filter) {
    const o = osc(type, syllables[0][2]), cut = ctx.createGain();
    cut.gain.value = 0;
    let end = 0;
    for (const [from, dur, f0, f1] of syllables) {
      // Deux syllabes qui se chevauchent feraient claquer l'enveloppe.
      const at = Math.max(from, end + 0.005);
      o.frequency.setValueAtTime(f0, t + at);
      o.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
      cut.gain.setValueAtTime(0, t + at);
      cut.gain.linearRampToValueAtTime(1, t + at + Math.min(0.02, dur * 0.3));
      cut.gain.linearRampToValueAtTime(0, t + at + dur);
      end = at + dur;
    }
    const g = ctx.createGain(), p = ctx.createStereoPanner(), chain = [cut, g, p];
    g.gain.value = vol; p.pan.value = pan;
    if (filter) { o.connect(filter).connect(cut); chain.push(filter); } else o.connect(cut);
    cut.connect(g).connect(p).connect(air);
    live++;
    o.onended = () => { live--; o.disconnect(); for (const n of chain) n.disconnect(); };
    o.start(t);
    o.stop(t + end + 0.02);
  }
  const series = (n, step, make) => Array.from({ length: n }, (_, i) => make(i * step + span(0, step * 0.2), i));
  const bird = (t, pan) => { const f = span(2200, 3600); call(t, "sine", series(2 + (Math.random() * 4 | 0), span(0.12, 0.22), (at) => [at, span(0.05, 0.1), f * span(0.9, 1.25), f * span(0.75, 1.35)]), span(0.012, 0.028), pan); };
  const frog = (t, pan) => { const f = span(85, 170); call(t, "sawtooth", series(2 + (Math.random() * 5 | 0), span(0.16, 0.3), (at) => [at, 0.11, f, f * 1.25]), span(0.07, 0.13), pan, filtered("bandpass", f * 6, 4)); };
  const insect = (t, pan) => { const f = span(3900, 5200); call(t, "sine", series(8 + (Math.random() * 14 | 0), 0.055, (at) => [at, 0.035, f, f]), span(0.004, 0.009), pan); };
  const hoot = (t, pan) => { const f = span(300, 470); call(t, "triangle", [[0, 0.28, f, f * 0.93], [0.42, 0.55, f * 1.02, f * 0.82]], span(0.02, 0.045), pan, filtered("lowpass", 900)); };
  const cry = (t, pan) => { const f = span(1300, 1800); call(t, "triangle", [[0, 0.5, f, f * 0.72], [0.62, 0.3, f * 0.9, f * 0.68]], span(0.006, 0.014), pan, filtered("lowpass", 2500)); };
  const rustle = (t, pan) => breeze(t, span(0.8, 2), "bandpass", span(2500, 4500), span(1800, 5000), 0.6, { vol: span(0.04, 0.08), attack: 0.3, pan });
  const whistle = (t, pan) => { const f = span(600, 1100); breeze(t, span(3, 7), "bandpass", f, f * span(0.7, 1.5), 12, { vol: span(0.10, 0.2), attack: 1.4, release: 1.5, pan }); };
  const sandslide = (t, pan) => breeze(t, span(2, 4), "highpass", 2500, span(3500, 6000), 0.5, { vol: span(0.02, 0.04), attack: 1, pan });
  const surf = (t, pan) => { const d = span(5, 9); breeze(t, d, "lowpass", span(280, 450), span(1500, 2600), 0.5, { vol: span(0.07, 0.12), attack: d * 0.45, release: d * 0.5, pan: pan * 0.5 }); };
  const bubbles = (t, pan) => { const f = span(250, 500); call(t, "sine", series(1 + (Math.random() * 6 | 0), span(0.07, 0.18), (at) => [at, span(0.04, 0.09), f * span(0.8, 1.3), f * span(1.9, 2.8)]), span(0.02, 0.045), pan); };
  const drop = (t, pan) => { const f = span(1400, 4000); call(t, "sine", [[0, 0.03, f, f * 0.6]], span(0.008, 0.025) * rainForce, pan); };
  /** Les bruits passagers d'un lieu : [bruit, poids de jour, poids de nuit], puis l'attente entre deux. */
  const LIFE = [
    [[[bird, 5, 0.2], [insect, 1, 5], [rustle, 1, 1]], 3, 11],
    [[[sandslide, 4, 3], [cry, 1, 0], [insect, 0, 2]], 6, 18],
    [[[rustle, 4, 3], [bird, 3, 0], [hoot, 1, 4], [insect, 1, 3]], 2, 8],
    [[[whistle, 6, 6], [cry, 1, 0]], 4, 12],
    [[[frog, 4, 6], [insect, 4, 5], [bird, 1, 0]], 0.8, 4],
    [[[surf, 9, 9], [cry, 1, 0]], 3, 6.5],
  ];
  function life(t) {
    const pan = span(-0.8, 0.8);
    if (under) { bubbles(t, pan); return span(1, 5); }
    if (place === 6) return span(4, 9);
    const [list, soonest, latest] = LIFE[place], w = night() ? 2 : 1;
    let pick = Math.random() * list.reduce((a, e) => a + e[w], 0);
    (list.find((e) => (pick -= e[w]) < 0) ?? list[0])[0](t, pan);
    return span(soonest, latest);
  }

  /** Une nappe : accord ouvert de deux ou trois notes qui monte et s'efface lentement. */
  function pad(t) {
    const land = LANDS[place], base = Math.floor(Math.random() * land.scale.length) - (night() ? land.scale.length : 0), dur = span(9, 16);
    for (const [i, step] of [0, 2, 4].entries()) {
      if (i === 2 && Math.random() < 0.5) continue;
      const f = hz(land.scale, base + step);
      for (const detune of [-5, 6]) {
        const o = osc(waves[place], f);
        o.detune.value = detune;
        voice(o, t + i * span(0, 0.8), dur, chords, { vol: 0.014, attack: span(3, 5), release: dur * 0.5, pan: detune / 14, filter: filtered("lowpass", land.bright * (0.5 + 0.5 * light)) });
      }
    }
  }
  /** Une note rare, proche de la précédente ; l'écho fait le reste. */
  function note(t) {
    const land = LANDS[place], n = land.scale.length;
    degree = Math.max(0, Math.min(n * 2, degree + (Math.random() * 5 | 0) - 2));
    const f = hz(land.scale, degree + (night() ? 0 : n)), dur = span(1.8, 4);
    voice(osc(waves[place], f), t, dur, chords, { vol: span(0.022, 0.038), attack: span(0.02, 0.12), release: dur - 0.15, pan: span(-0.5, 0.5), filter: filtered("lowpass", land.bright * (0.7 + 0.8 * light)) });
    // Quand l'usine tourne, une basse discrète la soutient de temps en temps.
    if (Math.random() < busy * 0.3) voice(osc("sine", hz(land.scale, 0) / 2), t, 3, chords, { vol: 0.05 * busy, attack: 0.4, release: 2 });
  }

  /** Glisse les souffles continus vers le lieu, la météo et l'eau du moment. */
  function retune(t) {
    const land = LANDS[place], k = night() ? 0.85 : 1;
    beds.slice(0, 3).forEach((bed, i) => {
      const [f, v] = land.beds[i];
      bed.freq = under ? [240, 420, 5000][i] : f;
      bed.level = under ? [0.11, 0.012, 0][i] : v * k;
      bed.f.frequency.setTargetAtTime(bed.freq, t, under ? 0.15 : 1.5);
      bed.g.gain.setTargetAtTime(bed.level, t, under ? 0.15 : 1.5);
    });
    muffle.frequency.setTargetAtTime(under ? 650 : 12000, t, 0.12);
    veil.frequency.setTargetAtTime(under ? 800 : 8000, t, 0.3);
    const fall = SKIES[rain];
    if (fall) { sky = rain; beds[3].f.type = fall[0]; beds[3].f.frequency.setTargetAtTime(fall[1], t, 0.5); }
    beds[3].freq = fall?.[1] ?? SKIES[sky]?.[1] ?? 1000;
    beds[3].level = fall ? fall[2] * rainForce * (under ? 0.2 : 1) : 0;
    beds[3].g.gain.setTargetAtTime(beds[3].level, t, 1.5);
  }

  function setup() {
    // Volumes de la musique et de l'ambiance, avec le filtre qui étouffe tout sous l'eau.
    music = ctx.createGain(); music.gain.value = MUSIC * musicVolume; music.connect(out);
    amb = ctx.createGain(); amb.gain.value = AMB * ambVolume; amb.connect(out);
    muffle = filtered("lowpass", 12000); muffle.connect(amb); air = muffle;
    veil = filtered("lowpass", 8000); veil.connect(music); chords = veil;
    const echo = ctx.createDelay(1), back = ctx.createGain(), dull = filtered("lowpass", 1800);
    echo.delayTime.value = 0.47; back.gain.value = 0.38;
    // Toujours en stéréo : un filtre ou un écho partagé qui repasse en mono repart de zéro, et ça claque.
    for (const node of [muffle, veil, echo, dull]) { node.channelCount = 2; node.channelCountMode = "explicit"; }
    veil.connect(echo).connect(dull).connect(back).connect(echo); back.connect(music);
    // Bruit long, pour qu'on n'entende pas la boucle ; centré, donc sans composante continue.
    noise = ctx.createBuffer(1, ctx.sampleRate * 11, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let sum = 0;
    for (let i = 0; i < d.length; i++) sum += d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < d.length; i++) d[i] -= sum / d.length;
    beds = [["lowpass", 0.5], ["bandpass", 0.8], ["highpass", 0.6], ["highpass", 0.5]].map(([type, q], i) => {
      const s = ctx.createBufferSource(), f = filtered(type, 1000, q), g = ctx.createGain();
      s.buffer = noise; s.loop = true; g.gain.value = 0;
      s.connect(f).connect(g).connect(muffle);
      s.start(0, i * 2.7);
      return { f, g, freq: 1000, level: 0 };
    });
    waves = LANDS.map(({ wave }) => ctx.createPeriodicWave(new Float32Array(wave.length + 1), new Float32Array([0, ...wave])));
  }

  return {
    get muted() { return muted; },
    /** Volumes de la musique et de l'ambiance, de 0 à 1. */
    mix(m, a) {
      musicVolume = m; ambVolume = a;
      music?.gain.setTargetAtTime(MUSIC * m, ctx.currentTime, 0.02);
      amb?.gain.setTargetAtTime(AMB * a, ctx.currentTime, 0.02);
    },
    /** Court aperçu d'un des deux volumes, depuis les réglages. */
    sample(which) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      if (which === "music") note(t);
      else breeze(t, 1.2, "bandpass", 700, 1400, 0.8, { vol: 0.12, attack: 0.3 });
    },
    /** Pluie ("rain"), neige ("snow") ou sable ("sand"), de 0 à 1. Toute autre valeur fait taire. */
    weather(kind, force = 1) {
      const k = SKIES[kind] ? kind : "", v = k ? Math.max(0, Math.min(1, force)) : 0;
      if (k === rain && Math.abs(v - rainForce) < 0.02) return;
      rain = k; rainForce = v; gustAt = 0;
    },
    /**
     * À appeler à chaque image de jeu : lieu, eau, courant consommé (MW) et lumière (0 la nuit, 1 à midi).
     * Les sons sont posés un peu à l'avance sur l'horloge audio : sans appel, rien de neuf n'est programmé.
     */
    scene(biome, submerged, demand, daylight = 1) {
      if (!ctx || muted) return;
      const t = ctx.currentTime, l = Math.max(0, Math.min(1, daylight));
      busy = Math.min(1, demand / 150);
      if (biome !== place || submerged !== under || Math.abs(l - light) > 0.1 || !gustAt) {
        place = LANDS[biome] ? biome : 0; under = submerged; light = l;
        retune(t);
        gustAt = t + 3;
        lifeAt = Math.min(lifeAt, t + 2);
      }
      // Au retour d'un silence, on repart d'ici plutôt que de rattraper.
      if (!padAt) { padAt = t + span(2, 6); noteAt = t + span(6, 14); lifeAt = t + span(1, 4); }
      if (t >= gustAt) {
        gustAt = t + span(2, 6);
        const gust = span(0.55, 1.4), bend = span(0.8, 1.25);
        for (const bed of beds) { bed.g.gain.setTargetAtTime(bed.level * gust, t, 1.4); bed.f.frequency.setTargetAtTime(bed.freq * bend, t, 1.8); }
      }
      const soon = t + 0.5, room = live < 40;
      if (lifeAt < soon) lifeAt = Math.max(t, lifeAt) + (room ? life(Math.max(t, lifeAt) + 0.05) : 1);
      if (rain === "rain" && !under && room && Math.random() < rainForce * 0.2) drop(t + span(0.02, 0.1), span(-1, 1));
      if (padAt < soon) {
        if (room && Math.random() < 0.7 + busy * 0.2) pad(Math.max(t, padAt) + 0.05);
        padAt = Math.max(t, padAt) + span(11, 24);
      }
      if (noteAt < soon) {
        const at = Math.max(t, noteAt);
        if (room) note(at + 0.05);
        if (left > 0) { left--; noteAt = at + span(0.5, 2.4); }
        else {
          left = Math.random() * 5 | 0;
          // Des silences, parfois longs ; l'usine active et le jour les raccourcissent.
          noteAt = at + (Math.random() < 0.15 ? span(30, 60) : span(8, 24)) * (1.2 - 0.4 * busy) * (night() ? 1.3 : 1);
        }
      }
    },
    /** Fait taire l'ambiance hors du jeu ; `scene` la ramène. */
    hush() {
      if (!beds) return;
      for (const bed of beds) bed.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      gustAt = 0;
    },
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
        const blow = ctx.createBufferSource(), band = ctx.createBiquadFilter();
        blow.buffer = hiss; blow.loop = true; band.frequency.value = 500;
        wash = { gain: ctx.createGain(), band }; wash.gain.gain.value = 0;
        blow.connect(band).connect(wash.gain).connect(out); blow.start();
        setup();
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
    splash(speed) { puff(800 + Math.random() * 450, 0.32, Math.min(0.24, 0.06 + speed * 0.012)); },
    bump() { puff(220, 0.25, 0.9); tone("triangle", 120, 50, 0.18, 0.5); },
    scan() { tone("sine", 660, 880, 0.16, 0.26); tone("sine", 1100, 1320, 0.52, 0.22, 0.09); },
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
