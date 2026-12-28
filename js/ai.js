/*
MODULE: ai.js
ROLE: Library (used by game.js on index.html)
PURPOSE: (Rule-aware: farms, barracks, harbour fishing and wild land are weighed by what they pay under the game's own rules, Rules.econ.) The computer player: picks its next move by scoring every possible action (take cities first, bombard chokepoints that cut enemy land off from its cities, then cut supply lines, take land and buildings, place armies (and ships on water, 2 each: next to coasts and islands it can't reach by land, and growing a sea lane toward a city across the water, since attacks from the water need a supplied lane next to the target) where they help an attack, tip a weak spot, guard its cities (armies beside a city it could lose, most of all the gold capital and where enemy armies gather; it never moves a city's guard away while the city is threatened), move idle armies, buy farms (up to about 1.5 per city, away from the front, not near the turn limit), barracks, and towers on the front beside its cities (+1 defence) with spare resources). It bombs enemy armies (10 resources) that guard a city it is attacking or can reach by sea, or threaten its own cities. When its land stops growing for two turns it changes approach: gathers armies on weak spots, and invests in farms, barracks and towers (to see). It builds harbours (ship launch points) whenever it knows of a city on a far shore, then grows a lane of ships to it and lands next to or on it. It only acts on hexes it can see.
INPUT: AI.nextMove(game, player).
OUTPUT: window.AI = {nextMove}: returns {tile, mode} for the next move (mode = a building kind to build, "bomb", or null), or null when it wants to end its turn.
DEPENDENCIES: hexgrid.js (window.Hex), fog.js (window.Fog), buildings.js (window.Buildings), rules.js (window.Rules) and ai-styles.js (window.AIStyles: each seat's personality dials), loaded first. Keeps a small note per player on the game (game.aiMemo) to notice stalemates.

*/
(function () {
  "use strict";
  const H = window.Hex, R = window.Rules, seat = (o) => R.isSeat(o);

  // Value of growing p's sea lane onto water hex t: attacks from the water need a supplied lane next to the target,
  // so the lane is worth extending toward a city on this water that p's land doesn't reach (wild cities most).
  function laneValue(g, p, t, stuck) {
    const from = g.map.list.filter((x) => x.owner === p && x.supplied && ((!x.land && x.body === t.body) || (x.land && x.shore.includes(t.body) && (x.city || (x.building === "harbour" && x.ready)))));
    let best = 0;
    for (const c of g.map.list) {
      if (!c.city || c.owner === p || !c.shore.includes(t.body)) continue;
      if (window.Fog.view(g, p, c).state === "hidden") continue;
      if (H.neighbours(g.map, c).some((n) => n.land && n.owner === p)) continue;     // our land already reaches it
      const now = Math.min(...from.map((x) => H.distance(x, c)));
      if (H.distance(t, c) >= now) continue;                                          // not getting closer
      best = Math.max(best, (seat(c.owner) ? (stuck ? 12 : 7) : 12) - H.distance(t, c));
    }
    return best;
  }

  // How many enemy hexes would be cut off if player p took hex t.
  function cutValue(g, p, t) {
    if (!t.owner) return 0;
    const enemy = t.owner, before = g.map.list.filter((x) => x.owner === enemy && !x.supplied).length;
    const saved = t.owner;
    t.owner = p;
    R.updateSupply(g);
    const after = g.map.list.filter((x) => x.owner === enemy && !x.supplied).length;
    t.owner = saved;
    R.updateSupply(g);
    return Math.max(0, after - before);
  }

  function placeValue(g, p, t) {
    let s = 0;
    for (const n of H.neighbours(g.map, t)) {
      if (seat(n.owner) && n.owner !== p) s += n.city ? 6 : n.supplied ? 3 : 1;
      else if (n.owner === R.WILD && n.city) s += 2;            // next to a wild city
      if (n.owner === p && n.city) s += 2;                     // guard our own city
    }
    for (const c of g.map.list) {
      if (c.city && seat(c.owner) && c.owner !== p && H.distance(c, t) === 2) s += 2;   // creep towards enemy cities
    }
    return s;
  }

  // Only land across the water next to an empty city we can then take this turn (else the landing starves).
  function seaWorthIt(g, p, t) {
    return g.players[p].bank >= 2 && H.neighbours(g.map, t).some((n) => n.city && !seat(n.owner));
  }

  // Has this player's land stopped growing? Counts turns in a row without growth (kept on the game).
  function quietTurns(g, p) {
    g.aiMemo = g.aiMemo || {};
    const m = g.aiMemo[p] || (g.aiMemo[p] = { turn: 0, land: 0, quiet: 0 });
    if (m.turn !== g.turn) {
      const land = R.stats(g, p).land;
      m.quiet = land > m.land ? 0 : m.quiet + 1;
      m.land = land; m.turn = g.turn;
    }
    return m.quiet;
  }

  // Extra value of placing an army on t because it raises the dice odds against a defended neighbour
  // (gathering armies on one weak spot rather than spreading them along the front).
  function tipValue(g, p, t) {
    let s = 0;
    for (const n of H.neighbours(g.map, t)) {
      if (!seat(n.owner) || n.owner === p || n.city) continue;
      const a = R.attackInfo(g, p, n);
      if (!a || a.defence === 0) continue;
      s += (R.winChance(a.attack + 1, a.defence) - a.chance) * 25;
    }
    return s;
  }

  // Siege preparation: how much one more army on t raises p's odds against enemy cities next to it.
  function prepValue(g, p, t) {
    let s = 0;
    for (const n of H.neighbours(g.map, t)) {
      if (!n.city || !seat(n.owner) || n.owner === p) continue;
      const a = R.attackInfo(g, p, n);
      if (!a) continue;
      const need = R.cityNeed(g, n, a.bySea);
      s += (R.winChance(a.attack + 1, need) - (a.attackers.length ? R.winChance(a.attack, need) : 0)) * 60;
    }
    return s;
  }

  // The best chance any other seat has of taking p's city c in one roll, if the city had `extra` more defence dice.
  // An enemy that can reach the city is counted with the armies it could bring next turn:
  // at least one, or as many as it has within 2 hexes of the city (up to 3).
  // Seat o's hexes fed by its cities (same supply rules as Rules.updateSupply), with hex `block` treated as gone.
  function fed(g, o, block) {
    const ok = new Set(), todo = g.map.list.filter((t) => t.city && t.owner === o && t !== block);
    for (const t of todo) ok.add(t.key);
    while (todo.length) {
      const t = todo.pop();
      for (const n of H.neighbours(g.map, t)) {
        if (n === block || n.owner !== o || ok.has(n.key)) continue;
        if (!n.land && t.land && !t.city && !(t.building === "harbour" && t.ready)) continue;
        if (n.land && !t.land && !t.army) continue;
        ok.add(n.key); todo.push(n);
      }
    }
    return ok;
  }
  // What bombing hex t would cut off from its owner (a bombed hex turns wild): its land, armies and working buildings.
  function chokeValue(g, t, cache) {
    const o = t.ship || t.owner;
    if (!cache.has(o)) cache.set(o, fed(g, o, null));                  // what each owner's cities feed now: worked out once per move
    const now = cache.get(o);
    // Quick test first (flat maps, full ring of 6 in order round the hex): one unbroken run of its owner's fed
    // neighbours means removing it can't split their land.
    const ns = H.neighbours(g.map, t);
    if (!t.gn && ns.length === 6) {
      const ring = ns.map((n) => n.owner === o && now.has(n.key));
      let runs = 0; for (let i = 0; i < 6; i++) if (ring[i] && !ring[(i + 1) % 6]) runs++;
      if (runs <= 1) return 0;
    }
    const after = fed(g, o, t);
    let v = 0, n = 0;
    for (const x of g.map.list) {
      if (x === t || x.owner !== o || x.city || !now.has(x.key) || after.has(x.key)) continue;
      n++; v += 1 + (x.army ? 2 : 0) + (x.building && x.ready ? 3 : 0);
    }
    return n >= 3 ? Math.min(v, 40) : 0;        // only real cut-offs count (3+ hexes), and no more than a city threat
  }

  function cityThreat(g, p, c, extra) {
    let worst = 0;
    for (const e of g.order) {
      if (e === p || g.out[e]) continue;
      const a = R.attackInfo(g, e, c);
      if (!a) continue;
      const near = g.map.list.filter((x) => x.army && x.owner === e && H.distance(x, c) <= 2).length;
      const attack = 1 + Math.max(1, a.attackers.length, Math.min(3, near));
      worst = Math.max(worst, R.winChance(attack, R.cityNeed(g, c, a.bySea) + extra));
    }
    return worst;
  }

  // Value of an army on t for guarding p's cities next to it: how much one more defence die lowers the
  // enemy's best odds, weighted more for the gold capital. Enemy armies gathering near the city raise the threat.
  function guardValue(g, p, t) {
    let s = 0;
    for (const c of H.neighbours(g.map, t)) {
      if (!c.city || c.owner !== p) continue;
      const now = cityThreat(g, p, c, 0);
      if (now <= 0) continue;
      s += (now - cityThreat(g, p, c, 1)) * (c.home ? 160 : 120);
    }
    return s;
  }

  // How good a roll is with two-pair dice: taking the hex counts fully, a split (one pair each: both lose an army,
  // the defence is worn down) counts 40%. Also the armies we expect to lose. -> {c, loss}
  function rollWorth(attack, defence, armies) {
    if (defence <= 0) return { c: 1, loss: 0 };
    const f = R.fightOdds(attack, defence), pairs = Math.min(2, attack, defence);
    return { c: f.take + 0.4 * f.split, loss: armies ? Math.min(armies, f.split + f.lose * pairs) : 0 };
  }

  // Rule-aware: what a building, or a hex of land, pays under this game's rules compared with the usual rules
  // (1 = usual, 0 = gives nothing, 2 = twice as much; at most 3). A resource counts 1, a new army 1.5, army room 0.5.
  const pay = (inc, arm, cap) => inc + 1.5 * arm + 0.5 * cap;
  const ratio = (a, b) => (b > 0 ? Math.min(3, a / b) : a > 0 ? Math.min(3, a / 1.5) : 0);
  function worth(g, kind) {
    const E = R.econ(g), U = R.ECON, cap = (o, k) => o["cap" + k[0].toUpperCase() + k.slice(1)];
    if (kind === "land") return ratio(pay(E.landIncome, E.landArmies, E.capLand) / Math.max(1, E.landEvery), pay(U.landIncome, U.landArmies, U.capLand) / U.landEvery);
    return ratio(pay(E[kind + "Income"], E[kind + "Armies"], cap(E, kind)), pay(U[kind + "Income"], U[kind + "Armies"], cap(U, kind)));
  }

  // What a building on t is worth to p right now (0 = not worth it), scaled by what it pays under this game's rules.
  function buildValue(g, p, t, kind, st, stuck, W) {
    if (kind === "farm" || kind === "barracks") { const w = worth(g, kind); return w > 0 ? buildValue0(g, p, t, kind, st, stuck, W) * w : 0; }
    return buildValue0(g, p, t, kind, st, stuck, W);
  }
  function buildValue0(g, p, t, kind, st, stuck, W) {
    if (W.expert && g.turnLimit && g.turnLimit - g.turn < 4) return 0;   // Expert: no buildings at the very end
    if (kind === "farm") {
      // Enough farms (1.5 per city), farms on the front line (easily lost), or too late in a limited game: not worth it.
      const farms = g.map.list.filter((x) => x.building === "farm" && x.owner === p).length, enough = Math.max(2, st.cities * W.farms);
      const capped = R.econ(g).capFarm > 0 && st.armies >= st.cap - 1;   // a farm also lets more armies onto the map (when the rules say so)
      if (farms >= enough && !capped) return 0;
      if (capped && !H.neighbours(g.map, t).some((n) => n.land && seat(n.owner) && n.owner !== p)) return stuck ? 16 : 12;
      if (H.neighbours(g.map, t).some((n) => n.land && seat(n.owner) && n.owner !== p)) return 0;
      if (g.turnLimit && g.turnLimit - g.turn < 5) return 0;
      return (stuck ? 14 : 9) * (1 - farms / enough) + 3;
    }
    if (kind === "barracks") return g.players[p].supply <= 3 ? (stuck ? 16 : 12) : 4;      // more new armies each turn: most useful when the supply runs low
    if (kind === "tower" && H.neighbours(g.map, t).some((n) => n.city && n.owner === p) && H.neighbours(g.map, t).some((n) => n.land && seat(n.owner) && n.owner !== p)) {
      return W.tower;                                   // a tower on the front beside our city: +1 defence there
    }
    if (kind === "tower") {
      if (!(stuck || W.scout) || g.map.list.filter((x) => x.building === "tower" && x.owner === p).length >= 2) return 0;
      const unseen = g.map.list.filter((x) => H.distance(x, t) <= 4 && window.Fog.view(g, p, x).state === "hidden").length;
      return unseen >= 6 ? 8 + Math.min(4, unseen / 4) : 0;
    }
    if (kind === "harbour") {
      // A new crossing: water none of our harbours (built or still being built) touches,
      // with a city we know of on its far shore that our land doesn't already reach.
      const ours = new Set();
      for (const x of g.map.list) if (x.owner === p && x.building === "harbour") for (const b of x.shore) ours.add(b);
      const fresh = t.shore.filter((b) => !ours.has(b));
      // A harbour also earns +1 resource a turn (fishing), like a farm without the army room: worth building on a quiet
      // shore while there's time to repay it (not in historical scenarios, where harbours only launch ships).
      const fishing = g.scenario || (g.turnLimit && g.turnLimit - g.turn < 7)
        || H.neighbours(g.map, t).some((n) => n.land && seat(n.owner) && n.owner !== p) ? 0 : (stuck ? 7 : 4) * worth(g, "harbour");
      if (!fresh.length) return fishing;
      let v = 0;
      for (const c of g.map.list) {
        if (!c.city || c.owner === p || !c.shore.some((b) => fresh.includes(b))) continue;
        if (window.Fog.view(g, p, c).state === "hidden") continue;
        if (H.neighbours(g.map, c).some((n) => n.owner === p)) continue;       // already reachable by land
        v = Math.max(v, seat(c.owner) ? (stuck ? 12 : 0) : 15);                 // wild cities are the prize
      }
      return Math.max(v * W.harbour, fishing);
    }
    return 0;
  }

  // Cities worth driving a line of land toward: every city we can see that isn't ours and that our land doesn't touch yet,
  // with how far our nearest land is from it now. A hex that brings our land closer scores more the closer it gets,
  // so the computer pushes a spearhead to the city (then sieges it, starving its whole area) instead of only
  // filling in its edges one hex at a time.
  function reachTargets(g, p) {
    const mine = g.map.list.filter((x) => x.owner === p && x.land && x.supplied);
    const out = [];
    for (const c of g.map.list) {
      if (!c.city || c.owner === p || window.Fog.view(g, p, c).state === "hidden") continue;
      let now = 99;
      for (const x of mine) { const d = H.distance(x, c); if (d < now) now = d; }
      if (now <= 1 || now > 9) continue;                                   // already beside it, or too far to plan for
      out.push({ c, now, prize: seat(c.owner) ? 0.6 : 1 });                // wild and empty cities are the easy prize
    }
    return out;
  }
  function reachValue(targets, t) {
    let best = 0;
    for (const { c, now, prize } of targets) {
      const d = H.distance(t, c);
      if (d >= now) continue;                                              // not getting closer
      best = Math.max(best, (10 - d) * prize);
    }
    return best;
  }

  function nextMove(g, p) {
    if (g.winner || g.players[p].bank < 1) return null;
    const bank = g.players[p].bank, st = R.stats(g, p);
    const stuck = quietTurns(g, p) >= 2;          // two turns without growing: try something new
    const starving = R.starvingTo(g);
    const W = window.AIStyles.get(g, p);
    // Expert: who leads on cities (gang up on them late), how close the end is.
    const left = g.turnLimit ? g.turnLimit - g.turn : 99;
    let leader = 0;
    if (W.expert) { let most = -1; for (const e of g.order) if (e !== p && !g.out[e]) { const c = R.stats(g, e).cities; if (c > most) { most = c; leader = e; } } }
    const targets = W.reach ? reachTargets(g, p) : [];
    const landPull = 0.6 + 0.4 * worth(g, "land");   // rule-aware: land that pays more (e.g. an army every 7 hexes) is grabbed harder
    const opts = [];
    for (const t of g.map.list) {
      if (!t.land && !t.army && !window.Ships.launchFrom(g, p, t)) continue;   // water: only ships, and spots to launch one
      const o = R.option(g, p, t);
      if (o.ok || o.kind === "siege") opts.push([t, o]);
    }
    let best = null, bestMode = null, bestScore = bank >= 2 * W.spendAt ? 0.01 : bank >= W.spendAt ? Math.min(1, W.save) : W.save;     // below this, saving is better (unless rich)
    for (const [t, o] of opts) {
      if (!o.ok) continue;
      let s;
      if (o.kind === "siege") {
        // Cities are the prize: worth a roll at fair odds, long shots only when stuck.
        // A lost roll costs an army beside the city, so poor odds are worth less (and never with our last attacker unless stuck).
        const w = rollWorth(o.info.attack, o.need, o.info.attackers.length);
        const floor = o.info.attackers.length > 1 ? W.minSiege : W.minSiege + 0.1;
        if (seat(t.owner) && w.c < floor && !stuck && !(W.expert && left <= 3)) continue;
        s = ((seat(t.owner) ? 90 : 100) * w.c - w.loss * 8) * W.siege;
        if (W.expert && seat(t.owner)) {
          // Only start a siege we can likely finish with the resources in hand (a city half-taken is wasted).
          const rolls = Math.min(bank, 2 + o.info.attackers.length * 2), finish = 1 - Math.pow(1 - w.c, rolls);
          if (finish < 0.5 && left > 3) continue;
          s = 100 * finish - w.loss * 6;
          if (t.owner === leader) s *= 1.25;
          if (t.home) s *= 1.15;                         // the gold capital: +2 income for us, -2 for them
        }
        if (W.expert && left <= 3) s *= 1.5;              // the end is near: every city counts
      } else if (o.kind === "attack") {
        if (o.info.bySea && !seaWorthIt(g, p, t)) continue;
        const w = rollWorth(o.info.attack, o.info.defence, o.info.attackers.length), c = w.c;
        if (c < W.minOdds && !stuck) continue;                                           // long shots only when stuck
        if (seat(t.owner)) {
          s = (8 + t.army * 10 + cutValue(g, p, t) * 6 * W.cut) * W.enemy;
          if (W.expert && t.owner === leader && left <= 15) s *= 1.3;
          if (H.neighbours(g.map, t).some((n) => n.city && n.owner === t.owner)) s += 6;   // closing in on a city
          if (H.neighbours(g.map, t).some((n) => n.city && n.owner === p)) s += t.army ? 25 : 10;   // clear enemy footholds beside our cities
        } else if (t.owner === R.WILD) {
          if (starving.get(t.key) === p) continue;                                       // ours next turn anyway
          s = (9 + cutValue(g, p, t) * 2) * W.wild;                                      // cutting the wild off brings its land
          s += reachValue(targets, t) * W.reach;                                        // a line of land toward a city
          const unknown = W.frontier ? H.neighbours(g.map, t).filter((n) => window.Fog.view(g, p, n).state === "hidden").length : 0;
          s += unknown * 1.5 * W.frontier;                                               // into the unknown
          if (W.spear) {                                                                 // spearhead: a thin line pushed out toward a city or the unknown
            const own = H.neighbours(g.map, t).filter((n) => n.owner === p).length;
            if (own <= 2 && (unknown || reachValue(targets, t) > 0)) s += (3 - own) * 4 * W.spear;
          }
          if (W.expert && g.turn <= 10) s *= 1.3;                                        // Expert: land early pays for the whole game
          s *= landPull;
        } else s = 12;
        s *= c;                                                                          // weigh by the dice odds
        s -= 1;                                                                          // taking it spends an army from our supply
        s -= w.loss * 4;                                                                 // armies we expect to lose
        if (t.building) s += 5;                                                          // take their farm / barracks / ...
        if (t.terrain === "ruins") s += 6;
        s += H.neighbours(g.map, t).filter((n) => n.owner === p).length * 0.5 * W.compact;   // keep our land compact
      } else if (o.kind === "place") {
        s = (placeValue(g, p, t) * (stuck ? 2 : 3) + tipValue(g, p, t) * (stuck ? 2 : 1)) * W.place + guardValue(g, p, t) * W.guard;
        if (W.prep) s += prepValue(g, p, t) * W.prep;     // gather armies around an enemy city before the siege
        if (g.players[p].supply <= 2) s -= 4;           // keep the last armies of the supply for taking hexes
        if (!t.land) {
          // A ship costs 2: worth it next to land we can't otherwise reach well (islands, enemy coasts), or by a city.
          const reach = H.neighbours(g.map, t).filter((n) => n.land && n.owner !== p && !n.city && !H.neighbours(g.map, n).some((m) => m.owner === p && m.supplied)).length;
          s += (reach * 3) * W.ships - 6 + laneValue(g, p, t, stuck) * W.harbour;
        }
      } else if (o.kind === "pickup") {
        // Move idle armies: with the army supply used up, pick up one doing little (when stuck, also weak front spots).
        if (!W.pickup || (g.players[p].supply > 0 && st.armies < st.cap) || bank < 2) continue;   // supply used up or at the army cap
        const v = placeValue(g, p, t) + tipValue(g, p, t);
        if (v > (stuck ? 3 : 0)) continue;
        if (H.neighbours(g.map, t).some((c) => c.city && c.owner === p && cityThreat(g, p, c, 0) > 0)) continue;   // never strip a threatened city
        s = stuck ? 9 : 6;
      } else continue;
      s += Math.random() * 0.5;
      if (s > bestScore) { bestScore = s; best = t; bestMode = null; }
    }
    // Bombs: with resources to spare, destroy an enemy army that guards a city we are attacking (or can reach by sea),
    // or that threatens one of our cities.
    // With resources piling up (no limit on savings) it bombards more readily, also enemy buildings and front-line armies.
    // A bombed hex turns wild, so it also looks for chokepoints: hexes whose loss cuts enemy land off from its cities.
    const rich = bank >= 2 * W.spendAt ? 2 : bank >= W.spendAt ? 1 : 0;
    const bombMin = W.bombMin * [1, 0.6, 0.3][rich];
    if (bank >= Math.max(R.SETTINGS.bombCost, rich ? 0 : W.bombAt)) {
      const fedNow = new Map();
      for (const t of g.map.list) {
        if (!(t.army || t.building) || t.city || !seat(t.ship || t.owner) || (t.ship || t.owner) === p) continue;
        let v = W.bombChoke ? chokeValue(g, t, fedNow) * W.bombChoke : 0;          // a chokepoint: the wild hole cuts off land behind it
        if (!t.army && !rich && v < bombMin) continue;
        if (rich) {
          if (t.building === "farm" || t.building === "barracks") v += 6;            // cut their income or new armies
          if (t.building === "tower" && H.neighbours(g.map, t).some((n) => n.owner === p)) v += 5;
          if (t.army && H.neighbours(g.map, t).some((n) => n.owner === p && n.land)) v += 4;   // an army on our border
        }
        for (const c of H.neighbours(g.map, t)) {
          if (!c.city) continue;
          if (c.owner === p) { v += cityThreat(g, p, c, 0) * 30; continue; }
          if (c.owner !== t.owner) continue;
          const a = R.attackInfo(g, p, c);
          if (!a) continue;
          const need = R.cityNeed(g, c, a.bySea);
          if (a.attackers.length) v += (R.winChance(a.attack, need - 1) - R.winChance(a.attack, need)) * 120;
          else if (a.bySea) v += 15;                                    // opens an island city to a landing
        }
        if (v >= bombMin && v > bestScore && R.option(g, p, t, "bomb").ok) { bestScore = v; best = t; bestMode = "bomb"; }
      }
    }
    // Buildings: with resources to spare, or when the front has stopped moving (stuck), invest instead.
    // Harbours are looked at every turn: they are the only way across water.
    const invest = bank >= W.investAt || stuck;
    if (bestScore < 20) {
      for (const t of g.map.list) {
        if (t.owner !== p || t.building || t.city || !t.supplied) continue;
        for (const kind of window.Buildings.KINDS) {
          if (!invest && kind !== "harbour") continue;
          const v = buildValue(g, p, t, kind, st, stuck, W);
          if (v > bestScore && R.option(g, p, t, kind).ok) { bestScore = v + Math.random() * 0.5; best = t; bestMode = kind; }
        }
      }
    }
    return best ? { tile: best, mode: bestMode } : null;
  }

  window.AI = { nextMove };
})();
