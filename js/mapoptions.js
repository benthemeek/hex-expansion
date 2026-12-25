/*
MODULE: mapoptions.js
ROLE: Part (of the game page's New game screen)
PURPOSE: The "Map options" section of New game: every map setting (size, shape, layout, map number, and the custom amounts)
         sits in one box that stays greyed out until "Custom map" is ticked. Custom amounts each have their own tick box:
         water, hills and forest (sliders, a share of the whole map), home cities per side and wild cities per quarter
         (sliders whose limits follow the map size: up to 1 more home city than usual, 2 on Large; up to double the wild cities), and tick boxes for fort ruins and starting farms. An unticked amount
         keeps the usual amount. Water style (mixed, lakes, rivers, seas: waterstyles.js) sets the shape of the water; the
         Water slider sets how much. A scenario brings its own map, so the whole box is greyed out then.
INPUT: the setup screen's elements (index.html: #mapsec, #setcustom, #setsize, #setscenario, #mo-* controls); Rules.SIZES for the city limits.
OUTPUT: window.MapOptions = {read() -> custom settings {water, hills, forests (0..1), homes, wild, ruins, farms, waterStyle} or null (not custom / a scenario),
        show(custom) fills the box from a game's settings, code(custom) -> short text for the address (e.g. "w25h8c5"), parse(text) -> custom or null, refresh()}.
DEPENDENCIES: rules.js (Rules.SIZES), loaded first.

*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // Sliders: id, letter in the address, how the value is shown, and whether it is a share of the map (percent) or a count.
  const AMOUNTS = [
    { id: "water", letter: "w", pct: true, def: 25 },
    { id: "hills", letter: "h", pct: true, def: 8 },
    { id: "forests", letter: "f", pct: true, def: 10 },
    { id: "homes", letter: "c", pct: false },
    { id: "wild", letter: "u", pct: false },
  ];
  const STYLES = ["mixed", "lakes", "rivers", "seas"];               // water styles, numbered for the address (s1 = lakes ...)
  const size = () => window.Rules.SIZES[$("setsize").value] || window.Rules.SIZES.medium;
  // City limits for the chosen size (what fits, from test maps): home cities 1 to 1 more than usual (2 more on Large);
  // wild cities none to double the usual. A map that still can't fit them gets fewer (hexgrid.js makeMap).
  function limits() {
    const Z = size();
    return { homes: [1, Z.cities + (Z.radius >= 18 ? 2 : 1), Z.cities], wild: [0, Z.wild * 2, Z.wild] };
  }
  function label(a) {
    const v = +$("mo-" + a.id).value;
    if (a.pct) return v + "%";
    return a.id === "homes" ? `${v} per side` : `${v} per quarter`;
  }

  // Grey out what doesn't apply: the whole box until Custom map is ticked (always with a scenario), each slider until its own tick.
  function refresh() {
    const scen = !!$("setscenario").value;
    $("setcustom").disabled = scen;
    $("mapsec").disabled = scen || !$("setcustom").checked;
    $("mapsec").classList.toggle("off", $("mapsec").disabled);
    const L = limits();
    for (const k of ["homes", "wild"]) {
      const s = $("mo-" + k);
      s.min = L[k][0]; s.max = L[k][1];
      if (!$("mo-" + k + "-on").checked) s.value = L[k][2];                 // unticked: shows the usual number for this size
      else s.value = Math.min(L[k][1], Math.max(L[k][0], +s.value));
    }
    for (const a of AMOUNTS) {
      $("mo-" + a.id).disabled = !$("mo-" + a.id + "-on").checked;
      $("mo-" + a.id + "-val").textContent = label(a);
    }
  }

  function read() {
    if ($("setscenario").value || !$("setcustom").checked) return null;
    const c = { ruins: $("mo-ruins").checked, farms: $("mo-farms").checked };
    if ($("mo-style").value !== "mixed") c.waterStyle = $("mo-style").value;
    for (const a of AMOUNTS) if ($("mo-" + a.id + "-on").checked) c[a.id] = a.pct ? +$("mo-" + a.id).value / 100 : +$("mo-" + a.id).value;
    return c;
  }

  function show(c) {
    $("setcustom").checked = !!c;
    c = c || {};
    for (const a of AMOUNTS) {
      const on = c[a.id] != null;
      $("mo-" + a.id + "-on").checked = on;
      if (on) $("mo-" + a.id).value = a.pct ? Math.round(c[a.id] * 100) : c[a.id];
      else if (a.pct) $("mo-" + a.id).value = a.def;
    }
    $("mo-ruins").checked = c.ruins !== false;
    $("mo-farms").checked = c.farms !== false;
    $("mo-style").value = c.waterStyle || "mixed";
    refresh();
  }

  // Address text: a letter and number per ticked amount (percent for shares), then r0 / m0 when ruins / farms are off.
  function code(c) {
    if (!c) return "";
    let s = "";
    for (const a of AMOUNTS) if (c[a.id] != null) s += a.letter + (a.pct ? Math.round(c[a.id] * 100) : c[a.id]);
    if (c.ruins === false) s += "r0";
    if (c.farms === false) s += "m0";
    if (STYLES.indexOf(c.waterStyle) > 0) s += "s" + STYLES.indexOf(c.waterStyle);
    return s || "x";                                                    // "x": custom with nothing changed
  }
  function parse(s) {
    if (!s || !/^(x|([whfcurms]\d{1,3})+)$/.test(s)) return null;
    const c = { ruins: true, farms: true };
    for (const [, k, n] of s.matchAll(/([whfcurms])(\d{1,3})/g)) {
      const a = AMOUNTS.find((x) => x.letter === k);
      if (a) c[a.id] = a.pct ? Math.min(60, +n) / 100 : Math.min(12, +n);
      else if (k === "r") c.ruins = n !== "0";
      else if (k === "m") c.farms = n !== "0";
      else if (k === "s" && STYLES[+n] && +n > 0) c.waterStyle = STYLES[+n];
    }
    return c;
  }

  for (const id of ["setcustom", "setscenario", "setsize", "mo-style", "mo-ruins", "mo-farms", ...AMOUNTS.flatMap((a) => ["mo-" + a.id, "mo-" + a.id + "-on"])]) {
    const el = $(id);
    if (el) el.addEventListener("input", refresh), el.addEventListener("change", refresh);
  }

  window.MapOptions = { read, show, code, parse, refresh };
})();
