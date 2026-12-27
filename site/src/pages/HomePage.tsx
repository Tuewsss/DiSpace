import { DownloadSection } from "../components/DownloadSection";
import { DownloadsSection } from "../components/DownloadsSection";
import { FaqSection } from "../components/FaqSection";
import { Hero } from "../components/Hero";
import { Layout } from "../components/Layout";
import { SafetySection } from "../components/SafetySection";
import { FeaturesSection, StepsSection, WhySection } from "../components/Sections";
import { Showcase } from "../components/Showcase";
import { TeaserSection } from "../components/TeaserSection";

export function HomePage() {
  return (
    <Layout current="home">
      <Hero />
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
