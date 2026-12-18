import Logo from "./Logo";
import HeroRibbon from "../landing/HeroRibbon";
import "./AuthFrame.css";

export default function AuthFrame({children,mode="login"}){
  return (
    <div className="fms-auth-shell">
      <a className="fms-auth-skip" href="#fms-auth-main">Skip to form</a>
      <header className="fms-auth-mobile-brand">
        <Logo variant="oat"/>
        <span className="fms-mono">P27 / FESTIVAL PORTAL</span>
      </header>
      <div className={"fms-auth-layout fms-auth-layout--"+mode}>
        <aside className="fms-auth-brand-panel">
          <Logo variant="oat"/>
          <div className="fms-auth-brand-panel__art"><HeroRibbon/></div>
          <div className="fms-auth-brand-panel__copy">
            <span className="fms-mono">P27 / ONE FESTIVAL</span>
            <h2>Four roles.<br/>One programme.</h2>
            <p>Event discovery, registration windows and role-specific festival workspaces in one place.</p>
          </div>
          <span className="fms-auth-brand-panel__index fms-mono">FESTIVAL MANAGEMENT SYSTEM / 2027</span>
        </aside>
        <main id="fms-auth-main" className="fms-auth-main">
          <div className="fms-auth-main__inner">{children}</div>
        </main>
      </div>
    </div>
  );
}