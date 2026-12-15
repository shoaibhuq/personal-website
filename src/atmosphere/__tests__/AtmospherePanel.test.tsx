import { act, fireEvent, render, screen, within } from "@testing-library/react";
import AtmosphereProvider from "../AtmosphereProvider";
import AtmospherePanel from "../AtmospherePanel";

const mood = { tension: 0.7, grief: 0.5, strain: 0.4, hope: 0.2, unrest: 0.3, nature: 0.1 };
const index = {
  version: 1,
  weeks: [
    { week: "2026-11-30", mood, focus: 0.5, intensity: 0.6, momentum: 0.1 },
    { week: "2026-12-07", mood: { ...mood, hope: 0.6 }, focus: 0.3, intensity: 0.4, momentum: -0.2 },
  ],
};
const rain = {
  at: "2026-12-13T18:00:00.000Z", condition: "rain", code: 63, temperature: 12, humidity: 80,
  precipitation: 1.2, cloudCover: 100, windSpeed: 14,
};

let fetch: jest.Mock;
beforeEach(() => {
  fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () => (url.startsWith("/world/") ? index : rain),
  }));
  Object.assign(globalThis, { fetch });
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as never;
  window.history.replaceState(null, "", "/");
});

async function renderPanel() {
  await act(async () => {
    render(<AtmosphereProvider><AtmospherePanel /></AtmosphereProvider>);
  });
}

test("paints the page from Dallas's weather and the week's reading", async () => {
  await renderPanel();
  expect(fetch).toHaveBeenCalledWith("/api/weather", expect.anything());
  expect(fetch).toHaveBeenCalledWith("/world/index.json", expect.anything());
  const toggle = screen.getByRole("button", { expanded: false });
  expect(toggle).toHaveTextContent("Rain, 54°F");
  const root = document.documentElement;
  expect(root.style.getPropertyValue("--ink")).toMatch(/^\d+ \d+ \d+$/);
  expect(root.style.getPropertyValue("--sky-4")).toMatch(/^\d+ \d+ \d+$/);
  expect(["light", "dark"]).toContain(root.dataset.theme);

  fireEvent.click(toggle);
  const panel = screen.getByRole("region", { name: "Atmosphere" });
  expect(within(panel).getByText("Right now in Dallas")).toBeInTheDocument();
  expect(within(panel).getByText("Week of Dec 7, 2026")).toBeInTheDocument();
  expect(within(panel).getByText("Fractured orbit")).toBeInTheDocument();
  expect(within(panel).getByRole("link", { name: /Kandinsky/ })).toHaveAttribute("href", "https://www.guggenheim.org/artwork/1924");
  expect(within(panel).getAllByRole("button", { name: /^Week of/ })).toHaveLength(2);
});

test("revisits any past moment and links to it", async () => {
  await renderPanel();
  fireEvent.click(screen.getByRole("button", { expanded: false }));
  fireEvent.change(screen.getByLabelText("Visit another day"), { target: { value: "2001-05-04" } });
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: "14:00" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Go" })); });

  expect(window.location.search).toBe("?at=2001-05-04T14%3A00");
  // 2 pm in Dallas during daylight saving is 19:00 UTC.
  expect(fetch).toHaveBeenLastCalledWith("/api/weather?at=2001-05-04T19:00:00.000Z", expect.anything());
  expect(screen.getByText("Revisiting May 4, 2001, 2:00 PM")).toBeInTheDocument();
  // No reading existed yet in 2001, so the world is calm.
  expect(screen.getByText("No reading yet")).toBeInTheDocument();

  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Back to now" })); });
  expect(window.location.search).toBe("");
  expect(screen.getByText("Right now in Dallas")).toBeInTheDocument();
});

test("opens on the moment in the link and ignores the future", async () => {
  window.history.replaceState(null, "", "/?at=2020-03-20T07:30");
  await renderPanel();
  expect(fetch).toHaveBeenCalledWith("/api/weather?at=2020-03-20T13:00:00.000Z", expect.anything());
  fetch.mockClear();
  window.history.replaceState(null, "", "/?at=2999-01-01");
  await renderPanel();
  expect(fetch).toHaveBeenCalledWith("/api/weather", expect.anything());
});

test("opens the art studio, remixes both controls, and returns to automatic", async () => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  await renderPanel();
  fireEvent.click(screen.getByRole("button", { name: "Explore artwork" }));
  const dialog = screen.getByRole("dialog", { name: "World art studio" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Transit" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Reef" }));
  expect(window.location.search).toBe("?art=transit&palette=reef");
  fireEvent.click(within(dialog).getByRole("button", { name: "Remix" }));
  expect(window.location.search).not.toBe("?art=transit&palette=reef");
  fireEvent.click(within(dialog).getByRole("button", { name: "Follow the week" }));
  expect(window.location.search).toBe("");
});
