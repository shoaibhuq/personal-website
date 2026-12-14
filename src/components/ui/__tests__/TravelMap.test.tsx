import { act, fireEvent, render, screen, within } from "@testing-library/react";
import TravelMap from "../TravelMap";
import { countries, places } from "../../../data/travelLocations";

/** Replaces IntersectionObserver so tests can scroll the map on and off screen. */
function observeVisibility() {
  const original = window.IntersectionObserver;
  const callbacks: IntersectionObserverCallback[] = [];
  window.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) { callbacks.push(callback); }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  return {
    /** Async so the map shapes the first sighting loads arrive inside act(). */
    async show(visible: boolean) {
      await act(async () => callbacks.forEach(callback =>
        callback([{ isIntersecting: visible } as IntersectionObserverEntry], {} as IntersectionObserver)));
    },
    restore() { window.IntersectionObserver = original; },
  };
}

test("lists every stop and wraps around in both directions", () => {
  render(<TravelMap />);
  const menu = screen.getByRole("combobox", { name: "Choose a destination" });
  expect(within(menu).getAllByRole("option")).toHaveLength(places.length + 1);
  expect(menu).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Previous place" }));
  expect(menu).toHaveValue(String(places.length - 1));
  fireEvent.click(screen.getByRole("button", { name: "Next place" }));
  expect(menu).toHaveValue("0");
  expect(within(menu).getAllByRole("option")).toHaveLength(places.length);
  fireEvent.change(menu, { target: { value: "5" } });
  expect(menu).toHaveValue("5");
});

test("choosing a stop pauses the tour until it is resumed", () => {
  render(<TravelMap />);
  expect(screen.getByRole("button", { name: "Pause tour" })).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("button", { name: "Play tour" }));
  expect(screen.getByRole("button", { name: "Pause tour" })).toBeInTheDocument();
});

test("summarises the trips and offers a chip per country", () => {
  render(<TravelMap />);
  expect(screen.getByText(String(places.length))).toBeInTheDocument();
  const chips = within(screen.getByRole("group", { name: "Zoom to a country" })).getAllByRole("button");
  expect(chips).toHaveLength(countries.length);
  fireEvent.click(chips[0]);
  expect(chips[0]).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Play tour" })).toBeInTheDocument();
});

/** Lets effects scheduled by one step (the next stop's timer) run before the next. */
const wait = (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 500) act(() => { jest.advanceTimersByTime(500); });
};

test("the tour flies from home through the stops only while the map is on screen", async () => {
  jest.useFakeTimers();
  const visibility = observeVisibility();
  try {
    render(<TravelMap />);
    const menu = screen.getByRole("combobox");
    wait(10_000);
    expect(menu).toHaveValue("");

    await visibility.show(true);
    wait(1_000);
    expect(menu).toHaveValue("0");
    wait(6_000);
    expect(menu).toHaveValue("1");

    await visibility.show(false);
    wait(10_000);
    expect(menu).toHaveValue("1");

    await visibility.show(true);
    fireEvent.click(screen.getByRole("button", { name: "Pause tour" }));
    wait(10_000);
    expect(menu).toHaveValue("1");
  } finally {
    visibility.restore();
    jest.useRealTimers();
  }
});

test("keyboard zoom and the overview button move between close-up and every place", () => {
  const original = window.matchMedia;
  window.matchMedia = (media: string) => ({ ...original(media), matches: media.includes("reduce") });
  try {
    render(<TravelMap />);
    const stage = screen.getByLabelText(/Interactive travel map/);
    expect(screen.getByRole("button", { name: "Play tour" })).toBeInTheDocument();
    expect(stage).toHaveAttribute("data-zoomed", "false");
    fireEvent.keyDown(stage, { key: "+" });
    expect(stage).toHaveAttribute("data-zoomed", "true");
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Show every place" }));
    expect(stage).toHaveAttribute("data-zoomed", "false");
  } finally {
    window.matchMedia = original;
  }
});
