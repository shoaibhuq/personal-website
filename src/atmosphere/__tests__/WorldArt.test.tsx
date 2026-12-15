import { render } from "@testing-library/react";
import { makeEdition } from "../edition";
import WorldArt from "../WorldArt";
import { selectStudies } from "../artStudies";
import { CALM, MOODS, type WorldWeek } from "../world";

const week = (mood: Partial<WorldWeek["mood"]>, date = "2026-12-14"): WorldWeek => ({
  ...CALM, week: date, intensity: .8,
  mood: { tension: 0, grief: 0, strain: 0, hope: 0, unrest: 0, nature: 0, ...mood },
});

test("selects only the strongest relevant studies without replacing the quiet fallback", () => {
  expect(selectStudies(null)).toEqual([]);
  expect(selectStudies(week({ tension: .1 }))).toEqual([]);
  const first = week({ nature: .82, grief: .43, unrest: .4 });
  expect(selectStudies(first).map(study => study.mood)).toEqual(["nature", "grief"]);
  expect(selectStudies(first)).toEqual(selectStudies(first));
  expect(selectStudies(first)[0].seed).not.toBe(selectStudies({ ...first, week: "2026-12-21" })[0].seed);
});

test("renders six distinct shape families without WebGL, including reduced motion", () => {
  const { container, rerender } = render(<WorldArt edition={null} still />);
  expect(container).toBeEmptyDOMElement();
  const signatures = new Set<string>();
  for (const mood of MOODS) {
    rerender(<WorldArt edition={makeEdition(week({ [mood]: .8 }))} still />);
    const svg = container.querySelector(`svg[data-study="${mood}"]`)!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(container.firstElementChild).toHaveAttribute("data-still", "true");
    signatures.add(Array.from(svg.querySelectorAll("path, circle, g rect"))
      .map(node => [node.tagName, node.getAttribute("d"), node.getAttribute("cx"), node.getAttribute("x")].join(":")).join("|"));
  }
  expect(signatures.size).toBe(MOODS.length);
});
