import { fireEvent, render, screen, within } from "@testing-library/react";
import Photography from "../Photography";

test("the gallery has 15 unique images and supports keyboard wraparound", () => {
  render(<Photography />);
  const thumbs = screen.getAllByRole("img");
  expect(new Set(thumbs.map(photo => photo.getAttribute("src"))).size).toBe(15);
  const dialog = document.querySelector("dialog")!;
  dialog.showModal = () => dialog.setAttribute("open", "");
  dialog.close = () => dialog.removeAttribute("open");
  fireEvent.click(thumbs[0]);
  expect(screen.getByRole("dialog")).toBeVisible();
  fireEvent.keyDown(dialog, {key: "ArrowLeft"});
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", thumbs[14].getAttribute("src"));
  fireEvent.keyDown(dialog, {key: "ArrowRight"});
  expect(within(dialog).getByRole("img")).toHaveAttribute("src", thumbs[0].getAttribute("src"));
  fireEvent.click(screen.getByRole("button", {name: "Close viewer"}));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
