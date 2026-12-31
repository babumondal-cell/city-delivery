import { CityId, CitySpec, RoadNode, RoadSegment } from "./types";
import { KOLKATA_SPEC, sampleKolkataHeight } from "./kolkata";

/** Helper to generate a clean connected N×M arterial grid for each unique Indian city. */
function makeGrid(
  prefix: string,
  xs: number[],
  zs: number[],
  width: number,
  nameFn: (axis: "ns" | "ew", idx: number) => string,
  skipSeg?: (axis: "ns" | "ew", xi: number, zi: number) => boolean,
  bridgeFn?: (axis: "ns" | "ew", xi: number, zi: number) => { isBridge: boolean; peakY: number } | null
): { nodes: RoadNode[]; segments: RoadSegment[]; id: (xi: number, zi: number) => string } {
  const id = (xi: number, zi: number) => `${prefix}_${xi}_${zi}`;
  const nodes: RoadNode[] = [];
  for (let xi = 0; xi < xs.length; xi++) {
    for (let zi = 0; zi < zs.length; zi++) {
      nodes.push({ id: id(xi, zi), x: xs[xi], z: zs[zi] });
    }
  }
  const segments: RoadSegment[] = [];
  for (let xi = 0; xi < xs.length; xi++) {
    for (let zi = 0; zi < zs.length - 1; zi++) {
      if (skipSeg?.("ns", xi, zi)) continue;
      const br = bridgeFn?.("ns", xi, zi);
      segments.push({
        id: `${prefix}_ns_${xi}_${zi}`,
        from: id(xi, zi),
        to: id(xi, zi + 1),
        width: br?.isBridge ? width + 2 : width,
        name: nameFn("ns", xi),
        isBridge: br?.isBridge,
        peakY: br?.peakY ?? 0,
        lanes: 2,
        speedLimit: br?.isBridge ? 19 : 17,
      });
    }
  }
  for (let zi = 0; zi < zs.length; zi++) {
    for (let xi = 0; xi < xs.length - 1; xi++) {
      if (skipSeg?.("ew", xi, zi)) continue;
      const br = bridgeFn?.("ew", xi, zi);
      segments.push({
        id: `${prefix}_ew_${xi}_${zi}`,
        from: id(xi, zi),
        to: id(xi + 1, zi),
        width: br?.isBridge ? width + 2 : width,
        name: nameFn("ew", zi),
        isBridge: br?.isBridge,
        peakY: br?.peakY ?? 0,
        lanes: 2,
        speedLimit: br?.isBridge ? 20 : 17,
      });
    }
  }
  return { nodes, segments, id };
}

// =========================================================
// 2. DELHI — Wide Ceremonial Boulevards & Imperial Arches
// =========================================================
const delhiXs = [-190, -95, 0, 95, 190];
const delhiZs = [-190, -95, 0, 95, 190];
const delhiGrid = makeGrid("dl", delhiXs, delhiZs, 22, (axis, i) =>
  axis === "ns"
    ? ["Ring Rd West", "Janpath", "Kartavya Path", "Ring Rd East", "Yamuna Marg"][i] ?? "Delhi Rd"
    : ["Mehrauli Rd", "Lodhi Rd", "Rajpath Ave", "Connaught Outer", "Red Fort Rd"][i] ?? "Delhi Ave"
);

