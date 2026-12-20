import { useRef, useState } from "react";
import Icon from "../ui/Icon";
import Reveal from "../ui/Reveal";
import "./HowItWorks.css";

const roles=[
  {
    id:"participant",label:"Participant",eyebrow:"ROLE / 01",title:"Find your next challenge.",
    description:"Discover the published programme, register while a window is open and keep your festival registrations together.",
    steps:["Browse published events and compare their format, fee and registration window.","Register for an event while its server-controlled window is open.","Review your registered events and the registration windows attached to each entry."],
    previewTitle:"Participant workspace",previewLabel:"MY REGISTRATIONS",rows:[["EVENT DIRECTORY","Search and filter"],["REGISTRATION","Window status"],["MY EVENTS","Your entries"]]
  },
  {
    id:"organizer",label:"Organizer",eyebrow:"ROLE / 02",title:"Publish a programme that holds together.",
    description:"Create event records, manage registration windows and follow the registrations attached to your events.",
    steps:["Create a Workshop or Competition with its capacity, fee and registration window.","Publish before registration opens; edit the details allowed by the event lifecycle.","Keep no more than two published Workshop windows overlapping at once."],
    previewTitle:"Organizer workspace",previewLabel:"EVENT MANAGEMENT",rows:[["EVENT EDITOR","Draft / published"],["WINDOW POLICY","Overlap checked"],["REGISTRATIONS","Live API records"]]
  },
  {
    id:"admin",label:"Admin",eyebrow:"ROLE / 03",title:"Keep the festival rules in view.",
    description:"Monitor festival-wide counts, manage permitted account creation and configure the official festival clock.",
    steps:["Review the real user and event totals returned by the administration service.","Create Organizer and Judge accounts from the supported account workflow.","Configure the festival dates and advance its clock; dates lock automatically after the first publication."],
    previewTitle:"Admin workspace",previewLabel:"FESTIVAL OPERATIONS",rows:[["FESTIVAL PROFILE","P27"],["DATE POLICY","Automatic lock"],["CLOCK","Asia / Karachi"]]
  },
  {
    id:"judge",label:"Judge",eyebrow:"ROLE / 04",title:"Score assigned competitions.",
    description:"Assigned judges evaluate qualified teams in their own workspace; scores stay private until the organizer publishes results.",
    steps:["Sign in with a Judge account provisioned by the administrator.","Open your assigned Competition events and their qualified teams.","Save draft scores or submit final Design, Execution and Impact scores."],
    previewTitle:"Judge workspace",previewLabel:"EVALUATION",rows:[["ACCOUNT","Authenticated"],["ROLE","Judge"],["EVALUATION","Assigned events"]]
  }
];

export default function HowItWorks(){
  const [active,setActive]=useState(0);
  const tabRefs=useRef([]);
  const selected=roles[active];
  function handleTabKey(event){
    let next=active;
    if(event.key==="ArrowRight")next=(active+1)%roles.length;
    else if(event.key==="ArrowLeft")next=(active-1+roles.length)%roles.length;
    else if(event.key==="Home")next=0;
    else if(event.key==="End")next=roles.length-1;
    else return;
    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }
  return (
    <section id="how-it-works" className="fms-how-band" aria-labelledby="fms-how-title">
      <div className="fms-container">
        <Reveal className="fms-how-band__heading">
          <span className="fms-section-header__eyebrow fms-mono">01 / WORKFLOW</span>
          <h2 id="fms-how-title" className="fms-display">ONE PLATFORM.<br/>FOUR ROLES.</h2>
          <p>One festival programme, four clear responsibilities. The workspace changes with the role assigned to your account.</p>
        </Reveal>
        <div className="fms-role-tabs" role="tablist" aria-label="Choose a festival role" onKeyDown={handleTabKey} style={{"--fms-role-index":active}}>
          <span className="fms-role-tabs__indicator" aria-hidden="true"/>
          {roles.map((role,index)=><button
            key={role.id}
            ref={node=>tabRefs.current[index]=node}
            id={`fms-role-tab-${role.id}`}
            type="button"
            role="tab"
            aria-selected={active===index}
            aria-controls={`fms-role-panel-${role.id}`}
            tabIndex={active===index?0:-1}
            onClick={()=>setActive(index)}
          >{role.label}</button>)}
        </div>
        <div className="fms-how-band__content" id={`fms-role-panel-${selected.id}`} role="tabpanel" aria-labelledby={`fms-role-tab-${selected.id}`} key={selected.id}>
          <div className="fms-how-band__steps">
            <span className="fms-mono">{selected.eyebrow}</span>
            <h3>{selected.title}</h3>
            <p>{selected.description}</p>
            <ol>{selected.steps.map((step,index)=><li key={step}><span className="fms-mono">{String(index+1).padStart(2,"0")}</span><p>{step}</p></li>)}</ol>
          </div>
          <div className="fms-role-preview" aria-label={selected.previewTitle+" illustration"}>
            <div className="fms-role-preview__top"><span><i/><i/><i/></span><span className="fms-mono">{selected.previewLabel}</span><span className="fms-role-preview__mark">F.</span></div>
            <div className="fms-role-preview__body">
              <div className="fms-role-preview__side"><b/><b/><b/><b/></div>
              <div className="fms-role-preview__main">
                <span className="fms-mono">{selected.previewTitle}</span>
                <div className="fms-role-preview__title-line"/>
                {selected.rows.map(([label,value],index)=><div className="fms-role-preview__row" key={label}>
                  <span className="fms-role-preview__number fms-mono">0{index+1}</span>
                  <div><strong>{label}</strong><small>{value}</small></div>
                  <Icon name="arrow-up-right" size={15}/>
                </div>)}
              </div>
            </div>
            <p className="fms-role-preview__note fms-mono">ILLUSTRATIVE WORKSPACE / LIVE VALUES COME FROM THE API</p>
          </div>
        </div>
      </div>
    </section>
  );
}