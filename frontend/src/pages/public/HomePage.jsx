import PublicLayout from "../../layouts/public/PublicLayout";
import HeroSection from "../../components/landing/HeroSection";
import "./HomePage.css";

export default function HomePage(){
  return <PublicLayout><div className="fms-home-page"><HeroSection/></div></PublicLayout>;
}