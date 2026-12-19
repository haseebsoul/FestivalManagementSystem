import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { BellSimple, ClockCounterClockwise, EnvelopeSimple, UsersThree } from "@phosphor-icons/react";
import { apiRequest } from "../../../services/api";
import { getParticipantAllowance, unwrapTask2 } from "../../../services/task2Api";
import { useAuth } from "../../../context/AuthContext";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { PktTime, Skeleton, StateBanner, StatBlock, StatusBadge } from "../../../components/ui/DataPrimitives";
import "./Dashboard.css";

function isOffline(error){
  return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;
}

export default function ParticipantDashboard(){
  const {user}=useAuth();
  const [dashboard,setDashboard]=useState(null);
  const [allowance,setAllowance]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [offline,setOffline]=useState(false);

  const loadDashboard=useCallback(async(signal)=>{
    setLoading(true);setError("");setOffline(false);setAllowance(null);
    try{
      const response=await apiRequest("/participant/dashboard",{signal});
      setDashboard(unwrap(response)||null);

      // Fetch the existing Task 2 allowance endpoint independently.
      // An allowance failure must not hide the legacy participant dashboard.
      try {
        const allowanceResponse = await getParticipantAllowance({ signal });
        setAllowance(unwrapTask2(allowanceResponse) || null);
      } catch (allowanceError) {
        if (allowanceError.name === "AbortError") return;
        setAllowance(null);
      }
    }catch(requestError){
      if(requestError.name==="AbortError")return;
      setError(requestError.message||"Participant registrations could not be loaded.");
      setOffline(isOffline(requestError));
    }finally{if(!signal?.aborted)setLoading(false);}
  },[]);

  useEffect(()=>{
    const controller=new AbortController();
    loadDashboard(controller.signal);
    return ()=>controller.abort();
  },[loadDashboard]);

  const raw=dashboard?.events??[];
  const events=Array.isArray(raw)?raw:[];
  const registrationCount=dashboard?.totalRegistrations??events.length;
  const upcomingCount=events.filter(event=>event.state==="Upcoming").length;
  const confirmedCount=Number.isFinite(allowance?.confirmedCount)?allowance.confirmedCount:null;
  const allowanceLimit=Number.isFinite(allowance?.limit)?allowance.limit:5;
  const remainingAllowance=Number.isFinite(allowance?.remaining)?allowance.remaining:null;

  return (
    <DashboardLayout>
      <div className="fms-participant-dashboard">
        <header className="fms-workspace-heading">
          <span className="fms-mono">PARTICIPANT / OVERVIEW</span>
          <h1>Your festival activity.</h1>
          <p>{user?.name?"Welcome back, "+user.name+". ":""}Review your registrations and their official Pakistan-time windows.</p>
        </header>

        <section className="fms-participant-task2-links" aria-label="Task 2 participant workspace">
          <div><span className="fms-mono">TASK 2 WORKSPACE</span><strong>Manage entries, teams and notices.</strong></div>
          <Link to="/participant/teams"><UsersThree size={17} weight="duotone"/> Teams</Link>
          <Link to="/participant/invitations"><EnvelopeSimple size={17} weight="duotone"/> Invitations</Link>
          <Link to="/participant/history"><ClockCounterClockwise size={17} weight="duotone"/> Entry history</Link>
          <Link to="/participant/notifications"><BellSimple size={17} weight="duotone"/> Notifications</Link>
        </section>

        {loading&&<div className="fms-workspace-loading" aria-label="Loading participant dashboard"><Skeleton width="35%" height={11}/><Skeleton width="100%" height={64}/><Skeleton width="100%" height={190}/></div>}
        {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="Participant data is unavailable" onRetry={()=>loadDashboard()}>{error}</StateBanner>}

        {!loading&&!error&&dashboard&&<>
          <section className="fms-participant-stats" aria-label="Registration summary">
            <StatBlock label="Registered events" value={registrationCount}/>
            <StatBlock label="Upcoming windows" value={upcomingCount}/>
            <StatBlock
              label="Confirmed entries / limit"
              value={confirmedCount===null?"Unavailable":confirmedCount+" / "+allowanceLimit}
            />
            <StatBlock
              label="Remaining allowance"
              value={remainingAllowance===null?"Unavailable":remainingAllowance}
            />
            <div className="fms-participant-stats__context"><span className="fms-mono">ACCOUNT</span><strong>{user?.email||"Authenticated participant"}</strong></div>
          </section>

          <section className="fms-participant-events" aria-labelledby="fms-participant-events-title">
            <div className="fms-workspace-section-heading">
              <div><span className="fms-mono">YOUR ACTIVITY</span><h2 id="fms-participant-events-title">My registered events.</h2></div>
              <Button as={Link} to="/events" variant="outline" size="sm" iconAfter="arrow-up-right">Browse events</Button>
            </div>

            {events.length===0&&<StateBanner type="empty" title="No registrations yet">Your registered events will appear here after you complete registration through the event directory.<Button as={Link} to="/events" variant="secondary" size="sm">Explore events</Button></StateBanner>}

            {events.length>0&&<div className="fms-participant-event-list">
              {events.map((event,index)=>{
                const code=event.code||event.id;
                return <article className="fms-participant-event-row" key={event.registrationId||event._id||code||index}>
                  <div className="fms-participant-event-row__identity">
                    <span className="fms-mono">{code||"EVENT"}</span>
                    <h3>{event.title||"Registered event"}</h3>
                    <small>{event.format||"Festival event"}{event.fee===0?" · No registration fee":""}</small>
                  </div>
                  <div className="fms-participant-event-row__window">
                    <span className="fms-mono">REGISTRATION WINDOW</span>
                    <PktTime start={event.openingAt} end={event.closingAt}/>
                  </div>
                  <div className="fms-participant-event-row__state">
                    <StatusBadge status={event.state||"Status unavailable"}/>
                    {event.registeredAt&&<small>Registered <PktTime value={event.registeredAt}/></small>}
                  </div>
                  {code&&<Link className="fms-participant-event-row__link" to={"/events/"+encodeURIComponent(code)} aria-label={"View "+(event.title||"event")+" details"}><Icon name="arrow-up-right" size={17}/></Link>}
                </article>;
              })}
            </div>}
          </section>

          <section className="fms-participant-conflicts" aria-labelledby="fms-participant-conflicts-title">
            <div><span className="fms-mono">SCHEDULE CHECK</span><h2 id="fms-participant-conflicts-title">Registration conflicts.</h2></div>
            <StateBanner type="pending-backend" title="Session conflict detection is not available">
              The participant API returns registration windows, not session start and end times. Those windows cannot be used to determine whether two sessions overlap.
            </StateBanner>
          </section>
        </>}
      </div>
    </DashboardLayout>
  );
}
