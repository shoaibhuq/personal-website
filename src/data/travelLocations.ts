// Public destinations only. Coordinates are approximate city or park centers.
export type Place = readonly [city: string, country: string, longitude: number, latitude: number];

export const home: Place = ["Dallas", "United States", -96.8, 32.78];

export const places: Place[] = [
  ["Tokyo", "Japan", 139.69, 35.68],
  ["Kyoto", "Japan", 135.77, 35.01],
  ["Osaka", "Japan", 135.5, 34.69],
  ["Busan", "South Korea", 129.08, 35.18],
  ["Seoul", "South Korea", 126.98, 37.57],
  ["Hanoi", "Vietnam", 105.85, 21.03],
  ["Bangkok", "Thailand", 100.5, 13.76],
  ["Koh Samui", "Thailand", 100, 9.51],
  ["Bali", "Indonesia", 115.19, -8.41],
  ["Fairbanks", "United States", -147.72, 64.84],
  ["Seattle", "United States", -122.33, 47.61],
  ["Marblemount", "United States", -121.45, 48.53],
  ["Port Angeles", "United States", -123.43, 48.12],
  ["Aberdeen", "United States", -123.82, 46.98],
  ["Portland", "United States", -122.68, 45.52],
  ["Los Angeles", "United States", -118.24, 34.05],
  ["Long Beach", "United States", -118.19, 33.77],
  ["Ontario, CA", "United States", -117.65, 34.06],
  ["Las Vegas", "United States", -115.14, 36.17],
  ["St. George", "United States", -113.57, 37.1],
  ["Zion National Park", "United States", -113.03, 37.3],
  ["Phoenix", "United States", -112.07, 33.45],
  ["Fredericksburg", "United States", -98.87, 30.27],
  ["Austin", "United States", -97.74, 30.27],
  ["Houston", "United States", -95.37, 29.76],
  ["Monterrey", "Mexico", -100.32, 25.69],
  ["San Miguel de Allende", "Mexico", -100.74, 20.91],
  ["Mexico City", "Mexico", -99.13, 19.43],
  ["Puerto Escondido", "Mexico", -97.07, 15.86],
  ["Miami", "United States", -80.19, 25.76],
  ["Dania Beach", "United States", -80.14, 26.05],
  ["Fort Lauderdale", "United States", -80.14, 26.12],
  ["Atlanta", "United States", -84.39, 33.75],
  ["Charlotte", "United States", -80.84, 35.23],
  ["Chicago", "United States", -87.63, 41.88],
  ["Newark", "United States", -74.17, 40.74],
  ["New York", "United States", -74.01, 40.71],
];

/** Size of the map in SVG units: 5 units per degree, 240° × 120°. */
export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 600;

export type Point = { x: number; y: number };

/**
 * Pacific-centred equirectangular projection into map units: longitudes run
 * from 76°E at x = 0 across the date line to 44°W at x = 1200, latitudes from
 * 85°N at y = 0 to 35°S at y = 600. Must match scripts/generate-world-map.mjs.
 */
export function project([, , longitude, latitude]: Place): Point {
  return {
    x: ((longitude + 360 - 76) % 360) * 5,
    y: (85 - latitude) * 5,
  };
}

/** The same projection as percentages of the map, for CSS positioning. */
export function position(place: Place) {
  const { x, y } = project(place);
  return { left: (x / MAP_WIDTH) * 100 + "%", top: (y / MAP_HEIGHT) * 100 + "%" };
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: Place, b: Place) {
  const radians = Math.PI / 180;
  const dLat = (b[3] - a[3]) * radians;
  const dLon = (b[2] - a[2]) * radians;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a[3] * radians) * Math.cos(b[3] * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Countries with how many places were visited in each, most first. */
export const countries = Object.entries(
  places.reduce<Record<string, number>>((counts, [, country]) => {
    counts[country] = (counts[country] ?? 0) + 1;
    return counts;
  }, {}),
).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
