import { DownloadSection } from "../components/DownloadSection";
import { FaqSection } from "../components/FaqSection";
import { Hero } from "../components/Hero";
import { Layout } from "../components/Layout";
import { FeaturesSection, StepsSection, WhySection } from "../components/Sections";

export function HomePage() {
  return (
    <Layout current="home">
      <Hero />
      <WhySection />
      <FeaturesSection />
      <StepsSection />
      <FaqSection />
      <DownloadSection />
    </Layout>
  );
}
