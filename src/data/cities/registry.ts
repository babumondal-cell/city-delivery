import { CitySpec } from "./types";
import { KOLKATA_SPEC } from "./kolkata";

const comingSoonCity = (
  spec: Pick<
    CitySpec,
    | "id"
    | "name"
    | "state"
    | "tagline"
    | "description"
    | "trafficDifficulty"
    | "trafficLabel"
    | "landmarkPreviewList"
    | "palette"
    | "skylineTheme"
  >
): CitySpec => ({
  ...spec,
  status: "coming_soon",
  landmarks: [],
  spawn: { x: 0, z: 0, yaw: 0 },
  worldHalfSize: 280,
  nodes: [],
  segments: [],
  signalNodeIds: [],
});

export const DELHI_SPEC: CitySpec = comingSoonCity({
  id: "delhi",
  name: "Delhi",
  state: "NCR",
  tagline: "Heart of India",
  description: "Wide ceremonial boulevards, grand sandstone arches, bustling metro junctions & chaotic Connaught Place loops.",
  trafficDifficulty: 5,
  trafficLabel: "Intense Metro Traffic",
  landmarkPreviewList: ["India Gate", "Red Fort", "Qutub Minar", "Connaught Place", "Lotus Temple"],
  palette: {
    skyTop: "#246eb9",
    skyMid: "#89c2e8",
    skyHorizon: "#ffe4bd",
    fogColor: "#f3e3c9",
    asphalt: "#3c3e45",
    buildingColors: ["#d4a373", "#c8553d", "#f4ede2", "#e9c46a"],
    accentColor: "#22c55e",
    riverColor: "#4a89a8",
  },
  skylineTheme: "imperial",
});

export const MUMBAI_SPEC: CitySpec = comingSoonCity({
  id: "mumbai",
  name: "Mumbai",
  state: "Maharashtra",
  tagline: "City of Dreams",
  description: "Sweep along Marine Drive at golden hour, cross the Sea Link, and dodge black-and-yellow kaali-peeli cabs.",
  trafficDifficulty: 5,
  trafficLabel: "Dense Coastal Rush",
  landmarkPreviewList: ["Gateway of India", "Marine Drive", "Bandra-Worli Sea Link", "CST Station", "Juhu Beach"],
  palette: {
    skyTop: "#1d5fa8",
    skyMid: "#62b1df",
    skyHorizon: "#ffd29d",
    fogColor: "#e6d8c5",
    asphalt: "#373e4c",
    buildingColors: ["#cbd5e1", "#e7b98f", "#94a3b8", "#f1dec3"],
    accentColor: "#facc15",
    riverColor: "#1d6f8a",
  },
  skylineTheme: "coastal",
});

export const BENGALURU_SPEC: CitySpec = comingSoonCity({
  id: "bengaluru",
  name: "Bengaluru",
  state: "Karnataka",
  tagline: "Garden Tech City",
  description: "Race past Cubbon Park canopies, Vidhana Soudha grandeur, glossy tech towers & famous MG Road jams.",
  trafficDifficulty: 4,
  trafficLabel: "Leafy Bumper-to-Bumper",
  landmarkPreviewList: ["Vidhana Soudha", "Cubbon Park", "Lalbagh", "MG Road", "UB City"],
  palette: {
    skyTop: "#2563eb",
    skyMid: "#7dd3fc",
    skyHorizon: "#ecfdf5",
    fogColor: "#d9f0ea",
    asphalt: "#3b4252",
    buildingColors: ["#e2e8f0", "#cbd5e1", "#c2b29f", "#38bdf8"],
    accentColor: "#10b981",
    riverColor: "#2e8ca6",
  },
  skylineTheme: "garden",
});

export const CHENNAI_SPEC: CitySpec = comingSoonCity({
  id: "chennai",
  name: "Chennai",
  state: "Tamil Nadu",
  tagline: "Gateway of South",
  description: "Sunny Marina Beach coastal drive, vibrant temple gopuram skylines & lively southern commercial avenues.",
  trafficDifficulty: 3,
  trafficLabel: "Coastal Express Flow",
  landmarkPreviewList: ["Marina Beach", "Kapaleeshwarar Temple", "Fort St. George", "T. Nagar"],
  palette: {
    skyTop: "#0284c7",
    skyMid: "#38bdf8",
    skyHorizon: "#fef3c7",
    fogColor: "#e0f2fe",
    asphalt: "#3b4250",
    buildingColors: ["#f59e0b", "#f87171", "#f1f5f9", "#2dd4bf"],
    accentColor: "#f97316",
    riverColor: "#0e7490",
  },
  skylineTheme: "temple",
});

export const HYDERABAD_SPEC: CitySpec = comingSoonCity({
  id: "hyderabad",
  name: "Hyderabad",
  state: "Telangana",
  tagline: "City of Pearls",
  description: "Thread past Charminar bazaars, skim Hussain Sagar waterfront & blast through futuristic cyber towers.",
  trafficDifficulty: 4,
  trafficLabel: "Old City & Hi-Tech Mix",
  landmarkPreviewList: ["Charminar", "Hussain Sagar", "Golconda Fort", "HITEC City"],
  palette: {
    skyTop: "#1d4ed8",
    skyMid: "#60a5fa",
    skyHorizon: "#fde68a",
    fogColor: "#f3eadb",
    asphalt: "#3c4048",
    buildingColors: ["#f5efe6", "#d6b89c", "#64748b", "#fbbf24"],
    accentColor: "#a855f7",
    riverColor: "#1d6fa3",
  },
  skylineTheme: "charminar",
});

export const JAIPUR_SPEC: CitySpec = comingSoonCity({
  id: "jaipur",
  name: "Jaipur",
  state: "Rajasthan",
  tagline: "The Pink City",
  description: "Terracotta pink havelis, carved jharokha facades, Hawa Mahal avenues & sweeping Amer hill roads.",
  trafficDifficulty: 3,
  trafficLabel: "Bazaar Heritage Flow",
  landmarkPreviewList: ["Hawa Mahal", "Amer Fort", "City Palace", "Johari Bazaar"],
  palette: {
    skyTop: "#2563eb",
    skyMid: "#93c5fd",
    skyHorizon: "#fed7aa",
    fogColor: "#fde5d0",
    asphalt: "#453f3c",
    buildingColors: ["#e78578", "#f2a694", "#d96b5b", "#fde2c6"],
    accentColor: "#ec4899",
    riverColor: "#3b82a6",
  },
  skylineTheme: "pink",
});

export const ALL_CITIES: CitySpec[] = [
  KOLKATA_SPEC,
  DELHI_SPEC,
  MUMBAI_SPEC,
  BENGALURU_SPEC,
  CHENNAI_SPEC,
  HYDERABAD_SPEC,
  JAIPUR_SPEC,
];

export const CITY_MAP: Record<CitySpec["id"], CitySpec> = ALL_CITIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CitySpec["id"], CitySpec>
);
