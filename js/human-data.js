/* First Tide - human-data.js
   The human ocean, placed from real-world geography: shipping routes and chokepoints, fishing grounds by gear type,
   offshore oil and gas fields, offshore wind farms, sea bridges, undersea tunnels and subsea cables.
   Coordinates are [lat, lon]. Boxes are [latMin, latMax, lonMin, lonMax]. */

/* ---------- shipping routes (waypoints follow the real lanes and chokepoints) ----------
   mix: c container, t tanker, b bulk carrier, r car carrier, v cruise ship. traffic: relative ships per hour */
export const LANES = [
  { n: 'Asia–Europe via Suez', mix: 'cccctbr', traffic: 5, pts: [[31.2, 122.6], [24.6, 119.6], [21.6, 114.6], [12, 110.5], [1.25, 104.1], [3.2, 100.6], [5.9, 95.3], [5.6, 80.6], [11.8, 51.6], [12.5, 43.4], [20, 38.6], [27.5, 33.8], [29.9, 32.6], [31.5, 32.3], [34, 25], [37.3, 11.6], [37.6, 5], [35.95, -5.6], [37, -9.6], [43.5, -9.8], [48.6, -5.7], [50.1, -1], [51.05, 1.6], [52.0, 3.8], [54.1, 7.5]] },
  { n: 'Asia–Europe via the Cape of Good Hope', mix: 'cctb', traffic: 3, pts: [[5.6, 80.6], [-5, 78], [-25, 50], [-35.3, 22], [-34.7, 17.8], [-28, 12], [-10, 2], [5, -14], [15, -19.5], [28, -16.2], [36.5, -11], [43.5, -9.8]] },
  { n: 'Transpacific', mix: 'ccccbr', traffic: 4, pts: [[31.2, 122.6], [33.6, 129.5], [34.8, 139.8], [38.5, 150], [45, 170], [49.5, -175], [50.5, -160], [48.5, -135], [44, -127], [33.7, -118.3]] },
  { n: 'Transpacific (Vancouver)', mix: 'cccb', traffic: 2, pts: [[45, 170], [51, -170], [52, -150], [48.4, -125.2]] },
  { n: 'US West Coast–Panama', mix: 'ccrt', traffic: 2, pts: [[33.7, -118.3], [23, -110], [14, -97], [8.6, -79.6]] },
  { n: 'Panama–US East Coast', mix: 'cctbv', traffic: 3, pts: [[9.4, -79.9], [14, -77], [20, -73.8], [26, -75.5], [32, -77.5], [36.9, -75.6], [40.4, -73.8]] },
  { n: 'Gulf of Mexico–Caribbean', mix: 'ttcb', traffic: 3, pts: [[29.3, -94.7], [27.2, -91.5], [24.6, -87.5], [21.8, -85.8], [17.5, -81], [9.4, -79.9]] },
  { n: 'Florida Straits', mix: 'tcbv', traffic: 3, pts: [[24.6, -87.5], [24.2, -82.5], [25.6, -79.9], [28.5, -79.8], [32, -77.5]] },
  { n: 'North Atlantic', mix: 'ccctb', traffic: 3, pts: [[40.4, -73.8], [41, -60], [44.5, -40], [48.5, -18], [49.6, -6], [50.1, -1]] },
  { n: 'Persian Gulf–Asia (oil)', mix: 'tttc', traffic: 4, pts: [[26.7, 50.3], [26.5, 52.5], [26.4, 56.4], [24.5, 59], [15, 64], [7.5, 77.5], [5.9, 95.3]] },
  { n: 'Persian Gulf–Red Sea', mix: 'ttc', traffic: 2, pts: [[24.5, 59], [16, 55], [11.8, 51.6]] },
  { n: 'Brazil–Europe', mix: 'bbtc', traffic: 2, pts: [[-24.1, -46.2], [-23.2, -42.5], [-13, -37.5], [-5, -33], [5, -28], [15, -24], [28, -16.2]] },
  { n: 'Australia–China (iron ore and coal)', mix: 'bbbt', traffic: 3, pts: [[-20.2, 118.6], [-15, 117.5], [-8.9, 115.8], [-3, 118.5], [5, 119.8], [13, 120.5], [20.2, 121.2], [26, 122.3], [31.2, 122.6]] },
  { n: 'East Australia–Japan', mix: 'bbc', traffic: 2, pts: [[-32.9, 151.9], [-25, 155.5], [-10, 157], [10, 148], [30, 141], [34.8, 139.8]] },
  { n: 'Black Sea–Mediterranean', mix: 'tbc', traffic: 2, pts: [[44, 33.5], [41.3, 29.2], [40.2, 26.3], [38.5, 25.4], [36.3, 23.2], [34, 25]] },
  { n: 'North Sea–Baltic', mix: 'ctrb', traffic: 3, pts: [[54.1, 7.5], [57.2, 7.5], [57.9, 10.6], [56.2, 12.6], [55.0, 13.5], [56, 18], [59.4, 22], [59.8, 26.5]] },
  { n: 'Caribbean cruise loop', mix: 'vvvc', traffic: 2, pts: [[25.75, -80.0], [25.0, -77.4], [21.5, -71.5], [18.5, -66.2], [18.3, -64.9], [17.0, -62.6], [14.1, -61], [12.5, -69.9], [17, -76], [20.4, -86.9], [24.3, -82.5], [25.75, -80.0]] },
  { n: 'Mediterranean cruise route', mix: 'vvc', traffic: 1, pts: [[41.35, 2.2], [43.2, 5.4], [43.6, 7.4], [40.8, 14.2], [38, 15.6], [37.6, 23.5], [36.4, 25.4]] },
];
export const SHIP_FACTS = {
  c: 'Container ships carry the boxes of goods you buy. The biggest are about 400 m long, longer than four football fields.',
  t: 'Oil tankers carry crude oil from the Persian Gulf and elsewhere. A loaded supertanker sits more than 20 m deep in the water.',
  b: 'Bulk carriers haul loose cargo like iron ore, coal and grain. Most trips from Australia carry iron ore to China.',
  r: 'Car carriers are giant floating car parks, stacking thousands of cars on a dozen decks.',
  v: 'Cruise ships are floating hotels. Their propellers churn the water just like a cargo ship\'s.',
};

