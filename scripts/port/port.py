# One-off conversion of the Claude-artifact prototype (template.html) into the backend-connected app (web/src/app.html).
# Kept in the repo for reference only; web/src/app.html is the source of truth from here on.
import re, sys
src, out, here = sys.argv[1], sys.argv[2], sys.argv[3]
t = open(src, encoding='utf-8').read()
rd = lambda n: open(here + '/' + n, encoding='utf-8').read()

def rep(a, b, n=1):
    global t
    assert t.count(a) >= n, (t.count(a), a[:100])
    t = t.replace(a, b)
def cut(start, end, new):
    global t
    a = t.index(start); b = t.index(end, a + len(start)); t = t[:a] + new + t[b:]
def line(prefix):
    m = re.search(r'^' + re.escape(prefix) + r'.*$', t, re.M); assert m, prefix; return m.group(0)
def repline(prefix, new):
    global t
    old = line(prefix); t = t.replace(old + '\n', new + ('\n' if new else ''), 1)

# ---------- page shell ----------
rep('<!--LOGO-->', rd('logo.txt').strip())
rep('<title>OTTO App</title>', '<title>OTTO</title>')
t, n = re.subn(r'<meta name="claude:search"[^>]*>\n', '', t); assert n == 1
rep('<body>\n', '<body>\n<!--OTTO_ADMIN_FLAG-->\n')
rep('<script src="qrcode.js"></script>\n<script>', '<script src="qrcode.js"></script>\n<script src="firebase-config.js"></script>\n<script src="otto.core.js"></script>\n<script>')
rep('<div id="toast" role="status" aria-live="polite"></div>', '<div id="toast" role="status" aria-live="polite"></div>\n<div id="recap"></div>')
rep('/* sheet & toast */', '.adc.dim{opacity:.6}.st.off2{background:var(--line);color:var(--fg)}\n.mysr-form{margin-top:6px;direction:ltr}\n#recap{position:fixed;bottom:0;left:0}\n/* sheet & toast */')

# ---------- data comes from the shared modules ----------
keep = '\n'.join(line(p) for p in ('const EXPT=', 'const findExp=', 'const fday='))
cut('// ===== EDIT HERE: programme rules', 'const GRIND=[', '''// ===== Data: the menu catalog, default content and business rules come from /shared (bundled as window.OTTO) =====
const { logic: LG, defaults: DF, api: API } = window.OTTO;
const clone=o=>JSON.parse(JSON.stringify(o));
const CONFIG={ ...DF.DEFAULT_MAIN.loyalty, deliveryFee:DF.DEFAULT_MAIN.deliveryFee, pass:{...DF.DEFAULT_MAIN.pass} };
let CFGMAIN=LG.mainCfg(null,DF.DEFAULT_MAIN);   // normalised settings, in the shape the shared rules expect
const ITEMS=clone(window.OTTO.catalog);
const EXP={courses:[],events:[],nights:[]};     // filled by applyCfg()
''' + keep + '''
const OCC=clone(DF.DEFAULT_MOMENT.occ), PKG=clone(DF.DEFAULT_MOMENT.pkgs);
let SEATS={};                                   // seats taken per "<experience id>_<date>", live from the backend
''')
cut('// ===== Live configuration: defaults live in code', 'const iso=', '// ===== Live configuration: defaults come from /shared; the admin panel saves overrides to the backend =====\n')
cut('const DEF={', 'const OKEY=', "const DEF={main:clone(DF.DEFAULT_MAIN),banner:clone(DF.DEFAULT_BANNER),exp:DF.defaultExp(Date.now()),moment:clone(DF.DEFAULT_MOMENT),menu:{prices:{},oprices:{},avail:{}}};\n")
rep("const OKEY='otto-admin-v1';", "const OKEY='otto-cfg-cache-v1'; // last settings seen, so the first paint is right before the backend answers")
rep('function applyCfg(){\n', "function applyCfg(){\n  CFGMAIN=LG.mainCfg(eff('main'),DF.DEFAULT_MAIN);\n")
repline('const blobUrl=', 'const blobUrl=id=>API.imageUrl(id);')

