import { useEffect, useState } from "react";
import { Link } from "react-router";
import Button from "../ui/Button";
import HeroRibbon from "./HeroRibbon";
import "./HeroSection.css";

function PktTicker(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{
    const interval=window.setInterval(()=>setNow(new Date()),1000);
    return ()=>window.clearInterval(interval);
  },[]);
  const time=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",weekday:"short",day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(now);
  return <div className="fms-hero-ticker fms-mono"><i aria-hidden="true"/><span>LIVE FESTIVAL TIME</span><time>{time} PKT</time></div>;
}

export default function HeroSection(){
  return (
    <section id="home" className="fms-hero-band" aria-labelledby="fms-hero-title">
      <div className="fms-hero-band__inner fms-container">
        <div className="fms-hero-band__copy">
          <p className="fms-hero-band__eyebrow fms-mono">P27 / UNIVERSITY TECHNOLOGY FESTIVAL</p>
          <h1 id="fms-hero-title" className="fms-display">
            <span>ONE FESTIVAL.</span>
            <span>EVERY EVENT.</span>
            <span>EVERY ROLE.</span>
            <span className="fms-hero-band__accent">CONNECTED.</span>
          </h1>
          <p className="fms-hero-band__summary">Plan, register, run and judge every session of the festival from one connected platform. Every time shown in Pakistan Standard Time.</p>
          <div className="fms-hero-band__actions">
            <Button as={Link} to="/events" variant="primary" size="lg" iconAfter="arrow-up-right">Explore events</Button>
            <Button as={Link} to="/#how-it-works" variant="outline" size="lg">How it works</Button>
          </div>
          <PktTicker/>
        </div>
        <div className="fms-hero-band__visual"><HeroRibbon/></div>
      </div>
      <div className="fms-hero-band__bottom fms-container"><span className="fms-mono">A SHARED FESTIVAL / FOUR ROLES</span><span className="fms-mono">SCROLL TO EXPLORE <b aria-hidden="true">↓</b></span></div>
    </section>
  );
}