/* ---------- fishing grounds by gear (real fisheries and the turtle rules that apply) ---------- */
export const FISHERIES = [
  { n: 'US Gulf of Mexico shrimp trawl fishery', g: 'trawl', ted: 1, box: [26.0, 30.2, -97.4, -82.6] },
  { n: 'Bay of Campeche shrimp trawl fishery', g: 'trawl', ted: 1, box: [18.5, 22.0, -93.0, -89.5] },
  { n: 'US South Atlantic shrimp trawl fishery', g: 'trawl', ted: 1, box: [29.0, 35.5, -81.4, -75.6] },
  { n: 'North Sea bottom trawl fishery', g: 'trawl', box: [51.0, 61.0, -3.0, 9.0] },
  { n: 'Northwest Atlantic groundfish trawl fishery', g: 'trawl', box: [41.0, 47.0, -70.0, -48.0] },
  { n: 'East China Sea and Yellow Sea trawl fishery', g: 'trawl', box: [25.0, 38.0, 119.0, 126.0] },
  { n: 'Northwest Africa trawl fishery', g: 'trawl', box: [12.0, 22.0, -19.0, -16.2] },
  { n: 'Patagonian shelf trawl fishery', g: 'trawl', box: [-48.0, -38.0, -64.0, -57.0] },
  { n: 'Hawaii shallow-set swordfish longline fishery', g: 'longline', circle: 1, box: [25.0, 38.0, -170.0, -140.0] },
  { n: 'Hawaii deep-set tuna longline fishery', g: 'longline', box: [15.0, 25.0, -165.0, -150.0] },
  { n: 'Northwest Atlantic pelagic longline fishery', g: 'longline', circle: 1, box: [30.0, 45.0, -75.0, -40.0] },
  { n: 'Mediterranean swordfish longline fishery', g: 'longline', box: [35.0, 42.0, 0.0, 20.0] },
  { n: 'South Pacific tuna longline fishery', g: 'longline', box: [-25.0, -10.0, 160.0, 180.0] },
  { n: 'Western Pacific tuna purse seine fishery', g: 'seine', box: [-10.0, 10.0, 140.0, 180.0] },
  { n: 'Indian Ocean tuna purse seine fishery', g: 'seine', box: [-10.0, 10.0, 45.0, 75.0] },
  { n: 'Peru anchoveta purse seine fishery', g: 'seine', box: [-18.0, -5.0, -82.0, -76.5] },
  { n: 'Baja California coastal gillnet fishery', g: 'gillnet', box: [22.0, 32.0, -117.5, -109.0] },
  { n: 'Peru artisanal gillnet fishery', g: 'gillnet', box: [-18.0, -3.5, -81.5, -76.0] },
  { n: 'Bay of Bengal gillnet fishery', g: 'gillnet', box: [15.0, 22.5, 80.0, 92.0] },
  { n: 'Mediterranean coastal gillnet fishery', g: 'gillnet', box: [31.0, 44.0, 0.0, 36.0] },
  { n: 'Arafura Sea (ghost net hotspot)', g: 'ghost', box: [-12.0, -9.0, 130.0, 142.0] },
  { n: 'North Pacific garbage patch (ghost nets)', g: 'ghost', box: [28.0, 40.0, -155.0, -135.0] },
];
export const FISH_FACTS = {
  trawl: 'Trawlers drag a funnel-shaped net along the bottom. Turtles caught inside can drown if they cannot get out.',
  ted: 'This trawl has a turtle excluder device (TED): a metal grid in the net that guides turtles out of an escape hatch. US shrimp trawlers must use them, and they let out about 97% of turtles.',
  longline: 'Longliners set a fishing line many kilometres long, with thousands of baited hooks hanging from it. Turtles bite the bait and get hooked.',
  circle: 'This fishery has to use circle hooks with fish bait, which catch on the jaw instead of being swallowed. After Hawaii\'s swordfish fleet switched in 2004, it caught about 90% fewer loggerheads and over 80% fewer leatherbacks.',
  seine: 'Purse seiners circle a school of tuna with a huge net and pull the bottom closed like a drawstring purse. Many fish around floating objects (FADs) that also attract turtles.',
  gillnet: 'Gillnets hang like invisible walls in the water. They are one of the biggest causes of turtle deaths in coastal waters.',
  ghost: 'A ghost net: fishing net lost or dumped at sea that keeps catching animals for years. Turtles are its most common victims.',
  panga: 'Small fishing boats with outboard motors work most tropical coasts. Their propellers are a real danger to turtles at the surface.',
};

