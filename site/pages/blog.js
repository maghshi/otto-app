// OTTO blog: shared by blog.html and post.html. Loads the posts (starter content first, then the database),
// remembers which posts this browser has seen, and wires the subscribe box.
(function () {
  const O = window.OTTO;
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const k in (props || {})) {
      const v = props[k];
      if (v == null || v === false || v === '') continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  }
  const str = (v, max = 4000) => typeof v === 'string' ? v.slice(0, max) : '';
  const safeImg = v => typeof v === 'string' && (/^img\/[\w.-]+$/.test(v) || /^\/_blob\/[\w-]+$/.test(v) || /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[\w.-]+\/o\/site%2F[\w.-]+\?alt=media$/.test(v)) ? v : '';
  const I = window.OTTOI18n, F = (o, k, max) => str(I.f(o, k), max);
  const byOrder = (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0);
  const dbP = (window.claude && window.claude.use) ? window.claude.use('db') : Promise.resolve(null);

  function seen() { try { const v = JSON.parse(localStorage.getItem('otto-posts-seen') || 'null'); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function markSeen(ids) { try { const cur = seen() || []; localStorage.setItem('otto-posts-seen', JSON.stringify([...new Set(cur.concat(ids))].slice(-500))); } catch (e) {} }

  // calls onPosts(list) with the starter posts at once and again whenever the stored posts answer
  function watchPosts(onPosts) {
    let live = null, seeded = false;
    const paint = () => onPosts([...((live && (live.length || seeded)) ? live : O.defaults.posts)].sort(byOrder));
    paint();
    dbP.then(db => {
      if (!db) return;
      db.doc('config/site').onSnapshot(s => { if (s.exists && !seeded) { seeded = true; paint(); } }, () => {});
      db.collection('posts').onSnapshot(snap => {
        if (snap.metadata.fromCache && snap.empty) return;
        live = snap.docs.map(d => Object.assign({}, d.data(), { id: d.id })); paint();
      }, () => {});
    });
  }

  function card(p, isNew) {
    const img = safeImg(p.img), ok = /^[\w-]+$/.test(p.id);
    return h('a', { class: 'post lift', href: ok ? 'post.html#' + p.id : 'blog.html' },
      h('div', { class: 'phwrap' }, img && h('img', { class: 'ph', src: img, alt: '' })),
      h('div', { class: 'pb' },
        h('div', { class: 'tags' }, F(p, 'tag', 40) && h('span', { class: 'pill', text: F(p, 'tag', 40) }), isNew && h('span', { class: 'pill new', text: 'جديد' })),
        h('h3', { text: F(p, 'title', 160) }),
        F(p, 'excerpt', 300) && h('p', { text: F(p, 'excerpt', 300) }),
        str(p.date, 40) && h('time', { text: str(p.date, 40) }),
        h('span', { class: 'more', text: 'اقرأ المقال ←' })));
  }

  // subscribe box: the address is stored for the OTTO team (admin → المشتركين). Nothing is shown as done unless it was stored.
  function wireSubscribe(root) {
    const input = root.querySelector('input'), btn = root.querySelector('button'), msg = root.querySelector('.submsg');
    const say = (t, ok) => { msg.textContent = t; msg.className = 'submsg ' + (ok ? 'ok' : 'err'); };
    async function go() {
      const email = input.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) { say('اكتب بريدك الإلكتروني بشكل صحيح، مثل name@example.com.'); input.focus(); return; }
      btn.disabled = true; btn.textContent = 'لحظة…'; say('', true);
      try {
        const db = await Promise.race([dbP, new Promise(r => setTimeout(() => r(null), 12000))]);
        if (!db) throw new Error('no-db');
        await db.collection('subscribers').add({ email, at: new Date().toISOString() });
        input.value = ''; say('تم اشتراكك. بنرسل لك أول ما ينزل مقال جديد.', true);
      } catch (e) { say('ما قدرنا نسجّل اشتراكك من هنا الآن. جرّب بعدين.'); }
      btn.disabled = false; btn.textContent = 'اشترك';
    }
    btn.addEventListener('click', go);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    input.addEventListener('input', () => { if (msg.classList.contains('err')) say('', true); });
  }

  window.OTTOBlog = { F, h, str, safeImg, seen, markSeen, watchPosts, card, wireSubscribe };
})();
