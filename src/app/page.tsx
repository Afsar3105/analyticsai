
import LandingNavbar from "@/components/landing/LandingNavbar";
import LandingHero from "@/components/landing/LandingHero";
import FeaturesSection from "@/components/landing/FeaturesSection";
import IntegrationsSection from "@/components/landing/IntegrationsSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";

export default function HomePage() {
  return (
    <>
      <LandingNavbar />

      <main>
        <LandingHero />
        <FeaturesSection />
        <IntegrationsSection />
        <HowItWorksSection />
      </main>
    </>
  );
}