/* ---------- offshore oil and gas (k: jacket fixed platforms, s: spar/TLP deepwater floaters, f: FPSO production ships) ---------- */
export const OILFIELDS = [
  { n: 'US Gulf of Mexico shelf oil and gas fields', k: 'jacket', dens: .5, box: [27.6, 29.6, -94.5, -88.6] },
  { n: 'US Gulf of Mexico deepwater fields', k: 'spar', dens: .12, box: [26.0, 28.4, -94.5, -87.5] },
  { n: 'Bay of Campeche (Cantarell) oil fields', k: 'jacket', dens: .35, box: [19.0, 20.3, -92.8, -91.4] },
  { n: 'North Sea oil and gas fields', k: 'jacket', dens: .22, box: [53.0, 61.5, 1.0, 5.0] },
  { n: 'Campos and Santos Basins (pre-salt)', k: 'fpso', dens: .12, box: [-25.5, -21.0, -43.5, -39.5] },
  { n: 'Persian Gulf offshore fields', k: 'jacket', dens: .4, box: [24.2, 29.5, 48.5, 54.0] },
  { n: 'Niger Delta offshore fields', k: 'jacket', dens: .3, box: [3.6, 5.0, 4.5, 8.0] },
  { n: 'Angola deepwater fields', k: 'fpso', dens: .12, box: [-8.5, -5.0, 10.5, 12.5] },
  { n: 'Bass Strait (Gippsland) fields', k: 'jacket', dens: .25, box: [-38.8, -38.0, 147.5, 148.6] },
  { n: 'North West Shelf gas fields', k: 'jacket', dens: .15, box: [-20.5, -19.0, 115.0, 117.0] },
  { n: 'Bohai Bay oil fields', k: 'jacket', dens: .3, box: [37.6, 40.0, 118.5, 121.0] },
  { n: 'Gulf of Thailand gas fields', k: 'jacket', dens: .25, box: [6.0, 10.0, 101.0, 103.0] },
  { n: 'Offshore Sarawak and Brunei fields', k: 'jacket', dens: .2, box: [4.0, 7.0, 113.0, 116.0] },
  { n: 'Santa Barbara Channel platforms', k: 'jacket', dens: .25, box: [34.0, 34.45, -120.5, -119.3] },
  { n: 'Cook Inlet platforms', k: 'jacket', dens: .25, box: [60.5, 61.1, -151.8, -151.2] },
  { n: 'Trinidad offshore gas fields', k: 'jacket', dens: .25, box: [9.6, 11.0, -61.0, -60.0] },
];
export const OIL_FACTS = {
  jacket: 'An offshore oil platform standing on steel legs. Below the water its legs are covered in corals, mussels and sponges, and fish crowd around them like a reef.',
  spar: 'A deepwater platform that floats, held in place by mooring lines anchored to the seabed far below.',
  fpso: 'An FPSO: a ship that pumps up oil through risers from wells deep below, stores it, and loads it onto tankers.',
  pipe: 'A pipeline on the seabed carries oil or gas from the platforms to shore.',
};