# ---------- state ----------
rep('// ===== State (kept in this browser only) =====', '// ===== State: cart and preferences stay on the device; the account, orders and bookings come from the backend =====')
ld = line('try{const s=JSON.parse(localStorage.getItem(KEY)')
rep(ld + '\n', ld + "\nObject.assign(S,{profile:null,stamps:0,points:0,freeDrinks:0,orders:[],bookings:[],pass:null}); if(window.OTTO_ADMIN) S.lang='ar';\n")
repline('const today=()=>', 'const today=()=>LG.dayKey(Date.now()); // the Daily Pass day is the Riyadh calendar day, same as the server')
repline('const pauseLimit=', 'const pauseLimit=()=>CONFIG.pass.pauses;')
rep("function route(){const h=", "function route(){ if(window.OTTO_ADMIN) return 'admin'; const h=")
rep("'pass','admin','courses'", "'pass','courses'")

cut('function totals(){', 'function optLabel(', '''function totals(){
  const mn=eff('menu'), empty={lines:[],sub:0,fee:0,pass:0,free:0,pts:0,canFree:false,canPts:false,total:0,stamps:0,earn:0};
  S.cart=S.cart.filter(c=>byId[c.id]&&!LG.availability(byId[c.id],mn));   // drop anything the admin hid or marked sold out
  if(!S.cart.length) return empty;
  const q=LG.quote({cart:S.cart,catalog:window.OTTO.catalog,main:CFGMAIN,menu:mn,user:{stamps:S.stamps,points:S.points,freeDrinks:S.freeDrinks,pass:S.pass},mode:S.mode,useFree:S.useFree,usePts:S.usePts,now:Date.now()});
  if(!q.ok) return empty;
  return {...q,lines:q.lines.map((l,n)=>({...S.cart[n],...l,it:byId[l.id],u:l.unit}))};
}
''')

# ---------- views ----------
cut("  if(!p) return `${card}", "\n  return `${card}", '''  if(!p) return `${card}
    <div class="card" style="margin-top:14px"><b style="font-weight:800;font-size:17px">${L('فعّل بطاقتك برقم جوالك','Activate your card with your mobile number')}</b>
    <p class="mute sm" style="margin:4px 0 14px">${L(`كل مشروب بختم، و${g} أختام = مشروب علينا.`,`One stamp per drink. ${g} stamps = a drink on us.`)}</p>
    <button class="btn" data-act="signin">${L('سجّل دخولك','Sign in')}</button></div>`;''')
