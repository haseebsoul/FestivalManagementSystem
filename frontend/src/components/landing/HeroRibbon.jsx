import { useState } from "react";
import ribbonPoster from "../../assets/festival/hero-ribbon.jpg";
import ribbonFallback from "../../assets/festival/hero-ribbon.svg";
import "./HeroRibbon.css";

export default function HeroRibbon(){
  const [failed,setFailed]=useState(false);
  function pointerMove(event){
    const bounds=event.currentTarget.getBoundingClientRect();
    const x=(event.clientX-bounds.left)/bounds.width-.5;
    const y=(event.clientY-bounds.top)/bounds.height-.5;
    event.currentTarget.style.setProperty("--ribbon-x",`${x*9}deg`);
    event.currentTarget.style.setProperty("--ribbon-y",`${y*-6}deg`);
    event.currentTarget.style.setProperty("--ribbon-shift",`${x*9}px`);
  }
  function pointerLeave(event){
    event.currentTarget.style.setProperty("--ribbon-x","0deg");
    event.currentTarget.style.setProperty("--ribbon-y","0deg");
    event.currentTarget.style.setProperty("--ribbon-shift","0px");
  }
  return (
    <div className="fms-hero-ribbon" onPointerMove={pointerMove} onPointerLeave={pointerLeave}>
      <div className="fms-hero-ribbon__glow" aria-hidden="true"/>
      <img
        src={failed?ribbonFallback:ribbonPoster}
        onError={()=>setFailed(true)}
        className="fms-hero-ribbon__poster"
        alt="A continuous deep emerald ribbon folds into a rising sequence of arches, lit by coral highlights"
        width="1500"
        height="844"
        fetchPriority="high"
      />
      <span className="fms-hero-ribbon__caption fms-mono">ONE MATERIAL / MANY MOVEMENTS</span>
    </div>
  );
}