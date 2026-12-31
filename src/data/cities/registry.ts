import { CityId, CitySpec } from "./types";
import { ALL_PLAYABLE_CITIES } from "./allPlayableSpecs";

export const ALL_CITIES: CitySpec[] = ALL_PLAYABLE_CITIES;

export const CITY_MAP: Record<CityId, CitySpec> = ALL_CITIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CityId, CitySpec>
);
