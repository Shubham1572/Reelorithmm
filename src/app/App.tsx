import { Navbar } from "./components/Navbar";
import { HeroSection } from "./components/HeroSection";
import { AboutSection } from "./components/AboutSection";
import { ServicesSection } from "./components/ServicesSection";
import { PortfolioSection } from "./components/PortfolioSection";
import { TestimonialsSection } from "./components/TestimonialsSection";
import { InstagramSection } from "./components/InstagramSection";
import { ContactSection } from "./components/ContactSection";
import { Footer } from "./components/Footer";
import portraitImg from "./Assets/Shubham Solanki 1.webp";
import { portfolioVideos } from "./data/portfolioData";
import { instagramMedia } from "./data/instagramData";
import { Analytics } from "@vercel/analytics/react";

export default function App() {
  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      {/* Global styles */}
      <style>{`
        html {
          scroll-behavior: smooth;
        }
        body {
          font-family: 'Poppins', sans-serif;
          overflow-x: hidden;
        }
      `}</style>

      <Navbar />
      <main>
        <HeroSection />
        <AboutSection portraitUrl={portraitImg} />
        <ServicesSection />
        <PortfolioSection videos={portfolioVideos} />
        <TestimonialsSection />
        <InstagramSection reels={instagramMedia} />
        <ContactSection />
      </main>
      <Footer />
      <Analytics />
    </div>
  );
}

