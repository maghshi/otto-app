// ===== Session, sign-in and payment =====
const AUTH={user:null,ready:false,meLoaded:false,then:null};
let unsubs=[], meWaiters=[];
const ERR={
  sign_in_required:['سجّل دخولك أول','Please sign in first'], profile_missing:['كمّل تسجيلك أول','Finish signing up first'],
  bad_phone:['رقم الجوال غير صحيح (05XXXXXXXX)','That mobile number is not valid (05XXXXXXXX)'], bad_code:['الرمز غير صحيح','That code is not right'],
  otp_expired:['انتهت صلاحية الرمز — اطلب رمز جديد','The code expired — request a new one'], too_many_requests:['محاولات كثيرة — جرّب بعد شوي','Too many attempts — try again shortly'],
  name_required:['اكتب اسمك','Enter your name'], network:['تأكد من اتصالك بالإنترنت','Check your internet connection'],
  empty_cart:['سلتك فاضية','Your cart is empty'], unavailable:['فيه صنف في سلتك ما عاد متوفر — شيله وكمّل','An item in your cart is no longer available — remove it to continue'],
  unknown_item:['فيه صنف في سلتك ما عاد موجود','An item in your cart no longer exists'], car_details_required:['اكتب نوع السيارة ولونها','Enter your car make and colour'],
  address_required:['اكتب الحي والعنوان','Enter the district and address'], pass_already_active:['اشتراكك شغّال','Your pass is already active'],
  pass_not_running:['اشتراكك مو شغّال حالياً','Your pass is not running'], pass_not_paused:['اشتراكك مو موقف','Your pass is not paused'], no_pauses_left:['خلصت مرات الإيقاف المؤقت','No pauses left'],
  sold_out:['اكتمل العدد لهذا الموعد','That date is fully booked'], bad_date:['اختر تاريخ صحيح','Choose a valid date'], date_passed:['هذا الموعد فات','That date has passed'], bad_seats:['عدد المقاعد غير صحيح','Invalid number of seats'],
  occasion_required:['اختر المناسبة','Choose the occasion'], package_required:['اختر الباقة','Choose a package'],
  payment_mismatch:['مبلغ الدفع ما طابق الطلب — تواصل معنا','The payment did not match the order — please contact us'], not_pending:['هذا الطلب ما يحتاج دفع','This no longer needs payment'],
  bad_credentials:['البريد أو كلمة المرور غير صحيحة','Wrong email or password'], admin_only:['للإداريين فقط','Admins only'],
};
const errMsg=e=>{ const c=String((e&&(e.code||e.message))||''); const m=ERR[c]; return m?L(m[0],m[1]):L('صار خطأ، جرّب مرة ثانية','Something went wrong. Please try again.'); };
const demoNote=()=>API.mode==='mock'?`<p class="note">${L('وضع العرض: بدون خادم — البيانات على هذا الجهاز والدفع تجريبي.','Demo mode: no server — data stays on this device and payment is simulated.')}</p>`:'';
const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||'');
function softRender(){ if(sh&&(sh.kind==='auth'||sh.kind==='pay')) return; if(!sh&&typing()) return; render(); }
async function run(fn,ok){ try{ await fn(); if(ok) toast(ok); }catch(e){ console.error(e); toast(errMsg(e)); } softRender(); }
function openSheetOf(state){ sh=state; drawSheet(); $('#sheet').hidden=false; document.body.style.overflow='hidden'; }

function subsUser(u){
  unsubs.forEach(f=>{ try{ f(); }catch(e){} }); unsubs=[]; AUTH.meLoaded=false;
  Object.assign(S,{profile:null,stamps:0,points:0,freeDrinks:0,orders:[],bookings:[],pass:null});
  if(!u||window.OTTO_ADMIN){ AUTH.meLoaded=true; return; }
  unsubs.push(API.watchMe(d=>{
    if(d){ S.profile={name:d.name,phone:d.phone,id:d.memberId}; S.stamps=d.stamps||0; S.points=d.points||0; S.freeDrinks=d.freeDrinks||0; S.pass=d.pass||null; }
    else { S.profile=null; S.pass=null; }
    AUTH.meLoaded=true; meWaiters.splice(0).forEach(f=>f()); softRender(); }));
  unsubs.push(API.watchOrders(l=>{ S.orders=l.map(o=>({...o,ts:o.createdMs})); softRender(); }));
  unsubs.push(API.watchBookings(l=>{ S.bookings=l; softRender(); }));
}
const waitMe=()=>new Promise(res=>{ if(AUTH.meLoaded) return res(); meWaiters.push(res); setTimeout(res,6000); });
const pause=ms=>new Promise(r=>setTimeout(r,ms));

