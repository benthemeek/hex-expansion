/*
MODULE: scenario-civilwar1861.js
ROLE: Data (a historical scenario, read by scenarios.js)
PURPOSE: The American Civil War, 1861: the United States drawn from rough real outlines (longitude / latitude), with the
         Appalachians, Ozarks and Rockies, forests, state names, and four generals each holding a group of states:
         Blue = McClellan (Union East: New England, New York, Pennsylvania, New Jersey, Delaware, Maryland),
         Red = Lee (Confederate East: Virginia, the Carolinas, Georgia, Florida),
         Orange = A. S. Johnston (Confederate West: Tennessee, Alabama, Mississippi, Louisiana, Arkansas, Texas),
         Purple = Grant (Union West: Ohio, Indiana, Illinois, Michigan, Wisconsin, Minnesota, Iowa).
         The wild is the frontier: the border states Kentucky and Missouri, Kansas, the territories, California, Oregon.
         Canada and Mexico are left off (shown as water); the Great Lakes, Lake Michigan and Chesapeake Bay are water.
         Outlines are hand-made approximations at about 120 km per hex.
INPUT: none (scenarios.js turns it into a hex map).
OUTPUT: window.SCENARIOS["civilwar1861"]: the same fields as scenario-europe1805.js (id, name, about, sides, grid, turns,
        land, water, regions, start, labels, hills, forests, cities).
DEPENDENCIES: none.
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});

  // The United States of 1861 (lower 48), clockwise from Cape Flattery: the 49th parallel, the south shores of the
  // Great Lakes, Maine, the Atlantic coast, Florida, the Gulf coast, the Rio Grande, the Mexican border, the Pacific coast.
  const usa = [
    [-124.7, 48.4], [-123.0, 49.0], [-95.2, 49.0], [-92.0, 46.8], [-90.5, 46.6], [-87.5, 46.5], [-84.6, 46.5], [-84.7, 45.8],
    [-83.4, 45.0], [-82.5, 43.0], [-83.0, 42.0], [-83.5, 41.7], [-81.7, 41.5], [-79.8, 42.2], [-79.0, 42.9], [-79.1, 43.3],
    [-77.6, 43.3], [-76.2, 43.5], [-76.0, 44.1], [-75.0, 44.9], [-71.5, 45.0], [-70.7, 45.4], [-70.0, 46.7], [-69.2, 47.4],
    [-68.2, 47.3], [-67.8, 47.0], [-67.8, 45.7], [-67.0, 44.8], [-68.8, 44.3], [-70.2, 43.7], [-70.8, 42.9], [-70.6, 42.6],
    [-71.0, 42.3], [-70.0, 41.8], [-70.6, 41.5], [-71.5, 41.4], [-72.9, 41.2], [-73.9, 40.6], [-74.0, 40.0], [-74.9, 38.9],
    [-75.1, 38.4], [-75.6, 37.5], [-76.0, 37.0], [-75.5, 35.3], [-76.5, 34.6], [-77.9, 33.9], [-79.2, 33.2], [-80.0, 32.7],
    [-81.1, 32.0], [-81.4, 30.7], [-81.3, 29.9], [-80.6, 28.4], [-80.1, 26.9], [-80.2, 25.8], [-80.9, 25.2], [-81.8, 26.1],
    [-82.7, 27.7], [-82.7, 28.9], [-83.6, 29.9], [-84.4, 30.0], [-85.4, 29.7], [-86.5, 30.4], [-88.0, 30.7], [-89.4, 30.3],
    [-89.4, 29.0], [-90.2, 29.2], [-91.5, 29.6], [-93.8, 29.7], [-94.8, 29.3], [-96.4, 28.4], [-97.3, 27.6], [-97.2, 25.9],
    [-99.5, 27.5], [-101.4, 29.8], [-103.1, 29.0], [-104.7, 30.1], [-106.5, 31.8], [-108.2, 31.3], [-111.1, 31.3], [-114.8, 32.5],
    [-117.1, 32.5], [-118.4, 33.8], [-120.6, 34.6], [-121.9, 36.6], [-122.5, 37.8], [-123.8, 39.4], [-124.4, 40.4], [-124.2, 42.0],
    [-124.5, 43.5], [-124.0, 46.2],
  ];
  const lakeMichigan = [[-87.8, 42.0], [-87.9, 43.0], [-87.6, 44.6], [-86.8, 45.8], [-85.4, 45.9], [-85.6, 45.0], [-86.4, 44.0], [-86.3, 43.2], [-86.5, 42.1], [-87.2, 41.6]];
  const chesapeake = [[-76.0, 37.0], [-76.3, 37.2], [-76.4, 38.0], [-76.4, 39.2], [-76.1, 39.5], [-75.9, 38.6], [-75.9, 37.6]];

  S.civilwar1861 = {
    id: "civilwar1861",
    name: "American Civil War, 1861",
    about: "Four generals: Blue McClellan (Union East) and Purple Grant (Union West) against Red Lee (Confederate East) and Orange Johnston (Confederate West). The border states and the western frontier are the wild, there to be won.",
    history: "Eleven Southern states left the Union after Abraham Lincoln's election, and on 12 April 1861 Confederate guns fired on Fort Sumter. The border states of Kentucky, Missouri, Maryland and Delaware stayed in the Union, though Kentucky and Missouri were bitterly divided. In the East, George McClellan's Army of the Potomac fought Robert E. Lee's Army of Northern Virginia, mostly between Washington and Richmond. In the West, Ulysses S. Grant took Forts Henry and Donelson in 1862 and fought Albert Sidney Johnston at Shiloh, where Johnston was killed; Grant's capture of Vicksburg in 1863 split the Confederacy in two. Lee surrendered at Appomattox in April 1865. The game puts all four generals in command from the start, which never happened at once.",
    testing: { games: 202, finalGames: 100, shares: { 1: 24, 2: 22, 3: 37, 4: 18 }, changes: "To even things out, each general was given a different head start of resources and armies, adjusted round by round until no side ran away with it." },
    sides: { 1: "McClellan", 2: "Lee", 3: "Johnston", 4: "Grant", 5: "the frontier" },
    grid: { lon0: -125.5, lat0: 49.5, dlon: 1.4, dlat: 0.96, cols: 43, rows: 26 },
    turns: 100,
    land: [usa],
    water: [lakeMichigan, chesapeake],
    regions: {
      1: [[-80.6, 42.4], [-79.8, 42.6], [-79.0, 43.5], [-76, 44.2], [-75, 45.2], [-71.5, 45.5], [-70, 47], [-69, 47.8], [-66.5, 47.5], [-66.5, 44],
        [-70, 41], [-73.5, 40.3], [-74.5, 38.7], [-75.4, 37.9], [-75.8, 38.0], [-76.3, 38.0], [-77.0, 38.4], [-77.5, 39.2], [-78.3, 39.5], [-79.5, 39.7], [-80.52, 39.72]],
      2: [[-75.4, 37.9], [-76.3, 38.0], [-77.0, 38.4], [-77.5, 39.2], [-78.3, 39.5], [-79.5, 39.7], [-80.52, 39.72], [-80.6, 40.6], [-80.9, 39.7],
        [-81.7, 39.2], [-82.6, 38.4], [-82.0, 37.5], [-83.7, 36.6], [-81.7, 36.6], [-84.3, 35.0], [-85.6, 34.98], [-85.1, 32.0], [-85.0, 31.0],
        [-87.6, 31.0], [-87.5, 30.2], [-80, 24], [-74, 35]],
      3: [[-81.7, 36.6], [-89.5, 36.5], [-90.1, 36.0], [-94.6, 36.5], [-94.4, 35.4], [-94.0, 33.6], [-100, 34.5], [-100, 36.5], [-103.0, 36.5],
        [-103.0, 32.0], [-106.6, 32.0], [-106.5, 31.8], [-104.7, 30.1], [-103.1, 29.0], [-101.4, 29.8], [-99.5, 27.5], [-97.2, 25.0], [-87.5, 29.0],
        [-87.5, 30.2], [-87.6, 31.0], [-85.0, 31.0], [-85.1, 32.0], [-85.6, 34.98], [-84.3, 35.0]],
      4: [[-80.52, 42.4], [-80.52, 40.6], [-80.9, 39.7], [-81.7, 39.2], [-82.6, 38.4], [-84.8, 39.1], [-86.0, 38.0], [-87.6, 37.9], [-88.1, 37.5],
        [-89.2, 37.0], [-90.2, 38.6], [-91.4, 40.4], [-91.4, 40.6], [-95.8, 40.6], [-96.6, 42.5], [-96.5, 43.5], [-96.5, 45.5], [-96.6, 49.0],
        [-95.2, 49.0], [-89.5, 48.0], [-84.5, 46.5], [-82.4, 43.0]],
    },
    // Head starts: Grant's land is long and open to Johnston across Kentucky; McClellan and Lee face each other at once in the crowded east.
    start: { 1: { bank: 16, supply: 8 }, 2: { bank: 10, supply: 5 }, 3: { bank: 0, supply: 0 }, 4: { bank: 27, supply: 14 } },
    labels: [
      ["UNION", -75.5, 41.8, 1, true], ["CONFEDERACY", -81.0, 33.6, 2, true], ["CONFEDERACY", -92.0, 32.2, 3, true], ["UNION", -88.0, 42.6, 4, true],
      ["THE FRONTIER", -110.0, 41.5, 0, true],
      ["NEW YORK", -75.5, 43.0, 1], ["PENNSYLVANIA", -77.6, 40.9, 1], ["NEW ENGLAND", -71.0, 44.2, 1],
      ["VIRGINIA", -79.0, 37.6, 2], ["CAROLINA", -79.5, 35.3, 2], ["GEORGIA", -83.4, 32.6, 2], ["FLORIDA", -82.0, 28.6, 2],
      ["TENNESSEE", -86.5, 35.8, 3], ["MISSISSIPPI", -89.7, 32.8, 3], ["ALABAMA", -86.7, 32.8, 3], ["LOUISIANA", -92.2, 30.9, 3],
      ["ARKANSAS", -92.4, 34.9, 3], ["TEXAS", -99.0, 31.2, 3],
      ["OHIO", -82.7, 40.3, 4], ["INDIANA", -86.2, 40.0, 4], ["ILLINOIS", -89.2, 40.0, 4], ["MICHIGAN", -84.6, 43.6, 4], ["WISCONSIN", -89.7, 44.6, 4],
      ["MINNESOTA", -94.3, 46.3, 4], ["IOWA", -93.4, 42.0, 4],
      ["KENTUCKY", -85.3, 37.6, 0], ["MISSOURI", -92.5, 38.4, 0], ["KANSAS", -98.3, 38.5, 0], ["INDIAN TERR.", -97.0, 35.5, 0],
      ["NEBRASKA TERR.", -100.0, 42.0, 0], ["DAKOTA TERR.", -100.0, 46.5, 0], ["COLORADO TERR.", -105.5, 39.0, 0], ["NEW MEXICO TERR.", -108.0, 34.3, 0],
      ["UTAH TERR.", -111.5, 39.5, 0], ["NEVADA", -117.0, 39.5, 0], ["CALIFORNIA", -120.0, 36.8, 0], ["OREGON", -120.5, 44.0, 0], ["WASHINGTON TERR.", -117.0, 47.3, 0],
    ],
    hills: [
      [-84.5, 34.7], [-83.5, 35.5], [-82.5, 36.0], [-81.5, 36.8], [-80.5, 37.5], [-79.8, 38.3], [-79.0, 39.2], [-78.0, 40.3], [-77.0, 41.2],   // Appalachians
      [-74.3, 42.1], [-74.2, 44.0], [-71.3, 44.2], [-72.8, 43.8], [-85.0, 36.0],                                                               // Catskills, Adirondacks, White and Green Mts, Cumberland
      [-92.5, 36.3], [-93.5, 35.8], [-94.0, 34.6],                                                                                             // Ozarks, Ouachitas
      [-105.5, 40.0], [-106.0, 38.5], [-106.5, 37.0], [-107.0, 41.0], [-109.0, 43.0], [-110.5, 44.5], [-112.0, 46.0], [-114.0, 47.5],          // Rockies
      [-106.0, 35.5], [-108.0, 34.0], [-111.6, 40.5], [-103.6, 44.0],
      [-119.5, 37.5], [-120.5, 39.0], [-118.5, 36.3], [-121.7, 46.0], [-121.8, 44.0], [-121.7, 48.0],                                          // Sierra Nevada, Cascades
      [-99.0, 30.3], [-116.0, 44.5], [-113.0, 37.5],
    ],
    forests: [
      [-69.0, 45.5], [-69.5, 46.5], [-87.0, 46.3], [-89.0, 46.0], [-85.5, 44.5], [-90.0, 45.5], [-93.5, 47.0], [-94.5, 46.5],
      [-123.0, 45.0], [-122.5, 47.0], [-123.5, 43.0], [-83.0, 32.0], [-84.0, 31.3], [-78.5, 34.8], [-80.0, 34.0], [-77.7, 38.3],
      [-89.5, 31.5], [-91.0, 31.0], [-94.5, 31.5], [-92.5, 35.0], [-77.5, 41.5], [-75.0, 43.5], [-83.5, 37.5], [-84.5, 36.0],
      [-82.0, 29.5], [-81.5, 28.0], [-122.5, 41.0],
    ],
    // [name, longitude, latitude, seat (0 = the wild), capital (the gold city)]
    cities: [
      ["Washington", -77.04, 38.9, 1, true], ["New York", -74.0, 40.7, 1], ["Philadelphia", -75.16, 39.95, 1], ["Boston", -71.06, 42.36, 1],
      ["Baltimore", -76.6, 39.3, 1], ["Pittsburgh", -80.0, 40.44, 1], ["Albany", -73.75, 42.65, 1], ["Harrisburg", -76.88, 40.27, 1],
      ["Portland", -70.26, 43.66, 1], ["Hartford", -72.68, 41.76, 1],
      ["Richmond", -77.44, 37.54, 2, true], ["Norfolk", -76.29, 36.85, 2], ["Raleigh", -78.64, 35.78, 2], ["Wilmington", -77.94, 34.23, 2],
      ["Charleston", -79.93, 32.78, 2], ["Columbia", -81.03, 34.0, 2], ["Savannah", -81.1, 32.08, 2], ["Atlanta", -84.39, 33.75, 2],
      ["Jacksonville", -81.66, 30.33, 2], ["Lynchburg", -79.14, 37.41, 2], ["Tallahassee", -84.28, 30.44, 2],
      ["Nashville", -86.78, 36.16, 3, true], ["Memphis", -90.05, 35.15, 3], ["Chattanooga", -85.31, 35.05, 3], ["New Orleans", -90.07, 29.95, 3],
      ["Vicksburg", -90.88, 32.35, 3], ["Mobile", -88.04, 30.69, 3], ["Montgomery", -86.3, 32.38, 3], ["Little Rock", -92.29, 34.75, 3],
      ["Houston", -95.37, 29.76, 3], ["San Antonio", -98.49, 29.42, 3], ["Shreveport", -93.75, 32.5, 3],
      ["Cairo", -89.18, 37.0, 4], ["Chicago", -87.63, 41.88, 4, true], ["Cincinnati", -84.5, 39.1, 4], ["Columbus", -83.0, 39.96, 4],
      ["Indianapolis", -86.16, 39.77, 4], ["Detroit", -83.05, 42.33, 4], ["Milwaukee", -87.9, 43.04, 4], ["Cleveland", -81.69, 41.5, 4],
      ["Springfield", -89.65, 39.8, 4], ["St Paul", -93.1, 44.95, 4],
      ["Louisville", -85.76, 38.25, 0], ["Lexington", -84.5, 38.04, 0], ["St Louis", -90.2, 38.63, 0], ["Kansas City", -94.58, 39.1, 0],
      ["Springfield MO", -93.29, 37.21, 0], ["Leavenworth", -94.92, 39.31, 0], ["Omaha", -95.94, 41.26, 0], ["Denver", -104.99, 39.74, 0],
      ["Santa Fe", -105.94, 35.69, 0], ["Salt Lake City", -111.89, 40.76, 0], ["San Francisco", -122.42, 37.77, 0], ["Sacramento", -121.49, 38.58, 0],
      ["Los Angeles", -118.24, 34.05, 0], ["Portland OR", -122.68, 45.52, 0], ["Seattle", -122.33, 47.6, 0], ["Tucson", -110.97, 32.22, 0],
      ["Tahlequah", -94.97, 35.91, 0], ["Virginia City", -119.65, 39.31, 0], ["Yankton", -97.4, 42.87, 0], ["Fort Laramie", -104.56, 42.2, 0],
      ["Boise", -116.2, 43.6, 0], ["El Paso", -106.49, 31.76, 3],
    ],
  };
})();
