/*
MODULE: scenario-thirtyyears1618.js
ROLE: Data (a historical scenario, read by scenarios.js)
PURPOSE: The Thirty Years' War, 1618: the Habsburgs against France and Sweden over the Holy Roman Empire.
         Blue = France, Red = Spain (with Portugal, the Spanish Netherlands, Franche-Comté, Milan, Naples, Sicily,
         Sardinia), Orange = Habsburg Austria (Austria, Tyrol, Royal Hungary, Bohemia and Silesia), Purple = Sweden (Finland starts neutral). The wild holds the German states (Saxony, Bavaria, Brandenburg, the Palatinate),
         Denmark-Norway, the Dutch, England, Poland-Lithuania, Muscovy, the Ottomans and the Italian states.
         Uses the shared map of Europe (geo-europe.js); borders and cities as in 1618, approximately.
INPUT: none (scenarios.js turns it into a hex map).
OUTPUT: window.SCENARIOS["thirtyyears1618"]: the same fields as scenario-europe1805.js.
DEPENDENCIES: geo-europe.js (window.GEO_EUROPE).
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});
  const E = window.GEO_EUROPE;

  S.thirtyyears1618 = {
    id: "thirtyyears1618",
    name: "Thirty Years' War, 1618",
    about: "Bohemia revolts and the Empire burns. Orange Austria and Red Spain (the Habsburgs) against Blue France and Purple Sweden; the German states, Denmark, the Dutch, England, Poland and the Ottomans are the wild.",
    history: "In May 1618 Protestant nobles in Prague threw two of the Emperor's officials out of a castle window, and Bohemia rose against the Catholic Habsburgs. Austria, helped by its Habsburg cousins in Spain, crushed the revolt at the White Mountain in 1620, and the war spread across Germany. Denmark came in and was beaten; then Gustavus Adolphus of Sweden landed in 1630, won at Breitenfeld and died winning at Lützen. In 1635 Catholic France joined the Protestants against the Habsburgs, because power mattered more than religion. Peace came at Westphalia in 1648, after armies had left parts of Germany with a third fewer people.",
    sides: { 1: "France", 2: "Spain", 3: "Austria", 4: "Sweden", 5: "the neutrals" },
    grid: { lon0: -10.5, lat0: 61.0, dlon: 1.4, dlat: 0.8, cols: 37, rows: 32 },
    turns: 100,
    land: E.land,
    water: E.water,
    regions: {
      1: [[-6, 44], [-1.8, 43.3], [-0.5, 42.8], [1.9, 42.7], [3.0, 43.1], [4.6, 43.4], [7.0, 43.6], [6.9, 44.5], [6.6, 45.0], [5.8, 45.5], [5.4, 46.4],
        [5.2, 47.2], [5.6, 47.6], [5.5, 48.0], [5.6, 48.7], [6.2, 49.1], [5.4, 49.6], [4.9, 49.8], [4.2, 49.9], [3.1, 50.0], [1.6, 50.4], [1.8, 50.95],
        [-0.5, 50.0], [-6, 48.7]],
      2: [
        [[-10.5, 35.5], [-10.5, 44.5], [-1.8, 43.6], [-1.8, 43.3], [-0.5, 42.8], [1.9, 42.7], [3.0, 43.1], [4.0, 43.0], [4.0, 35.5]],    // Spain and Portugal
        [[2.5, 51.1], [3.4, 51.4], [4.4, 51.35], [5.9, 51.2], [6.1, 50.6], [6.2, 49.6], [5.8, 49.5], [4.9, 49.8], [4.2, 49.9], [3.1, 50.0], [1.9, 50.5]],   // Spanish Netherlands
        [[5.4, 46.4], [6.1, 46.4], [6.9, 47.4], [6.4, 47.9], [5.6, 47.6], [5.2, 47.2]],                                   // Franche-Comté
        [[8.5, 45.9], [9.4, 46.3], [10.5, 45.9], [10.4, 45.1], [9.5, 44.9], [8.6, 45.2]],                                 // Milan
        [[13.0, 41.2], [13.5, 41.8], [13.0, 42.4], [13.9, 42.9], [19.0, 40.5], [17.0, 37.5], [15.5, 37.5]],               // Naples
        [[12.0, 36.4], [16.0, 36.4], [16.0, 38.4], [12.0, 38.4]], [[8.0, 38.8], [10.0, 38.8], [10.0, 41.3], [8.0, 41.3]],  // Sicily, Sardinia
      ],
      3: [[[12.1, 50.2], [12.5, 50.4], [14.3, 51.0], [15.0, 51.0], [16.4, 51.8], [18.2, 51.4], [18.8, 50.0], [17.2, 48.9], [16.9, 48.6], [15.0, 49.0], [13.8, 48.7], [12.4, 49.1]],   // Bohemia and Silesia
        [[9.6, 47.5], [10.5, 47.3], [13.0, 47.5], [13.8, 48.7], [15.0, 49.0], [16.9, 48.6], [17.2, 48.9], [19.0, 49.4], [21.0, 49.4], [22.0, 48.6],
        [20.5, 48.0], [18.6, 47.4], [17.5, 46.0], [16.5, 45.5], [15.6, 44.9], [14.5, 45.2], [13.8, 45.6], [13.4, 46.0], [12.4, 46.6], [11.0, 45.9],
        [10.5, 46.0], [10.5, 46.6]]],
      4: [
        [[12.0, 62], [12.3, 59.9], [11.9, 59.0], [11.8, 58.0], [12.5, 57.3], [13.5, 56.9], [14.7, 56.5], [15.9, 56.3], [16.4, 56.6], [19, 57], [19, 62]],   // Sweden
      ],
    },
    // Head starts: Austria is small and faces the Bohemian revolt at once; Spain is spread thin; Sweden is safe beyond the sea.
    start: { 1: { bank: 16, supply: 8 }, 2: { bank: 24, supply: 12 }, 3: { bank: 0, supply: 0 }, 4: { bank: 12, supply: 6 } },
    bonus: { 1: 10, 2: 6 },
    testing: { games: 708, finalGames: 100, shares: { 1: 26, 2: 33, 3: 18, 4: 23 }, changes: "To even things out, Bohemia and Hungary are in revolt (Prague, Breslau, Kassa and Pressburg begin unclaimed), Spain holds Genoa, and France and Spain get extra income each turn." },
    labels: [
      ["FRANCE", 2.6, 47.0, 1, true], ["SPAIN", -4.0, 40.0, 2, true], ["AUSTRIA", 15.0, 47.4, 3, true], ["SWEDEN", 15.0, 59.0, 4, true],
      ["PORTUGAL", -8.2, 39.6, 2], ["SPANISH NETH.", 4.4, 50.6, 2], ["MILAN", 9.5, 45.5, 2], ["NAPLES", 15.8, 40.8, 2], ["FINLAND", 26.0, 61.0, 0], ["ESTONIA", 25.5, 58.7, 0],
      ["HOLY ROMAN EMPIRE", 10.5, 50.6, 0, true], ["POLAND-LITHUANIA", 24.5, 52.6, 0, true], ["OTTOMAN EMPIRE", 30.0, 39.0, 0, true], ["MUSCOVY", 35.0, 55.5, 0, true],
      ["ENGLAND", -1.5, 52.6, 0, true], ["BOHEMIA", 14.6, 49.9, 3], ["SAXONY", 13.0, 51.2, 0], ["BAVARIA", 11.6, 48.6, 0], ["BRANDENBURG", 13.5, 52.6, 0],
      ["PALATINATE", 8.0, 49.6, 0], ["DENMARK-NORWAY", 9.5, 56.2, 0], ["DUTCH REP.", 5.6, 52.4, 0], ["VENICE", 12.0, 45.6, 0], ["PAPAL STATES", 12.7, 42.7, 0],
      ["SAVOY", 7.4, 45.0, 0], ["TRANSYLVANIA", 23.5, 46.5, 0], ["SCOTLAND", -4.0, 56.8, 0], ["IRELAND", -8.0, 52.9, 0], ["LORRAINE", 6.3, 48.5, 0],
    ],
    hills: E.hills,
    forests: E.forests,
    // [name, longitude, latitude, seat (0 = the wild), capital (the gold city)]
    cities: [
      ["Paris", 2.35, 48.85, 1, true], ["Lyon", 4.8, 45.8, 1], ["Marseille", 5.4, 43.3, 1], ["Bordeaux", -0.6, 44.8, 1], ["Rouen", 1.1, 49.44, 1],
      ["Toulouse", 1.44, 43.6, 1], ["Nantes", -1.55, 47.2, 1], ["Dijon", 5.04, 47.32, 1], ["Metz", 6.18, 49.12, 1],
      ["Madrid", -3.7, 40.42, 2, true], ["Lisbon", -9.14, 38.72, 2], ["Seville", -5.98, 37.39, 2], ["Barcelona", 2.17, 41.39, 2], ["Brussels", 4.35, 50.85, 2],
      ["Milan", 9.19, 45.46, 2], ["Naples", 14.27, 40.85, 2], ["Palermo", 13.36, 38.12, 2], ["Besançon", 6.02, 47.24, 2],
      ["Vienna", 16.37, 48.2, 3, true], ["Graz", 15.44, 47.07, 3], ["Innsbruck", 11.4, 47.27, 3], ["Linz", 14.29, 48.31, 3], ["Trieste", 13.77, 45.65, 3],
      ["Kassa", 21.26, 48.72, 0], ["Zagreb", 15.98, 45.81, 3], ["Pressburg", 17.1, 48.14, 0],
      ["Stockholm", 18.07, 59.33, 4, true], ["Gothenburg", 11.97, 57.71, 4], ["Kalmar", 16.36, 56.66, 4], ["Åbo", 22.27, 60.45, 0], ["Helsingfors", 24.94, 60.17, 0],
      ["Reval", 24.75, 59.44, 0], ["Narva", 28.19, 59.38, 0], ["Viborg", 28.73, 60.71, 0], ["Norrköping", 16.18, 58.59, 4],
      ["Prague", 14.42, 50.08, 0], ["Dresden", 13.74, 51.05, 0], ["Munich", 11.58, 48.14, 0], ["Berlin", 13.4, 52.52, 0], ["Heidelberg", 8.69, 49.4, 0],
      ["Cologne", 6.95, 50.94, 0], ["Hamburg", 10.0, 53.55, 0], ["Magdeburg", 11.63, 52.13, 0], ["Nuremberg", 11.08, 49.45, 0], ["Breslau", 17.04, 51.11, 0],
      ["Amsterdam", 4.9, 52.4, 0], ["London", -0.1, 51.5, 0], ["Edinburgh", -3.2, 55.95, 0], ["Dublin", -6.25, 53.35, 0], ["Copenhagen", 12.57, 55.68, 0],
      ["Christiania", 10.75, 59.91, 0], ["Warsaw", 21.0, 52.23, 0], ["Kraków", 19.94, 50.06, 0], ["Danzig", 18.65, 54.35, 0], ["Königsberg", 20.5, 54.7, 0],
      ["Riga", 24.1, 56.95, 0], ["Vilna", 25.28, 54.69, 0], ["Lemberg", 24.03, 49.84, 0], ["Moscow", 37.62, 55.75, 0], ["Smolensk", 32.05, 54.78, 0],
      ["Kiev", 30.52, 50.45, 0], ["Novgorod", 31.27, 58.52, 0], ["Buda", 19.04, 47.5, 0], ["Belgrade", 20.46, 44.8, 0], ["Klausenburg", 23.6, 46.77, 0],
      ["Constantinople", 28.98, 41.0, 0], ["Athens", 23.73, 37.98, 0], ["Bucharest", 26.1, 44.43, 0], ["Sofia", 23.32, 42.7, 0], ["Venice", 12.33, 45.44, 0],
      ["Rome", 12.5, 41.9, 0], ["Florence", 11.25, 43.77, 0], ["Genoa", 8.93, 44.41, 2], ["Turin", 7.69, 45.07, 0], ["Zurich", 8.54, 47.37, 0],
      ["Nancy", 6.18, 48.69, 0], ["Algiers", 3.06, 36.75, 0], ["Tunis", 10.18, 36.8, 0], ["Smyrna", 27.14, 38.42, 0], ["Ankara", 32.85, 39.93, 0],
      ["Bakhchysarai", 33.86, 44.75, 0],
    ],
  };
})();