/** Runs fn once the customer is signed in and has a profile; otherwise opens the sign-in sheet first. */
function needAuth(fn){
  if(AUTH.user&&S.profile) return fn();
  AUTH.then=fn; openSheetOf({kind:'auth',step:AUTH.user?'name':'phone',phone:'',err:'',busy:false});
}
function drawAuth(){
  const s=sh, T={
    phone:[L('سجّل دخولك','Sign in'),L('برقم جوالك — نرسل لك رمز تحقق برسالة.','With your mobile number — we text you a verification code.'),`<label class="f">${L('رقم الجوال','Mobile number')}<input id="aph" type="tel" inputmode="tel" autocomplete="tel" placeholder="05XXXXXXXX" value="${esc(s.phone)}"></label>`,L('أرسل الرمز','Send code')],
    code:[L('رمز التحقق','Verification code'),L(`أرسلناه على ${s.phone}`,`Sent to ${s.phone}`)+(API.otpHint?` · ${L('وضع العرض: الرمز','Demo mode: the code is')} ${API.otpHint}`:''),`<label class="f">${L('الرمز (6 أرقام)','Code (6 digits)')}<input id="acode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr"></label>`,L('تأكيد','Confirm')],
    name:[L('وش اسمك؟','What is your name?'),L('نكتبه على طلبك وعلى بطاقة الولاء.','It goes on your order and your loyalty card.'),`<label class="f">${L('الاسم','Name')}<input id="aname" autocomplete="name" maxlength="60"></label>`,L('يلا','Continue')],
  }[s.step];
  $('#sheet').innerHTML=`<div class="panel" role="dialog" aria-modal="true" aria-label="${T[0]}"><button class="x" data-act="close" aria-label="${L('إغلاق','Close')}">×</button>
    <div class="pb" style="padding-top:58px"><h2>${T[0]}</h2><p class="sm mute" style="margin:4px 0 0">${esc(T[1])}</p>${T[2]}${s.err?`<p class="err">${esc(s.err)}</p>`:''}
      ${s.step==='code'?`<button class="backlink" data-act="authback" style="width:100%">${L('غيّر الرقم','Change number')}</button>`:''}</div>
    <div class="pf"><button class="btn" data-act="authnext" ${s.busy?'disabled':''}>${s.busy?L('لحظة…','One moment…'):T[3]}</button></div></div>`;
  const i=$('#sheet input'); if(i&&!s.busy) i.focus();
}
async function authStep(){
  const s=sh; if(!s||s.kind!=='auth'||s.busy) return; s.err='';
  try{
    if(s.step==='phone'){ s.phone=($('#aph').value||'').trim(); if(!LG.validPhoneSA(s.phone)) throw {code:'bad_phone'};
      s.busy=true; drawAuth(); await API.sendOtp(s.phone,'recap'); s.step='code'; }
    else if(s.step==='code'){ const c=($('#acode').value||'').trim(); if(!/^\d{6}$/.test(c)) throw {code:'bad_code'};
      s.busy=true; drawAuth(); await API.confirmOtp(c);
      for(let i=0;i<80&&!AUTH.user;i++) await pause(50);
      await waitMe(); if(S.profile) return authDone(); s.step='name'; }
    else { const n=($('#aname').value||'').trim(); if(n.length<2) throw {code:'name_required'};
      s.busy=true; drawAuth(); await API.saveProfile(n);
      for(let i=0;i<100&&!S.profile;i++) await pause(50);
      if(S.profile) return authDone(); throw {code:'network'}; }
  }catch(e){ s.err=errMsg(e); }
  if(sh===s){ s.busy=false; drawAuth(); }
}
function authDone(){ const fn=AUTH.then; AUTH.then=null; closeSheet(); render(); toast(L('هلا '+S.profile.name.split(' ')[0],'Welcome, '+S.profile.name.split(' ')[0])); if(fn) fn(); }