export const DELHI_SPEC: CitySpec = {
  id: "delhi",
  name: "Delhi",
  state: "NCR",
  tagline: "Heart of India",
  description:
    "Blast down wide Kartavya Path straight toward India Gate, drift around Connaught Place, and explore Red Fort, Qutub Minar & Lotus Temple!",
  status: "playable",
  thumbnailUrl: "/images/cities/delhi.jpg",
  ambienceKind: "urban_metro",
  trafficDifficulty: 5,
  trafficLabel: "Intense Metro Traffic",
  landmarkPreviewList: ["India Gate", "Red Fort", "Qutub Minar", "Connaught Place", "Lotus Temple"],
  landmarks: [
    { id: "india_gate", name: "India Gate", localName: "इंडिया गेट", district: "Central Vista", description: "Iconic sandstone triumphal arch anchoring Delhi's grand ceremonial lawn boulevard.", x: 0, z: 0, discoverRadius: 48, dropX: 0, dropZ: -38, rewardCoins: 100, color: "#d4a373" },
    { id: "connaught_place", name: "Connaught Place", localName: "कनॉट प्लेस", district: "CP Inner Circle", description: "Famous white Georgian colonnaded circular market ring humming with cafes & cabs.", x: 0, z: 95, discoverRadius: 48, dropX: 0, dropZ: 95, rewardCoins: 90, color: "#f8fafc" },
    { id: "red_fort", name: "Red Fort", localName: "लाल किला", district: "Old Delhi", description: "Monumental Mughal red-sandstone citadel crowned with crisp white marble domes.", x: 142, z: 142, discoverRadius: 56, dropX: 95, dropZ: 142, rewardCoins: 110, color: "#c8553d" },
    { id: "qutub_minar", name: "Qutub Minar", localName: "क़ुतुब मीनार", district: "Mehrauli", description: "Soaring fluted red-sandstone victory minaret ringed with sculpted balconies.", x: -142, z: -142, discoverRadius: 46, dropX: -95, dropZ: -142, rewardCoins: 95, color: "#b45309" },
    { id: "lotus_temple", name: "Lotus Temple", localName: "लोटस टेम्पल", district: "Kalkaji", description: "Sculptural white marble petals blooming above tranquil blue reflecting pools.", x: 142, z: -142, discoverRadius: 52, dropX: 95, dropZ: -142, rewardCoins: 100, color: "#e0f2fe" },
  ],
  palette: {
    skyTop: "#246eb9",
    skyMid: "#8cc4ea",
    skyHorizon: "#ffdfba",
    fogColor: "#f2e1c4",
    asphalt: "#3b3e46",
    buildingColors: ["#d4a373", "#c8553d", "#f4ede2", "#e2b887", "#e9c46a", "#bc6c25"],
    accentColor: "#22c55e",
    riverColor: "#3b82a6",
    taxiColor: "#1f2937",
    busColor: "#dc2626",
    busStripe: "#f8fafc",
    autoColor: "#16a34a",
    treeColor: "#3f7d3a",
    treeAltColor: "#5c9e47",
  },
  spawn: { x: 0, z: -120, yaw: 0 }, // Straight down wide Kartavya Path toward India Gate!
  worldHalfSize: 270,
  nodes: delhiGrid.nodes,
  segments: delhiGrid.segments,
  signalNodeIds: [delhiGrid.id(1, 1), delhiGrid.id(2, 1), delhiGrid.id(2, 3), delhiGrid.id(3, 2), delhiGrid.id(3, 3)],
  skylineTheme: "imperial",
};

// =========================================================
// 3. MUMBAI — Arabian Sea Coast, Marine Drive & Sea Link
// =========================================================
const mumXs = [-165, -75, 15, 105, 195];
const mumZs = [-190, -95, 0, 95, 190];
const mumGrid = makeGrid(
  "mb",
  mumXs,
  mumZs,
  19,
  (axis, i) =>
    axis === "ns"
      ? ["Sea Link Corridor", "Marine Drive", "D.N. Road", "S.V. Road", "Western Express"][i] ?? "Mumbai Rd"
      : ["Colaba Causeway", "Worli Seaface", "Churchgate Rd", "Bandra Link", "Juhu Tara Rd"][i] ?? "Mumbai Ave",
  (axis, xi, zi) => {
    // Only Sea Link (Z=0, Z=95) extends over Arabian Sea west of Marine Drive!
    if (axis === "ns" && xi === 0) return zi !== 2; // Connects Sea Link outer node Z=0 to Z=95
    if (axis === "ew" && xi === 0) return zi !== 2 && zi !== 3;
    return false;
  },
  (axis, xi, zi) => {
    if (axis === "ew" && xi === 0 && (zi === 2 || zi === 3)) return { isBridge: true, peakY: 4.5 };
    if (axis === "ns" && xi === 0 && zi === 2) return { isBridge: true, peakY: 4.5 };
    return null;
  }
);

