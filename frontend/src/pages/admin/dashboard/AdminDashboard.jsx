import { useCallback,useEffect,useState } from "react";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Icon from "../../../components/ui/Icon";
import { PktTime,Skeleton,StateBanner,StatBlock,StatusBadge } from "../../../components/ui/DataPrimitives";
import "./AdminDashboard.css";

function offlineError(error){return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;}
const ROLES=[["Participants","participant"],["Organizers","organizer"],["Judges","judge"],["Administrators","admin"]];
export default function AdminDashboard(){
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[offline,setOffline]=useState(false);
 const load=useCallback(async(signal)=>{
  setLoading(true);setError("");setOffline(false);
  try{setData(unwrap(await apiRequest("/admin/dashboard",{signal}))||null);}
  catch(err){if(err.name==="AbortError")return;setError(err.message||"Administration data could not be loaded.");setOffline(offlineError(err));}
  finally{if(!signal?.aborted)setLoading(false);}
 },[]);
 useEffect(()=>{const controller=new AbortController();load(controller.signal);return()=>controller.abort();},[load]);
 const users=data?.users||{},events=data?.events||{},festival=data?.festival||{};
 const byRole=users.byRole||{},byPublication=events.byPublicationStatus||{},byState=events.byRegistrationState||{};
 return <DashboardLayout><div className="fms-admin-dashboard">
  <header className="fms-workspace-heading"><span className="fms-mono">ADMIN / FESTIVAL OVERVIEW</span><h1>Festival operations.</h1><p>Monitor the festival record, account distribution and published programme.</p></header>
  {loading&&<div className="fms-admin-dashboard__loading" aria-label="Loading admin overview"><Skeleton width="40%" height={12}/><Skeleton width="100%" height={80}/><Skeleton width="100%" height={180}/></div>}
  {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Administration service is unavailable" onRetry={()=>load()}>{error}</StateBanner>}
  {!loading&&data&&<>
   <div className="fms-admin-api-status" role="status"><span><i/> ADMIN API RESPONDING</span><small className="fms-mono">LAST REQUEST / {new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date())} PKT</small></div>
   <section className="fms-admin-kpis" aria-label="Festival KPIs">
    <StatBlock label="Registered accounts" value={users.total??0}/>
    <StatBlock label="Total events" value={events.total??0}/>
    <StatBlock label="Published events" value={byPublication.Published??0}/>
    <StatBlock label="Open registrations" value={byState.Open??0}/>
   </section>
   <div className="fms-admin-overview-grid">
    <section className="fms-admin-role-breakdown" aria-labelledby="fms-admin-roles-title">
     <div><span className="fms-mono">ACCOUNT DISTRIBUTION</span><h2 id="fms-admin-roles-title">Users by role.</h2></div>
     {ROLES.map(([label,key])=><div className="fms-admin-role-row" key={key}><span>{label}</span><strong className="fms-mono">{byRole[key]??0}</strong></div>)}
    </section>
    <section className="fms-admin-event-status" aria-labelledby="fms-admin-events-title">
     <div><span className="fms-mono">EVENT LIFECYCLE</span><h2 id="fms-admin-events-title">Programme status.</h2></div>
     <div className="fms-admin-event-status__line"><span>Draft</span><StatusBadge status="Draft"/><strong className="fms-mono">{byPublication.Draft??0}</strong></div>
     <div className="fms-admin-event-status__line"><span>Published</span><StatusBadge status="Published"/><strong className="fms-mono">{byPublication.Published??0}</strong></div>
     <div className="fms-admin-event-status__line"><span>Upcoming</span><StatusBadge status="Upcoming"/><strong className="fms-mono">{byState.Upcoming??0}</strong></div>
     <div className="fms-admin-event-status__line"><span>Open registrations</span><StatusBadge status="Open"/><strong className="fms-mono">{byState.Open??0}</strong></div>
     <div className="fms-admin-event-status__line"><span>Closed registrations</span><StatusBadge status="Closed"/><strong className="fms-mono">{byState.Closed??0}</strong></div>
    </section>
   </div>
   <section className="fms-admin-festival-snapshot" aria-labelledby="fms-admin-festival-title">
    <div><span className="fms-mono">OFFICIAL FESTIVAL RECORD</span><h2 id="fms-admin-festival-title">{festival.title||"Festival not configured"}</h2></div>
    <div className="fms-admin-festival-snapshot__facts">
     <div><small>Profile ID</small><strong className="fms-mono">{festival.profileId||"—"}</strong></div>
     <div><small>Festival start</small><PktTime value={festival.firstFestivalDate} dateOnly/></div>
     <div><small>Stored festival clock</small><PktTime value={festival.festivalClockAt}/></div>
     <div><small>Date configuration</small><StatusBadge status={festival.datesLocked?"Locked":"Editable"}/></div>
    </div>
   </section>
  </>}
 </div></DashboardLayout>;
}
