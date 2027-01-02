/*
MODULE: animations.js
ROLE: Library (used by icons.js and board.js on index.html)
PURPOSE: The "Animations" setting for the full graphics: castle flags waving, trees swaying, waves now and then rolling
         and fading, and the cloud over unexplored land drifting (all moved here on one shared beat of about 12 steps a second, slower on slow devices).
         On by default; saved on this device. Off by itself in Simple graphics and when the device asks for reduced motion.
INPUT: localStorage "anim" and "shadows" ("on" / "off"); the Menu button #shadowbtn; the Menu button #animbtn (icon + <span class="lbl">) in index.html, if present.
OUTPUT: window.Anim = {shadowsFor(in 3D?) (which shadow choice applies), on() -> true/false, setOn(on), delay(seed) -> '--seed:X' style text that puts a picture out of step with its neighbours};
        the class "anim" on <body> while the setting is on; the Menu button's label and red "off" sign kept in step.
DEPENDENCIES: style.css (body.anim rules and keyframes). No other scripts.
*/
(function () {
  "use strict";
  let on = true;
  try { on = localStorage.getItem("anim") !== "off"; } catch (_) { /* no storage: on */ }

  // Timing tied to the clock, so a hex the board redraws carries on mid-movement instead of jumping back to the start;
  // seed spreads neighbours out of step with each other.
  function delay(seed) { return `--seed:${seed.toFixed(2)}`; }

  // One beat for every small movement: all of them change together about 12 times a second, so the map is repainted
  // 12 times a second and not 60. If a repaint takes too long the beat slows down, and on a very slow device it stops.
  const S = Math.sin, TAU = Math.PI * 2;
  const MOVES = {
    "flag-wave": (t) => `skewY(${(S(t * TAU / 2.4) * 6).toFixed(1)}deg) scaleX(${(0.95 + 0.07 * S(t * TAU / 1.7)).toFixed(3)})`,
    sway: (t) => `rotate(${(S(t * TAU / 5) * 1.8).toFixed(2)}deg)`,
    bob: (t) => `translateY(${(S(t * TAU / 3.4) * 0.9).toFixed(2)}px) rotate(${(S(t * TAU / 3.4 + 1) * 2.2).toFixed(2)}deg)`,
    wave: (t) => `translateX(${(S(t * TAU / 6) * 2.2).toFixed(2)}px)`,
  };
  const calm = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const seeds = new WeakMap(), sets = Object.keys(MOVES).map((c) => [document.getElementsByClassName(c), MOVES[c]]);
  let wait = 85, last = 0, slow = 0, beats = 0;
  function seedOf(e) { let s = seeds.get(e); if (s === undefined) { s = parseFloat(e.style.getPropertyValue("--seed")) || 0; seeds.set(e, s); } return s; }
  function beat() {
    const live = on && !document.hidden && !calm.matches && !window.SIMPLE_GFX && !(window.Camera && window.Camera.gliding && window.Camera.gliding()) && !(window.Motion && window.Motion.busy());   // all still while the view moves or an army marches
    if (live) {
      const t0 = performance.now(), t = t0 / 1000;
      for (const [list, f] of sets) for (const e of list) if (e.ownerSVGElement && e.ownerSVGElement.id === "board") e.style.transform = f(t + seedOf(e));
      // How long until the browser has drawn it (two frames on)? Keep a running average and pick the beat from that.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        last = performance.now() - t0; slow += (Math.min(last, 400) - slow) * 0.2; beats++;
        if (beats > 6) wait = slow < 45 ? 85 : slow < 80 ? 170 : slow < 150 ? 420 : 3000;
      }));
    }
    setTimeout(beat, live ? wait : 250);
  }
  setTimeout(beat, 300);

  function show() {
    document.body.classList.toggle("anim", on);
    const b = document.getElementById("animbtn");
    if (!b) return;
    b.querySelector(".lbl").textContent = `Animations: ${on ? "on" : "off"}`;
    b.classList.toggle("off", !on);
  }
  function setOn(v) {
    on = !!v; show();
    try { localStorage.setItem("anim", on ? "on" : "off"); } catch (_) { /* this visit only */ }
  }

  // Shadows (Menu "Shadows", saved on this device, off unless switched on): hills' shadows on their neighbours and the
  // ones under buildings, trees and mountains. Only a class on <body>; depth.css hides them.
  // The 3D view keeps its own choice ("shadows3d"), on unless switched off.
  let shadows = false, shadowKey = "shadows";
  function shadowsFor(in3d) {
    shadowKey = in3d ? "shadows3d" : "shadows"; shadows = in3d;
    try { const s = localStorage.getItem(shadowKey); if (s) shadows = s === "on"; } catch (_) { /* no storage: the usual */ }
    showShadows();
  }
  function showShadows() {
    document.body.classList.toggle("no-shadows", !shadows);
    const b = document.getElementById("shadowbtn");
    if (b) { b.querySelector(".lbl").textContent = `Shadows: ${shadows ? "on" : "off"}`; b.classList.toggle("off", !shadows); }
  }

  function start() {
    show(); shadowsFor(document.body.classList.contains("in3d"));
    const sb = document.getElementById("shadowbtn");
    if (sb) sb.addEventListener("click", () => {
      shadows = !shadows; showShadows();
      try { localStorage.setItem(shadowKey, shadows ? "on" : "off"); } catch (_) { /* this visit only */ }
      const m = document.getElementById("menu"); if (m) m.open = false;
    });
    const b = document.getElementById("animbtn");
    if (b) b.addEventListener("click", () => { setOn(!on); const m = document.getElementById("menu"); if (m) m.open = false; });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);

  window.Anim = { on: () => on, setOn, delay, shadowsFor };
})();