/* ---------- offshore wind farms (operating) ---------- */
export const WINDFARMS = [
  { n: 'Hornsea wind farms (UK)', box: [53.75, 54.1, 1.55, 2.35], f: 'Hornsea 2 was the biggest offshore wind farm in the world when it opened in 2022.' },
  { n: 'Dogger Bank wind farm (UK)', box: [54.7, 55.1, 1.8, 2.8], f: 'Being built on a sandbank in the middle of the North Sea, it is set to be one of the largest offshore wind farms in the world.' },
  { n: 'London Array (UK)', box: [51.58, 51.72, 1.35, 1.62] },
  { n: 'Walney wind farms (UK)', box: [53.95, 54.12, -3.65, -3.3] },
  { n: 'Gemini wind farm (Netherlands)', box: [54.0, 54.1, 5.9, 6.1] },
  { n: 'Borssele wind farms (Netherlands)', box: [51.6, 51.75, 2.85, 3.1] },
  { n: 'Belgian offshore wind zone', box: [51.55, 51.72, 2.55, 2.95] },
  { n: 'German Bight wind farms', box: [54.25, 54.65, 6.1, 7.1] },
  { n: 'Horns Rev wind farms (Denmark)', box: [55.45, 55.65, 7.65, 8.0] },
  { n: 'Kriegers Flak wind farm (Denmark)', box: [54.98, 55.1, 12.75, 13.0] },
  { n: 'Rudong offshore wind farms (China)', box: [32.25, 32.8, 121.2, 121.85] },
  { n: 'Changhua offshore wind farms (Taiwan)', box: [24.0, 24.3, 120.05, 120.4] },
  { n: 'Block Island Wind Farm (USA)', box: [41.1, 41.14, -71.54, -71.5], f: 'The first offshore wind farm in the United States: five turbines, switched on in 2016.' },
  { n: 'South Fork Wind (USA)', box: [40.95, 41.01, -71.16, -71.05] },
  { n: 'Vineyard Wind 1 (USA)', box: [40.94, 41.06, -70.6, -70.4] },
  { n: 'Hywind Scotland (floating)', box: [57.46, 57.5, -1.39, -1.33], float: 1, f: 'The world\'s first floating wind farm (2017): its turbines float on long spar buoys moored to the seabed.' },
];
export const WIND_FACT = 'An offshore wind turbine. Its steel foundation is soon covered in mussels and anemones, and fish gather around it like a reef.';

