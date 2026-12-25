/*
MODULE: ai-styles.js
ROLE: Library (used by ai.js, game.js, lobby, the server and balance-test.js)
PURPOSE: The computer player's personalities. Each is a set of dials that ai.js reads when it scores moves: Balanced (the original computer), Explorer (grabs wild land and empty cities, crosses water early, avoids fights), Aggressive (attacks enemies at long odds, bombs freely, few farms), Turtle (guards its cities, builds towers and farms, only attacks at good odds) and Expert (plans sieges it can finish this turn, explores early, guards well, gangs up on the leader and grabs cities near the turn limit).
INPUT: AIStyles.get(game, seat) -> the dials for that seat (game.styles[seat], default "balanced"); AIStyles.split(seats) turns setup values (human / computer / explorer / aggressive / turtle / expert / off) into {seats, styles}.
OUTPUT: window.AIStyles = {LIST, STYLES (name -> {label, level (Easy / Medium / Hard, from the tournaments), about, dials}), get, split, name(game, seat) -> "Explorer", label(game, seat) -> "Explorer (Medium)"}.
DEPENDENCIES: none.

*/
(function () {
  "use strict";
  // The original computer. Every other style changes only some of these dials.
  const BASE = {
    wild: 1,          // value of taking wild land
    enemy: 1,         // value of taking enemy land
    siege: 1,         // value of rolling against a city
    minOdds: 0.25,    // weakest roll worth trying on enemy land (unless stuck)
    minSiege: 0.25,   // weakest roll worth trying on an enemy city with several attackers beside it (0.35 with one)
    place: 1,         // value of armies placed toward enemies
    guard: 1,         // value of armies guarding its own cities
    farms: 1.5,       // farms per city it aims for
    tower: 8,         // value of a tower on the front beside its city
    scout: false,     // builds towers to see further even when not stuck
    harbour: 1,       // value of harbours and sea lanes toward far cities
    ships: 1,         // value of ships next to land it can't reach otherwise
    bombAt: 12,       // resources it keeps in hand before bombing
    bombMin: 15,      // how useful a bomb must be
    bombChoke: 0.5,   // value of bombing a chokepoint: the bombed hex turns wild and can cut off the enemy land behind it
    investAt: 10,     // resources in hand before it buys buildings
    pickup: true,     // moves idle armies when its supply is used up
    save: 2.5,        // a move must score this much, else it keeps its resources
    spendAt: 20,      // with this many resources it spends on smaller moves too, and on anything useful at twice this (no limit on savings)
    prep: 0,          // value of gathering armies around an enemy city before a siege
    cut: 1,           // value of cutting enemy supply lines
    compact: 1,       // value of keeping its land in one compact block
    reach: 1,         // value of pushing a line of land toward a city it can see (to siege it and starve its area)
    frontier: 0.3,    // value of pushing into unexplored land (to find cities)
    spear: 0,         // value of a thin spearhead of land pushed toward a city or the unknown (instead of filling in edges)
    expert: false,    // the Expert's extra planning (see ai.js)
  };
  const STYLES = {
    balanced: { label: "Balanced", level: "Medium", about: "The original computer: a bit of everything.", dials: {} },
    explorer: {
      label: "Explorer", level: "Medium",
      about: "Races for wild land and empty cities, pushing thin spearheads toward them and into unexplored land, builds harbours and ships early to reach islands, scouts with towers, and avoids fights it isn't sure to win.",
      dials: { reach: 2.2, frontier: 2, spear: 1, compact: 0.3, wild: 1.6, enemy: 0.6, minOdds: 0.5, minSiege: 0.45, harbour: 1.8, ships: 1.6, scout: true, place: 0.7, farms: 1.2, bombAt: 18, bombMin: 25 },
    },
    aggressive: {
      label: "Aggressive", level: "Medium",
      about: "Goes for enemy land and cities even at long odds, piles armies on the front, bombards whenever it can and builds few farms.",
      dials: { enemy: 1.6, siege: 1.3, minOdds: 0.2, minSiege: 0.2, place: 1.4, guard: 0.9, farms: 1, tower: 5, bombAt: 10, bombMin: 10, bombChoke: 0.8, investAt: 14, wild: 1.1 },
    },
    turtle: {
      label: "Turtle", level: "Easy",
      about: "Guards its cities with armies and towers, fills its land with farms and barracks, never moves a guard and only attacks at good odds.",
      dials: { reach: 0.5, guard: 2.5, tower: 16, farms: 2.5, enemy: 0.7, minOdds: 0.45, minSiege: 0.45, siege: 0.8, place: 0.6, pickup: false, investAt: 6, bombMin: 20 },
    },
    expert: {
      label: "Expert", level: "Hard",
      about: "Grabs land fast, builds farms early around every city, only starts a siege it can likely finish this turn, guards threatened cities, gangs up on the side with the most cities and spends everything on cities near the turn limit.",
      dials: { reach: 1.4, expert: true, prep: 2, guard: 1.8, wild: 1.7, minOdds: 0.33, minSiege: 0.3, siege: 1.2, harbour: 1.4, ships: 1.3, farms: 2.5, investAt: 6, bombMin: 12, bombChoke: 0.7 },
    },
  };
  const LIST = ["balanced", "explorer", "aggressive", "turtle", "expert"];
  for (const k of LIST) STYLES[k].dials = Object.assign({}, BASE, STYLES[k].dials);

  const get = (g, p) => STYLES[(g.styles && g.styles[p]) || "balanced"] ? STYLES[(g.styles && g.styles[p]) || "balanced"].dials : STYLES.balanced.dials;
  const style = (g, p) => STYLES[(g.styles && g.styles[p]) || "balanced"] || STYLES.balanced;
  const name = (g, p) => style(g, p).label;                                  // "Explorer"
  const label = (g, p) => `${style(g, p).label} (${style(g, p).level})`;      // "Explorer (Easy)" 

  // Setup values -> rules seats (human / computer / off) and the computer styles.
  function split(values) {
    const seats = {}, styles = {};
    for (const p of [1, 2, 3, 4]) {
      const v = values[p];
      if (v === "computer") { seats[p] = "computer"; styles[p] = "balanced"; } else if (STYLES[v]) { seats[p] = "computer"; styles[p] = v; } else seats[p] = v === "human" ? "human" : "off";
    }
    return { seats, styles };
  }

  window.AIStyles = { LIST, STYLES, get, split, name, label };
})();