export const MUMBAI_SPEC: CitySpec = {
  id: "mumbai",
  name: "Mumbai",
  state: "Maharashtra",
  tagline: "City of Dreams",
  description:
    "Sweep along Marine Drive beside the Arabian Sea, race across the soaring Bandra-Worli Sea Link, and dodge kaali-peeli cabs past Gateway of India & CST!",
  status: "playable",
  thumbnailUrl: "/images/cities/mumbai.jpg",
  ambienceKind: "coastal",
  trafficDifficulty: 5,
  trafficLabel: "Dense Coastal Rush",
  landmarkPreviewList: ["Gateway of India", "Marine Drive", "Bandra-Worli Sea Link", "CST Station", "Juhu Beach"],
  landmarks: [
    { id: "gateway_of_india", name: "Gateway of India", localName: "गेटवे ऑफ़ इंडिया", district: "Apollo Bunder", description: "Grand Indo-Saracenic basalt arch welcoming boats along the sparkling Arabian Sea.", x: -98, z: -145, discoverRadius: 48, dropX: -75, dropZ: -145, rewardCoins: 110, color: "#d4a373" },
    { id: "marine_drive", name: "Marine Drive", localName: "मरीन ड्राइव", district: "Queen's Necklace", description: "Golden-hour coastal boulevard hugging Art Deco facades & shimmering sea waves.", x: -75, z: -45, discoverRadius: 44, dropX: -75, dropZ: -45, rewardCoins: 85, color: "#facc15" },
    { id: "sea_link", name: "Bandra-Worli Sea Link", localName: "बांद्रा-वर्ली सी लिंक", district: "Arabian Sea", description: "Soaring white cable-stayed sea bridge arching dramatically across Mumbai's bay!", x: -128, z: 48, discoverRadius: 56, dropX: -165, dropZ: 0, rewardCoins: 120, color: "#f8fafc" },
    { id: "cst_station", name: "CST Terminus", localName: "छत्रपती शिवाजी टर्मिनस", district: "Fort", description: "Ornate Victorian-Gothic sandstone heritage terminal with central ribbed dome & spires.", x: 60, z: -48, discoverRadius: 50, dropX: 15, dropZ: -48, rewardCoins: 100, color: "#e7b98f" },
    { id: "juhu_beach", name: "Juhu Beach", localName: "जुहू बीच", district: "West Coast", description: "Sunny golden beach strip lined with coconut palms and colourful striped umbrellas.", x: -108, z: 165, discoverRadius: 52, dropX: -75, dropZ: 155, rewardCoins: 90, color: "#38bdf8" },
  ],
  palette: {
    skyTop: "#1d5fa8",
    skyMid: "#62b1df",
    skyHorizon: "#ffd29d",
    fogColor: "#e8dac6",
    asphalt: "#363e4b",
    buildingColors: ["#cbd5e1", "#e7b98f", "#94a3b8", "#f1dec3", "#fde68a", "#e29578"],
    accentColor: "#facc15",
    riverColor: "#156d8c",
    taxiColor: "#1f242d", // Kaali-peeli!
    busColor: "#dc2626", // Red BEST bus!
    busStripe: "#f8fafc",
    autoColor: "#16a34a",
    treeColor: "#2d8a4e",
    treeAltColor: "#44a862",
  },
  spawn: { x: -75, z: -118, yaw: 0 }, // Cruises straight up Marine Drive with sea on left & skyline right!
  worldHalfSize: 270,
  nodes: mumGrid.nodes,
  segments: mumGrid.segments,
  signalNodeIds: [mumGrid.id(1, 2), mumGrid.id(1, 3), mumGrid.id(2, 1), mumGrid.id(2, 2), mumGrid.id(3, 2)],
  skylineTheme: "coastal",
};

// =========================================================
// 4. BENGALURU — Garden Tech City & Glossy Skyline
// =========================================================
const blrXs = [-180, -90, 0, 90, 180];
const blrZs = [-180, -90, 0, 90, 180];
const blrGrid = makeGrid("bl", blrXs, blrZs, 19, (axis, i) =>
  axis === "ns"
    ? ["Outer Ring W", "Vittal Mallya", "Cubbon Rd", "MG Metro Corridor", "Indiranagar 100ft"][i] ?? "BLR Rd"
    : ["Lalbagh Rd", "Residency Rd", "MG Road", "Vidhana Ave", "Hebbal Link"][i] ?? "BLR Ave"
);