rep("</div>`:''}`;\n}\n\nfunction totals(){", "</div>`:''}\n    <button class=\"btn ghost\" style=\"margin-top:18px\" data-act=\"signout\">${L('تسجيل الخروج','Sign out')}</button>`;\n}\n\nfunction totals(){")
rep("""<p class="note">${L('قواعد مقترحة للتجربة — عدّلها من CONFIG.','Proposed rules for the prototype — edit in CONFIG.')}</p>""", '')
rep("""<p class="note">${L('شروط مقترحة للتجربة — عدّلها من CONFIG.','Proposed terms for the prototype — edit in CONFIG.')}</p>""", '')
rep("""${L(`رسوم التوصيل ${CONFIG.deliveryFee} ر.س — قيمة مقترحة.`,`Delivery fee ${CONFIG.deliveryFee} SAR — proposed value.`)}""", """${L(`رسوم التوصيل ${CONFIG.deliveryFee} ر.س.`,`Delivery fee ${CONFIG.deliveryFee} SAR.`)}""")
cut("""  <h2 class="h2">${L('بياناتك','Your details')}</h2>""", "  ${t.canFree||t.canPts?", '''  <h2 class="h2">${L('بياناتك والدفع','Your details and payment')}</h2>
  <div class="card">${S.profile?`<div><b style="font-weight:800">${esc(S.profile.name)}</b> · <span class="num" dir="ltr">${esc(S.profile.phone)}</span></div>`:`<div class="sm mute">${L('عند تأكيد الطلب نطلب منك تسجيل الدخول برقم جوالك.','When you confirm, we will ask you to sign in with your mobile number.')}</div>`}
    <div class="lbl">${L('الدفع','Payment')}</div>
    <div class="opts"><button class="opt" data-paym="cod" aria-pressed="${S.payM!=='card'}">${L('عند الاستلام','Pay on handover')}</button><button class="opt" data-paym="card" aria-pressed="${S.payM==='card'}">${L('بطاقة / مدى','Card / mada')}</button><button class="opt" disabled>Apple Pay · ${L('قريباً','soon')}</button></div></div>

''')
rep("""<button class="btn" style="margin-top:16px" data-act="place">""", """<button class="btn" style="margin-top:16px" data-act="place" ${ui.busy?'disabled':''}>""")
t, n = re.subn(r"""<p class="note">\$\{L\('نسخة تجريبية:[^\n]*?'\)\}</p>""", '${demoNote()}', t); assert n >= 6, n
rep("""<div class="card"><ol class="steps">${st.map(""", """${o.status==='cancelled'?`<div class="card"><b style="font-weight:800">${L('هذا الطلب ملغي','This order was cancelled')}</b></div>`:''}<div class="card" ${o.status==='cancelled'?'hidden':''}><ol class="steps">${st.map(""")
rep("${l.opt?` <span", "${l.opt_ar?` <span")
cut("""  ${o.status<3?`<button class="btn ghost" style="margin-top:14px" data-act="advance">""", """  <a class="backlink" href="#home">""", '''  ${o.pay&&o.pay.status==='pending'?`<button class="btn" style="margin-top:14px" data-act="paynow" data-purpose="order" data-ref="${esc(o.id)}" data-amount="${Math.round(o.total*100)}" data-after="order">${L('أكمل الدفع','Complete payment')} · ${sar(o.total)}</button><p class="sm mute" style="margin:6px 0 0">${L('الطلب ينتظر الدفع. إذا ما اندفع خلال 30 دقيقة ينلغي.','This order is waiting for payment and is cancelled if unpaid after 30 minutes.')}</p>`:''}
  ${o.status===3||o.status==='cancelled'?`<a class="btn" style="margin-top:14px;text-decoration:none" href="#menu">${L('اطلب مرة ثانية','Order again')}</a>`:''}
''')
cut("""    ${p?`<div class="sm mute">${L('الاشتراك باسم','Subscription for')}""", """    ${ui.err?`<p class="err">${ui.err}</p>`:''}\n    <button class="btn" style="margin-top:16px" data-act="subscribe">""", """    ${p?`<div class="sm mute">${L('الاشتراك باسم','Subscription for')} <b>${esc(p.name)}</b></div>`:''}\n""")
repline('const seatsLeft=', "const seatsLeft=(x,when)=>x.seats-(SEATS[x.id+'_'+iso(when||x.dates[0])]||0);")
cut('function vBookings(){', 'function drawExp(){', '''function vBookings(){
  const B=S.bookings||[], BST={confirmed:L('مؤكد','Confirmed'),pending:L('بانتظار الدفع','Awaiting payment'),requested:L('بانتظار تأكيد الفريق','Awaiting team confirmation'),cancelled:L('ملغي','Cancelled')};
  if(!B.length) return `<div class="empty"><i class="motif m2"></i><p>${L('ما عندك حجوزات للحين.','No bookings yet.')}</p><a class="btn" href="#nights" style="text-decoration:none">${L('شوف ليالي أوتو','See OTTO Nights')}</a></div>`;
  return B.map(b=>`<div class="card" style="margin-bottom:12px;${b.status==='cancelled'?'opacity:.6':''}"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b style="font-weight:800;font-size:17px">${esc(L(b.ar,b.en))}</b><span class="num sm mute">${esc(b.no)}</span></div>
      <div class="facts"><div><span>${L('الموعد','When')}</span><span>${b.date?fday(fromIso(b.date)):''} · <span class="num">${esc(b.time)}</span></span></div>
      ${b.kind==='moment'?`<div><span>${L('الباقة','Package')}</span><span>${esc(L(b.pk_ar,b.pk_en))}${b.guests?' · '+L(`${b.guests} ضيف`,`${b.guests} guests`):''}</span></div><div><span>${L('المكان','Where')}</span><span>${b.where==='home'?L('في موقعك','At your place'):L('في أوتو','At OTTO')}</span></div>`
        :`<div><span>${L('المقاعد','Seats')}</span><span class="num">${b.seats}</span></div>`}
      <div><span>${L('الحالة','Status')}</span><span>${BST[b.status]||''}</span></div>
      <div><span>${L('الإجمالي','Total')}</span><span>${b.total?sar(b.total):L('مجاناً','Free')}</span></div></div>
      ${b.status==='pending'?`<button class="btn sml" style="margin-top:12px;width:100%" data-act="paynow" data-purpose="booking" data-ref="${esc(b.id)}" data-amount="${Math.round(b.total*100)}" data-after="bookings">${L('أكمل الدفع','Complete payment')} · ${sar(b.total)}</button>`:''}
      ${b.status==='cancelled'?'':ui.cb===b.id?`<div class="two" style="margin-top:12px"><button class="btn sml ghost" style="width:100%" data-act="keepbk">${L('لا، خلّه','Keep it')}</button><button class="btn sml" style="width:100%;background:var(--red);color:var(--cream)" data-bkdel="${esc(b.id)}">${L('إيه، ألغه','Yes, cancel')}</button></div>`
        :`<button class="btn sml ghost" style="margin-top:12px;width:100%" data-bkask="${esc(b.id)}">${L('إلغاء الحجز','Cancel booking')}</button>`}</div>`).join('')+demoNote();
}
''')
repline("""      ${S.profile||left<=0?'':`<div class="two"><label class="f">${L('الاسم','Name')}<input id="pn\"""", '')
cut("""    <div class="card" style="margin-top:10px"><div class="two"><label class="f" style="margin-top:0">${L('الاسم','Name')}<input data-f="draft.name\"""", """    ${ui.err?`<p class="err" id="err">${ui.err}</p>`:''}\n    <button class="btn" style="margin-top:16px" data-act="moment">""", '')
t, n = re.subn(r"""<span class="smp"[^>]*>\$\{L\('[^']*تجريبية','[^']*'\)\}</span>""", '', t); assert n == 2, n
rep("""\n    <p class="sm mute" style="text-align:center;margin:26px 0 0">${L('نسخة تجريبية','Prototype')}</p></div>`;""", """</div>`;""")
t = t.replace("(S.bookings||[]).length", "(S.bookings||[]).filter(b=>b.status!=='cancelled').length")
cut('function vSettings(){', '// ===== Admin panel (#admin)', '')

