import { useEffect, useRef, useState } from "react";
import Button from "./Button";
import Icon from "./Icon";
import "./ConfirmDialog.css";

export default function ConfirmDialog({
  open=false,title="Confirm this action",children,confirmLabel="Confirm",
  cancelLabel="Cancel",requiredText="",onConfirm,onClose,danger=false,confirmDisabled=false,confirmLoading=false
}){
  const dialogRef=useRef(null);
  const previousFocus=useRef(null);
  const [typed,setTyped]=useState("");
  useEffect(()=>{
    if(!open)return;
    previousFocus.current=document.activeElement;
    setTyped("");
    const dialog=dialogRef.current;
    const first=dialog?.querySelector("input,button");
    first?.focus();
    function handleKey(event){
      if(event.key==="Escape"){event.preventDefault();onClose?.();return;}
      if(event.key!=="Tab"||!dialog)return;
      const focusable=[...dialog.querySelectorAll('button:not([disabled]),input:not([disabled]),[href],[tabindex]:not([tabindex="-1"])')];
      if(!focusable.length)return;
      const firstElement=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey&&document.activeElement===firstElement){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();firstElement.focus();}
    }
    document.addEventListener("keydown",handleKey);
    return ()=>{
      document.removeEventListener("keydown",handleKey);
      previousFocus.current?.focus?.();
    };
  },[open,onClose]);
  if(!open)return null;
  return (
    <div className="fms-dialog-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose?.();}}>
      <section className="fms-dialog" role="dialog" aria-modal="true" aria-labelledby="fms-dialog-title" ref={dialogRef}>
        <span className="fms-dialog__mark"><Icon name={danger?"warning":"lock"} size={22}/></span>
        <h2 id="fms-dialog-title">{title}</h2>
        <div className="fms-dialog__body">{children}</div>
        {requiredText&&<label className="fms-dialog__confirm">Type <strong>{requiredText}</strong> to continue
          <input autoComplete="off" value={typed} onChange={e=>setTyped(e.target.value)} aria-label={`Type ${requiredText} to confirm`}/>
        </label>}
        <div className="fms-dialog__actions">
          <Button variant="ghost" onClick={onClose}>{cancelLabel}</Button>
          <Button variant={danger?"danger":"secondary"} disabled={confirmDisabled || (requiredText ? typed!==requiredText : false)} loading={confirmLoading} onClick={()=>onConfirm?.()}>{confirmLabel}</Button>
        </div>
      </section>
    </div>
  );
}