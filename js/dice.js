/*
MODULE: dice.js
ROLE: Library (used by rules.js and ai.js on index.html)
PURPOSE: The dice of a fight, two-pair version (like Risk, but one die per point of strength): each side rolls its dice, the top two of each are compared in pairs (one pair if either side has a single die), a tie goes to the defender, each lost pair costs that side an army beside the hex, and the attacker takes the hex only by winning every pair compared. Also the exact odds of each outcome.
INPUT: Dice.fight(game, attacker seat, hex, attack dice, defence dice, attacking army hexes, defending army hexes, is a city); Dice.fightOdds(attack, defence); Dice.winChance(attack, defence).
OUTPUT: window.Dice = {fight (rolls, removes lost armies, sets game.lastRoll = {key, win, a, d, pairs, by, vs, city, fell: [{key, p}]}, returns true if the hex is taken), fightOdds -> {take, split, lose}, winChance -> chance to take the hex in one roll, roll(n) -> n dice, highest first}.
DEPENDENCIES: none.

*/
(function () {
  "use strict";

  // Dice, two-pair version: the attacker rolls `attack` dice, the defender `defence` dice. Each side's dice are sorted,
  // and the top two of each are compared in pairs (just one pair if either side has only one die); a tie goes to
  // the defender. Each lost pair costs that side an army beside the hex. The attacker takes the hex if it wins
  // more pairs than the defender (both of two, or the only one). An undefended hex (defence 0) always falls.
  // top2(n)[x][y] = chance that the highest of n dice is x and the second highest is y (y = 0 when n = 1).
  const tops = new Map();
  function top2(n) {
    if (tops.has(n)) return tops.get(n);
    const P = (k, m) => Math.pow(k / 6, m);
    const t = Array.from({ length: 7 }, () => new Array(7).fill(0));
    for (let x = 1; x <= 6; x++) {
      if (n === 1) { t[x][0] = 1 / 6; continue; }
      for (let y = 1; y < x; y++) t[x][y] = n / 6 * (P(y, n - 1) - P(y - 1, n - 1));     // one die shows x, the rest top out at y
      t[x][x] = P(x, n) - P(x - 1, n) - n / 6 * P(x - 1, n - 1);                         // two or more dice show x
    }
    tops.set(n, t);
    return t;
  }
  // {take, split, lose}: chances that the attacker takes the hex, the pairs split one each, or the defender wins.
  const outcomes = new Map();
  function fightOdds(attack, defence) {
    const k = attack + "," + defence;
    if (outcomes.has(k)) return outcomes.get(k);
    const A = top2(attack), D = top2(defence), pairs = Math.min(2, attack, defence);
    const r = { take: 0, split: 0, lose: 0 };
    for (let a1 = 1; a1 <= 6; a1++) for (let a2 = 0; a2 <= a1; a2++) {
      if (!A[a1][a2]) continue;
      for (let d1 = 1; d1 <= 6; d1++) for (let d2 = 0; d2 <= d1; d2++) {
        const pr = A[a1][a2] * D[d1][d2];
        if (!pr) continue;
        const wins = (a1 > d1 ? 1 : 0) + (pairs === 2 && a2 > d2 ? 1 : 0);
        if (wins === pairs) r.take += pr; else if (wins === 0) r.lose += pr; else r.split += pr;
      }
    }
    outcomes.set(k, r);
    return r;
  }
  // The chance the attacker takes the hex in one roll.
  const winChance = (attack, defence) => (defence <= 0 ? 1 : fightOdds(attack, defence).take);
  const roll = (n) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6)).sort((x, y) => y - x);

  // Roll the dice for seat p attacking hex t: compares the top pairs, removes an army beside the hex for each
  // lost pair (the attacker's from `attackers`; the defender's from `helpers` first, then the army on the hex),
  // records it all in g.lastRoll and returns true if the attacker takes the hex.
  function fight(g, p, t, attack, defence, attackers, helpers, city) {
    const ra = roll(attack), rd = roll(defence), pairs = Math.min(2, attack, defence);
    const results = [];
    for (let i = 0; i < pairs; i++) results.push(ra[i] > rd[i]);
    const wins = results.filter(Boolean).length, take = wins === pairs;
    const fell = [];
    const att = attackers.filter((n) => n.army), def = helpers.filter((n) => n.army).concat(t.army ? [t] : []);
    for (const won of results) {
      const lost = won ? def.shift() : att.shift();
      if (lost) { fell.push({ key: lost.key, p: lost.ship || lost.owner, ship: !lost.land }); lost.army = 0; lost.ship = 0; }   // armies or ships
    }
    g.lastRoll = { key: t.key, win: take, a: ra, d: rd, pairs: results, by: p, vs: t.ship || t.owner, city, fell };
    return take;
  }

  window.Dice = { fight, fightOdds, winChance, roll };
})();
