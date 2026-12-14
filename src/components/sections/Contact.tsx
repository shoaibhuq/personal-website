import {
  BuildingOffice2Icon,
  EnvelopeIcon,
  PhoneIcon,
  ArrowDownTrayIcon,
} from "@heroicons/react/24/outline";
import LinkedInIcon from "../../assets/social-icons/svg/Color/LinkedIn.svg";
import InstagramIcon from "../../assets/social-icons/svg/Color/Instagram.svg";
import GithubIcon from "../../assets/social-icons/svg/Color/Github.svg";
import shoaib_resume from "../../assets/Contact/shoaib_resume.pdf";

const links = [
  { name: "Instagram", href: "https://www.instagram.com/cotton_shwab_/", icon: InstagramIcon },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/shoaibhuq", icon: LinkedInIcon },
  { name: "GitHub", href: "https://github.com/shoaibhuq", icon: GithubIcon },
];

export default function Contact() {
  return (
    <main className="page-width min-h-screen">
      <section className="intro">
        <div>
          <p className="eyebrow">Contact</p>
          <h1>Get in touch</h1>
          <p>Questions about a project, a photo session or just saying hello: I read everything.</p>
          <dl className="mt-10 space-y-4 text-base/7 text-ink-soft">
            <div className="flex gap-x-4">
              <dt className="flex-none">
                <span className="sr-only">Address</span>
                <BuildingOffice2Icon aria-hidden="true" className="h-7 w-6 text-accent" />
              </dt>
              <dd>Dallas, TX</dd>
            </div>
            <div className="flex gap-x-4">
              <dt className="flex-none">
                <span className="sr-only">Telephone</span>
                <PhoneIcon aria-hidden="true" className="h-7 w-6 text-accent" />
              </dt>
              <dd><a href="tel:+14693890421" className="hover:text-ink">+1 (469) 389-0421</a></dd>
            </div>
            <div className="flex gap-x-4">
              <dt className="flex-none">
                <span className="sr-only">Email</span>
                <EnvelopeIcon aria-hidden="true" className="h-7 w-6 text-accent" />
              </dt>
              <dd><a href="mailto:huq.shoaib@gmail.com" className="hover:text-ink">huq.shoaib@gmail.com</a></dd>
            </div>
          </dl>
        </div>

        <div className="grid gap-3">
          <a href="mailto:huq.shoaib@gmail.com" className="surface contact-card">
            <EnvelopeIcon aria-hidden="true" />
            <span>Send an email</span>
          </a>
          {links.map(link => (
            <a key={link.name} href={link.href} target="_blank" rel="noopener noreferrer" className="surface contact-card">
              <img src={link.icon} alt="" />
              <span>{link.name}</span>
            </a>
          ))}
          <a href={shoaib_resume} download="Shoaib_Huq_Resume.pdf" className="primary-action mt-3">
            <ArrowDownTrayIcon aria-hidden="true" className="h-5 w-5" />
            <span>Download résumé</span>
          </a>
        </div>
      </section>
    </main>
  );
}
