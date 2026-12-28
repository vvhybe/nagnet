import { COLOS, ZONES } from "./data";

export type Spot = { lat: number; lon: number };

const read = (table: string) => new Map(table.split("\n").map((line) => [line.slice(0, line.indexOf("|")), line]));
let colos: Map<string, string> | undefined;
let zones: Map<string, string> | undefined;

/** Amazon's regions answer a tiny question from anywhere, which makes them good milestones. */
export const REGIONS: (Spot & { id: string; city: string })[] = [
  { id: "us-east-1", city: "Virginia", lat: 38.9, lon: -77.4 },
  { id: "us-east-2", city: "Ohio", lat: 40, lon: -83 },
  { id: "us-west-1", city: "California", lat: 37.4, lon: -121.9 },
  { id: "us-west-2", city: "Oregon", lat: 45.8, lon: -119.7 },
  { id: "ca-central-1", city: "Montréal", lat: 45.5, lon: -73.6 },
  { id: "sa-east-1", city: "São Paulo", lat: -23.5, lon: -46.6 },
  { id: "eu-west-1", city: "Dublin", lat: 53.3, lon: -6.3 },
  { id: "eu-west-2", city: "London", lat: 51.5, lon: -0.1 },
  { id: "eu-south-2", city: "Zaragoza", lat: 41.6, lon: -0.9 },
  { id: "eu-south-1", city: "Milan", lat: 45.5, lon: 9.2 },
  { id: "eu-west-3", city: "Paris", lat: 48.9, lon: 2.4 },
  { id: "eu-central-1", city: "Frankfurt", lat: 50.1, lon: 8.7 },
  { id: "eu-north-1", city: "Stockholm", lat: 59.3, lon: 18.1 },
  { id: "il-central-1", city: "Tel Aviv", lat: 32.1, lon: 34.8 },
  { id: "me-south-1", city: "Bahrain", lat: 26.2, lon: 50.6 },
  { id: "me-central-1", city: "Dubai", lat: 25.2, lon: 55.3 },
  { id: "af-south-1", city: "Cape Town", lat: -33.9, lon: 18.4 },
  { id: "ap-south-1", city: "Mumbai", lat: 19.1, lon: 72.9 },
  { id: "ap-southeast-1", city: "Singapore", lat: 1.4, lon: 103.8 },
  { id: "ap-east-1", city: "Hong Kong", lat: 22.3, lon: 114.2 },
  { id: "ap-northeast-2", city: "Seoul", lat: 37.6, lon: 127 },
  { id: "ap-northeast-1", city: "Tokyo", lat: 35.7, lon: 139.7 },
  { id: "ap-southeast-2", city: "Sydney", lat: -33.9, lon: 151.2 },
];

export const places = {
  /** A Cloudflare data centre, by its airport's code. */
  colo(code: string): (Spot & { city: string }) | null {
    const line = (colos ??= read(COLOS)).get(code);
    if (!line) return null;
    const [, city, lat, lon] = line.split("|");
    return { city, lat: +lat, lon: +lon };
  },
  /** The country and main city of a time zone: the best guess at where someone is without asking them. */
  zone(name: string): (Spot & { country: string }) | null {
    const line = (zones ??= read(ZONES)).get(name);
    if (!line) return null;
    const [, country, lat, lon] = line.split("|");
    return { country, lat: +lat, lon: +lon };
  },
  region: (id: string) => REGIONS.find((r) => r.id === id) ?? null,
  /** Along the surface of the Earth. */
  km(a: Spot, b: Spot) {
    const rad = Math.PI / 180;
    const h =
      Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  },
};
