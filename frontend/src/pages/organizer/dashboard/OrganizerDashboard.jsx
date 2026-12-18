import { useCallback,useEffect,useMemo,useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import { PktTime,Skeleton,StateBanner,StatBlock,StatusBadge,WarningCallout } from "../../../components/ui/DataPrimitives";
import "./OrganizerDashboard.css";

function offlineError(error){return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;}
export default function OrganizerDashboard(){
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[offline,setOffline]=useState(false);
  const load=useCallback(async(signal)=>{
    setLoading(true);setError("");setOffline(false);
    try{setData(unwrap(await apiRequest("/organizer/dashboard",{signal}))||null);}
    catch(err){if(err.name==="AbortError")return;setError(err.message||"Organizer activity could not be loaded.");setOffline(offlineError(err));}
    finally{if(!signal?.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{const controller=new AbortController();load(controller.signal);return()=>controller.abort();},[load]);
  const events=Array.isArray(data?.events)?data.events:[];
  const registrations=useMemo(()=>events.reduce((sum,event)=>sum+Number(event.registrationCount||0),0),[events]);
  const openWorkshops=events.filter(event=>event.format==="Workshop"&&event.publicationStatus==="Published"&&event.state==="Open").length;
  const openWindows=events.filter(event=>event.publicationStatus==="Published"&&event.state==="Open").length;
  const upcoming=events.filter(event=>event.publicationStatus==="Published"&&event.state==="Upcoming");
  const atLimit=openWorkshops>=2;
  return <DashboardLayout><div className="fms-organizer-dashboard">
    <header className="fms-workspace-heading"><span className="fms-mono">ORGANIZER / OPERATIONS</span><h1>Your event portfolio.</h1><p>Track your event records, live registration windows and the Workshop overlap policy.</p></header>
    {loading&&<div className="fms-organizer-loading" aria-label="Loading organizer dashboard"><Skeleton width="35%" height={12}/><Skeleton width="100%" height={70}/><Skeleton width="100%" height={220}/></div>}
    {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Organizer data is unavailable" onRetry={()=>load()}>{error}</StateBanner>}
    {!loading&&data&&<>
      <section className="fms-organizer-kpis" aria-label="Organizer metrics">
        <StatBlock label="Events" value={events.length}/><StatBlock label="Open registration windows" value={openWindows}/><StatBlock label="Registrations" value={registrations}/>
      </section>
      <section className={"fms-workshop-meter"+(atLimit?" is-limit":"")} aria-labelledby="fms-workshop-meter-title">
        <div className="fms-workshop-meter__heading"><div><span className="fms-mono">WORKSHOP POLICY</span><h2 id="fms-workshop-meter-title">Overlapping open windows.</h2></div><strong className={"fms-mono"+(atLimit?" is-limit":"")}>{openWorkshops}<small> / 2</small></strong></div>
        <div className="fms-workshop-meter__segments" role="img" aria-label={openWorkshops+" published Workshop windows are currently open; the policy threshold is two"}><span className={openWorkshops>=1?"is-filled":""}/><span className={openWorkshops>=2?"is-filled":""}/></div>
        <p>Current count of published Workshops in the Open state, according to the server.</p>
        {atLimit&&<WarningCallout title="Two workshop windows are currently open">A new Workshop publication is checked against existing published window overlap. The server will reject a third overlapping window.</WarningCallout>}
      </section>
      <section className="fms-organizer-upcoming" aria-labelledby="fms-organizer-upcoming-title">
        <div className="fms-workspace-section-heading"><div><span className="fms-mono">NEXT WINDOWS</span><h2 id="fms-organizer-upcoming-title">Upcoming registrations.</h2></div><Button as={Link} to="/organizer/events" variant="outline" size="sm" iconAfter="arrow-up-right">Manage events</Button></div>
        {upcoming.length===0&&<StateBanner type="empty" title="No upcoming registration windows">Published events with future opening times will appear here.</StateBanner>}
        {upcoming.length>0&&<div className="fms-organizer-window-list">{upcoming.slice(0,6).map(event=><article key={event.id||event._id||event.code}><div><span className="fms-mono">{event.code}</span><strong>{event.title}</strong><small>{event.format} · {Number(event.registrationCount||0)} registrations</small></div><div><span className="fms-mono">REGISTRATION WINDOW</span><PktTime start={event.openingAt} end={event.closingAt}/></div><StatusBadge status={event.state}/></article>)}</div>}
      </section>
    </>}
  </div></DashboardLayout>;
}