export const BENGALURU_SPEC: CitySpec = {
  id: "bengaluru",
  name: "Bengaluru",
  state: "Karnataka",
  tagline: "Garden Tech City",
  description:
    "Zip past pink flowering Cubbon Park avenues, grand white Vidhana Soudha, Lalbagh Glass House, UB City towers & bustling MG Road metro line!",
  status: "playable",
  thumbnailUrl: "/images/cities/bengaluru.jpg",
  ambienceKind: "garden",
  trafficDifficulty: 4,
  trafficLabel: "Leafy Tech Rush",
  landmarkPreviewList: ["Vidhana Soudha", "Cubbon Park", "Lalbagh", "MG Road", "UB City"],
  landmarks: [
    { id: "vidhana_soudha", name: "Vidhana Soudha", localName: "ವಿಧಾನ ಸೌಧ", district: "Ambedkar Veedhi", description: "Majestic white-granite Neo-Dravidian legislature crowned with central dome & turrets.", x: -45, z: 45, discoverRadius: 52, dropX: 0, dropZ: 45, rewardCoins: 110, color: "#f8fafc" },
    { id: "cubbon_park", name: "Cubbon Park", localName: "ಕಬ್ಬನ್ ಪಾರ್ಕ್", district: "Central Greens", description: "Emerald botanical lung bursting with pink flowering trees & shaded bandstand paths.", x: -45, z: -45, discoverRadius: 48, dropX: 0, dropZ: -45, rewardCoins: 90, color: "#f472b6" },
    { id: "lalbagh", name: "Lalbagh Glass House", localName: "ಲಾಲ್‌ಬಾಗ್", district: "South Bengaluru", description: "Victorian crystal-and-white-iron conservatory nestled amid blooming lawns.", x: 45, z: -135, discoverRadius: 50, dropX: 0, dropZ: -135, rewardCoins: 95, color: "#bae6fd" },
    { id: "mg_road", name: "MG Road", localName: "ಎಂ.ಜಿ. ರಸ್ತೆ", district: "CBD Metro Zone", description: "Vibrant commercial boulevard under the elevated metro viaduct.", x: 90, z: 0, discoverRadius: 38, dropX: 90, dropZ: 0, rewardCoins: 80, color: "#38bdf8" },
    { id: "ub_city", name: "UB City", localName: "ಯು.ಬಿ. ಸಿಟಿ", district: "Vittal Mallya", description: "Champagne-gold luxury skyscraper cluster towering above Bengaluru's canopy.", x: 135, z: 135, discoverRadius: 52, dropX: 90, dropZ: 135, rewardCoins: 100, color: "#eab308" },
  ],
  palette: {
    skyTop: "#2563eb",
    skyMid: "#7dd3fc",
    skyHorizon: "#e6fff5",
    fogColor: "#d9f0ea",
    asphalt: "#3b4252",
    buildingColors: ["#e2e8f0", "#cbd5e1", "#60a5fa", "#38bdf8", "#f1f5f9", "#c2b29f"],
    accentColor: "#10b981",
    riverColor: "#2e8ca6",
    taxiColor: "#f8fafc",
    busColor: "#0284c7", // BMTC Volvo blue!
    busStripe: "#e0f2fe",
    autoColor: "#16a34a",
    treeColor: "#2e8b57",
    treeAltColor: "#f472b6", // Iconic Bengaluru pink tabebuia blooms!
  },
  spawn: { x: 0, z: -112, yaw: 0 },
  worldHalfSize: 265,
  nodes: blrGrid.nodes,
  segments: blrGrid.segments,
  signalNodeIds: [blrGrid.id(1, 2), blrGrid.id(2, 1), blrGrid.id(2, 2), blrGrid.id(3, 2), blrGrid.id(3, 3)],
  skylineTheme: "garden",
};