/** Card payment for an order, a pass or a booking. p: {purpose, refId, amount (halalas), title, after (route)} */
function payFlow(p){ openSheetOf({kind:'pay',...p,err:'',busy:false,inited:false}); }
function drawPay(){
  const s=sh, amt=sar(s.amount/100);
  if(API.pay.mock){
    $('#sheet').innerHTML=`<div class="panel" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="${L('إغلاق','Close')}">×</button>
      <div class="pb" style="padding-top:58px"><h2>${L('الدفع','Payment')}</h2><p class="sm mute" style="margin:4px 0 12px">${esc(s.title||'')}</p>
        <div class="card sum"><div class="tot" style="border:0;margin:0;padding:0"><span>${L('المبلغ','Amount')}</span><span>${amt}</span></div></div>
        ${s.err?`<p class="err">${esc(s.err)}</p>`:''}<p class="note">${L('وضع العرض: ما فيه بوابة دفع. الزر تحت يمثّل دفع ناجح ببطاقة.','Demo mode: there is no payment gateway. The button below stands in for a successful card payment.')}</p></div>
      <div class="pf"><button class="btn" data-act="mockpay" ${s.busy?'disabled':''}>${s.busy?L('لحظة…','One moment…'):L('ادفع (تجريبي)','Pay (demo)')} · ${amt}</button></div></div>`;
    return;
  }
  if(s.inited) return; s.inited=true;
  $('#sheet').innerHTML=`<div class="panel" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="${L('إغلاق','Close')}">×</button>
    <div class="pb" style="padding-top:58px"><h2>${L('الدفع','Payment')} · ${amt}</h2><p class="sm mute" style="margin:4px 0 12px">${esc(s.title||'')}</p>
      <div class="mysr-form"></div><p class="err" id="payerr" hidden></p></div></div>`;
  moyasarStart(s);
}
function loadOnce(tag,attrs){ return new Promise((res,rej)=>{ const key=attrs.src||attrs.href; if(document.querySelector(`[data-ld="${key}"]`)) return res();
  const el=document.createElement(tag); Object.assign(el,attrs); el.dataset.ld=key; el.onload=()=>res(); el.onerror=()=>rej(new Error('load')); document.head.appendChild(el); }); }
async function moyasarStart(s){
  const fail=m=>{ const e=$('#payerr'); if(e){ e.hidden=false; e.textContent=m; } };
  if(!API.pay.publishableKey||!API.pay.js) return fail(L('الدفع بالبطاقة لسا ما انضبط. اختر الدفع عند الاستلام.','Card payment is not set up yet. Choose pay on handover.'));
  try{ if(API.pay.css) await loadOnce('link',{rel:'stylesheet',href:API.pay.css}); await loadOnce('script',{src:API.pay.js}); }catch(e){ return fail(errMsg({code:'network'})); }
  if(sh!==s||!window.Moyasar) return;
  window.Moyasar.init({ element:'.mysr-form', amount:s.amount, currency:'SAR', description:`OTTO ${s.purpose} ${s.refId}`, publishable_api_key:API.pay.publishableKey,
    callback_url:location.origin+location.pathname+'?paid='+encodeURIComponent(s.after||'home'), methods:['creditcard'], supported_networks:['mada','visa','mastercard'],
    // Tell our server which order this payment is for BEFORE the bank redirect, so it can be verified afterwards.
    on_completed:async pay=>{ await API.attachPayment({paymentId:pay.id,purpose:s.purpose,refId:s.refId}); } });
}
/** After the bank redirect the address carries ?paid=<route>&id=<payment id>: confirm it with the server. */
let payReturnDone=false;
async function payReturn(){
  const q=new URLSearchParams(location.search), id=q.get('id'), after=q.get('paid');
  if(payReturnDone||!id||after==null||!AUTH.user) return; payReturnDone=true;
  const to=['order','bookings','pass','home'].includes(after)?after:'home';
  try{ history.replaceState(null,'',location.pathname+'#'+to); }catch(e){}
  try{ const r=await API.verifyPayment(id); toast(r.status==='paid'?L('تم الدفع بنجاح','Payment successful'):L('ما تم الدفع — جرّب مرة ثانية','Payment was not completed — please try again')); }
  catch(e){ toast(errMsg(e)); }
  render();
}

