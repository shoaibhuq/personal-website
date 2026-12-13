import { useLayoutEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import HomePage from "./components/sections/HomePage";
import NavBar from "./components/NavBar";
import Photography from "./components/sections/Photography";
import Contact from "./components/sections/Contact";
import NotFound from "./components/sections/NotFound";
import TrashToss from "./components/ui/TrashToss";

function RoutePosition() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    document.title = ({
      "/": "Shoaib Huq",
      "/photography": "Photography | Shoaib Huq",
      "/contact": "Contact | Shoaib Huq",
    } as Record<string, string>)[pathname] ?? "Page not found | Shoaib Huq";
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RoutePosition />
      <NavBar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/photography" element={<Photography />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <TrashToss />
      <SpeedInsights />
    </BrowserRouter>
  );
}