// =========================================================
// 5. CHENNAI — Bay of Bengal Marina Beach & Gopuram Temples
// =========================================================
const cheXs = [-165, -75, 15, 105];
const cheZs = [-180, -90, 0, 90, 180];
const cheGrid = makeGrid("ch", cheXs, cheZs, 19, (axis, i) =>
  axis === "ns"
    ? ["Anna Salai", "Mount Rd", "Santhome High", "Marina Beach Rd"][i] ?? "Chennai Rd"
    : ["Adyar Rd", "Mylapore St", "Wallajah Rd", "Central Ave", "Ennore Coast"][i] ?? "Chennai Ave"
);

export const CHENNAI_SPEC: CitySpec = {
  id: "chennai",
  name: "Chennai",
  state: "Tamil Nadu",
  tagline: "Gateway of South",
  description:
    "Feel the sea breeze on Marina Beach, race past the dazzling rainbow Kapaleeshwarar Temple gopuram, Fort St. George & brick-red Chennai Central!",
  status: "playable",
  thumbnailUrl: "/images/cities/chennai.jpg",
  ambienceKind: "coastal",
  trafficDifficulty: 3,
  trafficLabel: "Coastal Express Flow",
  landmarkPreviewList: ["Marina Beach", "Kapaleeshwarar Temple", "Fort St. George", "Chennai Central"],
  landmarks: [
    { id: "marina_beach", name: "Marina Beach", localName: "மெரினா கடற்கரை", district: "East Coast", description: "Endless golden sandy shore beside the turquoise Bay of Bengal & striped lighthouse.", x: 145, z: 0, discoverRadius: 56, dropX: 105, dropZ: 0, rewardCoins: 100, color: "#38bdf8" },
    { id: "kapaleeshwarar", name: "Kapaleeshwarar Temple", localName: "கபாலீஸ்வரர் கோவில்", district: "Mylapore", description: "Towering multi-tiered rainbow Dravidian gopuram overlooking a tranquil sacred tank.", x: -30, z: -135, discoverRadius: 52, dropX: 15, dropZ: -135, rewardCoins: 110, color: "#f97316" },
    { id: "fort_st_george", name: "Fort St. George", localName: "புனித ஜார்ஜ் கோட்டை", district: "Harbour North", description: "Historic whitewashed coastal bastion standing guard near the shoreline.", x: 60, z: 135, discoverRadius: 48, dropX: 105, dropZ: 135, rewardCoins: 95, color: "#f8fafc" },
    { id: "chennai_central", name: "Chennai Central", localName: "சென்னை சென்ட்ரல்", district: "Park Town", description: "Vibrant brick-red Indo-Saracenic landmark station framed by twin clock spires.", x: -120, z: 45, discoverRadius: 52, dropX: -75, dropZ: 45, rewardCoins: 105, color: "#dc2626" },
  ],
  palette: {
    skyTop: "#0284c7",
    skyMid: "#38bdf8",
    skyHorizon: "#fef3c7",
    fogColor: "#dff3fe",
    asphalt: "#3b4250",
    buildingColors: ["#f59e0b", "#f87171", "#f8fafc", "#2dd4bf", "#fbbf24", "#fb7185"],
    accentColor: "#f97316",
    riverColor: "#0e7490",
    taxiColor: "#fef08a",
    busColor: "#0ea5e9",
    busStripe: "#facc15",
    autoColor: "#facc15", // Iconic bright yellow Chennai auto!
    treeColor: "#2a9d4f",
    treeAltColor: "#4ade80",
  },
  spawn: { x: 105, z: -112, yaw: 0 }, // Cruises straight up Marina Beach coastal road!
  worldHalfSize: 255,
  nodes: cheGrid.nodes,
  segments: cheGrid.segments,
  signalNodeIds: [cheGrid.id(1, 1), cheGrid.id(2, 2), cheGrid.id(3, 2), cheGrid.id(2, 3)],
  skylineTheme: "temple",
};

