import type { Region } from "../detective/case";
import { places, REGIONS, type Spot } from "../world/places";

/*
 * Where games are really played: in a building in some city, and the way there decides the ping. A page can't ask a
 * game's server itself, so it asks Amazon's data centre in the same city, or near it. The cities are the ones each
 * company names, read in December 2026.
 */

type City = Spot & { city: string };
const at = (city: string, lat: number, lon: number): City => ({ city, lat, lon });
const C = {
  amsterdam: at("Amsterdam", 52.4, 4.9),
  bahrain: at("Bahrain", 26.2, 50.6),
  capeTown: at("Cape Town", -33.9, 18.4),
  dallas: at("Dallas", 32.8, -96.8),
  dubai: at("Dubai", 25.2, 55.3),
  dublin: at("Dublin", 53.3, -6.3),
  frankfurt: at("Frankfurt", 50.1, 8.7),
  hongKong: at("Hong Kong", 22.3, 114.2),
  london: at("London", 51.5, -0.1),
  losAngeles: at("Los Angeles", 34, -118.2),
  madrid: at("Madrid", 40.4, -3.7),
  milan: at("Milan", 45.5, 9.2),
  mumbai: at("Mumbai", 19.1, 72.9),
  oregon: at("Portland", 45.5, -122.7),
  paris: at("Paris", 48.9, 2.4),
  saoPaulo: at("São Paulo", -23.5, -46.6),
  seattle: at("Seattle", 47.6, -122.3),
  seoul: at("Seoul", 37.6, 127),
  singapore: at("Singapore", 1.4, 103.8),
  stockholm: at("Stockholm", 59.3, 18.1),
  sydney: at("Sydney", -33.9, 151.2),
  telAviv: at("Tel Aviv", 32.1, 34.8),
  tokyo: at("Tokyo", 35.7, 139.7),
  virginia: at("Virginia", 39, -77.5),
};

export type Game = { name: string; cities: City[] | null; source: string; says?: string };
export const GAMES: Game[] = [
  {
    name: "Counter-Strike 2, Dota 2",
    source: "https://api.steampowered.com/ISteamApps/GetSDRConfig/v1/?appid=730",
    cities: [
      C.amsterdam,
      C.dallas,
      C.dubai,
      C.frankfurt,
      C.hongKong,
      C.london,
      C.losAngeles,
      C.madrid,
      C.mumbai,
      C.paris,
      C.saoPaulo,
      C.seattle,
      C.seoul,
      C.singapore,
      C.stockholm,
      C.sydney,
      C.tokyo,
      C.virginia,
    ],
  },
  {
    name: "EA Sports FC",
    source: "https://help.ea.com/help/ea-sports-fc/game-data-centers-fc",
    cities: [
      C.amsterdam,
      C.bahrain,
      C.dallas,
      C.dubai,
      C.dublin,
      C.frankfurt,
      C.hongKong,
      C.london,
      C.losAngeles,
      C.madrid,
      C.milan,
      C.mumbai,
      C.oregon,
      C.paris,
      C.saoPaulo,
      C.singapore,
      C.sydney,
      C.telAviv,
      C.tokyo,
      C.virginia,
    ],
  },
  {
    name: "Fortnite",
    cities: null,
    source: "https://www.epicgames.com/help/c-202300000001641/a202300000013541",
    says: "Epic names regions, not cities. This is the nearest city measured.",
  },
];

const NEAR_KM = 330;
/** The milestone that stands for a city: the nearest one, if it is near enough for the ping to be about the same. */
const milestone = (city: Spot) =>
  REGIONS.map((r) => ({ id: r.id, km: places.km(city, r) }))
    .filter((r) => r.km <= NEAR_KM)
    .sort((a, b) => a.km - b.km)[0]?.id;

export type Server = { city: string; ms: number };
/** The server a game would pick for this line, or null when none of its cities answered. */
export function serverOf(game: Game, world: Region[]): Server | null {
  const answered = new Map(world.flatMap((r) => (r.ms === null ? [] : [[r.id, r.ms] as const])));
  const all = game.cities
    ? game.cities.map((c) => ({ city: c.city, id: milestone(c) }))
    : REGIONS.map((r) => ({ city: r.city, id: r.id }));
  return all.reduce<Server | null>((best, { city, id }) => {
    const ms = id ? answered.get(id) : undefined;
    return ms !== undefined && (!best || ms < best.ms) ? { city, ms } : best;
  }, null);
}

/** The nearest place where games are hosted at all. */
export const nearestServer = (world: Region[] | null): Server | null => (world ? serverOf(GAMES[2], world) : null);
