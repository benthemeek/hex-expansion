/*
MODULE: gameoptions.js
ROLE: Part (of the game page's New game screen)
PURPOSE: The "Game rules" section of New game: a table of what each city, farm, barracks and harbour gives (army cap,
         resources each turn, new armies each turn), plus a Hex control row (every N hexes of land gives ...). It stays
         hidden until "Customize game options" is ticked; unticked, the game uses the usual numbers (Rules.ECON).
         A scenario keeps its own tested rules, so the box is greyed out then. Reset puts the usual numbers back.
         An "Every turn" row gives a flat army cap, resources and armies whatever you hold. Preset buttons fill the table:
         Usual, Variant 1 (data-preset "pendulous": everything from cities plus a big flat income, flat cap of 100) and Variant 2 (data-preset "risk": armies from land, no real cap).
INPUT: the setup screen's elements (index.html: #rulesec, #setrules, #setscenario, #ru-table, [data-preset] buttons); Rules.ECON for the usual numbers.
OUTPUT: window.GameOptions = {read() -> this game's numbers {capCity, cityIncome, ...} or null (not ticked / a scenario),
        show(rules) fills the box from a game's numbers, code(rules) -> short text for the address, parse(text) -> rules or null, refresh()}.
DEPENDENCIES: rules.js (Rules.ECON), loaded first.

*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // The table: one row per thing, three columns (army cap, resources, armies), each cell a key of Rules.ECON.
  const ROWS = [
    { name: "City", icon: "🏰", keys: ["capCity", "cityIncome", "cityArmies"] },
    { name: "Farm", icon: "🌾", keys: ["capFarm", "farmIncome", "farmArmies"] },
    { name: "Barracks", icon: "⛺", keys: ["capBarracks", "barracksIncome", "barracksArmies"] },
    { name: "Harbour", icon: "⚓", keys: ["capHarbour", "harbourIncome", "harbourArmies"] },
    { name: "Hex control", icon: "⬡", keys: ["capLand", "landIncome", "landArmies"], every: "landEvery" },
    { name: "Every turn", icon: "⏳", keys: ["capBase", "baseIncome", "baseArmies"], note: "whatever you hold" },
  ];
  // Biggest number allowed in each box (the flat cap can be large: Pendulous uses 100).
  const MAX = { landEvery: 99, capBase: 999, baseIncome: 50, baseArmies: 50 }, MIN = { landEvery: 1 };
  const hi = (k) => MAX[k] || 20, lo = (k) => MIN[k] || 0;
  // Presets: the usual rules, Pendulous (1995: everything from cities plus a big flat income, flat cap of 100), and a Risk-like set.
  const PRESETS = {
    usual: () => Object.assign({}, usual()),
    pendulous: () => ({ capCity: 0, cityIncome: 2, cityArmies: 1, capFarm: 0, farmIncome: 0, farmArmies: 0, capBarracks: 0, barracksIncome: 0, barracksArmies: 0,
      capHarbour: 0, harbourIncome: 0, harbourArmies: 0, capLand: 0, landIncome: 0, landArmies: 0, landEvery: 20, capBase: 100, baseIncome: 5, baseArmies: 3 }),
    risk: () => ({ capCity: 0, cityIncome: 1, cityArmies: 2, capFarm: 0, farmIncome: 1, farmArmies: 0, capBarracks: 0, barracksIncome: 0, barracksArmies: 1,
      capHarbour: 0, harbourIncome: 1, harbourArmies: 0, capLand: 0, landIncome: 0, landArmies: 1, landEvery: 19, capBase: 999, baseIncome: 8, baseArmies: 3 }),
  };
  const KEYS = ROWS.flatMap((r) => (r.every ? [...r.keys, r.every] : r.keys));   // the order used in the address
  const usual = () => window.Rules.ECON;

  function build() {
    const box = $("ru-table");
    if (!box || box.dataset.built) return;
    box.dataset.built = "1";
    const cell = (k) => `<td><input type="number" id="ru-${k}" min="${lo(k)}" max="${hi(k)}" step="1" value="${usual()[k]}"></td>`;
    box.innerHTML = `<tr><th></th><th>Army cap</th><th>Resources 💰<br><span class="small">each turn</span></th><th>Armies ⚔<br><span class="small">each turn</span></th></tr>`
      + ROWS.map((r) => `<tr><td class="ru-name">${r.icon} ${r.name}${r.every
        ? `<br><span class="small">every <input type="number" id="ru-${r.every}" min="1" max="99" step="1" value="${usual()[r.every]}"> hexes</span>` : ""}${r.note ? `<br><span class="small">${r.note}</span>` : ""}</td>`
        + r.keys.map(cell).join("") + `</tr>`).join("");
    box.addEventListener("input", refresh);
  }

  // Hidden until ticked; greyed out (and unticked) with a scenario. Cells that differ from the usual numbers are marked.
  function refresh() {
    build();
    const scen = !!$("setscenario").value;
    $("setrules").disabled = scen;
    $("rulesec").disabled = scen || !$("setrules").checked;
    $("rulesec").classList.toggle("off", $("rulesec").disabled);
    for (const k of KEYS) { const el = $("ru-" + k); if (el) el.classList.toggle("changed", +el.value !== usual()[k]); }
  }

  const num = (k) => {
    const el = $("ru-" + k), v = Math.round(+el.value);
    return Number.isFinite(v) ? Math.max(lo(k), Math.min(hi(k), v)) : usual()[k];
  };
  function read() {
    build();
    if ($("setscenario").value || !$("setrules").checked) return null;
    const r = {};
    for (const k of KEYS) r[k] = num(k);
    return r;
  }

  function show(r) {
    build();
    $("setrules").checked = !!r;
    for (const k of KEYS) $("ru-" + k).value = r && r[k] != null ? r[k] : usual()[k];
    refresh();
  }

  // Address text: every number in the table's order, joined by "-" (e.g. "2-1-1-1-1-0-...").
  const code = (r) => (r ? KEYS.map((k) => (r[k] != null ? r[k] : usual()[k])).join("-") : "");
  function parse(s) {
    if (!s || !/^\d{1,3}(-\d{1,3}){0,40}$/.test(s)) return null;
    const n = s.split("-").map(Number), r = {};
    KEYS.forEach((k, i) => { r[k] = i < n.length ? Math.min(hi(k), Math.max(lo(k), n[i])) : usual()[k]; });   // older links lack the newer boxes: usual numbers
    return r;
  }

  for (const id of ["setrules", "setscenario"]) { const el = $(id); if (el) el.addEventListener("change", refresh); }
  // Preset buttons (data-preset="usual" / "pendulous" / "risk") fill the whole table.
  for (const b of document.querySelectorAll("[data-preset]")) b.addEventListener("click", () => {
    const p = PRESETS[b.dataset.preset] && PRESETS[b.dataset.preset]();
    if (p) { for (const k of KEYS) $("ru-" + k).value = p[k] != null ? p[k] : usual()[k]; refresh(); }
  });

  window.GameOptions = { read, show, code, parse, refresh };
})();
