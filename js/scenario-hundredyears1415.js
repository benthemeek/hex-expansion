/*
MODULE: scenario-hundredyears1415.js
ROLE: Data (a historical scenario, read by scenarios.js)
PURPOSE: The Hundred Years' War, 1415 (the year of Agincourt), zoomed in on France and southern England.
         Blue = France (the Armagnac king: Paris, the Loire, Languedoc), Red = England (England, Calais, Gascony),
         Orange = Burgundy (the duchy, Franche-Comté, Flanders and Artois), Purple = Brittany.
         The wild holds Provence, Savoy, Lorraine and the Empire's lands, Wales and the north of England beyond the map's
         edge, Castile, Aragon and Navarre. Uses the shared map of Europe (geo-europe.js), with extra hills and forests
         for this closer zoom; borders and cities as in 1415, approximately.
INPUT: none (scenarios.js turns it into a hex map).
OUTPUT: window.SCENARIOS["hundredyears1415"]: the same fields as scenario-europe1805.js.
DEPENDENCIES: geo-europe.js (window.GEO_EUROPE).
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});
  const E = window.GEO_EUROPE;

  S.hundredyears1415 = {
    id: "hundredyears1415",
    name: "Hundred Years' War, 1415",
    about: "The year of Agincourt. Red England wants the crown of Blue France and has landed to win back Calais and Gascony; Orange Burgundy and Purple Brittany play both sides. Provence, Lorraine, Spain and the Empire's lands are the wild.",
    history: "England and France had been fighting on and off since 1337 over who should be King of France. In August 1415 Henry V landed in Normandy, took Harfleur, and on 25 October beat a much larger French army at Agincourt. France was split by civil war between the Armagnacs and the Duke of Burgundy, who sided with England; Brittany, an independent duchy, changed sides when it suited it. By 1420 Henry had been named heir to the French crown. Then Joan of Arc relieved Orléans in 1429 and the tide turned: by 1453 England held only Calais.",
    sides: { 1: "France", 2: "England", 3: "Burgundy", 4: "Brittany", 5: "the neutrals" },
    grid: { lon0: -6.0, lat0: 54.0, dlon: 0.55, dlat: 0.33, cols: 28, rows: 36 },
    turns: 100,
    land: E.land,
    water: E.water,
    regions: {
      1: [[-1.2, 48.6], [-1.0, 49.7], [0.2, 49.7], [1.4, 50.1], [2.4, 49.9], [3.2, 49.6], [4.0, 49.1], [4.6, 48.4], [3.9, 47.6], [4.0, 46.9], [4.6, 46.3],
        [4.8, 45.0], [5.6, 45.2], [5.0, 44.0], [4.6, 43.4], [3.2, 42.4], [1.8, 42.5], [0.6, 42.7], [0.3, 43.6], [0.5, 44.4], [0.2, 45.6], [-1.2, 45.9],
        [-1.4, 46.6], [-1.5, 47.1], [-1.2, 47.8]],
      2: [
        [[-2.7, 54.0], [1.9, 54.0], [1.9, 50.8], [-6.0, 49.8], [-6.0, 50.9], [-2.7, 51.6]],                                                            // England (south of the map's edge)
        [[1.5, 50.7], [1.95, 51.1], [2.2, 50.9], [1.8, 50.6]],                                                            // Calais
      ],
      3: [
        [[2.2, 50.9], [3.4, 51.4], [4.3, 51.3], [4.6, 50.6], [4.2, 50.0], [3.2, 49.6], [2.4, 49.9], [1.8, 50.4]],          // Flanders and Artois
        [[3.9, 47.6], [4.6, 48.4], [5.4, 48.0], [6.3, 47.8], [6.9, 47.4], [6.1, 46.4], [5.2, 46.2], [4.6, 46.3], [4.0, 46.9]],   // Burgundy, Franche-Comté
      ],
      4: [[-5.5, 48.9], [-3.0, 48.9], [-1.6, 48.8], [-1.2, 48.6], [-1.2, 47.8], [-1.5, 47.1], [-2.3, 47.0], [-3.0, 47.4], [-5.5, 47.6]],
    },
    // Head starts: Brittany is small, Burgundy is split in two; England must cross the Channel.
    start: { 1: { bank: 18, supply: 9 }, 2: { bank: 0, supply: 0 }, 3: { bank: 16, supply: 8 }, 4: { bank: 20, supply: 10 } },
    bonus: { 1: 0, 2: 0, 3: 18, 4: 24 },
    testing: { games: 984, finalGames: 100, shares: { 1: 22, 2: 32, 3: 28, 4: 18 }, changes: "To even things out, England starts without Gascony (Bordeaux, Calais, Oxford and Norwich begin unclaimed), Burgundy holds Reims, Troyes, Amiens, Metz and Nancy, Brittany holds Le Mans, Tours, Caen and Poitiers, and Burgundy and Brittany get extra income each turn." },
    labels: [
      ["FRANCE", 2.2, 47.2, 1, true], ["ENGLAND", -1.8, 52.2, 2, true], ["GASCONY", -0.6, 44.6, 2], ["CALAIS", 1.8, 50.95, 2],
      ["BURGUNDY", 5.0, 47.1, 3, true], ["FLANDERS", 3.3, 50.7, 3], ["BRITTANY", -3.0, 48.1, 4, true],
      ["NORMANDY", 0.2, 49.0, 1], ["LANGUEDOC", 2.6, 43.6, 1], ["AQUITAINE", 0.4, 45.4, 1], ["CHAMPAGNE", 4.0, 48.8, 1], ["BERRY", 2.3, 46.8, 1],
      ["PROVENCE", 6.2, 43.7, 0, true], ["LORRAINE", 6.3, 48.8, 0], ["SAVOY", 6.6, 45.6, 0], ["NAVARRE", -1.6, 42.7, 0], ["ARAGON", 0.6, 42.2, 0],
      ["CASTILE", -3.8, 42.6, 0], ["HAINAUT", 4.2, 50.4, 0], ["WALES", -3.6, 52.2, 0],
    ],
    hills: E.hills.concat([
      [-3.6, 52.8], [-3.4, 51.9], [-3.9, 50.6], [-0.1, 42.8], [0.8, 42.7], [1.8, 42.6], [-1.0, 43.0], [2.9, 45.6], [3.0, 44.8], [2.6, 45.2],
      [3.6, 44.3], [6.2, 45.0], [6.6, 44.4], [6.8, 45.8], [6.1, 46.7], [6.4, 47.4], [7.0, 48.2], [4.8, 47.4], [-3.0, 48.4], [-0.5, 48.4], [2.2, 45.8],
    ]),
    forests: E.forests.concat([
      [2.7, 48.4], [2.8, 49.3], [1.8, 47.8], [-1.8, 48.2], [-2.4, 47.6], [0.8, 47.2], [1.2, 46.4], [-0.9, 44.3], [-1.0, 44.9], [4.4, 49.6],
      [7.0, 48.7], [5.4, 47.5], [-1.6, 51.0], [0.4, 51.0], [-2.6, 52.6], [3.3, 46.4],
    ]),
    // [name, longitude, latitude, seat (0 = the wild), capital (the gold city)]
    cities: [
      ["Paris", 2.35, 48.85, 1, true], ["Rouen", 1.1, 49.44, 1], ["Orléans", 1.9, 47.9, 1], ["Tours", 0.69, 47.39, 4], ["Bourges", 2.4, 47.08, 1],
      ["Reims", 4.03, 49.26, 3], ["Lyon", 4.8, 45.76, 1], ["Toulouse", 1.44, 43.6, 1], ["Poitiers", 0.34, 46.58, 4], ["Caen", -0.36, 49.18, 4],
      ["Limoges", 1.26, 45.83, 1], ["Montpellier", 3.88, 43.61, 1], ["Troyes", 4.07, 48.3, 3], ["Amiens", 2.3, 49.9, 3], ["Clermont", 3.08, 45.78, 1],
      ["Harfleur", 0.2, 49.51, 1], ["Le Mans", 0.2, 48.0, 4],
      ["London", -0.1, 51.5, 2, true], ["Calais", 1.86, 50.95, 0], ["Bordeaux", -0.58, 44.84, 0], ["Bayonne", -1.47, 43.49, 0], ["Southampton", -1.4, 50.9, 2],
      ["Dover", 1.31, 51.13, 2], ["Bristol", -2.59, 51.45, 2], ["Exeter", -3.53, 50.72, 2], ["Oxford", -1.26, 51.75, 0], ["Norwich", 1.3, 52.63, 0],
      ["Dijon", 5.04, 47.32, 3, true], ["Bruges", 3.22, 51.21, 3], ["Ghent", 3.72, 51.05, 3], ["Lille", 3.06, 50.63, 3], ["Arras", 2.78, 50.29, 3],
      ["Besançon", 6.02, 47.24, 3], ["Chalon", 4.85, 46.78, 3], ["Auxerre", 3.57, 47.8, 3],
      ["Nantes", -1.55, 47.22, 4, true], ["Rennes", -1.68, 48.11, 4], ["Brest", -4.49, 48.39, 4], ["Vannes", -2.76, 47.66, 4], ["St Malo", -2.0, 48.65, 4],
      ["Quimper", -4.1, 48.0, 4],
      ["Marseille", 5.37, 43.3, 0], ["Aix", 5.45, 43.53, 0], ["Avignon", 4.81, 43.95, 0], ["Nice", 7.26, 43.7, 0], ["Chambéry", 5.92, 45.57, 0],
      ["Geneva", 6.14, 46.2, 0], ["Nancy", 6.18, 48.69, 3], ["Metz", 6.18, 49.12, 3], ["Strasbourg", 7.75, 48.58, 0], ["Brussels", 4.35, 50.85, 0],
      ["Mons", 3.95, 50.45, 0], ["Pamplona", -1.64, 42.81, 0], ["Burgos", -3.7, 42.34, 0], ["Barcelona", 2.17, 41.39, 0], ["Zaragoza", -0.88, 41.65, 0],
      ["Perpignan", 2.9, 42.7, 0], ["Cardiff", -3.18, 51.48, 0], ["Shrewsbury", -2.75, 52.71, 0], ["Lincoln", -0.54, 53.23, 0], ["Basel", 7.59, 47.56, 0],
    ],
  };
})();
