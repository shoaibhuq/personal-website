import React from "react";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import HomePage from "../HomePage";

// Mock the child components
jest.mock("../../ui/TravelMap", () => () => <div data-testid="travel" />);
jest.mock("../AboutMe", () => () => (
  <div data-testid="about-me">AboutMe Component</div>
));
jest.mock("../Projects", () => () => (
  <div data-testid="projects">Projects Component</div>
));
jest.mock("../../Footer", () => () => (
  <footer data-testid="footer">Footer Component</footer>
));

describe("HomePage", () => {
  beforeEach(() => {
    render(<HomePage />);
  });

  test("renders all main sections", () => {
    expect(screen.getByTestId("about-me")).toBeInTheDocument();
    expect(screen.getByTestId("projects")).toBeInTheDocument();
    expect(screen.getByTestId("travel")).toBeInTheDocument();
    expect(screen.getByTestId("footer")).toBeInTheDocument();
  });

  test("has correct layout structure", () => {
    const mainElement = screen.getByRole("main");
    const footerElement = screen.getByRole("contentinfo");

    expect(mainElement).toContainElement(screen.getByTestId("projects"));
    expect(mainElement).not.toContainElement(footerElement);
    expect(mainElement.closest(".bg-black")).toHaveClass("min-h-screen");
  });
});
