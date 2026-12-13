// Builds src/data/worldMap.json, the country shapes behind the travel map.
// Run with `npm run generate:map` after changing which countries are visited.
//
// Natural Earth data (public domain) via world-atlas, drawn in the same
// Pacific-centred equirectangular frame as `position()` in travelLocations.ts:
// 5 SVG units per degree, longitudes 76°E → 44°W, latitudes 85°N → 35°S.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoEquirectangular, geoPath } from "d3-geo";
import { merge, mesh } from "topojson-client";
import { presimplify, quantile, simplify } from "topojson-simplify";
import { places } from "../src/data/travelLocations.ts";

const require = createRequire(import.meta.url);
// Keep the most significant share of 1:50m points: detailed enough to zoom
// into, small enough (~30 KB gzipped) to load with the page.
const detail = Number(process.argv[2] ?? 0.12);
const presimplified = presimplify(require("world-atlas/countries-50m.json"));
const world = simplify(presimplified, quantile(presimplified, detail));

// world-atlas name → name used in travelLocations.ts
const aliases = { "United States of America": "United States" };
const visited = new Set(places.map(place => place[1]));

const projection = geoEquirectangular()
  .rotate([-196, 0])
  .scale((5 * 180) / Math.PI)
  .translate([600, 425])
  .clipExtent([[-2, -2], [1202, 602]])
  .precision(0.2);
const path = geoPath(projection).digits(1);

const countries = world.objects.countries.geometries;
const name = geometry => aliases[geometry.properties.name] ?? geometry.properties.name;
const shapes = {};
for (const country of visited) {
  const geometries = countries.filter(geometry => name(geometry) === country);
  if (!geometries.length) throw new Error(`No shape for ${country}`);
  shapes[country] = path(merge(world, geometries));
}

const output = {
  land: path(merge(world, countries.filter(geometry => !visited.has(name(geometry))))),
  borders: path(mesh(world, world.objects.countries, (a, b) => a !== b)),
  visited: shapes,
};
writeFileSync(new URL("../src/data/worldMap.json", import.meta.url), JSON.stringify(output) + "\n");
console.log(`worldMap.json: ${(JSON.stringify(output).length / 1024).toFixed(1)} KB`);
