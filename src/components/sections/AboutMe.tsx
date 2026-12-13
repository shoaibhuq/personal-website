import { Link } from "react-router-dom";

export default function AboutMe() {
  return (
    <section id="about" className="intro">
      <div>
        <p className="eyebrow">Engineer · Photographer · Dallas</p>
        <h1>Hi, I’m <em>Shoaib</em> <span aria-hidden="true">👋🏽</span></h1>
        <p>
          I’m a software engineer based in Dallas. I studied computer science at
          UT Dallas and build web and mobile apps, including Routora, which
          helps drivers plan multi-stop routes.
        </p>
        <p>
          When I’m away from my keyboard, I’m usually behind a camera.
        </p>
        <div className="actions">
          <a className="primary-action" href="#projects-all">See my work</a>
          <Link className="text-link" to="/photography">View photography</Link>
        </div>
      </div>
      <div className="portraits">
        <img src="/images/about1.webp" width="680" height="688" alt="Shoaib adjusting his camera" />
        <img src="/images/about5.webp" width="680" height="1020" alt="Shoaib on a lantern-lit street" />
        <img src="/images/about4.webp" width="680" height="1020" alt="Shoaib walking through a bamboo grove" />
      </div>
    </section>
  );
}
