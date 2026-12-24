/*
MODULE: net.js
ROLE: Library (used by game.js and lobby.js)
PURPOSE: Talks to the Hex Expansion server for online games: asks who you are, lists and makes games, sends your clicks and End turn, and keeps waiting for news of a game (the server answers as soon as anything changes, or after 25 seconds). Turns the game copy the server sends (only what your side can see) back into the shape the drawing code expects. On this machine only, ?as=name in the address lets one computer pretend to be another player, to test two seats in two browser tabs.
INPUT: Net.get(path); Net.post(path, body); Net.follow(game id, onView(view)); Net.rebuild(snapshot) -> game.
OUTPUT: window.Net = {get, post, follow, rebuild, as}. Requests carry X-Hex: 1 (and X-Hex-As when testing).
DEPENDENCIES: none (the browser's fetch).

*/
(function () {
  "use strict";
  const params = new URLSearchParams(location.search);
  if (params.get("as") !== null) sessionStorage.setItem("hexAs", params.get("as"));
  const as = sessionStorage.getItem("hexAs") || "";

  function headers(json) {
    const h = { "X-Hex": "1" };
    if (as) h["X-Hex-As"] = as;
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  async function get(path) {
    const res = await fetch(path, { headers: headers(false), cache: "no-store" });
    const body = await res.json().catch(() => ({ error: `Server answered ${res.status}.` }));
    return body;
  }

  async function post(path, data) {
    const res = await fetch(path, { method: "POST", headers: headers(true), body: JSON.stringify(data || {}) });
    return res.json().catch(() => ({ error: `Server answered ${res.status}.` }));
  }

  // Keep asking for news of game `id`; each answer goes to onView. Stops when onView returns false.
  function follow(id, onView) {
    let since = 0;
    (async function loop() {
      for (;;) {
        let view;
        try { view = await get(`/api/games/${id}?since=${since}`); } catch (e) { view = { error: "Lost touch with the server: trying again…", retry: true }; }
        if (onView(view) === false) return;
        if (view.error) { await new Promise((r) => setTimeout(r, 3000)); continue; }
        since = view.v;
      }
    })();
  }

  // The server's copy -> a game the rules and drawing code can use (tile lookup and fog rebuilt).
  function rebuild(s) {
    s.map.tiles = new Map(s.map.list.map((t) => [t.key, t]));
    const fog = {};
    for (const p of Object.keys(s.fog || {})) fog[p] = { see: new Set(s.fog[p].see), mem: new Map(s.fog[p].mem) };
    s.fog = fog;
    return s;
  }

  window.Net = { get, post, follow, rebuild, as };
})();
