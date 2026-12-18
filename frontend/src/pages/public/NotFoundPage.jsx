import { Link } from "react-router";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import ribbon from "../../assets/festival/hero-ribbon.svg";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  return (
    <main className="fms-not-found" id="fms-not-found-content">
      <a className="fms-not-found__skip" href="#fms-not-found-title">Skip to main content</a>
      <header className="fms-not-found__header"><Logo size="large"/></header>
      <div className="fms-not-found__content">
        <div className="fms-not-found__copy">
          <p className="fms-mono">P27 / ROUTE NOT FOUND</p>
          <h1 id="fms-not-found-title">404</h1>
          <h2>THIS PAGE IS OUT OF SEQUENCE.</h2>
          <p>The address does not match a festival page. The event directory and festival home are still available.</p>
          <div className="fms-not-found__actions">
            <Button as={Link} to="/" variant="primary">Back to festival home</Button>
            <Link to="/events" className="fms-not-found__text-link">Browse published events ↗</Link>
          </div>
        </div>
        <div className="fms-not-found__art" aria-hidden="true">
          <img src={ribbon} alt="" width="760" height="560"/>
          <span>F / 404</span>
        </div>
      </div>
      <footer className="fms-not-found__footer"><span className="fms-mono">ALL TIMES / PAKISTAN STANDARD TIME</span><span className="fms-mono">P27 UNIVERSITY TECHNOLOGY FESTIVAL</span></footer>
    </main>
  );
}