// =========================================================
// 6. HYDERABAD — Hussain Sagar Lake, Tank Bund & Charminar
// =========================================================
const hydXs = [-180, -90, 0, 90, 180];
const hydZs = [-180, -90, 0, 90, 180];
const hydGrid = makeGrid(
  "hy",
  hydXs,
  hydZs,
  19,
  (axis, i) =>
    axis === "ns"
      ? ["Golconda Rd", "Necklace Rd", "Tank Bund Rd", "HITEC Corridor", "Gachibowli Rd"][i] ?? "HYD Rd"
      : ["Charminar Ave", "Abids Rd", "Tank Bund Causeway", "Jubilee Hills", "Cyber Towers Rd"][i] ?? "HYD Ave",
  undefined,
  (axis, xi, zi) => {
    // Driveable Tank Bund scenic lakeside promenade sitting flush with city roads (zero step slab!)
    if (axis === "ew" && zi === 2 && (xi === 1 || xi === 2)) return { isBridge: true, peakY: 0.25 };
    if (axis === "ns" && xi === 2 && (zi === 1 || zi === 2)) return { isBridge: true, peakY: 0.25 };
    return null;
  }
);

export const HYDERABAD_SPEC: CitySpec = {
  id: "hyderabad",
  name: "Hyderabad",
  state: "Telangana",
  tagline: "City of Pearls",
  description:
    "Skim across Hussain Sagar on Tank Bund, weave past the four soaring minarets of Charminar, climb toward Golconda Fort & loop HITEC City!",
  status: "playable",
  thumbnailUrl: "/images/cities/hyderabad.jpg",
  ambienceKind: "market",
  trafficDifficulty: 4,
  trafficLabel: "Old City & Hi-Tech Mix",
  landmarkPreviewList: ["Charminar", "Hussain Sagar", "Golconda Fort", "Tank Bund", "HITEC City"],
  landmarks: [
    { id: "charminar", name: "Charminar", localName: "చార్మినార్", district: "Old City", description: "Iconic four-minaret cream granite monument rising amid vibrant Laad Bazaar arches.", x: -45, z: -135, discoverRadius: 50, dropX: 0, dropZ: -135, rewardCoins: 115, color: "#fef3c7" },
    { id: "hussain_sagar", name: "Hussain Sagar", localName: "హుస్సేన్ సాగర్", district: "Lake Center", description: "Vast shimmering urban lake crowned by a towering central stone monolith statue.", x: 0, z: 0, discoverRadius: 54, dropX: 0, dropZ: 0, rewardCoins: 100, color: "#38bdf8" },
    { id: "golconda_fort", name: "Golconda Fort", localName: "గోల్కొండ కోట", district: "West Ridge", description: "Stepped golden sandstone fortress battlements watching over the western skyline.", x: -135, z: -45, discoverRadius: 54, dropX: -90, dropZ: -45, rewardCoins: 105, color: "#d6b89c" },
    { id: "tank_bund", name: "Tank Bund", localName: "ట్యాంక్ బండ్", district: "Lake Promenade", description: "Scenic breezy causeway boulevard framing Hussain Sagar with glowing lamps.", x: 90, z: 0, discoverRadius: 38, dropX: 90, dropZ: 0, rewardCoins: 80, color: "#a855f7" },
    { id: "hitec_city", name: "HITEC City", localName: "హైటెక్ సిటీ", district: "Cyberabad", description: "Futuristic cylindrical glass Cyber Tower anchored by sleek tech offices.", x: 135, z: 135, discoverRadius: 54, dropX: 90, dropZ: 135, rewardCoins: 100, color: "#60a5fa" },
  ],
  palette: {
    skyTop: "#1d4ed8",
    skyMid: "#60a5fa",
    skyHorizon: "#fde68a",
    fogColor: "#f3eadb",
    asphalt: "#3c4048",
    buildingColors: ["#f5efe6", "#d6b89c", "#64748b", "#fbbf24", "#e2e8f0", "#cbd5e1"],
    accentColor: "#a855f7",
    riverColor: "#1d6fa3",
    taxiColor: "#f8fafc",
    busColor: "#16a34a",
    busStripe: "#f8fafc",
    autoColor: "#15803d",
    treeColor: "#3b8d47",
    treeAltColor: "#65a30d",
  },
  spawn: { x: 0, z: -112, yaw: 0 },
  worldHalfSize: 265,
  nodes: hydGrid.nodes,
  segments: hydGrid.segments,
  signalNodeIds: [hydGrid.id(1, 1), hydGrid.id(2, 1), hydGrid.id(2, 3), hydGrid.id(3, 2), hydGrid.id(3, 3)],
  skylineTheme: "charminar",
};

