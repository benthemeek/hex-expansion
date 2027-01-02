/*
MODULE: hexgrid.js
ROLE: Library (used by fog.js, rules.js, ai.js and game.js on index.html)
PURPOSE: Hex-map maths and map making: axial coordinates, neighbours, distance, pixel positions, water bodies and coasts, and a seeded random map (hex-shaped, with four-way symmetry so every seat gets the same ground) with lakes and islands or an inland sea, landmarks (hills, forests, fort ruins), starting farms, each seat's home cities and starting land, and wild cities.
INPUT: Hex.makeMap(seed, {radius, cities, wild}); seed is a whole number (same seed = same map); cities = home cities per seat; wild = wild cities per quarter of the map.
INPUT (map making): makeMap(seed, {radius (or wide: [half width, half height] for a square block of hexes), cities, wild, globe, seats, layout, custom}); custom = New game > Map options {water, hills, forests (shares of the map), homes, wild, ruins, farms} or null. A custom map that cannot fit is made again with the usual water, then fewer home cities, then as a usual map.
OUTPUT: window.Hex = {area({radius} or {wide}) -> the hexes a flat map covers, key, neighbours, distance, toPixel, rng, makeMap, homeCluster, coastBodies, harbourBodies}. A map is {radius, globe (ball size, Globe shape only: see globemap.js), kind ("Lakes and islands"|"Inland sea"), tiles: Map key->tile, list: [tile]}; tile = {q, r, key, land, terrain ("plain"|"hill"|"forest"|"ruins"), owner (0 none, 1-4 the seats Blue/Red/Orange/Purple; rules.js gives the rest to the wild, 5), city, army (0/1), cut, supplied, hits, fresh (0, or turns a new landing may survive), body (water: its body id), shore (land: ids of water bodies it touches), building (null|"farm"|"barracks"|"harbour"|"tower"), ready, home (true for each seat's gold capital)}. Cities with owner 0 are the wild cities. coastBodies(map, p) = harbourBodies(map, p) = Set of water-body ids p's working harbours touch (the rules no longer use it to cross water: attacks from the water need a supplied sea lane, see ships.js).
DEPENDENCIES: none (plain browser JavaScript).

*/
(function () {
  "use strict";
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const key = (q, r) => q + "," + r;

  // On a globe (tiles with gn, gi) distances and neighbours come from the ball's shape (globe-geo.js).
  function distance(a, b) {
    if (a.gn && b.gn !== undefined) return window.Globe.geometry(a.gn).dist(a.gi, b.gi);
    const dq = a.q - b.q, dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  function neighbours(map, t) {
    if (t.gn) return window.Globe.geometry(t.gn).nb[t.gi].map((i) => map.list[i]);
    const out = [];
    for (const [dq, dr] of DIRS) {
      const n = map.tiles.get(key(t.q + dq, t.r + dr));
      if (n) out.push(n);
    }
    return out;
  }

  // Pointy-top hexes: centre of a tile in pixels for a given hex size (centre-to-corner).
  function toPixel(t, size) {
    return { x: size * Math.sqrt(3) * (t.q + t.r / 2), y: size * 1.5 * t.r };
  }

  // Small seeded random-number generator (mulberry32): returns numbers 0..1.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Water bodies p's working harbours touch: the only way to cross water (cities on the shore can't).
  function harbourBodies(map, p) {
    const out = new Set();
    for (const t of map.list) if (t.owner === p && t.building === "harbour" && t.ready) for (const b of t.shore) out.add(b);
    return out;
  }
  const coastBodies = harbourBodies;   // kept under the old name: what p can cross

  // A side's home cities, close together: a capital and n-1 more 3 to 4 steps from it (3 apart from each other), each joined
  // to the capital by a short land path that the side will own. o = {nb, dist, rand, n, pool: candidate city hexes,
  // walk(t): may the path cross t, capital (optional, fixed), ok(c) (optional extra check)}. Returns {cities, path} or null.
  function homeCluster(o) {
    const pick = (a) => a[Math.floor(o.rand() * a.length)], ok = o.ok || (() => true);
    const route = (a, b) => {                       // shortest land route a -> b (at most 5 steps), as the hexes between
      const prev = new Map([[a.key, null]]), todo = [a];
      while (todo.length) {
        const t = todo.shift();
        if (t === b) { const out = []; for (let x = prev.get(b.key); x && x !== a; x = prev.get(x.key)) out.push(x); return out; }
        if (o.dist(a, t) >= 5) continue;
        for (const x of o.nb(t)) if (!prev.has(x.key) && x.land && (x === b || (!x.city && o.walk(x)))) { prev.set(x.key, t); todo.push(x); }
      }
      return null;
    };
    const caps = o.capital ? [o.capital] : o.pool.filter(ok);
    for (let tries = 0; tries < (o.capital ? 1 : 300) && caps.length; tries++) {
      const cap = o.capital || pick(caps), got = [cap], path = [];
      const near = o.pool.filter((c) => c !== cap && ok(c) && o.dist(cap, c) >= 3 && o.dist(cap, c) <= 4);
      for (let k = 0; k < 60 && got.length < o.n && near.length; k++) {
        const c = pick(near);
        if (!got.every((g) => o.dist(g, c) >= 3)) continue;
        const r = route(cap, c);
        if (r) { got.push(c); path.push(...r); }
      }
      if (got.length >= o.n) return { cities: got, path };
    }
    return null;
  }

  // The ground a flat map covers: a hexagon (radius), or a square block of hexes (wide: [half its width, half its height]), the
  // same left-right and top-bottom. {spots: [[q, r]], radius (size hint), tall (rows from the middle to the top), edge(t): steps to the rim}.
  function area(o) {
    const spots = [], wide = o.wide, R = wide ? Math.max(...wide) : o.radius, tall = wide ? wide[1] : R;
    if (wide) for (let r = -tall; r <= tall; r++) { for (let q = Math.ceil(-wide[0] - r / 2); q + r / 2 <= wide[0]; q++) spots.push([q, r]); }
    else for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) spots.push([q, r]);
    return { spots, radius: R, tall, edge: (t) => (wide ? Math.floor(Math.min(wide[0] - Math.abs(t.q + t.r / 2), tall - Math.abs(t.r))) : R - distance(t, { q: 0, r: 0 })) };
  }

  function makeMap(seed, opts) {
    let m = makeOne(seed, opts);
    if (m || !opts.custom) return m;
    // A custom map that doesn't fit: try the usual water, then one home city fewer at a time, and at last the usual map.
    let o = Object.assign({}, opts, { custom: Object.assign({}, opts.custom, { water: null }) });
    m = makeOne(seed, o);
    while (!m && o.cities > 1) { o = Object.assign({}, o, { cities: o.cities - 1 }); m = makeOne(seed, o); }
    return m || makeOne(seed, Object.assign({}, opts, { custom: null }));
  }
  function makeOne(seed, opts) {
    if (opts.globe) return window.GlobeMap.make(seed, opts);      // the Globe map shape (globemap.js)
    if (opts.layout === "random" && window.RandomMap) return window.RandomMap.make(seed, opts);   // random quarters, no symmetry (randommap.js)
    const rand = rng(seed);
    const lakes = rand() < 0.5;                     // map type is chosen once, so failed tries don't favour one type
    for (let attempt = 0; attempt < 60; attempt++) {
      const map = buildMap(rand, opts, lakes);
      if (map) return map;
    }
    if (opts.custom && opts.custom.water != null) return makeOne(seed, Object.assign({}, opts, { custom: Object.assign({}, opts.custom, { water: null }) }));   // custom water left no room: usual water, all the cities
    return buildMap(rand, Object.assign({}, opts, { wild: 0, cities: Math.max(2, opts.cities - 1) }), false);
  }

  // The map has four-way symmetry: the top-left quarter is made, then copied to the other three
  // (turned half a circle, mirrored left-right, mirrored top-bottom). Seat i+1 starts in copy i:
  // Blue top-left, Red bottom-right, Orange top-right, Purple bottom-left.
  function buildMap(rand, opts, lakesMap) {
    const area0 = area(opts), R = area0.radius;
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const tiles = new Map(), list = [];
    for (const [q, r] of area0.spots) {
      const t = { q, r, key: key(q, r), land: true, terrain: "plain", owner: 0, city: false, army: 0,
        cut: 0, supplied: false, hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false };
      tiles.set(t.key, t);
      list.push(t);
    }
    const map = { radius: R, rect: !!opts.wide, tiles, list, kind: "" };
    const images = (t) => [t, tiles.get(key(-t.q, -t.r)), tiles.get(key(-t.q - t.r, t.r)), tiles.get(key(t.q + t.r, -t.r))];
    const all = (t, f) => { for (const x of new Set(images(t))) f(x); };
    const xOf = (t) => t.q + t.r / 2;                // left (-) to right (+)
    const quarter = (t) => xOf(t) < 0 && t.r < 0;    // the top-left quarter, copied to the others
    const keep = new Set();                           // island hexes that must stay land
    const islandCities = [];

    function lake(len) {
      let t = pick(list);
      for (let s = 0; s < len; s++) {
        if (!keep.has(t.key)) all(t, (x) => { x.land = false; });
        t = pick(neighbours(map, t));
      }
    }

    const scale = opts.wide ? Math.sqrt(list.length / 271) : R / 9;
    const C = opts.custom || {};                      // custom map (New game > Map options): {water, hills, forests (shares of the map), ruins, farms, waterStyle}
    const styled = window.WaterStyles && C.waterStyle && C.waterStyle !== "mixed";
    if (styled) {
      // A water style (waterstyles.js): lakes, rivers or seas, shaped in the top-left quarter and copied to the others.
      map.kind = { lakes: "Lakes", rivers: "Rivers", seas: "Seas and islands" }[C.waterStyle];
      const centre0 = { q: 0, r: 0 }, inQ = list.filter(quarter);
      window.WaterStyles.shape(C.waterStyle, {
        list, rand, nb: (t) => neighbours(map, t), zone: quarter, keep: (t) => keep.has(t.key),
        set: (t, v) => all(t, (x) => { x.land = v; }), edgeDist: area0.edge, ringWidth: R >= 18 ? 2 : 1,
        target: Math.round(inQ.length * (C.water != null ? C.water : window.WaterStyles.share(C.waterStyle))),
        riverEnds: () => { const s = inQ.filter((t) => area0.edge(t) <= 1); return s.length ? [pick(s), (t) => distance(t, centre0)] : null; },
        wipe: () => true, homeSeeds: () => { const s = inQ.filter((t) => xOf(t) <= -4 && t.r <= -3 && area0.edge(t) >= 3); return s.length ? [pick(s)] : []; },
      });
    } else if (lakesMap) {
      // Lakes and islands: several large lakes, and an island with an empty city in each quarter.
      map.kind = "Lakes and islands";
      const lakes = C.water != null ? 0 : Math.round((3 + Math.floor(rand() * 3)) * scale);   // custom water: lakes are added below instead
      for (let i = 0; i < lakes; i++) lake(Math.round((3 + Math.floor(rand() * 6)) * scale));
      const spots = list.filter((t) => quarter(t) && xOf(t) <= -3 && t.r <= -3 && area0.edge(t) >= 3);
      if (!spots.length) return null;
      const c = pick(spots);
      for (const t of list.filter((x) => distance(x, c) <= 2)) all(t, (x) => { x.land = false; });
      for (const t of [c].concat(neighbours(map, c).slice(0, 2))) all(t, (x) => { x.land = true; keep.add(x.key); });
      islandCities.push(c);
    } else {
      // Inland sea: water down the middle, land bridges at the top and bottom, small islands in it.
      map.kind = "Inland sea";
      for (const t of list) if (Math.abs(xOf(t)) <= 2 && Math.abs(t.r) <= area0.tall - 3) t.land = false;
      const lakes = C.water != null ? 0 : Math.round((1 + Math.floor(rand() * 3)) * scale);
      for (let i = 0; i < lakes; i++) lake(Math.round((2 + Math.floor(rand() * 4)) * scale));
      const spots = list.filter((t) => xOf(t) === -1 && t.r <= -2 && t.r >= -(area0.tall - 5));
      if (!spots.length) return null;
      const c = pick(spots);
      for (const t of [c].concat(neighbours(map, c).filter((n) => xOf(n) < 0 && n.r < 0).slice(0, 1))) all(t, (x) => { x.land = true; keep.add(x.key); });
      islandCities.push(c);
    }

    // Custom water: more lakes (copied to every quarter) until the map has its share of water.
    if (C.water != null && !styled) for (let i = 0; i < 400 && list.filter((t) => !t.land).length < C.water * list.length; i++) lake(Math.round((3 + Math.floor(rand() * 6)) * scale));

    // Tiny specks of land (under 3 hexes, not planned islands) become water.
    const seenLand = new Set();
    for (const s of list) {
      if (!s.land || seenLand.has(s.key)) continue;
      const part = [s], todo = [s];
      seenLand.add(s.key);
      while (todo.length) {
        const t = todo.pop();
        for (const n of neighbours(map, t)) if (n.land && !seenLand.has(n.key)) { seenLand.add(n.key); part.push(n); todo.push(n); }
      }
      if (part.length < 3 && !part.some((t) => keep.has(t.key))) for (const t of part) t.land = false;
    }

    // Number the water bodies and note which bodies each land hex touches.
    let bodies = 0;
    for (const s of list) {
      if (s.land || s.body >= 0) continue;
      const id = bodies++, todo = [s];
      s.body = id;
      while (todo.length) {
        const t = todo.pop();
        for (const n of neighbours(map, t)) if (!n.land && n.body < 0) { n.body = id; todo.push(n); }
      }
    }
    for (const t of list) {
      if (t.land) t.shore = [...new Set(neighbours(map, t).filter((n) => !n.land).map((n) => n.body))];
    }

    // Place `count` cities from `pool`, at least `minD` apart from each other and from `others` (and all their copies).
    function place(pool, count, minD, others) {
      const got = [];
      for (let tries = 0; tries < 800 && got.length < count && pool.length; tries++) {
        const c = pick(pool);
        const near = got.concat(others).flatMap(images);
        if (near.every((o) => distance(o, c) >= minD) && images(c).slice(1).every((o) => distance(o, c) >= minD)) got.push(c);
      }
      return got;
    }

    // Home cities in the top-left quarter, close together and joined by the side's own land (homeCluster), copied to each
    // seat. The first is each seat's gold capital.
    const homeSpots = list.filter((t) => t.land && !keep.has(t.key) && quarter(t) && xOf(t) <= -3 && t.r <= -2);
    const cl = homeCluster({ nb: (t) => neighbours(map, t), dist: distance, rand, n: opts.cities, pool: homeSpots,
      walk: (t) => quarter(t) && !keep.has(t.key), ok: (c) => islandCities.every((o) => distance(o, c) >= 4) });
    if (!cl) return null;
    const homes = cl.cities;
    for (const c of homes) {
      images(c).forEach((x, i) => {
        x.city = true; x.home = c === homes[0]; x.owner = i + 1;
        for (const n of neighbours(map, x)) if (n.land && !n.city) n.owner = i + 1;
      });
    }
    for (const t of cl.path) images(t).forEach((x, i) => { x.owner = i + 1; });

    // Wild cities (owned by the wild side): the islands, the centre if it is land, and more in each quarter.
    const wildSpots = list.filter((t) => t.land && !t.owner && !keep.has(t.key) && quarter(t));
    const want = Math.max(0, (opts.wild || 0) - islandCities.length);
    const extra = place(wildSpots, want, 3, homes.concat(islandCities));
    const wild = islandCities.concat(extra);
    for (const c of wild) all(c, (x) => { x.city = true; });
    const centre = tiles.get(key(0, 0));
    if (centre.land && !centre.owner && neighbours(map, centre).every((n) => !n.city)) { centre.city = true; wild.push(centre); }

    // Landmarks, copied to each quarter: hill clusters (natural fortresses), forest patches (block sight), fort ruins.
    const plainLand = () => list.filter((t) => t.land && !t.city && quarter(t) && t.terrain === "plain");
    function patch(kind, count, maxLen) {
      for (let i = 0; i < count; i++) {
        const spots = plainLand(); if (!spots.length) return;      // nothing plain left (a very wet custom map)
        let t = pick(spots);
        for (let s = 0; s < 1 + Math.floor(rand() * maxLen); s++) {
          if (t.land && !t.city && t.terrain === "plain") all(t, (x) => { x.terrain = kind; });
          t = pick(neighbours(map, t));
        }
      }
    }
    const fillTo = (kind, share, maxLen) => { for (let i = 0; i < 400 && list.filter((t) => t.terrain === kind).length < share * list.length; i++) patch(kind, 1, maxLen); };
    if (C.hills != null) fillTo("hill", C.hills, 3); else patch("hill", Math.round((2 + Math.floor(rand() * 2)) * scale), 3);
    if (C.forests != null) fillTo("forest", C.forests, 4); else patch("forest", Math.round((2 + Math.floor(rand() * 2)) * scale), 4);
    const allHomes = homes.flatMap(images);
    const ruinSpots = list.filter((t) => t.land && !t.city && !t.owner && t.terrain === "plain" && quarter(t)
      && allHomes.every((c) => distance(c, t) >= 3));
    if (C.ruins !== false) {                          // custom maps can leave the fort ruins out
      if (!ruinSpots.length) return null;
      all(pick(ruinSpots), (x) => { x.terrain = "ruins"; });
    }

    // Starting farms (working buildings): one in the fields around each wild city, and around half of the home cities.
    for (const c of C.farms === false ? [] : wild.concat(homes.filter((_, i) => i % 2 === 0))) {   // custom maps can start with no farms
      const fields = list.filter((t) => t.land && !t.city && t.terrain === "plain" && !t.building && distance(t, c) === 2 && (c === centre || quarter(t)));
      if (fields.length) all(pick(fields), (x) => { x.building = "farm"; x.ready = true; });
    }
    return map;
  }

  window.Hex = { area, key, neighbours, distance, toPixel, rng, makeMap, homeCluster, coastBodies, harbourBodies };
})();
