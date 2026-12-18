import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import "./PublicLayout.css";

const dashboardPaths={participant:"/participant/dashboard",organizer:"/organizer/dashboard",admin:"/admin/dashboard",judge:"/judge"};
const navItems=[
  {label:"Home",id:"home"},
  {label:"How It Works",id:"how-it-works"},
  {label:"Features",id:"features"},
  {label:"Events",to:"/events"},
  {label:"Schedule",id:"schedule"},
  {label:"Contact",id:"contact"}
];

function LivePktClock(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),30000);return ()=>window.clearInterval(timer);},[]);
  const value=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",weekday:"short",day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(now);
  return <span className="fms-live-clock fms-mono"><i aria-hidden="true"/>{value} PKT</span>;
}

export default function PublicLayout({children}){
  const {user,logout}=useAuth();
  const location=useLocation();
  const navigate=useNavigate();
  const [scrolled,setScrolled]=useState(false);
  const [drawerOpen,setDrawerOpen]=useState(false);
  const [accountOpen,setAccountOpen]=useState(false);
  const drawerRef=useRef(null);
  const menuButtonRef=useRef(null);
  const [activeSection,setActiveSection]=useState("home");

  useEffect(()=>{
    const handleScroll=()=>setScrolled(window.scrollY>24);
    handleScroll();
    window.addEventListener("scroll",handleScroll,{passive:true});
    return ()=>window.removeEventListener("scroll",handleScroll);
  },[]);

  useEffect(()=>{setDrawerOpen(false);setAccountOpen(false);},[location.pathname]);

  useEffect(()=>{
    if(!drawerOpen)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const focusable=()=>drawerRef.current?.querySelectorAll('a[href],button:not([disabled])')||[];
    focusable()[0]?.focus();
    function handleKeys(event){
      if(event.key==="Escape"){event.preventDefault();setDrawerOpen(false);menuButtonRef.current?.focus();return;}
      if(event.key!=="Tab")return;
      const items=[...focusable()];
      if(!items.length)return;
      if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items[items.length-1].focus();}
      if(!event.shiftKey&&document.activeElement===items[items.length-1]){event.preventDefault();items[0].focus();}
    }
    document.addEventListener("keydown",handleKeys);
    return ()=>{document.body.style.overflow=previous;document.removeEventListener("keydown",handleKeys);};
  },[drawerOpen]);

  useEffect(()=>{
    if(location.pathname!=="/"&&location.pathname!=="/welcome")return;
    const nodes=["home","how-it-works","features","events","schedule","judges","contact"].map(id=>document.getElementById(id)).filter(Boolean);
    if(!nodes.length)return;
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
      if(visible)setActiveSection(visible.target.id);
    },{rootMargin:"-25% 0px -60% 0px",threshold:[0,.1,.25,.5]});
    nodes.forEach(node=>observer.observe(node));
    return ()=>observer.disconnect();
  },[location.pathname]);

  const handleLogout=useCallback(async()=>{try{await logout();}finally{setAccountOpen(false);navigate("/",{replace:true});}},[logout,navigate]);
  const closeDrawer=()=>setDrawerOpen(false);
  const anchorTo=(id)=>location.pathname==="/"||location.pathname==="/welcome"?`#${id}`:`/#${id}`;
  const isHome=location.pathname==="/"||location.pathname==="/welcome";

  return (
    <div className="fms-public-shell">
      <a className="fms-skip-link" href="#fms-main-content">Skip to content</a>
      <header className={`fms-public-header ${scrolled?"is-scrolled":""}`}>
        <div className="fms-public-header__inner">
          <Link to="/" className="fms-public-header__brand" aria-label="Festival home"><Logo/></Link>
          <nav className="fms-pill-nav" aria-label="Main navigation">
            {navItems.map(item=>item.to
              ?<Link key={item.label} to={item.to} className={location.pathname===item.to?"is-active":""}>{item.label}</Link>
              :<Link key={item.label} to={anchorTo(item.id)} className={isHome&&activeSection===item.id?"is-active":""}>{item.label}</Link>
            )}
          </nav>
          <div className="fms-public-header__actions">
            {user?<>
              <Button as={Link} to={dashboardPaths[user.role]||"/"} variant="outline" size="sm">Dashboard</Button>
              <div className="fms-account-menu">
                <button className="fms-avatar-button" type="button" aria-expanded={accountOpen} aria-label="Open account menu" onClick={()=>setAccountOpen(value=>!value)}>{(user.name||user.email||"U").trim().charAt(0).toUpperCase()}</button>
                {accountOpen&&<div className="fms-account-menu__panel"><strong>{user.name||"Festival account"}</strong><span>{user.role||"Account"}</span><button type="button" onClick={handleLogout}><Icon name="logout" size={15}/>Log out</button></div>}
              </div>
            </>:<>
              <Button as={Link} to="/login" variant="outline" size="sm">Login</Button>
              <Button as={Link} to="/register" variant="primary" size="sm">Register</Button>
            </>}
          </div>
          <button ref={menuButtonRef} className="fms-menu-toggle" type="button" aria-label={drawerOpen?"Close navigation":"Open navigation"} aria-expanded={drawerOpen} aria-controls="fms-mobile-drawer" onClick={()=>setDrawerOpen(value=>!value)}><Icon name={drawerOpen?"close":"menu"} size={22}/></button>
        </div>
      </header>
      {drawerOpen&&<div className="fms-drawer-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget){closeDrawer();menuButtonRef.current?.focus();}}}>
        <aside id="fms-mobile-drawer" className="fms-mobile-drawer" ref={drawerRef} aria-label="Mobile navigation">
          <div className="fms-mobile-drawer__top"><Logo/><button type="button" aria-label="Close navigation" onClick={closeDrawer}><Icon name="close"/></button></div>
          <nav>{navItems.map((item,index)=>item.to
            ?<Link key={item.label} to={item.to} onClick={closeDrawer} style={{"--fms-drawer-index":index}}>{item.label}<Icon name="arrow-up-right" size={16}/></Link>
            :<Link key={item.label} to={anchorTo(item.id)} onClick={closeDrawer} style={{"--fms-drawer-index":index}}>{item.label}<Icon name="arrow-up-right" size={16}/></Link>
          )}</nav>
          <div className="fms-mobile-drawer__actions">
            {user?<><Button as={Link} to={dashboardPaths[user.role]||"/"} variant="secondary" onClick={closeDrawer}>Dashboard</Button><Button variant="outline" onClick={handleLogout}>Log out</Button></>:<><Button as={Link} to="/login" variant="outline" onClick={closeDrawer}>Login</Button><Button as={Link} to="/register" variant="primary" onClick={closeDrawer}>Register</Button></>}
          </div>
        </aside>
      </div>}
      <main id="fms-main-content" className="fms-public-main">{children}</main>
      <footer className="fms-public-footer">
        <div className="fms-container">
          <div className="fms-public-footer__main">
            <div className="fms-public-footer__brand"><Logo variant="oat"/><p>The P27 university festival programme, from event discovery to role-specific operations.</p><LivePktClock/></div>
            <div className="fms-public-footer__column"><strong>Explore</strong><Link to="/#home">Home</Link><Link to="/#how-it-works">How It Works</Link><Link to="/#features">Features</Link><Link to="/events">Events</Link><Link to="/#schedule">Schedule</Link></div>
            <div className="fms-public-footer__column"><strong>Account</strong><Link to="/login">Login</Link><Link to="/register">Register</Link></div>
            <div className="fms-public-footer__column"><strong>Roles</strong><Link to="/login?role=participant">Participant</Link><Link to="/login?role=organizer">Organizer</Link><Link to="/login?role=admin">Admin</Link><Link to="/login?role=judge">Judge</Link></div>
          </div>
          <div className="fms-footer-ribbon" aria-hidden="true"><span/><span/><span/><span/><span/><span/><span/><span/><span/></div>
          <div className="fms-public-footer__bottom"><span>© {new Date().getFullYear()} Festival Management System · P27</span><a href="https://github.com/haseebsoul" target="_blank" rel="noopener noreferrer"><Icon name="github" size={16}/>Designed and built by M. Haseeb Khan</a><span>Asia/Karachi · UTC+05:00</span></div>
        </div>
      </footer>
    </div>
  );
}