import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import Logo from "../../components/ui/Logo";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import ParticipantNavigation from "../../components/layout/ParticipantNavigation";
import { getParticipantNotifications, unwrapTask2 } from "../../services/task2Api";
import "./DashboardLayout.css";

const NAVIGATION={
  participant:[
    {label:"Dashboard",to:"/participant/dashboard",icon:"home"},
    {label:"Profile",to:"/participant/profile",icon:"user"},
    {label:"Teams",to:"/participant/teams",phosphor:"teams"},
    {label:"Invitations",to:"/participant/invitations",phosphor:"invitations"},
    {label:"Entry history",to:"/participant/history",phosphor:"history"},
    {label:"Notifications",to:"/participant/notifications",phosphor:"notifications",badgeKey:"unread"}
  ],
  organizer:[
    {label:"Dashboard",to:"/organizer/dashboard",icon:"home"},
    {label:"Manage Events",to:"/organizer/events",icon:"calendarDays"},
    {label:"New Event",to:"/organizer/events?new=1",icon:"plus"},
    {label:"Program schedule",to:"/organizer/program",icon:"clock"},
    {label:"Judge assignments",to:"/organizer/judges",icon:"scale"},
    {label:"Results & publish",to:"/organizer/results",icon:"trophy"}
  ],
  admin:[
    {label:"Dashboard",to:"/admin/dashboard",icon:"home"},
    {label:"Users",to:"/admin/users",icon:"users"},
    {label:"Festival",to:"/admin/festival",icon:"sun"},
    {label:"Venues",to:"/admin/venues",icon:"building"},
    {label:"Payments",to:"/admin/payments",icon:"creditCard"},
    {label:"Refunds",to:"/admin/refunds",icon:"wallet"},
    {label:"Judge assignments",to:"/admin/judges",icon:"gavel"},
    {label:"Cancellations",to:"/admin/cancellations",icon:"calendarX"},
    {label:"Appeals",to:"/admin/appeals",icon:"scale"},
    {label:"Reports",to:"/admin/reports",icon:"trendingUp"},
    {label:"Attendance",to:"/admin/attendance",icon:"clipboard"},
    {label:"Withdrawals",to:"/admin/withdrawals",icon:"ban"},
    {label:"Audit log",to:"/admin/audit",icon:"fileText"}
  ],
  judge:[
    {label:"Judge Workspace",to:"/judge",icon:"award"}
  ]
};
const ROLE_LABELS={participant:"Participant",organizer:"Organizer",admin:"Administrator",judge:"Judge"};
const PAGE_TITLES={
  "/participant/dashboard":"Dashboard",
  "/participant/profile":"My profile",
  "/participant/teams":"Competition teams",
  "/participant/invitations":"Invitations",
  "/participant/history":"Entry history",
  "/participant/notifications":"Notifications",
  "/organizer/dashboard":"Dashboard",
  "/organizer/events":"Manage events",
  "/organizer/program":"Program schedule",
  "/organizer/judges":"Judge assignments",
  "/organizer/results":"Results & publish",
  "/admin/dashboard":"Dashboard",
  "/admin/users":"User directory",
  "/admin/festival":"Festival settings",
  "/admin/venues":"Venue management",
  "/admin/payments":"Payment verification",
  "/admin/refunds":"Refund installments",
  "/admin/judges":"Judge assignments",
  "/admin/cancellations":"Event cancellations",
  "/admin/appeals":"Appeals review",
  "/admin/reports":"Festival reports",
  "/admin/attendance":"Attendance operations",
  "/admin/withdrawals":"Entry withdrawals",
  "/admin/audit":"Audit log",
  "/judge":"Judge workspace"
};

function formatClock(date){
  return new Intl.DateTimeFormat("en-GB",{
    timeZone:"Asia/Karachi",
    weekday:"short",
    day:"2-digit",
    month:"short",
    hour:"2-digit",
    minute:"2-digit",
    second:"2-digit",
    hourCycle:"h23"
  }).format(date);
}

