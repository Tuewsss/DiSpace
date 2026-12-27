import { DownloadSection } from "../components/DownloadSection";
import { DownloadsSection } from "../components/DownloadsSection";
import { FaqSection } from "../components/FaqSection";
import { Hero } from "../components/Hero";
import { Layout } from "../components/Layout";
import { SafetySection } from "../components/SafetySection";
import { FeaturesSection, StepsSection, WhySection } from "../components/Sections";
import { Showcase } from "../components/Showcase";
import { Snow } from "../components/Snow";
import { TeaserSection } from "../components/TeaserSection";

export function HomePage() {
  return (
    <Layout current="home">
      {/* Neve na largura toda da janela, atrás do Hero. */}
      <div className="relative isolate">
        <Snow />
        <Hero />
      </div>
      <TeaserSection />
      <WhySection />
      <Showcase />
      <SafetySection />
      <FeaturesSection />
      <StepsSection />
      <DownloadsSection />
      <FaqSection />
      <DownloadSection />
    </Layout>
  );
}
