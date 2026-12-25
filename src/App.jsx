import { useEffect, useMemo, useRef, useState } from 'react';
import { EmailAuthProvider, onAuthStateChanged, createUserWithEmailAndPassword, reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updatePassword, verifyBeforeUpdateEmail, updateProfile } from 'firebase/auth';
import { equalTo, get, onValue, orderByChild, push, query, ref, set, update } from 'firebase/database';
import { ArrowRight, ShieldCheck, Clock3, MapPin, Users, Menu, X, Phone, Instagram, Facebook, CheckCircle2, CarFront, HeartHandshake, LifeBuoy, ChevronDown, LockKeyhole, LogOut, CalendarDays } from 'lucide-react';
import { auth, database } from './firebase';
import AdminWorkspace from './AdminWorkspace.jsx';

const WHATSAPP = '923119933029';
const areas = ['KIU Main Gate','Jutial','Konodas','Kashrote','Zulfiqarabad','Sakwar','Nomal Road','Danyore','Other Area'];
const categories = ['KIU Student','Female Job Holder','School / College / Academy','Family / Custom Trip'];
const shifts = ['Morning','Afternoon','Evening'];
const packages = [
  {name:'KIU Student',tag:'Campus commute',desc:'Reliable daily travel for students travelling to and from KIU.',icon:'🎓'},
  {name:'Female Job Holder',tag:'Workday routine',desc:'A planned commute option for women heading to work.',icon:'🌷'},
  {name:'School & College',tag:'Student rides',desc:'Convenient transport enquiries for schools, colleges and academies.',icon:'📚'},
  {name:'Family & Custom',tag:'Made to fit',desc:'Discuss a route and schedule that suits your family or group.',icon:'🚙'}
];

function bookingStage(status){ return status==='confirmed'?2:status==='cancelled'?-1:1; }
function bookingStageLabel(status){ return status==='confirmed'?'Confirmed — your ride is approved':status==='cancelled'?'Cancelled — contact SecureDrop if you need help':'Pending — waiting for SecureDrop confirmation'; }
function paymentLabel(status){ return ({awaiting_cash:'Cash to driver',awaiting_online:'Transfer proof pending',proof_uploading:'Uploading proof',under_review:'Payment under review',paid:'Paid / verified',rejected:'Payment rejected'})[status] || status || 'Not updated'; }

async function compressPaymentProof(file){
  if(!file?.type?.startsWith('image/')) throw new Error('Please choose an image receipt.');
  if(file.size>5*1024*1024) throw new Error('Image must be smaller than 5 MB before compression.');
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  let scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
  let blob=null;
  for(let attempt=0;attempt<7;attempt++){
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',Math.max(0.48,0.82-attempt*0.06)));
    if(blob&&blob.size<=450*1024) break;
    scale*=0.82;
  }
  bitmap.close?.();
  if(!blob||blob.size>450*1024) throw new Error('Could not compress this receipt enough. Please choose a smaller or clearer image.');
  return await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('Could not read the receipt image.'));
    reader.readAsDataURL(blob);
  });
}

