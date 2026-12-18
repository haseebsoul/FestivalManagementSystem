import { useCallback,useEffect,useState } from "react";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { PktTime,Skeleton,StateBanner,WarningCallout } from "../../../components/ui/DataPrimitives";
import "./AdminFestival.css";

function toDateInput(value){
 if(!value)return "";
 const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value));
 if(match)return match[3]+"-"+match[2]+"-"+match[1];
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "";
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date).map(x=>[x.type,x.value]));
 return p.year+"-"+p.month+"-"+p.day;
}
function toDateTimeInput(value){
 if(!value)return "";
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "";
 const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date).map(x=>[x.type,x.value]));
 return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute;
}
function offlineError(error){return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;}

export default function AdminFestival(){
 const [festival,setFestival]=useState(null),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[advancing,setAdvancing]=useState(false);
 const [error,setError]=useState(""),[offline,setOffline]=useState(false),[message,setMessage]=useState(""),[clockError,setClockError]=useState("");
 const [title,setTitle]=useState(""),[firstDate,setFirstDate]=useState(""),[initialClock,setInitialClock]=useState(""),[newClock,setNewClock]=useState("");
 const configured=Boolean(festival?.firstFestivalDate),locked=Boolean(festival?.datesLocked);

 const load=useCallback(async(signal)=>{
  setLoading(true);setError("");setOffline(false);
  try{
   const response=unwrap(await apiRequest("/admin/festival",{signal}));
   const data=response?.festival||response;
   setFestival(data||null);
   setTitle(data?.title||"");
   setFirstDate(toDateInput(data?.firstFestivalDate));
   setInitialClock(toDateTimeInput(data?.festivalClockAt));
   setNewClock(toDateTimeInput(data?.festivalClockAt));
  }catch(err){if(err.name==="AbortError")return;setError(err.message||"Festival settings could not be loaded.");setOffline(offlineError(err));}
  finally{if(!signal?.aborted)setLoading(false);}
 },[]);
 useEffect(()=>{const controller=new AbortController();load(controller.signal);return()=>controller.abort();},[load]);

 async function saveConfiguration(e){
  e.preventDefault();setError("");setMessage("");
  if(!title.trim()||!firstDate||(!configured&&!initialClock)){setError("Enter a festival title, first festival date and initial clock.");return;}
  setSaving(true);
  try{
   const body={title:title.trim(),firstFestivalDate:firstDate};
   if(!configured)body.initialClock=initialClock;
   const response=unwrap(await apiRequest("/admin/festival",{method:"PUT",body}));
   const data=response?.festival||response;
   setFestival(data||festival);setMessage("Festival configuration saved.");await load();
  }catch(err){setError(err.message||"Festival configuration could not be saved.");setOffline(offlineError(err));}
  finally{setSaving(false);}
 }

 async function advanceClock(e){
  e.preventDefault();setClockError("");setMessage("");
  if(!newClock){setClockError("Choose a new official clock value.");return;}
  setAdvancing(true);
  try{
   const response=unwrap(await apiRequest("/admin/festival/clock",{method:"PATCH",body:{newClock}}));
   const data=response?.festival||response;
   if(data&&typeof data==="object")setFestival(current=>({...current,...data}));
   setMessage("Official festival clock updated.");await load();
  }catch(err){setClockError(err.message||"The festival clock could not be advanced.");}
  finally{setAdvancing(false);}
 }

 const lastDate=firstDate?(()=>{
  const [y,m,d]=firstDate.split("-").map(Number);
  return new Date(Date.UTC(y,m-1,d+2)).toISOString().slice(0,10);
 })():"";
 return <DashboardLayout><div className="fms-admin-festival-page">
  <header className="fms-workspace-heading"><span className="fms-mono">ADMIN / FESTIVAL CONFIGURATION</span><h1>Official festival settings.</h1><p>Configure the three-day festival record and advance its operational clock. All dates and times use Pakistan Standard Time.</p></header>
  {loading&&<div className="fms-admin-festival-loading"><Skeleton width="45%" height={14}/><Skeleton width="100%" height={220}/></div>}
  {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Festival settings unavailable" onRetry={()=>load()}>{error}</StateBanner>}
  {!loading&&festival&&<>
   <div className={"fms-admin-festival-lock"+(locked?" is-locked":"")} role="status"><Icon name={locked?"lock":"unlock"} size={18}/><div><strong>{locked?"Festival dates are permanently locked":"Festival dates remain editable"}</strong><p>{locked?"The first event has been published. The service does not expose an unlock action.":"The date lock is applied automatically by the service after the first event is published."}</p></div></div>
   {message&&<div className="fms-admin-festival-success" role="status"><Icon name="check" size={16}/>{message}</div>}
   <form className="fms-admin-festival-form" onSubmit={saveConfiguration}>
    <div className="fms-admin-festival-form__heading"><span className="fms-mono">FESTIVAL PROFILE</span><h2>Festival configuration.</h2></div>
    <div className="fms-admin-festival-form__grid">
     <label className="fms-admin-festival-field fms-admin-festival-field--wide" htmlFor="fms-festival-title">Festival title<input id="fms-festival-title" value={title} required maxLength={120} onChange={e=>setTitle(e.target.value)} disabled={locked}/></label>
     <label className="fms-admin-festival-field" htmlFor="fms-festival-start">First festival date<input id="fms-festival-start" type="date" required value={firstDate} onChange={e=>setFirstDate(e.target.value)} disabled={locked}/></label>
     <label className="fms-admin-festival-field" htmlFor="fms-festival-end">Last festival date<input id="fms-festival-end" type="date" value={lastDate} disabled readOnly/><small>Automatically set to two days after the first date.</small></label>
     {!configured&&<label className="fms-admin-festival-field fms-admin-festival-field--wide" htmlFor="fms-initial-clock">Initial official clock<input id="fms-initial-clock" type="datetime-local" value={initialClock} onChange={e=>setInitialClock(e.target.value)} required/><small>The initial stored festival time. Input is interpreted in PKT.</small></label>}
    </div>
    {locked&&<WarningCallout title="Date lock cannot be reversed">The backend locks the first and last festival dates after an event is first published. This workspace has no unlock control.</WarningCallout>}
    <div className="fms-admin-festival-form__footer"><span className="fms-mono">FESTIVAL LENGTH / THREE CONSECUTIVE DAYS</span><Button type="submit" loading={saving} disabled={locked}>Save changes</Button></div>
   </form>

   <section className="fms-admin-clock-section" aria-labelledby="fms-admin-clock-title">
    <div className="fms-admin-clock-section__heading"><span className="fms-mono">OFFICIAL FESTIVAL TIME</span><h2 id="fms-admin-clock-title">Advance festival clock.</h2><p>The stored clock determines registration state. Advancing it can open or close event registration windows.</p></div>
    <div className="fms-admin-clock-current"><span className="fms-mono">CURRENT STORED CLOCK</span><PktTime value={festival.festivalClockAt}/></div>
    <form onSubmit={advanceClock}>
     <label className="fms-admin-festival-field" htmlFor="fms-new-clock">New festival clock value<input id="fms-new-clock" type="datetime-local" value={newClock} onChange={e=>setNewClock(e.target.value)} required/><small>Use a later PKT date and time according to the festival operating plan.</small></label>
     {clockError&&<div className="fms-admin-festival-error" role="alert"><Icon name="warning" size={15}/>{clockError}</div>}
     <Button type="submit" variant="secondary" loading={advancing} icon="clock">Advance clock</Button>
    </form>
   </section>
  </>}
 </div></DashboardLayout>;
}
