import "./TrackMarquee.css";

const TRACKS = ["AI / ML", "Cybersecurity", "Full-Stack", "Robotics", "Cloud", "Data Science"];
const FORMATS = ["Hackathons", "Workshops", "Code Sprints", "Live Judging", "Keynotes", "Demos"];

function MarqueeRow({ items, label, reverse = false }) {
  const loop = [...items, ...items];

  return (
    <div className={`p27-marquee__row ${reverse ? "is-reverse" : ""}`}>
      <span className="p27-marquee__label">{label}</span>
      <div className="p27-marquee__window">
        <div className="p27-marquee__track">
          {loop.map((item, index) => (
            <span
              className="p27-marquee__item"
              key={`${item}-${index}`}
              aria-hidden={index >= items.length}
            >
              {item}
              <i aria-hidden="true">✳</i>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function TrackMarquee() {
  return (
    <section className="p27-marquee" id="tracks" aria-label="Festival tracks and formats">
      <div className="p27-marquee__intro">
        <span>THE PROGRAMME</span>
        <p>Technical tracks meet practical formats.</p>
      </div>
      <MarqueeRow items={TRACKS} label="TRACKS" />
      <MarqueeRow items={FORMATS} label="FORMATS" reverse />
    </section>
  );
}
