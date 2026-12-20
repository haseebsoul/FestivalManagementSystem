import Icon from "../ui/Icon";
import Reveal from "../ui/Reveal";
import Marquee from "../ui/Marquee";
import { SectionHeader } from "../ui/DataPrimitives";
import "./FeaturesBand.css";

const features = [
  { title: "Find the right event", text: "Search the published programme. Filter by Workshop or Competition, registration state and fee order.", icon: "search", visual: "search" },
  { title: "Register in the right window", text: "Participant registration is checked against the festival clock by the server. Closed windows stay closed.", icon: "check", visual: "register" },
  { title: "Know what the data covers", text: "Your registrations are visible with their windows, and scheduling checks stop venue, participant and judge timetable conflicts.", icon: "calendar", visual: "schedule" },
  { title: "Control overlapping workshops", text: "An organizer may publish no more than two overlapping Workshop windows at a time.", icon: "clock", visual: "overlap" },
  { title: "Keep festival dates governed", text: "Administrators configure the festival. Dates become permanently locked after the first event is published.", icon: "lock", visual: "lock" },
  { title: "Use one time standard", text: "Event windows and the festival clock are displayed in Pakistan Standard Time, UTC+05:00.", icon: "chart", visual: "time" }
];

const programme = ["Workshops", "Competitions", "Published events", "Registration windows", "Festival clock"];
const workspaces = ["Event discovery", "Participant registration", "Event drafts", "Festival configuration", "Judge identity"];

function FeatureVisual({ type }) {
  if (type === "search") return <div className="fms-feature-visual fms-feature-visual--search"><span/><span/><span/></div>;
  if (type === "register") return <div className="fms-feature-visual fms-feature-visual--register"><i/><b>Registration window</b><em/></div>;
  if (type === "schedule") return <div className="fms-feature-visual fms-feature-visual--schedule"><i/><i/><span>SESSION DATA NOT PROVIDED</span></div>;
  if (type === "overlap") return <div className="fms-feature-visual fms-feature-visual--overlap"><i/><i/><i/></div>;
  if (type === "lock") return <div className="fms-feature-visual fms-feature-visual--lock"><i/><span/></div>;
  return <div className="fms-feature-visual fms-feature-visual--time"><i/><b/></div>;
}

export default function FeaturesBand() {
  return (
    <section id="features" className="fms-features-band" aria-labelledby="fms-features-title">
      <div className="fms-container">
        <Reveal className="fms-features-band__heading">
          <SectionHeader eyebrow="02 / FEATURES" title="BUILT FOR THE WHOLE FESTIVAL." description="The working parts of the P27 programme, connected by real event data and the rules that govern it."/>
        </Reveal>
        <div className="fms-feature-grid">
          {features.map((feature, index) => (
            <Reveal key={feature.title} delay={index * 55} className={"fms-feature-tile fms-feature-tile--" + (index + 1)}>
              <div className="fms-feature-tile__top"><Icon name={feature.icon} size={22}/><span className="fms-mono">0{index + 1}</span></div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
              <FeatureVisual type={feature.visual}/>
            </Reveal>
          ))}
        </div>
        <div className="fms-feature-marquees">
          <div className="fms-feature-marquees__label fms-mono">PROGRAMME</div>
          <Marquee items={programme} label="Festival programme elements"/>
          <div className="fms-feature-marquees__label fms-mono">WORKSPACES</div>
          <Marquee items={workspaces} label="Festival workspace capabilities" reverse/>
        </div>
      </div>
    </section>
  );
}
