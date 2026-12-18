import PublicLayout from "../../layouts/public/PublicLayout";
import HeroSection from "../../components/landing/HeroSection";
import HowItWorks from "../../components/landing/HowItWorks";
import FeaturesBand from "../../components/landing/FeaturesBand";
import FeaturedEvents from "../../components/landing/FeaturedEvents";
import ScheduleBand from "../../components/landing/ScheduleBand";
import JudgeOperations from "../../components/landing/JudgeOperations";
import ClosingBand from "../../components/landing/ClosingBand";
import "./HomePage.css";

export default function HomePage(){
  return <PublicLayout>
    <div className="fms-home-page">
      <HeroSection/>
      <HowItWorks/>
      <FeaturesBand/>
      <FeaturedEvents/>
      <ScheduleBand/>
      <JudgeOperations/>
      <ClosingBand/>
    </div>
  </PublicLayout>;
}