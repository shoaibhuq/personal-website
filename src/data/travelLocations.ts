// Public destinations only. Coordinates are approximate city or park centers.
export type Place = readonly [city: string, country: string, longitude: number, latitude: number];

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

export function position([, , longitude, latitude]: Place) {
  return {
    left: ((longitude + 360 - 76) % 360) / 240 * 100 + "%",
    top: (85 - latitude) / 120 * 100 + "%",
  };
}
