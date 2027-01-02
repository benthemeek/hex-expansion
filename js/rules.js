/*
MODULE: rules.js
ROLE: Library (used by ai.js and game.js on index.html)
PURPOSE: The game rules, with no drawing: new game for 2-4 seats plus the wild (a fifth side that never moves but owns all unclaimed land and the wild cities, and feeds its land through its cities like a player), supply lines (by land from your cities; sea lanes from your coastal cities and working harbours; land next to your supplied ship is supplied by it), income (cities, the gold capital worth more, farms, fort ruins; land earns nothing), new armies each turn (1 per city + land + barracks; unused ones and unspent resources are kept, no limits), taking a hex using up one of your armies beside it, landmarks, what a click on a hex would do (place, pick up, attack with dice, land across water, hit a city, build, place a ship on water, sink an enemy ship, or bomb an enemy hex clear of armies, ships and buildings), doing it, starving landings, cut-off land going to whoever cut it off, starving wild land, routing the defenders of a captured city, handing enclosed open land to whoever surrounds it, knocking out sides with no cities, and spotting the winner (last side standing, or at the turn limit the most cities, then the most land).
INPUT: Rules.newGame(seed, {size: "small"|"medium"|"large"|"giant" (a big flat square), shape: "flat"|"globe" (default flat), fogOff: true (whole map known), fov: true (field of view), seats: {1..4: "human"|"computer"|"off"}, startCities: {seat: n} (that side starts with only n home cities), turnLimit: turns (0 = none)}); Rules.option(game, player, tile, [building kind or "bomb"]); Rules.act(game, player, tile, [building kind or "bomb"]); Rules.endTurn(game); Rules.stats(game, player); Rules.winChance(attack, defence).
OUTPUT: window.Rules = {SETTINGS, ECON (usual cap / resources / armies per city, building and land), econ(g) (this game's numbers: g.rules over ECON), SIZES, NAMES, WILD, isSeat, newGame, updateSupply, stats, attackInfo, winChance, odds (chance to win one roll against a hex or city), cityNeed (a city's defence dice), starvingTo, option, act, endTurn, inner (helpers shared with turns.js)}. A game is {seed, size, seats, turnLimit, (players[seat].supply: armies left to place or spend this turn), order: [seat ids in turn order], out: {seat: true}, map, turn, current, winner (0 none, a seat, or -1 no winner), players: {seat: {bank, gained}}, log: [text], fog, lastRoll ({key, win, a: [attacker dice, highest first], d: [defender dice], pairs: [true when the attacker won that pair], by, vs, city, fell: [{key, p}] armies lost on both sides}, for the action just done), lastBomb ({key, p, army} of the last hex bombed)}. winChance and fightOdds are passed through from dice.js.
DEPENDENCIES: hexgrid.js (window.Hex), fog.js (window.Fog), buildings.js (window.Buildings), ships.js (window.Ships: armies on water), turns.js (window.Turns: turn start, turn end, turn limit) and dice.js (window.Dice: the dice of a fight and their odds), loaded first.

*/
(function () {
  "use strict";
  const H = window.Hex, Fog = window.Fog, B = window.Buildings, S = window.Ships;
  const WILD = 5;
  const SETTINGS = {
    baseIncome: 1,      // resources every turn
    cityIncome: 1,      // +this per city held (land itself earns nothing: it's room for armies)
    homeBonus: 2,       // +this more for a gold capital (one per seat), whoever holds it now
    farmIncome: 1,      // +this per working farm held
    harbourIncome: 1,   // +this per working harbour held (fishing; unlike a farm it adds no army room; not in historical scenarios)
    ruinsIncome: 1,     // +this for held, supplied fort ruins
    shipCost: 2,        // placing a ship on water next to your working harbour or coastal city
    bombCost: 10,       // a bomb: kills one enemy army you can see, anywhere on the map
    capCity: 2,         // army cap: each city supports 2 armies on the map (ships count),
    capFarm: 1,         // each working farm 1,
    capLand: 20,        // and every 20 hexes of land 1
    landPerArmy: 20,    // new armies each turn = 1 per city + supplied land / this + 1 per barracks
    landDefence: 0,     // base defence of supplied land
    terrainDefence: { hill: 1, forest: 1 },   // extra defence of held hills and forests
    takeKeepsArmy: true, // taking a land hex: the army from your supply stands on it (instead of being used up); a city taken costs no army
    downhillDice: 1,    // +1 attack die when a supplied hill you hold touches the target and the target is not a hill
    cityHits: 2,        // a seat's city defends with 2 dice, +1 per defending army, held hill and held fort ruins around it
    moatHits: 1,        // +1 die for a city touching water when attacked from land
    barracksArmies: 1,  // new armies each turn from each working barracks
    cityArmies: 1,      // new armies each turn from each city. They are added to your army supply and unused ones are kept, but the supply plus the armies on the map never go over the army cap;
                        // placing an army or ship takes one from it, picking one up puts it back, taking a hex spends one.
    harbourGrace: 1,    // turns a landing across water may survive unjoined (1 = starves at the end of this turn)
    lateBonus: 8,       // extra starting resources for the last seat to move (earlier seats get a share of it)
  };
  // Map sizes: radius (hexes from centre to edge), home cities per seat, wild cities per quarter of the map.
  const SIZES = {
    small: { name: "Small", radius: 9, globe: 5, cities: 3, wild: 2, turns: 50 },        // turns = the usual turn limit
    medium: { name: "Medium", radius: 13, globe: 7, cities: 3, wild: 3, turns: 75 },    // cities = home cities per side (3 on every size)    // globe = ball size on the Globe shape
    large: { name: "Large", radius: 18, globe: 10, cities: 3, wild: 5, turns: 100 },    // (252 / 492 / 1002 tiles)
    giant: { name: "Gigantic square", wide: [20, 19], radius: 20, globe: 0, cities: 3, wild: 8, turns: 125 },   // flat only: a block 41 hexes wide and 39 rows tall
  };
  const NAMES = { 0: "No-man's land", 1: "Blue", 2: "Red", 3: "Orange", 4: "Purple", 5: "the wild" };
  const NAMES0 = Object.assign({}, NAMES);        // the usual names; a historical scenario renames the sides (France, Britain, ...)
  const isSeat = (o) => o >= 1 && o <= 4;

  function newGame(seed, opts = {}) {
    const sc = opts.scenario && window.Scenarios ? window.Scenarios.get(opts.scenario) : null;   // a historical scenario (scenarios.js)
    Object.assign(NAMES, NAMES0, sc ? sc.sides : {});
    if (sc) opts = Object.assign({}, opts, { size: "large", shape: sc.globe ? "globe" : "flat", layout: "mirror", turnLimit: opts.turnLimit > 0 ? opts.turnLimit : sc.turns });
    const size = SIZES[opts.size] ? opts.size : "medium", Z = SIZES[size];
    const seats = Object.assign({ 1: "human", 2: "computer", 3: "off", 4: "off" }, opts.seats);
    let order = [1, 2, 3, 4].filter((p) => seats[p] && seats[p] !== "off");
    if (order.length < 2) { order = [1, 2]; seats[1] = seats[1] === "off" ? "computer" : seats[1]; seats[2] = seats[2] === "off" ? "computer" : seats[2]; }
    const shape = opts.shape === "globe" && (sc || Z.globe) ? "globe" : "flat";
    const layout = opts.layout === "random" && shape === "flat" ? "random" : "mirror";   // flat maps: mirrored quarters, or random quarters
    const map = sc ? window.Scenarios.makeMap(sc.id)
      : H.makeMap(seed, { radius: Z.radius, wide: Z.wide, globe: shape === "globe" ? Z.globe : 0, seats: order, layout, custom: opts.custom || null,
          cities: opts.custom && opts.custom.homes ? opts.custom.homes : Z.cities,                 // a custom map can change the home cities per side
          wild: opts.custom && opts.custom.wild != null ? opts.custom.wild : Z.wild });             // and the wild cities per quarter
    if (opts.startCities) for (const p of order) if (opts.startCities[p]) fewerCities(map, p, opts.startCities[p]);   // the tutorial: computers start with fewer cities
    // Seats that are off leave their cities to the wild; all unclaimed land is the wild's.
    for (const t of map.list) if (t.land && (!t.owner || !order.includes(t.owner))) t.owner = WILD;
    const g = { seed, size, shape, layout, custom: sc ? null : opts.custom || null, scenario: sc ? sc.id : "", rules: sc ? null : opts.rules || null, fogOff: !!opts.fogOff, fov: !!opts.fov, seats, order, out: {}, map, turn: 1, current: order[0], winner: 0, log: [], players: {}, lastRoll: null,
      startedAt: Date.now(), history: [],   // when the game began (game clock) and each turn's numbers per side (end-of-game charts, Turns.record)
      turnLimit: opts.turnLimit > 0 ? opts.turnLimit : 0 };
    order.forEach((p, i) => { g.players[p] = { bank: Math.round(SETTINGS.lateBonus * i / (order.length - 1)), gained: 0, supply: 0 }; });
    if (sc && sc.start) for (const p of order) if (sc.start[p]) { g.players[p].bank += sc.start[p].bank || 0; g.players[p].supply += sc.start[p].supply || 0; }   // scenario head starts
    updateSupply(g);
    for (const t of map.list) if (t.owner === WILD && !t.supplied) { t.owner = 0; t.cut = 0; }   // wild land no wild city feeds is open land
    enclose(g);
    g.log = [];
    Fog.reset(g);
    startTurn(g, order[0]);
    return g;
  }

  // Leave a side only its first n home cities (the capital is always kept): the others become plain land, and the land that only they held goes to the wild.
  function fewerCities(map, p, n) {
    const mine = map.list.filter((t) => t.city && t.owner === p).sort((a, b) => (b.home ? 1 : 0) - (a.home ? 1 : 0)), keep = mine.slice(0, n), lost = mine.slice(n);
    for (const c of lost) c.city = false;
    if (lost.length) for (const t of map.list) if (t.owner === p && !keep.some((c) => H.distance(c, t) <= 1) && !(keep.length > 1 && keep.every((c) => H.distance(c, t) <= 2))) { t.owner = 0; if (t.building) { t.building = null; t.ready = false; } }
  }

  // A hex is supplied when it joins one of its owner's cities through the owner's own land (the wild too).
  // During a seat's own turn (sea = true), its land on the shore of water its working harbours touch is supplied too.
  function updateSupply(g, sea = true) {
    for (const t of g.map.list) t.supplied = false;
    const todo = g.map.list.filter((t) => t.city && t.owner);
    for (const t of todo) t.supplied = true;
    while (todo.length) {
      const t = todo.pop();
      for (const n of H.neighbours(g.map, t)) {
        if (n.owner !== t.owner || n.supplied) continue;
        // Sea lanes: fed from a city, a working harbour or more lane. A supplied ship (a lane hex with an army)
        // feeds the land next to it, so a landing beside your ship doesn't starve unless the ship is lost or cut off.
        if (!n.land && t.land && !t.city && !(t.building === "harbour" && t.ready)) continue;
        if (n.land && !t.land && !t.army) continue;
        n.supplied = true; todo.push(n);
      }
    }
    // Wild land cut off from every wild city starts starving (it goes to whoever cut it off, a turn later).
    for (const t of g.map.list) if (t.owner === WILD) t.cut = t.supplied ? 0 : Math.max(t.cut, 1);
  }

  // A historical scenario can give a side extra income every turn (scenario.bonus = { seat: amount }).
  function scenarioBonus(g, p) {
    const sc = g.scenario && typeof window !== "undefined" && window.SCENARIOS && window.SCENARIOS[g.scenario];
    return (sc && sc.bonus && sc.bonus[p]) || 0;
  }

  // What each city, building and patch of land gives (army cap, resources, new armies each turn). A game made with
  // "Customize game options" (gameoptions.js) keeps its own numbers in g.rules; the rest use these usual ones.
  const ECON = {
    capCity: SETTINGS.capCity, cityIncome: SETTINGS.cityIncome, cityArmies: SETTINGS.cityArmies,
    capFarm: SETTINGS.capFarm, farmIncome: SETTINGS.farmIncome, farmArmies: 0,
    capBarracks: 0, barracksIncome: 0, barracksArmies: SETTINGS.barracksArmies,
    capHarbour: 0, harbourIncome: SETTINGS.harbourIncome, harbourArmies: 0,
    landEvery: SETTINGS.capLand, capLand: 1, landIncome: 0, landArmies: 1,   // per this many hexes: cap counts all land, armies and resources supplied land
    capBase: 0, baseIncome: SETTINGS.baseIncome, baseArmies: 0,              // every turn whatever you hold (Pendulous: a flat 100 cap, 5 resources, 3 armies)
  };
  const econ = (g) => (g && g.rules ? Object.assign({}, ECON, g.rules) : ECON);

  function stats(g, p) {
    let land = 0, supplied = 0, cities = 0, homes = 0, armies = 0, ruins = 0;
    for (const t of g.map.list) {
      if (t.owner !== p || !t.land) continue;                   // sea lanes aren't land
      land++;
      if (t.supplied) supplied++;
      if (t.city) cities++;
      if (t.city && t.home) homes++;
      if (t.army) armies++;
      if (t.terrain === "ruins" && t.supplied) ruins++;
    }
    armies += S.count(g, p);                                    // ships are armies too
    const farms = B.count(g, p, "farm"), barracks = B.count(g, p, "barracks"), harbours = B.count(g, p, "harbour");
    const E = econ(g), byLand = !g.scenario;                    // historical scenarios: land gives no armies (vast Russia would swamp everyone)
    const per = Math.max(1, E.landEvery), landSteps = byLand ? Math.floor(supplied / per) : 0;
    const income = E.baseIncome + cities * E.cityIncome + homes * SETTINGS.homeBonus
      + farms * E.farmIncome + barracks * E.barracksIncome + (g.scenario ? 0 : harbours * E.harbourIncome) + ruins * SETTINGS.ruinsIncome
      + landSteps * E.landIncome
      + (cities ? scenarioBonus(g, p) : 0);                     // historical scenarios: a squeezed side's extra income each turn (allies' money)
    const armyIncome = E.baseArmies + cities * E.cityArmies + farms * E.farmArmies + barracks * E.barracksArmies + harbours * E.harbourArmies + landSteps * E.landArmies;
    const cap = E.capBase + cities * E.capCity + farms * E.capFarm + barracks * E.capBarracks + harbours * E.capHarbour + (byLand ? Math.floor(land / per) * E.capLand : 0);
    return { land, supplied, cities, homes, armies, farms, barracks, harbours, ruins, income, armyIncome, cap };
  }

  function say(g, text) {
    g.log.unshift(text);
    if (g.log.length > 40) g.log.pop();
  }

  const plural = (n, word) => `${n} ${n === 1 ? word : word.endsWith("x") ? word + "es" : word.endsWith("y") ? word.slice(0, -1) + "ies" : word + "s"}`;

  // Split hexes into touching groups; for each, the other owners whose land borders it.
  function patches(g, tiles) {
    const inSet = new Set(tiles.map((t) => t.key)), seen = new Set(), out = [];
    for (const s of tiles) {
      if (seen.has(s.key)) continue;
      const part = [s], todo = [s], border = new Set();
      seen.add(s.key);
      while (todo.length) {
        const t = todo.pop();
        for (const n of H.neighbours(g.map, t)) {
          if (inSet.has(n.key)) { if (!seen.has(n.key)) { seen.add(n.key); part.push(n); todo.push(n); } }
          else if (n.land && n.owner && n.owner !== s.owner) border.add(n.owner);
        }
      }
      out.push({ part, border });
    }
    return out;
  }

  function give(t, p) {
    t.owner = p; t.army = 0; t.cut = 0; t.fresh = 0; t.hits = 0;
    if (t.building) t.ready = t.building === "harbour";   // a captured building works for its new owner from their next turn (a harbour at once)
  }

  // Lost hexes go to whoever cut them off: the one other side bordering them, or no-man's land if several do.
  function handOver(g, tiles) {
    const got = {};
    for (const { part, border } of patches(g, tiles)) {
      const to = border.size === 1 ? [...border][0] : 0;
      for (const t of part) give(t, to);
      got[to] = (got[to] || 0) + part.length;
    }
    return got;
  }
  const gotText = (got) => Object.keys(got).map((o) => `${got[o]} to ${NAMES[o]}`).join(", ");

  // Starving wild land: key -> the seat that will get it (0 = several seats border it: it becomes no-man's land).
  function starvingTo(g) {
    const out = new Map();
    const tiles = g.map.list.filter((t) => t.owner === WILD && t.cut);
    for (const { part, border } of patches(g, tiles)) {
      const seats = [...border].filter(isSeat);
      for (const t of part) out.set(t.key, seats.length === 1 ? seats[0] : 0);
    }
    return out;
  }

  // Turn start, turn end and the turn limit are in turns.js.
  const startTurn = (g, p) => window.Turns.startTurn(g, p), endTurn = (g) => window.Turns.endTurn(g);

  // Open (no-man's) land that only one seat's land closes in (water and the map edge count as closed) becomes that seat's.
  function enclose(g) {
    const seen = new Set();
    const free = (t) => t.land && !t.owner && !t.city;
    for (const s0 of g.map.list) {
      if (seen.has(s0.key) || !free(s0)) continue;
      const patch = [s0], todo = [s0], border = new Set();
      seen.add(s0.key);
      while (todo.length) {
        const t = todo.pop();
        for (const n of H.neighbours(g.map, t)) {
          if (!n.land) continue;
          if (free(n)) { if (!seen.has(n.key)) { seen.add(n.key); patch.push(n); todo.push(n); } }
          else border.add(n.owner || -1);       // -1: an empty city keeps the patch open
        }
      }
      if (border.size === 1) {
        const p = [...border][0];
        if (isSeat(p)) {
          for (const t of patch) give(t, p);
          say(g, `${NAMES[p]} enclosed ${plural(patch.length, "hex")} of open land.`);
        }
      }
    }
  }

  // Seats with no cities left are out: their land goes to whoever borders it. The last seat standing wins.
  function checkOut(g) {
    for (const q of g.order) {
      if (g.out[q] || stats(g, q).cities > 0) continue;
      g.out[q] = true;
      S.clear(g, q);
      const land = g.map.list.filter((t) => t.owner === q);
      say(g, `${NAMES[q]} is out of the game!` + (land.length ? ` Its land: ${gotText(handOver(g, land))}.` : ""));
      updateSupply(g);
    }
    const alive = g.order.filter((q) => !g.out[q]);
    if (!g.winner && alive.length === 1) { g.winner = alive[0]; say(g, `${NAMES[g.winner]} wins!`); }
  }

  // Defence dice of city t, and why: 1 for a wild or empty city, else cityHits + the owner's supplied armies around it
  // + hills the owner holds around it + fort ruins the owner holds next to it + the moat (city touches water, attack from land).
  function cityNeedParts(g, t, fromSea) {
    if (!isSeat(t.owner)) return { need: 1, parts: [] };
    const ns = H.neighbours(g.map, t);
    const armies = ns.filter((n) => (n.owner === t.owner && n.supplied && n.army) || S.mine(n, t.owner)).length;
    const hills = ns.filter((n) => n.land && n.terrain === "hill" && n.owner === t.owner && n.supplied).length;   // only hills the city's owner holds
    const ruins = ns.filter((n) => n.terrain === "ruins" && n.owner === t.owner && n.supplied).length;
    const moat = t.shore.length && !fromSea ? SETTINGS.moatHits : 0;
    const parts = [`${SETTINGS.cityHits} city`];
    if (armies) parts.push(plural(armies, "defending army"));
    if (hills) parts.push(plural(hills, "held hill"));
    if (ruins) parts.push("fort ruins");
    if (moat) parts.push("moat");
    return { need: SETTINGS.cityHits + armies + hills + ruins + moat, parts };
  }
  const cityNeed = (g, t, fromSea) => cityNeedParts(g, t, fromSea).need;

  // Dice (two-pair fights and their odds) are in dice.js.
  const { fight, fightOdds, winChance } = window.Dice;

  // Seat p's chance to win one roll against hex t (land or city), or null if p can't attack it now.
  function odds(g, p, t) {
    const a = attackInfo(g, p, t);
    if (!a) return null;
    if (!t.city) return a.chance;
    if (isSeat(t.owner) && !a.attackers.length) return null;   // an enemy city needs one of your armies beside it
    return winChance(a.attack, cityNeed(g, t, a.bySea));
  }

  // Attack sums for seat p against hex t, or null if p cannot reach it.
  // Reach: next to p's supplied land, or across water from one of p's working harbours (bySea).
  // Attack = 1 + p's supplied armies touching t (+1 attacking downhill from a hill p holds). Defence = army on t; plus, if t is held and supplied,
  // landDefence + hill/forest + the owner's supplied armies touching t.
  function attackInfo(g, p, t) {
    if (!t.land || t.owner === p) return null;
    const ns = H.neighbours(g.map, t);
    const byLand = ns.some((n) => n.land && n.owner === p && n.supplied);
    // From the water only along a supply line: your ship next to the hex, its lane joined to your harbour or coastal city.
    const bySea = !byLand && ns.some((n) => S.mine(n, p) && n.supplied);     // armies unload only from a ship whose lane is supplied
    if (!byLand && !bySea) return null;
    const attackers = ns.filter((n) => n.owner === p && n.supplied && n.army);      // armies and supplied ships
    const helpers = t.owner && t.supplied ? ns.filter((n) => (n.owner === t.owner && n.supplied && n.army) || S.mine(n, t.owner)) : [];
    let defence = t.army + (t.building === "tower" && t.ready && isSeat(t.owner) ? 1 : 0);    // a working tower defends like an army
    if (t.owner && t.supplied) defence += SETTINGS.landDefence + (SETTINGS.terrainDefence[t.terrain] || 0) + helpers.length;
    // Attacking downhill: +1 die if a supplied hill you hold touches the target and the target is not a hill itself.
    const downhill = t.terrain !== "hill" && ns.some((n) => n.land && n.terrain === "hill" && n.owner === p && n.supplied);
    const attack = 1 + attackers.length + (downhill ? SETTINGS.downhillDice : 0);
    return { attack, defence, chance: winChance(attack, defence), ok: true, attackers, helpers, bySea, downhill };
  }

  const TERRAIN = { hill: " (hill: +1 defence)", forest: " (forest: +1 defence, blocks sight)", ruins: " (fort ruins: +1 hit for cities beside it)", plain: "" };
  const about = (t) => TERRAIN[t.terrain] + (t.building ? ` [${B.TYPES[t.building].name}${t.ready ? (t.building === "tower" ? ": +1 defence" : "") : ", not working yet"}]` : "");
  // What taking hex t costs on top of the roll's 1 resource: one army on land beside it, or 1 more resource from a ship.
  // Taking a hex costs 1 resource and 1 army from your army supply (new armies are added each turn).
  const TAKE = { text: "1 + 1 army from your supply", label: "−1 −⚔" };
  const keeps = () => SETTINGS.takeKeepsArmy;
  const TAKE_TEXT = () => keeps() ? "1 + 1 army from your supply, which then stands on the hex" : TAKE.text;
  const CITY_TEXT = () => keeps() ? "1 (no army used: armies can't stand on cities)" : TAKE.text;
  const pct = (c) => `${Math.round(c * 100)}%` + (c < 0.5 ? ` (about 1 in ${Math.min(9, Math.round(1 / Math.max(c, 0.01)))})` : "");

  // What a click by seat p on hex t would do: {kind: "place"|"pickup"|"attack"|"siege"|"build"|null, ok, text, info}.
  // mode = a building kind when the player has chosen to build.
  function option(g, p, t, mode) {
    if (g.winner) return { kind: null, ok: false, text: "Game over." };
    const v = Fog.view(g, p, t);
    if (v.state === "hidden") return { kind: null, ok: false, text: "Unexplored. Grow your land to see further." };
    if (mode === "bomb") {
      const bank = g.players[p].bank, cost = SETTINGS.bombCost, foe = t.ship || t.owner;
      if (v.state !== "visible") return { kind: null, ok: false, text: "Bombard: you can only bombard what you can see now." };
      if (t.city) return { kind: null, ok: false, text: "Bombard: cities can't be bombarded." };
      const what = [t.army ? (t.land ? "army" : "ship") : "", t.building ? B.TYPES[t.building].name.toLowerCase() : ""].filter(Boolean);
      if (!what.length || !isSeat(foe) || foe === p) return { kind: null, ok: false, text: `Bombard (${cost}): click an enemy hex you can see with an army, ship or building on it.` };
      return { kind: "bomb", ok: bank >= cost, text: `Bombard ${NAMES[foe]}'s ${what.join(" and ")} here: cost ${cost}` + (bank < cost ? ` (you have ${bank})` : ". Everything on the hex is destroyed, no dice, and the hex turns wild: next round it goes to whoever surrounds it.") };
    }
    if (!t.land) return mode ? { kind: null, ok: false, text: "Water: buildings go on land." }
      : S.option(g, p, t, { bank: g.players[p].bank, supply: g.players[p].supply, stats: stats(g, p), cost: SETTINGS.shipCost, NAMES, winChance });
    if (mode) { const c = B.check(g, p, t, mode); return { kind: "build", ok: c.ok, text: c.text, building: mode }; }
    const bank = g.players[p].bank;
    const broke = bank < 1 ? " (no resources left)" : "";
    const tt = about(t);
    if (t.owner === p) {
      if (t.city) return { kind: null, ok: false, text: "Your city (armies can't stand on cities)." + (t.shore.length ? " It touches water (moat: +1 hit when attacked from land). Build a harbour to cross." : "") };
      if (t.army) return { kind: "pickup", ok: bank >= 1, text: `Pick up this army to move it${tt}: cost 1${broke}` };
      if (!t.supplied) return { kind: null, ok: false, text: "Cut off! Reconnect this hex to a city or lose it." };
      const s = stats(g, p);
      if (g.players[p].supply < 1) return { kind: "place", ok: false, text: `No armies left in your supply (you get ${s.armyIncome} more next turn). Pick one up, or wait for next turn.` };
      if (s.armies >= s.cap) return { kind: "place", ok: false, text: `Army cap reached: ${s.armies} of ${s.cap} armies on the map (${g.rules ? "see this game's rules" : `${econ(g).capCity} per city, ${econ(g).capFarm} per farm, ${econ(g).capLand} per ${econ(g).landEvery} hexes`}). Take cities, build farms, or pick an army up to move it.` };
      return { kind: "place", ok: bank >= 1, text: `Place an army${tt}: cost 1${broke}. Armies on the map: ${s.armies} of ${s.cap}.` };
    }
    const a = attackInfo(g, p, t);
    const sea = a && a.bySea ? " across the water" : "";
    if (t.city) {
      const whose = isSeat(t.owner) ? `${NAMES[t.owner]}'s city` : "Wild city";
      if (!a) return { kind: null, ok: false, text: `${whose}: not next to your supplied land or a water crossing.` };
      const { need, parts } = cityNeedParts(g, t, a.bySea);
      const armed = !isSeat(t.owner) || a.attackers.length > 0;    // an enemy city needs one of your armies (or ships) beside it
      const supply = g.players[p].supply;
      const chance = winChance(a.attack, need);
      const dice = `dice ${a.attack}${a.downhill ? " (+1 downhill)" : ""} vs ${need}` + (parts.length ? ` (${parts.join(" + ")})` : "") + `: ${pct(chance)} chance`;
      const loss = a.attackers.length ? " Lose the roll and you lose one of your armies beside it." : "";   // wild cities roll 1 die: one pair
      const none = supply < 1 ? " No armies left in your supply this turn." : "";
      const text = !armed ? `${whose}: defends with ${need} dice${parts.length ? ` (${parts.join(" + ")})` : ""}. You need one of your armies or ships next to it to attack.`
        : !isSeat(t.owner) ? `${whose}! Attack it${sea}: ${dice}. Cost ${CITY_TEXT()}${broke}.${keeps() ? "" : none}${loss} Wild land it no longer feeds starves, then becomes yours.`
          : `${whose}: ${dice}. Cost ${keeps() ? CITY_TEXT() : "1, plus 1 army from your supply if it falls"}${broke}.${keeps() ? "" : none} Each pair of dice you lose costs you an army beside it; each you win kills one of its defenders; take it and the rest flee.`;
      return { kind: "siege", ok: armed && bank >= 1 && (keeps() || supply >= 1), info: a, need, chance, text, label: armed ? (keeps() ? "−1" : TAKE.label) : "", noArmy: keeps() };
    }
    const what = (isSeat(t.owner) ? `${NAMES[t.owner]}'s land` : t.owner === WILD ? (t.cut ? "starving wild land" : "wild land") : "no-man's land") + tt;
    if (!a) return { kind: null, ok: false, text: `${what[0].toUpperCase() + what.slice(1)}: not next to your supplied land or one of your supplied ships.` };
    const odds = a.chance >= 1 ? "a sure win" : `dice ${a.attack}${a.downhill ? " (+1 downhill)" : ""} vs ${a.defence}: ${pct(a.chance)} chance to take it`
      + (a.attackers.length || a.helpers.length || t.army ? ". Each pair of dice lost costs that side an army beside it" : "");
    const shipNext = H.neighbours(g.map, t).some((n) => S.mine(n, p) && n.supplied);
    const starve = !a.bySea ? "" : shipNext ? " Your ship beside it keeps it supplied (you can place armies on it)." : " No ship of yours beside it: the landing starves at the end of your turn unless joined to one of your cities.";
    const none = g.players[p].supply < 1 ? " No armies left in your supply this turn." : "";
    return { kind: "attack", ok: bank >= 1 && g.players[p].supply >= 1, info: a, label: TAKE.label, text: `Attack ${what}${sea}: ${odds}. Cost ${t.land ? (keeps() ? "1, plus 1 army from your supply, which stands on the hex if you take it" : "1, plus 1 army from your supply if you take it") : "1, plus 1 army from your supply if you take it"}${broke}.${none}${starve}` };
  }

  // Take hex t for seat p. fresh = turns it may survive if it ends a turn not joined to a city:
  // a landing across water gets harbourGrace, land taken next to such a landing inherits it.
  function take(g, p, t, bySea) {
    const grace = bySea ? SETTINGS.harbourGrace
      : Math.max(1, ...H.neighbours(g.map, t).filter((n) => n.owner === p).map((n) => n.fresh));
    give(t, p);
    t.fresh = grace;
    if (SETTINGS.takeKeepsArmy) {
      // The army that took the hex stays on it (armies can't stand on cities, so a city taken costs no army).
      if (!t.city) { g.players[p].supply = Math.max(0, g.players[p].supply - 1); t.army = 1; }
    } else g.players[p].supply = Math.max(0, g.players[p].supply - 1);    // old rule: taking a hex used up one army from your supply
  }

  // "6 vs 5, 3 vs 4" for the pairs of the last roll; ", losing 1 army (Red 1)" style notes of armies lost.
  const rollText = (r) => r.pairs.map((_, i) => `${r.a[i]} vs ${r.d[i]}`).join(", ");
  function lossText(g, p) {
    const f = g.lastRoll.fell, mine = f.filter((x) => x.p === p).length, theirs = f.length - mine;
    return (mine ? `, losing ${plural(mine, "army")}` : "") + (theirs ? `${mine ? " and" : ","} killing ${plural(theirs, "defending army")}` : "");
  }

  // Do what option() describes. Returns the kind done ("miss" for a lost dice roll), or false.
  function act(g, p, t, mode) {
    if (g.current !== p || g.winner) return false;
    const o = option(g, p, t, mode);
    if (!o.kind || !o.ok) return false;
    g.lastRoll = null;
    if (o.kind === "bomb") {
      g.players[p].bank -= SETTINGS.bombCost;
      const what = [t.army ? (t.land ? "army" : "ship") : "", t.building ? B.TYPES[t.building].name.toLowerCase() : ""].filter(Boolean).join(" and ");
      g.lastBomb = { key: t.key, p: t.ship || t.owner, army: !!t.army };
      t.army = 0; t.ship = 0; t.building = null; t.ready = false;          // the hex is cleared...
      t.owner = t.land ? WILD : 0; t.cut = 0; t.fresh = 0; t.hits = 0;     // ...and loses its owner: land turns wild (it starves next round, going to whoever borders it alone), water back to open sea
      say(g, `${NAMES[p]} bombarded ${NAMES[g.lastBomb.p]}'s ${what}!`);
      updateSupply(g);                                                     // a sunk ship or a wild hole may cut off land behind it
      Fog.update(g);
      return "bomb";
    }
    if (o.kind === "build") {
      g.players[p].bank -= B.TYPES[o.building].cost;
      t.building = o.building; t.ready = o.building === "harbour";   // a harbour can launch ships at once
      say(g, `${NAMES[p]} built a ${B.TYPES[o.building].name.toLowerCase()}.`);
      return "build";
    }
    g.players[p].bank--;
    let done = o.kind;
    if (o.kind === "place") g.players[p].supply--;                    // placing takes an army from your supply...
    else if (o.kind === "pickup") g.players[p].supply++;              // ...picking one up puts it back
    if (o.kind === "place" && !t.land) { g.players[p].bank -= o.cost - 1; t.army = 1; t.ship = p; t.owner = p; t.cut = 0; updateSupply(g); say(g, `${NAMES[p]} launched a ship.`); }
    else if (o.kind === "place") t.army = 1;
    else if (o.kind === "pickup") { t.army = 0; t.ship = 0; }
    else if (o.kind === "siege") {
      // Two-pair dice: the attack against the city's defence dice; its defenders are the owner's armies around it.
      const guards = isSeat(t.owner) ? H.neighbours(g.map, t).filter((n) => (n.owner === t.owner && n.supplied && n.army) || S.mine(n, t.owner)) : [];
      const whose = isSeat(t.owner) ? NAMES[t.owner] + "'s" : "a wild";
      if (!fight(g, p, t, o.info.attack, o.need, o.info.attackers, guards, true)) {
        done = "miss";
        say(g, `${NAMES[p]} attacked ${whose} city and failed (${rollText(g.lastRoll)})` + lossText(g, p) + ".");
      }
      else {
        const loser = t.owner;
        // The defeated garrison flees: the loser's armies touching the city are removed.
        let routed = 0;
        if (isSeat(loser)) for (const n of H.neighbours(g.map, t)) if ((n.owner === loser && n.army) || S.mine(n, loser)) { n.army = 0; n.ship = 0; routed++; }
        take(g, p, t, o.info.bySea);
        say(g, !isSeat(loser) ? `${NAMES[p]} took a wild city!` : `${NAMES[p]} captured ${NAMES[loser]}'s city!` + (routed ? ` ${plural(routed, "defending army")} fled.` : ""));
      }
    } else {
      // Attack: competing dice unless the hex is undefended.
      const a = o.info;
      if (a.defence > 0 && !fight(g, p, t, a.attack, a.defence, a.attackers, a.helpers, false)) {
        done = "miss";
        say(g, `${NAMES[p]} attacked and failed (${rollText(g.lastRoll)})` + lossText(g, p) + ".");
      }
      if (done === "attack" && a.sink) { const who = t.ship; t.army = 0; t.ship = 0; say(g, `${NAMES[p]} sank ${NAMES[who]}'s ship!`); }
      else if (done === "attack") take(g, p, t, a.bySea);
    }
    if (done !== "miss") {
      enclose(g);
      updateSupply(g);
      checkOut(g);
    } else updateSupply(g);                            // armies or ships lost in the roll may cut supply
    Fog.update(g);
    return done;
  }

  window.Rules = { SETTINGS, ECON, econ, SIZES, NAMES, WILD, isSeat, newGame, updateSupply, stats, attackInfo, winChance, fightOdds, odds, cityNeed, starvingTo, option, act, endTurn, surrender: (g, p) => window.Turns.surrender(g, p),
    inner: { updateSupply, stats, say, plural, patches, give, handOver, gotText, enclose, checkOut } };   // inner: shared with turns.js
})();
