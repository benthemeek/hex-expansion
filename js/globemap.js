/*
MODULE: globemap.js
ROLE: Library
PURPOSE: Makes a game map on a globe (the "Globe" map shape): the ball of hexes from globe-geo.js (hexagons plus 12 pentagons, which are always hills and never cities) with seeded seas and islands, home cities for each playing seat spaced evenly around the ball (opposite sides for 2 seats, a triangle round the middle for 3, the corners of a pyramid for 4), each seat's capital with clear land around it, land bridges joining the capitals, wild cities, hills, forests, fort ruins and starting farms. Tiles are the same as on a flat map plus gn (the ball's size) and gi (its place in the list), so hexgrid.js gives their neighbours and distances from the ball.
INPUT: GlobeMap.make(seed, {globe: n (ball size), cities: homes per seat, wild: wild cities per quarter, seats: [seat ids playing], custom (New game > Map options {water, hills, forests (shares), ruins, farms}; null = usual)}).
OUTPUT: window.GlobeMap = {make}: a map {radius: about 1.9 n (for the scoreboards), globe: n, kind: "Globe", tiles: Map key -> tile, list: [tile]} (key = "g" + index).
DEPENDENCIES: globe-geo.js (window.Globe), hexgrid.js (window.Hex) for neighbours and distance, loaded first.
*/
"use strict";
(function () {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };

  function make(seed, opts) {
    const n = opts.globe, G = window.Globe.geometry(n), H = window.Hex;
    const rand = window.Hex.rng(seed * 31 + n), pick = (a) => a[Math.floor(rand() * a.length)];
    const list = G.c.map((c, i) => ({ q: i, r: 0, gn: n, gi: i, key: "g" + i, land: true, terrain: "plain", owner: 0, city: false, army: 0,
      cut: 0, supplied: false, hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false }));
    const map = { radius: Math.round(n * 1.9), globe: n, kind: "Globe", tiles: new Map(list.map((t) => [t.key, t])), list };   // radius: sizes the corner scoreboards like a flat map of similar size
    const nbs = (t) => H.neighbours(map, t), dist = (a, b) => H.distance(a, b), C = (t) => G.c[t.gi];

    // Seas: smooth noise, about a third of the ball under water.
    const N = window.Globe.noise3(seed), val = list.map((t) => N(C(t), 1.7));
    const CU = opts.custom || {};                      // custom map: {water, hills, forests (shares of the map), ruins, farms}
    const sea = [...val].sort((a, b) => a - b)[Math.floor(list.length * (CU.water != null ? CU.water : 0.34))];
    for (const t of list) t.land = val[t.gi] > sea;
    if (window.WaterStyles && CU.waterStyle && CU.waterStyle !== "mixed") {
      // A water style (waterstyles.js) instead of the usual noise seas: no edge on a ball, so seas are channels and open water.
      for (const t of list) t.land = true;
      map.kind = { lakes: "Globe, lakes", rivers: "Globe, rivers", seas: "Globe, seas and islands" }[CU.waterStyle];
      window.WaterStyles.shape(CU.waterStyle, {
        list, rand, nb: nbs, zone: () => true, keep: (t) => G.pent[t.gi], set: (t, v) => { t.land = v; }, edgeDist: () => Infinity,
        target: Math.round(list.length * (CU.water != null ? CU.water : window.WaterStyles.share(CU.waterStyle))), homeShare: 0.6,
        homeSeeds: () => { const got = []; for (let i = 0; i < 400 && got.length < 4; i++) { const t = pick(list); if (got.every((x) => dist(x, t) >= n)) got.push(t); } return got; },
        riverEnds: () => { const a = pick(list), far = list.filter((t) => dist(a, t) >= 2 * n); if (!far.length) return null; const b = pick(far); return [a, (t) => dist(t, b)]; },
      });
    }
    for (const t of list) if (G.pent[t.gi]) { t.land = true; t.terrain = "hill"; }      // the 12 pentagons: always hill land

    // Where each seat starts: evenly spaced around the ball, turned by the seed.
    const seats = opts.seats && opts.seats.length ? opts.seats : [1, 2, 3, 4];
    const SPOTS = { 2: [[1, 0, 0], [-1, 0, 0]], 3: [[1, 0, 0], [-0.5, 0, 0.866], [-0.5, 0, -0.866]], 4: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] };
    const a1 = rand() * Math.PI * 2, a2 = rand() * Math.PI * 2, a3 = rand() * Math.PI * 2;
    const turn = (v) => { let [x, y, z] = v;
      [x, z] = [x * Math.cos(a1) - z * Math.sin(a1), x * Math.sin(a1) + z * Math.cos(a1)];
      [y, z] = [y * Math.cos(a2) - z * Math.sin(a2), y * Math.sin(a2) + z * Math.cos(a2)];
      [x, y] = [x * Math.cos(a3) - y * Math.sin(a3), x * Math.sin(a3) + y * Math.cos(a3)]; return norm([x, y, z]); };
    const dirs = (SPOTS[seats.length] || SPOTS[4]).map(turn);
    const nearest = (v, ok) => { let best = null; for (const t of list) if (ok(t) && (!best || dot(C(t), v) > dot(C(best), v))) best = t; return best; };
    const capitals = seats.map((p, i) => nearest(dirs[i], (t) => !G.pent[t.gi]));
    // Clear, fair ground around each capital: plain land two steps out.
    for (const cap of capitals) for (const t of list) if (dist(cap, t) <= 2 && !G.pent[t.gi]) { t.land = true; t.terrain = "plain"; }
    // Land bridges between capitals, so nobody starts cut off by sea.
    for (let i = 0; i < capitals.length; i++) {
      let t = capitals[i]; const goal = capitals[(i + 1) % capitals.length];
      for (let s = 0; s < 4 * n && t !== goal; s++) {
        t = nbs(t).reduce((b, x) => (dist(x, goal) < dist(b, goal) || (dist(x, goal) === dist(b, goal) && rand() < 0.4) ? x : b));
        t.land = true;
      }
    }
    // Tiny specks of land (under 3 hexes) become water (not pentagons or capitals' ground).
    const seen = new Set();
    for (const s of list) {
      if (!s.land || seen.has(s.key)) continue;
      const part = [s], todo = [s]; seen.add(s.key);
      while (todo.length) { const t = todo.pop(); for (const x of nbs(t)) if (x.land && !seen.has(x.key)) { seen.add(x.key); part.push(x); todo.push(x); } }
      if (part.length < 3 && !part.some((t) => G.pent[t.gi] || capitals.some((c) => dist(c, t) <= 2))) for (const t of part) t.land = false;
    }

    // Home cities: the capital (the gold one) plus more near it, each at least minD apart from every city.
    const minD = n >= 9 ? 4 : 3, cities = [];
    const okCity = (t) => t.land && !G.pent[t.gi] && !t.city && cities.every((c) => dist(c, t) >= minD);
    seats.forEach((p, i) => {
      const cap = capitals[i];
      const mine = [cap];
      cap.city = true; cap.home = true; cities.push(cap);
      // The others close by and joined to the capital by the side's own land (Hex.homeCluster); fewer if the land is too broken.
      let cl = null;
      for (let k = opts.cities; k > 1 && !cl; k--)
        cl = H.homeCluster({ nb: nbs, dist, rand, n: k, capital: cap, pool: list.filter((t) => t.land && !G.pent[t.gi] && !t.city && dist(cap, t) <= 4),
          walk: (t) => !G.pent[t.gi] && !t.owner, ok: (c) => cities.every((o) => o === cap || dist(o, c) >= 3) });
      for (const c of cl ? cl.cities.slice(1) : []) { c.city = true; cities.push(c); mine.push(c); }
      for (const c of mine) { c.owner = p; for (const x of nbs(c)) if (x.land && !x.city) x.owner = p; }
      for (const t of cl ? cl.path : []) t.owner = p;
    });
    // Wild cities, spread over the rest of the land.
    const wantWild = (opts.wild || 0) * 4;
    const wild = [];
    for (let tries = 0; tries < 2000 && wild.length < wantWild; tries++) {
      const t = pick(list);
      if (!okCity(t) || t.owner || cities.some((c) => dist(c, t) < minD)) continue;
      t.city = true; cities.push(t); wild.push(t);
    }

    // Water bodies, and which bodies each land hex touches.
    let bodies = 0;
    for (const s of list) {
      if (s.land || s.body >= 0) continue;
      const id = bodies++, todo = [s]; s.body = id;
      while (todo.length) { const t = todo.pop(); for (const x of nbs(t)) if (!x.land && x.body < 0) { x.body = id; todo.push(x); } }
    }
    for (const t of list) t.shore = t.land ? [...new Set(nbs(t).filter((x) => !x.land).map((x) => x.body))] : [];

    // Landmarks: hill clusters, forest patches, fort ruins (away from the capitals).
    const awayFromCapitals = (t) => capitals.every((c) => dist(c, t) >= 3);
    const plain = () => list.filter((t) => t.land && !t.city && t.terrain === "plain" && awayFromCapitals(t));
    const patch = (kind, count, maxLen) => {
      for (let i = 0; i < count; i++) {
        const spots = plain(); if (!spots.length) return;
        let t = pick(spots);
        for (let s = 0; s < 1 + Math.floor(rand() * maxLen); s++) {
          if (t.land && !t.city && t.terrain === "plain" && awayFromCapitals(t)) t.terrain = kind;
          t = pick(nbs(t));
        }
      }
    };
    const fillTo = (kind, share, maxLen) => { for (let i = 0; i < 400 && list.filter((t) => t.terrain === kind).length < share * list.length; i++) patch(kind, 1, maxLen); };
    if (CU.hills != null) fillTo("hill", CU.hills, 3); else patch("hill", Math.round(list.length / 55), 3);
    if (CU.forests != null) fillTo("forest", CU.forests, 4); else patch("forest", Math.round(list.length / 45), 4);
    for (let i = 0; i < (CU.ruins === false ? 0 : seats.length); i++) { const spots = plain().filter((t) => !t.owner); if (spots.length) pick(spots).terrain = "ruins"; }

    // Starting farms: one in the fields around each wild city, and around every other home city.
    const homes = cities.filter((c) => c.owner);
    for (const c of CU.farms === false ? [] : wild.concat(homes.filter((_, i) => i % 2 === 0))) {
      const fields = list.filter((t) => t.land && !t.city && t.terrain === "plain" && !t.building && dist(t, c) === 2);
      if (fields.length) { const f = pick(fields); f.building = "farm"; f.ready = true; }
    }
    return map;
  }

  window.GlobeMap = { make };
})();
