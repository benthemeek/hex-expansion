/*
MODULE: extras.js
ROLE: Library (used by game.js on index.html)
PURPOSE: Side-panel pieces of the game page: the Dice card's last roll (each side's dice, the compared pairs, who won and the armies lost), the dice preview before you attack (your dice and the defender's, with the chance to take it), and the Surrender button (asks to be sure, then ends the game; online it asks the server).
INPUT: Extras.diceCard(lastRoll) -> HTML; Extras.preview(game, option, hoveredHex) -> HTML ("" when the click rolls no dice); Extras.surrender(button, {state() -> {g, online, mine}, done()}) wires the button.
OUTPUT: window.Extras = {diceCard, preview, menuDice (the dice and odds, compact, for the hex menu), surrender}.
DEPENDENCIES: rules.js (window.Rules), net.js (window.Net, online games only), loaded first.

*/
(function () {
  "use strict";
  const R = window.Rules;
  const sideOf = (o) => (R.isSeat(o) ? "p" + o : "wild");
  const nameOf = (o) => (R.isSeat(o) ? R.NAMES[o] : o === R.WILD ? "Wild" : "Open");

  // The last roll: each side's dice, highest first, with the compared top pair(s) ringed; each pair's winner;
  // armies lost on each side; and how many rolls a Roll all took.
  // A die face as pips: n = 1-6 (the preview's blank dice show a six).
  const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [28, 50], [28, 76], [72, 24], [72, 50], [72, 76]] };
  const face = (n) => `<svg viewBox="0 0 100 100" aria-hidden="true">${(PIPS[n] || PIPS[6]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n === 1 ? 13 : 10}"/>`).join("")}</svg>`;

  function diceCard(r) {
    if (!r) return "No rolls yet.";
    const N = R.NAMES;
    const faces = (list, cls) => list.map((n, i) => `<span class="die ${cls}${i < r.pairs.length ? " top" : ""}" title="${n}">${face(n)}</span>`).join("");
    const defName = nameOf(r.vs), what = r.city ? "city" : "hex";
    const lostA = r.fell.filter((x) => x.p === r.by).length, lostD = r.fell.length - lostA;
    const pairs = r.pairs.map((w, i) => `<span class="${w ? "won" : "lost"}">${r.a[i]} vs ${r.d[i]} ${w ? "✔" : "✖"}</span>`).join(" · ");
    const armies = (n) => (n === 1 ? "an army" : n + " armies");
    const losses = [lostA ? `${N[r.by]} loses ${armies(lostA)}` : "", lostD ? `${defName} loses ${armies(lostD)}` : ""].filter(Boolean).join("; ");
    const result = (r.win ? `${N[r.by]} takes the ${what}` : `${defName} keeps the ${what}`) + (losses ? `; ${losses}` : "");
    return `<div class="dicerow"><span class="dicewho">${N[r.by]}</span>${faces(r.a, "p" + r.by)}</div>`
      + `<div class="dicerow"><span class="dicewho">${defName}</span>${faces(r.d, sideOf(r.vs))}</div>`
      + `<div class="dicepairs">${pairs}</div>`
      + `<div class="diceresult ${r.win ? "won" : "lost"}">${r.win ? "✔" : "✖"} ${result}` + (r.rolls > 1 ? ` (roll ${r.rolls}, cost ${r.rolls})` : "") + `</div>`;
  }

  // Before an attack or siege: how many dice each side would roll (blank dice in each side's colour) and the chance.
  function preview(g, o, t) {
    if (!o || !t || !o.info || (o.kind !== "attack" && o.kind !== "siege")) return "";
    const mine = o.info.attack, theirs = t.city ? R.cityNeed(g, t, o.info.bySea) : o.info.defence;
    const one = (cls) => `<span class="die mini ${cls}">${face(6)}</span>`;
    const blank = (n, cls) => (n > 12 ? one(cls).repeat(12) + ` +${n - 12}` : one(cls).repeat(n)) || "<i>none</i>";
    const c = R.winChance(mine, theirs), pct = Math.round(c * 100);
    return `<div class="dicehead">Next roll ${t.city ? "(city)" : ""}</div>`
      + `<div class="dicerow"><span class="dicewho">${R.NAMES[g.current]}</span>${blank(mine, "p" + g.current)} <b>${mine}</b></div>`
      + `<div class="dicerow"><span class="dicewho">${nameOf(t.owner)}</span>${blank(theirs, sideOf(t.owner))} <b>${theirs}</b></div>`
      + `<div class="diceodds">${pct}% chance to take it in one roll` + (c < 0.5 ? ` (about 1 in ${Math.min(9, Math.round(1 / Math.max(c, 0.01)))})` : "") + `</div>`;
  }

  // The same comparison, compact, for the hex menu: a row of your dice, a row of theirs, and the chance.
  function menuDice(g, o, t) {
    if (!o || !t || !o.info || (o.kind !== "attack" && o.kind !== "siege")) return "";
    const mine = o.info.attack, theirs = t.city ? R.cityNeed(g, t, o.info.bySea) : o.info.defence;
    const one = (cls) => `<span class="die mini ${cls}">${face(6)}</span>`;
    const row = (n, cls) => (n > 8 ? one(cls).repeat(8) + `<i>+${n - 8}</i>` : one(cls).repeat(n));
    const moat = t.city && R.isSeat(t.owner) && t.shore.length > 0 && !o.info.bySea && R.SETTINGS.moatHits > 0;   // attacked from land
    const hills = t.city && R.isSeat(t.owner) ? window.Hex.neighbours(g.map, t).filter((n) => n.land && n.terrain === "hill" && n.owner === t.owner && n.supplied).length : 0;
    // A held, supplied forest or hill defending itself: one of its dice is drawn as a special terrain die.
    const terr = !t.city && t.owner && t.supplied && (R.SETTINGS.terrainDefence[t.terrain] || 0) > 0 ? t.terrain : "";
    const special = terr ? `<span class="die mini tdie tdie-${terr}" title="${terr === "forest" ? "Forest" : "Hill"}: +1 defence die">${terr === "forest" ? "🌲" : "⛰"}</span>` : "";
    if (!theirs) return `<div class="hm-dice"><div class="hm-odds">✔ Sure win: nothing defends it</div></div>`;
    const c = R.winChance(mine, theirs), pct = Math.round(c * 100);
    return `<div class="hm-dice"><div class="hm-drow"><span class="hm-dn">${mine}</span>${row(mine, "p" + g.current)}${o.info.downhill ? `<i title="Attacking downhill: +1 die">⛰+1</i>` : ""}</div>`
      + `<div class="hm-drow"><span class="hm-dn">${theirs}</span>${row(theirs - (terr ? 1 : 0), sideOf(t.owner))}${terr ? special : ""}`
      + `${hills ? `<i title="Hills its owner holds around the city: +1 die each">⛰+${hills}</i>` : ""}${moat ? `<i title="Moat: a city touching water rolls +1 die when attacked from land">🌊+1</i>` : ""}</div>`
      + `<div class="hm-odds${c < 0.5 ? " low" : ""}">${pct}% to win a roll</div></div>`;
  }

  // The Surrender button: only for a human player (yours online; the side to move on a shared screen).
  function surrender(btn, o) {
    btn.addEventListener("click", () => {
      const { g, online, mine } = o.state();
      if (!g || g.winner) return;
      const p = online ? online.me : g.current;
      if (online ? !online.started || !p : !mine) return;
      if (!window.confirm(`${R.NAMES[p]}: surrender and end the game?`)) return;
      if (online) { window.Net.post(`/api/games/${online.id}/surrender`).then((r) => { if (r.error) window.alert(r.error); }); return; }
      R.surrender(g, p);
      o.done();
    });
  }

  window.Extras = { diceCard, preview, menuDice, surrender };
})();
