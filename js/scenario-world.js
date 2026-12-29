/*
MODULE: scenario-world.js
ROLE: Library (data for scenarios.js and globescenario.js)
PURPOSE: World Conquest: a whole-world war on a Large globe. The real continents and seas (geo-world.js, Natural Earth),
         as true as the hexes allow (globescenario.js), split into real-world regions
         (Alaska, Brazil, Egypt, Siberia, ...) each with one named city and a label, plus big continent labels.
         Four sides start on four different continents with the same room around them (28-31 land hexes within 3 steps)
         and at least 12 hexes apart: North America, South America, China and Africa. Not balance-tested.
INPUT: none (globescenario.js turns it into a globe map).
OUTPUT: window.SCENARIOS.world = {id, name, about, history, sides {1..5: name}, globe (ball size: 10 = Large), turns,
        land / lakes [[lon, lat]...][] (outlines, from geo-world.js), regions [[name, city, lon, lat,
        seat (0 = the wild), capital?]] (the city's place; the region is the land nearest its city), continents [[name,
        lon, lat]] (big labels), hills [[lon, lat]...][] (mountain ranges, drawn as lines of hills), forest belts [[lat
        from, lat to, share]]}.
DEPENDENCIES: geo-world.js (window.GEO_WORLD), loaded first.
*/
(function () {
  "use strict";
  const S = (window.SCENARIOS = window.SCENARIOS || {});

  S.world = {
    id: "world",
    name: "World Conquest",
    about: "The whole world on a Large globe, drawn from the real coastlines as closely as the hexes allow (land smaller than a hex, like Panama or the smaller islands, gets a whole hex so it stays joined). Blue North America (Yellowknife), Red South America (Manaus), Orange China (Beijing) and Purple Africa (Kinshasa) each start with three cities on their own continent, with the same room to grow and at least 12 hexes from any other capital; every other region and its city is the wild, there to be won. Not balance-tested.",
    history: "Not a real war: a world-conquest map made for Hex Expansion. The regions are real places with real cities, but grouped the game's own way. Drag the globe to turn it.",
    sides: { 1: "North America", 2: "South America", 3: "China", 4: "Africa", 5: "the free lands" },
    globe: 10,
    turns: 120,
    land: window.GEO_WORLD.land,          // the real coastlines (geo-world.js, from Natural Earth)
    borders: true,                        // white lines on the borders of the real countries (geo-countries.js)
    lakes: window.GEO_WORLD.lakes,        // the biggest lakes (Caspian, Great Lakes, Victoria, ...) stay water
    // [region, city, city longitude, city latitude, seat (0 = the wild), capital]
    regions: [
      ["ALASKA", "Anchorage", -149.9, 61.2, 0], ["YUKON", "Whitehorse", -135.1, 60.7, 1], ["WESTERN CANADA", "Calgary", -114.1, 51.0, 1],
      ["NORTHERN CANADA", "Yellowknife", -114.4, 62.5, 1, true], ["QUEBEC", "Montreal", -73.6, 45.5, 0], ["GREENLAND", "Nuuk", -51.7, 64.2, 0],
      ["PACIFIC COAST", "San Francisco", -122.4, 37.8, 0], ["ROCKIES", "Denver", -105.0, 39.7, 0], ["GREAT PLAINS", "Kansas City", -94.6, 39.1, 0],
      ["ATLANTIC COAST", "New York", -74.0, 40.7, 0], ["TEXAS", "Houston", -95.4, 29.8, 0], ["FLORIDA", "Atlanta", -84.4, 33.7, 0],
      ["MEXICO", "Mexico City", -99.1, 19.4, 0], ["CENTRAL AMERICA", "Panama City", -79.5, 9.0, 0],
      ["COLOMBIA", "Bogotá", -74.1, 4.7, 2], ["PERU", "Lima", -77.0, -12.0, 2], ["AMAZON", "Manaus", -60.0, -3.1, 2, true],
      ["BRAZIL", "Rio de Janeiro", -43.2, -22.9, 0], ["ARGENTINA", "Buenos Aires", -58.4, -34.6, 0], ["PATAGONIA", "Punta Arenas", -70.9, -53.2, 0],
      ["BRITISH ISLES", "London", -0.1, 51.5, 0], ["SCANDINAVIA", "Stockholm", 18.1, 59.3, 0], ["WESTERN EUROPE", "Paris", 2.35, 48.85, 0],
      ["IBERIA", "Madrid", -3.7, 40.4, 0], ["CENTRAL EUROPE", "Berlin", 13.4, 52.5, 0], ["SOUTHERN EUROPE", "Rome", 12.5, 41.9, 0],
      ["EASTERN EUROPE", "Kyiv", 30.5, 50.4, 0], ["RUSSIA", "Moscow", 37.6, 55.8, 0],
      ["NORTH AFRICA", "Algiers", 3.1, 36.7, 0], ["SAHARA", "Timbuktu", -3.0, 16.8, 0], ["EGYPT", "Cairo", 31.2, 30.0, 0],
      ["WEST AFRICA", "Lagos", 3.4, 6.5, 4], ["HORN OF AFRICA", "Addis Ababa", 38.7, 9.0, 0], ["CONGO", "Kinshasa", 15.3, -4.3, 4, true],
      ["EAST AFRICA", "Nairobi", 36.8, -1.3, 0], ["ANGOLA", "Luanda", 13.2, -8.8, 4], ["ZIMBABWE", "Harare", 31.0, -17.8, 0],
      ["SOUTH AFRICA", "Johannesburg", 28.0, -26.2, 0], ["CAPE", "Cape Town", 18.4, -33.9, 0], ["MADAGASCAR", "Antananarivo", 47.5, -18.9, 0],
      ["ANATOLIA", "Ankara", 32.9, 39.9, 0], ["MIDDLE EAST", "Baghdad", 44.4, 33.3, 0], ["ARABIA", "Riyadh", 46.7, 24.7, 0],
      ["PERSIA", "Tehran", 51.4, 35.7, 0], ["CENTRAL ASIA", "Tashkent", 69.2, 41.3, 0], ["URAL", "Yekaterinburg", 60.6, 56.8, 0],
      ["KAZAKHSTAN", "Almaty", 76.9, 43.2, 0], ["SIBERIA", "Novosibirsk", 82.9, 55.0, 0], ["TAYMYR", "Norilsk", 88.2, 69.3, 0],
      ["YAKUTIA", "Yakutsk", 129.7, 62.0, 0], ["KAMCHATKA", "Petropavlovsk", 158.6, 53.0, 0], ["CHUKOTKA", "Anadyr", 177.5, 64.7, 0],
      ["MONGOLIA", "Ulaanbaatar", 106.9, 47.9, 3], ["MANCHURIA", "Vladivostok", 131.9, 43.1, 0], ["NORTH CHINA", "Beijing", 116.4, 39.9, 3, true],
      ["SOUTH CHINA", "Guangzhou", 113.3, 23.1, 0], ["TIBET", "Lhasa", 91.1, 29.7, 3], ["INDIA", "Delhi", 77.2, 28.6, 0],
      ["SOUTH INDIA", "Bangalore", 77.6, 13.0, 0], ["SOUTHEAST ASIA", "Bangkok", 100.5, 13.8, 0], ["JAPAN", "Tokyo", 139.7, 35.7, 0],
      ["PHILIPPINES", "Manila", 121.0, 14.6, 0], ["INDONESIA", "Jakarta", 106.8, -6.2, 0], ["BORNEO", "Pontianak", 109.3, 0.0, 0],
      ["NEW GUINEA", "Port Moresby", 147.2, -9.4, 0], ["WESTERN AUSTRALIA", "Perth", 115.9, -32.0, 0], ["NORTHERN AUSTRALIA", "Darwin", 130.8, -12.5, 0],
      ["OUTBACK", "Alice Springs", 133.9, -23.7, 0], ["QUEENSLAND", "Townsville", 146.8, -19.3, 0], ["EASTERN AUSTRALIA", "Sydney", 151.2, -33.9, 0],
      ["NEW ZEALAND", "Wellington", 174.8, -41.3, 0],
    ],
    continents: [
      ["NORTH AMERICA", -100, 50], ["SOUTH AMERICA", -60, -15], ["EUROPE", 15, 55], ["AFRICA", 20, 5], ["ASIA", 95, 50], ["OCEANIA", 135, -25],
    ],
    // Mountain ranges as lines of points: Rockies, Andes, Alps, Atlas, Urals, Caucasus, Himalaya, Ethiopian highlands,
    // Drakensberg, Great Dividing Range, Scandinavian mountains.
    hills: [
      [[-150, 63], [-135, 60], [-122, 52], [-112, 45], [-107, 38], [-106, 32]], [[-77, 6], [-77, -5], [-72, -16], [-69, -26], [-70, -36], [-72, -46]],
      [[6, 46], [10, 46.5], [14, 47]], [[-5, 32], [2, 34]], [[59, 52], [60, 60], [61, 67]], [[42, 43], [46, 42]],
      [[74, 36], [80, 32], [86, 28], [92, 28], [97, 28]], [[38, 12], [39, 7]], [[29, -29], [31, -26]], [[148, -37], [151, -31], [148, -22]],
      [[8, 60], [13, 64], [18, 68]], [[100, 30], [103, 26]], [[87, 43], [80, 42]],
    ],
    // Forest belts by latitude: [from, to, share of the plain land there that is forest].
    forests: [[48, 66, 0.35], [-12, 12, 0.35], [-48, 48, 0.07]],
  };
})();
