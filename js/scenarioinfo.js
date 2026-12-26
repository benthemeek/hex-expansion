/*
MODULE: scenarioinfo.js
ROLE: UI helper
PURPOSE: Show a historical scenario's story and how it was balanced: on the New game screen when a scenario is picked,
         and at the top of How to play while a scenario game is on.
INPUT: a scenario id; the scenario's fields from scenarios.js: about, history, sides, and testing
       {games, shares {seat: percent}, changes} (the balance tests run by the computer players).
OUTPUT: window.ScenarioInfo = {setup(id) fills #scenarioabout, howto(id) fills and shows/hides #scenhowto}.
DEPENDENCIES: scenarios.js (window.Scenarios.get).
*/
(function () {
  "use strict";
  const COLOUR = { 1: "Blue", 2: "Red", 3: "Orange", 4: "Purple" };
  const add = (parent, tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.appendChild(e); return e; };

  // The plain-English sentence about the balance testing.
  function testingText(sc) {
    const t = sc.testing;
    if (!t || !t.games) return "";
    let s = `Before this scenario was released, computer players fought ${t.games.toLocaleString("en-US")} test games of it, all at Expert level, to make each side's chances as even as the history allows.`;
    if (t.changes) s += " " + t.changes;
    if (t.shares) {
      const parts = Object.keys(t.shares).map((p) => `${(sc.sides && sc.sides[p]) || COLOUR[p]} (${COLOUR[p]}) ${t.shares[p]}%`);
      s += ` In the last ${t.finalGames || 100} test games the winners were: ${parts.join(", ")}.`;
    }
    return s;
  }

  function fill(el, sc, withAbout) {
    el.textContent = "";
    if (!sc) return;
    if (withAbout && sc.about) add(el, "p", sc.about + " Map size, shape and layout are set by the scenario. In scenarios, harbours only launch ships (no fishing income).");
    if (sc.history) { add(el, "b", "The history"); add(el, "p", sc.history); }
    const tt = testingText(sc);
    if (tt) { add(el, "b", "How it was balanced"); add(el, "p", tt); }
  }

  const get = (id) => (id && window.Scenarios ? window.Scenarios.get(id) : null);
  window.ScenarioInfo = {
    setup(id) { const el = document.getElementById("scenarioabout"); if (el) fill(el, get(id), true); },
    howto(id) {
      const el = document.getElementById("scenhowto"), sc = get(id);
      if (!el) return;
      el.hidden = !sc;
      el.textContent = "";
      if (!sc) return;
      add(el, "b", "This scenario: " + sc.name, "scen-title");
      const body = add(el, "div");
      fill(body, sc, true);
    },
  };
})();
