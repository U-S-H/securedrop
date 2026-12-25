import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { get, onValue, push, ref, set, update } from 'firebase/database';
import { ArrowRight, ShieldCheck, Clock3, MapPin, Users, Menu, X, Phone, Instagram, Facebook, CheckCircle2, CarFront, HeartHandshake, LifeBuoy, ChevronDown, LockKeyhole, LogOut, CalendarDays } from 'lucide-react';
import { auth, database } from './firebase';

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

function App(){
  const [menu,setMenu]=useState(false);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [user,setUser]=useState(null);
  const [admin,setAdmin]=useState(false);
  const [adminOpen,setAdminOpen]=useState(false);
  const [bookings,setBookings]=useState([]);
  const [form,setForm]=useState({fullName:'',phone:'',category:categories[0],pickup:areas[0],dropoff:'',shift:shifts[0],seats:'1',notes:''});
  const [login,setLogin]=useState({email:'',password:''});
  const [showLogin,setShowLogin]=useState(false);

  useEffect(()=>onAuthStateChanged(auth,async current=>{
    setUser(current);
    setAdmin(false);
    if(current){
      try { const snap=await get(ref(database,`admins/${current.uid}`)); setAdmin(snap.exists() && snap.val()?.active !== false); }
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

  const updateField=(e)=>setForm(p=>({...p,[e.target.name]:e.target.value}));
  const waMessage=useMemo(()=>`Assalam-o-Alaikum SecureDrop! I would like to enquire about a seat.\n\nName: ${form.fullName}\nPhone: ${form.phone}\nCategory: ${form.category}\nPickup: ${form.pickup}\nDrop-off: ${form.dropoff}\nShift: ${form.shift}\nSeats: ${form.seats}\nNotes: ${form.notes||'None'}`,[form]);
  async function submitBooking(e){
    e.preventDefault(); setBusy(true); setNotice('');
    const booking={...form,status:'pending',createdAt:Date.now()};
    try {
      const bookingRef=push(ref(database,'bookings'));
      await set(bookingRef,booking);
      setNotice('Your request has been saved. WhatsApp will open so you can confirm the details with our team.');
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(waMessage)}`,'_blank','noopener,noreferrer');
      setForm({fullName:'',phone:'',category:categories[0],pickup:areas[0],dropoff:'',shift:shifts[0],seats:'1',notes:''});
    } catch(err) {
      setNotice('We could not save your request to the booking system. Please contact us on WhatsApp to book directly.');
      window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(waMessage)}`,'_blank','noopener,noreferrer');
    } finally { setBusy(false); }
  }
  async function doLogin(e){
    e.preventDefault(); setBusy(true); setNotice('');
    try { await signInWithEmailAndPassword(auth,login.email,login.password); setShowLogin(false); setAdminOpen(true); }
    catch { setNotice('Login failed. Please check your admin email and password.'); }
    finally { setBusy(false); }
  }
  async function changeStatus(id,status){ await update(ref(database,`bookings/${id}`),{status,updatedAt:Date.now()}); }
  const scrollTo=(id)=>{setMenu(false);document.getElementById(id)?.scrollIntoView({behavior:'smooth'});};

  return <div>
    <div className="topline"><div className="wrap topinner"><span><MapPin size={14}/> Main Gate KIU, Nomal Road, Gilgit</span><span><Phone size={14}/> +92 311 9933029</span></div></div>
    <header className="header"><div className="wrap nav">
      <a className="brand" href="#"><span className="brandmark"><ShieldCheck size={25}/></span><span>SECURE<span className="gold">DROP</span><small>SAFE RIDES. PEACE OF MIND.</small></span></a>
      <button className="mobileToggle" onClick={()=>setMenu(!menu)} aria-label="Toggle menu">{menu?<X/>:<Menu/>}</button>
      <nav className={menu?'navlinks open':'navlinks'}><a onClick={()=>scrollTo('home')}>Home</a><a onClick={()=>scrollTo('packages')}>Packages</a><a onClick={()=>scrollTo('safety')}>Our Promise</a><a onClick={()=>scrollTo('about')}>About</a><a onClick={()=>scrollTo('contact')}>Contact</a><button className="navcta" onClick={()=>scrollTo('booking')}>Book a Seat <ArrowRight size={16}/></button></nav>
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

      <section className="safety" id="safety"><div className="wrap safetyGrid"><div className="safetyVisual"><div className="safetyCard"><ShieldCheck size={38}/><span>YOUR JOURNEY MATTERS</span><b>Care is part<br/>of the ride.</b><small>SecureDrop · Gilgit</small></div></div><div className="safetyCopy"><div className="eyebrow">THE SECUREDROP PROMISE</div><h2>More than a ride.<br/><em>Peace of mind.</em></h2><p>We believe everyday transport should feel considered, respectful and dependable. We aim to make it easier for people in Gilgit to get where they need to go.</p><div className="promiseList"><div><ShieldCheck/><span><b>Safety-led approach</b><small>We prioritise responsible journeys and clear communication.</small></span></div><div><CarFront/><span><b>Vehicle care</b><small>Vehicle condition and readiness matter on every route.</small></span></div><div><LifeBuoy/><span><b>Preparedness</b><small>We value first-aid readiness and practical emergency planning.</small></span></div><div><HeartHandshake/><span><b>Community connection</b><small>Building trusted relationships across Gilgit.</small></span></div></div></div></div></section>

      <section className="bookingSection" id="booking"><div className="wrap bookingGrid"><div className="bookingIntro"><div className="eyebrow dark">LET'S GET YOU MOVING</div><h2>One simple step<br/>to a <em>better commute.</em></h2><p>Share a few details and our team will follow up to confirm availability, route and package details.</p><div className="bookingHelp"><span><Phone/></span><div><small>Prefer to talk?</small><b>+92 311 9933029</b><a href="https://wa.me/923119933029">Message us on WhatsApp ↗</a></div></div></div>
      <form className="bookingForm" onSubmit={submitBooking}><div className="formTitle"><div><span>SEAT REGISTRATION</span><h3>Book your seat</h3></div><span className="secureTag"><LockKeyhole size={13}/> Secure enquiry</span></div>
        <div className="fields"><label>Full name<input name="fullName" value={form.fullName} onChange={updateField} placeholder="Your full name" required/></label><label>Phone / WhatsApp<input name="phone" type="tel" value={form.phone} onChange={updateField} placeholder="+92 3XX XXXXXXX" required/></label>
        <label className="wide">Rider category<select name="category" value={form.category} onChange={updateField}>{categories.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Pickup area<select name="pickup" value={form.pickup} onChange={updateField}>{areas.map(x=><option key={x}>{x}</option>)}</select></label><label>Drop-off point<input name="dropoff" value={form.dropoff} onChange={updateField} placeholder="Where are you going?" required/></label>
        <label>Preferred shift<select name="shift" value={form.shift} onChange={updateField}>{shifts.map(x=><option key={x}>{x}</option>)}</select></label><label>Number of seats<select name="seats" value={form.seats} onChange={updateField}>{[1,2,3,4,5,6].map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="wide">Additional instructions <textarea name="notes" value={form.notes} onChange={updateField} placeholder="Any timing or travel details we should know?"/></label></div>
        <button className="primary submit" disabled={busy}>{busy?'Sending request…':'Submit booking request'} <ArrowRight size={18}/></button><p className="formDisclaimer">Submitting sends your enquiry to SecureDrop and opens WhatsApp for confirmation. A booking is not confirmed until our team responds.</p>{notice&&<p className="notice" role="status">{notice}</p>}
      </form></div></section>

      <section className="about section" id="about"><div className="wrap aboutGrid"><div><div className="eyebrow dark">ROOTED IN GILGIT</div><h2>Local journeys.<br/><em>Lasting trust.</em></h2></div><div><p>SecureDrop is being built around a simple belief: dependable transport can make education, work and family life more accessible. We want every passenger to feel heard, respected and informed.</p><p>Have a route in mind or want to discuss a monthly arrangement? Reach out and let's plan it together.</p><button className="textlink" onClick={()=>scrollTo('contact')}>Get in touch <ArrowRight size={16}/></button></div></div></section>
    </main>

    <footer id="contact"><div className="wrap footerMain"><div className="footerBrand"><a className="brand lightBrand" href="#"><span className="brandmark"><ShieldCheck size={25}/></span><span>SECURE<span className="gold">DROP</span><small>SAFE RIDES. PEACE OF MIND.</small></span></a><p>Thoughtful everyday transport for the people and families of Gilgit.</p><div className="socials"><a href="https://www.instagram.com/securedroptravels/" aria-label="Instagram"><Instagram/></a><a href="https://www.facebook.com/securedroptravels" aria-label="Facebook"><Facebook/></a></div></div>
      <div><h4>Explore</h4><a onClick={()=>scrollTo('packages')}>Packages</a><a onClick={()=>scrollTo('safety')}>Our promise</a><a onClick={()=>scrollTo('booking')}>Seat registration</a></div>
      <div><h4>Contact</h4><p>Main Gate KIU, Nomal Road,<br/>Gilgit, 15100</p><a href="tel:+923119933029">+92 311 9933029</a><a href="tel:+923554564329">+92 355 4564329</a><a href="mailto:securedrop.smc.pvt@gmail.com">securedrop.smc.pvt@gmail.com</a></div>
      <div><h4>Need a ride?</h4><p>Tell us your route and preferred shift. We'll help you find the right option.</p><a className="footerWhatsapp" href="https://wa.me/923119933029">Chat on WhatsApp <ArrowRight size={15}/></a></div>
    </div><div className="footerBottom"><div className="wrap"><span>© {new Date().getFullYear()} SecureDrop. All rights reserved.</span><span>Made for Gilgit, with care.</span><button onClick={()=>setShowLogin(true)} className="adminLink">Admin access</button></div></div></footer>

    <a className="floatWhats" href="https://wa.me/923119933029?text=Assalam-o-Alaikum%20SecureDrop%2C%20I%20need%20transport%20information." target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><Phone size={23}/></a>

    {showLogin&&<div className="modalBackdrop" onClick={()=>setShowLogin(false)}><form className="modal" onClick={e=>e.stopPropagation()} onSubmit={doLogin}><button type="button" className="modalClose" onClick={()=>setShowLogin(false)}><X/></button><div className="eyebrow dark">SECUREDROP TEAM</div><h3>Admin sign in</h3><label>Email<input type="email" value={login.email} onChange={e=>setLogin({...login,email:e.target.value})} required/></label><label>Password<input type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})} required/></label><button className="primary submit" disabled={busy}>Sign in <ArrowRight size={17}/></button><small>Admin access is restricted to accounts listed in the Firebase admins collection.</small></form></div>}

    {adminOpen&&admin&&<div className="adminPanel"><div className="adminHead"><div><span className="eyebrow dark">SECUREDROP OPERATIONS</span><h2>Booking enquiries</h2></div><div><button className="secondary" onClick={()=>setAdminOpen(false)}>Close</button> <button className="secondary" onClick={()=>signOut(auth)}><LogOut size={15}/> Sign out</button></div></div><div className="adminStats"><div><b>{bookings.length}</b><small>Total enquiries</small></div><div><b>{bookings.filter(b=>b.status==='pending').length}</b><small>Pending</small></div><div><b>{bookings.filter(b=>b.status==='confirmed').length}</b><small>Confirmed</small></div></div><div className="tableWrap"><table><thead><tr><th>Passenger</th><th>Route</th><th>Shift</th><th>Seats</th><th>Status</th><th>Update</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td><b>{b.fullName}</b><small>{b.phone}</small><small>{b.category}</small></td><td>{b.pickup} → {b.dropoff}</td><td>{b.shift}</td><td>{b.seats}</td><td><span className={'status '+b.status}>{b.status}</span></td><td><select value={b.status||'pending'} onChange={e=>changeStatus(b.id,e.target.value)}><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select></td></tr>)}</tbody></table>{bookings.length===0&&<p className="empty">No booking enquiries yet.</p>}</div></div>}
    {adminOpen&&user&&!admin&&<div className="adminDenied"><button onClick={()=>setAdminOpen(false)}><X/></button><h3>Admin permission required</h3><p>This account is signed in, but it is not listed as an active SecureDrop admin.</p></div>}
  </div>
}
export default App;