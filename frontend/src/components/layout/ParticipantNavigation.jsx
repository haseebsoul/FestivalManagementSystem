import { Link } from "react-router";
import Icon from "../ui/Icon";
import "./ParticipantNavigation.css";

function isItemActive(item, location, items) {
  const [path, query] = item.to.split("?");
  if (path !== location.pathname) return false;
  if (query) return new URLSearchParams(location.search).toString() === query;
  return !location.search || !items.some((other) => other.to.startsWith(path + "?"));
}

export default function ParticipantNavigation({
  items = [],
  location,
  activeIndex = 0,
  onNavigate
}) {
  return (
    <nav
      className="fms-dashboard-nav fms-participant-navigation"
      aria-label="Participant workspace sections"
      style={{ "--fms-active-index": activeIndex }}
    >
      <span className="fms-dashboard-nav__label fms-mono">WORKSPACE</span>
      <span className="fms-dashboard-nav__active-pill" aria-hidden="true" />
      {items.map((item, index) => {
        const active = location ? isItemActive(item, location, items) : index === activeIndex;
        return (
          <Link
            key={item.label}
            to={item.to}
            className={active ? "is-active" : ""}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            style={{ "--fms-item-index": index }}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
