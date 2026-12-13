import "@testing-library/jest-dom";

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.assign(window, {
  IntersectionObserver: ObserverStub,
  ResizeObserver: ObserverStub,
  matchMedia: (media: string) => ({
    media, matches: false, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {},
  }),
});
Element.prototype.scrollIntoView = jest.fn();
