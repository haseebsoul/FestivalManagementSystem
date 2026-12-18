import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../services/api";
import Button from "../ui/Button";
import Icon from "../ui/Icon";
import Reveal from "../ui/Reveal";
import { SectionHeader,StateBanner,StatusBadge } from "../ui/DataPrimitives";
import "./JudgeOperations.css";

function unwrap(payload){return payload?.data??payload;}

export default function JudgeOperations(){
  const {user,loading:authLoading}=useAuth();
  const isJudge=user?.role==="judge";
  const [identity,setIdentity]=useState(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [offline,setOffline]=useState(false);

  const loadIdentity=useCallback(async()=>{
    setLoading(true);setError("");setOffline(false);
    try{
      const data=unwrap(await apiRequest("/judge/me"));
      setIdentity(data||null);
    }catch(err){
      setError(err.message||"Judge identity could not be verified.");
      setOffline(typeof navigator!=="undefined"&&!navigator.onLine);
    }finally{setLoading(false);}
  },[]);

  useEffect(()=>{
    if(authLoading)return;
    if(isJudge){loadIdentity();}
    else{setIdentity(null);setLoading(false);setError("");}
  },[authLoading,isJudge,user?.id,loadIdentity]);

  return (
    <section id="judges" className="fms-judge-band" aria-labelledby="fms-judge-title">
      <div className="fms-container">
        <Reveal className="fms-judge-band__heading">
          <SectionHeader eyebrow="05 / JUDGING" title="JUDGING, HONESTLY." description="A clear identity check today. Evaluation tools will appear when their server endpoints exist."/>
        </Reveal>
        <div className="fms-judge-band__grid">
          <div className="fms-judge-identity">
            <div className="fms-judge-identity__top"><span className="fms-mono">JUDGE / IDENTITY</span><Icon name="user" size={20}/></div>
            {authLoading&&<StateBanner type="loading" className="fms-judge-identity__state">Checking the current session.</StateBanner>}
            {!authLoading&&!user&&<div className="fms-judge-identity__signed-out">
              <span className="fms-judge-identity__initial">?</span>
              <h3>Sign in to verify your identity.</h3>
              <p>The judge workspace is available to accounts assigned the Judge role.</p>
              <Button as={Link} to="/login?role=judge" variant="primary" iconAfter="arrow-up-right">Log in as Judge</Button>
            </div>}
            {!authLoading&&user&&!isJudge&&<div className="fms-judge-identity__signed-out">
              <span className="fms-judge-identity__initial">{(user.name||"U").charAt(0).toUpperCase()}</span>
              <h3>This account is not assigned as a Judge.</h3>
              <p>Your current role is <strong>{user.role}</strong>. Access is determined by the role returned by the server.</p>
              <Button as={Link} to="/login?role=judge" variant="outline">Switch account</Button>
            </div>}
            {!authLoading&&isJudge&&loading&&<StateBanner type="loading" className="fms-judge-identity__state">Requesting the authenticated judge identity.</StateBanner>}
            {!authLoading&&isJudge&&error&&<StateBanner type={offline?"offline":"error"} title="Identity could not be verified" onRetry={loadIdentity}>{error}</StateBanner>}
            {!authLoading&&isJudge&&!loading&&!error&&identity&&<div className="fms-judge-identity__details">
              <span className="fms-judge-identity__initial">{(identity.name||"J").charAt(0).toUpperCase()}</span>
              <h3>{identity.name||"Judge account"}</h3>
              <p>{identity.email||"Email not returned"}</p>
              <div><span className="fms-mono">ACCOUNT ID</span><strong className="fms-mono">{identity.id||"Not returned"}</strong></div>
              <StatusBadge status={identity.role||"Judge"}/>
            </div>}
            {!authLoading&&isJudge&&!loading&&!error&&!identity&&<StateBanner type="empty" title="No identity details returned" onRetry={loadIdentity}>The service did not return a judge identity record.</StateBanner>}
          </div>
          <div className="fms-judge-pending">
            <div className="fms-judge-pending__top"><span className="fms-mono">EVALUATION / BACKEND STATUS</span><StatusBadge status="Pending"/></div>
            <h3>Evaluation endpoints are not available yet.</h3>
            <p>The current service verifies judge identity only. It does not expose queue retrieval, score submission or feedback APIs, so this area remains inactive.</p>
            <div className="fms-judge-pending__list">
              {["Evaluation queue","Scoring submission","Feedback records"].map(item=><div key={item}><span>{item}</span><StatusBadge status="Pending"/></div>)}
            </div>
            <span className="fms-mono fms-judge-pending__note"><Icon name="lock" size={14}/> NO SAMPLE SCORES OR SUBMISSIONS ARE DISPLAYED</span>
          </div>
        </div>
      </div>
    </section>
  );
}