function App(){
  const [menu,setMenu]=useState(false);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [user,setUser]=useState(null);
  const [admin,setAdmin]=useState(false);
  const [adminOpen,setAdminOpen]=useState(false);
  const [customerOpen,setCustomerOpen]=useState(false);
  const [customerBookings,setCustomerBookings]=useState([]);
  const [authMode,setAuthMode]=useState('login');
  const [registerName,setRegisterName]=useState('');
  const [bookings,setBookings]=useState([]);
  const [form,setForm]=useState({fullName:'',phone:'',category:categories[0],pickup:areas[0],dropoff:'',shift:shifts[0],seats:'1',paymentMethod:'cash',paymentAmount:'',transactionId:'',notes:''});
  const [login,setLogin]=useState({email:'',password:''});
  const [showLogin,setShowLogin]=useState(false);
  const [paymentMethods,setPaymentMethods]=useState([]);
  const [paymentProof,setPaymentProof]=useState(null);
  const panelsRef=useRef({showLogin:false,customerOpen:false,adminOpen:false});
  panelsRef.current={showLogin,customerOpen,adminOpen};

  // Keep the single-page app alive on mobile browser Back. If an overlay is open,
  // Back closes the topmost overlay first; otherwise it stays on the current page.
  useEffect(()=>{
    const keepAppOpen=()=>window.history.pushState({securedropStay:true},'',window.location.href);
    keepAppOpen();
    const handleBack=()=>{
      const panels=panelsRef.current;
      if(panels.showLogin) setShowLogin(false);
      else if(panels.customerOpen) setCustomerOpen(false);
      else if(panels.adminOpen) setAdminOpen(false);
      setMenu(false);
      keepAppOpen();
    };
    window.addEventListener('popstate',handleBack);
    return ()=>window.removeEventListener('popstate',handleBack);
  },[]);

  useEffect(()=>onValue(ref(database,'paymentMethods'),snap=>setPaymentMethods(Object.entries(snap.val()||{}).map(([id,m])=>({id,...m})).filter(m=>m.active!==false))),[]);

  useEffect(()=>onAuthStateChanged(auth,async current=>{
    setUser(current);
    setAdmin(false);
    if(current){
      try { const snap=await get(ref(database,`admins/${current.uid}`)); const allowed=snap.exists() && snap.val()?.active !== false; setAdmin(allowed); if(allowed) setAdminOpen(true); }
      catch { setAdmin(false); }
    }
  }),[]);
  useEffect(()=>{
    if(!admin) return;
    return onValue(ref(database,'bookings'),snap=>{
      const val=snap.val()||{};
      setBookings(Object.entries(val).map(([id,b])=>({id,...b})).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)));
    });
  },[admin]);
  useEffect(()=>{
    if(!user || admin) { setCustomerBookings([]); return; }
    const ownBookings=query(ref(database,'bookings'),orderByChild('userId'),equalTo(user.uid));
    return onValue(ownBookings,snap=>{ const val=snap.val()||{}; setCustomerBookings(Object.entries(val).map(([id,b])=>({id,...b})).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))); });
  },[user,admin]);

  const updateField=(e)=>setForm(p=>({...p,[e.target.name]:e.target.value}));
  const waMessage=useMemo(()=>`Assalam-o-Alaikum SecureDrop! I would like to enquire about a seat.\n\nName: ${form.fullName}\nPhone: ${form.phone}\nCategory: ${form.category}\nPickup: ${form.pickup}\nDrop-off: ${form.dropoff}\nShift: ${form.shift}\nSeats: ${form.seats}\nPayment choice: ${form.paymentMethod==='cash'?'Cash paid directly to driver':'Online transfer'}\nNotes: ${form.notes||'None'}`,[form]);
  async function submitBooking(e){
    e.preventDefault();
    if(!user){ setNotice('Please sign in or create a customer account before booking so you can track your request.'); setAuthMode('login'); setShowLogin(true); return; }
    setBusy(true); setNotice('');
    if(form.paymentMethod!=='cash' && (!form.paymentAmount || Number(form.paymentAmount)<=0 || !form.transactionId.trim() || !paymentProof)){ setNotice('Online payment ke liye amount, transaction/reference ID aur proof file zaroori hain.'); setBusy(false); return; }
    try {
      const proofData=form.paymentMethod!=='cash'?await compressPaymentProof(paymentProof):null;
      const booking={
        ...form,
        ...(user?{userId:user.uid,email:user.email||''}:{}),
        status:'pending',
        paymentStatus:form.paymentMethod==='cash'?'awaiting_cash':'under_review',
        createdAt:Date.now(),
        ...(form.paymentMethod!=='cash'?{
          paymentProofData:proofData,
          paymentProofType:'image/jpeg',
          paymentProofName:'payment-receipt.jpg',
          paymentAmount:Number(form.paymentAmount),
          transactionId:form.transactionId.trim(),
          paymentSubmittedAt:Date.now()
        }:{})
      };
      await set(push(ref(database,'bookings')),booking);
      setNotice('Your booking and payment details have been submitted. SecureDrop admin will review the payment proof.');
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(waMessage)}`,'_blank','noopener,noreferrer');
      setForm({fullName:'',phone:'',category:categories[0],pickup:areas[0],dropoff:'',shift:shifts[0],seats:'1',paymentMethod:'cash',paymentAmount:'',transactionId:'',notes:''}); setPaymentProof(null);
    } catch(err) {
      setNotice('We could not save your request to the booking system. Please contact us on WhatsApp to book directly.');
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(waMessage)}`,'_blank','noopener,noreferrer');
    } finally { setBusy(false); }
  }
  async function doLogin(e){
    e.preventDefault(); setBusy(true); setNotice('');
    try {
      if(authMode==='reset'){
        await sendPasswordResetEmail(auth,login.email.trim());
        setNotice('If an account exists for this email, a password reset link has been sent. Please check your inbox and spam folder.');
        setBusy(false);
        return;
      }
      if(authMode==='register'){ const credential=await createUserWithEmailAndPassword(auth,login.email,login.password); if(registerName.trim()) await updateProfile(credential.user,{displayName:registerName.trim()}); }
      else { await signInWithEmailAndPassword(auth,login.email,login.password); }
      const signed=auth.currentUser; const adminSnap=await get(ref(database,'admins/'+signed.uid));
      const isAdmin=adminSnap.exists() && adminSnap.val()?.active!==false; setShowLogin(false);
      if(isAdmin){setAdminOpen(true);setCustomerOpen(false);} else {setCustomerOpen(true);setAdminOpen(false);}
      setLogin({email:'',password:''}); setRegisterName(''); setNotice('');
    } catch(err) {
      setNotice(err.code==='auth/email-already-in-use'?'This email already has an account. Please sign in.':err.code==='auth/weak-password'?'Password must be at least 6 characters.':err.code==='auth/invalid-email'?'Please enter a valid email address.':err.code==='auth/invalid-credential'?'Email or password is incorrect.':'We could not complete this request. Please check your details and try again.');
    }
    finally { setBusy(false); }
  }
  async function changeStatus(id,status){ await update(ref(database,`bookings/${id}`),{status,updatedAt:Date.now()}); }
  async function changePaymentStatus(id,paymentStatus){ await update(ref(database,`bookings/${id}`),{paymentStatus,paymentUpdatedAt:Date.now()}); }
  async function changeAdminCredentials({currentPassword,newEmail,newPassword}){
    if(!auth.currentUser?.email) throw new Error('Admin account email unavailable.');
    const credential=EmailAuthProvider.credential(auth.currentUser.email,currentPassword);
    await reauthenticateWithCredential(auth.currentUser,credential);
    if(newEmail && newEmail!==auth.currentUser.email) await verifyBeforeUpdateEmail(auth.currentUser,newEmail);
    if(newPassword) await updatePassword(auth.currentUser,newPassword);
  }
  const scrollTo=(id)=>{setMenu(false);document.getElementById(id)?.scrollIntoView({behavior:'smooth'});};

  return <div>
    <div className="topline"><div className="wrap topinner"><span><MapPin size={14}/> Main Gate KIU, Nomal Road, Gilgit</span><span><Phone size={14}/> +92 311 9933029</span></div></div>
    <header className="header"><div className="wrap nav">
      <a className="brand" href="#"><span className="brandmark"><ShieldCheck size={25}/></span><span>SECURE<span className="gold">DROP</span><small>SAFE RIDES. PEACE OF MIND.</small></span></a>
      <div className="headerActions"><button className="mobileAccount" onClick={()=>{if(user){if(admin)setAdminOpen(true);else setCustomerOpen(true)}else{setAuthMode('login');setShowLogin(true)}}}>{user?(admin?'Admin':'My account'):'Sign in'}</button><button className="mobileToggle" onClick={()=>setMenu(!menu)} aria-label="Toggle menu">{menu?<X/>:<Menu/>}</button></div>
      <nav className={menu?'navlinks open':'navlinks'}><a onClick={()=>scrollTo('home')}>Home</a><a onClick={()=>scrollTo('packages')}>Packages</a><a onClick={()=>scrollTo('safety')}>Our Promise</a><a onClick={()=>scrollTo('about')}>About</a><a onClick={()=>scrollTo('contact')}>Contact</a><button className="navAccount" onClick={()=>{setMenu(false);if(user){if(admin)setAdminOpen(true);else setCustomerOpen(true)}else{setAuthMode('login');setShowLogin(true)}}}>{user?(admin?'Admin dashboard':'My account'):'Sign in / Sign up'}</button><button className="navcta" onClick={()=>scrollTo('booking')}>Book a Seat <ArrowRight size={16}/></button></nav>
    </div></header>

    <main>
      <section className="hero" id="home"><div className="heroShade"></div><div className="wrap heroContent">
        <div className="eyebrow"><span></span> GILGIT'S COMMUNITY-FOCUSED RIDE SERVICE</div>
        <h1>Your safe journey.<br/><em>Our priority.</em></h1>
        <p>Thoughtful, dependable transport for students, working women and families across Gilgit. Your day deserves a better commute.</p>
        <div className="heroActions"><button className="primary" onClick={()=>scrollTo('booking')}>Reserve your seat <ArrowRight size={18}/></button><a className="ghost" href="https://wa.me/923119933029" target="_blank" rel="noreferrer">Chat on WhatsApp <Phone size={17}/></a></div>
        <div className="heroProof"><span><ShieldCheck/> Safety-minded service</span><span><Clock3/> Planned shifts</span><span><HeartHandshake/> Community first</span></div>
      </div><div className="heroNote">GILGIT · GILGIT-BALTISTAN</div></section>

      <section className="trustbar"><div className="wrap trustgrid"><div><ShieldCheck/><span><b>Safety-conscious</b><small>Care in every journey</small></span></div><div><CalendarDays/><span><b>Monthly options</b><small>Routines made easier</small></span></div><div><Users/><span><b>For your community</b><small>Students, professionals & families</small></span></div><div><LifeBuoy/><span><b>Here to help</b><small>Talk to our local team</small></span></div></div></section>

      <section className="section" id="packages"><div className="wrap"><div className="sectionHead"><div><div className="eyebrow dark">TRAVEL THAT FITS YOUR ROUTINE</div><h2>Find your <em>ride.</em></h2></div><p>Choose the service that best describes your journey. Our team will confirm route coverage, schedule and monthly pricing with you.</p></div>
        <div className="packageGrid">{packages.map((p,i)=><article className="package" key={p.name}><div className="packageTop"><span className="packageIcon">{p.icon}</span><span className="packageNo">0{i+1}</span></div><div className="packageTag">{p.tag}</div><h3>{p.name}</h3><p>{p.desc}</p><button className="textlink" onClick={()=>{setForm(f=>({...f,category:p.name==='School & College'?'School / College / Academy':p.name==='Family & Custom'?'Family / Custom Trip':p.name}));scrollTo('booking')}}>Enquire now <ArrowRight size={16}/></button></article>)}</div>
        <p className="fineprint">Monthly rates and confirmed routes are shared after checking your pickup and drop-off requirements. No unverified prices or seat counts are displayed.</p>
      </div></section>

      <section className="journeySteps"><div className="wrap"><div className="stepsHeading"><div><div className="eyebrow dark">SIMPLE FROM START TO FINISH</div><h2>A clearer way<br/>to <em>get there.</em></h2></div><p>From your first enquiry to payment confirmation, SecureDrop keeps the important details in one place.</p></div><div className="stepsGrid"><article><span>01</span><div className="stepIcon">✦</div><h3>Share your journey</h3><p>Choose your rider category, pickup, destination, preferred shift and payment preference.</p></article><article><span>02</span><div className="stepIcon">↗</div><h3>Get confirmation</h3><p>Our team reviews your request and confirms route, schedule and availability with you.</p></article><article><span>03</span><div className="stepIcon">✓</div><h3>Track your request</h3><p>Sign in to view booking updates and payment status. The team verifies payments manually.</p></article></div></div></section>

      <section className="safety" id="safety"><div className="wrap safetyGrid"><div className="safetyVisual"><div className="safetyCard"><ShieldCheck size={38}/><span>YOUR JOURNEY MATTERS</span><b>Care is part<br/>of the ride.</b><small>SecureDrop · Gilgit</small></div></div><div className="safetyCopy"><div className="eyebrow">THE SECUREDROP PROMISE</div><h2>More than a ride.<br/><em>Peace of mind.</em></h2><p>We believe everyday transport should feel considered, respectful and dependable. We aim to make it easier for people in Gilgit to get where they need to go.</p><div className="promiseList"><div><ShieldCheck/><span><b>Safety-led approach</b><small>We prioritise responsible journeys and clear communication.</small></span></div><div><CarFront/><span><b>Vehicle care</b><small>Vehicle condition and readiness matter on every route.</small></span></div><div><LifeBuoy/><span><b>Preparedness</b><small>We value first-aid readiness and practical emergency planning.</small></span></div><div><HeartHandshake/><span><b>Community connection</b><small>Building trusted relationships across Gilgit.</small></span></div></div></div></div></section>

      <section className="faqSection" id="faq"><div className="wrap faqGrid"><div className="faqIntro"><div className="eyebrow dark">GOOD TO KNOW</div><h2>Questions, <em>answered.</em></h2><p>A few helpful details before you send your booking request.</p><a className="faqContact" href="https://wa.me/923119933029?text=Assalam-o-Alaikum%20SecureDrop%2C%20I%20have%20a%20question.">Still need help? Chat with our team <ArrowRight size={15}/></a></div><div className="faqList"><details><summary>Does submitting a booking instantly confirm my seat?</summary><p>No. Your request is sent to the SecureDrop team for review. Your seat and schedule are confirmed after the team contacts you.</p></details><details><summary>How do I pay for my booking?</summary><p>You can choose cash payment to the driver or an online transfer option when available. Online transfers are checked manually; upload your receipt and reference details with the request.</p></details><details><summary>Can I track my booking after submitting it?</summary><p>Yes. Sign in with the same customer account you used when booking to view your booking history, current status and payment updates.</p></details><details><summary>What if my pickup area is not listed?</summary><p>Choose “Other Area” in the booking form and write your exact pickup and drop-off details in the notes. The team will confirm whether the route can be arranged.</p></details><details><summary>Are monthly prices and routes fixed?</summary><p>Pricing and route availability are confirmed after the team reviews your pickup, destination, schedule and seat requirements. The website does not display unverified rates.</p></details></div></div></section>

      <section className="bookingSection" id="booking"><div className="wrap bookingGrid"><div className="bookingIntro"><div className="eyebrow dark">LET'S GET YOU MOVING</div><h2>One simple step<br/>to a <em>better commute.</em></h2><p>Share a few details and our team will follow up to confirm availability, route and package details.</p><div className="bookingHelp"><span><Phone/></span><div><small>Prefer to talk?</small><b>+92 311 9933029</b><a href="https://wa.me/923119933029">Message us on WhatsApp ↗</a></div></div></div>
      <form className="bookingForm" onSubmit={submitBooking}><div className="formTitle"><div><span>SEAT REGISTRATION</span><h3>Book your seat</h3></div><span className="secureTag"><LockKeyhole size={13}/> Secure enquiry</span></div>
        <div className="fields"><label>Full name<input name="fullName" value={form.fullName} onChange={updateField} placeholder="Your full name" required/></label><label>Phone / WhatsApp<input name="phone" type="tel" value={form.phone} onChange={updateField} placeholder="+92 3XX XXXXXXX" required/></label>
        <label className="wide">Rider category<select name="category" value={form.category} onChange={updateField}>{categories.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Pickup area<select name="pickup" value={form.pickup} onChange={updateField}>{areas.map(x=><option key={x}>{x}</option>)}</select></label><label>Drop-off point<input name="dropoff" value={form.dropoff} onChange={updateField} placeholder="Where are you going?" required/></label>
        <label>Preferred shift<select name="shift" value={form.shift} onChange={updateField}>{shifts.map(x=><option key={x}>{x}</option>)}</select></label><label>Number of seats<select name="seats" value={form.seats} onChange={updateField}>{[1,2,3,4,5,6].map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="wide">Payment preference<select name="paymentMethod" value={form.paymentMethod} onChange={updateField}><option value="cash">Cash — pay directly to the driver</option>{paymentMethods.map(m=><option key={m.id} value={m.id}>{m.label||m.name||'Online transfer'}</option>)}{paymentMethods.length===0&&<option value="online">Online transfer — share transaction proof</option>}</select></label>
        {form.paymentMethod!=='cash'&&<><div className="wide customerPayInstructions"><b>Transfer instructions</b>{paymentMethods.find(m=>m.id===form.paymentMethod)?.bankName&&<p>Bank: {paymentMethods.find(m=>m.id===form.paymentMethod).bankName}</p>}{paymentMethods.find(m=>m.id===form.paymentMethod)?.accountTitle&&<p>Account title: {paymentMethods.find(m=>m.id===form.paymentMethod).accountTitle}</p>}{paymentMethods.find(m=>m.id===form.paymentMethod)?.accountNumber&&<p>Account / IBAN: {paymentMethods.find(m=>m.id===form.paymentMethod).accountNumber}</p>}{paymentMethods.find(m=>m.id===form.paymentMethod)?.instructions&&<p>{paymentMethods.find(m=>m.id===form.paymentMethod).instructions}</p>}<small>Payment approval SecureDrop admin ki verification ke baad hogi.</small></div><label>Amount paid (PKR)<input type="number" min="1" step="1" name="paymentAmount" value={form.paymentAmount} onChange={updateField} required/></label><label>Transaction / reference ID<input name="transactionId" value={form.transactionId} onChange={updateField} required placeholder="Bank / wallet reference"/></label><label className="wide">Payment proof (image only)<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0]||null;if(file&&(file.size>5*1024*1024||!file.type.startsWith('image/'))){setPaymentProof(null);e.target.value='';setNotice('Receipt image 5 MB se chhoti honi chahiye. PDF supported nahi hai.');return;}setPaymentProof(file);}} required/><small>Image max 5 MB. It is compressed and saved as Base64 in the booking database (not Firebase Storage).</small></label></>}
        <label className="wide">Additional instructions <textarea name="notes" value={form.notes} onChange={updateField} placeholder="Any timing or travel details we should know?"/></label></div>
        <button className="primary submit" disabled={busy}>{busy?'Sending request…':'Submit booking request'} <ArrowRight size={18}/></button><p className="formDisclaimer">Submitting sends your enquiry to SecureDrop and opens WhatsApp for confirmation. Choose cash to pay the driver directly, or online transfer and share proof with our team. Booking and payment are confirmed by SecureDrop.</p>{notice&&<p className="notice" role="status">{notice}</p>}
      </form></div></section>

      <section className="about section" id="about"><div className="wrap aboutGrid"><div><div className="eyebrow dark">ROOTED IN GILGIT</div><h2>Local journeys.<br/><em>Lasting trust.</em></h2></div><div><p>SecureDrop is being built around a simple belief: dependable transport can make education, work and family life more accessible. We want every passenger to feel heard, respected and informed.</p><p>Have a route in mind or want to discuss a monthly arrangement? Reach out and let's plan it together.</p><button className="textlink" onClick={()=>scrollTo('contact')}>Get in touch <ArrowRight size={16}/></button></div></div></section>
    </main>

    <footer id="contact"><div className="wrap footerMain"><div className="footerBrand"><a className="brand lightBrand" href="#"><span className="brandmark"><ShieldCheck size={25}/></span><span>SECURE<span className="gold">DROP</span><small>SAFE RIDES. PEACE OF MIND.</small></span></a><p>Thoughtful everyday transport for the people and families of Gilgit.</p><div className="socials"><a href="https://www.instagram.com/securedroptravels/" aria-label="Instagram"><Instagram/></a><a href="https://www.facebook.com/securedroptravels" aria-label="Facebook"><Facebook/></a></div></div>
      <div><h4>Explore</h4><a onClick={()=>scrollTo('packages')}>Packages</a><a onClick={()=>scrollTo('safety')}>Our promise</a><a onClick={()=>scrollTo('booking')}>Seat registration</a></div>
      <div><h4>Contact</h4><p>Main Gate KIU, Nomal Road,<br/>Gilgit, 15100</p><a href="tel:+923119933029">+92 311 9933029</a><a href="tel:+923554564329">+92 355 4564329</a><a href="mailto:securedrop.smc.pvt@gmail.com">securedrop.smc.pvt@gmail.com</a></div>
      <div><h4>Need a ride?</h4><p>Tell us your route and preferred shift. We'll help you find the right option.</p><a className="footerWhatsapp" href="https://wa.me/923119933029">Chat on WhatsApp <ArrowRight size={15}/></a></div>
    </div><div className="footerBottom"><div className="wrap"><span>© {new Date().getFullYear()} SecureDrop. All rights reserved.</span><span>Made for Gilgit, with care.</span></div></div></footer>

    <a className="floatWhats" href="https://wa.me/923119933029?text=Assalam-o-Alaikum%20SecureDrop%2C%20I%20need%20transport%20information." target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><Phone size={23}/></a>

    {showLogin&&<div className="modalBackdrop" onClick={()=>setShowLogin(false)}><form className="modal" onClick={e=>e.stopPropagation()} onSubmit={doLogin}><button type="button" className="modalClose" onClick={()=>{setShowLogin(false);setNotice('')}}><X/></button><div className="eyebrow dark">SECUREDROP ACCOUNT</div><h3>{authMode==='register'?'Create customer account':authMode==='reset'?'Reset your password':'Sign in to SecureDrop'}</h3>{authMode==='register'&&<label>Full name<input value={registerName} onChange={e=>setRegisterName(e.target.value)} required/></label>}<label>Email<input type="email" autoComplete="email" value={login.email} onChange={e=>setLogin({...login,email:e.target.value})} required/></label>{authMode!=='reset'&&<label>Password<input type="password" autoComplete={authMode==='register'?'new-password':'current-password'} value={login.password} onChange={e=>setLogin({...login,password:e.target.value})} minLength={6} required/></label>}{notice&&<p className="authNotice" role="status">{notice}</p>}<button className="primary submit" disabled={busy}>{busy?'Please wait…':authMode==='register'?'Create account':authMode==='reset'?'Send reset link':'Sign in'} <ArrowRight size={17}/></button>{authMode==='login'&&<button type="button" className="textlink authForgot" onClick={()=>{setNotice('');setAuthMode('reset')}}>Forgot password?</button>}{authMode==='reset'?<button type="button" className="textlink" onClick={()=>{setNotice('');setAuthMode('login')}}>Back to sign in</button>:<><small>Admin accounts open the admin dashboard. Customer accounts open the customer area. Admin access is granted separately.</small><button type="button" className="textlink" onClick={()=>{setNotice('');setAuthMode(authMode==='register'?'login':'register')}}>{authMode==='register'?'Already have an account? Sign in':'New to SecureDrop? Create an account'}</button></>}</form></div>}

    {customerOpen&&user&&!admin&&<div className="modalBackdrop customerBackdrop"><section className="modal customerDashboard"><button type="button" className="modalClose" onClick={()=>setCustomerOpen(false)}><X/></button><div className="eyebrow dark">CUSTOMER AREA</div><h3>Welcome{user.displayName?`, ${user.displayName}`:''}</h3><p>{user.email}</p><h4>Your bookings</h4>{customerBookings.length===0?<p className="empty">Your account-linked bookings will appear here. Sign in before booking to see your request here.</p>:customerBookings.map(b=>{const stage=bookingStage(b.status);return <article className="customerBooking" key={b.id}><div className="customerBookingHead"><b>{b.pickup} → {b.dropoff}</b><span className={'status '+(b.status||'pending')}>{b.status||'pending'}</span></div><small>{b.category} · {b.shift} · {b.seats} seat(s)</small>{stage>=0&&<div className="customerProgress" aria-label={stage===2?'Booking confirmed':'Booking awaiting confirmation'}><span className="done"/><span className={stage>=2?'done':''}/><span className={stage>=2?'done':''}/></div>}<p className="customerStatusNote">{bookingStageLabel(b.status)}</p><small>Payment: {paymentLabel(b.paymentStatus)}</small><small>{b.paymentMethod==='cash'?'Cash to driver':'Online payment · PKR '+(b.paymentAmount||'—')}</small><small>{b.transactionId?'Reference: '+b.transactionId:''}</small><small>{b.updatedAt?'Last booking update: '+new Date(b.updatedAt).toLocaleString():''}</small></article>})}<button className="secondary" onClick={()=>{setCustomerOpen(false);signOut(auth)}}>Sign out</button></section></div>}
    {adminOpen&&admin&&<AdminWorkspace bookings={bookings} changeStatus={changeStatus} changePaymentStatus={changePaymentStatus} currentUser={user} changeCredentials={changeAdminCredentials} onClose={()=>setAdminOpen(false)} onSignOut={()=>signOut(auth)}/>}
    {adminOpen&&user&&!admin&&<div className="adminDenied"><button onClick={()=>setAdminOpen(false)}><X/></button><h3>Admin permission required</h3><p>This account is signed in, but it is not listed as an active SecureDrop admin.</p></div>}
  </div>
}
export default App;