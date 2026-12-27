/*
MODULE: scenario-europe1805.js
ROLE: Data (a historical scenario, read by scenarios.js)
PURPOSE: Napoleonic Europe, 1805 (the War of the Third Coalition): the map of Europe drawn from real coastlines (longitude /
         latitude outlines), with mountains, forests, the great powers' lands and their real cities, named.
         Blue = France (with its client states in the Low Countries and northern Italy), Red = Britain (with Ireland),
         Orange = Austria (the Habsburg lands), Purple = Russia. The wild holds everything else: Prussia, Spain, the
         Ottoman Empire, Sweden, Denmark, and the German and Italian states.
         Outlines are hand-made approximations at about 100 km per hex: good enough for a game, not for navigation.
INPUT: none (scenarios.js turns it into a hex map).
OUTPUT: window.SCENARIOS["europe1805"] = {id, name, about, sides {1..5: name}, grid {lon0, lat0, dlon, dlat, cols, rows},
        land [[lon, lat]...][] (outlines that are land), water [[lon, lat]...][] (outlines cut back out of the land),
        regions {seat: outline} (each side's starting land), separate [seat...] (sides whose land must not touch anyone's
        across a narrow strait), hills / forests [[lon, lat]...] (one hex each), cities [[name, lon, lat, seat (0 = wild),
        capital?]], turns (turn limit)}.
DEPENDENCIES: geo-europe.js (window.GEO_EUROPE: the outlines, mountains and forests).
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});

  const E = window.GEO_EUROPE;          // the shared map of Europe (geo-europe.js)

  S.europe1805 = {
    id: "europe1805",
    name: "Napoleonic Europe, 1805",
    about: "The War of the Third Coalition. Blue France faces Red Britain, Orange Austria and Purple Russia; Prussia, Spain, the Ottomans and the smaller states are the wild, there to be won.",
    history: "In 1804 Napoleon crowned himself Emperor of the French. Britain, Austria and Russia joined in the Third Coalition to stop him. On 21 October 1805 Nelson destroyed the French and Spanish fleets at Trafalgar, so France could never invade Britain. On land Napoleon struck first: he trapped an Austrian army at Ulm that same month, took Vienna, and on 2 December crushed the Austrians and Russians together at Austerlitz. By the end of the year Austria had made peace, and Prussia, which had stayed out, would be beaten the next year. Can you do better than the allies did?",
    sides: { 1: "France", 2: "Britain", 3: "Austria", 4: "Russia", 5: "the neutrals" },
    grid: { lon0: -10.5, lat0: 61.0, dlon: 1.4, dlat: 0.8, cols: 37, rows: 32 },
    turns: 100,
    land: E.land,
    water: E.water,
    regions: {
      1: [[-6, 44], [-1.8, 43.3], [-0.5, 42.8], [3.2, 42.3], [7.6, 43.7], [8.0, 44.0], [9.9, 44.2], [10.3, 44.0], [11.0, 44.3], [12.3, 43.9],
        [12.4, 44.8], [11.3, 45.1], [11.2, 46.0], [10.4, 46.4], [9.3, 46.3], [8.5, 46.0], [7.0, 45.9], [6.1, 46.2], [6.8, 47.4], [7.6, 47.6],
        [8.2, 49.0], [8.3, 49.9], [7.6, 50.3], [6.9, 50.9], [6.2, 51.8], [7.2, 52.3], [7.2, 53.6], [4.5, 53.6], [1.8, 51.3], [-0.5, 50.0], [-6, 48.7]],
      2: [[-11, 49.8], [-1.0, 50.3], [1.4, 50.85], [1.75, 51.5], [2.2, 53], [2, 62], [-11, 62]],
      3: [[9.6, 47.5], [10.5, 47.3], [12.9, 47.7], [13.8, 48.6], [12.4, 49.1], [12.1, 50.2], [12.5, 50.4], [14.3, 51.0], [15.0, 51.0], [16.7, 50.3],
        [18.0, 50.0], [18.8, 49.9], [19.4, 50.3], [20.0, 50.8], [21.0, 51.2], [22.0, 52.2], [23.5, 52.0], [24.0, 51.0], [26.2, 49.5], [26.0, 48.3],
        [25.3, 47.8], [26.2, 47.0], [26.0, 46.0], [25.5, 45.4], [23.0, 44.6], [22.4, 44.7], [21.0, 44.8], [19.5, 44.9], [19.0, 44.8], [17.0, 45.2],
        [16.0, 45.0], [15.6, 44.3], [15.2, 44.3], [14.5, 45.2], [13.7, 45.7], [12.3, 45.3], [12.4, 44.9], [11.3, 45.1], [11.2, 46.0], [10.4, 46.6]],
      4: [[21.0, 55.6], [22.8, 54.4], [23.5, 53.5], [23.6, 52.4], [24.0, 51.0], [26.2, 49.5], [26.6, 48.3], [28.5, 48.1], [29.6, 46.8], [30.2, 46.3],
        [31.8, 46.3], [32.5, 45.5], [33.5, 44.3], [36.7, 45.3], [38.5, 46.9], [42, 47.0], [42, 62], [28.6, 62], [28.7, 60.6], [30.5, 59.8],
        [28.0, 59.3], [23.0, 59.3], [21.3, 57.0]],
    },
    separate: [2],
    // Head starts to even out the positions: Austria and France sit between enemies, Russia's back is safe.
    start: { 1: { bank: 20, supply: 10 }, 2: { bank: 4, supply: 2 }, 3: { bank: 30, supply: 15 }, 4: { bank: 0, supply: 0 } },
    bonus: { 1: 6, 2: 6, 3: 24 },
    testing: { games: 904, finalGames: 100, shares: { 1: 24, 2: 30, 3: 19, 4: 28 }, changes: "To even things out, Russia starts without its western cities (Kiev, Smolensk, Riga, Minsk and Vilna begin unclaimed), Britain holds Hanover and Lisbon, Austria starts with Munich, Dresden, Belgrade, Warsaw and Breslau and a bigger head start, and France, Britain and Austria get extra income each turn from their allies." },
    // Country names written across the land: [name, longitude, latitude, seat (0 = neutral), big?]
    labels: [
      ["FRANCE", 2.6, 47.0, 1, true], ["BRITAIN", -2.2, 53.2, 2, true], ["AUSTRIA", 19.0, 48.4, 3, true], ["RUSSIA", 33.5, 55.5, 4, true],
      ["PRUSSIA", 16.0, 53.2, 0, true], ["SPAIN", -4.0, 40.0, 0, true], ["OTTOMAN EMPIRE", 33.0, 38.8, 0, true], ["SWEDEN", 15.0, 58.6, 0, true],
      ["IRELAND", -8.0, 52.9, 2], ["HOLLAND", 5.6, 52.4, 1], ["ITALY", 10.0, 45.0, 1], ["PORTUGAL", -8.2, 39.6, 0], ["DENMARK", 9.2, 56.1, 0],
      ["NORWAY", 8.0, 60.6, 0], ["BAVARIA", 11.6, 48.9, 0], ["SAXONY", 13.0, 51.3, 0], ["SWITZERLAND", 8.0, 46.9, 0], ["NAPLES", 15.6, 40.9, 0],
      ["PAPAL STATES", 12.7, 42.7, 0], ["RUMELIA", 23.5, 42.2, 0], ["WALLACHIA", 25.5, 44.6, 0],
    ],
    hills: E.hills,
    forests: E.forests,
    // [name, longitude, latitude, seat (0 = the wild), capital (the gold city)]
    cities: [
      ["Paris", 2.35, 48.85, 1, true], ["Lyon", 4.8, 45.8, 1], ["Marseille", 5.4, 43.3, 1], ["Bordeaux", -0.6, 44.8, 1], ["Brest", -4.5, 48.4, 1],
      ["Brussels", 4.35, 50.85, 1], ["Amsterdam", 4.9, 52.4, 1], ["Milan", 9.2, 45.5, 1], ["Strasbourg", 7.75, 48.6, 1],
      ["London", -0.1, 51.5, 2, true], ["Edinburgh", -3.2, 55.95, 2], ["Dublin", -6.25, 53.35, 2], ["Liverpool", -3.0, 53.4, 2],
      ["Bristol", -2.6, 51.45, 2], ["Plymouth", -4.1, 50.4, 2], ["Newcastle", -1.6, 54.97, 2], ["Cork", -8.5, 51.9, 2],
      ["Vienna", 16.37, 48.2, 3, true], ["Prague", 14.42, 50.08, 3], ["Buda", 19.04, 47.5, 3], ["Venice", 12.33, 45.44, 3], ["Kraków", 19.94, 50.06, 3],
      ["Lemberg", 24.03, 49.84, 3], ["Trieste", 13.77, 45.65, 3], ["Innsbruck", 11.4, 47.27, 3], ["Klausenburg", 23.6, 46.77, 3],
      ["St Petersburg", 30.3, 59.94, 4, true], ["Moscow", 37.62, 55.75, 4], ["Riga", 24.1, 56.95, 0], ["Vilna", 25.28, 54.69, 0], ["Kiev", 30.52, 50.45, 0],
      ["Minsk", 27.56, 53.9, 0], ["Smolensk", 32.05, 54.78, 0], ["Odessa", 30.73, 46.48, 0], ["Sevastopol", 33.52, 44.6, 0],
      ["Berlin", 13.4, 52.52, 0], ["Königsberg", 20.5, 54.7, 0], ["Warsaw", 21.0, 52.23, 3], ["Hamburg", 10.0, 53.55, 0], ["Munich", 11.58, 48.14, 3],
      ["Dresden", 13.74, 51.05, 3], ["Copenhagen", 12.57, 55.68, 0], ["Stockholm", 18.07, 59.33, 0], ["Madrid", -3.7, 40.42, 0],
      ["Lisbon", -9.14, 38.72, 2], ["Barcelona", 2.17, 41.39, 0], ["Seville", -5.98, 37.39, 0], ["Rome", 12.5, 41.9, 0], ["Naples", 14.27, 40.85, 0],
      ["Florence", 11.25, 43.77, 0], ["Zurich", 8.54, 47.37, 0], ["Constantinople", 28.98, 41.0, 0], ["Athens", 23.73, 37.98, 0],
      ["Belgrade", 20.46, 44.8, 3], ["Bucharest", 26.1, 44.43, 0], ["Sofia", 23.32, 42.7, 0], ["Christiania", 10.75, 59.91, 0],
      ["Palermo", 13.36, 38.12, 0], ["Ankara", 32.85, 39.93, 0], ["Smyrna", 27.14, 38.42, 0], ["Algiers", 3.06, 36.75, 0], ["Tunis", 10.18, 36.8, 0],
      ["Danzig", 18.65, 54.35, 0], ["Breslau", 17.04, 51.11, 3], ["Hanover", 9.73, 52.37, 2],
    ],
  };
})();
