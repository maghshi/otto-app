// ----- admin sign-in: email + password (Firebase Auth), role granted by the server from OTTO_ADMIN_EMAILS -----
const admRR=()=>{ if(route()==='admin') render(); };
async function admAuth(){
  if(!AUTH.ready){ A.auth='checking'; return admRR(); }
  const u=AUTH.user;
  if(!u||!u.email){ A.auth='signin'; return admRR(); }
  if(u.admin) return admIn();
  A.auth='checking'; admRR();
  try{ const r=await API.adminSync(); if(r.admin) return admIn(); A.auth=r.reason==='verify_email'?'verify':'denied'; }
  catch(e){ A.auth='denied'; A.err=errMsg(e); }
  admRR();
}
function admIn(){
  A.auth='in'; A.err='';
  if(!A.watching){ A.watching=true;
    API.watchAllOrders(l=>{ A.orders=l; if(A.auth==='in'&&!typing()) admRR(); });
    API.watchAllBookings(l=>{ A.bookings=l; if(A.auth==='in'&&!typing()) admRR(); }); }
  admRR();
}
async function admLogin(){
  const email=($('#aem')||{}).value||'', pass=($('#apw')||{}).value||'';
  if(!email||!pass){ A.err='اكتب البريد وكلمة المرور'; return render(); }
  A.busy=true; A.err=''; render();
  try{ await API.adminSignIn(email,pass); }catch(e){ A.err=errMsg(e); }
  A.busy=false; render();
}
function vLogin(){
  const box=(title,body)=>`<div class="lgn"><div class="lgc"><i class="motif m0 lgm"></i><svg class="lg" role="img" aria-label="otto"><use href="#logo"/></svg><div class="lgk">ADMIN</div><h1>${title}</h1>${body}</div></div>`;
  const err=A.err?`<p class="err">${esc(A.err)}</p>`:'';
  if(A.auth==='checking') return box('لوحة إدارة أوتو',`<p class="lgp">نتحقق من حسابك…</p>`);
  if(A.auth==='verify') return box('أكّد بريدك',`<p class="lgp">حسابك <b dir="ltr">${esc((AUTH.user||{}).email||'')}</b> يحتاج تأكيد البريد قبل ما يأخذ صلاحية الإدارة. افتح الرابط اللي يوصلك، ثم ارجع واضغط "تحققت".</p>${err}
    <button class="btn" data-act="admverify">أرسل رابط التأكيد</button><button class="btn ghost" style="margin-top:10px" data-act="admrecheck">تحققت — ادخل</button><button class="backlink" style="width:100%" data-act="admlogout">خروج</button>`);
  if(A.auth==='denied') return box('ما عندك صلاحية',`<p class="lgp">الحساب <b dir="ltr">${esc((AUTH.user||{}).email||'')}</b> مو ضمن إداريي أوتو. اطلب من المسؤول يضيف بريدك لقائمة الإداريين.</p>${err}<button class="btn ghost" data-act="admlogout">ادخل بحساب ثاني</button>`);
  return box('تسجيل الدخول',`<p class="lgp">ادخل بحساب الإدارة.</p>
    <label class="f">البريد الإلكتروني<input id="aem" type="email" autocomplete="username" dir="ltr"></label>
    <label class="f">كلمة المرور<input id="apw" type="password" autocomplete="current-password" dir="ltr"></label>${err}
    <button class="btn" style="margin-top:16px" data-act="admlogin" ${A.busy?'disabled':''}>${A.busy?'لحظة…':'دخول'}</button>
    ${API.adminHint?`<p class="note">وضع العرض: البريد <b dir="ltr">${API.adminHint.email}</b> وكلمة المرور <b dir="ltr">${API.adminHint.password}</b></p>`:''}`);
}
function adSec(){
  return `<div class="adc"><div class="adr"><b>حسابك</b></div><p class="adi" style="margin:4px 0 12px">داخل بحساب <b dir="ltr">${esc((AUTH.user||{}).email||'')}</b></p><button class="btn sml ghost" data-act="admlogout">تسجيل الخروج</button></div>
  <div class="adc"><div class="adr"><b>مين يقدر يدخل اللوحة؟</b></div>
    <p class="adi" style="margin:4px 0 0">كل إداري له بريده وكلمة مروره. الصلاحية تُعطى فقط للبريد المضاف في قائمة الإداريين على الخادم (OTTO_ADMIN_EMAILS) وبعد تأكيد البريد. إضافة إداري أو حذفه يتم من إعدادات المشروع، مو من هنا.</p></div>`;
}
// ----- live boards -----
const OST={0:'جديد',1:'قيد التحضير',2:'جاهز',3:'مكتمل',cancelled:'ملغي'};
const PAYL={cod:'عند الاستلام',pending:'بانتظار الدفع',paid:'مدفوع',expired:'انتهت مهلة الدفع',free:'مجاني',unpaid:'غير مدفوع'};
const ftime=ms=>ms?new Date(ms).toLocaleString('ar-SA-u-ca-gregory-nu-latn',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
function adOrders(){
  const list=A.orders||[];
  if(!list.length) return `<p class="adi">ما فيه طلبات للحين. أول ما العميل يأكد طلبه يطلع هنا مباشرة.</p>`;
  const nxt={0:[1,'ابدأ التحضير'],1:[2,'جاهز'],2:[3,'تم التسليم']};
  return `<p class="adi">الطلبات تتحدث مباشرة. غيّر الحالة والعميل يشوفها في تطبيقه.</p>`+list.map(o=>{const live=typeof o.status==='number'&&o.status<3, n=nxt[o.status];
    return `<div class="adc ${live?'':'dim'}"><div class="adr"><b class="num">${esc(o.no)}</b><span class="st ${o.status===0?'wait':live?'on':'off2'}">${OST[o.status]||''}</span>${o.arrived&&live?`<span class="st wait">العميل وصل</span>`:''}<span class="sp"></span><span class="sm mute">${ftime(o.createdMs)}</span></div>
      <div class="sm"><b>${esc((o.customer||{}).name||'')}</b> · <span class="num" dir="ltr">${esc((o.customer||{}).phone||'')}</span> · ${o.mode==='car'?`استلام من السيارة${o.car?`: ${esc(o.car.model)} ${esc(o.car.color)}${o.car.plate?' · '+esc(o.car.plate):''}`:''}`:`توصيل${o.addr?`: ${esc(o.addr.district)}، ${esc(o.addr.street)}${o.addr.note?' — '+esc(o.addr.note):''}`:''}`}</div>
      <div class="facts" style="margin-top:8px">${(o.lines||[]).map(l=>`<div><span><span class="num">${l.qty}×</span> ${esc(l.ar)}${l.opt_ar?` <span class="sm mute">(${esc(l.opt_ar)})</span>`:''}</span><span class="num">${l.sum}</span></div>`).join('')}
        <div><span>الإجمالي · ${PAYL[(o.pay||{}).status]||''}</span><span><b class="num">${o.total}</b> ر.س</span></div></div>
      ${live?`<div class="adr" style="margin:12px 0 0">${n?`<button class="btn sml" data-act="ostat" data-id="${esc(o.id)}" data-st="${n[0]}">${n[1]}</button>`:''}<span class="sp"></span><button class="ib del" data-act="ostat" data-id="${esc(o.id)}" data-st="cancelled">إلغاء الطلب</button></div>`:''}</div>`}).join('');
}
function adBookings(){
  const list=A.bookings||[], BST={confirmed:'مؤكد',pending:'بانتظار الدفع',requested:'طلب جديد',cancelled:'ملغي'};
  if(!list.length) return `<p class="adi">ما فيه حجوزات للحين.</p>`;
  return `<p class="adi">حجوزات الدورات والفعاليات والليالي، وطلبات أوتو مومنت. طلبات المومنت تحتاج تأكيدكم بعد التواصل مع العميل.</p>`+list.map(b=>`<div class="adc ${b.status==='cancelled'?'dim':''}"><div class="adr"><b>${esc(b.ar)}</b><span class="st ${b.status==='requested'?'wait':b.status==='confirmed'?'on':'off2'}">${BST[b.status]||''}</span><span class="sp"></span><span class="num sm mute">${esc(b.no)}</span></div>
      <div class="sm"><b>${esc((b.customer||{}).name||'')}</b> · <span class="num" dir="ltr">${esc((b.customer||{}).phone||'')}</span></div>
      <div class="facts" style="margin-top:8px"><div><span>الموعد</span><span>${b.date?fday(fromIso(b.date)):''} · <span class="num">${esc(b.time||'')}</span></span></div>
        ${b.kind==='moment'?`<div><span>الباقة</span><span>${esc(b.pk_ar||'')}${b.guests?` · ${b.guests} ضيف`:''}</span></div><div><span>المكان</span><span>${b.where==='home'?'عند العميل: '+esc(b.addr||''):'في أوتو'}</span></div>${b.note?`<div><span>ملاحظات</span><span>${esc(b.note)}</span></div>`:''}`:`<div><span>المقاعد</span><span class="num">${b.seats}</span></div>`}
        <div><span>الإجمالي · ${PAYL[(b.pay||{}).status]||''}</span><span>${b.total?`<b class="num">${b.total}</b> ر.س`:'مجاناً'}</span></div>
        ${b.refundDue?`<div><span>مبلغ يحتاج استرجاع</span><span><b class="num">${b.refundDue}</b> ر.س</span></div>`:''}</div>
      ${b.status!=='cancelled'?`<div class="adr" style="margin:12px 0 0">${b.status==='requested'?`<button class="btn sml" data-act="bstat" data-id="${esc(b.id)}" data-st="confirmed">أكّد الحجز</button>`:''}<span class="sp"></span><button class="ib del" data-act="bstat" data-id="${esc(b.id)}" data-st="cancelled">إلغاء</button></div>`:''}</div>`).join('');
}
