import { useMemo,useState } from "react";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { WarningCallout } from "../../../components/ui/DataPrimitives";
import "./EventEditor.css";

const EMPTY={code:"",title:"",description:"",imageUrl:"",format:"Workshop",capacity:"24",fee:"0",openingAt:"",closingAt:""};
function toPktInput(value){
  if(!value)return "";
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return "";
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date).map(x=>[x.type,x.value]));
  return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute;
}
function pktMillis(value){
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value||""));
  return m?Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]-5,+m[5]):null;
}
function overlaps(candidate,events,excludeId){
  if(candidate.format!=="Workshop")return 0;
  const start=pktMillis(candidate.openingAt),end=pktMillis(candidate.closingAt);
  if(start===null||end===null||end<=start)return 0;
  return events.filter(item=>{
    const id=item.id||item._id;
    if(excludeId&&String(id)===String(excludeId))return false;
    if(item.format!=="Workshop"||item.publicationStatus!=="Published")return false;
    const a=pktMillis(toPktInput(item.openingAt)),b=pktMillis(toPktInput(item.closingAt));
    return a!==null&&b!==null&&a<end&&b>start;
  }).length;
}
export function countPublishedWorkshopOverlaps(candidate,events,excludeId){return overlaps(candidate,events,excludeId);}
function fromEvent(event){
  return event?{code:event.code||"",title:event.title||"",description:event.description||"",imageUrl:event.imageUrl||"",format:event.format||"Workshop",capacity:String(event.capacity??24),fee:String(event.fee??0),openingAt:toPktInput(event.openingAt),closingAt:toPktInput(event.closingAt)}:{...EMPTY};
}
function errorFor(name,form,editing){
  const value=form[name];
  if(name==="code"&&!editing&&!/^[A-Z0-9]{1,30}$/.test(value))return "Use 1–30 uppercase letters or digits.";
  if(name==="title"&&!value.trim())return "Event title is required.";
  if(name==="title"&&value.trim().length>150)return "Title must be 150 characters or fewer.";
  if(name==="description"&&!value.trim())return "Description is required.";
  if(name==="description"&&value.trim().length>5000)return "Description must be 5,000 characters or fewer.";
  if(name==="imageUrl"&&value.trim()&&!/^https:\/\/[^\s]+$/i.test(value.trim())&&!/^\/(?!\/)[^\s]*$/.test(value.trim()))return "Use an https URL or a site-relative path such as /events/hackathon.svg.";
  if(name==="format"&&!["Workshop","Competition"].includes(value))return "Select a supported format.";
  if(name==="capacity"&&(!Number.isInteger(Number(value))||Number(value)<1||Number(value)>24))return "Capacity must be a whole number from 1 to 24.";
  if(name==="fee"&&(!Number.isInteger(Number(value))||Number(value)<0||Number(value)>6000))return "Fee must be from PKR 0 to PKR 6,000.";
  if(name==="openingAt"&&pktMillis(value)===null)return "Choose an opening date and time in PKT.";
  if(name==="closingAt"&&pktMillis(value)===null)return "Choose a closing date and time in PKT.";
  return "";
}
export default function EventEditor({event,existingEvents=[],onSaved,onCancel}){
  const editing=Boolean(event),id=event?.id||event?._id;
  const [form,setForm]=useState(()=>fromEvent(event));
  const [touched,setTouched]=useState({});
  const [errors,setErrors]=useState({});
  const [requestError,setRequestError]=useState("");
  const [scheduleWarning,setScheduleWarning]=useState("");
  const [saving,setSaving]=useState(false);
  const locked=editing&&event.publicationStatus==="Published"&&event.state!=="Upcoming";
  const overlapCount=useMemo(()=>overlaps(form,existingEvents,id),[form,existingEvents,id]);
  const blockedUpdate=editing&&event.publicationStatus==="Published"&&!locked&&form.format==="Workshop"&&overlapCount>=2;

  function update(name,value){
    const next={...form,[name]:value};
    setForm(next);
    if(touched[name])setErrors(current=>({...current,[name]:errorFor(name,next,editing)}));
    if(name==="openingAt"||name==="closingAt")setScheduleWarning("");
    setRequestError("");
  }
  function blur(name){
    setTouched(current=>({...current,[name]:true}));
    setErrors(current=>({...current,[name]:errorFor(name,form,editing)}));
  }
  function validate(){
    const fields=["code","title","description","imageUrl","format","capacity","fee","openingAt","closingAt"];
    const next={};
    fields.forEach(name=>next[name]=errorFor(name,form,editing));
    const a=pktMillis(form.openingAt),b=pktMillis(form.closingAt);
    if(a!==null&&b!==null&&b<=a)next.closingAt="Closing time must be after the opening time.";
    setTouched(Object.fromEntries(fields.map(name=>[name,true])));
    setErrors(next);
    return Object.values(next).every(value=>!value);
  }
  async function submit(e){
    e.preventDefault();setRequestError("");setScheduleWarning("");
    if(!validate())return;
    if(blockedUpdate){setScheduleWarning("This published Workshop window would overlap two other published Workshop windows. Adjust the window before saving.");return;}
    setSaving(true);
    try{
      const body={title:form.title.trim(),description:form.description.trim(),imageUrl:form.imageUrl.trim()||null,format:form.format,capacity:Number(form.capacity),fee:Number(form.fee),openingAt:form.openingAt,closingAt:form.closingAt};
      const response=editing
        ?await apiRequest("/organizer/events/"+encodeURIComponent(id),{method:"PUT",body:locked?{title:body.title,description:body.description,imageUrl:body.imageUrl}:body})
        :await apiRequest("/organizer/events",{method:"POST",body:{...body,code:form.code.toUpperCase()}});
      unwrap(response);onSaved?.();
    }catch(err){setRequestError(err.message||"Event details could not be saved.");}
    finally{setSaving(false);}
  }
  const field=(name,label,control,wide=false,extra=null)=>(
    <div className={"fms-event-editor__field"+(wide?" fms-event-editor__field--wide":"")} key={name}>
      <label htmlFor={"fms-editor-"+name}>{label}{extra&&<small>{extra}</small>}</label>
      {control}
      {errors[name]&&<small className="fms-event-editor__error" id={"fms-editor-"+name+"-error"}><Icon name="warning" size={13}/>{errors[name]}</small>}
    </div>
  );
  return <section className="fms-event-editor" aria-labelledby="fms-event-editor-title">
    <header className="fms-event-editor__header">
      <div><span className="fms-mono">ORGANIZER / EVENT EDITOR</span><h2 id="fms-event-editor-title">{editing?"Edit event":"Create event draft"}</h2><p>Registration windows are entered in Pakistan Standard Time.</p></div>
      <Button variant="ghost" size="sm" icon="close" onClick={onCancel}>Close</Button>
    </header>
    {locked&&<div className="fms-event-editor__locked"><Icon name="lock" size={16}/>This published event has reached its opening time. Only title and description can be changed.</div>}
    {requestError&&<div className="fms-event-editor__error-banner" role="alert"><Icon name="warning" size={16}/>{requestError}</div>}
    {scheduleWarning&&<WarningCallout title="Workshop overlap rule">{scheduleWarning}</WarningCallout>}
    {!locked&&form.format==="Workshop"&&overlapCount>=2&&<WarningCallout title="Two published Workshop windows overlap this draft">The draft can be saved, but it cannot be published with this window. Adjust the window or unpublish an overlapping Workshop before its opening time.</WarningCallout>}
    <form className="fms-event-editor__form" onSubmit={submit} noValidate>
      <div className="fms-event-editor__grid">
        {!editing&&field("code","Event code *",<input id="fms-editor-code" maxLength={30} value={form.code} onChange={e=>update("code",e.target.value.toUpperCase())} onBlur={()=>blur("code")} aria-invalid={Boolean(errors.code)} aria-describedby={errors.code?"fms-editor-code-error":undefined}/>,false,"1–30 uppercase letters or digits")}
        {field("title","Event title *",<input id="fms-editor-title" maxLength={150} required value={form.title} onChange={e=>update("title",e.target.value)} onBlur={()=>blur("title")} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title?"fms-editor-title-error":undefined}/>,true)}
        {field("description","Description *",<textarea id="fms-editor-description" maxLength={5000} rows={5} value={form.description} onChange={e=>update("description",e.target.value)} onBlur={()=>blur("description")} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description?"fms-editor-description-error":undefined}/>,true,"Up to 5,000 characters")}
        {field("imageUrl","Poster image URL",<input id="fms-editor-imageUrl" type="url" maxLength={2048} placeholder="/events/hackathon.svg or https://…" value={form.imageUrl} onChange={e=>update("imageUrl",e.target.value)} onBlur={()=>blur("imageUrl")} aria-invalid={Boolean(errors.imageUrl)} aria-describedby={errors.imageUrl?"fms-editor-imageUrl-error":undefined}/>,true,"Optional — https URL or site-relative path; blank uses the generic cover")}
        {field("format","Format *",<select id="fms-editor-format" value={form.format} disabled={locked} onChange={e=>update("format",e.target.value)} onBlur={()=>blur("format")}><option>Workshop</option><option>Competition</option></select>)}
        {field("capacity","Capacity *",<input id="fms-editor-capacity" type="number" min="1" max="24" step="1" value={form.capacity} disabled={locked} onChange={e=>update("capacity",e.target.value)} onBlur={()=>blur("capacity")}/>,false,"1–24 participants")}
        {field("fee","Registration fee *",<input id="fms-editor-fee" type="number" min="0" max="6000" step="1" value={form.fee} disabled={locked} onChange={e=>update("fee",e.target.value)} onBlur={()=>blur("fee")}/>,false,"PKR 0–6,000")}
        {field("openingAt","Registration opens *",<input id="fms-editor-openingAt" type="datetime-local" value={form.openingAt} disabled={locked} onChange={e=>update("openingAt",e.target.value)} onBlur={()=>blur("openingAt")} aria-invalid={Boolean(errors.openingAt)} aria-describedby={errors.openingAt?"fms-editor-openingAt-error":undefined}/>,false,"PKT")}
        {field("closingAt","Registration closes *",<input id="fms-editor-closingAt" type="datetime-local" value={form.closingAt} disabled={locked} onChange={e=>update("closingAt",e.target.value)} onBlur={()=>blur("closingAt")} aria-invalid={Boolean(errors.closingAt)} aria-describedby={errors.closingAt?"fms-editor-closingAt-error":undefined}/>,false,"PKT")}
      </div>
      <footer className="fms-event-editor__footer"><span className="fms-mono">SAVE DRAFT / PUBLISH SEPARATELY</span><div><Button variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" loading={saving}>Save event</Button></div></footer>
    </form>
  </section>;
}