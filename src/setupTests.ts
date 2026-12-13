import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// React Router 7 needs these Web APIs, which jsdom does not provide.
Object.assign(globalThis, { TextEncoder, TextDecoder });

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Node-environment suites (the API functions) have no DOM to stub.
if (typeof window !== "undefined") Object.assign(window, {
  IntersectionObserver: ObserverStub,
  ResizeObserver: ObserverStub,
  matchMedia: (media: string) => ({
    media, matches: false, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {},
  }),
});
if (typeof Element !== "undefined") Element.prototype.scrollIntoView = jest.fn();
