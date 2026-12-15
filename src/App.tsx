import { lazy, Suspense, useLayoutEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import NavBar from "./components/NavBar";
import NotFound from "./components/sections/NotFound";
import AtmosphereProvider from "./atmosphere/AtmosphereProvider";
import AtmospherePanel from "./atmosphere/AtmospherePanel";

const Photography = lazy(() => import("./components/sections/Photography"));
const Contact = lazy(() => import("./components/sections/Contact"));
const Blog = lazy(() => import("./blog/Blog"));
const HomePage = lazy(() => import("./components/sections/HomePage"));

function Page() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    const titles: Record<string, string> = {
      "/": "Shoaib Huq",
      "/photography": "Photography | Shoaib Huq",
      "/contact": "Contact | Shoaib Huq",
      "/blog": "Blog | Shoaib Huq",
    };
    document.title = titles[pathname.replace(/\/$/, "") || "/"] ?? "Page not found | Shoaib Huq";
  }, [pathname, hash]);
  return (
    <div key={pathname} className="page-enter">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/photography" element={<Photography />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/blog/:slug?" element={<Blog />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <AtmosphereProvider>
      <BrowserRouter>
        <NavBar><AtmospherePanel /></NavBar>
        <Suspense fallback={<div role="status" className="pt-40 text-center text-ink-soft">Loading…</div>}>
          <Page />
        </Suspense>
        <SpeedInsights />
      </BrowserRouter>
    </AtmosphereProvider>
  );
}
