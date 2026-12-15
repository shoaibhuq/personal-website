import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const portraits = [
  { file: "about5", alt: "Shoaib on a lantern-lit street", height: 1020 },
  { file: "about1", alt: "Shoaib adjusting his camera", height: 688 },
  { file: "about4", alt: "Shoaib walking through a bamboo grove", height: 1020 },
];

export default function AboutMe() {
  const [frame, setFrame] = useState(0);
  const step = (offset: number) => setFrame(i => (i + offset + portraits.length) % portraits.length);

  return (
    <section id="about" className="intro">
      <div>
        <p className="eyebrow">Dallas, TX</p>
        <h1>Shoaib <em>Huq</em></h1>
        <p className="role">Software engineer &amp; photographer.</p>
        <p>
          I build web and mobile apps, including Routora, which helps
          drivers plan multi-stop routes. I studied computer science at UT Dallas.
        </p>
        <p>When I’m away from my keyboard, I’m usually behind a camera.</p>
        <div className="actions">
          <a className="primary-action" href="#projects-all">
            See my work <ArrowDownRight aria-hidden size={18} />
          </a>
          <Link className="text-link" to="/photography">
            View photography <ArrowUpRight aria-hidden size={17} />
          </Link>
        </div>
      </div>
      <figure className="portraits" aria-label="Portraits of Shoaib">
        <div className="portrait-frame">
          {portraits.map(({ file, alt, height }, index) => (
            <img key={file} src={`/images/${file}.webp`} width="680" height={height}
              alt={alt} aria-hidden={index !== frame} decoding="async" />
          ))}
        </div>
        <figcaption>
          <span aria-live="polite" aria-atomic="true">
            <span className="sr-only">{portraits[frame].alt}, </span>
            <span className="frame-number">0{frame + 1}</span>
            <span className="frame-meter" aria-hidden="true">
              {portraits.map(({ file }, index) => <i key={file} data-on={index === frame} />)}
            </span>
            0{portraits.length}
          </span>
          <button type="button" aria-label="Previous portrait" onClick={() => step(-1)}>
            <ChevronLeft aria-hidden size={20} />
          </button>
          <button type="button" aria-label="Next portrait" onClick={() => step(1)}>
            <ChevronRight aria-hidden size={20} />
          </button>
        </figcaption>
      </figure>
    </section>
  );
}
