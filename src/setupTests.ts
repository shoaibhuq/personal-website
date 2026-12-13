import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// React Router 7 needs these Web APIs, which jsdom does not provide.
Object.assign(globalThis, { TextEncoder, TextDecoder });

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
