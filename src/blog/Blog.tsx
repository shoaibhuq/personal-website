import { useEffect } from "react";
import { ArrowDownRight, ArrowLeft, ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import NotFound from "../components/sections/NotFound";
import { BELI_PROFILE, posts } from "./posts";
import "./blog.css";

function Cover() {
  return <svg className="journal-cover-art" viewBox="0 0 460 320" fill="none" aria-hidden="true">
    <path d="M-18 286 252 126 433 18M-8 307 259 154 475 33M26 340 265 175 470 67" stroke="#f7af76" strokeOpacity=".6" />
    <path d="M-40 262C65 192 148 300 258 170s149-157 239-153M-18 292C77 221 169 292 258 200S407 43 470 35M32 313c102-36 173-29 253-111S406 79 490 57" stroke="#63d3ca" strokeOpacity=".56" />
    <circle cx="289" cy="153" r="91" stroke="#ff8d91" strokeOpacity=".82" strokeDasharray="281 235" transform="rotate(-34 289 153)" />
    <circle cx="289" cy="153" r="108" stroke="#ff8d91" strokeOpacity=".32" />
    <circle cx="289" cy="153" r="45" stroke="#f7af76" strokeOpacity=".51" />
    <circle cx="289" cy="153" r="4" fill="#ffeac0" />
    <path d="M359 85h13m-6.5-6.5v13M143 242h16m-8-8v16M210 89h11m-5.5-5.5v11" stroke="#fff6e7" strokeOpacity=".68" />
    <path d="M62 61v32M46 77h32M398 255v32m-16-16h32" stroke="#63d3ca" strokeOpacity=".26" />
  </svg>;
}

export default function Blog() {
  const { slug } = useParams();
  const post = posts.find(item => item.slug === slug);
  useEffect(() => {
    document.title = post ? post.title + " | Shoaib Huq" : slug ? "Page not found | Shoaib Huq" : "Blog | Shoaib Huq";
  }, [post, slug]);
  if (slug && !post) return <NotFound />;

  if (post) return (
    <main className="page-width journal journal-reading">
      <Link className="journal-back" to="/blog"><ArrowLeft size={17} aria-hidden="true" /> Back to Blog</Link>
      <header className="journal-article-header">
        <p className="journal-kicker">{post.category}</p>
        <h1>{post.title}</h1>
        <p className="journal-dek">{post.summary}</p>
      </header>
      <article className="journal-prose">
        {post.sections.map(section => <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>)}
      </article>
    </main>
  );

  const [feature, ...rest] = posts;
  return (
    <main className="page-width journal">
      <header className="journal-intro">
        <div>
          <p className="journal-kicker">Shoaib Huq <span aria-hidden="true">/</span> Notes</p>
          <h1>Blog<span>.</span></h1>
        </div>
        <p className="journal-dek">Notes on software, photography, and places worth remembering.</p>
      </header>
      <section aria-label="Writing">
        {feature && <article className="journal-feature surface">
          <div className="journal-feature-copy">
            <p className="journal-kicker">{feature.category}</p>
            <h2><Link to={`/blog/${feature.slug}`}>{feature.title}</Link></h2>
            <p>{feature.summary}</p>
            <Link className="journal-inline" to={`/blog/${feature.slug}`} aria-label={`Read the story: ${feature.title}`}>
              Read the story <ArrowDownRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <div className="journal-cover" aria-hidden="true"><Cover /></div>
        </article>}
        {rest.length > 0 && <ol className="journal-index">
          {rest.map(post => <li key={post.slug}><Link to={`/blog/${post.slug}`}>{post.title}</Link><p>{post.summary}</p></li>)}
        </ol>}
      </section>
      <section className="journal-spots" id="food-spots" aria-labelledby="spots-title">
        <div>
          <p className="journal-kicker">Food notebook</p>
          <h2 id="spots-title">Food spots</h2>
          <p>Restaurant rankings and saved spots are on Beli.</p>
        </div>
        <a className="journal-inline" href={BELI_PROFILE} target="_blank" rel="noreferrer">
          Open @sho_ on Beli <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </section>
    </main>
  );
}
