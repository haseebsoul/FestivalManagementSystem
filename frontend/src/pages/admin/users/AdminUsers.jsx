import { useCallback,useEffect,useMemo,useState } from "react";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Icon from "../../../components/ui/Icon";
import Button from "../../../components/ui/Button";
import { PktTime,Skeleton,StateBanner,StatusBadge } from "../../../components/ui/DataPrimitives";
import "./AdminUsers.css";

const ROLES=["All","participant","organizer","admin","judge"];
const PAGE_SIZE=10;
function isOffline(error){return (typeof navigator!=="undefined"&&!navigator.onLine)||error instanceof TypeError;}
export default function AdminUsers(){
 const [search,setSearch]=useState(""),[role,setRole]=useState("All"),[page,setPage]=useState(1);
 const [users,setUsers]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[offline,setOffline]=useState(false);
 const load=useCallback(async(signal)=>{
  setLoading(true);setError("");setOffline(false);
  const params=new URLSearchParams();if(search.trim())params.set("search",search.trim());if(role!=="All")params.set("role",role);
  try{const data=unwrap(await apiRequest("/admin/users?"+params.toString(),{signal}));setUsers(Array.isArray(data?.users)?data.users:Array.isArray(data)?data:[]);setPage(1);}
  catch(err){if(err.name==="AbortError")return;setUsers([]);setError(err.message||"User directory could not be loaded.");setOffline(isOffline(err));}
  finally{if(!signal?.aborted)setLoading(false);}
 },[search,role]);
 useEffect(()=>{const controller=new AbortController();const id=window.setTimeout(()=>load(controller.signal),180);return()=>{window.clearTimeout(id);controller.abort();};},[load]);
 const totalPages=Math.ceil(users.length/PAGE_SIZE);
 const pageUsers=useMemo(()=>users.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE),[users,page]);
 function roleStatus(userRole){return userRole==="judge"?"Judge":userRole==="admin"?"Admin":userRole==="organizer"?"Organizer":"Participant";}
 return <DashboardLayout><div className="fms-admin-users-page">
  <header className="fms-workspace-heading"><span className="fms-mono">ADMIN / ACCESS DIRECTORY</span><h1>Accounts and roles.</h1><p>Search the accounts registered in this festival. Role assignment is controlled by the administration service.</p></header>
  <section className="fms-admin-users-toolbar" aria-label="Search and filter users">
   <label className="fms-admin-users-search" htmlFor="fms-admin-user-search"><Icon name="search" size={17}/><input id="fms-admin-user-search" type="search" placeholder="Search name or email" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <label className="fms-admin-users-role" htmlFor="fms-admin-user-role">ROLE<select id="fms-admin-user-role" value={role} onChange={e=>setRole(e.target.value)}>{ROLES.map(r=><option value={r} key={r}>{r==="All"?"All roles":r.charAt(0).toUpperCase()+r.slice(1)}</option>)}</select></label>
   <span className="fms-mono fms-admin-users-count">{loading?"LOADING":users.length+" ACCOUNTS"}</span>
  </section>
  {loading&&<div className="fms-admin-users-loading">{Array.from({length:6},(_,i)=><div key={i}><Skeleton width="25%" height={12}/><Skeleton width="70%" height={16}/></div>)}</div>}
  {!loading&&error&&<StateBanner type={offline?"offline":"error"} title="User directory unavailable" onRetry={()=>load()}>{error}</StateBanner>}
  {!loading&&!error&&users.length===0&&<StateBanner type="empty" title="No matching accounts">Try a different name, email address or role filter.<Button variant="outline" size="sm" onClick={()=>{setSearch("");setRole("All");}}>Clear filters</Button></StateBanner>}
  {!loading&&!error&&users.length>0&&<>
   <div className="fms-admin-users-table" role="region" aria-label="User directory" tabIndex="0">
    <table><thead><tr><th scope="col">NAME</th><th scope="col">EMAIL</th><th scope="col">ROLE</th><th scope="col">CREATED</th></tr></thead>
     <tbody>{pageUsers.map(user=><tr key={user.id||user._id||user.email}><td><strong>{user.name||"Name not returned"}</strong></td><td>{user.email||"Email not returned"}</td><td><span className={"fms-role-chip fms-role-chip--"+String(user.role||"participant").toLowerCase()}>{roleStatus(user.role)}</span></td><td><PktTime value={user.createdAt} dateOnly/></td></tr>)}</tbody>
    </table>
   </div>
   <div className="fms-admin-users-pagination"><span className="fms-mono">PAGE {page} / {Math.max(1,totalPages)}</span><div><Button size="sm" variant="outline" disabled={page<=1} onClick={()=>setPage(v=>v-1)}>Previous</Button><Button size="sm" variant="outline" disabled={page>=totalPages} onClick={()=>setPage(v=>v+1)}>Next</Button></div></div>
  </>}
 </div></DashboardLayout>;
}
