import { useEffect, useState } from 'react';
import { onValue, push, ref, remove, set, update } from 'firebase/database';
import { CarFront, MapPinned, CreditCard, ClipboardList, Plus, Trash2, X, LogOut, RefreshCw, Settings } from 'lucide-react';
import { database } from './firebase';

const tabs = [
  { id: 'bookings', label: 'Bookings', icon: ClipboardList },
  { id: 'vehicles', label: 'Vehicles & drivers', icon: CarFront },
  { id: 'routes', label: 'Routes', icon: MapPinned },
  { id: 'payments', label: 'Monthly payments', icon: CreditCard },
  { id: 'settings', label: 'Admin settings', icon: Settings },
];

export default function AdminWorkspace({ bookings, changeStatus, changePaymentStatus, currentUser, changeCredentials, onClose, onSignOut }) {
  const [tab, setTab] = useState('bookings');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState('all');
  const filteredBookings = bookings.filter(b => {
    const term = bookingSearch.trim().toLowerCase();
    const matchesText = !term || [b.fullName,b.phone,b.email,b.pickup,b.dropoff,b.transactionId].some(value => String(value || '').toLowerCase().includes(term));
    const matchesStatus = bookingFilter === 'all' || (bookingFilter === 'payment_review' ? ['under_review','proof_uploading'].includes(b.paymentStatus) : (b.status || 'pending') === bookingFilter);
    return matchesText && matchesStatus;
  });
  const verifiedOnlineTotal = bookings.filter(b => b.paymentStatus === 'paid').reduce((sum,b) => sum + (Number(b.paymentAmount) || 0), 0);
  const shareBookingUpdate = b => {
    const message = 'Assalam-o-Alaikum ' + (b.fullName || 'Customer') + '! SecureDrop booking update:\nRoute: ' + (b.pickup || '') + ' → ' + (b.dropoff || '') + '\nShift: ' + (b.shift || '') + '\nBooking status: ' + (b.status || 'pending') + '\nPayment status: ' + (b.paymentStatus || 'pending') + '\nFor help, contact SecureDrop.';
    const phone = String(b.phone || '').replace(/\D/g, '').replace(/^0/, '92');
    window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
  };
  const [vehicles, setVehicles] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentMethods,setPaymentMethods]=useState([]);
  const [paymentSubmissions,setPaymentSubmissions]=useState([]);
  const [methodForm,setMethodForm]=useState({label:'',bankName:'',accountTitle:'',accountNumber:'',instructions:'',active:true});
  const [editingMethod,setEditingMethod]=useState('');
  const [forms, setForms] = useState({
    vehicles: { name: '', registration: '', seats: '', driver: '', driverPhone: '', status: 'available', firstAid: false },
    routes: { name: '', pickup: '', dropoff: '', shift: 'Morning', active: true, notes: '' },
    payments: { passenger: '', phone: '', month: new Date().toISOString().slice(0, 7), amount: '', method: 'cash', status: 'pending', reference: '' }
  });
  const [editing, setEditing] = useState({ vehicles: '', routes: '', payments: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [credentialForm,setCredentialForm]=useState({currentPassword:'',newEmail:'',newPassword:''});

  useEffect(() => {
    const unsubscribers = [
      onValue(ref(database, 'fleet'), snap => setVehicles(Object.entries(snap.val() || {}).map(([id, item]) => ({ id, ...item })))),
      onValue(ref(database, 'routes'), snap => setRoutes(Object.entries(snap.val() || {}).map(([id, item]) => ({ id, ...item })))),
      onValue(ref(database, 'payments'), snap => setPayments(Object.entries(snap.val() || {}).map(([id, item]) => ({ id, ...item })).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0)))),
      onValue(ref(database, 'paymentMethods'), snap => setPaymentMethods(Object.entries(snap.val() || {}).map(([id,item])=>({id,...item})))),
      onValue(ref(database, 'bookings'), snap => setPaymentSubmissions(Object.entries(snap.val()||{}).map(([id,item])=>({id,...item})).filter(item=>item.paymentMethod!=='cash' && (item.paymentProofData || item.paymentProofUrl || item.paymentStatus==='under_review' || item.paymentStatus==='proof_uploading')).sort((a,b)=>(b.paymentSubmittedAt||b.createdAt||0)-(a.paymentSubmittedAt||a.createdAt||0))))
    ];
    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, []);

  const setField = (group, name, value) => setForms(old => ({ ...old, [group]: { ...old[group], [name]: value } }));
  const resetForm = group => {
    const defaults = {
      vehicles: { name: '', registration: '', seats: '', driver: '', driverPhone: '', status: 'available', firstAid: false },
      routes: { name: '', pickup: '', dropoff: '', shift: 'Morning', active: true, notes: '' },
      payments: { passenger: '', phone: '', month: new Date().toISOString().slice(0, 7), amount: '', method: 'cash', status: 'pending', reference: '' }
    };
    setForms(old => ({ ...old, [group]: defaults[group] }));
    setEditing(old => ({ ...old, [group]: '' }));
  };
  async function save(group, event) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const collection = group === 'vehicles' ? 'fleet' : group;
      const payload = { ...forms[group], updatedAt: Date.now() };
      if (editing[group]) await update(ref(database, collection + '/' + editing[group]), payload);
      else await set(push(ref(database, collection)), { ...payload, createdAt: Date.now() });
      resetForm(group);
    } catch (e) { setError('Save nahi ho saka. Firebase permissions aur connection check karein.'); }
    finally { setSaving(false); }
  }
  function edit(group, item) {
    setForms(old => ({ ...old, [group]: { ...old[group], ...item } }));
    setEditing(old => ({ ...old, [group]: item.id }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function erase(group, id) {
    if (!window.confirm('Kya aap is record ko delete karna chahte hain?')) return;
    const collection = group === 'vehicles' ? 'fleet' : group;
    try { await remove(ref(database, collection + '/' + id)); }
    catch { setError('Delete nahi ho saka. Firebase permissions check karein.'); }
  }
  async function savePaymentMethod(event){event.preventDefault();setSaving(true);setError('');try{const payload={...methodForm,updatedAt:Date.now()};if(editingMethod) await update(ref(database,`paymentMethods/${editingMethod}`),payload);else await set(push(ref(database,'paymentMethods')),{...payload,createdAt:Date.now()});setMethodForm({label:'',bankName:'',accountTitle:'',accountNumber:'',instructions:'',active:true});setEditingMethod('');}catch(e){setError('Payment method save nahi hua. Firebase permissions check karein.');}finally{setSaving(false);}}
  async function reviewPayment(item,status){try{await update(ref(database,`bookings/${item.id}`),{paymentStatus:status,paymentReviewedAt:Date.now(),paymentReviewedBy:currentUser?.uid||''});}catch(e){setError('Payment status update nahi hua.');}}
  const money = value => value ? 'PKR ' + Number(value).toLocaleString('en-PK') : 'Not set';
  async function saveCredentials(event){ event.preventDefault(); setSaving(true); setError(''); try { await changeCredentials(credentialForm); setCredentialForm({currentPassword:'',newEmail:'',newPassword:''}); setError('Account credentials updated. If email changed, confirm the new address if Firebase requests it.'); } catch(e){ setError(e.code==='auth/wrong-password'?'Current password is incorrect.':'Could not update credentials. Please sign in again and check Firebase Authentication settings.'); } finally { setSaving(false); } }

  return <section className="adminPanel">
    <div className="adminHead"><div><span className="eyebrow dark">SECUREDROP OPERATIONS</span><h2>Management dashboard</h2></div><div className="adminActions"><button className="secondary" onClick={onClose}><X size={15}/> Close</button><button className="secondary" onClick={onSignOut}><LogOut size={15}/> Sign out</button></div></div>
    <div className="adminStats">
      <div><b>{bookings.length}</b><small>Total enquiries</small></div>
      <div><b>{bookings.filter(b=>b.status==='pending').length}</b><small>Pending</small></div>
      <div><b>{bookings.filter(b=>b.status==='confirmed').length}</b><small>Confirmed</small></div>
      <div><b>{paymentSubmissions.filter(p=>p.paymentStatus==='under_review'||p.paymentStatus==='proof_uploading').length}</b><small>Payments to review</small></div>
      <div><b>{vehicles.length}</b><small>Fleet records</small></div><div><b>PKR {verifiedOnlineTotal.toLocaleString('en-PK')}</b><small>Verified online payments</small></div>
    </div>
    <nav className="adminTabs">{tabs.map(({id,label,icon:Icon})=><button key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);setError('')}}><Icon size={16}/>{label}</button>)}</nav>
    {error && <p className="adminError" role="alert">{error}</p>}
    {tab==='bookings' && <div className="tableWrap"><div className="adminSectionTitle"><h3>Booking enquiries</h3><span>{filteredBookings.length} of {bookings.length} · Live updates</span></div><div className="bookingTools"><input aria-label="Search bookings" value={bookingSearch} onChange={e=>setBookingSearch(e.target.value)} placeholder="Search name, phone, route or reference…"/><select aria-label="Filter bookings" value={bookingFilter} onChange={e=>setBookingFilter(e.target.value)}><option value="all">All bookings</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option><option value="payment_review">Payment review</option></select></div><table><thead><tr><th>Passenger</th><th>Route</th><th>Shift</th><th>Seats</th><th>Payment choice</th><th>Payment status</th><th>Booking</th></tr></thead><tbody>{filteredBookings.map(b=><tr key={b.id}><td><b>{b.fullName}</b><small>{b.phone}</small><small>{b.category}</small></td><td>{b.pickup} → {b.dropoff}</td><td>{b.shift}</td><td>{b.seats}</td><td>{b.paymentMethod==='online'?'Online transfer':'Cash to driver'}</td><td><select value={b.paymentStatus||(b.paymentMethod==='online'?'awaiting_online':'awaiting_cash')} onChange={e=>changePaymentStatus(b.id,e.target.value)}><option value="awaiting_cash">Cash to collect</option><option value="awaiting_online">Online proof pending</option><option value="paid">Paid / verified</option></select></td><td><span className={'status '+b.status}>{b.status || 'pending'}</span><select value={b.status||'pending'} onChange={e=>changeStatus(b.id,e.target.value)}><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select><button type="button" className="bookingWhats" disabled={!b.phone} title={!b.phone?"No customer phone number on this booking":""} onClick={()=>shareBookingUpdate(b)}>WhatsApp update</button></td></tr>)}</tbody></table>{filteredBookings.length===0&&<p className="empty">{bookings.length===0?'Abhi koi booking enquiry nahi hai.':'No bookings match this search or filter.'}</p>}</div>}
    {tab==='vehicles' && <div className="adminModule">
      <form className="adminEditor" onSubmit={e=>save('vehicles',e)}><div className="adminSectionTitle"><h3>{editing.vehicles?'Edit vehicle':'Add vehicle & driver'}</h3><CarFront size={18}/></div><div className="adminFields">
        <label>Vehicle name / model<input required value={forms.vehicles.name} onChange={e=>setField('vehicles','name',e.target.value)} placeholder="e.g. Vehicle model"/></label>
        <label>Registration number<input value={forms.vehicles.registration} onChange={e=>setField('vehicles','registration',e.target.value)} placeholder="Registration"/></label>
        <label>Seat capacity<input type="number" min="1" value={forms.vehicles.seats} onChange={e=>setField('vehicles','seats',e.target.value)} placeholder="Seats"/></label>
        <label>Driver name<input value={forms.vehicles.driver} onChange={e=>setField('vehicles','driver',e.target.value)} placeholder="Driver name"/></label>
        <label>Driver phone<input type="tel" value={forms.vehicles.driverPhone} onChange={e=>setField('vehicles','driverPhone',e.target.value)} placeholder="Phone"/></label>
        <label>Availability<select value={forms.vehicles.status} onChange={e=>setField('vehicles','status',e.target.value)}><option value="available">Available</option><option value="assigned">Assigned</option><option value="maintenance">Maintenance</option></select></label>
        <label className="checkLabel"><input type="checkbox" checked={forms.vehicles.firstAid} onChange={e=>setField('vehicles','firstAid',e.target.checked)}/> First-aid kit checked</label>
      </div><div className="adminFormActions"><button className="primary" disabled={saving}><Plus size={15}/>{saving?'Saving…':'Save vehicle'}</button>{editing.vehicles&&<button type="button" className="secondary" onClick={()=>resetForm('vehicles')}>Cancel edit</button>}</div></form>
      <div className="adminRecords">{vehicles.map(v=><article key={v.id}><div><b>{v.name}</b><small>{v.registration||'No registration'} · {v.seats||'—'} seats · Driver: {v.driver||'Not assigned'}</small><small>{v.driverPhone||''} · {v.firstAid?'First-aid checked':'First-aid not confirmed'}</small></div><span className={'status '+(v.status==='available'?'confirmed':'pending')}>{v.status}</span><button className="iconAction" onClick={()=>edit('vehicles',v)} aria-label="Edit"><RefreshCw size={15}/></button><button className="iconAction danger" onClick={()=>erase('vehicles',v.id)} aria-label="Delete"><Trash2 size={15}/></button></article>)}{!vehicles.length&&<p className="empty">Abhi fleet record add nahi hua.</p>}</div>
    </div>}
    {tab==='routes' && <div className="adminModule">
      <form className="adminEditor" onSubmit={e=>save('routes',e)}><div className="adminSectionTitle"><h3>{editing.routes?'Edit route':'Add route / shift'}</h3><MapPinned size={18}/></div><div className="adminFields">
        <label>Route title<input required value={forms.routes.name} onChange={e=>setField('routes','name',e.target.value)} placeholder="Route name"/></label>
        <label>Pickup area<input required value={forms.routes.pickup} onChange={e=>setField('routes','pickup',e.target.value)} placeholder="Pickup"/></label>
        <label>Drop-off point<input required value={forms.routes.dropoff} onChange={e=>setField('routes','dropoff',e.target.value)} placeholder="Drop-off"/></label>
        <label>Shift<select value={forms.routes.shift} onChange={e=>setField('routes','shift',e.target.value)}><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>
        <label className="wide">Notes<input value={forms.routes.notes} onChange={e=>setField('routes','notes',e.target.value)} placeholder="Optional route notes"/></label>
        <label className="checkLabel"><input type="checkbox" checked={forms.routes.active} onChange={e=>setField('routes','active',e.target.checked)}/> Route active</label>
      </div><div className="adminFormActions"><button className="primary" disabled={saving}><Plus size={15}/>{saving?'Saving…':'Save route'}</button>{editing.routes&&<button type="button" className="secondary" onClick={()=>resetForm('routes')}>Cancel edit</button>}</div></form>
      <div className="adminRecords">{routes.map(r=><article key={r.id}><div><b>{r.name}</b><small>{r.pickup} → {r.dropoff} · {r.shift}</small><small>{r.notes||'No additional notes'}</small></div><span className={'status '+(r.active?'confirmed':'cancelled')}>{r.active?'Active':'Inactive'}</span><button className="iconAction" onClick={()=>edit('routes',r)} aria-label="Edit"><RefreshCw size={15}/></button><button className="iconAction danger" onClick={()=>erase('routes',r.id)} aria-label="Delete"><Trash2 size={15}/></button></article>)}{!routes.length&&<p className="empty">Abhi route record add nahi hua.</p>}</div>
    </div>}
    {tab==='settings' && <div className="adminModule"><form className="adminEditor" onSubmit={saveCredentials}><div className="adminSectionTitle"><h3>Admin account credentials</h3><Settings size={18}/></div><p>Signed in as: {currentUser?.email||'Admin account'}. Confirm your current password before changing account details.</p><div className="adminFields"><label>Current password<input type="password" required value={credentialForm.currentPassword} onChange={e=>setCredentialForm(v=>({...v,currentPassword:e.target.value}))} autoComplete="current-password"/></label><label>New admin email<input type="email" value={credentialForm.newEmail} onChange={e=>setCredentialForm(v=>({...v,newEmail:e.target.value}))} placeholder="Leave blank to keep current email" autoComplete="email"/></label><label>New password<input type="password" minLength="6" value={credentialForm.newPassword} onChange={e=>setCredentialForm(v=>({...v,newPassword:e.target.value}))} placeholder="Leave blank to keep current password" autoComplete="new-password"/></label></div><div className="adminFormActions"><button className="primary" disabled={saving||(!credentialForm.newEmail&&!credentialForm.newPassword)}>{saving?'Updating…':'Update admin login'}</button></div></form><p className="formDisclaimer">For security, Firebase may require email verification or a fresh sign-in after these changes. Admin privileges remain tied to this account UID.</p></div>}
    {tab==='payments' && <div className="adminModule">
      <section className="adminEditor"><div className="adminSectionTitle"><h3>{editingMethod?'Update online payment method':'Customer online payment methods'}</h3><CreditCard size={18}/></div><p>Add or update bank / wallet transfer details shown to customers during booking. Do not enter passwords, PINs or OTPs.</p><form onSubmit={savePaymentMethod}><div className="adminFields"><label>Method label<input required value={methodForm.label} onChange={e=>setMethodForm(v=>({...v,label:e.target.value}))} placeholder="e.g. Bank transfer / Easypaisa"/></label><label>Bank / wallet name<input value={methodForm.bankName} onChange={e=>setMethodForm(v=>({...v,bankName:e.target.value}))}/></label><label>Account title<input value={methodForm.accountTitle} onChange={e=>setMethodForm(v=>({...v,accountTitle:e.target.value}))}/></label><label>Account number / IBAN<input value={methodForm.accountNumber} onChange={e=>setMethodForm(v=>({...v,accountNumber:e.target.value}))}/></label><label className="wide">Instructions<input value={methodForm.instructions} onChange={e=>setMethodForm(v=>({...v,instructions:e.target.value}))} placeholder="Transfer first, then upload receipt"/></label></div><div className="adminFormActions"><button className="primary" disabled={saving}><Plus size={15}/>{editingMethod?'Save changes':'Add payment method'}</button>{editingMethod&&<button type="button" className="secondary" onClick={()=>{setEditingMethod('');setMethodForm({label:'',bankName:'',accountTitle:'',accountNumber:'',instructions:'',active:true});}}>Cancel</button>}</div></form><div className="adminRecords">{paymentMethods.map(m=><article key={m.id}><div><b>{m.label}</b><small>{m.bankName} · {m.accountTitle} · {m.accountNumber}</small><small>{m.instructions}</small></div><span className={'status '+(m.active===false?'cancelled':'confirmed')}>{m.active===false?'Inactive':'Active'}</span><button className="iconAction" onClick={()=>{setEditingMethod(m.id);setMethodForm({label:m.label||'',bankName:m.bankName||'',accountTitle:m.accountTitle||'',accountNumber:m.accountNumber||'',instructions:m.instructions||'',active:m.active!==false});}} aria-label="Edit payment method"><RefreshCw size={15}/></button><button className="iconAction" onClick={()=>update(ref(database,`paymentMethods/${m.id}`),{active:m.active===false?true:false})}>{m.active===false?'Enable':'Disable'}</button><button className="iconAction danger" onClick={()=>{if(window.confirm('Delete this payment method?'))remove(ref(database,`paymentMethods/${m.id}`));}} aria-label="Delete"><Trash2 size={15}/></button></article>)}{!paymentMethods.length&&<p className="empty">Add your first customer payment method above.</p>}</div></section>
      <section className="adminEditor"><div className="adminSectionTitle"><h3>Online payment proof review</h3><span>{paymentSubmissions.length} submissions</span></div><div className="paymentReviewList">{paymentSubmissions.map(p=><article key={p.id}><div className="paymentReviewInfo"><b>{p.fullName||p.passenger||'Customer'} · {money(p.paymentAmount)}</b><small>{p.phone} · {p.pickup||''} → {p.dropoff||''}</small><small>Method: {paymentMethods.find(m=>m.id===p.paymentMethod)?.label||p.paymentMethod} · Ref: {p.transactionId||'Not supplied'}</small><small>Status: {p.paymentStatus}</small>{p.paymentProofData&&<a href={p.paymentProofData} target="_blank" rel="noreferrer"><img src={p.paymentProofData} alt="Customer payment receipt" loading="lazy" style={{display:'block',maxWidth:'220px',maxHeight:'220px',objectFit:'contain',marginTop:'10px',borderRadius:'10px'}}/>View receipt image ↗</a>}{!p.paymentProofData&&p.paymentProofUrl&&<a href={p.paymentProofUrl} target="_blank" rel="noreferrer">Open previous uploaded proof ↗</a>}</div><div className="paymentReviewActions"><button className="primary" disabled={p.paymentStatus==='paid'} onClick={()=>reviewPayment(p,'paid')}>Approve</button><button className="secondary" disabled={p.paymentStatus==='rejected'} onClick={()=>reviewPayment(p,'rejected')}>Reject</button></div></article>)}{!paymentSubmissions.length&&<p className="empty">No online payment proofs submitted yet.</p>}</div></section>
      <form className="adminEditor" onSubmit={e=>save('payments',e)}><div className="adminSectionTitle"><h3>{editing.payments?'Edit payment':'Record monthly payment'}</h3><CreditCard size={18}/></div><div className="adminFields">
        <label>Passenger name<input required value={forms.payments.passenger} onChange={e=>setField('payments','passenger',e.target.value)} placeholder="Passenger name"/></label>
        <label>Phone<input value={forms.payments.phone} onChange={e=>setField('payments','phone',e.target.value)} placeholder="Contact number"/></label>
        <label>Billing month<input type="month" required value={forms.payments.month} onChange={e=>setField('payments','month',e.target.value)}/></label>
        <label>Amount (PKR)<input type="number" min="0" required value={forms.payments.amount} onChange={e=>setField('payments','amount',e.target.value)} placeholder="Amount"/></label>
        <label>Payment method<select value={forms.payments.method} onChange={e=>setField('payments','method',e.target.value)}><option value="cash">Cash to driver</option><option value="online">Online transfer</option></select></label>
        <label>Payment status<select value={forms.payments.status} onChange={e=>setField('payments','status',e.target.value)}><option value="pending">Pending</option><option value="paid">Paid</option><option value="overdue">Overdue</option></select></label>
        <label>Receipt / reference<input value={forms.payments.reference} onChange={e=>setField('payments','reference',e.target.value)} placeholder="Optional reference"/></label>
      </div><div className="adminFormActions"><button className="primary" disabled={saving}><Plus size={15}/>{saving?'Saving…':'Save payment'}</button>{editing.payments&&<button type="button" className="secondary" onClick={()=>resetForm('payments')}>Cancel edit</button>}</div></form>
      <div className="tableWrap"><table><thead><tr><th>Passenger</th><th>Month</th><th>Amount</th><th>Method</th><th>Status</th><th>Reference</th><th>Actions</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td><b>{p.passenger}</b><small>{p.phone}</small></td><td>{p.month}</td><td>{money(p.amount)}</td><td>{p.method==='online'?'Online':'Cash'}</td><td><span className={'status '+(p.status==='paid'?'confirmed':p.status==='overdue'?'cancelled':'pending')}>{p.status}</span></td><td>{p.reference||'—'}</td><td><button className="iconAction" onClick={()=>edit('payments',p)} aria-label="Edit"><RefreshCw size={15}/></button><button className="iconAction danger" onClick={()=>erase('payments',p.id)} aria-label="Delete"><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!payments.length&&<p className="empty">Abhi payment record nahi hai.</p>}</div>
    </div>}
  </section>;
}