/* ---------- sea bridges and bridge-tunnels: a-b endpoints, kind, deck clearance (m), tower height (m), main span position (0..1) ---------- */
export const BRIDGES = [
  { n: 'Chesapeake Bay Bridge–Tunnel', a: [36.917, -76.115], b: [37.105, -75.975], k: 'trestle', deck: 8, tunnels: [[.22, .3], [.55, .63]], islands: [.22, .3, .55, .63], hi: [[.86, .89, 22.9], [.96, .985, 12.2]], f: 'A 28 km crossing (1964) of low bridges, two 1.6 km tunnels under the shipping channels, and four artificial islands. Loggerheads and Kemp\'s ridleys feed around its pilings every summer.' },
  { n: 'Øresund Bridge', a: [55.566, 12.912], b: [55.592, 12.788], k: 'cable', deck: 57, tower: 204, main: .55, islands: [1], f: 'Links Sweden and Denmark (2000): 7.8 km of bridge to the artificial island of Peberholm, then the Drogden Tunnel.' },
  { n: 'Great Belt East Bridge', a: [55.343, 11.083], b: [55.333, 10.975], k: 'susp', deck: 65, tower: 254, main: .5, islands: [1], tcol: '#a8a6a0', f: 'Its 1,624 m main span (1998) is one of the longest in the world. The railway crosses in a tunnel bored under the seabed.' },
  { n: 'Hong Kong–Zhuhai–Macau Bridge', a: [22.3, 113.93], b: [22.21, 113.58], k: 'cable', deck: 40, tower: 160, main: .62, tunnels: [[.05, .3]], islands: [.05, .3], f: 'The world\'s longest sea crossing (2018), 55 km including a 6.7 km immersed tunnel between two artificial islands. Chinese white dolphins live in these waters.' },
  { n: 'Old Seven Mile Bridge', a: [24.707, -81.112], b: [24.702, -81.158], k: 'trestle', deck: 7, islands: [1], dcol: '#8a8478', f: 'The original 1912 railway bridge of the Overseas Railroad, now a path for walkers and cyclists out to Pigeon Key.' },
  { n: 'Seven Mile Bridge', a: [24.708, -81.115], b: [24.684, -81.236], k: 'trestle', deck: 20, main: .5, f: 'An 11 km bridge (1982) through the Florida Keys. Turtles swim beneath it between the Gulf and the Atlantic.' },
  { n: 'Confederation Bridge', a: [46.243, -63.69], b: [46.17, -63.8], k: 'girder', deck: 40, main: .5, ice: 1, f: 'At 12.9 km (1997), the longest bridge over ice-covered water in the world. Cones on its piers at the waterline break up drifting sea ice.' },
  { n: 'King Fahd Causeway', a: [26.183, 50.22], b: [26.182, 50.45], k: 'trestle', deck: 10, islands: [.5], f: 'A 25 km chain of five bridges and seven embankments (1986) linking Saudi Arabia and Bahrain, with a border station on an artificial island halfway across.' },
  { n: 'Hangzhou Bay Bridge', a: [30.66, 121.03], b: [30.3, 121.15], k: 'cable', deck: 47, tower: 180, main: .3, f: 'A 36 km bridge (2008) across a bay famous for its tidal bore.' },
  { n: 'Jiaozhou Bay Bridge', a: [36.15, 120.35], b: [36.08, 120.12], k: 'trestle', deck: 15, f: 'At 26.7 km (2011), it crosses Jiaozhou Bay at Qingdao on more than 5,000 piles.' },
  { n: 'Incheon Bridge', a: [37.385, 126.64], b: [37.455, 126.515], k: 'cable', deck: 74, tower: 230, main: .5, f: 'A 21 km bridge (2009) to Incheon airport. Its two inverted-Y towers are 230 m tall, with 74 m of clearance for ships.' },
  { n: 'Second Penang Bridge', a: [5.29, 100.3], b: [5.24, 100.44], k: 'girder', deck: 30, main: .55, f: 'A 24 km bridge (2014) to Penang Island, 16.9 km of it over water, with 30 m of clearance at its main span.' },
  { n: 'Rio–Niterói Bridge', a: [-22.875, -43.2], b: [-22.86, -43.12], k: 'girder', deck: 72, main: .5, f: 'A 13 km bridge (1974) across Guanabara Bay.' },
  { n: 'Rion–Antirrion Bridge', a: [38.318, 21.774], b: [38.34, 21.766], k: 'cable', deck: 52, tower: 164, main: .5, multi: 4, f: 'Built (2004) in deep water in an earthquake zone, its piers rest on beds of gravel so they can shift safely.' },
  { n: 'Busan–Geoje Fixed Link', a: [35.03, 128.84], b: [34.98, 128.66], k: 'cable', deck: 52, tower: 156, main: .7, tunnels: [[.03, .42]], islands: [.42], f: 'Its 3.2 km immersed tunnel (2010) lies 48 m below the surface, the deepest immersed road tunnel in the world when it opened.' },
  { n: 'Tokyo Bay Aqua-Line', a: [35.515, 139.78], b: [35.415, 139.925], k: 'trestle', deck: 15, tunnels: [[0, .69]], islands: [.35, .69], f: 'A 9.6 km tunnel under Tokyo Bay (1997) joins a 4.4 km bridge at Umihotaru, a rest-stop island in the bay. The Kaze no Tō ventilation tower stands on its own island above the middle of the tunnel.' },
  { n: 'Sunshine Skyway Bridge', a: [27.58, -82.65], b: [27.66, -82.67], k: 'cable', deck: 55, tower: 131, main: .5, f: 'Crosses the mouth of Tampa Bay (1987); manatees and turtles swim beneath it.' },
  { n: 'Golden Gate Bridge', a: [37.808, -122.476], b: [37.832, -122.48], k: 'susp', deck: 67, tower: 227, main: .5, tcol: '#c0362c', dcol: '#c0362c', f: 'Opened in 1937 with a 1,280 m main span across the entrance to San Francisco Bay.' },
  { n: 'Akashi Kaikyō Bridge', a: [34.632, 135.032], b: [34.601, 135.009], k: 'susp', deck: 65, tower: 298, main: .5, tcol: '#9aa89a', f: 'Its 1,991 m main span (1998) was the longest in the world until 2022. It is painted green-grey to echo the forests of Japan.' },
  { n: '1915 Çanakkale Bridge', a: [40.355, 26.615], b: [40.325, 26.657], k: 'susp', deck: 70, tower: 318, main: .5, tcol: '#c8423a', tcol2: '#f2f0ea', f: 'Across the Dardanelles, it has had the longest suspension span in the world, 2,023 m, since 2022. Its 318 m towers are painted red and white, like the Turkish flag.' },
];

