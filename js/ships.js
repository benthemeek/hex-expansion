/*
MODULE: ships.js
ROLE: Library (used by rules.js on index.html)
PURPOSE: Ships and sea lanes: armies on water. A seat may place a ship (2 resources) on a water hex next to one of its working harbours, coastal cities or supplied sea lane; the water becomes that seat's sea lane (drawn in its colour), which must stay connected to a harbour or coastal city or it starves like land. A ship counts as an army: it takes one from your army supply, adds a die to attacks on land next to it while its lane is supplied (a supplied lane next to a hex is the only way to attack it from the water), supplies the land next to it while its lane is joined to a harbour or coastal city (a landing beside it can take armies and doesn't starve; without a ship beside it a landing starves at the end of your turn unless joined to one of your cities), and helps defend its side's land and cities next to it. Enemy ships can be sunk by a dice attack from your land or ships next to them, or bombed.
INPUT: Ships.launchFrom(game, seat, water hex); Ships.option(game, seat, water hex, {bank, supply, stats, cost, NAMES, winChance}); Ships.mine(neighbour, seat); Ships.count(game, seat); Ships.clear(game, seat).
OUTPUT: window.Ships = {launchFrom -> the harbour or city it sails from, or null; option -> what a click on water would do {kind: "place"|"pickup"|"attack"|null, ok, text, info, cost}; mine (is this hex one of that seat's ships); count (ships a seat has); clear (remove a knocked-out seat's ships)}. A sea lane is a water hex with owner = its seat; a ship is a lane hex with army 1 (ship = its seat too).
DEPENDENCIES: hexgrid.js (window.Hex), loaded first.

*/
(function () {
  "use strict";
  const H = window.Hex;

  // Water a seat holds is its sea lane (drawn in its colour); a ship is a lane hex with an army on it.
  const mine = (n, p) => !n.land && n.army && n.owner === p;
  const count = (g, p) => g.map.list.filter((t) => mine(t, p)).length;
  function clear(g, p) { for (const t of g.map.list) if (!t.land && t.owner === p) { t.army = 0; t.ship = 0; t.owner = 0; t.cut = 0; } }

  // A ship can be launched on water hex t (empty, or a lane of yours) next to one of p's working harbours,
  // coastal cities, or supplied sea lane: the lane grows one hex at a time out from the shore.
  function launchFrom(g, p, t) {
    if (t.land || t.army) return null;
    return H.neighbours(g.map, t).find((n) => n.owner === p && n.supplied && (n.city || (n.building === "harbour" && n.ready) || !n.land)) || null;
  }

  // Attack on an enemy ship at t: 1 + p's armies and ships next to it, against 1 + its side's ships next to it.
  function attackShip(g, p, t, winChance) {
    const ns = H.neighbours(g.map, t);
    const reach = ns.some((n) => n.owner === p && n.supplied);              // your supplied land or sea lane next to it
    if (!reach) return null;
    const attackers = ns.filter((n) => n.owner === p && n.supplied && n.army);
    const helpers = ns.filter((n) => mine(n, t.ship));
    const attack = 1 + attackers.length, defence = 1 + helpers.length;
    return { attack, defence, chance: winChance(attack, defence), ok: true, attackers, helpers, bySea: false, sink: true };
  }

  // What a click by seat p on water hex t would do.
  function option(g, p, t, o) {
    const broke = o.bank < 1 ? " (no resources left)" : "";
    if (t.army && t.ship === p) return { kind: "pickup", ok: o.bank >= 1, text: `Your ship. Pick it up: cost 1${broke}. The army goes back to your supply; the water stays your sea lane.` };
    if (t.army && t.ship) {
      const a = attackShip(g, p, t, o.winChance);
      const whose = `${o.NAMES[t.ship]}'s ship`;
      if (!a) return { kind: null, ok: false, text: `${whose}. Attack it from your land or a ship of yours next to it, or bombard it.` };
      return { kind: "attack", ok: o.bank >= 1, info: a, text: `Sink ${whose}: dice ${a.attack} vs ${a.defence}, ${Math.round(a.chance * 100)}% chance. Cost 1${broke}. Each pair of dice lost costs that side a ship or army beside it.` };
    }
    const lane = t.owner === p ? (t.supplied ? "Your sea lane. " : "Your sea lane, cut off from your harbours and coastal cities! ") : t.owner ? `${o.NAMES[t.owner]}'s sea lane. ` : "";
    if (!launchFrom(g, p, t)) return { kind: null, ok: false, text: `${lane || "Water. "}Place a ship (${o.cost}) next to your working harbour, coastal city or sea lane; ships attack and defend the land next to them.` };
    if (o.supply < 1) return { kind: "place", ok: false, text: `No armies left in your supply: a ship takes one (you get ${o.stats.armyIncome} more next turn).` };
    if (o.stats.armies >= o.stats.cap) return { kind: "place", ok: false, text: `Army cap reached: ${o.stats.armies} of ${o.stats.cap} armies and ships on the map. Take cities, build farms, or pick one up.` };
    return { kind: "place", ok: o.bank >= o.cost, cost: o.cost, text: `${lane}Place a ship: cost ${o.cost}` + (o.bank < o.cost ? ` (you have ${o.bank})` : ". The water becomes your sea lane. The ship counts as an army, adds a die to attacks on land next to it and helps defend your land beside it. Lanes cut off from your harbours and coastal cities starve like land.") };
  }

  window.Ships = { launchFrom, option, mine, count, clear };
})();
