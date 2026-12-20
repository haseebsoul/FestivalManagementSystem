import { useMemo } from "react";
import Icon from "./Icon";
import Button from "./Button";
import "./DataPrimitives.css";

function parsePkt(value){
  if(!value)return null;
  if(value instanceof Date)return Number.isNaN(value.getTime())?null:value;
  const raw=String(value);
  const local=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(raw);
  if(local){
    const [,y,m,d,h,min,s="0"]=local;
    return new Date(Date.UTC(+y,+m-1,+d,+h-5,+min,-0+0+0+Number(s)));
  }
  const date=new Date(raw);
  return Number.isNaN(date.getTime())?null:date;
}
function formatPkt(value,{dateOnly=false}={}){
  const date=parsePkt(value);
  if(!date)return "Not configured";
  if(dateOnly&&/^\d{4}-\d{2}-\d{2}$/.test(String(value))){
    return new Intl.DateTimeFormat("en-GB",{timeZone:"UTC",weekday:"short",day:"2-digit",month:"short",year:"numeric"}).format(date);
  }
  return new Intl.DateTimeFormat("en-GB",{
    timeZone:"Asia/Karachi",weekday:"short",day:"2-digit",month:"short",
    hour:"2-digit",minute:"2-digit",hourCycle:"h23"
  }).format(date);
}
export function PktTime({value,start,end,dateOnly=false,className=""}){
  if(start||end){
    const first=parsePkt(start),last=parsePkt(end);
    if(!first&&!last)return <span className={`fms-pkt-time fms-mono ${className}`}>Not configured</span>;
    if(!first)return <time className={`fms-pkt-time fms-mono ${className}`}>{formatPkt(end)}</time>;
    if(!last)return <time className={`fms-pkt-time fms-mono ${className}`}>{formatPkt(start)}</time>;
    const sameDay=first.toLocaleDateString("en-CA",{timeZone:"Asia/Karachi"})===last.toLocaleDateString("en-CA",{timeZone:"Asia/Karachi"});
    const day=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",weekday:"short",day:"2-digit",month:"short"}).format(first);
    const from=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(first);
    const to=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Karachi",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(last);
    return <span className={`fms-pkt-time fms-mono ${className}`}>{sameDay?`${day}, ${from} to ${to} PKT`:`${formatPkt(start)} to ${formatPkt(end)} PKT`}</span>;
  }
  return <time className={`fms-pkt-time fms-mono ${className}`}>{formatPkt(value,{dateOnly})}{!dateOnly&&value?" PKT":""}</time>;
}
export function StatusBadge({status="",className=""}){
  const value=String(status||"Status unavailable");
  const key=value.toLowerCase().replace(/[^a-z]+/g,"-");
  return <span className={`fms-status-badge fms-status-badge--${key} ${className}`.trim()}>{key==="live"&&<i aria-hidden="true"/>}{value}</span>;
}
export function Skeleton({width="100%",height=16,rounded="8px",className=""}){
  return <span className={`fms-skeleton ${className}`} style={{width,height,borderRadius:rounded}} aria-hidden="true"/>;
}
export function StateBanner({type="empty",title,children,action,onRetry,className="",icon}){
  const titles={loading:"Loading",empty:"Nothing to show yet",error:"This information could not load",offline:"The service is unreachable", "pending-backend":"Not available yet"};
  const icons={loading:"clock",empty:"book",error:"warning",offline:"warning","pending-backend":"settings"};
  return (
    <section className={`fms-state-banner fms-state-banner--${type} ${className}`.trim()} role={type==="error"||type==="offline"?"alert":"status"} aria-live="polite">
      <span className="fms-state-banner__icon"><Icon name={icon||icons[type]||"book"} size={20}/></span>
      <div className="fms-state-banner__copy">
        <strong>{title||titles[type]||titles.empty}</strong>
        {children&&<p>{children}</p>}
        {action}
        {onRetry&&<Button variant="outline" size="sm" onClick={onRetry} icon="arrow">Try again</Button>}
      </div>
    </section>
  );
}
export function WarningCallout({title,children,action,className=""}){
  return <aside className={`fms-warning-callout ${className}`.trim()} role="note">
    <Icon name="warning" size={20}/>
    <div><strong>{title}</strong><p>{children}</p>{action}</div>
  </aside>;
}
export function StatBlock({label,value,detail,className=""}){
  return <div className={`fms-stat-block ${className}`.trim()}>
    <span>{label}</span><strong className="fms-mono">{value===null||value===undefined?"—":value}</strong>{detail&&<small>{detail}</small>}
  </div>;
}
export function SectionHeader({eyebrow,title,description,className=""}){
  return <header className={`fms-section-header ${className}`.trim()}>
    {eyebrow&&<span className="fms-section-header__eyebrow fms-mono">{eyebrow}</span>}
    <h2 className="fms-display">{title}</h2>{description&&<p>{description}</p>}
  </header>;
}
export function DataTable({columns=[],rows=[],rowKey="id",emptyLabel="No records to display",className=""}){
  const rowIds=useMemo(()=>rows.map((row,index)=>row[rowKey]||row.id||row._id||index),[rows,rowKey]);
  if(!rows.length)return <StateBanner type="empty">{emptyLabel}</StateBanner>;
  return <div className={`fms-data-table-wrap ${className}`} role="region" aria-label="Data table" tabIndex="0">
    <table className="fms-data-table"><thead><tr>{columns.map(col=><th key={col.key}>{col.label}</th>)}</tr></thead>
      <tbody>{rows.map((row,index)=><tr key={rowIds[index]}>{columns.map(col=><td key={col.key}>{col.render?col.render(row):row[col.key]??"—"}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}
export function FormField({label,htmlFor,error,hint,success,children,className=""}){
  const described=[hint?htmlFor+"-hint":null,error?htmlFor+"-error":null].filter(Boolean).join(" ")||undefined;
  return <div className={`fms-form-field ${className}`}>
    <label htmlFor={htmlFor}>{label}</label>
    {children}
    {hint&&<small id={htmlFor+"-hint"}>{hint}</small>}
    {error&&<small className="fms-form-field__error" id={htmlFor+"-error"}><Icon name="warning" size={14}/>{error}</small>}
    {success&&<small className="fms-form-field__success"><Icon name="check" size={14}/>{success}</small>}
    {described&&children&&null}
  </div>;
}
export default {PktTime,StatusBadge,Skeleton,StateBanner,WarningCallout,StatBlock,SectionHeader,DataTable,FormField};