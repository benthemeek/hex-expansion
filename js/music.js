/*
MODULE: music.js
ROLE: Part (of index.html)
PURPOSE: Background music: a looping medley of two short original tunes in the medieval style (a quick three-beat dance
         in G Mixolydian, played twice, then a slow air in D Dorian), played note by note like a tiny MIDI player with the browser's
         Web Audio: a recorder-like pipe for the tune, a plucked lute, a low hurdy-gurdy drone and a soft tabor drum.
         No sound files. Off until switched on; the choice is kept on this device (localStorage "music").
INPUT: Music.toggle() / Music.start() / Music.stop() (start only after a click or tap: browsers require it).
OUTPUT: window.Music = {start(), stop(), toggle() -> on, on() -> true/false, wanted() -> the saved choice}.
DEPENDENCIES: none (browsers without Web Audio stay silent).
*/
(function () {
  "use strict";
  // Tunes: notes as [name, beats]; "R" = rest. roots = the lute's bass note for each bar.
  const TUNES = [
    { bpm: 92, beats: 4, drone: ["D3", "A3"], roots: ["D3", "C3", "F3", "D3", "A2", "G2", "C3", "D3"], notes: [
      ["D4", 1], ["F4", 0.5], ["G4", 0.5], ["A4", 1], ["A4", 1],
      ["C5", 1], ["B4", 0.5], ["A4", 0.5], ["G4", 1], ["A4", 1],
      ["F4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 1], ["F4", 0.5], ["E4", 0.5],
      ["D4", 3], ["R", 1],
      ["A4", 1], ["C5", 0.5], ["D5", 0.5], ["C5", 1], ["A4", 1],
      ["G4", 1], ["A4", 0.5], ["G4", 0.5], ["F4", 1], ["E4", 1],
      ["F4", 0.5], ["G4", 0.5], ["A4", 1], ["G4", 0.5], ["F4", 0.5], ["E4", 1],
      ["D4", 3], ["R", 1]] },
    { bpm: 138, beats: 3, drone: ["G2", "D3"], roots: ["G2", "C3", "G2", "F2", "G2", "C3", "F2", "G2"], notes: [
      ["G4", 1], ["B4", 1], ["D5", 1],
      ["C5", 1.5], ["B4", 0.5], ["A4", 1],
      ["B4", 1], ["G4", 1], ["A4", 1],
      ["F4", 1.5], ["G4", 0.5], ["A4", 1],
      ["G4", 1], ["B4", 1], ["D5", 1],
      ["E5", 1], ["D5", 0.5], ["C5", 0.5], ["B4", 1],
      ["A4", 1], ["F4", 1], ["A4", 1],
      ["G4", 3]] },
  ];
  const ORDER = [1, 1, 0];                 // the medley: the dance twice, then the air (the player's favourite is the dance)
  const SEMI = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const hz = (n) => 440 * Math.pow(2, (SEMI[n[0]] + (n[1] === "#" ? 1 : n[1] === "b" ? -1 : 0) + 12 * (+n[n.length - 1] - 4)) / 12);

  let ctx = null, out = null, timer = null, on = false;
  let wanted = false;
  try { wanted = localStorage.getItem("music") === "1"; } catch (e) {}
  let step = 0, tune = ORDER[0], idx = 0, at = 0, bar = 0, barAt = 0, beatInBar = 0, droneNodes = [];

  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.16; out.connect(ctx.destination);
    }
    if (ctx.state === "suspended") { try { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
    return ctx;
  }
  const env = (g, t, peak, a, len) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + len); };

  // Recorder-like pipe: a soft sine with a touch of triangle and a gentle vibrato.
  function pipe(f, t, len) {
    const g = ctx.createGain(); env(g, t, 0.5, 0.04, Math.max(0.1, len - 0.02)); g.connect(out);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5; lg.gain.value = f * 0.006; lfo.connect(lg);
    for (const [type, vol] of [["sine", 1], ["triangle", 0.25]]) {
      const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f; v.gain.value = vol;
      lg.connect(o.frequency); o.connect(v); v.connect(g); o.start(t); o.stop(t + len + 0.1);
    }
    lfo.start(t); lfo.stop(t + len + 0.1);
  }
  // Lute: a plucked string (bright attack that dulls quickly).
  function lute(f, t) {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "sawtooth"; o.frequency.value = f; lp.type = "lowpass"; lp.frequency.setValueAtTime(2500, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.4);
    env(g, t, 0.28, 0.005, 0.6); o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + 0.7);
  }
  // Tabor: a soft low drum tap.
  function tabor(t, strong) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine";
    o.frequency.setValueAtTime(strong ? 140 : 120, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    env(g, t, strong ? 0.45 : 0.25, 0.003, 0.14); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.2);
  }
  // Hurdy-gurdy drone: two low notes held for the whole tune, quiet and buzzy.
  function drone(notes, t, len) {
    for (const n of notes) {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = hz(n); lp.type = "lowpass"; lp.frequency.value = 450;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.6); g.gain.setValueAtTime(0.09, t + len - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05); droneNodes.push(o);
    }
  }

  // The scheduler: every 100 ms, queue up the notes due in the next 0.4 s.
  function startTune(t) {
    const T = TUNES[tune], beat = 60 / T.bpm, total = T.notes.reduce((s, n) => s + n[1], 0);
    drone(T.drone, t, total * beat);
    idx = 0; at = t; bar = 0; barAt = t; beatInBar = 0;
  }
  function tick() {
    if (!on || !ctx) return;
    const T = TUNES[tune], beat = 60 / T.bpm, ahead = ctx.currentTime + 0.4;
    while (barAt < ahead && bar < T.roots.length) {                       // lute and drum on every beat of the bar
      const t = barAt, root = hz(T.roots[bar]);
      lute(beatInBar === 0 ? root : beatInBar % 2 ? root * 1.5 : root * 2, t);
      tabor(t, beatInBar === 0);
      beatInBar++; barAt += beat;
      if (beatInBar >= T.beats) { beatInBar = 0; bar++; }
    }
    while (at < ahead && idx < T.notes.length) {                          // the tune
      const [n, b] = T.notes[idx];
      if (n !== "R") pipe(hz(n), at, b * beat * 0.92);
      at += b * beat; idx++;
    }
    if (idx >= T.notes.length && bar >= T.roots.length && at < ahead) {   // next tune of the medley, after a short breath
      step = (step + 1) % ORDER.length; tune = ORDER[step];
      startTune(Math.max(at, barAt) + 0.6);
    }
  }

  function start() {
    if (on) return;
    if (!audio()) return;
    on = true;
    step = 0; tune = ORDER[0]; startTune(ctx.currentTime + 0.1);
    timer = setInterval(tick, 100); tick();
  }
  function stop() {
    on = false; clearInterval(timer); timer = null;
    if (ctx) { out.disconnect(); out = ctx.createGain(); out.gain.value = 0.16; out.connect(ctx.destination); }   // cut every queued note at once
    droneNodes = [];
  }
  function save(v) { wanted = v; try { localStorage.setItem("music", v ? "1" : "0"); } catch (e) {} }
  function toggle() { if (on) { stop(); save(false); } else { start(); save(true); } return on; }

  window.Music = { start, stop, toggle, on: () => on, wanted: () => wanted };
})();

// The music note in the turn bar: switch on/off; if music was left on last visit, it starts at the first click or tap.
(function () {
  "use strict";
  function wire() {
    const b = document.getElementById("tcmusic");
    if (!b || !window.Music) return;
    const show = () => { b.classList.toggle("off", !window.Music.on()); b.title = window.Music.on() ? "Music: on (click to stop)" : "Music: off (click to play)"; };
    b.addEventListener("click", (e) => { e.stopPropagation(); window.Music.toggle(); show(); });
    if (window.Music.wanted()) {
      const first = (e) => {
        document.removeEventListener("pointerdown", first, true);
        if (e.target && e.target.closest && e.target.closest("#tcmusic")) return;   // the note's own click will switch it
        if (!window.Music.on()) window.Music.start();
        show();
      };
      document.addEventListener("pointerdown", first, true);
    }
    show();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
