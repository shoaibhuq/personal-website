import { lazy, Suspense, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

const BookingModal = lazy(() => import("../ui/BookingModal"));

const photos = [
  [2, "A green vintage car passing a blue-lit building at night"],
  [4, "A graduate sitting beside a lake"],
  [9, "Sunlight on a harpist’s hands"],
  [10, "A graduate tossing her cap by a glass pavilion"],
  [1, "A green classic car parked under palm trees"],
  [3, "Blue and orange neon on a theater marquee"],
  [5, "A graduate walking past a modern campus building"],
  [11, "A graduate in an orange stole seated among trees"],
  [12, "A graduate smiling by a reflecting pool"],
  [13, "A graduate tossing a cap beside a fountain"],
  [14, "Family portrait beside a fountain"],
  [15, "A family gathered in a field of flowers"],
  [8, "Portrait of a man sitting beside the water"],
  [6, "A graduate facing a tree-lined walkway"],
  [7, "Graduation portrait with a gold stole"],
] as const;

export default function Photography() {
  const [booking, setBooking] = useState(false);
  const [current, setCurrent] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const step = (by: number) => setCurrent(i => (i + by + photos.length) % photos.length);
  const open = (index: number) => {
    setCurrent(index);
    if (viewer.current && !viewer.current.open) viewer.current.showModal();
  };
  const book = (
    <button className="primary-action" onClick={() => setBooking(true)}>
      Book a session
    </button>
  );

  return (
    <main className="page-width pb-24">
      <section className="intro photo-intro">
        <div>
          <p className="eyebrow">Portraits · Graduations · Events</p>
          <h1>Photography</h1>
          <p>I’m Shoaib, a Dallas photographer. I shoot portraits, graduations, weddings and events. I also take my camera along when I travel.</p>
          <div className="actions">
            {book}
            <a className="text-link" href="#gallery">View gallery</a>
          </div>
        </div>
        <button className="photo" onClick={() => open(0)}>
          <img src="/images/photo2.webp" width="1000" height="667" alt={photos[0][1]} />
        </button>
      </section>
      <section id="gallery" aria-label="Photo gallery" className="gallery">
        {photos.slice(1).map(([id, alt], index) => (
          <button key={id} className="photo" onClick={() => open(index + 1)}>
            <img src={`/images/photo${id}.webp`} alt={alt} loading="lazy"
              decoding="async" width="1000" height="667" />
          </button>
        ))}
      </section>
      <dialog ref={viewer} className="viewer" aria-label="Photo viewer"
        onKeyDown={event => {
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
        onClick={event => {
          if (event.target === event.currentTarget) viewer.current?.close();
        }}>
        <img key={current} src={`/images/photo${photos[current][0]}.webp`} alt={photos[current][1]} />
        <div>
          <button onClick={() => step(-1)} aria-label="Previous photo"><ChevronLeft /></button>
          <span aria-live="polite">{current + 1} / {photos.length}</span>
          <button onClick={() => step(1)} aria-label="Next photo"><ChevronRight /></button>
          <button onClick={() => viewer.current?.close()} aria-label="Close viewer"><X /></button>
        </div>
      </dialog>
      <section className="photo-contact surface">
        <div>
          <h2>Plan a session</h2>
          <p>Tell me what you have in mind and when you’re available.</p>
          <div className="mt-4 flex flex-wrap gap-5">
            <a className="text-link" href="mailto:huq.shoaib@gmail.com">huq.shoaib@gmail.com</a>
            <a className="text-link" href="tel:+14693890421">+1 (469) 389-0421</a>
          </div>
        </div>
        {book}
      </section>
      {booking && (
        <Suspense fallback={<p role="status" className="surface fixed inset-x-6 bottom-20 mx-auto max-w-xs p-3 text-center">Loading calendar…</p>}>
          <BookingModal open onClose={() => setBooking(false)} />
        </Suspense>
      )}
    </main>
  );
}
