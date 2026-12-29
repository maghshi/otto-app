// OTTO site languages: Arabic is written in the pages; English is applied on top from this dictionary.
// - interface text: looked up by its Arabic wording (text nodes, aria-label, alt, placeholder)
// - stored content (slides, crops, articles): an optional English field beside each Arabic one, e.g. title + title_en
(function () {
  const EN = {
    // header + intro
    'تخطي': 'Skip', 'المحاصيل': 'Crops', 'المكان': 'The space', 'التوصيل': 'Delivery', 'قهوة اليوم': 'Coffee of the day', 'المدونة': 'Journal', 'زورنا': 'Visit us',
    'بطاقة الولاء': 'Loyalty card', 'المنيو': 'Menu', 'أوتو — محمصة ومقهى قهوة مختصة في الرياض': 'OTTO — specialty coffee roastery and café in Riyadh',
    'افتتاحية أوتو': 'OTTO intro', 'شخصية أوتو تركض بكوب قهوة ومعها كلبها': 'An OTTO character running with a coffee cup and a dog', 'أوتو': 'OTTO', 'أقسام الصفحة': 'Page sections',
    'عروض أوتو': 'OTTO highlights', 'الشريحة السابقة': 'Previous slide', 'الشريحة التالية': 'Next slide',
    // origins
    'من وين تجي قهوتنا': 'Where our coffee comes from',
    'كل محصول عندنا له قصة: مزرعة، ارتفاع، وطريقة معالجة. نختار المحاصيل بدقة ونحمّصها في محمصتنا بالرياض، عشان توصلك النكهة مثل ما هي في أرضها.': 'Every crop has a story: a farm, an altitude, a process. We choose each lot carefully and roast it in our Riyadh roastery, so the flavour reaches you the way it tastes at origin.',
    'المنطقة': 'Region', 'السلالة': 'Variety', 'المعالجة': 'Process', 'الارتفاع': 'Altitude', 'الإيحاءات': 'Notes', 'رمز QR للوصفة': 'QR code for the recipe',
    'امسح الرمز أو افتح الوصفة ←': 'Scan the code or open the recipe →', 'ما فيه محاصيل مضافة حالياً.': 'No crops listed right now.',
    // people
    'المكان بأهله': 'A place is its people',
    'أوتو مو بس كوب قهوة. هو مكان للجَمعات، للعائلة، ولأي أحد يبي يبدأ يومه على رواق. تعال لحالك أو جيب الشلّة، المكان يشيلكم.': 'OTTO is more than a cup of coffee. It is a place for gatherings, for family, and for anyone who wants an easy start to the day. Come alone or bring everyone, there is room.',
    'شخصيات أوتو مجتمعين على طاولة': 'OTTO characters gathered around a table',
    'ليالي أوتو': 'OTTO Nights', 'ليالي بثيمات مختلفة، مثل ليلة الجاز. احجز كرسيك قبل لا تخلص.': 'Themed nights, like jazz night. Book your seat before they run out.',
    'الدورات': 'Courses', 'تعلّم التحضير والتذوق مع فريقنا، من أول كوب.': 'Learn brewing and tasting with our team, from your first cup.',
    'الفعاليات': 'Events', 'فعاليات تجمعنا بمحبي القهوة على مدار السنة.': 'Events that bring coffee lovers together all year round.',
    'أوتو مومنت': 'OTTO Moment', 'عيد ميلاد، تخرّج، أو أي مناسبة. اختر الباقة وخلّ الباقي علينا.': 'A birthday, a graduation, any occasion. Pick a package and leave the rest to us.',
    '←': '→',
    // delivery
    'ما تقدر تجينا؟ نجيك.': "Can't come to us? We'll come to you.", 'اطلب أوتو من تطبيقات التوصيل، أو اطلب واستلم من سيارتك.': 'Order OTTO on the delivery apps, or order ahead and pick up from your car.',
    'جاهز': 'Jahez', 'ذا شيفز': 'The Chefz', 'نقطة': 'Nugttah', 'نينجا': 'Ninja', 'توصيل': 'Delivery', 'استلام من السيارة': 'Car pickup', 'اطلب الحين': 'Order now', 'اطلب واستلم': 'Order & pick up', 'قريباً': 'Coming soon',
    // good days
    'يوم حلو، كل يوم': 'A good day, every day', 'اشتراك قهوة اليوم': 'Coffee of the Day subscription',
    'كوبك اليومي محجوز باسمك. اشترك شهرياً من التطبيق، ومرّ خذ قهوتك بدون ما تفكر.': 'Your daily cup, reserved in your name. Subscribe monthly in the app and just swing by for your coffee.',
    'قريباً في تطبيق أوتو': 'Coming soon in the OTTO app', 'كل كوب يقرّبك من كوب علينا. سجّل مرة وحدة، والبطاقة تنحفظ في جوالك.': 'Every cup brings you closer to one on us. Sign up once and the card stays on your phone.',
    'سجّل في بطاقة الولاء': 'Get the loyalty card', 'شخصية أوتو تحتفل داخل كوب قهوة': 'An OTTO character celebrating inside a coffee cup',
    // blog
    'مدونة أوتو': 'The OTTO Journal', 'نكتب عن القهوة مثل ما نسولف عنها: محاصيل، طرق تحضير، وحكايات من ورا البار.': 'We write about coffee the way we talk about it: crops, brewing, and stories from behind the bar.',
    'كل المقالات ←': 'All articles →', 'كل المقالات →': '← All articles', 'كل المقالات': 'All articles', 'أول مقال جاي قريب.': 'The first article is coming soon.', 'جديد': 'New', 'اقرأ المقال ←': 'Read the article →',
    'رجوع للموقع': 'Back to the site', 'لا يفوتك الجديد': "Don't miss what's new", 'اشترك ببريدك، ونعلمك أول ما ينزل مقال جديد في مدونة أوتو.': "Subscribe with your email and we'll let you know when a new article is out.",
    'اشترك': 'Subscribe', 'بريدك الإلكتروني': 'Your email', 'مقالات ثانية': 'More articles', 'ما لقينا هذا المقال': "We couldn't find this article", 'يمكن انحذف أو تغيّر رابطه.': 'It may have been removed or its link changed.',
    'اكتب بريدك الإلكتروني بشكل صحيح، مثل name@example.com.': 'Enter a valid email, like name@example.com.', 'لحظة…': 'One moment…', 'تم اشتراكك. بنرسل لك أول ما ينزل مقال جديد.': "You're subscribed. We'll write to you when a new article is out.",
    'ما قدرنا نسجّل اشتراكك من هنا الآن. جرّب بعدين.': "We couldn't save your subscription right now. Please try again later.",
    // programs + social
    'تابعنا': 'Follow us', 'آخر أخبار أوتو ومنشوراتنا على حسابات التواصل.': 'The latest from OTTO on our social accounts.', 'ما لقينا هذه الصفحة': "We couldn't find this page", 'رجوع للمكان': 'Back to the space', 'رجوع للمكان →': '← Back to the space', 'هذا القسم قريباً. التفاصيل تنزل هنا أول ما تجهز.': 'Coming soon. Details will be posted here as soon as they are ready.',
    // visit
    'حياك عندنا': "You're welcome here", 'ابن سينا، المروج، الرياض 12284': 'Ibn Sina St, Al Muruj, Riyadh 12284', 'من 5 على قوقل ماب': 'out of 5 on Google Maps', 'افتح الموقع في قوقل ماب ←': 'Open in Google Maps →',
    'التقييم 4.8 من 5 على قوقل ماب': 'Rated 4.8 out of 5 on Google Maps', 'افتح موقع أوتو في قوقل ماب': 'Open OTTO in Google Maps',
    // cafés + footer
    'عندك مقهى؟': 'Own a café?', 'محاصيل وحلا أوتو يوصل مقهاك، من محمصتنا ومطبخنا لفاترينتك': 'OTTO coffees and sweets, delivered from our roastery and kitchen to your counter', 'كلّمنا': 'Talk to us',
    'محمصة ومقهى قهوة مختصة. نستناك.': 'Specialty coffee roastery and café. See you soon.', 'تعال زورنا': 'Visit us', '4.8 من 5 على قوقل ماب': '4.8 out of 5 on Google Maps', 'روابط': 'Links',
    'للمقاهي: تواصل معنا': 'For cafés: contact us', '© 2026 شركة أوتو سبيشالتي كوفي': '© 2026 OTTO Specialty Coffee Company', 'إعادة الافتتاحية': 'Replay intro', 'لوحة التحكم': 'Admin',
    // contact page
    'للتواصل معنا': 'Contact us',
    'عندك مقهى وتبي محاصيل أوتو أو حلا أوتو في فاترينتك؟ نحمّص البن في محمصتنا ونجهّز الحلا في مطبخنا، ونوصّله لمقهاك. اكتب لنا بياناتك وطلبك، وفريقنا يتواصل معك.': 'Own a café and want OTTO coffees or OTTO sweets on your counter? We roast the beans in our roastery, prepare the sweets in our kitchen, and deliver to your café. Leave your details and what you need, and our team will get in touch.',
    'الاسم الكامل *': 'Full name *', 'رقم التواصل *': 'Phone number *', 'اسم المقهى': 'Café name', 'الرسالة *': 'Message *', 'إرسال': 'Send', 'وصلتنا رسالتك': 'We got your message', 'فريق أوتو بيتواصل معك قريب.': 'The OTTO team will be in touch soon.',
    'مثال: محمد بن عبدالله': 'e.g. Mohammed bin Abdullah', 'وش تحتاج؟ محاصيل، حلا، أو الاثنين…': 'What do you need? Coffee, sweets, or both…', 'اكتب اسمك الكامل.': 'Please enter your full name.', 'اكتب رقم جوال صحيح، مثل 05xxxxxxxx.': 'Please enter a valid mobile number, like 05xxxxxxxx.',
    'اكتب رسالتك.': 'Please write your message.', 'جاري الإرسال…': 'Sending…', 'ما قدرنا نرسل رسالتك من هنا. كلّمنا مباشرة على 011 500 1669.': "We couldn't send your message from here. Please call us on 011 500 1669."
  };
  const TITLES = { 'OTTO — محمصة ومقهى قهوة مختصة': 'OTTO — Specialty Coffee & Roastery', 'OTTO — مدونة أوتو': 'OTTO — The Journal', 'OTTO — مقال من مدونة أوتو': 'OTTO — Journal article', 'OTTO — للتواصل معنا': 'OTTO — Contact us', 'OTTO — المكان': 'OTTO — The space' };

  let lang = 'ar';
  try { if (localStorage.getItem('otto-lang') === 'en') lang = 'en'; } catch (e) {}
  const origText = new WeakMap(), origAttr = new WeakMap(), ATTRS = ['aria-label', 'alt', 'placeholder'];
  const arTitle = document.title;

  function fixText(node) {
    if (!origText.has(node)) { const raw = node.nodeValue, key = raw.trim(); if (!EN[key]) return; origText.set(node, { raw, en: raw.replace(key, EN[key]) }); }
    const o = origText.get(node), want = lang === 'en' ? o.en : o.raw;
    if (node.nodeValue !== want) node.nodeValue = want;
  }
  function fixEl(el) {
    for (const a of ATTRS) {
      if (!el.hasAttribute || !el.hasAttribute(a)) continue;
      let m = origAttr.get(el); if (!m) origAttr.set(el, m = {});
      if (!(a in m)) { const raw = el.getAttribute(a); if (!EN[raw.trim()]) continue; m[a] = { raw, en: EN[raw.trim()] }; }
      const want = lang === 'en' ? m[a].en : m[a].raw; if (el.getAttribute(a) !== want) el.setAttribute(a, want);
    }
  }
  function apply(root) {
    if (!root) return;
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    fixEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => (n.nodeType === 1 && (n.tagName === 'SCRIPT' || n.tagName === 'STYLE')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) fixText(n); else fixEl(n); }
  }
  function setDoc() {
    const d = document.documentElement; d.lang = lang; d.dir = lang === 'en' ? 'ltr' : 'rtl';
    if (TITLES[arTitle]) document.title = lang === 'en' ? TITLES[arTitle] : arTitle;
    for (const b of document.querySelectorAll('.langbtn')) { b.textContent = lang === 'en' ? 'عربي' : 'EN'; b.setAttribute('aria-label', lang === 'en' ? 'التبديل إلى العربية' : 'Switch to English'); b.lang = lang === 'en' ? 'ar' : 'en'; }
  }
  function set(l) {
    lang = l === 'en' ? 'en' : 'ar';
    try { localStorage.setItem('otto-lang', lang); } catch (e) {}
    setDoc(); apply(document.body);
    document.dispatchEvent(new CustomEvent('otto-lang', { detail: lang }));
  }
  setDoc();
  function boot() {
    setDoc(); apply(document.body);
    // text drawn later by the page (slides, crops, articles, messages) is translated as it appears
    new MutationObserver(list => { if (lang !== 'en') return; for (const m of list) { if (m.type === 'characterData') apply(m.target); else for (const n of m.addedNodes) apply(n); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
    for (const b of document.querySelectorAll('.langbtn')) b.addEventListener('click', () => set(lang === 'en' ? 'ar' : 'en'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.OTTOI18n = {
    get lang() { return lang; },
    t: s => (lang === 'en' && EN[s]) || s,
    // a stored field in the current language: obj[key + '_en'] when English is on and it is filled, else obj[key]
    f: (obj, key) => { const v = lang === 'en' && obj && typeof obj[key + '_en'] === 'string' && obj[key + '_en'].trim() ? obj[key + '_en'] : (obj ? obj[key] : ''); return typeof v === 'string' ? v : ''; },
    set
  };
})();