/* ---------- undersea tunnels: immersed tubes lie in a trench on the seabed under rock armour; bored tunnels run far below the seabed ---------- */
export const TUNNELS = [
  { n: 'Drogden Tunnel', a: [55.605, 12.72], b: [55.616, 12.655], k: 'immersed', f: 'A 4 km immersed tunnel (2000): concrete sections sunk into a trench in the seabed and covered with rock, so ships pass over it.' },
  { n: 'Marmaray Tunnel', a: [41.012, 28.98], b: [41.025, 29.015], k: 'immersed', f: 'A railway tube (2013) laid about 60 m deep across the Bosphorus, the deepest immersed tunnel in the world when built.' },
  { n: 'Channel Tunnel', a: [51.09, 1.15], b: [50.92, 1.78], k: 'bored', f: 'Far beneath you, 38 km of railway tunnel (1994) runs through the chalk under the seabed, up to 75 m below the sea surface.' },
  { n: 'Seikan Tunnel', a: [41.4, 140.3], b: [41.2, 140.4], k: 'bored', f: 'A 54 km railway tunnel (1988) bored deep under the Tsugaru Strait, 240 m below sea level.' },
  { n: 'Eurasia Tunnel', a: [41.0, 28.99], b: [41.0, 29.03], k: 'bored', f: 'A road tunnel (2016) bored beneath the Bosphorus seabed.' },
  { n: 'Great Belt railway tunnel', a: [55.34, 11.08], b: [55.33, 10.98], k: 'bored', f: 'Trains cross under the Great Belt in a tunnel bored through the seabed (1997).' },
];

