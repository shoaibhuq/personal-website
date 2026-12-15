import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Blog from "../Blog";

function renderBlog(route = "/blog") {
  return render(<MemoryRouter initialEntries={[route]}><Routes>
    <Route path="/blog/:slug?" element={<Blog />} />
  </Routes></MemoryRouter>);
}

test("lists a real article and links to the supplied Beli profile", () => {
  renderBlog();
  expect(screen.getByRole("heading", { name: /^Blog/ })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Read the story/ })).toHaveAttribute("href", "/blog/a-website-that-changes-with-the-world");
  const spots = screen.getByRole("region", { name: "Food spots" });
  expect(within(spots).getByRole("link", { name: /Open @sho_ on Beli/ }))
    .toHaveAttribute("href", "https://beliapp.co/app/sho_");
});

test("renders the article from a direct link and points back to the index", () => {
  renderBlog("/blog/a-website-that-changes-with-the-world");
  expect(screen.getByRole("heading", { level: 1, name: "A website that changes with the world" })).toBeInTheDocument();
  expect(screen.getByText("News as a signal, not a feed")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to Blog" })).toHaveAttribute("href", "/blog");
  expect(document.title).toContain("A website that changes with the world");
});
