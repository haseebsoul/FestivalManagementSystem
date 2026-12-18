import "./Marquee.css";

export default function Marquee({ items = [], label = "Festival topics", reverse = false }) {
  const loop = [...items, ...items];
  return (
    <div className={"fms-marquee " + (reverse ? "fms-marquee--reverse" : "")} role="group" aria-label={label} tabIndex="0">
      <div className="fms-marquee__track">
        {loop.map((item, index) => (
          <span className="fms-marquee__item" key={String(item) + "-" + index} aria-hidden={index >= items.length ? "true" : undefined}>
            <i aria-hidden="true"/>{item}
          </span>
        ))}
      </div>
      <span className="fms-sr-only">{items.join(", ")}</span>
    </div>
  );
}
