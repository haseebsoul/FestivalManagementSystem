import {useCallback,useEffect,useState} from "react";
import {apiRequest} from "../../../services/api";
import {unwrap} from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import {Skeleton,StateBanner} from "../../../components/ui/DataPrimitives";
import "./VenuesPage.css";
const EMPTY={code:"",name:"",location:"",capacity:"1",facilities:""};
export default function VenuesPage(){
 const [venues,setVenues]=useState([]),[form,setForm]=useState(EMPTY),[editing,setEditing]=useState(null);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const load=useCallback(async(signal)=>{setLoading(true);setError("");try{const data=unwrap(await apiRequest("/task3/scheduling/venues",{signal}));setVenues(Array.isArray(data)?data:[]);}catch(err){if(err.name!=="AbortError")setError(err.message||"Venues could not be loaded.");}finally{if(!signal?.aborted)setLoading(false);}},[]);
 useEffect(()=>{const c=new AbortController();load(c.signal);return()=>c.abort();},[load]);
 function edit(v){setEditing(v);setForm({code:v.code||"",name:v.name||"",location:v.location||"",capacity:String(v.capacity||1),facilities:(v.facilities||[]).join(", ")});setError("");setNotice("");}
 async function submit(e){e.preventDefault();setSaving(true);setError("");setNotice("");const body={code:form.code.trim().toUpperCase(),name:form.name.trim(),location:form.location.trim(),capacity:Number(form.capacity),facilities:form.facilities.split(",").map(x=>x.trim()).filter(Boolean),...(editing?{expectedVersion:editing.version}:{})};try{await apiRequest(editing?"/task3/scheduling/venues/"+editing._id:"/task3/scheduling/venues",{method:editing?"PATCH":"POST",body});setNotice(editing?"Venue updated.":"Venue created.");setEditing(null);setForm(EMPTY);await load();}catch(err){setError(err.message||"Venue could not be saved.");}finally{setSaving(false);}}
 async function deactivate(v){setError("");setNotice("");try{await apiRequest("/task3/scheduling/venues/"+v._id,{method:"DELETE",body:{expectedVersion:v.version}});setNotice("Venue deactivated.");await load();}catch(err){setError(err.message||"Venue could not be deactivated.");}}
 return <DashboardLayout><div className="fms-venues-page">
 <header className="fms-workspace-heading"><span className="fms-mono">ADMIN / VENUE MANAGEMENT</span><h1>Festival venues.</h1><p>Create and maintain spaces available for published event scheduling.</p></header>
 {error&&<StateBanner type="error" title="Venue operation failed">{error}</StateBanner>}{notice&&<p role="status">{notice}</p>}
 <form onSubmit={submit} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,210px),1fr))",gap:14,padding:18,border:"1px solid var(--border-subtle)",borderRadius:14,background:"var(--bg-card)"}}>
 <h2 style={{gridColumn:"1 / -1"}}>{editing?"Edit venue":"Add a venue"}</h2>
 <label>Venue code<input required maxLength={64} value={form.code} onChange={e=>setForm({...form,code:e.target.value})} placeholder="HALL-A"/></label>
 <label>Venue name<input required minLength={2} maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
 <label>Location<input required minLength={2} maxLength={250} value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></label>
 <label>Capacity<input required type="number" min="1" max="10000" step="1" value={form.capacity} onChange={e=>setForm({...form,capacity:e.target.value})}/></label>
 <label style={{gridColumn:"1 / -1"}}>Facilities, separated by commas<input value={form.facilities} onChange={e=>setForm({...form,facilities:e.target.value})}/></label>
 <div style={{gridColumn:"1 / -1",display:"flex",gap:10,flexWrap:"wrap"}}><Button type="submit" loading={saving}>{editing?"Save venue":"Create venue"}</Button>{editing&&<Button type="button" variant="outline" onClick={()=>{setEditing(null);setForm(EMPTY);}}>Cancel edit</Button>}</div>
 </form>
 <section aria-label="Venue list" style={{display:"grid",gap:12}}><h2>Registered venues</h2>{loading&&<Skeleton width="100%" height={120}/>}
 {!loading&&!error&&venues.length===0&&<StateBanner type="empty" title="No venues yet">Create the first venue using the form above.</StateBanner>}
 {venues.map(v=><article key={v._id} style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",gap:12,alignItems:"center",padding:16,border:"1px solid var(--border-subtle)",borderRadius:12,background:"var(--bg-card)"}}>
 <div style={{minWidth:0}}><strong>{v.code} · {v.name}</strong><p style={{margin:"5px 0"}}>{v.location} · Capacity {v.capacity}</p><small>{(v.facilities||[]).join(" · ")||"No facilities listed"} · {v.active?"Active":"Inactive"} · Version {v.version}</small></div>
 <div style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"flex-end"}}><Button size="sm" variant="outline" onClick={()=>edit(v)}>Edit</Button>{v.active&&<Button size="sm" variant="ghost" onClick={()=>deactivate(v)}>Deactivate</Button>}</div></article>)}</section>
 </div></DashboardLayout>;
}
