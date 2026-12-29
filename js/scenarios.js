/*
MODULE: scenarios.js
ROLE: Library (used by rules.js newGame and the setup screen)
PURPOSE: Historical scenarios: turns a scenario's longitude / latitude outlines (scenario-*.js) into a hex map in the
         game's usual form: land and water, mountains and forests, each side's starting land, and named cities.
INPUT: Scenarios.makeMap(id) for a scenario registered in window.SCENARIOS; Scenarios.LIST for the setup screen.
OUTPUT: window.Scenarios = {LIST [{id, name, about}], get(id), makeMap(id) -> map {radius (size hint), rect: true, tiles,
        list, kind: scenario name}}. Tiles carry the usual fields plus name (cities). Rows are offset like a honeycomb and
        re-centred so the middle hex is at 0,0. Each side's region is its starting land (owner = seat); capitals are
        gold. Sides listed in `separate` never touch another side's land (narrow straits become water on their side).
DEPENDENCIES: globescenario.js (window.GlobeScenario, for scenarios with globe set), hexgrid.js (window.Hex: key, neighbours, distance), scenario-*.js (window.SCENARIOS).
*/
(function () {
  "use strict";
  const H = window.Hex;
  const all = () => window.SCENARIOS || {};
  const get = (id) => all()[id] || null;

  // Is the point inside the outline (ray casting)?
  function inside(pt, poly) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }

  function makeMap(id) {
    const sc = get(id);
    if (!sc) return null;
    if (sc.globe) return window.GlobeScenario.make(sc);   // a scenario on the globe (World Conquest): globescenario.js
    const G = sc.grid, tiles = new Map(), list = [];
    const midR = Math.floor(G.rows / 2), midC = Math.floor(G.cols / 2);
    const axial = (c, r) => ({ q: c - (r - (r & 1)) / 2, r });
    const mid = axial(midC, midR);
    const lonLat = (c, r) => [G.lon0 + (c + 0.5 * (r & 1)) * G.dlon, G.lat0 - r * G.dlat];
    for (let r = 0; r < G.rows; r++) {
      for (let c = 0; c < G.cols; c++) {
        const a = axial(c, r), q = a.q - mid.q, rr = a.r - mid.r, ll = lonLat(c, r);
        const land = sc.land.some((p) => inside(ll, p)) && !(sc.water || []).some((p) => inside(ll, p));
        const t = { q, r: rr, key: H.key(q, rr), land, terrain: "plain", owner: 0, city: false, army: 0, cut: 0, supplied: false,
          hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false, lon: ll[0], lat: ll[1] };
        tiles.set(t.key, t); list.push(t);
      }
    }
    const map = { radius: Math.round(Math.max(G.cols, G.rows) / 2), rect: true, tiles, list, kind: sc.name, scenario: sc.id };
    const nb = (t) => H.neighbours(map, t);
    const nearest = (lon, lat, ok) => {
      let best = null, bd = Infinity;
      for (const t of list) {
        if (!ok(t)) continue;
        const d = ((t.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2 + (t.lat - lat) ** 2;
        if (d < bd) { bd = d; best = t; }
      }
      return best;
    };
    // Small islands that no hex centre falls inside still get one hex of land.
    for (const p of sc.land) {
      if (list.some((t) => t.land && inside([t.lon, t.lat], p))) continue;
      const cx = p.reduce((s, v) => s + v[0], 0) / p.length, cy = p.reduce((s, v) => s + v[1], 0) / p.length;
      const t = nearest(cx, cy, () => true);
      if (t) t.land = true;
    }

    // Each side's starting land.
    // (a region is one outline, or a list of outlines for a side in several pieces, like Prussia in 1756)
    for (const [seat, reg] of Object.entries(sc.regions || {})) {
      const polys = Array.isArray(reg[0][0]) ? reg : [reg];
      for (const t of list) if (t.land && !t.owner && polys.some((poly) => inside([t.lon, t.lat], poly))) t.owner = +seat;
    }
    // Narrow straits: land of a `separate` side that touches someone else's land becomes water on its side.
    for (const seat of sc.separate || []) {
      for (const t of list) if (t.land && t.owner === seat && nb(t).some((n) => n.land && n.owner !== seat)) t.land = false, t.owner = 0;
    }

    // Mountains and forests: the land hex nearest each point.
    for (const [lon, lat] of sc.hills || []) { const t = nearest(lon, lat, (x) => x.land); if (t) t.terrain = "hill"; }
    for (const [lon, lat] of sc.forests || []) { const t = nearest(lon, lat, (x) => x.land && x.terrain === "plain"); if (t) t.terrain = "forest"; }

    // Cities: the nearest free land hex, never right beside another city.
    for (const [name, lon, lat, seat, capital] of sc.cities) {
      const t = nearest(lon, lat, (x) => x.land && !x.city && nb(x).every((n) => !n.city));
      if (!t) continue;
      t.city = true; t.name = name; t.terrain = "plain"; t.home = !!capital;
      if (seat) { t.owner = seat; for (const n of nb(t)) if (n.land && !n.city && !n.owner) n.owner = seat; }
      else if (t.owner >= 1 && t.owner <= 4) t.owner = 0;     // a neutral city inside a side's outline stays neutral
    }
    // Country names: placed at the hex nearest their point (board.js writes them across the land).
    map.labels = (sc.labels || []).map(([name, lon, lat, seat, big]) => ({ name, seat, big: !!big, key: (nearest(lon, lat, () => true) || list[0]).key }));
    // Starting farms beside each capital.
    for (const t of list) {
      if (!t.home) continue;
      const f = nb(t).find((n) => n.land && !n.city && n.terrain === "plain" && !n.building);
      if (f) { f.building = "farm"; f.ready = true; }
    }

    // Number the water bodies and note which bodies each land hex touches (as hexgrid.js does).
    let bodies = 0;
    for (const s of list) {
      if (s.land || s.body >= 0) continue;
      const bid = bodies++, todo = [s];
      s.body = bid;
      while (todo.length) { const t = todo.pop(); for (const n of nb(t)) if (!n.land && n.body < 0) { n.body = bid; todo.push(n); } }
    }
    for (const t of list) {
      if (!t.land) { t.owner = 0; t.terrain = "plain"; continue; }
      t.shore = [...new Set(nb(t).filter((n) => !n.land).map((n) => n.body))];
    }
    return map;
  }

  const LIST = () => Object.values(all()).map((s) => ({ id: s.id, name: s.name, about: s.about }));
  window.Scenarios = { get LIST() { return LIST(); }, get, makeMap };
})();
