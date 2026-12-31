export type CityId =
  | "kolkata"
  | "delhi"
  | "mumbai"
  | "bengaluru"
  | "chennai"
  | "hyderabad"
  | "jaipur";

export interface RoadNode {
  id: string;
  x: number;
  z: number;
}

export interface RoadSegment {
  id: string;
  from: string;
  to: string;
  width: number;
  name: string;
  bnName?: string;
  isBridge?: boolean;
  /** Optional bridge deck peak height above y=0 */
  peakY?: number;
  lanes: number;
  speedLimit: number;
  hasTramRail?: boolean;
}

export interface CityLandmark {
  id: string;
  name: string;
  localName?: string;
  district: string;
  description: string;
  x: number;
  z: number;
  discoverRadius: number;
  dropX: number;
  dropZ: number;
  rewardCoins: number;
  color: string;
}

export interface CityPalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  asphalt: string;
  buildingColors: string[];
  accentColor: string;
  riverColor: string;
  /** City-specific local taxi/bus palette */
  taxiColor: string;
  busColor: string;
  busStripe: string;
  autoColor: string;
  treeColor: string;
  treeAltColor: string;
}

export interface CitySpec {
  id: CityId;
  name: string;
  state: string;
  tagline: string;
  description: string;
  status: "playable" | "coming_soon";
  thumbnailUrl: string;
  ambienceKind: "kolkata" | "urban_metro" | "coastal" | "garden" | "market";
  trafficDifficulty: 1 | 2 | 3 | 4 | 5;
  trafficLabel: string;
  landmarks: CityLandmark[];
  landmarkPreviewList: string[];
  palette: CityPalette;
  spawn: { x: number; z: number; yaw: number };
  worldHalfSize: number;
  nodes: RoadNode[];
  segments: RoadSegment[];
  signalNodeIds: string[];
  skylineTheme: "colonial" | "imperial" | "coastal" | "garden" | "temple" | "charminar" | "pink";
}
