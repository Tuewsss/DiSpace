import { DownloadSection } from "../components/DownloadSection";
import { FaqSection } from "../components/FaqSection";
import { Hero } from "../components/Hero";
import { Layout } from "../components/Layout";
import { FeaturesSection, StepsSection, WhySection } from "../components/Sections";
import { Showcase } from "../components/Showcase";
import { TeaserSection } from "../components/TeaserSection";

export function HomePage() {
  return (
    <Layout current="home">
      <Hero />
      <TeaserSection />
      <Showcase />
      <WhySection />
      <FeaturesSection />
      <StepsSection />
      <FaqSection />
      <DownloadSection />
    </Layout>
  );
}