export default function DashboardLayout({children}){
  const {user,logout}=useAuth();
  const navigate=useNavigate();
  const location=useLocation();
  const [drawerOpen,setDrawerOpen]=useState(false);
  const [now,setNow]=useState(()=>new Date());
  const [unreadCount,setUnreadCount]=useState(null);
  const sidebarRef=useRef(null);
  const menuButtonRef=useRef(null);

  const role=String(user?.role||"").toLowerCase();
  const navigation=(NAVIGATION[role]||[]).map(item =>
    item.badgeKey==="unread" ? {...item,badge:unreadCount} : item
  );
  const pageTitle=useMemo(()=>{
    if(location.pathname==="/organizer/events"&&new URLSearchParams(location.search).get("new")==="1")return "Create new event";
    if(/^\/organizer\/events\/[^/]+\/entries$/.test(location.pathname))return "Event entries & attendance";
    return PAGE_TITLES[location.pathname]||"Festival workspace";
  },[location.pathname,location.search]);

  const activeIndex=Math.max(0,navigation.findIndex(item=>{
    const [path,query]=item.to.split("?");
    if(path!==location.pathname)return false;
    if(query)return new URLSearchParams(location.search).toString()===query;
    return !navigation.some(other=>other.to.startsWith(path+"?"))||!location.search;
  }));

  useEffect(()=>{
    const interval=window.setInterval(()=>setNow(new Date()),1000);
    return ()=>window.clearInterval(interval);
  },[]);

  const refreshUnreadCount=useCallback(async()=>{
    if(role!=="participant"){setUnreadCount(null);return;}
    try{
      const response=await getParticipantNotifications({page:1,limit:1});
      const data=unwrapTask2(response);
      setUnreadCount(Number.isFinite(Number(data?.unreadCount))?Number(data.unreadCount):null);
    }catch{setUnreadCount(null);}
  },[role]);

  useEffect(()=>{refreshUnreadCount();},[refreshUnreadCount,location.pathname,location.search]);

  useEffect(()=>{
    window.addEventListener("task2:notifications-updated",refreshUnreadCount);
    return ()=>window.removeEventListener("task2:notifications-updated",refreshUnreadCount);
  },[refreshUnreadCount]);

  useEffect(()=>{setDrawerOpen(false);},[location.pathname,location.search]);

  useEffect(()=>{
    if(!drawerOpen)return;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const getFocusable=()=>sidebarRef.current?.querySelectorAll('a[href],button:not([disabled])')||[];
    getFocusable()[0]?.focus();
    function onKeyDown(event){
      if(event.key==="Escape"){
        event.preventDefault();
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if(event.key!=="Tab")return;
      const elements=[...getFocusable()];
      if(!elements.length)return;
      if(event.shiftKey&&document.activeElement===elements[0]){
        event.preventDefault();
        elements[elements.length-1].focus();
      }else if(!event.shiftKey&&document.activeElement===elements[elements.length-1]){
        event.preventDefault();
        elements[0].focus();
      }
    }
    document.addEventListener("keydown",onKeyDown);
    return ()=>{
      document.body.style.overflow=previousOverflow;
      document.removeEventListener("keydown",onKeyDown);
    };
  },[drawerOpen]);

  async function handleLogout(){
    try{await logout();}
    finally{setDrawerOpen(false);navigate("/login",{replace:true});}
  }

  return (
    <div className="fms-dashboard-shell">
      <a className="fms-dashboard-skip" href="#fms-dashboard-main">Skip to workspace content</a>
      {drawerOpen&&<button className="fms-dashboard-backdrop" type="button" aria-label="Close workspace navigation" onClick={()=>setDrawerOpen(false)}/>}
      <aside ref={sidebarRef} id="fms-dashboard-sidebar" className={"fms-dashboard-sidebar"+(drawerOpen?" is-open":"")} aria-label="Workspace navigation">
        <div className="fms-dashboard-sidebar__brand">
          <Link to="/" aria-label="Festival home"><Logo variant="oat"/></Link>
          <span className="fms-dashboard-role fms-mono">{ROLE_LABELS[role]||"Festival account"}</span>
        </div>

        {role==="participant" ? (
          <ParticipantNavigation
            items={navigation}
            location={location}
            activeIndex={activeIndex}
            onNavigate={()=>setDrawerOpen(false)}
          />
        ) : (
          <nav className="fms-dashboard-nav" aria-label="Workspace sections" style={{"--fms-active-index":activeIndex}}>
            <span className="fms-dashboard-nav__label fms-mono">WORKSPACE</span>
            <span className="fms-dashboard-nav__active-pill" aria-hidden="true"/>
            {navigation.map((item,index)=>{
              const [path,query]=item.to.split("?");
              const active=location.pathname===path&&(query?new URLSearchParams(location.search).toString()===query:!location.search||!navigation.some(other=>other.to.startsWith(path+"?")));
              return <Link
                key={item.label}
                to={item.to}
                className={active?"is-active":""}
                aria-current={active?"page":undefined}
                onClick={()=>setDrawerOpen(false)}
                style={{"--fms-item-index":index}}
              >
                <Icon name={item.icon} size={18}/>
                <span>{item.label}</span>
              </Link>;
            })}
          </nav>
        )}

        <div className="fms-dashboard-sidebar__account">
          <span className="fms-dashboard-sidebar__account-eyebrow fms-mono">SIGNED IN AS</span>
          <strong>{user?.name||"Festival account"}</strong>
          <small>{user?.email||""}</small>
          <Button variant="ghost" block icon="logout" onClick={handleLogout}>Log out</Button>
        </div>
      </aside>

      <div className="fms-dashboard-main">
        <header className="fms-dashboard-topbar">
          <div className="fms-dashboard-topbar__left">
            <button ref={menuButtonRef} className="fms-dashboard-menu" type="button" aria-label="Open workspace navigation" aria-expanded={drawerOpen} aria-controls="fms-dashboard-sidebar" onClick={()=>setDrawerOpen(true)}>
              <Icon name="menu" size={20}/>
            </button>
            <div className="fms-dashboard-breadcrumb">
              <span className="fms-mono">P27 / {ROLE_LABELS[role]||"WORKSPACE"}</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>
          <div className="fms-dashboard-topbar__right">
            <time className="fms-dashboard-clock fms-mono" dateTime={now.toISOString()}><i aria-hidden="true"/>{formatClock(now)} PKT</time>
            <span className="fms-dashboard-topbar__role">{ROLE_LABELS[role]||"Account"}</span>
            <Button variant="outline" size="sm" icon="logout" onClick={handleLogout}>Log out</Button>
          </div>
        </header>
        <main id="fms-dashboard-main" className="fms-dashboard-content">
          <div className="fms-dashboard-content__inner">{children}</div>
        </main>
      </div>
    </div>
  );
}
