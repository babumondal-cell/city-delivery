import { CityLandmark, CitySpec, RoadNode, RoadSegment } from "./types";

/**
 * Kolkata — First Fully Developed Open-World City (640m × 640m connected road network).
 * Right-handed Y-up: +Z = North, -Z = South, +X = East, -X = West.
 *
 * Hooghly River runs North-South between X = -196 and X = -124 (width 72m).
 * Two connected bridges cross the Hooghly so traffic & players loop seamlessly:
 *  - North Crossing (Z = 0):    Howrah Bridge (Cantilever Steel Truss!)
 *  - South Crossing (Z = -200): Second Hooghly Bridge (Cable-Stayed Pylons!)
 */

export const HOOGHLY_RIVER = {
  minX: -196,
  maxX: -124,
  centerX: -160,
  width: 72,
  waterY: -1.65,
};

const X_COORDS = [-220, -100, 0, 110, 220];
const Z_COORDS = [-200, -100, 0, 100, 200];

const nodeId = (xi: number, zi: number) => `n_${xi}_${zi}`;

const nodes: RoadNode[] = [];
for (let xi = 0; xi < X_COORDS.length; xi++) {
  for (let zi = 0; zi < Z_COORDS.length; zi++) {
    nodes.push({ id: nodeId(xi, zi), x: X_COORDS[xi], z: Z_COORDS[zi] });
  }
}

const segments: RoadSegment[] = [];

// North-South Arterials
const NS_NAMES = [
  { name: "Howrah Station Rd", bn: "হাওড়া স্টেশন রোড", w: 17, lanes: 2, speed: 15 },
  { name: "Strand & Red Rd", bn: "স্ট্র্যান্ড রোড", w: 19, lanes: 2, speed: 18 },
  { name: "JL Nehru / Chowringhee Rd", bn: "চৌরঙ্গী রোড", w: 20, lanes: 2, speed: 16, tram: true },
  { name: "AJC Bose Rd", bn: "এ.জে.সি. বোস রোড", w: 18, lanes: 2, speed: 17 },
  { name: "EM Bypass Highway", bn: "ই.এম. বাইপাস", w: 21, lanes: 2, speed: 22 },
];

for (let xi = 0; xi < X_COORDS.length; xi++) {
  const info = NS_NAMES[xi];
  for (let zi = 0; zi < Z_COORDS.length - 1; zi++) {
    segments.push({
      id: `ns_${xi}_${zi}`,
      from: nodeId(xi, zi),
      to: nodeId(xi, zi + 1),
      width: info.w,
      name: info.name,
      bnName: info.bn,
      lanes: info.lanes,
      speedLimit: info.speed,
      hasTramRail: Boolean(info.tram && (zi === 1 || zi === 2)),
    });
  }
}

// East-West Arterials
const EW_NAMES = [
  { name: "Alipore / Belvedere Rd", bn: "আলিপুর রোড", w: 18, lanes: 2, speed: 17 },
  { name: "Park Street", bn: "পার্ক স্ট্রিট", w: 19, lanes: 2, speed: 15 },
  { name: "Esplanade / S.N. Banerjee Rd", bn: "এসপ্ল্যানেড", w: 20, lanes: 2, speed: 16, tram: true },
  { name: "MG Rd / Science City Link", bn: "এম.জি. রোড", w: 18, lanes: 2, speed: 18 },
  { name: "Salt Lake / Nicco Ave", bn: "সল্ট লেক রোড", w: 18, lanes: 2, speed: 19 },
];

for (let zi = 0; zi < Z_COORDS.length; zi++) {
  const info = EW_NAMES[zi];
  for (let xi = 0; xi < X_COORDS.length - 1; xi++) {
    // Only cross the Hooghly River at Z = -200 (Second Hooghly Bridge) and Z = 0 (Howrah Bridge)!
    const crossesRiver = xi === 0;
    if (crossesRiver && zi !== 0 && zi !== 2) continue;

    const isHowrah = crossesRiver && zi === 2;
    const isVidyasagar = crossesRiver && zi === 0;
    segments.push({
      id: `ew_${xi}_${zi}`,
      from: nodeId(xi, zi),
      to: nodeId(xi + 1, zi),
      width: isHowrah ? 21 : info.w,
      name: isHowrah
        ? "Howrah Bridge (Rabindra Setu)"
        : isVidyasagar
        ? "Second Hooghly Bridge"
        : info.name,
      bnName: isHowrah
        ? "হাওড়া ব্রিজ"
        : isVidyasagar
        ? "বিদ্যাসাগর সেতু"
        : info.bn,
      isBridge: isHowrah || isVidyasagar,
      peakY: isHowrah || isVidyasagar ? 4.8 : 0,
      lanes: info.lanes,
      speedLimit: isHowrah ? 16 : isVidyasagar ? 20 : info.speed,
      hasTramRail: Boolean(info.tram && (xi === 1 || xi === 2)),
    });
  }
}

