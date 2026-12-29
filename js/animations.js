/*
MODULE: animations.js
ROLE: Library (used by icons.js and board.js on index.html)
PURPOSE: The "Animations" setting for the full graphics: castle flags waving, trees swaying, waves now and then rolling
         and fading, and the cloud over unexplored land drifting (the movements themselves are CSS in style.css).
         On by default; saved on this device. Off by itself in Simple graphics and when the device asks for reduced motion.
INPUT: localStorage "anim" ("on" / "off"); the Menu button #animbtn (icon + <span class="lbl">) in index.html, if present.
OUTPUT: window.Anim = {on() -> true/false, setOn(on), delay(seed, period) -> 'animation-delay:-Xs' style text};
        the class "anim" on <body> while the setting is on; the Menu button's label and red "off" sign kept in step.
DEPENDENCIES: style.css (body.anim rules and keyframes). No other scripts.
*/
(function () {
  "use strict";
  let on = true;
  try { on = localStorage.getItem("anim") !== "off"; } catch (_) { /* no storage: on */ }

  // Timing tied to the clock, so a hex the board redraws carries on mid-movement instead of jumping back to the start;
  // seed spreads neighbours out of step with each other.
  function delay(seed, period) {
    const now = ((document.timeline && document.timeline.currentTime) || performance.now()) / 1000;
    return `animation-delay:-${((now + seed) % period).toFixed(2)}s`;
  }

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

  function start() {
    show();
    const b = document.getElementById("animbtn");
    if (b) b.addEventListener("click", () => { setOn(!on); const m = document.getElementById("menu"); if (m) m.open = false; });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);

  window.Anim = { on: () => on, setOn, delay };
})();