// =========================================================
// 7. JAIPUR — Symmetrical Rose-Pink City & Palace Forts
// =========================================================
const jaiXs = [-180, -90, 0, 90, 180];
const jaiZs = [-180, -90, 0, 90, 180];
const jaiGrid = makeGrid("jp", jaiXs, jaiZs, 19, (axis, i) =>
  axis === "ns"
    ? ["Ajmer Rd", "Kishanpole", "Johari Bazaar", "Sireh Deori", "Amer Hill Rd"][i] ?? "Jaipur Rd"
    : ["Ram Niwas Rd", "MI Road", "Badi Chaupar", "City Palace Rd", "Jalmahal Rd"][i] ?? "Jaipur Ave"
);

export const JAIPUR_SPEC: CitySpec = {
  id: "jaipur",
  name: "Jaipur",
  state: "Rajasthan",
  tagline: "The Pink City",
  description:
    "Race down warm terracotta-pink bazaar avenues lined with jharokha arches, past Hawa Mahal, City Palace, Albert Hall Museum & hilltop Amer Fort!",
  status: "playable",
  thumbnailUrl: "/images/cities/jaipur.jpg",
  ambienceKind: "market",
  trafficDifficulty: 3,
  trafficLabel: "Bazaar Heritage Flow",
  landmarkPreviewList: ["Hawa Mahal", "Amer Fort", "City Palace", "Pink City Streets", "Albert Hall Museum"],
  landmarks: [
    { id: "hawa_mahal", name: "Hawa Mahal", localName: "हवा महल", district: "Badi Chaupar", description: "Five-story honeycomb pink sandstone palace packed with delicate arched windows.", x: 45, z: 24, discoverRadius: 48, dropX: 45, dropZ: 0, rewardCoins: 115, color: "#ec4899" },
    { id: "city_palace", name: "City Palace", localName: "सिटी पैलेस", district: "Old Pink Grid", description: "Regal royal courtyard framed by ornate peacock-teal gates & domed chhatris.", x: -45, z: 45, discoverRadius: 50, dropX: 0, dropZ: 45, rewardCoins: 100, color: "#14b8a6" },
    { id: "albert_hall", name: "Albert Hall Museum", localName: "अल्बर्ट हॉल", district: "Ram Niwas Garden", description: "Grand Indo-Saracenic sandstone museum with sweeping multi-domed roofline.", x: -45, z: -135, discoverRadius: 50, dropX: 0, dropZ: -135, rewardCoins: 95, color: "#f59e0b" },
    { id: "amer_fort", name: "Amer Fort", localName: "आमेर का किला", district: "Aravalli Ridge", description: "Elevated honey-sandstone hilltop fortress walls overlooking Jaipur's northern avenue.", x: 135, z: 135, discoverRadius: 56, dropX: 90, dropZ: 135, rewardCoins: 120, color: "#d97706" },
    { id: "pink_streets", name: "Johari Bazaar", localName: "जौहरी बाज़ार", district: "Pink City Market", description: "Symmetrical rose-pink colonnaded market lined with striped canopies & lanterns.", x: -45, z: -45, discoverRadius: 40, dropX: 0, dropZ: -45, rewardCoins: 80, color: "#f472b6" },
  ],
  palette: {
    skyTop: "#2563eb",
    skyMid: "#93c5fd",
    skyHorizon: "#fed7aa",
    fogColor: "#fde5d0",
    asphalt: "#453f3c",
    buildingColors: ["#e07a6d", "#e89282", "#d66853", "#f0a695", "#c95f4e", "#e59887"],
    accentColor: "#ec4899",
    riverColor: "#3b82a6",
    taxiColor: "#facc15",
    busColor: "#be123c",
    busStripe: "#fef3c7",
    autoColor: "#16a34a",
    treeColor: "#4d7c0f",
    treeAltColor: "#d97706",
  },
  spawn: { x: 0, z: -112, yaw: 0 },
  worldHalfSize: 265,
  nodes: jaiGrid.nodes,
  segments: jaiGrid.segments,
  signalNodeIds: [jaiGrid.id(1, 1), jaiGrid.id(2, 1), jaiGrid.id(2, 2), jaiGrid.id(3, 2), jaiGrid.id(2, 3)],
  skylineTheme: "pink",
};