export const KOLKATA_LANDMARKS: CityLandmark[] = [
  {
    id: "victoria_memorial",
    name: "Victoria Memorial",
    localName: "ভিক্টোরিয়া মেমোরিয়াল",
    district: "Maidan Gardens",
    description: "Iconic white marble monument surrounded by lush Maidan gardens, pools, and palm-lined promenades.",
    x: -50,
    z: -150,
    discoverRadius: 56,
    dropX: 0,
    dropZ: -150,
    rewardCoins: 100,
    color: "#f8fafc",
  },
  {
    id: "howrah_bridge",
    name: "Howrah Bridge",
    localName: "হাওড়া ব্রিজ",
    district: "Hooghly Riverfront",
    description: "Famous cantilever steel truss bridge spanning the Hooghly River between Kolkata and Howrah.",
    x: -160,
    z: 0,
    discoverRadius: 54,
    dropX: -100,
    dropZ: 0,
    rewardCoins: 120,
    color: "#94a3b8",
  },
  {
    id: "science_city",
    name: "Science City",
    localName: "সায়েন্স সিটি",
    district: "EM Bypass East",
    description: "Modern domed science centre & convention complex along the wide Eastern Metropolitan Bypass.",
    x: 165,
    z: -50,
    discoverRadius: 50,
    dropX: 110,
    dropZ: -50,
    rewardCoins: 90,
    color: "#38bdf8",
  },
  {
    id: "alipore_zoo",
    name: "Alipore Zoo",
    localName: "আলিপুর চিড়িয়াখানা",
    district: "Alipore South",
    description: "Historic botanical zoological garden entrance surrounded by shady banyan trees & heritage walls.",
    x: 55,
    z: -242,
    discoverRadius: 48,
    dropX: 55,
    dropZ: -200,
    rewardCoins: 80,
    color: "#4ade80",
  },
  {
    id: "nicco_park",
    name: "Nicco Park",
    localName: "নিক্কো পার্ক",
    district: "Salt Lake Sector IV",
    description: "Colourful amusement park entrance topped by bright arches and a towering spinning Ferris wheel.",
    x: 165,
    z: 150,
    discoverRadius: 52,
    dropX: 165,
    dropZ: 100,
    rewardCoins: 90,
    color: "#facc15",
  },
  {
    id: "park_street",
    name: "Park Street",
    localName: "পার্ক স্ট্রিট",
    district: "Central Heritage Zone",
    description: "Lively boulevard famed for heritage cafés, warm streetlamps, bakeries & buzzing yellow taxis.",
    x: 0,
    z: -100,
    discoverRadius: 34,
    dropX: 0,
    dropZ: -100,
    rewardCoins: 75,
    color: "#fb923c",
  },
  {
    id: "new_market",
    name: "New Market",
    localName: "নিউ মার্কেট",
    district: "Lindsay Street",
    description: "Dense red-brick clocktower shopping arcade bustling with awnings, stalls & delivery riders.",
    x: 55,
    z: -48,
    discoverRadius: 40,
    dropX: 55,
    dropZ: 0,
    rewardCoins: 75,
    color: "#ef4444",
  },
  {
    id: "esplanade",
    name: "Esplanade",
    localName: "এসপ্ল্যানেড",
    district: "Central Hub",
    description: "Grand busy tram & bus junction linking Chowringhee, New Market, Red Road & Howrah Bridge.",
    x: 0,
    z: 0,
    discoverRadius: 34,
    dropX: 0,
    dropZ: 0,
    rewardCoins: 75,
    color: "#eab308",
  },
];

