import { DownloadSection } from "../components/DownloadSection";
import { FaqSection } from "../components/FaqSection";
import { Hero } from "../components/Hero";
import { Layout } from "../components/Layout";
import { FeaturesSection, StepsSection, WhySection } from "../components/Sections";
import { Showcase } from "../components/Showcase";

export function HomePage() {
  return (
    <Layout current="home">
      <Hero />
      <Showcase />
      <WhySection />
      <FeaturesSection />
      <StepsSection />
      <FaqSection />
      <DownloadSection />
    </Layout>
  );
}
