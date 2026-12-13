import React from "react";
import { render, screen } from "@testing-library/react";
import AboutMe from "../AboutMe";

import { fireEvent } from "@testing-library/react";
import { travelStatus, formatTravelDate, travelLocations } from "../../../data/travelLocations";

describe("AboutMe", () => {
  beforeEach(() => {
    render(<AboutMe />);
  });

  test("renders with correct id for navigation", () => {
    const aboutSection = document.getElementById("about");
    expect(aboutSection).toBeInTheDocument();
  });

  test("renders background pattern SVG", () => {
    const svgPattern = document.querySelector("pattern");
    expect(svgPattern).toBeInTheDocument();
    expect(svgPattern).toHaveAttribute(
      "id",
      "1f932ae7-37de-4c0a-a8b0-a6e3b4d44b84"
    );
  });

  test("has proper styling classes", () => {
    const container = document.getElementById("about");
    expect(container).toHaveClass("relative", "isolate");
  });

  test("renders background decorative elements", () => {
    const decorativeSvg = document.querySelector("#about > svg[aria-hidden=true]");
    expect(decorativeSvg).toHaveClass(
      "absolute",
      "inset-x-0",
      "top-0",
      "-z-10"
    );
  });

  test("links directly to the project grid", () => {
    expect(screen.getByRole("link", { name: "See my work!" })).toHaveAttribute("href", "#projects-all");
  });

  test("shows a selectable city map without a Google key", () => {
    expect(screen.queryByText(/GOOGLE_MAPS_API_KEY/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tokyo/ }));
    expect(screen.getByTitle("Map of Tokyo, Japan")).toHaveAttribute("src", expect.stringContaining("openstreetmap.org"));
    expect(screen.getByText("Hotel Plus Hostel TOKYO ASAKUSA 1")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Hotel Plus Hostel TOKYO ASAKUSA 1")).not.toBeInTheDocument();
  });
});

test("trip dates remain stable in US time zones and roll over after checkout", () => {
  const tokyo = travelLocations.find(trip => trip.city === "Tokyo")!;
  expect(travelStatus(tokyo, new Date("2025-07-28"))).toBe("upcoming");
  expect(travelStatus(tokyo, new Date("2025-07-30"))).toBe("past");
  expect(formatTravelDate({ ...tokyo, status: "upcoming" })).toBe("Jul 2025");
  expect(formatTravelDate({ ...tokyo, status: "past" })).toBe("Jul 25, 2025 – Jul 29, 2025");
});
