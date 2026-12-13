import { fireEvent, render, screen, within } from "@testing-library/react";
import Projects from "../Projects";

describe("Project views", () => {
  beforeEach(() => { render(<Projects />); });

  it("links the projects anchor to the complete grid", () => {
    const grid = document.getElementById("projects")!;
    expect(document.getElementById("projects-all")).toBeInTheDocument();
    expect(within(grid).getByText("Projects")).toBeInTheDocument();
    const cards = within(grid).getAllByRole("listitem");
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(within(card).getByRole("heading")).toBeInTheDocument();
      expect(card.querySelector("p")).toHaveTextContent(/./);
      const link = within(card).getByRole("link");
      expect(link).toHaveAttribute("href", expect.stringMatching(/^https:/));
      if (link.getAttribute("href") === "https://github.com/shoaibhuq") {
        expect(link).toHaveAccessibleName("GitHub profile");
      }
    }
  });

  it("retains the project links in compact mode", () => {
    const links = () => screen.getAllByRole("link").map(link => link.getAttribute("href"));
    const original = links();
    const compact = screen.getByRole("button", { name: "Compact" });
    fireEvent.click(compact);
    expect(compact).toHaveAttribute("aria-pressed", "true");
    expect(links()).toEqual(original);
    fireEvent.click(screen.getByRole("button", { name: "Detailed" }));
    expect(compact).toHaveAttribute("aria-pressed", "false");
    expect(links()).toEqual(original);
  });
});