export const KOLKATA_SPEC: CitySpec = {
  id: "kolkata",
  name: "Kolkata",
  state: "West Bengal",
  tagline: "City of Joy",
  description:
    "Race past Victoria Memorial, soar over Howrah Bridge across the Hooghly, drift down Park Street, and weave through buses & iconic yellow taxis!",
  status: "playable",
  thumbnailUrl: "/images/cities/kolkata.jpg",
  ambienceKind: "kolkata",
  trafficDifficulty: 4,
  trafficLabel: "Busy Heritage Traffic",
  landmarks: KOLKATA_LANDMARKS,
  landmarkPreviewList: [
    "Victoria Memorial",
    "Howrah Bridge",
    "Science City",
    "Alipore Zoo",
    "Nicco Park",
    "Park Street",
    "New Market",
    "Esplanade",
  ],
  palette: {
    skyTop: "#1f78c8",
    skyMid: "#7ec4f5",
    skyHorizon: "#fcecd2",
    fogColor: "#dcebf7",
    asphalt: "#3b4250",
    buildingColors: [
      "#e8a87c", // Warm heritage ochre
      "#f2d0a4", // Colonial cream
      "#d96b43", // Red-brick terracotta
      "#6ab1b8", // Pastel Kolkata mint-teal
      "#e2c044", // Mustard vintage
      "#d17a8c", // Dusty rose
      "#80a1c1", // Slate blue
    ],
    accentColor: "#facc15", // Yellow taxi signature
    riverColor: "#2d7f9c",
    taxiColor: "#facc15",
    busColor: "#2563eb",
    busStripe: "#facc15",
    autoColor: "#159a48",
    treeColor: "#3d9946",
    treeAltColor: "#58b35a",
  },
  // Spawn right on Chowringhee Rd looking North straight toward Esplanade & Park St!
  // Wait: facing South (-Z) or North? Let's spawn at (-100, -150) or (0, -78) looking +Z to Esplanade
  // Better: spawn at (0, -138) looking +Z straight past Park Street, Victoria Memorial visible to the LEFT, Esplanade & tram ahead!
  spawn: { x: 0, z: -124, yaw: 0 },
  worldHalfSize: 300,
  nodes,
  segments,
  signalNodeIds: [
    nodeId(1, 2), // Strand & Howrah Bridge East
    nodeId(2, 1), // Park Street & Chowringhee
    nodeId(2, 2), // Esplanade main junction
    nodeId(3, 2), // New Market / AJC Bose
    nodeId(3, 1), // Science City west approach
    nodeId(4, 2), // EM Bypass mid
  ],
  skylineTheme: "colonial",
};

/** Fast analytic height evaluation for bridges spanning the Hooghly River! */
export function sampleKolkataHeight(x: number, z: number): {
  height: number;
  slopeX: number;
  slopeZ: number;
  surface: "asphalt" | "bridge" | "plaza" | "sidewalk" | "turf" | "water";
} {
  // Check both East-West bridges spanning X = [-220, -100]
  const bridgeZs = [0, -200];
  for (let i = 0; i < bridgeZs.length; i++) {
    const bz = bridgeZs[i];
    const halfW = i === 0 ? 10.6 : 9.4;
    if (Math.abs(z - bz) <= halfW && x >= -220 && x <= -100) {
      const u = x - -160; // -60..+60
      const absU = Math.abs(u);
      const flatHalf = 36;
      const rampLen = 24;
      const peak = 4.8;
      if (absU <= flatHalf) {
        return { height: peak, slopeX: 0, slopeZ: 0, surface: "bridge" };
      }
      if (absU <= flatHalf + rampLen) {
        const t = 1 - (absU - flatHalf) / rampLen; // 0 at bank -> 1 at span
        const h = peak * 0.5 * (1 - Math.cos(Math.PI * t));
        const dhdAbsU = -(peak * Math.PI * Math.sin(Math.PI * t)) / (2 * rampLen);
        const slopeX = dhdAbsU * (u >= 0 ? 1 : -1);
        return { height: h, slopeX, slopeZ: 0, surface: "bridge" };
      }
    }
  }

  // Hooghly River water zone (not driveable — bridges carry scooters above it!)
  if (x > HOOGHLY_RIVER.minX && x < HOOGHLY_RIVER.maxX) {
    return { height: HOOGHLY_RIVER.waterY, slopeX: 0, slopeZ: 0, surface: "water" };
  }

  // Check North-South & East-West arterial asphalt roads
  for (let i = 0; i < X_COORDS.length; i++) {
    const rx = X_COORDS[i];
    const hw = NS_NAMES[i].w * 0.5;
    if (Math.abs(x - rx) <= hw && z >= -260 && z <= 250) {
      return { height: 0, slopeX: 0, slopeZ: 0, surface: "asphalt" };
    }
  }
  for (let i = 0; i < Z_COORDS.length; i++) {
    const rz = Z_COORDS[i];
    const hw = EW_NAMES[i].w * 0.5;
    const minX = i === 0 || i === 2 ? -245 : -108;
    if (Math.abs(z - rz) <= hw && x >= minX && x <= 250) {
      return { height: 0, slopeX: 0, slopeZ: 0, surface: "asphalt" };
    }
  }

  // Victoria Memorial Garden lawns
  if (x >= -90 && x <= -10 && z >= -190 && z <= -110) {
    return { height: 0, slopeX: 0, slopeZ: 0, surface: "turf" };
  }
  // Alipore Zoo Gardens
  if (x >= 10 && x <= 100 && z >= -285 && z <= -210) {
    return { height: 0, slopeX: 0, slopeZ: 0, surface: "turf" };
  }
  // Science City Gardens
  if (x >= 122 && x <= 208 && z >= -90 && z <= -12) {
    return { height: 0, slopeX: 0, slopeZ: 0, surface: "plaza" };
  }

  return { height: 0.08, slopeX: 0, slopeZ: 0, surface: "sidewalk" };
}
