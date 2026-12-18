import { Link } from "react-router";
import PublicLayout from "../../layouts/public/PublicLayout";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  return (
    <PublicLayout>
      <main className="p27-not-found">
        <span>TECHFEST / P27 / 404</span>
        <h1>This page is not in the programme.</h1>
        <p>The address may be incorrect, or the page may have moved.</p>
        <Link to="/">Return to festival overview ↗</Link>
      </main>
    </PublicLayout>
  );
}
