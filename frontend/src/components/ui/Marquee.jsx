import "./Marquee.css";

export default function Marquee({items=[],label="Festival topics",reverse=false}){
  const loop=[...items,...items];
  return <div className={`fms-marquee ${reverse?"fms-marquee--reverse":""}`} aria-label={label}>
    <div className="fms-marquee__track">
      {loop.map((item,index)=><span className="fms-marquee__item" key={`${item}-${index}`} aria-hidden={index>=items.length}>
        <i aria-hidden="true"/>{item}
      </span>)}
    </div>
    <span className="fms-sr-only">{items.join(", ")}</span>
  </div>;
}