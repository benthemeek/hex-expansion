/*
MODULE: hexmenu.js
ROLE: Part (of the game page)
PURPOSE: The hex menu (the normal layout; ?menu=0 brings back the old Build card instead): after the first click or tap on a hex, a small menu
         pops up beside it (5 o'clock, two hexes away, with a thin leader line); on phones it sits at the top of the bottom bar instead. Its help text starts with what a
         second click on the hex does ("Click again to attack", "…to place an army", pick up, siege, place a ship),
         then the details; the eye button at the top right hides the help (remembered on this device). Below it,
         one button per line for every building allowed on that hex and Bombard when that hex can be bombarded,
         each with a small "i" at its right that shows what it does; End turn is always the last button, flashing
         once resources or armies are at 0. Keys: a building's first letter (F, B, H, T) builds it, X bombards.
         Replaces the side panel's Build card and the phone bar's Build button.
INPUT: HexMenu.show(game, seat, tile, act) — act(mode) does the action on that tile (mode null = main action,
       "farm"/"barracks"/"harbour"/"tower"/"bomb" = build or bombard); HexMenu.hide(); HexMenu.place() after the
       map moves. Uses Rules.option for every choice, so it offers exactly what a click would do.
OUTPUT: window.HexMenu = {show, hide, place, newGame (help text shown again)}; the #hexmenu box inside #boardwrap (index.html), and a thin leader line (#hexmenu-line) from the menu's edge to the selected hex's outline.
DEPENDENCIES: rules.js (window.Rules.option, SETTINGS.bombCost), buildings.js (window.Buildings.TYPES), style.css (.hexmenu styles).
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const ICON = { farm: "🌾", barracks: "⛺", harbour: "⚓🐟", tower: "🗼" };
  let key = null;
  let infoFor = null;
  let lastHtml = "", lastKey = null;       // what the menu showed last, to skip rewriting it when nothing changed                      // the build button whose "i" explanation is open: {key (hex), mode}
  let helpOn = true;                       // the help text at the top of the menu: shown at the start of every game (the eye hides it until the next game)

  // What a second click on the hex does: "Click again to place an army", "…to pick up the ship", "…to attack"…
  function mainLabel(o, t) {
    const unit = t.land ? "army" : "ship";
    if (o.kind === "attack") return t.city ? "⚔ Click again to attack the city" : t.land ? "⚔ Click again to attack" : "⚔ Click again to sink the ship";
    if (o.kind === "siege") return "🏰 Click again to besiege the city";
    if (o.kind === "place") return `➕ Click again to place ${unit === "army" ? "an army" : "a ship"}`;
    if (o.kind === "pickup") return `✋ Click again to pick up the ${unit}`;
    return "Click again to do it";
  }

  // The help text with the same little marks as the dice box: the special terrain dice for hills and forests,
  // 🌊 for a moat and ⛰ for held hills around a city.
  const tdie = (k) => `<span class="die mini tdie tdie-${k}">${k === "forest" ? "🌲" : "⛰"}</span>`;
  function decorate(text) {
    return text
      .replace("(hill: +1 defence", `(hill: ${tdie("hill")} +1 defence die`)
      .replace("(forest: +1 defence", `(forest: ${tdie("forest")} +1 defence die`)
      .replace("moat: +1 hit", `moat: <span class="hm-mark">🌊+1</span> die`)
      .replace(/(\d+ held hills?)/, `<span class="hm-mark">⛰</span> $1`)
      .replace(/ \+ moat\b/, ` + <span class="hm-mark">🌊</span> moat`);
  }

  function show(g, p, t, act) {
    const box = $("hexmenu");
    if (!box) return;
    key = t.key;
    const R = window.Rules, B = window.Buildings;
    const main = R.option(g, p, t, null);
    // Top row: the help text (can be hidden with the eye, remembered on this device), then the eye and ✕ at the top right.
    // The help text (hidden with the eye) starts with what a second click on the hex does, in bold, then the details.
    // There is no separate main button: you click the hex again.
    // Always on the top row, left of the eye: your army supply and resources (red at 0).
    const pl = g.players[p], zero = (n) => (n === 0 ? " zero" : "");
    // A little person in your colour at the far left, then resources and army supply.
    const who = `<svg class="hm-who p${p}" viewBox="0 0 16 18" aria-label="${(window.Rules.NAMES || {})[p] || "You"}"><title>${(window.Rules.NAMES || {})[p] || "You"}</title>`
      + `<circle cx="8" cy="5" r="4"/><path d="M1 18c0-5 3-8 7-8s7 3 7 8z"/></svg>`;
    // What a second click on the hex takes, in red after each number ("7 −1 💰"); "+1" in green when it gives one back.
    const cost = main.kind ? main.cost || 1 : 0;
    const army = main.kind === "place" ? -1 : main.kind === "pickup" ? 1 : main.kind === "attack" || main.kind === "siege" ? (main.info && main.info.sink || main.noArmy ? 0 : -1) : 0;
    const delta = (d) => (d ? `<span class="${d < 0 ? "hm-minus" : "hm-plus"}">${d < 0 ? "−" + -d : "+" + d}</span>` : "");
    const stats = `${who}<span class="hm-stats${main.kind && !main.ok ? " cant" : ""}"><span class="hm-stat${zero(pl.bank)}" title="Resources">${pl.bank}${delta(-cost)} 💰</span>`
      + `<span class="hm-stat${zero(pl.supply)}" title="Army supply">${pl.supply}${delta(army)} ⚔</span></span>`;
    const icons = `<span class="hm-bar">` + stats + `<span class="hm-icons"><button type="button" class="hm-eye${helpOn ? "" : " off"}" title="${helpOn ? "Hide the help text" : "Show the help text"}">👁</button>`
      + `<button type="button" class="hm-close" title="Close (Esc)">✕</button></span></span>`;
    const lead = main.kind ? `<b class="hm-lead${main.ok ? "" : " no"}">${mainLabel(main, t)}</b>` : "";
    // Your own city or building: what it gives you every turn, in green (part of the help text, so the eye hides it).
    const S = Object.assign({}, R.SETTINGS, R.econ(g)), plus = (n, what) => `<span class="hm-give">+${n}</span> ${what}`;
    let gives = "";
    if (t.owner === p && t.city) {
      gives = `<div class="hm-gives"><b>${t.home ? "Gold capital" : "Your city"}</b> gives every turn: ${plus(S.cityIncome + (t.home ? S.homeBonus : 0), "💰")} · ${plus(S.cityArmies, "⚔")}<br>and room for ${plus(S.capCity, "armies")} on the map</div>`;
    } else if (t.owner === p && t.building) {
      const working = B.working(t, p), name = B.TYPES[t.building].name;
      // farm / barracks / harbour: whatever this game's rules give (resources and armies a turn, army room), only the parts that aren't 0
      const give = (k, extra) => {
        const inc = k === "harbour" && g.scenario ? 0 : S[k + "Income"], arm = S[k + "Armies"], cap = S["cap" + k[0].toUpperCase() + k.slice(1)];
        const bits = [inc ? plus(inc, "💰") : "", arm ? plus(arm, "⚔") : ""].filter(Boolean).join(" · ");
        return [bits ? bits + " a turn" : "", cap ? `room for ${plus(cap, cap === 1 ? "army" : "armies")}` : "", extra].filter(Boolean).join(" · ") || "nothing in this game's rules";
      };
      const what = { farm: give("farm"), barracks: give("barracks"),
        harbour: give("harbour", g.scenario ? "ships can be placed beside it (no fishing income in scenarios)" : "ships can be placed beside it"), tower: "+1 defence here, and sees 4 hexes around" }[t.building] || "";
      gives = `<div class="hm-gives"><b>Your ${name.toLowerCase()}</b>: ${working ? what : "not working yet (from your next turn, while supplied)"}</div>`;
    }
    let html = `<div class="hm-top${helpOn ? "" : " hm-compact"}">${icons}${helpOn ? `<div class="hm-text">${gives}${lead}${decorate(main.text || "")}</div>` : ""}</div>`;
    html += window.Extras ? window.Extras.menuDice(g, main, t) : "";      // attacks: your dice against theirs, and the chance
    // Buildings allowed on this hex (ones you can't afford yet are greyed, with their price) and Bombard, all on one row.
    const builds = Object.keys(B.TYPES).map((k) => ({ k, o: R.option(g, p, t, k) }))
      .filter(({ o }) => o.ok || /costs \d+, you have/.test(o.text));
    const bomb = R.option(g, p, t, "bomb");
    // Each build / bombard button has a small "i" at its right: tap it to read what that choice does, under the button.
    if (infoFor && infoFor.key !== t.key) infoFor = null;
    const item = (mode, cls, label, about) => {
      const open = infoFor && infoFor.mode === mode;
      return `<div class="hm-item"><button type="button" class="hm-build${cls}" data-mode="${mode}">${label}</button>`
        + `<button type="button" class="hm-info${open ? " on" : ""}" data-info="${mode}" title="What does this do?" aria-label="What does this do?">i</button></div>`
        + (open ? `<div class="hm-about">${about}</div>` : "");
    };
    const keyed = (name) => `<u>${name[0]}</u>${name.slice(1)}`;      // the underlined first letter is its key (see onKey)
    const row = builds.map(({ k, o }) => item(k, o.ok ? "" : " no", `${ICON[k] || ""} ${keyed(B.TYPES[k].name)} <b>${B.TYPES[k].cost}</b>`, B.TYPES[k].about));
    if (bomb.kind === "bomb") row.push(item("bomb", " hm-bomb" + (bomb.ok ? "" : " no"), `💣 Bombard <b>${R.SETTINGS.bombCost}</b> <span class="hm-key">X</span>`,
      "Destroys everything on one enemy hex you can see (its army or ship and its building, never a city) and turns the hex wild. " + bomb.text));
    // End turn is always the last option; it flashes once resources or armies run out (it replaces the pop-up bar here).
    row.push(`<button type="button" class="hm-build hm-end${pl.bank === 0 || pl.supply === 0 ? " pulse" : ""}" data-mode="end" title="End your turn (E)"><u>E</u>nd turn</button>`);
    if (row.length) html += `<div class="hm-row">${row.join("")}</div>`;
    // Same menu for the same hex as last time (a redraw that changed nothing here): leave it alone, so the page has
    // nothing to lay out again; only the buttons are pointed at the latest game state below.
    const same = html === lastHtml && t.key === lastKey && !box.hidden;
    if (!same) box.innerHTML = html;
    lastHtml = html; lastKey = t.key;
    box.querySelector(".hm-close").onclick = (e) => { e.stopPropagation(); act("close"); };
    box.querySelector(".hm-eye").onclick = (e) => {
      e.stopPropagation(); helpOn = !helpOn;
      show(g, p, t, act);
    };
    box.querySelectorAll("[data-mode]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); act(b.dataset.mode || null); }; });
    box.querySelectorAll("[data-info]").forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); const m = b.dataset.info; infoFor = infoFor && infoFor.mode === m ? null : { key: t.key, mode: m }; show(g, p, t, act); };
    });
    box.hidden = false;
    if (!same || home() !== lastDocked) place(true);
    lastDocked = box.classList.contains("docked");
  }

  function hide() { const box = $("hexmenu"); if (box) box.hidden = true; const ln = $("hexmenu-line"); if (ln) ln.setAttribute("hidden", ""); key = null; }

  // Put the menu at the hex's 5 o'clock (below and to the right), at least two hexes away so it never hides the hex
  // or its neighbours; near the right edge it goes to 7 o'clock (below and to the left) instead. It is never put
  // directly above or below the hex. If neither side has room (zoomed in on a phone): when the menu has just opened
  // (auto), the map slides sideways to make room, or zooms out a little if even that can't fit; while the player
  // drags or pinches, the menu hides until there is room again (moving the map then would fight their finger).
  let nudges = 0, lastDocked = false;

  // Phones (up to 900px wide): the menu sits at the top of the bottom bar (#dock) instead of floating over the map,
  // and the gold line runs from the hex down to the bar. Wider screens: it floats beside the hex (below).
  const narrow = () => !!$("dock") && window.matchMedia("(max-width: 900px)").matches;
  function home() {
    const box = $("hexmenu"), line = $("hexmenu-line"), dock = $("dock"), wrap = $("boardwrap");
    if (!box || !line) return false;
    const d = narrow();
    if (d && box.parentNode !== dock) { dock.insertBefore(box, dock.firstChild); document.body.appendChild(line); }
    if (!d && box.parentNode !== wrap) { wrap.insertBefore(line, $("cornerboxes")); wrap.insertBefore(box, $("cornerboxes")); }
    box.classList.toggle("docked", d); line.classList.toggle("docked", d);
    return d;
  }
  window.matchMedia("(max-width: 900px)").addEventListener("change", () => { const box = $("hexmenu"); if (box && !box.hidden) { home(); place(true); } });

  // The thin gold line from the point (px, py) on the menu's edge to the hex's outline (the hex top is about as tall
  // as it is wide on a flat map, flattened by the tilt, so the outline is treated as an ellipse round its top face).
  function drawLine(line, cx, cy, rx, ry, px, py) {
    const dx = px - cx, dy = py - cy, k = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) || 1);
    const sx = cx + dx * Math.min(1, k), sy = cy + dy * Math.min(1, k);
    const ln = $("hml"), dot = $("hmdot");
    ln.setAttribute("x1", sx.toFixed(1)); ln.setAttribute("y1", sy.toFixed(1)); ln.setAttribute("x2", px.toFixed(1)); ln.setAttribute("y2", py.toFixed(1));
    dot.setAttribute("cx", sx.toFixed(1)); dot.setAttribute("cy", sy.toFixed(1));
    line.removeAttribute("hidden");   // (an <svg> has no .hidden property: use the attribute)
  }

  const spot = (hex) => (window.View3D && window.View3D.rect(key)) || hex.getBoundingClientRect();   // where the hex is on screen, in the map view in use

  // In the bar: if the bar (now taller) covers the hex, the map slides up so the hex sits just above it; the line
  // goes from the hex straight down to the bar's top edge, and hides while the hex is under the bar or off screen.
  function placeDocked(box, line, auto) {
    box.style.left = box.style.top = ""; box.style.visibility = "visible";
    const find = () => document.querySelector(`#board g.hex[data-key="${key}"]`);
    let hex = find();
    if (!hex) { line.setAttribute("hidden", ""); return; }
    let h = spot(hex);
    const top = $("dock").getBoundingClientRect().top;
    if (auto === true && h.width > 0 && h.bottom > top - 10 && window.Camera && Camera.panPx) {
      Camera.panPx(0, top - 10 - h.bottom - h.height * 0.5);
      hex = find(); if (!hex) { line.setAttribute("hidden", ""); return; }
      h = spot(hex);
    }
    const cx = h.left + h.width / 2, cy = h.top + h.width * 0.42;
    if (h.width < 1 || cy > top - 4 || cy < 0 || cx < 0 || cx > window.innerWidth) { line.setAttribute("hidden", ""); return; }
    const b = box.getBoundingClientRect();
    drawLine(line, cx, cy, h.width / 2, h.width * 0.4, Math.max(b.left + 10, Math.min(b.right - 10, cx)), top);
  }

  function place(auto) {
    const box = $("hexmenu"), wrap = $("boardwrap");
    if (!box || box.hidden || !key) return;
    const line = $("hexmenu-line");
    if (home()) return placeDocked(box, line, auto);
    const hex = document.querySelector(`#board g.hex[data-key="${key}"]`);
    if (!hex) { box.style.visibility = "hidden"; if (line) line.setAttribute("hidden", ""); return; }
    const h = spot(hex), w = wrap.getBoundingClientRect();
    if (h.width < 1) { box.style.visibility = "hidden"; if (line) line.setAttribute("hidden", ""); return; }
    box.style.visibility = "visible";
    const bw = box.offsetWidth, bh = box.offsetHeight, pad = 4;
    const gapX = Math.max(30, h.width * 2 + 8), gapY = Math.max(16, h.height * 0.6);   // two hexes across, a little way down
    const hl = h.left - w.left, hr = h.right - w.left, ht = h.top - w.top, hb = h.bottom - w.top;
    let x = hr + gapX, y = hb + gapY - h.height;                           // 5 o'clock
    if (x + bw > w.width - pad) x = hl - gapX - bw;                        // no room on the right: 7 o'clock
    if (x < pad) {                                                         // no room either side
      if (auto === true && nudges < 5 && window.Camera && Camera.panPx) {
        const outer = nudges === 0;
        nudges++;
        const need = h.width + gapX + bw + 2 * pad, cx = w.left + hl + h.width / 2, cy = w.top + ht + h.height / 2;
        // Too narrow: zoom out just enough. The hex and the two-hex gap shrink with the zoom (3 hex widths); the menu doesn't.
        if (need > w.width) Camera.zoomAt(Math.max(0.25, Math.min(0.95, ((w.width - bw - 2 * pad - 12) / (3 * h.width)) * 0.95)), cx, cy);
        else if (nudges > 1) Camera.zoomAt(0.8, cx, cy);                    // sliding was blocked (map edge): zoom out a bit
        else {                                                              // slide the shorter way: hex left (menu on its
          const toLeft = w.width - pad - bw - gapX - hr, toRight = pad + bw + gapX - hl;   // right) or hex right (menu on its left)
          Camera.panPx(Math.abs(toLeft) <= Math.abs(toRight) ? toLeft : toRight);
        }
        place(true);                                                        // look again (may nudge once more)
        if (outer) nudges = 0;
        return;
      }
      box.style.visibility = "hidden"; if (line) line.setAttribute("hidden", ""); return;    // never on top of the hex
    }
    y = Math.max(pad, Math.min(w.height - bh - pad, y));
    box.style.left = `${x}px`; box.style.top = `${y}px`;
    // Leader line: from the nearest point on the menu's edge to the hex's outline.
    if (line) {
      const cx = hl + h.width / 2, cy = ht + h.width * 0.42;
      drawLine(line, cx, cy, h.width / 2, h.width * 0.4, Math.max(x, Math.min(x + bw, cx)), Math.max(y, Math.min(y + bh, cy)));
    }
  }

  // Keys while the menu is open: a building's first letter builds it (F, B, H, T), X bombards. (E = End turn and
  // Esc are handled by game.js.) It presses the menu's own button, so it does exactly what a click would.
  document.addEventListener("keydown", (e) => {
    const box = $("hexmenu");
    if (!box || box.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (document.querySelector("dialog[open]") || ($("cover") && !$("cover").hidden)) return;   // New game screen or Your Turn popup up
    const k = (e.key || "").toLowerCase();
    const mode = k === "x" ? "bomb" : Object.keys(window.Buildings.TYPES).find((m) => window.Buildings.TYPES[m].name[0].toLowerCase() === k);
    const btn = mode && box.querySelector(`button.hm-build[data-mode="${mode}"]`);
    if (btn) { e.preventDefault(); btn.click(); }
  });

  window.HexMenu = { show, hide, place, newGame: () => { helpOn = true; } };   // a new game: help text shown
})();
