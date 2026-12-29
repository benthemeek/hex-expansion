/*
MODULE: globescenario.js
ROLE: Library (used by scenarios.js makeMap for scenarios on a globe, such as World Conquest)
PURPOSE: Turns a globe scenario (scenario-world.js) into a game map on the ball of hexes from globe-geo.js: land where most of
         a hex lies inside the scenario's land outlines (not its lakes), with land smaller than a hex given one whole hex
         and landmasses split by the hexes joined up (optionally grown to a `grow` share); every land hex belongs to the region of its nearest city; one named city per region (the sides' home
         cities and gold capitals, the rest the wild's); mountain ranges as hills; forest belts by latitude; a farm beside
         each capital; region and continent labels for the globe board. Pentagons on land are hills and never cities.
INPUT: GlobeScenario.make(sc) with sc = {id, name, globe (ball size), grow (0..1, optional), land [[lon, lat]...][], lakes [[lon, lat]...][] (optional), regions [[name,
       city, lon, lat, seat, capital?]], continents [[name, lon, lat]], hills [[lon, lat]...][], forests [[lat from, lat to, share]]}.
OUTPUT: window.GlobeScenario = {make}: a map like globemap.js makes ({radius, globe: n, kind, scenario, tiles, list}) plus
        labels [{name, seat, big, key}] (drawn by globeboard.js) and, with sc.borders, countries [names] with each land tile's country (index; white border lines in globeboard.js). Tiles carry the usual fields, gn / gi, and name (cities).
DEPENDENCIES: geo-countries.js (window.GEO_COUNTRIES, only with sc.borders), globe-geo.js (window.Globe.geometry), hexgrid.js (window.Hex: neighbours, distance), loaded first.
*/
(function () {
  "use strict";
  const DEG = Math.PI / 180;
  const vec = (lon, lat) => [Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  // Is the point inside the outline (ray casting)? Outlines may run past 180 degrees, so try the point a turn round too.
  function inside1(x, y, poly) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }
  const inside = (lon, lat, poly) => inside1(lon, lat, poly) || inside1(lon + 360, lat, poly) || inside1(lon - 360, lat, poly);

  function make(sc) {
    const n = sc.globe || 10, G = window.Globe.geometry(n), H = window.Hex;
    const list = G.c.map((c, i) => ({ q: i, r: 0, gn: n, gi: i, key: "g" + i, land: false, terrain: "plain", owner: 0, city: false, army: 0,
      cut: 0, supplied: false, hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false,
      lon: Math.atan2(c[0], c[2]) / DEG, lat: Math.asin(Math.max(-1, Math.min(1, c[1]))) / DEG }));
    const map = { radius: Math.round(n * 1.9), globe: n, kind: sc.name, scenario: sc.id, tiles: new Map(list.map((t) => [t.key, t])), list };
    const nb = (t) => H.neighbours(map, t), C = (t) => G.c[t.gi], pent = (t) => G.pent[t.gi];
    const nearest = (v, ok) => { let best = null, bd = -2; for (const t of list) { if (!ok(t)) continue; const d = dot(C(t), v); if (d > bd) { bd = d; best = t; } } return best; };
    const hash = (i) => { let x = (i + 1) * 2654435761 % 4294967296; x ^= x >>> 13; x = x * 1274126177 % 4294967296; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

    // Land, as true to the real map as hexes allow: each hex is tested at its middle and 12 points around it; it is land
    // when at least 40% of them are on land (and not in a big lake). Land smaller than a hex still gets one whole hex,
    // and land that is joined in reality but split by the hexes (a thin neck like Panama) is joined by the fewest hexes.
    const toLL = (v) => [Math.atan2(v[0], v[2]) / DEG, Math.asin(Math.max(-1, Math.min(1, v[1]))) / DEG];
    const boxOf = (p) => { let a = 999, b = -999, c = 999, d = -999; for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return [a, b, c, d]; };
    const lands = sc.land.map((p) => ({ p, box: boxOf(p), hits: new Map() })), lakes = (sc.lakes || []).map((p) => ({ p, box: boxOf(p) }));
    const inBox = (o, lon, lat) => lat >= o.box[2] && lat <= o.box[3] && ((lon >= o.box[0] && lon <= o.box[1]) || (lon + 360 >= o.box[0] && lon + 360 <= o.box[1]) || (lon - 360 >= o.box[0] && lon - 360 <= o.box[1]));
    for (const t of list) {
      const c = C(t), pts = [c];
      for (const k of G.corners[t.gi]) for (const f of [0.35, 0.75]) pts.push(norm([0, 1, 2].map((j) => c[j] + (k[j] - c[j]) * f)));
      let on = 0;
      for (const v of pts) {
        const [lon, lat] = toLL(v);
        if (lakes.some((o) => inBox(o, lon, lat) && inside(lon, lat, o.p))) continue;
        const o = lands.find((x) => inBox(x, lon, lat) && inside(lon, lat, x.p));
        if (o) { on++; o.hits.set(t, (o.hits.get(t) || 0) + 1); }
      }
      t.land = on >= 0.4 * pts.length;
    }
    for (const o of lands) {
      const mine = [...o.hits.keys()].filter((t) => t.land);
      if (!mine.length) {                                    // smaller than a hex: the hex that holds most of it becomes land
        let best = null, bn = 0;
        for (const [t, k] of o.hits) if (k > bn) { bn = k; best = t; }
        if (!best) best = nearest(norm(o.p.reduce((s, [lon, lat]) => { const v = vec(lon, lat); return [s[0] + v[0], s[1] + v[1], s[2] + v[2]]; }, [0, 0, 0])), () => true);
        if (best) best.land = true;
        continue;
      }
      // Join this landmass's pieces: from the piece holding the first hex, the shortest way to each other piece.
      const own = new Set(mine);
      for (let guard = 0; guard < 40; guard++) {
        const start = mine[0], seenP = new Set([start]), todo = [start];
        while (todo.length) { const t = todo.pop(); for (const x of nb(t)) if (x.land && own.has(x) && !seenP.has(x)) { seenP.add(x); todo.push(x); } }
        if (seenP.size >= own.size) break;
        const prev = new Map(), q = [...seenP]; let goal = null;
        for (const t of q) prev.set(t, null);
        for (let i = 0; i < q.length && !goal; i++) for (const x of nb(q[i])) {
          if (prev.has(x)) continue; prev.set(x, q[i]);
          if (own.has(x) && x.land && !seenP.has(x)) { goal = x; break; }
          q.push(x);
        }
        if (!goal) break;
        for (let t = prev.get(goal); t && !seenP.has(t); t = prev.get(t)) { t.land = true; own.add(t); mine.push(t); }
      }
    }
    for (const t of list) if (t.land && pent(t)) t.terrain = "hill";       // a pentagon on land is a hill (never a city)
    // Only if a scenario asks for more land than the real map: grow the coasts a ring at a time to that share.
    const want = sc.grow ? Math.round(list.length * sc.grow) : 0;
    for (let ring = 0; ring < 8 && list.filter((t) => t.land).length < want; ring++) {
      const edge = list.filter((t) => !t.land && nb(t).some((x) => x.land));
      const room = want - list.filter((t) => t.land).length;
      edge.sort((a, b) => hash(a.gi) - hash(b.gi)).slice(0, room).forEach((t) => { t.land = true; });
    }

    // Regions: every land hex goes to its nearest region city.
    const R = sc.regions.map(([name, city, lon, lat, seat, capital]) => ({ name, city, v: vec(lon, lat), seat: seat || 0, capital: !!capital, tiles: [] }));
    for (const t of list) if (t.land) { let bi = 0, bd = -2; R.forEach((r, i) => { const d = dot(C(t), r.v); if (d > bd) { bd = d; bi = i; } }); t.region = bi; R[bi].tiles.push(t); }

    // Countries (for the white border lines, if the scenario asks): each land hex gets the country covering most of
    // its test points; hexes with none take their neighbours' country; small countries are merged (below).
    if (sc.borders && window.GEO_COUNTRIES) {
      const CS = window.GEO_COUNTRIES.map(([name, rings]) => ({ name, rings, boxes: rings.map(boxOf) }));
      map.countries = CS.map((c) => c.name);
      for (const t of list) {
        if (!t.land) continue;
        const c = C(t), pts = [c], count = new Map();
        for (const k of G.corners[t.gi]) for (const f of [0.35, 0.75]) pts.push(norm([0, 1, 2].map((j) => c[j] + (k[j] - c[j]) * f)));
        for (const v of pts) {
          const [lon, lat] = toLL(v);
          const ci = CS.findIndex((x) => x.rings.some((r, i) => inBox({ box: x.boxes[i] }, lon, lat) && inside(lon, lat, r)));
          if (ci >= 0) count.set(ci, (count.get(ci) || 0) + (v === c ? 2 : 1));     // the middle counts double
        }
        let best = -1, bn = 0; for (const [ci, k] of count) if (k > bn) { bn = k; best = ci; }
        t.country = best >= 0 ? best : null;
      }
      const majority = (t) => { const k = new Map(); for (const x of nb(t)) if (x.land && x.country != null && x.country !== t.country) k.set(x.country, (k.get(x.country) || 0) + 1); let b = null, bn = 0; for (const [ci, v] of k) if (v > bn) { bn = v; b = ci; } return b; };
      for (let pass = 0; pass < 6; pass++) for (const t of list) if (t.land && t.country == null) { const m = majority(t); if (m != null) t.country = m; }
      // Only the major countries keep their borders: a country under sc.borderMin hexes (default 5) joins the bigger
      // country next to it, smallest first, until every country left is big enough or has no land neighbour.
      const MIN = sc.borderMin || 5;
      for (let pass = 0; pass < 12; pass++) {
        const size = new Map(); for (const t of list) if (t.land && t.country != null) size.set(t.country, (size.get(t.country) || 0) + 1);
        const small = [...size].filter(([, k]) => k < MIN).sort((a, b) => a[1] - b[1]);
        let moved = 0;
        for (const [ci] of small) for (const t of list) if (t.land && t.country === ci) {
          const k = new Map(); for (const x of nb(t)) if (x.land && x.country != null && x.country !== ci) k.set(x.country, (k.get(x.country) || 0) + (size.get(x.country) || 0));
          let b = null, bn = 0; for (const [c2, v] of k) if (v > bn) { bn = v; b = c2; }
          if (b != null) { t.country = b; moved++; }
        }
        if (!moved) break;
      }
    }

    // Cities: capitals first, each on the free land hex nearest its real place, never beside another city or on a pentagon.
    const order = R.map((r, i) => i).sort((a, b) => (R[b].capital - R[a].capital) || (!!R[b].seat - !!R[a].seat));
    for (const i of order) {
      const r = R[i];
      const t = nearest(r.v, (x) => x.land && !pent(x) && !x.city && nb(x).every((y) => !y.city));
      if (!t) continue;
      t.city = true; t.name = r.city; t.terrain = "plain"; t.home = r.capital;
      if (r.capital) for (const x of nb(t)) if (x.land && !pent(x)) x.terrain = "plain";
      if (r.seat) { t.owner = r.seat; for (const x of nb(t)) if (x.land && !x.city && !x.owner) x.owner = r.seat; }
      r.at = t;
    }

    // Mountain ranges: a hill on the land hex nearest each step along each range (not cities or beside a capital).
    const nearCapital = (t) => R.some((r) => r.capital && r.at && H.distance(r.at, t) <= 1);
    for (const line of sc.hills || []) {
      for (let k = 0; k + 1 < line.length; k++) {
        const a = vec(...line[k]), b = vec(...line[k + 1]), steps = Math.max(1, Math.ceil(Math.acos(Math.min(1, dot(a, b))) / (4 * DEG)));
        for (let s = 0; s <= steps; s++) {
          const v = norm([0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * s / steps));
          const t = nearest(v, (x) => x.land);
          if (t && !t.city && !nearCapital(t) && dot(C(t), v) > Math.cos(5 * DEG)) t.terrain = "hill";
        }
      }
    }
    // Forest belts by latitude (northern woods, the tropics), a share of the plain land there.
    for (const t of list) {
      if (!t.land || t.city || t.terrain !== "plain" || nearCapital(t)) continue;
      const belt = (sc.forests || []).find(([lo, hi]) => (t.lat >= lo && t.lat <= hi) || (lo >= 0 && -t.lat >= lo && -t.lat <= hi));   // a belt from 0 up counts on both sides of the equator
      if (belt && hash(t.gi * 7 + 3) < belt[2]) t.terrain = "forest";
    }
    // A farm beside each capital.
    for (const t of list) {
      if (!t.home) continue;
      const f = nb(t).find((x) => x.land && !x.city && x.terrain === "plain" && !x.building);
      if (f) { f.building = "farm"; f.ready = true; }
    }

    // Labels: each region's name at the hex nearest its middle; continent names large.
    map.labels = [];
    for (const r of R) {
      if (!r.tiles.length) continue;
      const mid = norm(r.tiles.reduce((s, t) => [s[0] + C(t)[0], s[1] + C(t)[1], s[2] + C(t)[2]], [0, 0, 0]));
      const t = nearest(mid, (x) => x.region === R.indexOf(r)) || r.tiles[0];
      map.labels.push({ name: r.name, seat: r.seat, big: false, key: t.key });
    }
    for (const [name, lon, lat] of sc.continents || []) { const t = nearest(vec(lon, lat), () => true); if (t) map.labels.push({ name, seat: 0, big: true, key: t.key }); }

    // Water bodies, and which bodies each land hex touches (as globemap.js does).
    let bodies = 0;
    for (const s of list) {
      if (s.land || s.body >= 0) continue;
      const id = bodies++, todo = [s]; s.body = id;
      while (todo.length) { const t = todo.pop(); for (const x of nb(t)) if (!x.land && x.body < 0) { x.body = id; todo.push(x); } }
    }
    for (const t of list) {
      if (!t.land) { t.owner = 0; t.terrain = "plain"; t.shore = []; continue; }
      t.shore = [...new Set(nb(t).filter((x) => !x.land).map((x) => x.body))];
    }
    return map;
  }

  window.GlobeScenario = { make };
})();
