import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import AuthFrame from "../../components/ui/AuthFrame";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import "./Registration.css";

const INITIAL_FORM={name:"",email:"",password:"",confirmation:"",university:"",academicDivision:"A"};
const FIELD_NAMES=["name","email","password","confirmation","university","academicDivision"];

function fieldError(name,form){
  const value=form[name];
  if(["name","email","password","university","academicDivision"].includes(name)&&!String(value||"").trim())return "This field is required.";
  if(name==="name"&&form.name.trim().length>120)return "Name must be 120 characters or fewer.";
  if(name==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))return "Enter a valid email address.";
  if(name==="password"){
    if(form.password.length<10||form.password.length>128)return "Use 10 to 128 characters.";
    if(!/[A-Za-z]/.test(form.password)||!/[0-9]/.test(form.password))return "Include at least one letter and one number.";
  }
  if(name==="confirmation"&&form.confirmation!==form.password)return "The passwords do not match.";
  if(name==="academicDivision"&&!["A","B","C"].includes(form.academicDivision))return "Choose a valid academic division.";
  return "";
}

export default function RegistrationPage(){
  const {register}=useAuth();
  const navigate=useNavigate();
  const [form,setForm]=useState(INITIAL_FORM);
  const [errors,setErrors]=useState({});
  const [touched,setTouched]=useState({});
  const [showPassword,setShowPassword]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState(false);

  const strength=useMemo(()=>{
    const checks=[form.password.length>=10,/[A-Za-z]/.test(form.password),/[0-9]/.test(form.password)];
    return checks.filter(Boolean).length;
  },[form.password]);

  function update(name,value){
    const next={...form,[name]:value};
    setForm(next);
    if(touched[name])setErrors(current=>({...current,[name]:fieldError(name,next)}));
    if(name==="password"&&touched.confirmation)setErrors(current=>({...current,confirmation:fieldError("confirmation",next)}));
    setError("");
  }

  function validate(name){
    const message=fieldError(name,form);
    setTouched(current=>({...current,[name]:true}));
    setErrors(current=>({...current,[name]:message}));
    return message;
  }

  function validateAll(){
    const nextErrors={};
    FIELD_NAMES.forEach(name=>{nextErrors[name]=fieldError(name,form);});
    setTouched(Object.fromEntries(FIELD_NAMES.map(name=>[name,true])));
    setErrors(nextErrors);
    return Object.values(nextErrors).every(message=>!message);
  }

  async function submit(event){
    event.preventDefault();
    setError("");
    if(!validateAll())return;
    setSubmitting(true);
    try{
      await register({
        name:form.name.trim(),
        email:form.email.trim(),
        password:form.password,
        university:form.university.trim(),
        academicDivision:form.academicDivision
      });
      setSuccess(true);
    }catch(requestError){
      setError(requestError.message||"Registration could not be completed.");
    }finally{setSubmitting(false);}
  }

  return (
    <AuthFrame mode="registration">
      <Link to="/" className="fms-auth-back"><Icon name="arrow" size={15}/> Back to festival home</Link>
      <span className="fms-auth-eyebrow fms-mono">PARTICIPANT ACCOUNT / REGISTRATION</span>
      <h1 className="fms-display fms-auth-title">JOIN THE FESTIVAL.</h1>
      <p className="fms-auth-intro">Create a participant account to register for published events during their official windows.</p>

      {success?(
        <div className="fms-registration-success" role="status" aria-live="polite">
          <span><Icon name="check" size={22}/></span>
          <h2>Account created.</h2>
          <p>Your participant account has been created. Sign in to continue to the event programme.</p>
          <Button block size="lg" onClick={()=>navigate("/login",{replace:true,state:{message:"Your participant account has been created. Sign in to continue."}})}>Continue to login <Icon name="arrow-up-right" size={16}/></Button>
        </div>
      ):(
        <>
          {error&&<div className="fms-auth-notice fms-auth-notice--error" role="alert"><Icon name="warning" size={17}/>{error}</div>}
          <form className="fms-registration-form" onSubmit={submit} noValidate>
            <div className="fms-auth-field">
              <label htmlFor="fms-register-name">Full name</label>
              <input id="fms-register-name" name="name" type="text" autoComplete="name" maxLength={120} required value={form.name} onChange={event=>update("name",event.target.value)} onBlur={()=>validate("name")} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name?"fms-register-name-error":undefined}/>
              {errors.name&&<small id="fms-register-name-error" className="fms-auth-field__error"><Icon name="warning" size={13}/>{errors.name}</small>}
            </div>

            <div className="fms-auth-field">
              <label htmlFor="fms-register-email">Email address</label>
              <input id="fms-register-email" name="email" type="email" autoComplete="email" required value={form.email} onChange={event=>update("email",event.target.value)} onBlur={()=>validate("email")} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email?"fms-register-email-error":undefined}/>
              {errors.email&&<small id="fms-register-email-error" className="fms-auth-field__error"><Icon name="warning" size={13}/>{errors.email}</small>}
            </div>

            <div className="fms-auth-field">
              <label htmlFor="fms-register-password">Password</label>
              <div className="fms-auth-password">
                <input id="fms-register-password" name="new-password" type={showPassword?"text":"password"} autoComplete="new-password" minLength={10} maxLength={128} required value={form.password} onChange={event=>update("password",event.target.value)} onBlur={()=>validate("password")} aria-invalid={Boolean(errors.password)} aria-describedby="fms-register-password-hint"/>
                <button type="button" aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} onClick={()=>setShowPassword(value=>!value)}>{showPassword?"Hide":"Show"}</button>
              </div>
              <div className="fms-password-strength" data-strength={strength} aria-label={"Password strength: "+(strength===3?"meets requirements":strength===2?"partially complete":"needs more characters")}>
                <span/><span/><span/>
              </div>
              <small id="fms-register-password-hint">10–128 characters, with at least one letter and one number.</small>
              {errors.password&&<small className="fms-auth-field__error"><Icon name="warning" size={13}/>{errors.password}</small>}
            </div>

            <div className="fms-auth-field">
              <label htmlFor="fms-register-confirm">Confirm password</label>
              <input id="fms-register-confirm" name="password-confirmation" type={showPassword?"text":"password"} autoComplete="new-password" required value={form.confirmation} onChange={event=>update("confirmation",event.target.value)} onBlur={()=>validate("confirmation")} aria-invalid={Boolean(errors.confirmation)} aria-describedby={errors.confirmation?"fms-register-confirm-error":undefined}/>
              {errors.confirmation&&<small id="fms-register-confirm-error" className="fms-auth-field__error"><Icon name="warning" size={13}/>{errors.confirmation}</small>}
            </div>

            <div className="fms-auth-field">
              <label htmlFor="fms-register-university">University</label>
              <input id="fms-register-university" name="organization" type="text" autoComplete="organization" required value={form.university} onChange={event=>update("university",event.target.value)} onBlur={()=>validate("university")} aria-invalid={Boolean(errors.university)} aria-describedby={errors.university?"fms-register-university-error":undefined}/>
              {errors.university&&<small id="fms-register-university-error" className="fms-auth-field__error"><Icon name="warning" size={13}/>{errors.university}</small>}
            </div>

            <div className="fms-auth-field">
              <label htmlFor="fms-register-division">Academic division</label>
              <select id="fms-register-division" name="academicDivision" required value={form.academicDivision} onChange={event=>update("academicDivision",event.target.value)} onBlur={()=>validate("academicDivision")} aria-invalid={Boolean(errors.academicDivision)} aria-describedby={errors.academicDivision?"fms-register-division-error":undefined}>
                <option value="A">Division A</option><option value="B">Division B</option><option value="C">Division C</option>
              </select>
              {errors.academicDivision&&<small id="fms-register-division-error" className="fms-auth-field__error"><Icon name="warning" size={13}/>{errors.academicDivision}</small>}
            </div>

            <Button type="submit" block size="lg" loading={submitting}>Create participant account</Button>
          </form>
          <p className="fms-auth-footnote">Already registered? <Link to="/login">Log in</Link></p>
        </>
      )}
    </AuthFrame>
  );
}