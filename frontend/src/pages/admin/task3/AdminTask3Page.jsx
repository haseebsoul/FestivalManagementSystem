import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import { StateBanner, Skeleton } from "../../../components/ui/DataPrimitives";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";

const SECTIONS = {
  "/admin/payments": { title: "Payment verification", description: "Review participant payment submissions and settle verified invoices.", endpoint: "/task3/billing/admin/payments/pending" },
  "/admin/cancellations": { title: "Event cancellations", description: "Cancel a published event and release its venue and judge allocations." },
  "/admin/appeals": { title: "Appeals review", description: "Review participant appeals against published evaluation results.", endpoint: "/task3/admin/appeals" },
  "/admin/reports": { title: "Festival reports", description: "Review live financial and operational status reports.", endpoint: "/task3/admin/reports/financial" },
  "/admin/audit": { title: "Audit log", description: "Inspect recorded administrative and operational actions.", endpoint: "/task3/admin/audit" }
};
const LINKS = [["Payments","/admin/payments"],["Cancellations","/admin/cancellations"],["Appeals","/admin/appeals"],["Reports","/admin/reports"],["Audit log","/admin/audit"]];
const styles = {
  page:{display:"grid",gap:22,minWidth:0},
  nav:{display:"flex",gap:8,flexWrap:"wrap"},
  panel:{padding:18,border:"1px solid var(--oat-300)",borderRadius:14,background:"var(--oat-050)",display:"grid",gap:14,minWidth:0},
  input:{width:"100%",padding:"11px 12px",border:"1px solid var(--oat-300)",borderRadius:8,background:"white",color:"inherit",font:"inherit"},
  row:{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",padding:"13px 0",borderBottom:"1px solid var(--oat-200)"},
  muted:{color:"var(--graphite-600)",fontSize:13}
};
function listOf(value){ if(Array.isArray(value))return value; if(Array.isArray(value?.items))return value.items; if(Array.isArray(value?.records))return value.records; if(Array.isArray(value?.payments))return value.payments; if(Array.isArray(value?.appeals))return value.appeals; if(Array.isArray(value?.logs))return value.logs; return []; }
function label(value){ if(value===null||value===undefined||value==="")return "—"; if(typeof value==="object")return value.name||value.title||value.email||value._id||JSON.stringify(value); return String(value); }
function RecordList({records,empty}) {
  if(!records.length)return <StateBanner type="empty" title="No records found">{empty}</StateBanner>;
  return <div style={{display:"grid"}}>{records.map((record,index)=><article key={record._id||record.id||index} style={styles.row}>
    <div style={{minWidth:0,flex:"1 1 260px"}}>
      <strong>{label(record.reference||record.invoiceNumber||record.title||record.eventName||record.action||record._id||"Record")}</strong>
      <div style={styles.muted}>{Object.entries(record).filter(([key,value])=>!["_id","id","__v","version","reference","invoiceNumber","title","eventName","action"].includes(key)&&value!==null&&typeof value!=="object").slice(0,5).map(([key,value])=>key+": "+label(value)).join(" · ")}</div>
    </div>
    <span style={{fontSize:12,color:"var(--graphite-600)"}}>{label(record.status||record.state||"Recorded")}</span>
  </article>)}</div>;
}
export default function AdminTask3Page(){
  const location=useLocation();
  const section=SECTIONS[location.pathname]||SECTIONS["/admin/payments"];
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [eventId,setEventId]=useState(""),[reason,setReason]=useState("");
  const [reportType,setReportType]=useState("financial");
  const endpoint=location.pathname==="/admin/reports"?(reportType==="financial"?"/task3/admin/reports/financial":"/task3/admin/reports/status"):section.endpoint;
  const load=useCallback(async(signal)=>{if(!endpoint)return;setLoading(true);setError("");try{const result=unwrap(await apiRequest(endpoint,{signal}));setData(result??null);}catch(err){if(err.name!=="AbortError")setError(err.message||"Task 3 records could not be loaded.");}finally{if(!signal?.aborted)setLoading(false);}},[endpoint]);
  useEffect(()=>{const controller=new AbortController();load(controller.signal);return()=>controller.abort();},[load]);
  const records=useMemo(()=>listOf(data),[data]);
  async function runAction(key,path,body){
    setBusy(key);setError("");setNotice("");
    try{const result=await apiRequest(path,{method:"POST",body:body||{}});setNotice(result?.message||"Operation completed.");await load();}
    catch(err){setError(err.message||"The operation failed.");}
    finally{setBusy("");}
  }
  async function paymentDecision(payment,decision){
    const body={expectedVersion:payment.version};
    if(decision==="reject"){const rejectionReason=window.prompt("Enter the rejection reason:");if(!rejectionReason?.trim())return;body.rejectionReason=rejectionReason.trim();}
    await runAction(payment._id,"/task3/billing/admin/payments/"+payment._id+"/"+decision,body);
  }
  async function refreshAppeal(appeal){await runAction(appeal._id,"/task3/admin/appeals/"+appeal._id+"/refresh",{});}
  return <DashboardLayout><div style={styles.page}>
    <header className="fms-workspace-heading"><span className="fms-mono">ADMIN / TASK 3 OPERATIONS</span><h1>{section.title}.</h1><p>{section.description}</p></header>
    <nav aria-label="Task 3 administration" style={styles.nav}>{LINKS.map(([name,to])=><Link key={to} to={to} aria-current={location.pathname===to?"page":undefined} style={{padding:"9px 13px",borderRadius:8,border:"1px solid var(--oat-300)",background:location.pathname===to?"var(--graphite-900)":"var(--oat-050)",color:location.pathname===to?"white":"inherit",textDecoration:"none",fontSize:13}}>{name}</Link>)}</nav>
    {error&&<StateBanner type="error" title="Task 3 operation failed" onRetry={()=>load()}>{error}</StateBanner>}
    {notice&&<p role="status" style={styles.panel}>{notice}</p>}
    {location.pathname==="/admin/cancellations"?<section style={styles.panel}>
      <h2>Cancel a published event</h2><p style={styles.muted}>This action is irreversible. Confirm the event ID and provide a reason.</p>
      <label>Event ID<input style={styles.input} value={eventId} onChange={e=>setEventId(e.target.value)} required placeholder="Paste event ID"/></label>
      <label>Cancellation reason<textarea style={styles.input} rows={3} value={reason} onChange={e=>setReason(e.target.value)} required minLength={5} placeholder="Explain why this event is being cancelled"/></label>
      <div><Button disabled={!eventId.trim()||reason.trim().length<5||!!busy} loading={busy==="cancel"} onClick={()=>{if(window.confirm("Confirm cancellation? Venue and judge allocations will be released."))runAction("cancel","/task3/cancellations/"+encodeURIComponent(eventId.trim()),{reason:reason.trim()});}}>Cancel event</Button></div>
    </section>:null}
    {location.pathname==="/admin/reports"&&<div style={styles.nav}><Button variant={reportType==="financial"?"primary":"outline"} onClick={()=>setReportType("financial")}>Financial report</Button><Button variant={reportType==="status"?"primary":"outline"} onClick={()=>setReportType("status")}>Status report</Button></div>}
    {location.pathname!=="/admin/cancellations"&&<section style={styles.panel}>
      <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><h2 style={{margin:0}}>{location.pathname==="/admin/reports"?(reportType==="financial"?"Financial summary":"Operational status"):section.title+" records"}</h2><Button size="sm" variant="outline" onClick={()=>load()} disabled={loading}>Refresh</Button></div>
      {loading?<Skeleton width="100%" height={100}/>:error?null:location.pathname==="/admin/reports"?<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",margin:0,fontSize:13}}>{JSON.stringify(data,null,2)}</pre>:location.pathname==="/admin/payments"?<div style={{display:"grid"}}>{records.length===0?<StateBanner type="empty" title="No pending payments">All submitted payments have been reviewed.</StateBanner>:records.map((payment,index)=><article key={payment._id||index} style={styles.row}><div style={{minWidth:0,flex:"1 1 240px"}}><strong>{label(payment.participant?.name||payment.participant?.email||payment.reference||payment._id)}</strong><div style={styles.muted}>Amount: {label(payment.amountPaisa)} paisa · Entry: {label(payment.entryId?._id||payment.entryId)} · Version: {label(payment.version)}</div></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><Button size="sm" disabled={!!busy} loading={busy===payment._id+"-verify"} onClick={()=>paymentDecision(payment,"verify")}>Verify</Button><Button size="sm" variant="outline" disabled={!!busy} loading={busy===payment._id+"-reject"} onClick={()=>paymentDecision(payment,"reject")}>Reject</Button></div></article>)}</div>:location.pathname==="/admin/appeals"?<div style={{display:"grid"}}>{records.length===0?<StateBanner type="empty" title="No appeals">There are no appeals awaiting administration.</StateBanner>:records.map((appeal,index)=><article key={appeal._id||index} style={styles.row}><div style={{minWidth:0,flex:"1 1 240px"}}><strong>{label(appeal.event?.title||appeal.eventTitle||appeal._id)}</strong><div style={styles.muted}>Status: {label(appeal.status)} · Criterion: {label(appeal.criterion)} · Reason: {label(appeal.challengeReason)}</div></div><Button size="sm" variant="outline" disabled={!!busy} loading={busy===appeal._id} onClick={()=>refreshAppeal(appeal)}>Refresh review</Button></article>)}</div>:<RecordList records={records} empty="No audit records are available."/ >}
    </section>}
  </div></DashboardLayout>;
}
