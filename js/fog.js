/*
MODULE: fog.js
ROLE: Library (used by rules.js, ai.js and game.js on index.html)
PURPOSE: Fog of war (game options: g.fogOff = whole map known from the start, g.fov = field of view: see only 1 hex past your land and 2 around your armies and ships): each seat in the game sees hexes near its own land (forests it doesn't hold block the view past them), 4-5 hexes around its working towers, plus the water its harbours touch and that water's shores up to 6 hexes from the harbour. Hexes it has seen before stay explored (land, water, terrain, buildings and cities as last seen, but no armies); hexes never seen stay hidden.
INPUT: Fog.reset(game), Fog.update(game) after every change; Fog.view(game, player, tile).
OUTPUT: window.Fog = {SIGHT, reset, update, visible, view}. view() returns what that player sees of a tile: {state: "hidden"|"memory"|"visible", land, owner, city, army, ship (seat of a ship on water, when visible), supplied, terrain, building, ready}.
DEPENDENCIES: hexgrid.js (window.Hex), loaded first.

*/
(function () {
  "use strict";
  const H = window.Hex;
  const SIGHT = 2;        // how many hexes beyond your own land you can see
  const PORT_SIGHT = 6;   // a harbour sees its water and shores this far away (field of view on: only as far as a ship, 2)
  const TOWER_SIGHT = 4;  // a tower sees this far (one more on a hill)
  const NEAR_SIGHT = 1;   // field of view on: your land sees only this far past its edge...
  const ARMY_SIGHT = 2;   // ...and your armies and ships this far
  // Game options: g.fogOff = the whole map is known from the start (land, owners, cities, buildings; armies only
  // where you can see); g.fov = field of view (you see only near your land and armies, so towers matter more).
  // Both off = the usual fog. Fog off and field of view off = everything visible all the time.

  function reset(g) {
    g.fog = {};
    for (const p of g.order) g.fog[p] = { see: new Set(), mem: new Map() };
    update(g);
  }

  function update(g) {
    for (const p of g.order) {
      const f = g.fog[p];
      if (g.fogOff && !g.fov) { f.see = new Set(g.map.list.map((t) => t.key)); remember(g, f, g.map.list); continue; }
      // Everything within SIGHT steps of your own land (field of view: 1 step from land, 2 from armies and ships)...
      const own = g.map.list.filter((t) => t.owner === p || (!t.land && t.ship === p && t.army));   // your land and your ships
      f.see = new Set(own.map((t) => t.key));
      const left = new Map(own.map((t) => [t.key, !g.fov ? SIGHT : t.army ? ARMY_SIGHT : NEAR_SIGHT]));   // steps of sight left
      let ring = own;
      // You can see into a forest you don't hold, but not past it.
      while (ring.length) {
        const next = [];
        for (const t of ring) {
          const k = left.get(t.key);
          if (k <= 0 || (t.terrain === "forest" && t.owner !== p)) continue;
          for (const n of H.neighbours(g.map, t)) {
            if ((left.get(n.key) ?? -1) >= k - 1) continue;
            f.see.add(n.key); left.set(n.key, k - 1); next.push(n);
          }
        }
        ring = next;
      }
      // Working towers see further, over forests too.
      for (const w of g.map.list) {
        if (w.building !== "tower" || !w.ready || w.owner !== p) continue;
        const reach = w.terrain === "hill" ? TOWER_SIGHT + 1 : TOWER_SIGHT;
        for (const t of g.map.list) if (H.distance(w, t) <= reach) f.see.add(t.key);
      }
      // ...plus the water your harbours touch and its shores (lookouts in the harbour).
      const portCities = g.map.list.filter((c) => c.building === "harbour" && c.owner === p && c.shore.length);
      const portReach = g.fov ? ARMY_SIGHT : PORT_SIGHT;
      for (const t of g.map.list) {
        const wet = t.land ? t.shore : [t.body];
        if (portCities.some((c) => H.distance(c, t) <= portReach && wet.some((b) => c.shore.includes(b)))) f.see.add(t.key);
      }
      remember(g, f, g.fogOff ? g.map.list : [...f.see].map((k) => g.map.tiles.get(k)));   // fog off: the whole map stays known
    }
  }
  function remember(g, f, tiles) {
    for (const t of tiles) f.mem.set(t.key, { land: t.land, owner: t.owner, city: t.city, terrain: t.terrain, building: t.building, ready: t.ready });
  }

  const visible = (g, p, t) => g.fog[p].see.has(t.key);

  function view(g, p, t) {
    if (visible(g, p, t)) return { state: "visible", land: t.land, owner: t.owner, city: t.city, army: t.army, ship: t.ship || 0, supplied: t.supplied, terrain: t.terrain, building: t.building, ready: t.ready };
    const m = g.fog[p].mem.get(t.key);
    if (!m) return { state: "hidden", land: true, owner: 0, city: false, army: 0, supplied: false, terrain: "plain", building: null, ready: false };
    return { state: "memory", land: m.land, owner: m.owner, city: m.city, army: 0, supplied: true, terrain: m.terrain, building: m.building, ready: m.ready };
  }

  window.Fog = { SIGHT, reset, update, visible, view };
})();
