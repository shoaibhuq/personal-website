import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AboutMe from "../AboutMe";
import TravelMap from "../../ui/TravelMap";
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

test("the tour wraps, pauses on selection and resumes on request", () => {
  render(<TravelMap />);
  const menu = screen.getByRole("combobox");
  expect(screen.getAllByRole("option")).toHaveLength(places.length);
  fireEvent.click(screen.getByRole("button", { name: "Previous place" }));
  expect(menu).toHaveValue(String(places.length - 1));
  fireEvent.click(screen.getByRole("button", { name: "Next place" }));
  expect(menu).toHaveValue("0");
  fireEvent.change(menu, {target: { value: "1" }});
  expect(menu).toHaveValue("1");
  fireEvent.click(screen.getByRole("button", { name: "Play tour" }));
  expect(screen.getByRole("button", { name: "Pause tour" })).toBeInTheDocument();
});

test("the destination tour advances onscreen and stops when paused", () => {
  jest.useFakeTimers();
  const original = window.IntersectionObserver;
  let change: (visible: boolean) => void = () => {};
  window.IntersectionObserver = class extends original {
    constructor(callback: IntersectionObserverCallback) {
      super(callback);
      change = visible => callback([{isIntersecting: visible} as IntersectionObserverEntry], this);
    }
  };
  try {
    render(<TravelMap />);
    const menu = screen.getByRole("combobox");
    act(() => change(true));
    act(() => { jest.advanceTimersByTime(3000); });
    expect(menu).toHaveValue("1");
    act(() => change(false));
    act(() => { jest.advanceTimersByTime(3000); });
    expect(menu).toHaveValue("1");
    act(() => change(true));
    fireEvent.click(screen.getByRole("button", { name: "Pause tour" }));
    act(() => { jest.advanceTimersByTime(3000); });
    expect(menu).toHaveValue("1");
  } finally {
    window.IntersectionObserver = original;
    jest.useRealTimers();
  }
});
