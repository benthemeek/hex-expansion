/*
MODULE: scenario-ww1914.js
ROLE: Data (a historical scenario, read by scenarios.js)
PURPOSE: World War I in Europe, 1914: the Central Powers against France and Russia.
         Blue = France (Algeria starts neutral), Red = Russia (with Russian Poland and Finland), Orange = Austria-Hungary,
         Purple = Germany (with Alsace-Lorraine, Posen and East Prussia).
         The wild holds Britain, Italy, the Ottoman Empire, the Balkan states, Belgium, the Netherlands, Spain and the
         other neutrals. Uses the shared map of Europe (geo-europe.js); borders and cities as in 1914, approximately.
INPUT: none (scenarios.js turns it into a hex map).
OUTPUT: window.SCENARIOS["ww1914"]: the same fields as scenario-europe1805.js.
DEPENDENCIES: geo-europe.js (window.GEO_EUROPE).
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});
  const E = window.GEO_EUROPE;

  S.ww1914 = {
    id: "ww1914",
    name: "World War I, 1914",
    about: "The Great War. Purple Germany and Orange Austria-Hungary against Blue France and Red Russia; Britain, Italy, the Ottomans, the Balkans and the neutrals are the wild, there to be won.",
    history: "On 28 June 1914 Archduke Franz Ferdinand, heir to Austria-Hungary, was shot in Sarajevo. Within weeks the alliances pulled everyone in: Austria-Hungary attacked Serbia, Russia mobilised to defend it, and Germany declared war on Russia and France. Germany's plan was to knock France out fast by marching through Belgium, which brought Britain into the war. The French stopped the Germans at the Marne in September, and both sides dug trenches from the Channel to Switzerland; in the east, Germany beat the Russians at Tannenberg. The Ottomans joined Germany in late 1914 and Italy joined the Allies in 1915. The war lasted until November 1918.",
    sides: { 1: "France", 2: "Russia", 3: "Austria-Hungary", 4: "Germany", 5: "the neutrals" },
    grid: { lon0: -10.5, lat0: 61.0, dlon: 1.4, dlat: 0.8, cols: 37, rows: 32 },
    turns: 100,
    land: E.land,
    water: E.water,
    regions: {
      1: [
        [[-6, 44], [-1.8, 43.3], [-0.5, 42.8], [3.2, 42.3], [7.6, 43.7], [7.0, 44.2], [6.9, 44.9], [7.0, 45.9], [6.1, 46.2], [6.9, 47.4], [7.0, 47.5],
          [7.0, 48.5], [6.5, 48.8], [5.9, 49.5], [4.9, 49.8], [4.2, 50.3], [2.6, 50.9], [1.8, 51.3], [-0.5, 50.0], [-6, 48.7]],
      ],
      2: [[19.3, 50.3], [18.6, 51.0], [17.8, 51.5], [18.4, 52.4], [18.9, 52.9], [19.4, 53.2], [20.5, 53.2], [22.5, 53.6], [22.8, 54.4], [21.3, 55.6],
        [20.8, 56.5], [20.5, 62], [42, 62], [42, 41.6], [41.5, 41.6], [36, 45], [30, 45.0], [28.2, 45.5], [28.2, 46.5], [27.0, 48.2], [26.2, 48.4],
        [26.2, 49.5], [24.0, 50.8], [22.0, 50.4], [20.0, 50.1]],
      3: [[9.6, 47.5], [10.5, 47.3], [13.0, 47.5], [13.8, 48.6], [12.4, 49.1], [12.1, 50.2], [12.5, 50.4], [14.3, 51.0], [15.0, 51.0], [16.4, 50.1],
        [17.8, 49.9], [18.8, 50.0], [19.3, 50.3], [20.0, 50.1], [22.0, 50.4], [24.0, 50.8], [26.2, 49.5], [26.2, 48.4], [26.6, 48.0], [26.2, 47.0],
        [26.0, 46.0], [25.5, 45.4], [23.0, 44.6], [22.4, 44.6], [21.4, 44.8], [20.3, 44.8], [19.4, 44.9], [19.2, 44.3], [19.2, 43.5], [18.5, 42.4],
        [16.4, 43.5], [15.2, 44.2], [14.5, 45.2], [13.6, 45.6], [13.4, 46.0], [12.4, 46.6], [11.0, 45.8], [10.5, 45.8], [10.5, 46.6]],
      4: [[6.9, 53.5], [7.2, 52.3], [6.0, 51.8], [6.2, 50.8], [6.4, 49.5], [5.9, 49.5], [6.5, 48.8], [7.0, 48.5], [7.0, 47.5], [7.6, 47.6], [9.0, 47.7],
        [10.5, 47.5], [13.0, 47.5], [13.8, 48.6], [12.4, 49.1], [12.1, 50.2], [12.5, 50.4], [14.3, 51.0], [15.0, 51.0], [16.4, 50.1], [17.8, 49.9],
        [18.8, 50.0], [19.3, 50.3], [18.6, 51.0], [17.8, 51.5], [18.4, 52.4], [18.9, 52.9], [19.4, 53.2], [20.5, 53.2], [22.5, 53.6], [22.8, 54.4],
        [21.3, 55.6], [19.3, 54.4], [17.6, 54.8], [14.2, 53.9], [13.4, 54.6], [11.0, 54.0], [10.0, 54.6], [9.7, 55.0], [9.5, 55.5], [8.6, 55.5], [8.6, 54.9], [8.7, 53.9]],
    },
    // Head starts: Germany and Austria-Hungary fight on two fronts; Russia's back is safe.
    start: { 1: { bank: 0, supply: 0 }, 2: { bank: 0, supply: 0 }, 3: { bank: 24, supply: 12 }, 4: { bank: 32, supply: 16 } },
    bonus: { 1: 4, 3: 14, 4: 4 },
    testing: { games: 932, finalGames: 100, shares: { 1: 35, 2: 22, 3: 21, 4: 23 }, changes: "To even things out, Germany starts holding Brussels, Lille and Nancy, Austria-Hungary holds Belgrade, Brest, Odessa, Warsaw, Vilna and Riga begin unclaimed, Russia has no head start, and France, Austria-Hungary and Germany get extra income each turn." },
    labels: [
      ["FRANCE", 2.6, 47.0, 1, true], ["RUSSIA", 34.0, 55.5, 2, true], ["AUSTRIA-HUNGARY", 19.5, 47.6, 3, true], ["GERMANY", 11.0, 51.6, 4, true],
      ["ALGERIA", 3.0, 35.6, 0], ["POLAND", 21.0, 52.0, 2], ["FINLAND", 26.0, 61.0, 2],
      ["BRITAIN", -2.2, 53.2, 0, true], ["ITALY", 12.8, 42.6, 0, true], ["SPAIN", -4.0, 40.0, 0, true], ["OTTOMAN EMPIRE", 33.0, 38.8, 0, true],
      ["SWEDEN", 15.0, 58.6, 0, true], ["BELGIUM", 4.6, 50.6, 0], ["NETHERLANDS", 5.6, 52.4, 0], ["SWITZERLAND", 8.0, 46.9, 0], ["SERBIA", 20.8, 43.6, 0],
      ["ROMANIA", 25.0, 44.8, 0], ["BULGARIA", 25.0, 42.7, 0], ["GREECE", 22.0, 39.5, 0], ["DENMARK", 9.2, 56.1, 0], ["NORWAY", 8.0, 60.6, 0],
      ["PORTUGAL", -8.2, 39.6, 0], ["IRELAND", -8.0, 52.9, 0], ["MOROCCO", -6.0, 34.8, 0],
    ],
    hills: E.hills,
    forests: E.forests,
    // [name, longitude, latitude, seat (0 = the wild), capital (the gold city)]
    cities: [
      ["Paris", 2.35, 48.85, 1, true], ["Lyon", 4.8, 45.8, 1], ["Marseille", 5.4, 43.3, 1], ["Bordeaux", -0.6, 44.8, 1], ["Lille", 3.06, 50.63, 4],
      ["Nancy", 6.18, 48.69, 4], ["Toulouse", 1.44, 43.6, 1], ["Brest", -4.5, 48.4, 0], ["Nantes", -1.55, 47.2, 1], ["Algiers", 3.06, 36.75, 0],
      ["Petrograd", 30.3, 59.94, 2, true], ["Moscow", 37.62, 55.75, 2], ["Warsaw", 21.0, 52.23, 0], ["Riga", 24.1, 56.95, 0], ["Kiev", 30.52, 50.45, 2],
      ["Odessa", 30.73, 46.48, 0], ["Vilna", 25.28, 54.69, 0], ["Helsinki", 24.94, 60.17, 2],
      ["Vienna", 16.37, 48.2, 3, true], ["Budapest", 19.04, 47.5, 3], ["Prague", 14.42, 50.08, 3], ["Kraków", 19.94, 50.06, 3], ["Lemberg", 24.03, 49.84, 3],
      ["Trieste", 13.77, 45.65, 3], ["Sarajevo", 18.41, 43.86, 3], ["Zagreb", 15.98, 45.81, 3], ["Klausenburg", 23.6, 46.77, 3], ["Czernowitz", 25.94, 48.29, 3],
      ["Berlin", 13.4, 52.52, 4, true], ["Hamburg", 10.0, 53.55, 4], ["Munich", 11.58, 48.14, 4], ["Cologne", 6.95, 50.94, 4], ["Königsberg", 20.5, 54.7, 4],
      ["Breslau", 17.04, 51.11, 4], ["Dresden", 13.74, 51.05, 4], ["Frankfurt", 8.68, 50.11, 4], ["Strasbourg", 7.75, 48.6, 4], ["Danzig", 18.65, 54.35, 4],
      ["London", -0.1, 51.5, 0], ["Edinburgh", -3.2, 55.95, 0], ["Dublin", -6.25, 53.35, 0], ["Liverpool", -3.0, 53.4, 0], ["Amsterdam", 4.9, 52.4, 0],
      ["Brussels", 4.35, 50.85, 4], ["Copenhagen", 12.57, 55.68, 0], ["Stockholm", 18.07, 59.33, 0], ["Christiania", 10.75, 59.91, 0],
      ["Madrid", -3.7, 40.42, 0], ["Lisbon", -9.14, 38.72, 0], ["Barcelona", 2.17, 41.39, 0], ["Seville", -5.98, 37.39, 0], ["Rome", 12.5, 41.9, 0],
      ["Milan", 9.19, 45.46, 0], ["Naples", 14.27, 40.85, 0], ["Venice", 12.33, 45.44, 0], ["Turin", 7.69, 45.07, 0], ["Palermo", 13.36, 38.12, 0],
      ["Constantinople", 28.98, 41.0, 0], ["Athens", 23.73, 37.98, 0], ["Belgrade", 20.46, 44.8, 3], ["Bucharest", 26.1, 44.43, 0], ["Sofia", 23.32, 42.7, 0],
      ["Smyrna", 27.14, 38.42, 0], ["Ankara", 32.85, 39.93, 0], ["Zurich", 8.54, 47.37, 0], ["Tunis", 10.18, 36.8, 0], ["Minsk", 27.56, 53.9, 0],
      ["Sevastopol", 33.52, 44.6, 0],
    ],
  };
})();
