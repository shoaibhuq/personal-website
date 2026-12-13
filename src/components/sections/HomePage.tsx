import AboutMe from "./AboutMe";
import Projects from "./Projects";
import TravelMap from "../ui/TravelMap";
import Footer from "../Footer";

export default function HomePage() {
  return (
    <div className="bg-black min-h-screen">
      <main className="page-width">
        <AboutMe />
        <Projects />
        <TravelMap />
      </main>
      <Footer />
    </div>
  );
}
