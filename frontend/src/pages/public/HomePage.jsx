import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";
import PublicLayout from "../../layouts/public/PublicLayout";
import HeroSection from "../../components/landing/HeroSection";
import RolePanel from "../../components/landing/RolePanel";
import TrackMarquee from "../../components/landing/TrackMarquee";
import FeaturedEvents from "../../components/landing/FeaturedEvents";
import FestivalTimeline from "../../components/landing/FestivalTimeline";
import { unwrap } from "../../utils/publicPageUtils";
import "./HomePage.css";

export default function HomePage() {
  const [home, setHome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/home")
      .then((payload) => {
        if (active) setHome(unwrap(payload));
      })
      .catch((err) => {
        if (active) setError(err.message || "Festival information is unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      <main className="p27-home">
        {error && (
          <div className="p27-home__notice" role="status">
            Festival information could not be loaded. Public event browsing remains available.
          </div>
        )}
        <HeroSection home={home} loading={loading} />
        <RolePanel />
        <TrackMarquee />
        <FeaturedEvents
          events={home?.featuredEvents || home?.upcomingDeadlines || home?.deadlines || []}
          loading={loading}
        />
        <FestivalTimeline home={home} loading={loading} />
      </main>
    </PublicLayout>
  );
}
