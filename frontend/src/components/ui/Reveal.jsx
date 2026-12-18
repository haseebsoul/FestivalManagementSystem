import { useEffect, useRef, useState } from "react";
import "./Reveal.css";

export default function Reveal({children,className="",delay=0,as:Tag="div"}){
  const ref=useRef(null);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const node=ref.current;
    if(!node||!("IntersectionObserver" in window)){setVisible(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect();}
    },{threshold:.08,rootMargin:"0px 0px -32px 0px"});
    observer.observe(node);
    return ()=>observer.disconnect();
  },[]);
  return <Tag ref={ref} className={`fms-reveal ${visible?"is-visible":""} ${className}`.trim()} style={{"--fms-reveal-delay":`${delay}ms`}}>{children}</Tag>;
}