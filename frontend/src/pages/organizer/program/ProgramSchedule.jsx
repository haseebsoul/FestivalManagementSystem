import {useCallback,useEffect,useState} from "react";
import {Link} from "react-router";
import {apiRequest} from "../../../services/api";
import {unwrap} from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import {Skeleton,StateBanner} from "../../../components/ui/DataPrimitives";
import "./ProgramSchedule.css";
function localValue(v){if(!v)return "";const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(v)).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute;}
function pktIso(v){const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);return m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]-5,+m[5])).toISOString():"";}
export default function ProgramSchedule(){
 const [program,setProgram]=useState(null),[venues,setVenues]=useState([]),[selected,setSelected]=useState({}),[ownIds,setOwnIds]=useState(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const load=useCallback(async(signal)=>{setLoading(true);setError("");try{const [p,v,o]=await Promise.all([apiRequest("/task3/scheduling/program",{signal}),apiRequest("/task3/scheduling/venues",{signal}),apiRequest("/organizer/events",{signal})]);setProgram(unwrap(p));const d=unwrap(v);setVenues(Array.isArray(d)?d.filter(x=>x.active):[]);const own=unwrap(o);const ownList=Array.isArray(own?.events)?own.events:Array.isArray(own)?own:[];setOwnIds(new Set(ownList.map(x=>String(x.id||x._id))));}catch(err){if(err.name!=="AbortError")setError(err.message||"Program could not be loaded.");}finally{if(!signal?.aborted)setLoading(false);}},[]);
 useEffect(()=>{const c=new AbortController();load(c.signal);return()=>c.abort();},[load]);
 function change(id,patch){setSelected(old=>({...old,[id]:{...(old[id]||{}),...patch}}));}
 async function allocate(event,existing=null){const v=selected[event.id]||{},venueId=v.venueId||existing?.venue?.id,startsAt=pktIso(v.startsAt||localValue(existing?.startsAt)),endsAt=pktIso(v.endsAt||localValue(existing?.endsAt)),venue=venues.find(x=>x._id===venueId);if(!venue||!startsAt||!endsAt){setError("Choose an active venue and valid start and end times.");return;}setBusy(event.id);setError("");setNotice("");try{await apiRequest("/task3/scheduling/events/"+event.id+"/session",{method:existing?"PATCH":"POST",body:{venueId,startsAt,endsAt,expectedVersion:existing?.version??0,expectedVenueVersion:venue.version},headers:{"Idempotency-Key":globalThis.crypto?.randomUUID?.()||Date.now()+"-"+event.id}});setNotice(existing?"Schedule allocation moved.":"Event scheduled.");setSelected(old=>{const next={...old};delete next[event.id];return next;});await load();}catch(err){setError(err.message||"Event allocation failed.");}finally{setBusy("");}}
 function venueField(id,current=""){return <label>Venue<select value={selected[id]?.venueId||current} onChange={e=>change(id,{venueId:e.target.value})}><option value="">Choose venue</option>{venues.map(v=><option key={v._id} value={v._id}>{v.code} · {v.name} (v{v.version})</option>)}</select></label>;}
 function timeFields(id,start="",end=""){return <><label>Starts (PKT)<input type="datetime-local" value={selected[id]?.startsAt??start} onChange={e=>change(id,{startsAt:e.target.value})}/></label><label>Ends (PKT)<input type="datetime-local" value={selected[id]?.endsAt??end} onChange={e=>change(id,{endsAt:e.target.value})}/></label></>;}
 return <DashboardLayout><div className="fms-program-schedule">
 <header className="fms-workspace-heading"><span className="fms-mono">ORGANIZER / PROGRAM SCHEDULING</span><h1>Three-day event program.</h1><p>Allocate your published events to active venues. Events owned by other organizers are shown read-only. Sessions use 30-minute increments between 09:00 and 18:00 PKT.</p></header>
 {error&&<StateBanner type="error" title="Scheduling request failed" onRetry={()=>load()}>{error}<span style={{display:"block",marginTop:6}}>Scheduling is available to the organizer who owns each event; other organizers' events stay read-only. <Link to="/organizer/events">Back to Manage Events</Link></span></StateBanner>}{notice&&<p role="status">{notice}</p>}{loading&&<Skeleton width="100%" height={180}/>}
 {!loading&&!program&&!error&&<StateBanner type="empty" icon="calendar" title="No program data">The festival program could not be loaded. Try again, or review your events first.<div><Button as={Link} to="/organizer/events" variant="outline" size="sm">Back to Manage Events</Button></div></StateBanner>}
 {!loading&&program&&<>
 {(program.days||[]).map(day=><section key={day.day} style={{display:"grid",gap:12}}><h2>Day {day.day} · {day.date}</h2>{(day.sessions||[]).length===0&&<p>No events allocated for this day.</p>}
 {(day.sessions||[]).map(item=>{const own=ownIds?.has(String(item.eventId));return <article key={item.id} style={{display:"grid",gap:10,padding:16,border:"1px solid var(--border-subtle)",borderRadius:12,background:"var(--bg-card)"}}>
 <strong>{item.code} · {item.title}</strong><span>{new Date(item.startsAt).toLocaleString("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit"})}–{new Date(item.endsAt).toLocaleString("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit"})} PKT · {item.venue?.name}</span>
 {own?<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,180px),1fr))",gap:10}}>{venueField(item.eventId,item.venue?.id)}{timeFields(item.eventId,localValue(item.startsAt),localValue(item.endsAt))}</div><Button size="sm" variant="outline" loading={busy===item.eventId} onClick={()=>allocate({id:item.eventId},item)}>Save move</Button></>:<span style={{fontSize:12}}>Owned by another organizer — read-only.</span>}</article>;})}</section>)}
 <section style={{display:"grid",gap:12}}><h2>Unscheduled published events</h2>{(program.unscheduled||[]).length===0&&<p>All published events are scheduled.</p>}
 {(program.unscheduled||[]).map(item=>{const own=ownIds?.has(String(item.id));return <article key={item.id} style={{display:"grid",gap:10,padding:16,border:"1px solid var(--border-subtle)",borderRadius:12,background:"var(--bg-card)"}}>
 <div><strong>{item.code} · {item.title}</strong><span style={{display:"block",fontSize:12,marginTop:4}}>{item.format} · {item.status}</span></div>
 {own?<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,180px),1fr))",gap:10}}>{venueField(item.id)}{timeFields(item.id)}</div>
 <Button size="sm" loading={busy===item.id} onClick={()=>allocate(item)}>Schedule event</Button></>:<span style={{fontSize:12}}>Owned by another organizer — read-only.</span>}</article>;})}</section>
 </>}
 </div></DashboardLayout>;
}
