import mark from "../../assets/brand/logo-mark.svg";
import "./Logo.css";

export default function Logo({variant="default",compact=false,className=""}){
  return (
    <span className={`fms-logo fms-logo--${variant} ${compact?"fms-logo--compact":""} ${className}`.trim()}>
      <img src={mark} alt="" width="38" height="38"/>
      {!compact&&<span className="fms-logo__word">Festival<span>.</span></span>}
    </span>
  );
}