// ===== Customer actions (all go through the backend) =====
function placeOrder(){
  const miss=[];
  if(S.mode==='car'){ if(!S.car.model) miss.push(L('نوع السيارة','car model')); if(!S.car.color) miss.push(L('لون السيارة','car colour')); }
  else { if(!S.addr.district) miss.push(L('الحي','district')); if(!S.addr.street) miss.push(L('العنوان','address')); }
  if(miss.length){ ui.err=L('باقي عليك: ','Still needed: ')+miss.join(L('، ',', ')); render(); const e=$('#err'); if(e) e.scrollIntoView({block:'center'}); return; }
  needAuth(async()=>{
    if(ui.busy) return; ui.busy=true; ui.err=''; render();
    try{
      const r=await API.placeOrder({cart:S.cart.map(c=>({id:c.id,o:c.o,g:c.g,qty:c.qty})),mode:S.mode,car:S.car,addr:S.addr,pickup:S.pickup,useFree:!!S.useFree,usePts:!!S.usePts,pay:S.payM==='card'?'card':'cod'});
      S.cart=[]; S.useFree=false; S.usePts=false; save(); ui.busy=false; stack=['home']; backing=route()!=='order'; go('order');
      if(r.payRequired) setTimeout(()=>payFlow({purpose:'order',refId:r.id,amount:r.amount,title:L('طلب','Order')+' '+r.no,after:'order'}),80);
      else toast(L('وصلنا طلبك','We got your order'));
    }catch(e){ ui.busy=false; ui.err=errMsg(e); render(); const el=$('#err'); if(el) el.scrollIntoView({block:'center'}); }
  });
}
function doSubscribe(){ needAuth(()=>run(async()=>{ const r=await API.startPass(); payFlow({purpose:'pass',refId:r.id,amount:r.amount,title:'OTTO Daily Pass',after:'pass'}); })); }
function doBook(){
  const [type,x]=findExp(sh.id), when=x.dates[sh.d||0], seats=sh.qty;
  needAuth(async()=>{
    try{ const r=await API.bookExperience({ref:x.id,date:iso(when),seats});
      if(sh) closeSheet(); go('bookings');
      if(r.payRequired) setTimeout(()=>payFlow({purpose:'booking',refId:r.id,amount:r.amount,title:L(x.ar,x.en),after:'bookings'}),80); else toast(L('تم الحجز','Booked')); }
    catch(e){ ui.err=errMsg(e); if(sh&&sh.kind==='exp') drawSheet(); else toast(ui.err); }
  });
}
function doMoment(){
  const m=S.mo||{}, miss=[];
  if(!m.occ) miss.push(L('المناسبة','the occasion')); if(m.pkg==null||!PKG[m.pkg]) miss.push(L('الباقة','a package')); if(!m.date) miss.push(L('التاريخ','the date'));
  if(m.where==='home'&&!m.addr) miss.push(L('العنوان','the address'));
  if(miss.length){ ui.err=L('باقي عليك: ','Still needed: ')+miss.join(L('، ',', ')); render(); const e=$('#err'); if(e) e.scrollIntoView({block:'center'}); return; }
  needAuth(async()=>{ try{ await API.requestMoment({occ:m.occ,pkg:m.pkg,where:m.where||'otto',date:m.date,time:m.time||'17:00',guests:m.guests||0,addr:m.addr||'',note:m.note||''});
      S.mo={}; ui.err=''; save(); go('bookings'); toast(L('وصلنا طلبك — بنتواصل معك للتأكيد','Request received — we will contact you to confirm')); }
    catch(e){ ui.err=errMsg(e); render(); } });
}

// ===== Start-up: live settings, seats and the signed-in customer =====
function boot(){
  API.watchConfig((sec,data,isFresh)=>{
    if(isFresh) fresh[sec]=true;
    const before=JSON.stringify(O[sec]||null); if(data) O[sec]=clone(data); else delete O[sec];
    const changed=JSON.stringify(O[sec]||null)!==before, was=dbState; if(SECS.every(s=>fresh[s])) dbState='on';
    if(changed){ cacheO(); applyCfg(); if(!A.dirty[sec]) A.d[sec]=clone(eff(sec)); }
    if(route()==='admin'){ if(!typing()&&(changed||was!==dbState)) render(); else { const ch=$('#adchip'); if(ch) ch.innerHTML=admChip(); } }
    else if(changed) softRender();
  });
  API.watchSeats(m=>{ SEATS=m||{}; if(sh&&sh.kind==='exp') drawSheet(); else if(route()!=='admin') softRender(); });
  API.onAuth(u=>{ AUTH.user=u; AUTH.ready=true; subsUser(u); if(window.OTTO_ADMIN) admAuth(); else { softRender(); payReturn(); } });
  setTimeout(()=>{ if(dbState==='wait'){ dbState='slow'; if(route()==='admin') render(); } },10000);
}

