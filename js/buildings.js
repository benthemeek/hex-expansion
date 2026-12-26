/*
MODULE: buildings.js
ROLE: Library (used by rules.js, ai.js, board.js and game.js on index.html)
PURPOSE: The four buildings players can buy during the game (farm, barracks, harbour, tower): their costs, where each may be built, and helpers that count what a player's working buildings give. A harbour works at once (built or captured); other buildings work from their owner's next turn; each changes hands with its hex.
INPUT: Buildings.check(game, player, tile, kind); Buildings.working(tile, player); Buildings.count(game, player, kind).
OUTPUT: window.Buildings = {TYPES, KINDS, check, working, count}. TYPES[kind] = {name, cost, about}.
DEPENDENCIES: hexgrid.js (window.Hex), loaded first. Tiles carry building (kind or null) and ready (true once working).

*/
(function () {
  "use strict";
  const H = window.Hex;
  const TYPES = {
    farm: { name: "Farm", cost: 4, about: "+1 resource every turn and room for 1 more army on the map. Build on plain land next to one of your cities." },
    barracks: { name: "Barracks", cost: 5, about: "+1 new army every turn. Build next to one of your cities." },
    harbour: { name: "Harbour", cost: 4, about: "+1 resource every turn from fishing (but no extra army room). Launch ships from it (like a coastal city): a chain of ships (a sea lane) joined to it lets you attack the shores it reaches. Also sees its water. Build on a shore." },
    tower: { name: "Tower", cost: 3, about: "+1 defence on its hex, like an army standing there (an army can stand on it too: +2). Sees 4 hexes around it (5 on a hill), over forests too." },
  };
  const KINDS = Object.keys(TYPES);

  // Is this building on p's supplied land and already working?
  const working = (t, p) => t.building && t.ready && t.owner === p && t.supplied;

  const count = (g, p, kind) => g.map.list.filter((t) => t.building === kind && working(t, p)).length;

  // Can player p build `kind` on hex t? {ok, text}
  function check(g, p, t, kind) {
    const T = TYPES[kind];
    const no = (why) => ({ ok: false, text: `${T.name}: ${why}` });
    if (!t.land || t.owner !== p) return no("build on your own land.");
    if (t.city) return no("not on a city.");
    if (t.building) return no(`this hex already has a ${TYPES[t.building].name.toLowerCase()}.`);
    if (t.terrain === "ruins") return no("not on the fort ruins.");
    if (!t.supplied) return no("this hex is cut off from your cities.");
    const myCities = g.map.list.filter((c) => c.city && c.owner === p);
    if (kind === "farm" && t.terrain !== "plain") return no("farms need plain land (not hills or forest).");
    if (kind === "farm" && !myCities.some((c) => H.distance(c, t) === 1)) return no("must be next to one of your cities.");
    if (kind === "barracks" && !myCities.some((c) => H.distance(c, t) === 1)) return no("must be next to one of your cities.");
    if (kind === "harbour" && !t.shore.length) return no("must be on a shore (touching water).");
    const bank = g.players[p].bank;
    if (bank < T.cost) return no(`costs ${T.cost}, you have ${bank}.`);
    return { ok: true, text: `Build a ${T.name.toLowerCase()} here: cost ${T.cost}. ${T.about} ${kind === "harbour" ? "Works at once: you can launch ships from it this turn." : "Works from your next turn."}` };
  }

  window.Buildings = { TYPES, KINDS, check, working, count };
})();
