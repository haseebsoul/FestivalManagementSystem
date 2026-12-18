import { Link } from "react-router";
import Button from "../ui/Button";
import Reveal from "../ui/Reveal";
import Icon from "../ui/Icon";
import "./ClosingBand.css";

export default function ClosingBand(){
  return (
    <section id="contact" className="fms-closing-band" aria-labelledby="fms-closing-title">
      <div className="fms-container">
        <Reveal className="fms-closing-band__content">
          <span className="fms-mono fms-closing-band__eyebrow">06 / JOIN THE PROGRAMME</span>
          <h2 id="fms-closing-title" className="fms-display">YOUR SEAT<br/><span>IS WAITING.</span></h2>
          <p>Browse the published programme, then create a participant account to register when an event window opens.</p>
          <div className="fms-closing-band__actions">
            <Button as={Link} to="/register" variant="primary" size="lg" iconAfter="arrow-up-right">Create account</Button>
            <Button as={Link} to="/login" variant="outline" size="lg">Log in</Button>
          </div>
          <div className="fms-closing-band__notice"><Icon name="clock" size={16}/><span className="fms-mono">ALL TIMES IN PAKISTAN STANDARD TIME / UTC+05:00</span></div>
        </Reveal>
        <div className="fms-closing-band__ribbon" aria-hidden="true"><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/></div>
      </div>
    </section>
  );
}