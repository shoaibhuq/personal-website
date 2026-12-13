import { useState } from "react";
import { Dialog } from "@headlessui/react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import { Link, useLocation } from "react-router-dom";

const navigation = [
  { name: "About Me", to: "/#about" },
  { name: "Projects", to: "/#projects-all" },
  { name: "Contact Me", to: "/contact", preload: () => import("./sections/Contact") },
  { name: "Photography", to: "/photography", preload: () => import("./sections/Photography") },
];

export default function NavBar() {
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const home = (
    <Link to="/" onClick={() => {
        setOpen(false);
        if (pathname === "/" && !hash) window.scrollTo(0, 0);
      }} className="font-semibold text-white">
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
      aria-current={(pathname + hash === to || (to === "/#about" && pathname === "/" && !hash)) ? "page" : undefined}
      className="nav-link">
      {name}
    </Link>
  ));

  return (
    <header className="fixed inset-x-0 top-0 z-50 glass-nav border-b border-white/15">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 lg:px-8 h-[72px]" aria-label="Global">
        {home}
        <button className="lg:hidden text-white p-2" onClick={() => setOpen(true)} aria-label="Open main menu">
          <Bars3Icon className="h-6 w-6" />
        </button>
        <div className="hidden lg:flex gap-10">{links}</div>
      </nav>
      <Dialog as="div" className="relative z-[100]" open={open} onClose={setOpen}>
        <div className="fixed inset-0 bg-black/60" />
        <Dialog.Panel className="fixed inset-y-0 right-0 w-full max-w-sm overflow-auto bg-black px-6">
          <div className="flex h-[72px] items-center justify-between">
            {home}
            <button className="text-white p-2" onClick={() => setOpen(false)} aria-label="Close menu">
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>
          <div className="flex flex-col items-start gap-6 py-8">{links}</div>
        </Dialog.Panel>
      </Dialog>
    </header>
  );
}
