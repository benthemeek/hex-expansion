/*
MODULE: game.js
ROLE: Part (of index.html)
PURPOSE: Runs a game on the page: the setup screen (map size, map shape (flat or globe), map number, turn limit, turn timer, and each of the four seats as Human, Computer or Off), the turn timer (counts down each human turn; at 0 the turn ends by itself), drawing the map as the human whose turn it is sees it through the fog (all of it when only computers play, or the game is over), the side panel (the mini map key, your numbers, every side's cities, armies and resources, the land bar), mouse clicks and keys for human moves, the computer's moves one at a time so you can watch, and a big "Your Turn" popup (click OK) whenever the turn passes to a person, on the same screen or online.
INPUT: The page's elements (#board, #setup dialog, panel parts, buttons, Build buttons, zoom buttons); clicks, mouse wheel, drag, keys (E or Enter = end turn, N = new game, Esc or right-click = stop building); optional address ?seed=N&size=small|medium|large&seats=hc--&limit=turns (0 = none; left out = the size's usual limit)&timer=seconds (one letter per seat: h human, c computer, - off); or ?online=<game id> to play an online game (the server is the referee, see net.js).
OUTPUT: The drawn game on index.html; a big 3-2-1 countdown (#flash) as your resources run out, a glowing End turn at 0, a Surrender button (extras.js), the dice preview before an attack and the last dice roll over the hex and in the Dice card (drawn by extras.js) (with Roll all: keep rolling until a hex falls, 1 resource a roll), and a short animation when an attacking army is lost, and a big game-over banner over the map (winner, why, final numbers).
DEPENDENCIES: fog.js, buildings.js, rules.js, ai.js, board.js, camera.js, minimap.js, net.js (window.Fog, Buildings, Rules, AI, Board, Camera, Minimap, Net), loaded first. Also extras.js (window.Extras) and music.js (window.Music: menu, game and victory music).

*/
(function () {
  "use strict";
  const R = window.Rules, AI = window.AI, Fog = window.Fog, Board = window.Board, Camera = window.Camera;
  const AI_DELAY = 300, DEMO_DELAY = 90, DEMO_TURNS = 300;
  const LETTER = { human: "h", balanced: "c", computer: "c", explorer: "e", aggressive: "a", turtle: "t", expert: "x", off: "-" };
  const FROM = { h: "human", c: "balanced", e: "explorer", a: "aggressive", t: "turtle", x: "expert", "-": "off" };
  const $ = (id) => document.getElementById(id);
  let g = null, hover = null, busy = false, run = 0, buildMode = null, lastHuman = 0, curtain = false;
  let turnSecs = 0, deadline = 0;
  const menuUI = new URLSearchParams(location.search).get("menu") !== "0";   // the hex menu (hexmenu.js) instead of the Build card; ?menu=0 = the old Build card layout
  if (menuUI) document.body.classList.add("menu-ui");
  let tapped = null;                    // the hex clicked or tapped once (selected and previewed), acted on if clicked again
  // Click guard: clicks that arrive too soon after the last one was handled are ignored, so a click made while the
  // page was busy redrawing (or an accidental double or triple click) can't act twice. The wait starts when the
  // last click's work (and redraw) has finished: after selecting a hex 250 ms, after an action 450 ms.
  let quietUntil = 0;
  const tooSoon = () => performance.now() < quietUntil;
  const quiet = (ms) => { quietUntil = performance.now() + ms; };
  let online = null, pending = false;   // online game: {id, me, names, started, timer}; pending = a move is on its way to the server
  let lastDice = null, fell = [], bannerShown = false;   // bannerShown: the game-over banner has been shown for this game     // the last dice roll shown in the Dice card; attacking armies lost, to animate     // turn timer: seconds per human turn (0 = off), and when the running one ends

  const humans = () => g.order.filter((p) => g.seats[p] === "human");
  const sfx = (k, t) => { if (window.Sounds) window.Sounds.play(k === "siege" ? "attack" : k === "place" && t && !t.land ? "drop" : k); };   // sounds.js (a ship placed on water: drop)
  const isHuman = (p) => g.seats[p] === "human";
  let turnReport = true;                           // "Your Turn" screen every turn with every side's numbers: on by default (setup checkbox; every New game starts with it ticked)
  const demo = () => humans().length === 0;
  const seatValue = (p) => (g.seats[p] === "computer" ? (g.styles && g.styles[p]) || "balanced" : g.seats[p] || "off");   // as in the setup menus
  const cpu = (p) => window.AIStyles.label(g, p) + " computer";
  // Whose eyes the map is seen through: the human playing now, else the last human to play (0 = see everything).
  function viewer() {
    if (online) return g.winner ? 0 : online.me;
    if (g.winner || demo()) return 0;
    if (isHuman(g.current)) return g.current;
    return lastHuman || humans()[0];
  }
  const canAct = () => (online ? !pending && online.started && !g.winner && g.current === online.me
    : !busy && !curtain && !g.winner && isHuman(g.current)) && !curtain;
  // Per-side numbers: an online game's copy brings them from the server (its map only shows what you can see).
  const statsOf = (p) => (g.stats ? g.stats[p] : R.stats(g, p));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const nameOf = (p) => (online && online.names[p] ? ` (${online.names[p]})` : "");

  document.addEventListener("panelbox-open", () => { if (g) draw(); });   // a box was opened: fill it in
  let drawnGame = null;                // which game was drawn last: a new one resets the panel boxes and menu help
  function draw() {
    const gid = g ? `${g.seed}/${g.startedAt}` : null;
    if (gid && gid !== drawnGame) {
      drawnGame = gid;
      if (window.PanelBoxes) window.PanelBoxes.newGame();     // Dice and Log start folded in every game
      if (window.HexMenu && window.HexMenu.newGame) window.HexMenu.newGame();   // the menu's help text starts shown
    }
    const who = viewer();
    const view = (t) => (who ? Fog.view(g, who, t) : Object.assign({ state: "visible" }, t));
    Board.draw($("board"), g, { view, viewer: canAct() ? g.current : 0, starving: R.starvingTo(g) });
    Minimap.draw(g, { view });
    if (fell.length) { Board.fx($("board"), fell); fell = []; }
    if (g.winner && !bannerShown) showBanner();
    drawOver();
  }

  // Pointer moves only redraw the rings layer and the panel, not the whole map.
  function drawOver() {
    const o = hover && canAct() ? R.option(g, g.current, hover, buildMode) : null;
    Board.overlay($("board"), g, { hover, option: o, menu: menuUI, bank: o ? g.players[g.current].bank : undefined, supply: o ? g.players[g.current].supply : undefined });
    drawPanel(o);
    if (menuUI) {
      const t = tapped && canAct() ? g.map.tiles.get(tapped.key) : null;
      if (!window.HexMenu) { /* still loading */ } else if (t) window.HexMenu.show(g, g.current, t, menuAct); else window.HexMenu.hide();
    }
  }
  // A choice in the hex menu: null = the main action, a building kind or "bomb", or "close".
  function menuAct(mode) {
    if (mode === "close") { tapped = null; hover = null; drawOver(); return; }
    if (mode === "end") { endTurn(); return; }
    const t = tapped && g.map.tiles.get(tapped.key);
    if (!t || tooSoon()) return;
    buildMode = mode; hover = t;
    clickHex(t);
    buildMode = null; drawOver(); quiet(450);
  }

  function drawPanel(o) {
    const me = viewer() || g.current, s = statsOf(me), mine = canAct();
    const N = R.NAMES, of = g.turnLimit ? ` of ${g.turnLimit}` : "";
    // Big turn counter at the top: "TURN 12 / 75", framed in the colour of the side to move; red in the last 5 turns.
    const tc = $("turncount");
    $("tcnum").textContent = g.turn; gameClock();
    if (window.Tutorial) window.Tutorial.render(g);
    if (window.SeatIcons) window.SeatIcons.render(g, { stats: statsOf, who: (p) => (online && online.names[p] ? esc(online.names[p]) : isHuman(p) ? "human" : window.AIStyles.label(g, p)) });
    $("tcof").textContent = g.turnLimit ? `/ ${g.turnLimit}` : "";
    tc.className = "turncount" + (g.winner ? "" : ` p${g.current}`) + (g.turnLimit && g.turnLimit - g.turn < 5 ? " late" : "");
    tc.style.setProperty("--done", g.turnLimit ? `${Math.min(100, 100 * g.turn / g.turnLimit).toFixed(1)}%` : "0%");
    $("turn").textContent = online && !online.started ? "Waiting for every player to join… (they pick their seat in the lobby)"
      : online && !g.winner && g.current !== online.me ? `Turn ${g.turn}${of}: ` + (isHuman(g.current) ? `waiting for ${N[g.current]}${nameOf(g.current)}…` : `${N[g.current]} (${cpu(g.current)}) is thinking…`)
      : g.winner === -1 ? "No winner."
      : g.winner ? `${N[g.winner]} wins!` + (isHuman(g.winner) && humans().length === 1 ? " 🎉" : "")
        : demo() ? `Watching: turn ${g.turn}${of}, ${N[g.current]} to move`
          : isHuman(g.current) ? `Turn ${g.turn}${of}: ${N[g.current]}'s move` : `Turn ${g.turn}${of}: ${N[g.current]} (${cpu(g.current)}) is thinking…`;
    const card = $("youcard");
    card.className = `card you p${me}`;
    $("youname").textContent = online ? `${N[me]} (you${online.names[me] ? ", " + online.names[me] : ""})`
      : `${N[me]}` + (isHuman(me) ? (humans().length > 1 ? " (human)" : " (you)") : ` (${cpu(me)})`);
    $("bank").textContent = g.players[me].bank;
    $("income").textContent = s.income;
    $("armies").textContent = g.players[me].supply;
    // New armies that won't fit under the army cap next turn (armies on the map + supply + new ones > cap) are lost: say so.
    const room = Math.max(0, s.cap - s.armies - g.players[me].supply), lost = Math.max(0, s.armyIncome - room);
    $("armiesmap").innerHTML = `${s.armies} / ${s.cap} · +${s.armyIncome}`;
    $("capwarn").hidden = !lost || !s.armyIncome;
    $("capwarn").textContent = !lost ? "" : room ? `⚠ Capped: only ${room} of the ${s.armyIncome} new armies will fit next turn. Build farms or take cities to raise the cap.`
      : `⚠ Capped: none of the ${s.armyIncome} new armies will fit next turn. Build farms or take cities to raise the cap.`;
    $("armiesmap").classList.toggle("capped", lost > 0 && s.armyIncome > 0);
    $("bcities").textContent = s.cities;
    $("bfarms").textContent = `${s.farms} / ${s.barracks}`;
    document.querySelectorAll(".bbtn").forEach((btn) => {
      btn.classList.toggle("on", btn.dataset.kind === buildMode);
      btn.disabled = !mine;
    });
    // Boxes folded with their eye (panelboxes.js) are not filled in: less work on every redraw.
    const shown = (id) => { const c = $(id).closest(".card"); return !(c && c.hasAttribute("data-hidden")); };
    // Every side: cities, army supply · armies on the map / limit, resources.
    if (shown("sides")) $("sides").innerHTML = g.order.map((p) => {
      const t = statsOf(p), out = g.out[p];
      const who = online && online.names[p] ? esc(online.names[p]) : isHuman(p) ? "human" : window.AIStyles.label(g, p);
      return `<tr class="${out ? "out" : ""} ${p === g.current && !g.winner ? "now" : ""}"><td><span class="dot p${p}"></span>${N[p]}</td>`
        + `<td>${who}</td><td>${out ? "out" : t.cities}</td><td>${out ? "" : g.players[p].supply + " · " + t.armies + "/" + t.cap + " out · +" + t.armyIncome}</td><td>${out ? "" : g.players[p].bank}</td></tr>`;
    }).join("");
    // Land bar: each side's share of the land, then the wild, then no-man's land.
    if (shown("landbar")) {
      const land = g.map.list.filter((t) => t.land), total = Math.max(1, land.length);
      const owners = g.order.concat([R.WILD, 0]);
      const landOf = (p) => (g.land ? g.land[p] || 0 : land.filter((t) => t.owner === p).length);
      $("landbar").innerHTML = owners.map((p) => {
        const n = landOf(p);
        return n ? `<div class="seg p${p}" style="width:${(100 * n / total).toFixed(2)}%" title="${N[p]}: ${n}"></div>` : "";
      }).join("");
      $("barlabel").textContent = "Land: " + owners.map((p) => `${p === R.WILD ? "wild" : p === 0 ? "open" : N[p]} ${landOf(p)}`).join(" · ");
    }
    $("hint").textContent = o ? o.text : buildMode === "bomb" ? `Bombard (${R.SETTINGS.bombCost}): click an enemy hex you can see. Esc cancels.` : buildMode ? `Building a ${window.Buildings.TYPES[buildMode].name.toLowerCase()}: point at your land.`
      : mine ? "Click a hex to see what it would do, click it again to do it. Wheel = zoom, drag = " + (g.map.globe ? "turn the globe; the mini map turns it to any spot." : "move the map.") : "";
    $("endturn").disabled = !mine;
    $("endturn").classList.toggle("pulse", mine && g.players[g.current].bank === 0);
    // Out-of-stock bar a quarter of the way down the screen: shows resources and army supply
    // for the side whose turn it is, whenever either of them has reached 0.
    const cur = g.players[g.current], ob = $("outbar");
    if (!ob.dataset.wired) { ob.dataset.wired = "1"; $("ob-end").addEventListener("click", () => $("endturn").click()); }
    ob.hidden = menuUI || !(mine && !g.winner && (cur.bank === 0 || cur.supply === 0));   // the hex menu layout shows End turn in the menu instead
    if (!ob.hidden) {
      for (const [id, n] of [["ob-bank", cur.bank], ["ob-army", cur.supply]]) {
        const el = $(id); el.querySelector("b").textContent = n; el.classList.toggle("zero", n === 0);
      }
    }
    $("seed").textContent = g.seed;
    $("mapkind").textContent = `${R.SIZES[g.size].name}, ${g.map.kind}`;
    if (shown("log")) $("log").innerHTML = g.log.slice(0, 8).map((l) => `<li>${l}</li>`).join("");
    if (shown("dicebox")) {
      $("dicebox").innerHTML = Extras.diceCard(lastDice);
      $("dicepreview").innerHTML = Extras.preview(g, o, hover);              // your dice against theirs before you click
    }
    $("surrender").disabled = !!g.winner || (online ? !online.me || !online.started || !!g.out[online.me] : !mine);
  }

  function clickHex(t) {
    if (!canAct()) return;
    const p = g.current, before = g.players[p].bank, supplyBefore = g.players[p].supply;
    const want = R.option(g, p, t, buildMode), kind = want.kind;
    // Can't do it for lack of resources or armies: flash a big 0 for what ran out.
    if (!want.ok && want.kind !== null) {
      const cost = want.cost || (want.kind === "build" ? window.Buildings.TYPES[want.building].cost : want.kind === "bomb" ? R.SETTINGS.bombCost : 1);
      const needsArmy = ["place", "attack", "siege"].includes(want.kind);
      if (g.players[p].bank < cost) { flash("💰 0", true); sfx("buzz"); }
      else if (needsArmy && g.players[p].supply < 1) { flash("⚔ 0", true); sfx("buzz"); }
    }
    if (online) {                             // online: the server carries out the move; its news brings the result
      if (!want.ok) return;
      sfx(kind, t);
      pending = true; drawOver();
      Net.post(`/api/games/${online.id}/act`, { key: t.key, mode: buildMode, rollAll: $("rollall").checked }).then((r) => {
        pending = false;
        if (r.did === "build" || r.did === "bomb") buildMode = null;
        drawOver();
        if (r.error) $("hint").textContent = r.error;
      });
      return;
    }
    let done = R.act(g, p, t, buildMode), rolls = 1;
    if (done) noteRoll(1);
    // Roll all: after a lost roll, roll again (1 resource each) until it falls or can't go on.
    while (done === "miss" && $("rollall").checked && R.option(g, p, t).ok && R.option(g, p, t).kind === kind) {
      done = R.act(g, p, t, buildMode);
      noteRoll(++rolls);
    }
    if (done === "build" || done === "bomb") buildMode = null;
    if (done === "bomb") fell.push(Object.assign({ boom: true }, g.lastBomb));
    const after = g.players[p].bank;
    if (after < before && after >= 1 && after <= 3) flash(after);
    if (done) {
      sfx(kind, t);
      if (done === "siege" && window.Sounds) window.Sounds.play("capture", 0.3);   // the city fell: a short cheer after the ram
      draw();
      Board.spent($("board"), t.key, p, after - before, g.players[p].supply - supplyBefore, after, g.players[p].supply);   // show what the click spent
    } else drawOver();
  }

  // Game over: a big banner over the map with the winner, why, and each side's final numbers.
  function showBanner() {
    bannerShown = true;
    const N = R.NAMES, w = g.winner;
    const why = g.log.find((l) => /surrendered|Turn limit|wins!|out of the game|Stopped after/.test(l)) || "";
    $("winbanner").className = "winbanner" + (w > 0 ? ` p${w}` : "");
    $("wbtitle").textContent = w > 0 ? `🏆 ${N[w]} wins!` : "No winner";
    $("wbwhy").textContent = w > 0 && /wins!$/.test(why) ? `${N[w]} is the last side standing on turn ${g.turn}.` : why;
    $("wbstats").innerHTML = g.order.map((p) => { const s = statsOf(p); return `<span><b style="color:var(--p${p})">${N[p]}</b> ${g.out[p] ? "out" : `${s.cities} cities · ${s.land} land`}</span>`; }).join("");
    if (window.Turns) window.Turns.record(g);        // the final numbers become the charts' last point
    window.EndChart.draw($("wbchart"), g);
    $("winbanner").hidden = false;
    const mine = online ? (online.me ? [online.me] : []) : humans();     // cheer if a human here won, boo if humans lost
    if (mine.length) sfx(w > 0 && mine.includes(w) ? "win" : w > 0 ? "lose" : "");
    if (window.Music) window.Music.play(w > 0 && (!mine.length || mine.includes(w)) ? "victory" : w > 0 ? "defeat" : null);   // music.js: victory tune when you (or a watched computer) win, Taps when you lose, silence for no winner
  }

  // Keep the roll just made (if any) for the Dice card, and any attacking army it cost for the animation.
  function noteRoll(rolls) {
    const r = g.lastRoll;
    if (!r) return;
    lastDice = Object.assign({ rolls }, r);
    fell.push(...r.fell);
  }

  // Big number in the middle of the map when you get down to your last 3, 2, 1 resources.
  function flash(n, empty) {                  // n: the number (or "💰 0" / "⚔ 0" when you ran out)
    const f = $("flash");
    f.textContent = n;
    f.classList.toggle("low", n === 1 || !!empty);
    f.classList.remove("show");
    void f.offsetWidth;                       // restart the animation
    f.classList.add("show");
  }

  function setBuild(kind) {
    if (!canAct()) return;
    buildMode = buildMode === kind ? null : kind;
    drawOver();
  }

  // Turn timer: runs only while a human can act (not behind the pass-the-screen cover); at 0 the turn ends by itself.
  function startClock() { deadline = turnSecs && canAct() ? Date.now() + turnSecs * 1000 : 0; tick(); }
  function tick() {
    const el = $("timer");
    if (!deadline || !g || !canAct()) { el.hidden = true; return; }
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    el.hidden = false;
    el.className = `timer p${g.current}` + (left <= 10 ? " low" : "");
    el.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (left === 0) { deadline = 0; if (online) return; g.log.unshift(`${R.NAMES[g.current]} ran out of time.`); endTurn(); }   // online: the server ends it
  }
  setInterval(tick, 250);
  // Game clock by the turn counter: hours and minutes since the game began; it stops when the game ends.
  function gameClock() {
    if (!g || !g.startedAt) return;
    if (g.winner && !g.endedAt) g.endedAt = Date.now();
    const mins = Math.max(0, Math.floor(((g.endedAt || Date.now()) - g.startedAt) / 60000));
    $("gameclock").textContent = `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
  }
  setInterval(gameClock, 5000);

  function endTurn() {
    if (!canAct()) return;
    tapped = null; hover = null;               // a new turn starts with nothing selected
    if (online) {
      pending = true; buildMode = null; deadline = 0; drawOver();
      Net.post(`/api/games/${online.id}/end`).then((r) => { pending = false; if (r.error) $("hint").textContent = r.error; drawOver(); });
      return;
    }
    deadline = 0;
    buildMode = null;
    lastHuman = g.current;
    R.endTurn(g);
    next();
  }

  // After a turn ends: the computer plays, or the next human gets the screen (behind a cover if it changes hands).
  function next() {
    hover = null;
    if (g.winner) { busy = false; return draw(); }
    if (!isHuman(g.current)) return startAi();
    busy = false;
    sfx("yourturn");                                 // a trumpet call: a person's turn begins
    if (humans().length > 1 && lastHuman && lastHuman !== g.current) {
      yourTurn(g.current, `${R.NAMES[g.current]}: pass the screen, then click OK to start.`);
    } else if (turnReport && !(g.tutorial && g.turn === 1)) yourTurn(g.current, `${R.NAMES[g.current]}: turn ${g.turn}.`);
    lastHuman = g.current;
    draw();
    startClock();
  }

  // The big "Your Turn" popup: shown when the turn passes to a person; the map is blocked until they click OK.
  function yourTurn(p, text) {
    curtain = true; hover = null; buildMode = null;
    if (g.map.globe && window.GlobeBoard) window.GlobeBoard.face(g, p);     // a globe turns to show this player's capital
    $("cover").className = `cover p${p}`;
    $("covertitle").textContent = "Your Turn";
    $("covertext").textContent = text || "";
    $("coverstats").innerHTML = turnReport && window.TurnReport ? window.TurnReport.html(g, p) : "";
    $("cover").classList.toggle("with-report", !!$("coverstats").innerHTML);   // a report: smaller title, box scrolls if tall
    $("cover").hidden = false;
    setTimeout(() => $("coverok").focus(), 50);
  }
  function closeTurnPopup() {
    if ($("cover").hidden) return;
    curtain = false; $("cover").hidden = true;
    draw(); if (!online) startClock(); else tick();
  }

  // The computer plays the side whose turn it is, one move at a time.
  function startAi() {
    busy = true;
    draw();
    const game = run;
    setTimeout(() => aiStep(game), demo() ? DEMO_DELAY : AI_DELAY);
  }

  function aiStep(game) {
    if (game !== run) return;                  // a new game was started meanwhile
    const m = AI.nextMove(g, g.current);
    const did = m && R.act(g, g.current, m.tile, m.mode);
    if (did) {
      if (did === "bomb") fell.push(Object.assign({ boom: true }, g.lastBomb)); else noteRoll(1);
      if (did === "attack" || did === "siege" || did === "miss" || did === "bomb") sfx(did === "bomb" ? "bomb" : "attack");   // computer attacks are heard too (not its placing or picking up)
      draw();
      setTimeout(() => aiStep(game), demo() ? DEMO_DELAY : AI_DELAY);
      return;
    }
    if (!g.winner) R.endTurn(g);
    if (demo() && !g.winner && g.turn > DEMO_TURNS) { g.log.unshift(`Stopped after ${DEMO_TURNS} turns: no winner.`); g.winner = -1; }
    next();
  }

  // Globe maps: dragging the board turns the ball (flat maps: dragging moves the view).
  const globeSpin = () => Camera.setSpin(g && g.map.globe ? (dx, dy) => Board.spin($("board"), dx, dy) : null);

  function newGame(seed, size, seats, timer, limit, shape, vis) {
    vis = vis || {};                               // {fogOff, fov}: the fog options from the setup screen
    if (seed === undefined || isNaN(seed)) seed = Math.floor(Math.random() * 99999) + 1;
    turnSecs = timer > 0 ? timer : 0; deadline = 0;
    if (window.TurnReport) window.TurnReport.reset();
    run++;
    const Z = R.SIZES[size] || R.SIZES.medium;
    const sp = window.AIStyles.split(seats);       // setup values -> human / computer / off seats + computer styles
    g = R.newGame(seed, { size, shape, layout: vis.layout, scenario: vis.scenario, custom: vis.custom || null, rules: vis.rules || null, fogOff: !!vis.fogOff, fov: !!vis.fov, startCities: vis.startCities || null, seats: sp.seats, turnLimit: limit === undefined || isNaN(limit) ? (vis.scenario ? 0 : Z.turns) : limit });   // a scenario brings its own turn limit
    g.styles = sp.styles; g.tutorial = !!vis.tutorial;
    hover = null; tapped = null; busy = false; buildMode = null; curtain = false; lastHuman = 0; lastDice = null; fell = [];
    bannerShown = false; $("winbanner").hidden = true;
    $("cover").hidden = true;
    const code = [1, 2, 3, 4].map((p) => LETTER[seatValue(p)] || "-").join("");
    try { history.replaceState(null, "", `?seed=${seed}&size=${g.size}&seats=${code}&limit=${g.turnLimit}` + (g.shape === "globe" ? "&shape=globe" : "") + (g.layout === "random" ? "&layout=random" : "") + (g.scenario ? `&scenario=${g.scenario}` : "") + (g.custom && window.MapOptions ? `&map=${window.MapOptions.code(g.custom)}` : "") + (g.rules && window.GameOptions ? `&rules=${window.GameOptions.code(g.rules)}` : "") + (g.fogOff ? "&fog=off" : "") + (g.fov ? "" : "&fov=off") + (turnSecs ? `&timer=${turnSecs}` : "") + (menuUI ? "" : "&menu=0") + (g.tutorial ? "&tutorial=1" : "")); } catch (_) { /* a page that may not change its address: play on */ }
    Camera.resetFingers(); Camera.setWorld(Board.worldBox(g)); globeSpin();
    if (window.ScenarioInfo) window.ScenarioInfo.howto(g.scenario);
    if (window.Music && !$("setup").open) window.Music.play("game");   // music.js: Restart this map etc. (the New game screen switches itself when it closes)
    next();
  }

  // The tutorial game (tutorial.js): a fixed small map, two Easy computers, a message for the first round.
  function startTutorial() {
    const T = window.Tutorial.GAME;
    $("menu").open = false; turnReport = true; if ($("setup").open) $("setup").close();
    newGame(T.seed, T.size, T.seats, 0, undefined, T.shape, T.options);
  }

  // ---------- Online games: the server is the referee; we draw what it sends and send it our clicks. ----------
  function startOnline(id) {
    document.body.classList.add("online");
    if (window.Music) window.Music.play("game");   // music.js: online games go straight to the map
    $("lobbylink").textContent = "Back to the lobby";
    let first = true;
    Net.follow(id, (view) => {
      if (view.error) { $("turn").textContent = view.error; return !/No such game|no seat/i.test(view.error); }
      const myTurnBefore = online && g && online.started && g.current === online.me && !g.winner;
      online = { id, me: view.me, names: view.names, started: view.started, timer: view.timer };
      g = Net.rebuild(view.game);
      if (first) { Camera.setWorld(Board.worldBox(g)); globeSpin(); first = false; if (window.ScenarioInfo) window.ScenarioInfo.howto(g.scenario); }
      const spent = [];
      for (const e of view.events) {
        for (let i = 0; i < (e.rolls || []).length; i++) { const r = e.rolls[i]; lastDice = Object.assign({ rolls: i + 1 }, r); fell.push(...r.fell); }
        if (e.bomb) fell.push(Object.assign({ boom: true }, e.bomb));
        if (e.by === online.me && e.dBank !== undefined && e.key) spent.push(e);
        if (e.by === online.me && e.kind === "siege" && window.Sounds) window.Sounds.play("capture", 0.3);   // you took a city
        if (e.by !== online.me && ["attack", "siege", "miss", "bomb"].includes(e.kind)) sfx(e.kind === "bomb" ? "bomb" : "attack");   // others' attacks are heard too
      }
      g.lastRoll = lastDice;                  // the last roll you could see, drawn over its hex
      if (hover) hover = g.map.tiles.get(hover.key) || null;
      draw();
      const p = online.me, pl = g.players[p];
      for (const e of spent) {
        Board.spent($("board"), e.key, p, e.dBank, e.dSupply, pl.bank, pl.supply);
        if (e.dBank < 0 && pl.bank >= 1 && pl.bank <= 3) flash(pl.bank);
      }
      const myTurn = online.started && g.current === online.me && !g.winner;
      if (myTurn && !myTurnBefore) {
        sfx("yourturn");
        document.title = "▶ Your turn: Hex Conqueror";
        const by = online.names && online.names[p] ? ` (${online.names[p]})` : "";
        yourTurn(p, `You play ${R.NAMES[p]}${by}. Turn ${g.turn}.`);
      }
      if (!myTurn && curtain) { curtain = false; $("cover").hidden = true; }   // e.g. your time ran out before you clicked OK
      if (!myTurn) document.title = "Hex Conqueror";
      deadline = myTurn && view.timeLeft ? Date.now() + view.timeLeft * 1000 : 0;
      tick();
      return true;
    });
  }

  // Setup screen: fill it from the current game, start a new one from it.
  function openSetup(watch) {
    if (window.Music) window.Music.play("menu");   // music.js: "Battle Theme A" on the New game screen
    // New game always starts from the same choice: a Small flat usual map (Custom map unticked), you against two Easy computers (Turtle).
    $("setsize").value = "small"; $("setshape").value = "flat"; $("setlayout").value = "mirror"; $("setscenario").value = "";
    const START = { 1: "human", 2: "turtle", 3: "turtle", 4: "off" };
    for (const p of [1, 2, 3, 4]) $("seat" + p).value = START[p];
    if (g) {
      $("setfog").value = g.fogOff && !g.tutorial ? "off" : "on"; $("setfov").value = g.fov || g.tutorial ? "on" : "off";   // as in the last game; the tutorial's open map is never carried over
      $("settimer").value = String(turnSecs);
      $("setlimit").value = g.turnLimit === R.SIZES[g.size].turns ? "auto" : [...$("setlimit").options].some((o) => o.value === String(g.turnLimit)) ? String(g.turnLimit) : "auto";
      if (watch) for (const p of [1, 2, 3, 4]) $("seat" + p).value = g.seats[p] === "off" ? "off" : g.seats[p] === "human" ? "balanced" : seatValue(p);
    }
    $("setseed").value = "";
    if (window.MapOptions) window.MapOptions.show(null);              // the Map options box: hidden until Custom map is ticked
    if (window.GameOptions) { window.GameOptions.show(g && g.rules); $("setrules").checked = false; window.GameOptions.refresh(); }   // Game rules: unticked, but last game's numbers kept in the table
    try { scenarioAbout(); } catch (e) { /* not set up yet */ }
    $("setsimple").checked = Board.isSimple();
    $("setreport").checked = true;                 // Previous Turn Report: ticked on every New game screen
    $("setup").showModal();
  }
  // Setup: the historical scenarios (scenarios.js), and what the chosen one is about.
  if (window.Scenarios) for (const sc of window.Scenarios.LIST) { const o = document.createElement("option"); o.value = sc.id; o.textContent = sc.name; $("setscenario").appendChild(o); }
  const scenarioAbout = () => { if (window.ScenarioInfo) window.ScenarioInfo.setup($("setscenario").value); };
  $("setscenario").addEventListener("change", scenarioAbout);
  // Menu: switch simple graphics on or off for this device, and redraw.
  const simpleLabel = () => {                        // the Menu button; the View buttons on the map are in view3d.js
    const on = Board.isSimple();
    $("simplegfx").querySelector(".lbl").textContent = `Simple graphics: ${on ? "on" : "off"}`; $("simplegfx").classList.toggle("off", !on);
  };
  simpleLabel();
  const pinchLabel = () => { $("pinchzoom").querySelector(".lbl").textContent = `Pinch zoom: ${Camera.pinchOn() ? "on" : "off"}`; $("pinchzoom").classList.toggle("off", !Camera.pinchOn()); };
  pinchLabel();
  const soundLabel = () => {                         // the Menu's Sound button and the speaker in the turn bar stay in step
    const on = window.Sounds && !window.Sounds.muted();
    $("soundbtn").querySelector(".lbl").textContent = `Sound: ${on ? "on" : "off"}`; $("soundbtn").classList.toggle("off", !on);   // gold speaker; off adds the red no-sign
    $("tcsound").classList.toggle("off", !on); $("tcsound").title = on ? "Sound effects: on (click to mute)" : "Sound effects: off (click to turn on)";   // drawn speaker; off adds the red no-sign (style.css)
  };
  soundLabel();
  $("soundbtn").addEventListener("click", () => { window.Sounds.setMuted(!window.Sounds.muted()); soundLabel(); $("menu").open = false; });
  $("tcsound").addEventListener("click", (e) => { e.stopPropagation(); window.Sounds.setMuted(!window.Sounds.muted()); soundLabel(); });
  $("pinchzoom").addEventListener("click", () => { Camera.setPinch(!Camera.pinchOn()); pinchLabel(); $("menu").open = false; });
  // Music (music.js): on by default; the Menu button, the turn bar's 🎵 and the New game screen's 🎵 button stay in step.
  const musicLabel = () => {
    const on = !window.Music || window.Music.on();
    $("musicbtn").querySelector(".lbl").textContent = `Music: ${on ? "on" : "off"}`; $("musicbtn").classList.toggle("off", !on);
    $("setmusic").querySelector(".lbl").textContent = `Music: ${on ? "on" : "off"}`; $("setmusic").classList.toggle("off", !on);
    $("tcmusic").classList.toggle("off", !on); $("tcmusic").title = on ? "Music: on (click to stop)" : "Music: off (click to play)";   // the note in the turn bar
  };
  if (window.Music) window.Music.onChange(musicLabel);
  musicLabel();
  const flipMusic = () => { if (window.Music) window.Music.setOn(!window.Music.on()); };
  $("musicbtn").addEventListener("click", () => { flipMusic(); $("menu").open = false; });
  $("setmusic").addEventListener("click", flipMusic);
  $("tcmusic").addEventListener("click", (e) => { e.stopPropagation(); flipMusic(); });
  $("setup").addEventListener("close", () => { if (window.Music) window.Music.play(g && g.winner ? null : "game"); });   // back to the map: game music
  // Credits: who made the game, its inspiration and the music.
  const openCredits = () => { $("menu").open = false; $("credits").showModal(); };
  $("creditsbtn").addEventListener("click", openCredits);
  $("setcredits").addEventListener("click", openCredits);
  $("creditsclose").addEventListener("click", () => $("credits").close());
  const flipSimple = () => { Board.setSimple(!Board.isSimple()); simpleLabel(); if (g) draw(); };
  $("simplegfx").addEventListener("click", () => { flipSimple(); $("menu").open = false; });
  $("setupform").addEventListener("submit", (e) => {
    e.preventDefault();
    const seats = {};
    for (const p of [1, 2, 3, 4]) seats[p] = $("seat" + p).value;
    if ([1, 2, 3, 4].filter((p) => seats[p] !== "off").length < 2) { $("setuperr").textContent = "Pick at least two seats."; return; }
    $("setuperr").textContent = "";
    $("setup").close();
    Board.setSimple($("setsimple").checked);
    turnReport = $("setreport").checked;           // this game only: the next New game screen ticks it again
    const lim = $("setlimit").value;
    if (!$("setcustom").checked && !$("setscenario").value) { $("setlayout").value = "mirror"; $("setseed").value = ""; }   // Map options: Simple = the chosen size and type with the usual layout and amounts
    newGame(parseInt($("setseed").value, 10), $("setsize").value, seats, parseInt($("settimer").value, 10), lim === "auto" ? undefined : parseInt(lim, 10), $("setshape").value,
      { fogOff: $("setfog").value === "off", fov: $("setfov").value === "on", layout: $("setlayout").value, scenario: $("setscenario").value, custom: window.MapOptions ? window.MapOptions.read() : null, rules: window.GameOptions ? window.GameOptions.read() : null });
  });
  $("setupcancel").addEventListener("click", () => $("setup").close());

  $("endturn").addEventListener("click", endTurn);
  // The Menu button's list closes after picking something, or clicking anywhere else.
  $("menu").addEventListener("click", (e) => { if (e.target.closest(".menu-items button, .menu-items a")) $("menu").open = false; });
  document.addEventListener("click", (e) => { if (!e.target.closest("#menu")) $("menu").open = false; });
  Extras.surrender($("surrender"), { state: () => ({ g, online, mine: canAct() }), done: () => { deadline = 0; draw(); } });
  $("newgame").addEventListener("click", () => openSetup(false));
  for (const id of ["tutorial", "settutorial"]) $(id).addEventListener("click", startTutorial);
  $("replay").addEventListener("click", () => g.tutorial ? startTutorial() : newGame(g.seed, g.size, Object.fromEntries([1, 2, 3, 4].map((p) => [p, seatValue(p)])), turnSecs, g.turnLimit, g.shape, { fogOff: g.fogOff, fov: g.fov, layout: g.layout, scenario: g.scenario, custom: g.custom }));
  $("watch").addEventListener("click", () => openSetup(true));
  $("wbnew").addEventListener("click", () => { $("winbanner").hidden = true; if (online) location.href = "lobby.html"; else openSetup(false); });
  $("wbmap").addEventListener("click", () => { $("winbanner").hidden = true; });
  $("coverok").addEventListener("click", closeTurnPopup);
  Camera.attach($("board"), { zoomIn: $("zoomin"), zoomOut: $("zoomout"), fit: $("zoomfit") });
  Minimap.attach($("minimap"));
  Camera.onChange(() => { if (window.HexMenu) window.HexMenu.place(); });
  Camera.onChange(Minimap.frame);
  if (window.GlobeBoard) window.GlobeBoard.onTurn(() => drawOver());      // the globe turned: move the rings and dice with it
  // One set of listeners on the whole board; the hex under the pointer is found from its data-key.
  // Mouse and touch work the same way (nothing happens on hover): the first click or tap on a hex selects it and shows
  // what it would do (cost, dice, odds); a second click on the same hex does it. Clicking another hex selects that one.
  $("board").addEventListener("click", (e) => {
    if (Camera.wasDrag()) return;
    const grp = e.target.closest ? e.target.closest("g.hex") : null;
    const t = grp ? g.map.tiles.get(grp.getAttribute("data-key")) : null;
    if (!t) { tapped = null; hover = null; drawOver(); return; }   // clicked off the map: clear the selection
    if (tooSoon()) return;                     // too soon after the last click (busy page or a double / triple click)
    if (!tapped || t.key !== tapped.key) { tapped = t; hover = t; sfx("select"); drawOver(); quiet(250); return; }   // compared by position: online games rebuild the map after every move
    hover = t; clickHex(t); quiet(450);        // stays selected, so more clicks on the same hex (more dice rolls) act, after a short pause
  });
  document.querySelectorAll(".bbtn").forEach((btn) => btn.addEventListener("click", () => setBuild(btn.dataset.kind)));
  $("board").addEventListener("contextmenu", (e) => { if (buildMode) { e.preventDefault(); buildMode = null; drawOver(); } });
  document.addEventListener("keydown", (e) => {
    if ($("setup").open) return;
    if (!$("cover").hidden) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); closeTurnPopup(); } return; }   // Enter means OK here, never End turn
    if (e.key === "Escape") { buildMode = null; tapped = null; hover = null; drawOver(); }   // Esc: cancel building and clear the selection
    if (e.key === "e" || e.key === "E" || e.key === "Enter") endTurn();
    if ((e.key === "n" || e.key === "N") && !online) openSetup(false);
  });
  const params = new URLSearchParams(location.search);
  const code = (params.get("seats") || "hc--").padEnd(4, "-");
  const seats = {};
  [1, 2, 3, 4].forEach((p, i) => { seats[p] = FROM[code[i]] || "off"; });
  const fresh = ![...params.keys()].some((k) => k !== "menu");   // ?menu=1 alone still counts as a plain visit                  // a plain visit (no map in the address): small map against two Easy computers, New game screen first
  if (fresh) { seats[2] = "turtle"; seats[3] = "turtle"; }
  if (params.get("watch") === "1") { seats[1] = "balanced"; seats[2] = "balanced"; }
  if (/^[a-f0-9]{10}$/.test(params.get("online") || "")) startOnline(params.get("online"));
  else if (params.get("tutorial") === "1") startTutorial();
  else newGame(parseInt(params.get("seed"), 10), params.get("size") || (fresh ? "small" : "medium"), seats, parseInt(params.get("timer"), 10), parseInt(params.get("limit"), 10), params.get("shape") || "flat",
    { fogOff: params.get("fog") === "off", fov: params.get("fov") !== "off", layout: params.get("layout") === "random" ? "random" : "mirror", scenario: params.get("scenario") || "", custom: window.MapOptions ? window.MapOptions.parse(params.get("map")) : null, rules: window.GameOptions ? window.GameOptions.parse(params.get("rules")) : null });   // field of view is on unless the address says fov=off
  if ((params.get("setup") === "1" || fresh) && !params.get("online")) openSetup(false);   // from the lobby's Single player button: pick seats, size and styles first
})();
