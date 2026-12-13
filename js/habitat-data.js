/* First Tide - habitat-data.js
   Where real seabed habitats are. Boxes are [latMin, latMax, lonMin, lonMax]; depths are real metres. */

/* eastern oyster reefs: Chesapeake Bay, the Gulf coast and the southeast US estuaries */
export const OYSTER = [[36.8, 39.6, -77.4, -75.8], [28.8, 30.6, -95.0, -84.0], [29.5, 32.5, -82.0, -80.3]];
/* blue mussel beds: Wadden Sea and the southern North Sea, Gulf of Maine, western Baltic */
export const MUSSEL = [[52.8, 55.6, 4.0, 9.5], [42.0, 45.2, -71.0, -66.0], [54.0, 58.0, 9.5, 14.0]];
/* Posidonia seagrass meadows grow to about 40 m across the Mediterranean */
export const POSIDONIA = [[30.0, 46.0, -6.0, 36.5]];
/* sponge and sea-fan hard bottom: Florida shelf, southeast US "live bottom", Gulf of Mexico banks (Flower Garden Banks area) */
export const HARDBOTTOM = [[24.0, 34.5, -84.8, -76.5], [27.5, 28.5, -94.5, -92.5]];
/* cold-water coral (Lophelia / Desmophyllum pertusum) reefs, 150-1000 m: Norwegian shelf, Rockall and Porcupine, Blake Plateau, Viosca Knoll */
export const COLDCORAL = [[62.0, 68.5, 4.0, 15.0], [50.0, 58.0, -17.0, -8.0], [29.0, 33.0, -80.0, -76.5], [28.8, 29.4, -88.8, -87.6]];
/* glass sponge reefs, found nowhere else on Earth: Hecate Strait and the Strait of Georgia, British Columbia */
export const GLASSSPONGE = [[49.0, 54.5, -131.5, -123.0]];
/* mangrove coasts (shallowest water only) */
export const MANGROVE = [[24.8, 26.0, -81.9, -80.2], [15.0, 21.5, -90.0, -86.5], [-3.0, 6.0, -52.0, -35.0], [20.5, 22.8, 88.0, 90.5], [-18.0, -10.0, 120.0, 145.0], [-10.0, 6.0, 95.0, 141.0], [3.0, 11.0, -18.0, -10.0], [7.0, 22.0, -108.0, -80.0], [-27.0, -18.0, 30.0, 50.0], [18.0, 24.0, -78.0, -66.0]];

/* red drum spawning coasts: US Atlantic from Chesapeake Bay south, and the Gulf of Mexico */
export const REDDRUM_AREA = [[24.5, 38.5, -98.0, -75.0]];

export const HAB_FACTS = {
  oyster: 'An oyster reef. Each oyster filters about 200 litres of water a day, and the reef shelters crabs and small fish.',
  mussel: 'A mussel bed: millions of blue mussels holding on with sticky threads, filtering the water.',
  posidonia: 'A Posidonia seagrass meadow. Some of these meadows are thousands of years old, among the oldest living things on Earth.',
  hard: 'A sponge and sea-fan garden on hard rock bottom. Hawksbills eat sponges like these.',
  coldcoral: 'A cold-water coral reef. It grows in total darkness, feeding on drifting food, and can be thousands of years old.',
  glass: 'A glass sponge reef. Their skeletons are made of glass, and reefs like this were thought extinct for millions of years until they were found here in 1987.',
  mangrove: 'Mangrove roots: a nursery where young fish, sharks and turtles hide from predators.',
  eels: 'Garden eels! They live in burrows in the sand and duck down if anything comes too close.',
  pens: 'Sea pens: soft corals shaped like old quill pens, anchored in the mud. Some glow when touched.',
};
