import PublicLayout from "../../layouts/public/PublicLayout";
import HeroSection from "../../components/landing/HeroSection";
import HowItWorks from "../../components/landing/HowItWorks";
import FeaturesBand from "../../components/landing/FeaturesBand";
import "./HomePage.css";

export default function HomePage(){
  return <PublicLayout>
    <div className="fms-home-page">
      <HeroSection/>
      <HowItWorks/>
      <FeaturesBand/>
    </div>
  </PublicLayout>;
}