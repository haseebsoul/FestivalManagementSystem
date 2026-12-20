import { useCallback,useEffect,useMemo,useState } from "react";
import { Link, useSearchParams } from "react-router";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import EventEditor,{countPublishedWorkshopOverlaps} from "./EventEditor";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { PktTime,Skeleton,StateBanner,StatusBadge,WarningCallout } from "../../../components/ui/DataPrimitives";
import "./ManageEventsPage.css";

const FILTERS=["All","Draft","Published","Upcoming","Open","Closed"];
function offlineError(error){return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;}

export default function ManageEventsPage(){
  const [params,setParams]=useSearchParams();
  const [events,setEvents]=useState([]);
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("All");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [offline,setOffline]=useState(false);
  const [actionError,setActionError]=useState("");
  const [notice,setNotice]=useState("");
  const [busyId,setBusyId]=useState("");
  const [editorOpen,setEditorOpen]=useState(false);
  const [editing,setEditing]=useState(null);
  const [editorLoading,setEditorLoading]=useState(false);

  const load=useCallback(async(signal)=>{
    setLoading(true);setError("");setOffline(false);
    try{const data=unwrap(await apiRequest("/organizer/events",{signal}));setEvents(Array.isArray(data?.events)?data.events:Array.isArray(data)?data:[]);}
    catch(err){if(err.name==="AbortError")return;setEvents([]);setError(err.message||"Organizer events could not be loaded.");setOffline(offlineError(err));}
    finally{if(!signal?.aborted)setLoading(false);}
  },[]);
  useEffect(()=>{const controller=new AbortController();load(controller.signal);return()=>controller.abort();},[load]);
  useEffect(()=>{if(params.get("new")==="1"){setEditing(null);setEditorOpen(true);}},[params]);

  const filtered=useMemo(()=>{
    const q=search.trim().toLowerCase();
    return events.filter(event=>(!q||String(event.title||"").toLowerCase().includes(q)||String(event.code||"").toLowerCase().includes(q))&&(filter==="All"||event.publicationStatus===filter||event.state===filter));
  },[events,search,filter]);
  const openWorkshops=events.filter(event=>event.format==="Workshop"&&event.publicationStatus==="Published"&&event.state==="Open").length;

  function clearNew(){if(params.has("new")){const next=new URLSearchParams(params);next.delete("new");setParams(next,{replace:true});}}
  function createEvent(){setEditing(null);setEditorOpen(true);const next=new URLSearchParams(params);next.set("new","1");setParams(next);}
  function closeEditor(){setEditorOpen(false);setEditing(null);clearNew();}
  async function editEvent(event){
    setEditorLoading(true);setActionError("");setNotice("");
    try{const id=event.id||event._id;const data=unwrap(await apiRequest("/organizer/events/"+encodeURIComponent(id)));setEditing(data?.event||data||event);setEditorOpen(true);clearNew();}
    catch(err){setActionError(err.message||"Event details could not be opened.");}
    finally{setEditorLoading(false);}
  }
  async function publication(event,action){
    const id=event.id||event._id;if(!id)return;
    setBusyId(String(id));setActionError("");setNotice("");
    try{await apiRequest("/organizer/events/"+encodeURIComponent(id)+"/"+action,{method:"PATCH",body:{}});setNotice(action==="publish"?"Event published.":"Event unpublished.");await load();}
    catch(err){setActionError(err.message||"Publication state could not be changed.");}
    finally{setBusyId("");}
  }
  async function saved(){
    const wasEditing=Boolean(editing);closeEditor();setNotice(wasEditing?"Event changes saved.":"Event draft created.");await load();
  }

  return <DashboardLayout><div className="fms-manage-events-page">
    <header className="fms-workspace-heading fms-manage-events-heading"><div><span className="fms-mono">ORGANIZER / EVENT PORTFOLIO</span><h1>Manage your events.</h1><p>Maintain event details, registration windows and publication state.</p></div>{!editorOpen&&<Button variant="primary" icon="plus" onClick={createEvent}>New event</Button>}</header>
    {!loading&&!error&&openWorkshops>=2&&<WarningCallout title="Two Workshop windows are currently open">Any new Workshop publication is checked against the existing published registration windows.</WarningCallout>}
    {actionError&&<div className="fms-manage-events-alert" role="alert"><Icon name="warning" size={16}/>{actionError}</div>}
    {notice&&<div className="fms-manage-events-notice" role="status"><Icon name="check" size={16}/>{notice}</div>}
    {editorOpen&&<div>{editorLoading?<StateBanner type="loading">Loading selected event.</StateBanner>:<EventEditor event={editing} existingEvents={events} onSaved={saved} onCancel={closeEditor}/>}</div>}
    <section className="fms-manage-events-list" aria-labelledby="fms-manage-list-title">
      <div className="fms-manage-events-list__heading"><div><span className="fms-mono">EVENT RECORDS</span><h2 id="fms-manage-list-title">Your programme.</h2></div><span className="fms-manage-events-count fms-mono">{loading?"—":filtered.length+" / "+events.length+" EVENTS"}</span></div>
      <div className="fms-manage-events-toolbar">
        <label className="fms-manage-events-search" htmlFor="fms-organizer-search"><Icon name="search" size={17}/><input id="fms-organizer-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search title or code"/></label>
        <label className="fms-manage-events-filter" htmlFor="fms-organizer-status">STATUS<select id="fms-organizer-status" value={filter} onChange={e=>setFilter(e.target.value)}>{FILTERS.map(value=><option key={value}>{value}</option>)}</select></label>
      </div>
      {loading&&<div className="fms-manage-events-skeleton">{Array.from({length:4},(_,i)=><div key={i}><Skeleton width="25%" height={11}/><Skeleton width="65%" height={18}/><Skeleton width="100%" height={32}/></div>)}</div>}
      {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Your event list is unavailable" onRetry={()=>load()}>{error}</StateBanner>}
      {!loading&&!error&&filtered.length===0&&<StateBanner type="empty" title={events.length?"No events match these filters":"You have not created an event yet"}>{events.length?"Try another search or clear the status filter.":"Create an event draft to build your programme."}<Button variant="outline" size="sm" onClick={()=>{setSearch("");setFilter("All");}}>Clear filters</Button></StateBanner>}
      {!loading&&!error&&filtered.length>0&&<div className="fms-manage-events-table" role="region" aria-label="Your events" tabIndex="0">
        <div className="fms-manage-events-table__head"><span>EVENT</span><span>REGISTRATION WINDOW / PKT</span><span>STATUS</span><span>REGISTRATIONS</span><span>ACTIONS</span></div>
        {filtered.map(event=>{
          const id=event.id||event._id||event.code,published=event.publicationStatus==="Published";
          const overlaps=countPublishedWorkshopOverlaps(event,events,event.id||event._id);
          const blocked=!published&&event.format==="Workshop"&&overlaps>=2;
          const cannotUnpublish=published&&event.state!=="Upcoming";
          return <article className="fms-manage-event-row" key={id}>
            <div className="fms-manage-event-row__identity"><span className="fms-mono">{event.code||"EVENT"}</span><strong>{event.title||"Untitled event"}</strong><small>{event.format||"Format unavailable"} · {event.fee===0?"Free":"PKR "+(event.fee??"—")} · Capacity {event.capacity??"—"}</small></div>
            <div className="fms-manage-event-row__window"><PktTime start={event.openingAt} end={event.closingAt}/></div>
            <div className="fms-manage-event-row__status"><StatusBadge status={published?(event.state||"Published"):(event.publicationStatus||"Unknown")}/></div>
            <div className="fms-manage-event-row__registrations fms-mono">{event.registrationCount==null?"":event.registrationCount+" registered"}</div>
            <div className="fms-manage-event-row__actions"><Button variant="outline" size="sm" disabled={editorLoading} onClick={()=>editEvent(event)}>Edit</Button>
              <Button as={Link} to={"/organizer/events/"+encodeURIComponent(event.code)+"/entries"} variant="outline" size="sm">Entries</Button>
              {published?<Button variant="ghost" size="sm" disabled={cannotUnpublish||Boolean(busyId&&busyId!==String(id))} loading={busyId===String(id)} onClick={()=>publication(event,"unpublish")}>Unpublish</Button>
              :<Button variant="secondary" size="sm" disabled={blocked||Boolean(busyId)} loading={busyId===String(id)} onClick={()=>publication(event,"publish")}>Publish</Button>}</div>
            {blocked&&<div className="fms-manage-event-row__warning"><WarningCallout title="Workshop overlap limit reached">This registration window overlaps {overlaps} published Workshop windows. Adjust the draft or unpublish an existing Workshop before its opening time.</WarningCallout></div>}
          </article>;
        })}
      </div>}
      {!loading&&!error&&filtered.some(event=>event.publicationStatus==="Published"&&event.state!=="Upcoming")&&<small className="fms-manage-event-row__locked-note">Note: unpublishing is unavailable after registration opens.</small>}
    </section>
  </div></DashboardLayout>;
}