/** Unified analytic height evaluation across all 7 playable Indian cities! */
export function sampleCityHeight(
  cityId: CityId,
  x: number,
  z: number
): { height: number; slopeX: number; slopeZ: number; surface: "asphalt" | "bridge" | "plaza" | "sidewalk" | "turf" | "water" } {
  if (cityId === "kolkata") return sampleKolkataHeight(x, z);

  // Mumbai: Arabian Sea west of X = -92 with elevated Bandra-Worli Sea Link!
  if (cityId === "mumbai") {
    const onLinkEW = (Math.abs(z - 0) <= 10.5 || Math.abs(z - 95) <= 10.5) && x >= -176 && x <= -75;
    const onLinkNS = Math.abs(x - -165) <= 10.5 && z >= -10 && z <= 105;
    if (onLinkEW || onLinkNS) {
      const distShore = Math.max(0, -75 - x);
      const h = Math.min(4.5, (distShore / 26) * 4.5);
      return { height: h, slopeX: distShore < 26 ? -4.5 / 26 : 0, slopeZ: 0, surface: "bridge" };
    }
    if (x < -92 && z < 118) {
      return { height: -1.8, slopeX: 0, slopeZ: 0, surface: "water" };
    }
    if (x < -92 && z >= 118) {
      return { height: 0, slopeX: 0, slopeZ: 0, surface: "plaza" }; // Juhu golden sand beach
    }
  }

  // Hyderabad: Hussain Sagar central lake with flush scenic Tank Bund causeway cross!
  if (cityId === "hyderabad") {
    const inLake = Math.hypot(x * 0.9, z * 1.1) < 76;
    const onCauseway = Math.abs(x) <= 10.5 || Math.abs(z) <= 10.5;
    if (inLake && onCauseway) {
      return { height: 0.25, slopeX: 0, slopeZ: 0, surface: "bridge" };
    }
    if (inLake) {
      return { height: -1.4, slopeX: 0, slopeZ: 0, surface: "water" };
    }
  }

  // Chennai: Bay of Bengal east of X = +162, golden Marina Beach X = 115..162
  if (cityId === "chennai") {
    if (x > 162) return { height: -1.8, slopeX: 0, slopeZ: 0, surface: "water" };
    if (x > 115) return { height: 0, slopeX: 0, slopeZ: 0, surface: "plaza" };
  }

  // Standard flat city roads & sidewalks
  const spec =
    cityId === "delhi"
      ? DELHI_SPEC
      : cityId === "mumbai"
      ? MUMBAI_SPEC
      : cityId === "bengaluru"
      ? BENGALURU_SPEC
      : cityId === "chennai"
      ? CHENNAI_SPEC
      : cityId === "hyderabad"
      ? HYDERABAD_SPEC
      : JAIPUR_SPEC;

  const xs = Array.from(new Set(spec.nodes.map((n) => n.x)));
  const zs = Array.from(new Set(spec.nodes.map((n) => n.z)));
  if (xs.some((rx) => Math.abs(x - rx) <= 10.5) || zs.some((rz) => Math.abs(z - rz) <= 10.5)) {
    return { height: 0, slopeX: 0, slopeZ: 0, surface: "asphalt" };
  }

  return { height: 0.08, slopeX: 0, slopeZ: 0, surface: "sidewalk" };
}

export const ALL_PLAYABLE_CITIES: CitySpec[] = [
  KOLKATA_SPEC,
  DELHI_SPEC,
  MUMBAI_SPEC,
  BENGALURU_SPEC,
  CHENNAI_SPEC,
  HYDERABAD_SPEC,
  JAIPUR_SPEC,
];
