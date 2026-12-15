import { useState } from "react";
import { ArrowUpRight, LayoutGrid, Rows3, Crown, Terminal, Disc3, Coffee, Dumbbell, type LucideIcon } from "lucide-react";

const profile = "https://github.com/shoaibhuq";

type Project = {
  id: number;
  name: string;
  href: string;
  type: string;
  description: string;
  imageUrl?: string;
  icon?: LucideIcon;
  date: string;
  tags: string[];
};

const posts: Project[] = [
  {
    id: 1,
    name: "Routora Mobile App",
    href: "https://www.routora.com/app-install",
    type: "Mobile App",
    description:
      "Cross-platform mobile app that optimizes multi-stop routes. 25,000+ users in 70+ countries, including delivery drivers and realtors, have saved over 1 million miles on the road.",
    imageUrl: "/images/routora.webp",
    date: "Dec 2022 – Present",
    tags: ["React Native", "Firebase", "Google Maps"],
  },
  {
    id: 2,
    name: "Driver Advisor",
    href: "https://youtu.be/tX4mBHLCjjc",
    type: "Mobile App",
    description:
      "Mobile app that uses an in-house trained machine learning model to recognize and communicate street signs to drivers, making the road safer in real time.",
    imageUrl: "/images/driver-adv.webp",
    date: "Nov 2022",
    tags: ["TensorFlow", "Flutter", "Computer Vision"],
  },
  {
    id: 3,
    name: "Healthify",
    href: "https://youtu.be/FmwPfB-qPRg?t=41",
    type: "Mobile App",
    description:
      "Healthcare mobile application that offers a more engaging take on telemedicine through augmented reality assistance.",
    imageUrl: "/images/healthify.webp",
    date: "Nov 2023",
    tags: ["ARKit", "Swift", "HealthKit"],
  },
  {
    id: 4,
    name: "AR Chess @ UTD Plaza",
    href: profile,
    type: "AR Experience",
    description:
      "Life-size, three-dimensional augmented reality chess experience designed for the UTD chess plaza. Play on the real plaza with virtual pieces tracked in AR.",
    icon: Crown,
    date: "2023",
    tags: ["Unity", "ARKit", "C#"],
  },
  {
    id: 5,
    name: "TI Unit Test Generator",
    href: profile,
    type: "Capstone · AI",
    description:
      "A VS Code extension that generates unit tests for Texas Instruments C modules using LangChain and LangGraph.",
    icon: Terminal,
    date: "2024 – 2025",
    tags: ["LangChain", "LangGraph", "VS Code", "LLMs", "C"],
  },
  {
    id: 6,
    name: "Restaurant Roulette",
    href: profile,
    type: "Mobile App",
    description:
      "Set your budget, cuisine and distance, then spin the wheel to pick a nearby restaurant.",
    icon: Disc3,
    date: "Concept · In progress",
    tags: ["React Native", "Google Places", "Gamification"],
  },
  {
    id: 7,
    name: "Brew, Coffee Rating App",
    href: profile,
    type: "Mobile App",
    description:
      "A place to rate individual drinks and coffee shops, and keep track of what to order next time.",
    icon: Coffee,
    date: "Concept · In progress",
    tags: ["React Native", "AWS", "GCP", "Google Places"],
  },
  {
    id: 8,
    name: "Lift, Natural Language Gym App",
    href: profile,
    type: "Mobile App",
    description:
      'Workout logging without the friction. Type notes naturally ("bench 3x5 @185") and the app parses exercises, reps, sets, and weight. Roadmap includes fuzzy autocomplete, trainer-uploaded routines, Apple Health sync, and 3D body scanning.',
    icon: Dumbbell,
    date: "Concept · In progress",
    tags: ["Swift", "NLP", "HealthKit"],
  },
];

export default function Projects() {
  const [compact, setCompact] = useState(false);
  return (
    <section id="projects" className="section">
      <div id="projects-all" className="section-head">
        <div>
          <p className="eyebrow">Selected work</p>
          <h2>Projects</h2>
        </div>
        <div role="group" aria-label="View mode" className="flex gap-5">
          <button className="nav-link" aria-pressed={!compact} onClick={() => setCompact(false)}>
            <LayoutGrid aria-hidden size={16} /> Detailed
          </button>
          <button className="nav-link" aria-pressed={compact} onClick={() => setCompact(true)}>
            <Rows3 aria-hidden size={16} /> Compact
          </button>
        </div>
      </div>
      <ul className={compact ? "compact-projects surface" : "projects"}>
        {posts.map(post => (
          <li key={post.id} className={post.imageUrl ? "featured" : "indexed"}>
            <article>
              {!compact && (post.imageUrl ? (
                <div className="project-image">
                  <img src={post.imageUrl} loading="lazy" decoding="async" alt={post.name + " preview"} />
                </div>
              ) : (
                post.icon && <post.icon className="project-symbol" aria-hidden strokeWidth={1.4} />
              ))}
              <div className="flex flex-col flex-1">
                <h3>{post.name}</h3>
                <p className="meta">{post.type} · {post.date}</p>
                {!compact && (
                  <>
                    <p className="text-ink-soft leading-7">{post.description}</p>
                    <div className="tag-list">
                      {post.tags.map(tag => <span key={tag}>{tag}</span>)}
                    </div>
                  </>
                )}
              </div>
              <a href={post.href} className="text-link inline-flex gap-2 items-center self-start"
                target="_blank" rel="noopener noreferrer">
                {post.href === profile ? "GitHub profile" : "View project"}
                <ArrowUpRight aria-hidden size={16} />
              </a>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
