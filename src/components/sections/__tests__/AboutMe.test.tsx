import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AboutMe from "../AboutMe";
import { places, position } from "../../../data/travelLocations";

test("links to the project grid and photography page", () => {
  render(<MemoryRouter><AboutMe /></MemoryRouter>);
  expect(document.getElementById("about")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "See my work" })).toHaveAttribute("href", "#projects-all");
  expect(screen.getByRole("link", { name: "View photography" })).toHaveAttribute("href", "/photography");
});

test("the portrait controls wrap in either direction and only expose the visible frame", () => {
  render(<MemoryRouter><AboutMe /></MemoryRouter>);
  const previous = screen.getByRole("button", { name: "Previous portrait" });
  const next = screen.getByRole("button", { name: "Next portrait" });
  expect(screen.getByRole("img")).toHaveAccessibleName(/lantern-lit/);
  fireEvent.click(previous);
  expect(screen.getByRole("img")).toHaveAccessibleName(/bamboo grove/);
  fireEvent.click(next);
  expect(screen.getByRole("img")).toHaveAccessibleName(/lantern-lit/);
  fireEvent.click(next);
  expect(screen.getByRole("img")).toHaveAccessibleName(/adjusting his camera/);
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