/* ---------- subsea cables and pipelines (approximate routes) ---------- */
export const CABLES = [
  { n: 'Transatlantic internet cable (New York–Cornwall)', k: 'cable', pts: [[40.6, -73.0], [41.5, -60], [45, -40], [49, -20], [50.1, -5.6]] },
  { n: 'Transatlantic internet cable (Virginia Beach–Bilbao)', k: 'cable', pts: [[36.85, -75.9], [38, -60], [41, -40], [43.5, -15], [43.4, -3.0]] },
  { n: 'Transpacific internet cable (Oregon–Japan)', k: 'cable', pts: [[45.4, -124.1], [45, -150], [40, 180], [36, 160], [35.0, 140.0]] },
  { n: 'Asia–Europe internet cable', k: 'cable', pts: [[1.3, 104.0], [5.9, 95.3], [6, 80], [12, 51], [20, 38.5], [29.9, 32.6], [31.5, 32.3], [36, 20], [43.3, 5.4]] },
  { n: 'Langeled gas pipeline (Norway–UK)', k: 'pipe', pts: [[62.8, 6.9], [61, 3.5], [58.5, 2.3], [56, 1.0], [53.9, -0.1]] },
  { n: 'Gulf of Mexico pipeline network', k: 'pipe', pts: [[28.2, -90.5], [28.9, -90.2], [29.2, -90.0]] },
];
export const CABLE_FACT = 'An undersea internet cable. Cables like this, about as thick as a garden hose out here, carry almost all of the internet traffic between continents.';
export const PIPE_FACT = 'A gas pipeline lying on the seabed, coated in concrete to keep it from floating.';

/* ---------- narrow straits the coarse world grid (0.25°, ~28 km) fills in as land: centre line, real width (km) and depth (m) ---------- */
export const STRAITS = [
  { n: 'Øresund', w: 14, d: 15, pts: [[56.1, 12.62], [56.03, 12.62], [55.8, 12.66], [55.58, 12.82], [55.35, 12.75], [55.15, 12.7]] },
  { n: 'Great Belt', w: 16, d: 30, pts: [[55.95, 10.95], [55.6, 11.0], [55.34, 11.03], [55.1, 11.0], [54.8, 11.0]] },
  { n: 'Golden Gate', w: 2.2, d: 60, pts: [[37.79, -122.6], [37.81, -122.5], [37.82, -122.45], [37.8, -122.38], [37.7, -122.3]] },
  { n: 'Bosphorus', w: 1.6, d: 65, pts: [[41.25, 29.13], [41.18, 29.08], [41.1, 29.06], [41.04, 29.02], [41.0, 28.99], [40.95, 28.98]] },
  { n: 'Akashi Strait', w: 4, d: 100, pts: [[34.6, 134.85], [34.62, 134.98], [34.62, 135.08], [34.6, 135.2]] },
  { n: 'Rion–Antirrion strait', w: 2.5, d: 65, pts: [[38.28, 21.55], [38.33, 21.72], [38.35, 21.8], [38.36, 21.95]] },
  { n: 'Tokyo Bay', w: 14, d: 35, pts: [[35.15, 139.72], [35.3, 139.75], [35.45, 139.82], [35.58, 139.9]] },
  { n: 'Northumberland Strait', w: 14, d: 20, pts: [[45.8, -62.4], [46.05, -63.2], [46.2, -63.76], [46.45, -64.3]] },
  { n: 'Gulf of Bahrain', w: 20, d: 10, pts: [[26.5, 50.25], [26.18, 50.34], [25.85, 50.38]] },
  { n: 'Hangzhou Bay', w: 26, d: 10, pts: [[30.45, 120.7], [30.48, 121.1], [30.55, 121.6], [30.65, 122.1]] },
  { n: 'Jiaozhou Bay', w: 14, d: 8, pts: [[35.98, 120.3], [36.1, 120.24], [36.2, 120.22]] },
  { n: 'Guanabara Bay', w: 9, d: 15, pts: [[-23.0, -43.15], [-22.88, -43.16], [-22.75, -43.15]] },
];