# ---------- admin ----------
rep('// ===== Admin panel (#admin) — Arabic interface for OTTO management =====', '// ===== Admin panel (served at /admin) — Arabic interface for OTTO management =====')
cut('let assets=null;', 'const getDeep=', "let dbState='wait'; const fresh={}, canEdit=true;\nconst A={sec:'orders',sub:'courses',d:{},dirty:{},confirm:false,busy:false,auth:'checking',err:'',orders:[],bookings:[],watching:false,up:null};\n")
rep('${assets?`<label class="ib up">', '${true?`<label class="ib up">')
cut('async function admUpload(inp){', 'function admChip(){', '''async function admUpload(inp){
  const f=inp.files&&inp.files[0], pth=inp.dataset.up; if(!f) return;
  if(!/^image\\/(jpeg|png|webp)$/.test(f.type)){ toast('الصورة لازم تكون JPG أو PNG أو WebP'); return; }
  A.up=pth; render(); let blob=f; try{ blob=await shrink(f); }catch(e){}
  try{ const r=await API.uploadImage(blob); if(r&&r.id){ setDeep(A.d,pth,r.id); A.dirty[pth.split('.')[0]]=true; } }
  catch(e){ A.up=null; render(); toast('تعذّر رفع الصورة، جرّب مرة ثانية'); return; }
  A.up=null; render(); toast('انرفعت الصورة — لا تنسى تحفظ');
}
''')
cut('function admChip(){', 'function vAdmin(){', '''function admChip(){
  if(API.mode==='mock') return `<span class="st off">وضع العرض — البيانات على هذا الجهاز فقط</span>`;
  const m={on:['on','متصل — التغييرات توصل لكل مستخدمي التطبيق'],wait:['wait','جاري الاتصال…'],slow:['wait','الاتصال بطيء — الحفظ متوقف لين يرجع']}[dbState]||['wait',''];
  return `<span class="st ${m[0]}">${m[1]}</span>`;
}
const ATABS=[['orders','الطلبات'],['bookings','الحجوزات'],['banner','البنر التسويقي'],['exp','الدورات والفعاليات والليالي'],['moment','أوتو مومنت'],['menu','المنيو والأسعار'],['main','الاشتراك والولاء والتوصيل'],['sec','الحساب']];
''' + rd('admin_auth.js'))
rep("const body={sec:adSec,banner:adBanner,", "const body={orders:adOrders,bookings:adBookings,sec:adSec,banner:adBanner,")
rep("${A.sec==='sec'?'':`<footer", "${['sec','orders','bookings'].includes(A.sec)?'':`<footer")
rep("${t[1]}${A.dirty[t[0]]?", "${t[1]}${t[0]==='orders'&&A.orders.filter(o=>o.status===0).length?` <span class=\"num\">(${A.orders.filter(o=>o.status===0).length})</span>`:''}${t[0]==='bookings'&&A.bookings.filter(b=>b.status==='requested').length?` <span class=\"num\">(${A.bookings.filter(b=>b.status==='requested').length})</span>`:''}${A.dirty[t[0]]?")
rep('<a class="btn sml gold" href="#home">معاينة التطبيق</a>', '<a class="btn sml gold" href="./" target="_blank" rel="noopener">افتح التطبيق</a>')
cut('const saveErr=', '// ===== Item sheet =====', '''async function admSave(){
  const sec=A.sec; if(A.busy) return; const data=admClean(sec,clone(A.d[sec]));
  A.busy=true; render();
  try{ await API.saveConfig(sec,data); }catch(e){ console.error(e); A.busy=false; render(); toast('تعذّر الحفظ — تأكد من صلاحيتك واتصالك'); return; }
  A.busy=false; O[sec]=data; cacheO(); applyCfg(); A.dirty[sec]=false; A.d[sec]=clone(data); render(); toast('انحفظت التغييرات');
}
async function admReset(){
  const sec=A.sec;
  try{ await API.resetConfig(sec); }catch(e){ console.error(e); toast('تعذّر الحفظ — تأكد من صلاحيتك واتصالك'); return; }
  delete O[sec]; cacheO(); applyCfg(); A.dirty[sec]=false; A.d[sec]=clone(DEF[sec]); A.confirm=false; render(); toast('رجعت القيم الافتراضية');
}

''' + rd('app_backend.js'))

