/*
MODULE: turnreport.js
ROLE: Part (of the game page)
PURPOSE: The optional Previous Turn Report on the "Your Turn" screen: for every side, a small table of resources, army supply, army cap, hexes held and cities with rows Last Round (when this player's previous turn began), This Round and Change (green +, red −).
INPUT: TurnReport.html(game, viewer seat) reads Rules.stats and game.players; TurnReport.reset() forgets the last numbers (new game).
OUTPUT: window.TurnReport = {html(game, viewer) -> HTML of the table (and remembers the numbers for next time), reset()}.
DEPENDENCIES: rules.js (Rules.stats, Rules.NAMES).

*/
(function () {
  "use strict";
  let seen = {};                                   // viewer seat -> {seat: [bank, supply, cap, land, cities]} from their last report

  function numbers(g) {
    const v = {};
    for (const q of g.order) {
      if (g.out[q]) { v[q] = null; continue; }
      const s = window.Rules.stats(g, q);
      v[q] = [g.players[q].bank, g.players[q].supply, s.cap, s.land, s.cities];   // s.cap = army cap (map armies + ships)
    }
    return v;
  }
  function change(now, before) {
    if (before === undefined || before === null) return `<span class="tr-same">—</span>`;
    const d = now - before;
    return d > 0 ? `<span class="tr-up">+${d}</span>` : d < 0 ? `<span class="tr-down">−${-d}</span>` : `<span class="tr-same">0</span>`;
  }

  // One small table per side: Last Round, This Round and Change rows under resources, army supply, army cap, hexes and cities.
  function html(g, viewer) {
    const now = numbers(g), before = seen[viewer] || {}, first = !Object.keys(before).length;
    const head = `<tr><th></th><th title="Resources">💰</th><th title="Army supply">⚔</th><th title="Army cap: the most armies this side can have on the map (ships count)">👥</th><th title="Hexes held">⬢</th><th title="Cities">🏰</th></tr>`;
    const sides = g.order.map((q) => {
      const n = now[q], b = before[q];
      const name = `<div class="tr-name"><span class="dot p${q}"></span>${window.Rules.NAMES[q]}${q === viewer ? " (you)" : ""}</div>`;
      if (!n) return `<div class="tr-side tr-out">${name}<div class="tr-gone">out of the game</div></div>`;
      const last = n.map((x, i) => `<td>${b ? b[i] : "—"}</td>`).join("");
      const cur = n.map((x) => `<td><b>${x}</b></td>`).join("");
      const diff = n.map((x, i) => `<td>${change(x, b && b[i])}</td>`).join("");
      return `<div class="tr-side${q === viewer ? " tr-me" : ""}">${name}<table class="turnreport">${head}`
        + `<tr><th class="tr-row">Last Round:</th>${last}</tr><tr><th class="tr-row">This Round:</th>${cur}</tr><tr><th class="tr-row">Change:</th>${diff}</tr></table></div>`;
    }).join("");
    seen[viewer] = now;
    return `<div class="tr-grid">${sides}</div><div class="tr-note">${first ? "Last Round fills in from your next turn" : "Last Round = when your previous turn began"}</div>`;
  }

  window.TurnReport = { html, reset: () => { seen = {}; } };
})();
