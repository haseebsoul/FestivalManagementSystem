import { useCallback,useEffect,useState } from "react";
import { apiRequest } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { unwrap } from "../../utils/publicPageUtils";
import DashboardLayout from "../../layouts/dashboard/DashboardLayout";
import Icon from "../../components/ui/Icon";
import { Skeleton,StateBanner,StatusBadge } from "../../components/ui/DataPrimitives";
import "./Judge.css";

function isOffline(error){return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;}
export default function JudgeWorkspace(){
 const {user,loading:authLoading}=useAuth();
 const [identity,setIdentity]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(""),[offline,setOffline]=useState(false);
 const load=useCallback(async(signal)=>{
  setLoading(true);setError("");setOffline(false);
  try{const response=unwrap(await apiRequest("/judge/me",{signal}));setIdentity(response?.judge||response||null);}
  catch(err){if(err.name==="AbortError")return;setError(err.message||"Judge identity could not be verified.");setOffline(isOffline(err));}
  finally{if(!signal?.aborted)setLoading(false);}
 },[]);
 useEffect(()=>{
  if(authLoading)return;
  if(user?.role!=="judge"){setIdentity(null);setLoading(false);return;}
  const controller=new AbortController();load(controller.signal);return()=>controller.abort();
 },[authLoading,user?.role,load]);
 return <DashboardLayout><div className="fms-judge-workspace">
  <header className="fms-workspace-heading"><span className="fms-mono">JUDGE / WORKSPACE</span><h1>Judge identity.</h1><p>Confirm the account assigned to the judging role. Evaluation tools are not available in the current service.</p></header>
  {authLoading&&<StateBanner type="loading">Checking your authenticated session.</StateBanner>}
  {!authLoading&&user?.role!=="judge"&&<StateBanner type="error" title="Judge access required">The current authenticated account is not assigned the Judge role.</StateBanner>}
  {!authLoading&&user?.role==="judge"&&loading&&<div className="fms-judge-workspace__loading"><Skeleton width="34%" height={12}/><Skeleton width="100%" height={160}/></div>}
  {!authLoading&&user?.role==="judge"&&!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Judge identity could not be verified" onRetry={()=>load()}>{error}</StateBanner>}
  {!authLoading&&user?.role==="judge"&&!loading&&!error&&identity&&<section className="fms-judge-identity-panel" aria-labelledby="fms-judge-identity-title">
   <div className="fms-judge-identity-panel__avatar">{(identity.name||"J").trim().charAt(0).toUpperCase()}</div>
   <div className="fms-judge-identity-panel__main"><span className="fms-mono">AUTHENTICATED JUDGE</span><h2 id="fms-judge-identity-title">{identity.name||"Judge account"}</h2><p>{identity.email||"Email not returned by the service"}</p><div className="fms-judge-identity-panel__facts"><div><small>Account ID</small><strong className="fms-mono">{identity.id||"Not returned"}</strong></div><div><small>Assigned role</small><StatusBadge status={identity.role||"Judge"}/></div></div></div>
   <Icon name="badge-check" size={24}/>
  </section>}
  {!authLoading&&user?.role==="judge"&&!loading&&!error&&!identity&&<StateBanner type="empty" title="No identity record returned">The judge service returned no identity details for this account.<button type="button" onClick={()=>load()}>Retry identity check</button></StateBanner>}
  <section className="fms-judge-evaluation" aria-labelledby="fms-judge-evaluation-title">
   <div className="fms-judge-evaluation__heading"><span className="fms-mono">EVALUATION / SERVICE STATUS</span><StatusBadge status="Pending"/></div>
   <h2 id="fms-judge-evaluation-title">Evaluation tools are awaiting backend support.</h2>
   <p>The current API exposes judge identity only. It does not provide an evaluation queue, score submission or feedback endpoints. No assessment data is shown until those services are available.</p>
   <div className="fms-judge-evaluation__roadmap">
    {["Assigned evaluation queue","Score submission","Feedback and review records"].map(label=><div key={label}><span>{label}</span><StatusBadge status="Pending"/></div>)}
   </div>
   <div className="fms-judge-evaluation__foot"><Icon name="lock" size={15}/><span className="fms-mono">NO DEMONSTRATION SCORES / NO MOCK SUBMISSIONS</span></div>
  </section>
 </div></DashboardLayout>;
}
