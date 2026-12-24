/*
MODULE: turns.js
ROLE: Library (used by rules.js on index.html)
PURPOSE: The turn cycle: starting a seat's turn (cut-off land, armies, ships and sea lanes get one turn to reconnect, then are lost to whoever surrounds them; starved wild land goes to the seat that cut it off; new buildings start working; income; new armies join the army supply (unused ones are kept)), ending a turn (landings that aren't joined to a city starve; the next seat still in the game plays; a new round), the turn limit (most cities, then most land, wins), and surrendering (ends the game).
INPUT: Turns.startTurn(game, seat); Turns.endTurn(game); Turns.surrender(game, seat). Uses the shared helpers rules.js gives it in Rules.inner (updateSupply, stats, say, plural, patches, give, handOver, gotText, enclose, checkOut), looked up when called.
OUTPUT: window.Turns = {startTurn, endTurn, surrender (seat gives up: the game ends, the last other side or the side with most cities wins), record (note every side's resources, army supply, hexes and cities for this turn in game.history, for the end-of-game charts)}; changes the game in place (current seat, turn, owners, banks, log, winner).
DEPENDENCIES: hexgrid.js (window.Hex), fog.js (window.Fog), rules.js (window.Rules: SETTINGS, NAMES, WILD, isSeat and Rules.inner), loaded before a game starts.

*/
(function () {
  "use strict";
  const H = window.Hex, Fog = window.Fog;
  // The rules' shared pieces, fetched when a turn runs (rules.js loads after this file).
  const R = () => window.Rules;
  const updateSupply = (...a) => R().inner.updateSupply(...a), stats = (...a) => R().inner.stats(...a), say = (...a) => R().inner.say(...a);
  const plural = (...a) => R().inner.plural(...a), patches = (...a) => R().inner.patches(...a), give = (...a) => R().inner.give(...a);
  const handOver = (...a) => R().inner.handOver(...a), gotText = (...a) => R().inner.gotText(...a);
  const enclose = (...a) => R().inner.enclose(...a), checkOut = (...a) => R().inner.checkOut(...a);
  const isSeat = (o) => o >= 1 && o <= 4;
  let SETTINGS, NAMES, WILD;
  function names() { ({ SETTINGS, NAMES, WILD } = R()); }

  function startTurn(g, p) {
    names();
    g.current = p;
    g.lastRoll = null;
    updateSupply(g);
    // Your cut-off land: one full turn to reconnect it, then it goes to whoever cut it off.
    const lost = [];
    for (const t of g.map.list) {
      if (t.owner !== p) continue;
      if (t.supplied) t.cut = 0;
      else if (t.cut >= 1) lost.push(t);
      else t.cut = 1;
    }
    const wet = lost.filter((t) => !t.land), dry = lost.filter((t) => t.land);
    // A starved sea lane (and its ship) goes to the one other seat whose lanes border it, else back to open water.
    const wetTo = wet.map((t) => { const by = new Set(H.neighbours(g.map, t).filter((n) => !n.land && isSeat(n.owner) && n.owner !== p).map((n) => n.owner)); return by.size === 1 ? [...by][0] : 0; });
    wet.forEach((t, i) => { t.owner = wetTo[i]; t.army = 0; t.ship = 0; t.cut = 0; });
    if (wet.length) say(g, `${NAMES[p]} lost ${plural(wet.length, "cut-off sea lane hex")}` + ".");
    if (dry.length) say(g, `${NAMES[p]} lost ${plural(dry.length, "cut-off hex")} (${gotText(handOver(g, dry))}).`);
    // Wild land that has starved for a turn: it goes to the seat that cut it off (no-man's land if several border it).
    let gained = 0, open = 0;
    for (const { part, border } of patches(g, g.map.list.filter((t) => t.owner === WILD && t.cut))) {
      const seats = [...border].filter(isSeat);
      if (seats.length === 1 && seats[0] === p) { for (const t of part) give(t, p); gained += part.length; }
      else if (seats.length !== 1 && (seats.includes(p) || !seats.length)) { for (const t of part) give(t, 0); open += part.length; }
    }
    if (gained) say(g, `${NAMES[p]} gains ${plural(gained, "hex")} of starved wild land.`);
    if (open) say(g, `${plural(open, "hex")} of starved wild land became no-man's land.`);
    if (lost.length || gained || open) { updateSupply(g); enclose(g); }
    for (const t of g.map.list) if (t.owner === p && t.building) t.ready = true;   // new buildings start working
    updateSupply(g);
    checkOut(g);
    Fog.update(g);
    const s = stats(g, p), pl = g.players[p];
    pl.gained = s.income;                              // no limit on savings
    pl.bank += pl.gained;
    // New armies join the supply, but armies on the map plus the supply never go over the army cap: extra ones are not added.
    pl.supply = Math.max(0, Math.min(pl.supply + s.armyIncome, s.cap - s.armies));
    say(g, `Turn ${g.turn}: ${NAMES[p]} gets ${plural(pl.gained, "resource")}.`);
    record(g);
  }

  // One point per turn for the end-of-game charts: every side's [resources, army supply, hexes held, cities].
  // Later calls in the same turn replace the turn's point, so each turn keeps its latest numbers.
  function record(g) {
    if (!g.history) g.history = [];
    const v = {};
    for (const q of g.order) { const s = stats(g, q); v[q] = [g.players[q].bank, g.players[q].supply, s.land, s.cities]; }
    const last = g.history[g.history.length - 1];
    if (last && last.turn === g.turn) last.v = v; else g.history.push({ turn: g.turn, v });
  }

  function endTurn(g) {
    names();
    if (g.winner) return;
    // Landings starve: land taken this turn that isn't joined by land to one of your cities is lost now.
    const p = g.current;
    updateSupply(g, false);
    const starved = [];
    for (const t of g.map.list) {
      t.hits = 0;                                // an unfinished siege is lost when the turn ends
      if (t.owner !== p || !t.fresh) continue;
      if (t.supplied) t.fresh = 0;
      else if (t.fresh > 1) t.fresh--;
      else starved.push(t);
    }
    if (starved.length) {
      say(g, `${NAMES[p]}'s landing starved: ${plural(starved.length, "hex")} lost (${gotText(handOver(g, starved))}).`);
      enclose(g);
      updateSupply(g, false);
      checkOut(g);
      if (g.winner) return;
    }
    // Next seat still in the game; a new round starts when it wraps back to the first.
    const alive = g.order.filter((q) => !g.out[q]);
    const i = alive.indexOf(p);
    const next = alive[(i + 1) % alive.length] || alive[0];
    if (alive.indexOf(next) <= i || i < 0) g.turn++;
    if (g.turnLimit && g.turn > g.turnLimit) return timeUp(g, alive);
    startTurn(g, next);
  }

  // Turn limit reached: the side with the most cities wins; a tie goes to the most land; still tied = no winner.
  function timeUp(g, alive) {
    const score = (q) => { const s = stats(g, q); return [s.cities, s.land]; };
    const ranked = alive.map((q) => [q, ...score(q)]).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
    const [top, second] = ranked;
    const tied = second && top[1] === second[1] && top[2] === second[2];
    g.winner = tied ? -1 : top[0];
    g.turn = g.turnLimit;
    say(g, `Turn limit (${g.turnLimit}) reached. ` + (tied ? `No winner: ${NAMES[top[0]]} and ${NAMES[second[0]]} tie on cities and land.`
      : `${NAMES[top[0]]} wins with ${plural(top[1], "city")} and ${plural(top[2], "hex")}` + (second && second[1] === top[1] ? " (most land breaks the tie on cities)." : ".")));
  }

  // Seat p gives up: it is out and the game ends at once. The last other side wins; with several left,
  // the most cities wins (then most land; still tied = no winner).
  function surrender(g, p) {
    names();
    if (g.winner || g.out[p] || !g.order.includes(p)) return false;
    g.out[p] = true;
    const rest = g.order.filter((q) => !g.out[q]).map((q) => { const s = stats(g, q); return [q, s.cities, s.land]; }).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
    const [top, second] = rest;
    const tied = second && top[1] === second[1] && top[2] === second[2];
    g.winner = !top || tied ? -1 : top[0];
    say(g, `${NAMES[p]} surrendered on turn ${g.turn}. ` + (g.winner > 0 ? `${NAMES[g.winner]} wins` + (second ? ` with ${plural(top[1], "city")} and ${plural(top[2], "hex")}.` : ".") : "No winner: the rest are tied."));
    return true;
  }

  window.Turns = { startTurn, endTurn, surrender, record };
})();
