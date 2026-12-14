import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AboutMe from "../AboutMe";
import { places, position } from "../../../data/travelLocations";

test("links to the project grid and photography page", () => {
  render(<MemoryRouter><AboutMe /></MemoryRouter>);
  expect(document.getElementById("about")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "See my work" })).toHaveAttribute("href", "#projects-all");
  expect(screen.getByRole("link", { name: "View photography" })).toHaveAttribute("href", "/photography");
});

test("every public destination has a name, country and point inside the map", () => {
  expect(new Set(places.map(place => place[0])).size).toBe(places.length);
  for (const place of places) {
    expect(place).toHaveLength(4);
    for (const value of Object.values(position(place))) {
      expect(parseFloat(value)).toBeGreaterThan(0);
      expect(parseFloat(value)).toBeLessThan(100);
    }
  }
});
