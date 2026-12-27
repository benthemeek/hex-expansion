/*
MODULE: scenario-sevenyears1756.js
ROLE: Data (a historical scenario, read by scenarios.js)
PURPOSE: The Seven Years' War in Europe, 1756: Frederick the Great's Prussia against the great coalition.
         Blue = Prussia (Brandenburg, Pomerania, Silesia, East Prussia cut off beyond Polish land, occupied Saxony and allied Hanover),
         Orange = Austria (Austria, Bohemia, Hungary, the Austrian Netherlands and Milan),
         Purple = France, Red = Russia (to Livonia, Smolensk and Kiev).
         The wild holds Britain, Hanover, Saxony, Poland-Lithuania, Sweden, Spain, the Ottomans and the smaller states.
         Uses the shared map of Europe (geo-europe.js); borders and cities as in 1756, approximately.
INPUT: none (scenarios.js turns it into a hex map).
OUTPUT: window.SCENARIOS["sevenyears1756"]: the same fields as scenario-europe1805.js.
DEPENDENCIES: geo-europe.js (window.GEO_EUROPE).
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});
  const E = window.GEO_EUROPE;

  S.sevenyears1756 = {
    id: "sevenyears1756",
    name: "Seven Years' War, 1756",
    about: "Frederick the Great against Europe. Blue Prussia, split in two and surrounded, faces Orange Austria, Purple France and Red Russia; Britain, Hanover, Saxony, Poland and the rest are the wild.",
    history: "In 1756 the old alliances flipped: Austria, which wanted back the rich province of Silesia that Prussia had taken, allied with its old enemy France, and Russia joined them. Frederick the Great of Prussia struck first by invading Saxony, with only British money and Hanover on his side. He won famous victories at Rossbach and Leuthen in 1757 but was nearly destroyed at Kunersdorf in 1759, with enemies closing in from every side. He was saved in 1762 when Empress Elizabeth of Russia died and her successor, an admirer of Frederick, made peace. The war ended in 1763 with Prussia keeping Silesia.",
    sides: { 1: "Prussia", 2: "Russia", 3: "Austria", 4: "France", 5: "the neutrals" },
    grid: { lon0: -10.5, lat0: 61.0, dlon: 1.4, dlat: 0.8, cols: 37, rows: 32 },
    turns: 100,
    land: E.land,
    water: E.water,
    regions: {
      1: [
        [[10.8, 52.8], [11.2, 53.3], [12.4, 53.4], [13.6, 53.6], [14.2, 53.9], [16.0, 54.3], [17.6, 54.8], [17.4, 53.4], [16.3, 52.8], [15.6, 52.2],
          [16.5, 51.7], [17.7, 51.3], [18.4, 50.4], [17.8, 49.9], [16.4, 50.1], [15.0, 50.9], [14.3, 51.1], [13.2, 51.7], [12.3, 52.0], [11.0, 52.3]],
        [[19.3, 54.4], [21.1, 55.4], [22.8, 54.4], [22.5, 53.6], [20.5, 53.3], [19.5, 53.7]],                              // East Prussia
        [[11.9, 51.9], [13.2, 51.7], [14.3, 51.1], [14.9, 51.0], [14.3, 50.7], [12.2, 50.3], [11.9, 50.9]],               // Saxony (occupied, 1756)
        [[7.0, 53.3], [8.6, 53.9], [10.6, 53.4], [10.8, 52.8], [11.0, 52.3], [10.5, 51.6], [9.5, 51.4], [8.6, 52.0], [7.0, 52.3]],   // Hanover (allied)
      ],
      2: [[23.5, 56.9], [25.0, 56.3], [27.5, 56.0], [28.5, 55.0], [30.5, 55.0], [31.0, 53.5], [30.6, 51.4], [30.3, 50.4], [32.0, 49.5], [35.0, 48.0],
        [38.0, 47.2], [42, 47.0], [42, 62], [28.6, 62], [28.7, 60.6], [30.5, 59.8], [28.0, 59.3], [23.0, 59.3], [23.4, 58.4], [24.3, 58.0]],
      3: [
        [[9.6, 47.5], [10.5, 47.3], [12.9, 47.5], [13.8, 48.6], [12.4, 49.1], [12.1, 50.2], [12.5, 50.4], [14.3, 51.0], [15.0, 50.9], [16.4, 50.1],
          [17.8, 49.9], [18.8, 49.5], [19.5, 49.4], [22.5, 49.1], [24.0, 48.0], [25.0, 47.8], [26.2, 47.0], [26.0, 46.0], [25.5, 45.4], [23.0, 44.6],
          [21.0, 44.8], [19.0, 44.8], [17.0, 45.2], [16.0, 45.0], [15.6, 44.3], [15.2, 44.3], [14.5, 45.2], [13.9, 45.6], [13.4, 46.4], [12.4, 46.6], [10.5, 46.6]],
        [[2.6, 51.1], [3.4, 51.4], [4.4, 51.4], [5.9, 51.2], [6.1, 50.6], [6.2, 49.6], [5.8, 49.5], [4.9, 49.8], [4.2, 50.3], [2.6, 50.8]],   // Austrian Netherlands
        [[8.5, 45.9], [9.4, 46.3], [10.5, 45.9], [10.4, 45.1], [9.5, 45.0], [8.6, 45.3]],                                                  // Milan
      ],
      4: [[-6, 44], [-1.8, 43.3], [-0.5, 42.8], [3.2, 42.3], [6.9, 43.6], [6.9, 44.5], [6.6, 45.2], [6.0, 45.9], [6.1, 46.5], [6.9, 47.4], [7.6, 47.6],
        [8.2, 49.0], [6.4, 49.5], [5.9, 49.5], [4.9, 49.8], [4.2, 50.3], [2.6, 50.8], [1.8, 51.3], [-0.5, 50.0], [-6, 48.7]],
    },
    // Head starts: Prussia is surrounded, Austria and France face several fronts, Russia's back is safe.
    start: { 1: { bank: 24, supply: 12 }, 2: { bank: 0, supply: 0 }, 3: { bank: 10, supply: 5 }, 4: { bank: 0, supply: 0 } },
    bonus: { 1: 18, 3: 14 },
    testing: { games: 932, finalGames: 100, shares: { 1: 22, 2: 19, 3: 24, 4: 35 }, changes: "To even things out, Prussia starts holding Hamburg, Danzig and Warsaw and gets British money every turn, Austria holds Munich and Kraków and gets extra income, France has no head start, and Kiev, Smolensk, Lille, Strasbourg and Toulouse begin unclaimed." },
    labels: [
      ["PRUSSIA", 14.0, 52.6, 1, true], ["E. PRUSSIA", 21.0, 54.2, 1], ["AUSTRIA", 18.5, 48.0, 3, true], ["AUSTRIAN NETH.", 4.6, 50.6, 3], ["MILAN", 9.5, 45.5, 3],
      ["FRANCE", 2.6, 47.0, 4, true], ["RUSSIA", 34.0, 55.5, 2, true],
      ["BRITAIN", -2.2, 53.2, 0, true], ["POLAND-LITHUANIA", 24.5, 52.6, 0, true], ["OTTOMAN EMPIRE", 33.0, 38.8, 0, true], ["SPAIN", -4.0, 40.0, 0, true],
      ["SWEDEN", 15.0, 58.6, 0, true], ["SAXONY", 13.0, 51.2, 1], ["HANOVER", 9.5, 52.6, 1], ["DUTCH REP.", 5.6, 52.4, 0], ["DENMARK", 9.2, 56.1, 0],
      ["BAVARIA", 11.6, 48.9, 0], ["VENICE", 12.0, 45.6, 0], ["SAVOY", 7.6, 45.0, 0], ["NAPLES", 15.6, 40.9, 0], ["PAPAL STATES", 12.7, 42.7, 0],
      ["PORTUGAL", -8.2, 39.6, 0], ["CRIMEA", 34.0, 45.2, 0], ["IRELAND", -8.0, 52.9, 0],
    ],
    hills: E.hills,
    forests: E.forests,
    // [name, longitude, latitude, seat (0 = the wild), capital (the gold city)]
    cities: [
      ["Berlin", 13.4, 52.52, 1, true], ["Königsberg", 20.5, 54.7, 1], ["Breslau", 17.04, 51.11, 1], ["Magdeburg", 11.63, 52.13, 1],
      ["Stettin", 14.55, 53.43, 1], ["Kolberg", 15.58, 54.18, 1], ["Memel", 21.13, 55.7, 1], ["Oppeln", 17.93, 50.67, 1],
      ["St Petersburg", 30.3, 59.94, 2, true], ["Moscow", 37.62, 55.75, 2], ["Riga", 24.1, 56.95, 2], ["Smolensk", 32.05, 54.78, 0],
      ["Kiev", 30.52, 50.45, 0], ["Reval", 24.75, 59.44, 2], ["Novgorod", 31.27, 58.52, 0], ["Kursk", 36.19, 51.73, 0],
      ["Vienna", 16.37, 48.2, 3, true], ["Prague", 14.42, 50.08, 3], ["Buda", 19.04, 47.5, 3], ["Brünn", 16.6, 49.2, 3], ["Milan", 9.2, 45.5, 3],
      ["Brussels", 4.35, 50.85, 3], ["Graz", 15.44, 47.07, 3], ["Klausenburg", 23.6, 46.77, 3], ["Temesvar", 21.23, 45.75, 3],
      ["Paris", 2.35, 48.85, 4, true], ["Lyon", 4.8, 45.8, 4], ["Marseille", 5.4, 43.3, 4], ["Bordeaux", -0.6, 44.8, 4], ["Brest", -4.5, 48.4, 4],
      ["Lille", 3.06, 50.63, 0], ["Strasbourg", 7.75, 48.6, 0], ["Toulouse", 1.44, 43.6, 0], ["Nantes", -1.55, 47.2, 4],
      ["London", -0.1, 51.5, 0], ["Edinburgh", -3.2, 55.95, 0], ["Dublin", -6.25, 53.35, 0], ["Amsterdam", 4.9, 52.4, 0], ["Hanover", 9.73, 52.37, 1],
      ["Dresden", 13.74, 51.05, 1], ["Warsaw", 21.0, 52.23, 1], ["Danzig", 18.65, 54.35, 1], ["Vilna", 25.28, 54.69, 0], ["Kraków", 19.94, 50.06, 3],
      ["Lemberg", 24.03, 49.84, 0], ["Minsk", 27.56, 53.9, 0], ["Munich", 11.58, 48.14, 3], ["Copenhagen", 12.57, 55.68, 0], ["Stockholm", 18.07, 59.33, 0],
      ["Hamburg", 10.0, 53.55, 1], ["Madrid", -3.7, 40.42, 0], ["Lisbon", -9.14, 38.72, 0], ["Barcelona", 2.17, 41.39, 0], ["Seville", -5.98, 37.39, 0],
      ["Rome", 12.5, 41.9, 0], ["Naples", 14.27, 40.85, 0], ["Venice", 12.33, 45.44, 0], ["Turin", 7.69, 45.07, 0], ["Florence", 11.25, 43.77, 0],
      ["Constantinople", 28.98, 41.0, 0], ["Athens", 23.73, 37.98, 0], ["Belgrade", 20.46, 44.8, 0], ["Bucharest", 26.1, 44.43, 0], ["Sofia", 23.32, 42.7, 0],
      ["Palermo", 13.36, 38.12, 0], ["Smyrna", 27.14, 38.42, 0], ["Ankara", 32.85, 39.93, 0], ["Algiers", 3.06, 36.75, 0], ["Tunis", 10.18, 36.8, 0],
      ["Christiania", 10.75, 59.91, 0], ["Zurich", 8.54, 47.37, 0], ["Bakhchysarai", 33.86, 44.75, 0], ["Odessa", 30.73, 46.48, 0],
    ],
  };
})();
