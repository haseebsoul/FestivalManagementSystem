import { Link } from "react-router";
import { BellSimple, ClockCounterClockwise, EnvelopeSimple, UsersThree } from "@phosphor-icons/react";
import Icon from "../ui/Icon";
import "./ParticipantNavigation.css";

const TASK2_ICONS = {
  teams: UsersThree,
  invitations: EnvelopeSimple,
  history: ClockCounterClockwise,
  notifications: BellSimple
};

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
        const TaskIcon = TASK2_ICONS[item.phosphor];
        return (
          <Link
            key={item.label}
            to={item.to}
            className={active ? "is-active" : ""}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            style={{ "--fms-item-index": index }}
          >
            {TaskIcon ? <TaskIcon size={18} weight="duotone" aria-hidden="true"/> : <Icon name={item.icon} size={18}/>}
            <span>{item.label}</span>
            {item.badge > 0 && <span className="fms-participant-nav-badge" aria-label={item.badge + " unread notifications"}>{item.badge > 99 ? "99+" : item.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
