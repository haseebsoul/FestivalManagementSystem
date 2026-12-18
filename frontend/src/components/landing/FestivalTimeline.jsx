import "./FestivalTimeline.css";

const DAYS = [
  { title: "Opening & orientation", note: "Welcome and festival briefing" },
  { title: "Workshops & learning", note: "Hands-on technical sessions" },
  { title: "Competitions", note: "Build, solve, and compete" },
  { title: "Demos & judging", note: "Present work and evaluate entries" },
  { title: "Closing & recognition", note: "Festival close and acknowledgements" }
];

function dateForDay(firstDate, offset) {
  if (!firstDate) return "DATE PENDING";

  const value = String(firstDate).slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return "DATE PENDING";

  const date = new Date(Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + offset,
    7
  ));

  return new Intl.DateTimeFormat("en-PK", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Karachi"
  }).format(date).toUpperCase();
}

export default function FestivalTimeline({ home, loading }) {
  const firstDate = home?.firstFestivalDate;

  return (
    <section className="p27-timeline" id="schedule">
      <div className="p27-timeline__heading">
        <div>
          <span className="p27-timeline__eyebrow">FESTIVAL RUN / P27</span>
          <h2>Five days of ideas in motion.</h2>
        </div>
        <p>
          {loading
            ? "Loading festival dates…"
            : firstDate
              ? `Programme begins ${dateForDay(firstDate, 0)} · Pakistan Standard Time`
              : "Festival dates will appear after the administrator configures the programme."}
        </p>
      </div>

      <div className="p27-timeline__viewport" tabIndex="0" aria-label="Festival schedule timeline">
        <ol className="p27-timeline__track">
          {DAYS.map((day, index) => (
            <li className="p27-timeline__day" key={day.title}>
              <div className="p27-timeline__day-top">
                <span>DAY 0{index + 1}</span>
                <time>{dateForDay(firstDate, index)}</time>
              </div>
              <span className="p27-timeline__node" aria-hidden="true" />
              <h3>{day.title}</h3>
              <p>{day.note}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="p27-timeline__footer">
        <span>PROGRAMME DETAILS ARE SUBJECT TO PUBLISHED EVENT WINDOWS</span>
        <span>TIMEZONE / ASIA-KARACHI</span>
      </div>
    </section>
  );
}
