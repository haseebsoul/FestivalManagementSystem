import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../../../services/api";
import { useAuth } from "../../../context/AuthContext";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { Skeleton,StateBanner } from "../../../components/ui/DataPrimitives";
import "./Profile.css";

function isOffline(error){
  return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;
}

export default function ParticipantProfile(){
  const {user,refreshUser}=useAuth();
  const [profile,setProfile]=useState(null);
  const [form,setForm]=useState({name:"",university:""});
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [offline,setOffline]=useState(false);
  const [message,setMessage]=useState("");

  const dirty=useMemo(()=>Boolean(profile&&(form.name!==String(profile.name||"")||form.university!==String(profile.university||""))),[profile,form]);

  const loadProfile=useCallback(async(signal)=>{
    setLoading(true);setError("");setOffline(false);
    try{
      const response=await apiRequest("/participant/profile",{signal});
      const payload=unwrap(response);
      const data=payload?.user||payload?.profile||payload;
      setProfile(data||null);
      setForm({name:data?.name||"",university:data?.university||""});
    }catch(requestError){
      if(requestError.name==="AbortError")return;
      setError(requestError.message||"Profile information could not be loaded.");
      setOffline(isOffline(requestError));
    }finally{if(!signal?.aborted)setLoading(false);}
  },[]);

  useEffect(()=>{
    const controller=new AbortController();
    loadProfile(controller.signal);
    return ()=>controller.abort();
  },[loadProfile]);

  function update(key,value){
    setForm(current=>({...current,[key]:value}));
    setMessage("");
  }

  async function submit(event){
    event.preventDefault();
    if(!form.name.trim()||!form.university.trim()){
      setError("Name and university are required.");
      return;
    }
    setSaving(true);setError("");setOffline(false);setMessage("");
    try{
      const response=await apiRequest("/participant/profile",{method:"PATCH",body:{name:form.name.trim(),university:form.university.trim()}});
      const payload=unwrap(response);
      const updated=payload?.user||payload?.profile||payload;
      const nextProfile={...profile,...updated,name:updated?.name||form.name.trim(),university:updated?.university||form.university.trim()};
      setProfile(nextProfile);
      setForm({name:nextProfile.name,university:nextProfile.university});
      await refreshUser();
      setMessage(payload?.message||"Profile details saved.");
    }catch(requestError){
      setError(requestError.message||"Profile changes could not be saved.");
      setOffline(isOffline(requestError));
    }finally{setSaving(false);}
  }

  return (
    <DashboardLayout>
      <div className="fms-profile-page">
        <header className="fms-workspace-heading">
          <span className="fms-mono">PARTICIPANT / ACCOUNT</span>
          <h1>Profile details.</h1>
          <p>Update the information you control. Your authenticated email and academic division remain read-only.</p>
        </header>

        {loading&&<div className="fms-profile-loading"><Skeleton width="42%" height={16}/><Skeleton width="100%" height={230}/></div>}
        {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Profile information is unavailable" onRetry={()=>loadProfile()}>{error}</StateBanner>}

        {!loading&&profile&&<form className="fms-profile-form" onSubmit={submit}>
          <div className="fms-profile-form__identity">
            <span>{(profile.name||user?.name||"P").trim().charAt(0).toUpperCase()}</span>
            <div><strong>{profile.name||user?.name||"Participant"}</strong><small>{profile.email||user?.email||"Email not returned"}</small></div>
            {dirty&&<span className="fms-profile-unsaved">UNSAVED CHANGES</span>}
          </div>

          <div className="fms-profile-fields">
            <div className="fms-profile-field">
              <label htmlFor="fms-profile-name">Full name</label>
              <input id="fms-profile-name" type="text" autoComplete="name" maxLength={120} required value={form.name} onChange={event=>update("name",event.target.value)} aria-describedby="fms-profile-name-hint"/>
              <small id="fms-profile-name-hint">Use the name associated with your festival participation.</small>
            </div>
            <div className="fms-profile-field">
              <label htmlFor="fms-profile-university">University</label>
              <input id="fms-profile-university" type="text" autoComplete="organization" required value={form.university} onChange={event=>update("university",event.target.value)}/>
            </div>
            <div className="fms-profile-readonly">
              <span className="fms-mono">EMAIL ADDRESS / READ ONLY</span>
              <strong>{profile.email||user?.email||"Not returned"}</strong>
            </div>
            <div className="fms-profile-readonly">
              <span className="fms-mono">ACADEMIC DIVISION / READ ONLY</span>
              <strong>{profile.academicDivision||"Not returned"}</strong>
            </div>
          </div>

          {message&&<div className="fms-profile-message" role="status"><Icon name="check" size={16}/>{message}</div>}
          <div className="fms-profile-actions">
            <span className="fms-mono">{dirty?"CHANGES NOT SAVED":"PROFILE UP TO DATE"}</span>
            <Button type="submit" size="lg" loading={saving} disabled={!dirty||saving}>Save profile</Button>
          </div>
        </form>}
      </div>
    </DashboardLayout>
  );
}