# ---------- sheets, render, events ----------
rep("function drawSheet(){\n  if(sh.kind==='exp') return drawExp();", "function drawSheet(){\n  if(sh.kind==='auth') return drawAuth();\n  if(sh.kind==='pay') return drawPay();\n  if(sh.kind==='exp') return drawExp();")
rep("function closeSheet(){ $('#sheet').hidden=true;", "function closeSheet(){ if(sh&&sh.kind==='auth'&&!S.profile) AUTH.then=null; $('#sheet').hidden=true;")
rep("$('#demochip').textContent=L('نسخة تجريبية','Prototype');", "$('#demochip').textContent=API.mode==='mock'?L('وضع العرض','Demo'):L('بيئة الاختبار','Test'); $('#demochip').hidden=API.env==='live';")
cut('function ensureProfile(name,phone){', "document.addEventListener('click',e=>{", 'const validPhone=LG.validPhoneSA;\n')
cut("""    if(b=el('[data-act^="adm"]')){ const a=b.dataset.act;""", "    if(A.auth!=='in') return;", '''    if(b=el('[data-act^="adm"]')){ const a=b.dataset.act;
      if(a==='admlogin') admLogin();
      else if(a==='admlogout'){ A.err=''; A.auth='signin'; API.signOut(); render(); }
      else if(a==='admverify') run(()=>API.adminSendVerify(),'أرسلنا رابط التأكيد على بريدك');
      else if(a==='admrecheck') admAuth();
      return }
    if(b=el('[data-act="ostat"],[data-act="bstat"]')){ const st=b.dataset.st; run(()=>API.adminSetStatus(b.dataset.act==='ostat'?'order':'booking',b.dataset.id,/^\\d$/.test(st)?+st:st)); return }
''')
repline("  if(b=el('[data-bkdel]')){", "  if(b=el('[data-bkdel]')){ const id=b.dataset.bkdel; ui.cb=null; run(()=>API.cancelBooking(id),L('انلغى الحجز','Booking cancelled')); return }")
repline("  if(b=el('[data-set]')){", '')
rep("  if(b=el('[data-pick]')){", "  if(b=el('[data-paym]')){ S.payM=b.dataset.paym; save(); render(); return }\n  if(b=el('[data-pick]')){")
cut("    else if(a==='join'){", "    else if(a==='keepbk'){", '''    else if(a==='signin') needAuth(()=>render());
    else if(a==='signout') run(()=>API.signOut(),L('سجّلت خروجك','Signed out'));
    else if(a==='authnext') authStep();
    else if(a==='authback'){ if(sh&&sh.kind==='auth'){ sh.step='phone'; sh.err=''; drawAuth(); } }
    else if(a==='mockpay'){ const s=sh; if(!s||s.busy) return; s.busy=true; drawPay();
      API.mockPay({purpose:s.purpose,refId:s.refId}).then(()=>{ closeSheet(); toast(L('تم الدفع بنجاح','Payment successful')); if(s.after&&route()!==s.after) go(s.after); else render(); })
        .catch(e=>{ s.busy=false; s.err=errMsg(e); if(sh===s) drawPay(); }); }
    else if(a==='paynow') payFlow({purpose:b.dataset.purpose,refId:b.dataset.ref,amount:+b.dataset.amount,title:'',after:b.dataset.after});
    else if(a==='subscribe') doSubscribe();
    else if(a==='pausepass') run(()=>API.passAction('pause'),L('توقف اشتراكك مؤقتاً','Pass paused'));
    else if(a==='resumepass') run(()=>API.passAction('resume'),L('رجع اشتراكك يشتغل','Pass resumed'));
    else if(a==='book') doBook();
    else if(a==='moment') doMoment();
''')
repline("    else if(a==='cancelpass'){", "    else if(a==='cancelpass'){ ui.confirm=false; run(()=>API.passAction('cancel'),L('انلغى الاشتراك','Pass cancelled')); window.scrollTo(0,0); }")
repline("    else if(a==='advance'){", '')
repline("    else if(a==='arrived'){", "    else if(a==='arrived'){ const o=S.orders[0]; if(o) run(()=>API.setArrived(o.id)); }")
rep("document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&sh) closeSheet();", "document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&sh) closeSheet();\n  if(e.key==='Enter'&&sh&&sh.kind==='auth'){ e.preventDefault(); authStep(); return; }")
rep("\napplyCfg();\nrender();\ndbInit();\n</script>", "\napplyCfg();\nrender();\nboot();\n</script>")

left = [w for w in ('window.claude', 'dbInit', 'lockDoc', 'pcHash', 'ensureProfile', '/_blob/', 'assets.', '__ITEMS__', 'S.settings', "a==='join'", 'vSettings') if w in t]
assert not left, left
open(out, 'w', encoding='utf-8').write(t)
print('ported', len(t))
