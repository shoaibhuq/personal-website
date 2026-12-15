import { type ReactNode, useState } from "react";
import { Aperture } from "lucide-react";
import { Dialog } from "@headlessui/react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import { Link, useLocation } from "react-router-dom";

const navigation = [
  { name: "About Me", to: "/#about" },
  { name: "Projects", to: "/#projects-all" },
  { name: "Contact Me", to: "/contact", preload: () => import("./sections/Contact") },
  { name: "Blog", to: "/blog", preload: () => import("../blog/Blog") },
  { name: "Photography", to: "/photography", preload: () => import("./sections/Photography") },
];

export default function NavBar({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const home = (
    <Link to="/" onClick={() => {
        setOpen(false);
        if (pathname === "/" && !hash) window.scrollTo(0, 0);
      }} className="brand">
      <Aperture aria-hidden size={26} strokeWidth={1.65} />
      shoaibhuq.com
    </Link>
  );
  const links = navigation.map(({ name, to, preload }) => (
    <Link key={to} to={to}
      onMouseEnter={preload} onFocus={preload} onTouchStart={preload}
      onClick={() => {
        setOpen(false);
        if (pathname + hash === to) {
          if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
          else window.scrollTo(0, 0);
        }
      }}
      aria-current={(pathname + hash === to || (to === "/blog" && (pathname === "/blog" || pathname.startsWith("/blog/"))) || (to === "/#about" && pathname === "/" && !hash)) ? "page" : undefined}
      className="nav-link">
      {name}
    </Link>
  ));

  return (
    <header className="fixed inset-x-0 top-0 z-50 glass-nav">
      <nav className="mx-auto flex max-w-7xl items-center justify-between h-[76px]" aria-label="Global">
        {home}
        <button className="lg:hidden order-last text-ink p-2" onClick={() => setOpen(true)} aria-label="Open main menu">
          <Bars3Icon className="h-6 w-6" />
        </button>
        <div className="hidden lg:flex gap-7 xl:gap-10">{links}</div>
        {children}
      </nav>
      <Dialog as="div" className="relative z-[100]" open={open} onClose={setOpen}>
        <div className="fixed inset-0 bg-paper/40 backdrop-blur-sm" />
        <Dialog.Panel className="fixed inset-y-0 right-0 w-full max-w-sm overflow-auto bg-paper/90 backdrop-blur-2xl px-6 border-l border-ink/10">
          <div className="flex h-[76px] items-center justify-between pt-3">
            {home}
            <button className="text-ink p-2" onClick={() => setOpen(false)} aria-label="Close menu">
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
          <div className="flex flex-col items-start gap-5 py-8 text-lg">{links}</div>
        </Dialog.Panel>
      </Dialog>
    </header>
  );
}
