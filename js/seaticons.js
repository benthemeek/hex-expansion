/*
MODULE: seaticons.js
ROLE: Part (of the game page)
PURPOSE: The side icons and scoreboards. A little person icon for every side in the game, in its colour, at the right
         of the turn counter and game clock (the side whose turn it is is ringed; a side that is out is faded).
         Clicking an icon shows or hides that side's scoreboard: a floating box in its corner of the map (Blue top
         left, Orange top right, Red bottom right, Purple bottom left) with the person icon at its top left, a hide
         button (✕) at its top right, and the side's numbers: who plays it, cities, army supply (+new a turn, armies
         on the map / cap) and resources (+income) with the armies in supply (ready to place) beside them. Every scoreboard starts open in a new game, on computers and phones.
INPUT: SeatIcons.render(game, info) after every redraw, where info = {stats(p) -> Rules.stats-like numbers,
       who(p) -> "human" / "Expert (Hard)" / a player's name}.
OUTPUT: window.SeatIcons = {render}; fills #seaticons, #dock-seats (the phone bottom bar) and #cornerboxes (index.html).
DEPENDENCIES: rules.js (window.Rules.NAMES), style.css (.seaticons / .cornerbox styles, --p1..--p4 colours).
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const CORNER = { 1: "tl", 2: "br", 3: "tr", 4: "bl" };   // each seat's corner of the map
  let shown = new Set(), gameId = null, last = null;

  const person = (p, cls) => `<svg class="${cls} p${p}" viewBox="0 0 16 18" aria-hidden="true"><circle cx="8" cy="5" r="4"/><path d="M1 18c0-5 3-8 7-8s7 3 7 8z"/></svg>`;

  function render(g, info) {
    const box = $("seaticons");
    if (!box || !g) return;
    const id = `${g.seed}/${g.startedAt}`;
    if (id !== gameId) { gameId = id; shown = new Set(g.order); }     // a new game: every scoreboard starts open
    last = { g, info };
    const N = window.Rules.NAMES;
    const html = g.order.map((p) => `<button type="button" class="seaticon${g.out[p] ? " out" : ""}${g.current === p && !g.winner ? " now" : ""}${shown.has(p) ? " open" : ""}" data-p="${p}" title="${N[p]}: ${shown.has(p) ? "hide" : "show"} the scoreboard">${person(p, "si-person")}</button>`).join("");
    // The same icons in the turn bar and in the phone bottom bar (#dock-seats, shown only on narrow screens).
    for (const host of [box, $("dock-seats")]) {
      if (!host) continue;
      host.innerHTML = html;
      host.querySelectorAll(".seaticon").forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); toggle(+b.dataset.p); };
      });
    }
    boards();
  }

  function toggle(p) { if (shown.has(p)) shown.delete(p); else shown.add(p); if (last) render(last.g, last.info); }

  // Army line: "10/15 (+7)" = armies held (supply + on the map) out of the cap, and the new armies a turn. The cap
  // counts both, so when there isn't room for all the new ones the "+" shows how many will really come, in red.
  function armyRow(pl, s) {
    const total = pl.supply + s.armies, inc = s.armyIncome, gain = Math.max(0, Math.min(inc, s.cap - total));
    const plus = gain < inc ? `<span class="sc-capped" title="Army cap: only ${gain} of the ${inc} new armies will fit">(+${gain} of ${inc}, capped)</span>`
      : `<span class="sc-plus">(+${inc})</span>`;
    return `<div class="sc-row" title="${pl.supply} ready to place, ${s.armies} on the map, cap ${s.cap}, +${inc} new a turn"><b>${total}/${s.cap}</b> ${plus} armies</div>`;
  }

  // The floating scoreboards, one in each shown side's corner of the map.
  function boards() {
    const host = $("cornerboxes");
    if (!host || !last) return;
    const { g, info } = last, N = window.Rules.NAMES;
    host.innerHTML = g.order.filter((p) => shown.has(p)).map((p) => {
      const s = info.stats(p), out = g.out[p], pl = g.players[p];
      return `<div class="cornerbox p${p} cb-${CORNER[p] || "tl"}${g.current === p && !g.winner ? " now" : ""}${out ? " out" : ""}">`
        + `<div class="cb-head">${person(p, "sc-person")}<b>${N[p]}</b><span class="sc-who">${info.who(p)}${out ? " · out" : g.current === p && !g.winner ? " · playing" : ""}</span>`
        + `<button type="button" class="cb-hide" data-p="${p}" title="Hide">✕</button></div>`
        + (out ? `<div class="sc-out">Out of the game.</div>` :
          `<div class="sc-row"><b>${s.cities}</b> cities</div>`
          + armyRow(pl, s)
          + `<div class="sc-row"><b>${pl.bank}</b> resources (+${s.income})<span class="sc-ready" title="${pl.supply} armies in supply, ready to place">⚔ <b>${pl.supply}</b> in supply</span></div>`)
        + `</div>`;
    }).join("");
    host.querySelectorAll(".cb-hide").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); toggle(+b.dataset.p); }; });
  }

  window.SeatIcons = { render };
})();
