import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { places, position } from "../../data/travelLocations";

const countries = new Set(places.map(place => place[1]));
const pins = places.map(place => <i key={place[0]} style={position(place)} />);

export default function TravelMap() {
  const stage = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(false);
  const current = places[index];

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(stage.current!);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => { if (motion.matches) setPlaying(false); };
    motion.addEventListener("change", stop);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", stop);
    };
  }, []);

  useEffect(() => {
    if (!visible || !playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % places.length);
    }, 2900);
    return () => window.clearInterval(timer);
  }, [visible, playing]);

  function select(next: number) {
    setPlaying(false);
    setIndex((next + places.length) % places.length);
  }

  return (
    <section className="section" aria-labelledby="travel-heading">
      <h2 id="travel-heading">Places I’ve been</h2>
      <p className="mt-3 mb-7 text-neutral-400">{places.length} places across {countries.size} countries</p>
      <div className="atlas" ref={stage}>
        <div className="ocean" role="img" aria-label="Map of destinations in Asia and North America">
          <img src="/pacific.svg" width="1200" height="600" alt="" loading="lazy" />
          {pins}
          <div className="locator" style={position(current)} data-playing={playing && visible} />
        </div>
        <div className="map-controls">
          <label>
            <select aria-label="Choose a destination" value={index} onChange={event => select(Number(event.target.value))}>
              {places.map(([city], i) => <option value={i} key={city}>{city}</option>)}
            </select>
            <span>{current[1]}</span>
          </label>
          <div className="flex items-center">
            <button aria-label="Previous place" onClick={() => select(index - 1)}><ChevronLeft size={20} /></button>
            <button aria-label={playing ? "Pause tour" : "Play tour"} onClick={() => setPlaying(!playing)}>
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button aria-label="Next place" onClick={() => select(index + 1)}><ChevronRight size={20} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
