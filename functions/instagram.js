// Instagram → website. Copies the latest posts of OTTO's own Instagram professional account into the
// "تابعنا" grid of the website (Firestore site_insta, pictures in Storage under site/).
// Uses the Instagram API with Instagram Login. The access token is a long-lived token (60 days) generated in the
// Meta App Dashboard; it is given once through the INSTAGRAM_TOKEN secret and then kept fresh here.
// Docs: GET https://graph.instagram.com/me/media and GET https://graph.instagram.com/refresh_access_token
// (a token can be refreshed once it is at least 24 hours old and has not expired).
import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';

const API = 'https://graph.instagram.com';
const KEEP = 8;                      // the site shows the first 8
const REFRESH_AFTER_MS = 7 * 86400000;
const fingerprint = (t) => createHash('sha256').update(t).digest('hex').slice(0, 16);

async function getJson(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((body && body.error && body.error.message) || ('HTTP ' + res.status)), { status: res.status, code: body && body.error && body.error.code });
  return body;
}

/**
 * @param {{db: FirebaseFirestore.Firestore, bucket: any, seedToken: string, log: any}} ctx
 * @returns {Promise<{ok: boolean, reason?: string, posts?: number}>}
 */
export async function syncInstagram({ db, bucket, seedToken, log }) {
  const seed = String(seedToken || '').trim();
  if (!seed || seed === 'unset') return { ok: false, reason: 'not_connected' };
  const stateRef = db.doc('site_private/instagram');
  const state = (await stateRef.get()).data() || {};
  const now = Date.now();
  // A new token pasted into the secret replaces whatever was stored before.
  let token = state.seed === fingerprint(seed) && state.token ? state.token : seed;
  let tokenMs = state.seed === fingerprint(seed) && state.tokenMs ? state.tokenMs : now;
  if (token === seed && state.seed !== fingerprint(seed)) await stateRef.set({ seed: fingerprint(seed), token, tokenMs }, { merge: true });
  if (now - tokenMs > REFRESH_AFTER_MS) {
    try {
      const r = await getJson(API + '/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(token));
      if (r.access_token) { token = r.access_token; tokenMs = now; await stateRef.set({ token, tokenMs, expiresMs: now + (Number(r.expires_in) || 0) * 1000 }, { merge: true }); }
    } catch (e) { log.warn('instagram token refresh failed', e.message); }
  }
  let media;
  try {
    media = await getJson(API + '/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=' + KEEP + '&access_token=' + encodeURIComponent(token));
  } catch (e) {
    await stateRef.set({ lastError: String(e.message).slice(0, 300), lastErrorMs: now }, { merge: true });
    return { ok: false, reason: e.code === 190 || e.status === 400 || e.status === 401 ? 'token_rejected' : 'instagram_unreachable' };
  }
  const list = (Array.isArray(media.data) ? media.data : []).slice(0, KEEP);
  const col = db.collection('site_insta');
  const have = new Map((await col.where('auto', '==', true).get()).docs.map((d) => [d.id, d.data()]));
  const wanted = new Set();
  let order = 0;
  for (const m of list) {
    const picture = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
    if (!m.id || !picture || !/^https:\/\//.test(picture)) continue;
    const id = 'ig_' + String(m.id).replace(/\W/g, '');
    wanted.add(id); order += 1;
    const old = have.get(id);
    let img = old && old.img;
    if (!img) {
      // Instagram's picture addresses expire, so the picture is copied into the site's own storage.
      const res = await fetch(picture);
      if (!res.ok) { log.warn('instagram picture skipped', id, res.status); wanted.delete(id); order -= 1; continue; }
      const type = (res.headers.get('content-type') || 'image/jpeg').split(';')[0];
      const name = id + (type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg');
      await bucket.file('site/' + name).save(Buffer.from(await res.arrayBuffer()), { contentType: type, resumable: false, metadata: { cacheControl: 'public, max-age=31536000' } });
      img = 'https://firebasestorage.googleapis.com/v0/b/' + bucket.name + '/o/site%2F' + name + '?alt=media';
    }
    const doc = { auto: true, order, img, link: /^https:\/\//.test(m.permalink || '') ? m.permalink : '', caption: String(m.caption || '').replace(/\s+/g, ' ').trim().slice(0, 120), at: m.timestamp || '' };
    if (!old || old.order !== doc.order || old.caption !== doc.caption || old.link !== doc.link || old.img !== doc.img) await col.doc(id).set(doc);
  }
  // Posts that dropped out of the latest eight leave the grid, and their copied pictures are removed.
  for (const [id, old] of have) {
    if (wanted.has(id)) continue;
    await col.doc(id).delete();
    const m = /site%2F([\w.-]+)\?alt=media$/.exec(old.img || '');
    if (m) await bucket.file('site/' + m[1]).delete({ ignoreNotFound: true }).catch(() => {});
  }
  await stateRef.set({ lastOkMs: now, lastCount: wanted.size, lastError: FieldValue.delete() }, { merge: true });
  return { ok: true, posts: wanted.size };
}
